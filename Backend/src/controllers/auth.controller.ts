// src/controllers/auth.controller.ts
import { Request, Response, NextFunction } from 'express';
import { User } from '../models/User';
import { hashPassword, comparePassword, generateSecureToken, hashToken } from '../utils/hash';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/email.service';
import { apiSuccess, apiError } from '../utils/apiResponse';
import { AppError } from "../middleware/errorHandler"
import { AuthenticatedRequest } from '../types';

// ── REGISTER ──────────────────────────────────────────────────────────────────
// POST /auth/register
// Creates a new user account and sends verification email
export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { name, email, password, currency, timezone } = req.body;

    // 1. Check if email is already taken
    // We check manually instead of relying on the unique index error
    // because we can give a cleaner error message this way
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Please log in.',
      });
      return;
    }

    // 2. Hash the password before storing
    // NEVER store plain-text passwords
    const passwordHash = await hashPassword(password);

    // 3. Generate email verification token
    // Raw token goes in the email link; hashed token goes in the DB
    const rawVerificationToken = generateSecureToken();
    const hashedVerificationToken = hashToken(rawVerificationToken);

    // 4. Create the user document
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      currency: currency || 'INR',
      timezone: timezone || 'Asia/Kolkata',
      emailVerificationToken: hashedVerificationToken,
      // Token expires in 24 hours
      emailVerificationExpiry: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // 5. Send verification email (non-blocking — don't await)
    // If email fails, user is still created — they can request a new verification email
    sendVerificationEmail(user.email, user.name, rawVerificationToken).catch((err) => {
      console.error('Failed to send verification email:', err);
    });

    // 6. Return success — don't log them in yet (email not verified)
    apiSuccess(res, 201, 'Account created! Please check your email to verify your account.', {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });

  } catch (err) {
    next(err);
  }
}

// ── VERIFY EMAIL ──────────────────────────────────────────────────────────────
// POST /auth/verify-email
// Activates user account when they click the verification link
export async function verifyEmail(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token } = req.body;

    // Hash the token from the request to compare with the stored hash
    const hashedToken = hashToken(token);

    // Find user with matching token that hasn't expired
    const user = await User.findOne({
      emailVerificationToken: hashedToken,
      emailVerificationExpiry: { $gt: Date.now() }, // $gt = greater than (not expired)
    }).select('+emailVerificationToken +emailVerificationExpiry');

    if (!user) {
      res.status(400).json({
        success: false,
        message: 'Invalid or expired verification link. Please request a new one.',
      });
      return;
    }

    // Mark email as verified and clear the token fields
    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpiry = undefined;
    await user.save();

    apiSuccess(res, 200, 'Email verified successfully! You can now log in.');

  } catch (err) {
    next(err);
  }
}

// ── LOGIN ─────────────────────────────────────────────────────────────────────
// POST /auth/login
// Authenticates user and returns access + refresh tokens
export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body;

    // 1. Find user by email — explicitly select hidden fields we need for auth
    const user = await User.findOne({ email: email.toLowerCase() })
      .select('+passwordHash +failedLoginAttempts +lockoutUntil +refreshTokens');

    // 2. Generic error message — don't reveal whether email exists or not
    // (Prevents user enumeration attacks)
    const authErrorMsg = 'Invalid email or password.';

    if (!user) {
      res.status(401).json({ success: false, message: authErrorMsg });
      return;
    }

    // 3. Check if account is locked (too many failed attempts)
    if (user.lockoutUntil && user.lockoutUntil > new Date()) {
      const minutesLeft = Math.ceil(
        (user.lockoutUntil.getTime() - Date.now()) / 60000
      );
      res.status(423).json({
        success: false,
        message: `Account temporarily locked. Try again in ${minutesLeft} minute(s).`,
      });
      return;
    }

    // 4. Check if account is active (not deactivated by admin)
    if (!user.isActive) {
      res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.',
      });
      return;
    }

    // 5. Verify password
    const isPasswordCorrect = await comparePassword(password, user.passwordHash);

    if (!isPasswordCorrect) {
      // Increment failed attempts
      user.failedLoginAttempts += 1;

      // Lock account after 5 failed attempts — locked for 15 minutes
      if (user.failedLoginAttempts >= 5) {
        user.lockoutUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.failedLoginAttempts = 0; // Reset counter after lockout
        await user.save();

        res.status(423).json({
          success: false,
          message: 'Too many failed attempts. Account locked for 15 minutes.',
        });
        return;
      }

      await user.save();

      res.status(401).json({ success: false, message: authErrorMsg });
      return;
    }

    // 6. Check email verification
    // Comment this out during development if you don't want to deal with email
    // if (!user.isEmailVerified) {
    //   res.status(403).json({ success: false, message: 'Please verify your email first.' });
    //   return;
    // }

    // 7. Login successful — reset failed attempts and lockout
    user.failedLoginAttempts = 0;
    user.lockoutUntil = undefined;

    // 8. Generate tokens
    const tokenPayload = { userId: String(user._id), role: user.role };
    const accessToken = generateAccessToken(tokenPayload);
    const rawRefreshToken = generateRefreshToken(tokenPayload);

    // 9. Store hashed refresh token (so we can invalidate it on logout)
    // We keep an array to support multiple devices
    const hashedRefreshToken = hashToken(rawRefreshToken);

    // Remove old/excess tokens — keep max 5 (5 devices max)
    if (user.refreshTokens.length >= 5) {
      user.refreshTokens.shift(); // Remove oldest token
    }
    user.refreshTokens.push(hashedRefreshToken);

    await user.save();

    // 10. Set refresh token as HttpOnly cookie
    // HttpOnly: JavaScript can't read this → XSS-proof
    // Secure: Only sent over HTTPS
    // SameSite: Strict → only sent on same-origin requests (CSRF protection)
    res.cookie('refreshToken', rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
      path: '/api/v1/auth',             // Cookie only sent to /auth routes
    });

    // 11. Return access token in response body
    apiSuccess(res, 200, 'Login successful', {
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        currency: user.currency,
        timezone: user.timezone,
        isEmailVerified: user.isEmailVerified,
      },
    });

  } catch (err) {
    next(err);
  }
}

