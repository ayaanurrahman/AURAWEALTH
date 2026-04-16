

// src/routes/auth.routes.ts
import { Router } from 'express';
import { body } from 'express-validator';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { authLimiter, passwordResetLimiter } from '../middleware/rateLimiter';
import { RequestHandler } from 'express';

const router = Router();

// ── Validation Rule Sets ──────────────────────────────────────────────────────
// These run before the controller and return 422 if any check fails

const registerValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),

  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please enter a valid email address')
    .normalizeEmail(),  // Converts to lowercase, removes dots in Gmail, etc.

  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number')
    .matches(/[!@#$%^&*]/).withMessage('Password must contain at least one special character (!@#$%^&*)'),

  body('currency')
    .optional()
    .isIn(['INR', 'USD', 'EUR', 'GBP', 'AED']).withMessage('Invalid currency code'),

  body('timezone')
    .optional()
    .isString().withMessage('Invalid timezone'),
];

const loginValidation = [
  body('email').trim().isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const forgotPasswordValidation = [
  body('email').trim().isEmail().withMessage('Valid email required').normalizeEmail(),
];

const resetPasswordValidation = [
  body('token').notEmpty().withMessage('Reset token is required'),
  body('newPassword')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Must contain an uppercase letter')
    .matches(/[0-9]/).withMessage('Must contain a number')
    .matches(/[!@#$%^&*]/).withMessage('Must contain a special character'),
];

// ── Helper to cast to AuthenticatedRequest ────────────────────────────────────
// Express router doesn't know about our custom type, so we cast manually


// ── Routes ────────────────────────────────────────────────────────────────────

// Public routes (no auth needed)
router.post('/register', authLimiter, registerValidation, validate, authController.register);
router.post('/verify-email', authController.verifyEmail);
router.post('/login', authLimiter, loginValidation, validate, authController.login);
router.post('/refresh', authController.refreshToken);
router.post('/forgot-password', passwordResetLimiter, forgotPasswordValidation, validate, authController.forgotPassword);
router.post('/reset-password', resetPasswordValidation, validate, authController.resetPassword);

// Protected routes (requires valid access token)
router.get('/me', authenticate, authController.getMe as RequestHandler);
router.put('/me', authenticate, authController.updateMe as RequestHandler);
router.delete('/me', authenticate, authController.deleteAccount as RequestHandler);
router.post('/logout', authenticate, authController.logout as RequestHandler);

export default router;