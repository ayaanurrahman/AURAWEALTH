// src/middleware/validate.ts
// Reads express-validator errors and returns them in a consistent format
// Use this AFTER your validation chain in any route

import { Request, Response, NextFunction } from 'express';
import { validationResult } from 'express-validator';

export function validate(req: Request, res: Response, next: NextFunction): void {
  // validationResult collects all errors from express-validator chains above
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    // Map errors to a simple { field: message } format the frontend can use
    const formattedErrors = errors.array().map((err) => ({
      field: err.type === 'field' ? (err as any).path : 'general',
      message: err.msg,
    }));

    res.status(422).json({
      success: false,
      message: 'Validation failed. Please check the highlighted fields.',
      errors: formattedErrors,
    });
    return; // Stop here — don't call next()
  }

  next(); // No errors — proceed to controller
}