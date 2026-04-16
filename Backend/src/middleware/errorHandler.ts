// src/middleware/errorHandler.ts
// Global error handler — the last middleware in the chain
// Any error passed to next(error) ends up here

import { Request, Response, NextFunction } from 'express';
import { env } from '../config/env';

// Custom error class so we can attach HTTP status codes to errors
export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;  // Operational = expected errors (user mistakes, validation fails)
                            // Non-operational = unexpected bugs (should never happen)

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;  // All errors we throw manually are operational

    // Capture stack trace — points to where the error was created, not AppError
    Error.captureStackTrace(this, this.constructor);
  }
}

// ── Handle Mongoose Validation Errors ────────────────────────────────────────
// Mongoose throws these when document doesn't pass schema validation
function handleMongooseValidationError(err: any) {
  const message = Object.values(err.errors)
    .map((e: any) => e.message)
    .join(', ');
  return new AppError(`Validation error: ${message}`, 422);
}

// ── Handle MongoDB Duplicate Key Error ────────────────────────────────────────
// Error code 11000 = unique constraint violation (e.g. duplicate email)
function handleMongoDuplicateKey(err: any) {
  const field = Object.keys(err.keyValue || {})[0] || 'field';
  return new AppError(`${field} already exists. Please use a different value.`, 409);
}

// ── Handle MongoDB Cast Error ─────────────────────────────────────────────────
// Happens when an invalid ObjectId is passed (e.g. GET /users/not-an-id)
function handleMongoCastError(err: any) {
  return new AppError(`Invalid ${err.path}: ${err.value}`, 400);
}

// ── Handle JWT Errors ─────────────────────────────────────────────────────────
function handleJWTError() {
  return new AppError('Invalid authentication token. Please log in again.', 401);
}

function handleJWTExpiredError() {
  return new AppError('Your session has expired. Please log in again.', 401);
}

// ── Main Error Handler Middleware ─────────────────────────────────────────────
// Express recognises error handlers by their 4-parameter signature (err, req, res, next)
export function errorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Start with defaults
  let error = { ...err };
  error.message = err.message;

  // ── Map known error types to clean AppErrors ──
  if (err.name === 'ValidationError') error = handleMongooseValidationError(err);
  if (err.code === 11000) error = handleMongoDuplicateKey(err);
  if (err.name === 'CastError') error = handleMongoCastError(err);
  if (err.name === 'JsonWebTokenError') error = handleJWTError();
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();

  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal server error';

  // In production, never expose stack traces or technical error details
  // In development, include them so you can debug
  const response: Record<string, unknown> = {
    success: false,
    message,
    ...(env.NODE_ENV === 'development' && {
      stack: err.stack,           // Stack trace
      originalError: err.message, // Raw error message
    }),
  };

  // Log server errors (5xx) — these are bugs, not user mistakes
  if (statusCode >= 500) {
    console.error('🔥 Server Error:', err);
  }

  res.status(statusCode).json(response);
}