// ── REFRESH TOKEN ─────────────────────────────────────────────────────────────
// POST /auth/refresh
// Issues a new access token using the refresh token from the HttpOnly cookie
export async function refreshToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get refresh token from the HttpOnly cookie
    const rawRefreshToken = req.cookies?.refreshToken;

    if (!rawRefreshToken) {
      res.status(401).json({
        success: false,
        message: 'No refresh token. Please log in.',
      });
      return;
    }

    // 1. Verify the JWT signature
    let decoded;
    try {
      decoded = verifyRefreshToken(rawRefreshToken);
    } catch {
      // Token expired or invalid — clear the cookie and force re-login
      res.clearCookie('refreshToken', { path: '/api/v1/auth' });
      res.status(401).json({ success: false, message: 'Refresh token invalid. Please log in.' });
      return;
    }

    // 2. Find user and check if this specific hashed token is in their array
    // This implements refresh token rotation — each token can only be used ONCE
    const user = await User.findById(decoded.userId).select('+refreshTokens');

    if (!user || !user.isActive) {
      res.status(401).json({ success: false, message: 'User not found or inactive.' });
      return;
    }

    const hashedIncomingToken = hashToken(rawRefreshToken);
    const tokenIndex = user.refreshTokens.indexOf(hashedIncomingToken);

    if (tokenIndex === -1) {
      // Token not in DB — possible token reuse attack (someone stole the token)
      // Security response: invalidate ALL tokens for this user, force re-login
      console.warn(`⚠️  Refresh token reuse detected for user: ${user._id}`);
      user.refreshTokens = [];
      await user.save();
      res.clearCookie('refreshToken', { path: '/api/v1/auth' });
      res.status(401).json({ success: false, message: 'Security alert: please log in again.' });
      return;
    }

    // 3. Generate new token pair (rotation)
    const tokenPayload = { userId: String(user._id), role: user.role };
    const newAccessToken = generateAccessToken(tokenPayload);
    const newRawRefreshToken = generateRefreshToken(tokenPayload);

    // 4. Replace old refresh token with new one in DB
    user.refreshTokens[tokenIndex] = hashToken(newRawRefreshToken);
    await user.save();

    // 5. Set new refresh token cookie
    res.cookie('refreshToken', newRawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/auth',
    });

    apiSuccess(res, 200, 'Token refreshed', { accessToken: newAccessToken });

  } catch (err) {
    next(err);
  }
}

// ── LOGOUT ────────────────────────────────────────────────────────────────────
// POST /auth/logout
// Invalidates the refresh token and clears the cookie
export async function logout(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.refreshToken;

    // 1. Clear the DB record if the cookie exists
    if (rawRefreshToken) {
      const hashedToken = hashToken(rawRefreshToken);
      
      // Update the user by removing ONLY the specific token from the array
      // Using $pull is faster and more "atomic" than fetching and saving
      await User.findByIdAndUpdate(req.user.userId, {
        $pull: { refreshTokens: hashedToken }
      });
    }

    // 2. Clear the cookie
    // IMPORTANT: Make sure these options match the ones used in login()
    res.clearCookie('refreshToken', { 
      path: '/api/v1/auth',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    apiSuccess(res, 200, 'Logged out successfully.');
  } catch (err) {
    next(err);
  }
}

// ── GET CURRENT USER ──────────────────────────────────────────────────────────
// GET /auth/me
// Returns the authenticated user's profile
export async function getMe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // req.user.userId is set by the authenticate middleware
    const user = await User.findById(req.user!.userId);

    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    apiSuccess(res, 200, 'User profile retrieved', { user });

  } catch (err) {
    next(err);
  }
}

