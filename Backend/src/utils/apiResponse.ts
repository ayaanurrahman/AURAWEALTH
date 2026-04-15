// src/utils/apiResponse.ts
import { Response } from 'express';
import { ApiResponse, PaginationMeta } from '../types';

// ── Success Response ──────────────────────────────────────────────────────────
// Use this for all successful operations
// Example: apiSuccess(res, 201, 'User created', { id: '...' })
export function apiSuccess<T>(
  res: Response,
  statusCode: number,
  message: string,
  data?: T,
  meta?: PaginationMeta
): Response<ApiResponse<T>> {
  const response: ApiResponse<T> = {
    success: true,
    message,
    ...(data !== undefined && { data }),  // Only include 'data' key if data is provided
    ...(meta && { meta }),               // Only include 'meta' key if meta is provided
  };

  return res.status(statusCode).json(response);
}

// ── Error Response ────────────────────────────────────────────────────────────
// Use this for all error operations
// Example: apiError(res, 401, 'Invalid credentials')
export function apiError(
  res: Response,
  statusCode: number,
  message: string,
  errors?: Record<string, string>[]   // Optional field-level validation errors
): Response<ApiResponse<null>> {
  const response: ApiResponse<null> = {
    success: false,
    message,
    ...(errors && { data: errors as unknown as null }), // Attach validation errors if any
  };

  return res.status(statusCode).json(response);
}

// ── Paginate Helper ───────────────────────────────────────────────────────────
// Builds the meta object for paginated responses
// Usage: const meta = buildPaginationMeta(page, limit, totalDocuments)
export function buildPaginationMeta(
  page: number,
  limit: number,
  total: number
): PaginationMeta {
  const totalPages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}