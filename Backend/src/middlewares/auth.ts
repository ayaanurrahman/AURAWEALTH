// src/middleware/auth.ts
// Protects routes — verifies the JWT and attaches user data to req.user

import { Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { AuthenticatedRequest, UserRole } from '../types';
import { AppError } from './errorHandler';

// ── Authenticate Middleware ───────────────────────────────────────────────────
// Use this on any route that requires a logged-in user
// Checks: Authorization: Bearer <token> header
// On success: populates req.user with { userId, role }
// On failure: throws 401 AppError
export function authenticate(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    // Extract the Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('No authentication token provided. Please log in.', 401);
    }

    // Split "Bearer eyJhbGciOi..." → take the token part
    const token = authHeader.split(' ')[1];

    if (!token) {
      throw new AppError('Malformed authorization header.', 401);
    }

    // Verify the token — throws if expired or invalid
    const decoded = verifyAccessToken(token);

    // Attach user info to the request object
    // All downstream middleware and controllers can now access req.user
    req.user = {
      userId: decoded.userId,
      role: decoded.role,
    };

    next(); // Pass to the next middleware / controller

  } catch (err: any) {
    // Convert JWT-specific errors to cleaner messages
    if (err.name === 'TokenExpiredError') {
      next(new AppError('Session expired. Please refresh your token.', 401));
    } else if (err.name === 'JsonWebTokenError') {
      next(new AppError('Invalid token. Please log in again.', 401));
    } else {
      next(err); // Pass other errors to global error handler
    }
  }
}

// ── Authorize Middleware Factory ──────────────────────────────────────────────
// Use this to restrict routes to specific roles
// Example: router.get('/admin/users', authenticate, authorize('admin'), adminController)
export function authorize(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    // This runs AFTER authenticate, so req.user is guaranteed to exist

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          `Access denied. This action requires: ${allowedRoles.join(' or ')} role.`,
          403
        )
      );
      return;
    }

    next();
  };
}