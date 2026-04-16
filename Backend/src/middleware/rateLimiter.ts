// src/middleware/rateLimiter.ts
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

// ── General API Rate Limiter ──────────────────────────────────────────────────
// Applies to all routes — 100 requests per 15 minutes per IP
export const generalLimiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,        // 15 minutes
  max: env.RATE_LIMIT_MAX_REQUESTS,           // 100 requests per window
  standardHeaders: true,   // Returns RateLimit-* headers in response
  legacyHeaders: false,    // Disable deprecated X-RateLimit-* headers
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again in 15 minutes.',
  },
});

// ── Auth Route Rate Limiter ───────────────────────────────────────────────────
// STRICTER: only 10 attempts per 15 minutes on auth endpoints
// Prevents brute-force login attacks and credential stuffing
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 10,                    // Only 10 attempts
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,  // Only count FAILED requests (2xx don't count)
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

// ── Password Reset Rate Limiter ───────────────────────────────────────────────
// Very strict — 3 password reset emails per hour per IP
// Prevents email bombing attacks
export const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,  // 1 hour
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset requests. Please try again in 1 hour.',
  },
});