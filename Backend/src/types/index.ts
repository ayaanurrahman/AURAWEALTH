// src/types/index.ts
// Shared TypeScript interfaces used across models, controllers, and middleware

import { Request } from 'express';
import { Types } from 'mongoose';

// ── User Roles ────────────────────────────────────────────────────────────────
// Literal union type — only these two values are valid roles
export type UserRole = 'user' | 'admin';

// ── Currency Codes ────────────────────────────────────────────────────────────
// We support INR as default, USD and EUR for international users
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED';

// ── Transaction Types ─────────────────────────────────────────────────────────
export type TransactionType = 'income' | 'expense';

// ── Expense / Income Categories ───────────────────────────────────────────────
export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'rent'
  | 'utilities'
  | 'entertainment'
  | 'health'
  | 'education'
  | 'shopping'
  | 'other';

export type IncomeCategory =
  | 'salary'
  | 'freelance'
  | 'investment'
  | 'business'
  | 'gift'
  | 'other';

// Combined — a transaction's category can be either type
export type TransactionCategory = ExpenseCategory | IncomeCategory;

// ── Habit Frequencies ─────────────────────────────────────────────────────────
export type HabitFrequency = 'daily' | 'weekly' | 'monthly';

// ── Habit Categories ──────────────────────────────────────────────────────────
export type HabitCategory = 'saving' | 'budgeting' | 'investing' | 'debt' | 'learning';

// ── Goal Categories ───────────────────────────────────────────────────────────
export type GoalCategory = 'emergency' | 'vacation' | 'education' | 'gadget' | 'investment' | 'other';

// ── Goal Status ───────────────────────────────────────────────────────────────
export type GoalStatus = 'active' | 'paused' | 'completed' | 'cancelled';

// ── JWT Payload ───────────────────────────────────────────────────────────────
// Shape of the data encoded inside every JWT
export interface JwtPayload {
  userId: string;   // MongoDB ObjectId as string
  role: UserRole;
  iat?: number;     // Issued at (auto-added by jsonwebtoken)
  exp?: number;     // Expires at (auto-added by jsonwebtoken)
}

// ── Authenticated Request ─────────────────────────────────────────────────────
// After auth middleware runs, req.user is populated with this shape
// We extend Express's Request interface to add our user property
export interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    role: UserRole;
  };
}

// ── Standard API Response ─────────────────────────────────────────────────────
// Every API response from AURAWEALTH follows this shape
export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: PaginationMeta;  // Only present on paginated endpoints
}

// ── Pagination Meta ───────────────────────────────────────────────────────────
export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

// ── Query Helpers ─────────────────────────────────────────────────────────────
// Used in GET endpoints for filtering transactions
export interface DateRangeQuery {
  startDate?: string;
  endDate?: string;
}

export interface PaginationQuery {
  page?: string;
  limit?: string;
}