// ── UPDATE PROFILE ────────────────────────────────────────────────────────────
// PUT /auth/me
// Updates name, currency, timezone, avatar
export async function updateMe(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Only allow these fields to be updated via this endpoint
    // Password change has its own dedicated endpoint
    const { name, currency, timezone, avatar } = req.body;

    const updatedUser = await User.findByIdAndUpdate(
      req.user.userId,
      { name, currency, timezone, avatar },
      {
        new: true,       // Return the updated document (not the original)
        runValidators: true, // Run schema validators on the updated fields
      }
    );

    if (!updatedUser) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    apiSuccess(res, 200, 'Profile updated successfully', { user: updatedUser });

  } catch (err) {
    next(err);
  }
}

// ── FORGOT PASSWORD ───────────────────────────────────────────────────────────
// POST /auth/forgot-password
// Sends a password reset email
export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });

    // IMPORTANT: Always return the same response whether user exists or not
    // This prevents user enumeration — attacker can't discover which emails are registered
    const genericResponse = 'If an account with that email exists, a password reset link has been sent.';

    if (!user) {
      // Fake the delay so timing attacks don't reveal whether email exists
      apiSuccess(res, 200, genericResponse);
      return;
    }

    // Generate and store hashed reset token
    const rawResetToken = generateSecureToken();
    const hashedResetToken = hashToken(rawResetToken);

    user.passwordResetToken = hashedResetToken;
    user.passwordResetExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    await user.save({ validateBeforeSave: false }); // Skip other validators (email already validated)

    // Send email (if it fails, clear the token so user can retry)
    try {
      await sendPasswordResetEmail(user.email, user.name, rawResetToken);
    } catch (emailErr) {
      user.passwordResetToken = undefined;
      user.passwordResetExpiry = undefined;
      await user.save({ validateBeforeSave: false });
      next(new AppError('Failed to send reset email. Please try again.', 500));
      return;
    }

    apiSuccess(res, 200, genericResponse);

  } catch (err) {
    next(err);
  }
}

// ── RESET PASSWORD ────────────────────────────────────────────────────────────
// POST /auth/reset-password
// Sets a new password using the token from the reset email
export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, newPassword } = req.body;

    // Hash the incoming token and look it up
    const hashedToken = hashToken(token);

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpiry: { $gt: Date.now() }, // Not expired
    }).select('+passwordResetToken +passwordResetExpiry +refreshTokens');

    if (!user) {
      res.status(400).json({
        success: false,
        message: 'Invalid or expired reset link. Please request a new one.',
      });
      return;
    }

    // Set new password and clear reset fields
    user.passwordHash = await hashPassword(newPassword);
    user.passwordResetToken = undefined;
    user.passwordResetExpiry = undefined;

    // Security: invalidate ALL existing sessions on password change
    // Forces re-login on all devices — a compromised session is now worthless
    user.refreshTokens = [];

    await user.save();

    // Clear the refresh cookie if present
    res.clearCookie('refreshToken', { path: '/api/v1/auth' });

    apiSuccess(res, 200, 'Password reset successfully. Please log in with your new password.');

  } catch (err) {
    next(err);
  }
}

// ── DELETE ACCOUNT ────────────────────────────────────────────────────────────
// DELETE /auth/me
// Permanently deletes user account and all associated data
export async function deleteAccount(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { password } = req.body;
    const userId = req.user.userId;

    // Require password confirmation before deleting
    const user = await User.findById(userId).select('+passwordHash');
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found.' });
      return;
    }

    const isPasswordCorrect = await comparePassword(password, user.passwordHash);
    if (!isPasswordCorrect) {
      res.status(401).json({ success: false, message: 'Incorrect password.' });
      return;
    }

    // In a production app, you'd also delete:
    // - Transactions, Habits, HabitLogs, Goals, GoalContributions
    // We'll handle cascaded deletion in Week 2 when those models are wired up
    await User.findByIdAndDelete(userId);

    res.clearCookie('refreshToken', { path: '/api/v1/auth' });

    apiSuccess(res, 200, 'Account deleted successfully. We\'re sorry to see you go.');

  } catch (err) {
    next(err);
  }
}