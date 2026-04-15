// src/utils/jwt.ts
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { JwtPayload } from '../types';

// ── Generate Access Token ─────────────────────────────────────────────────────
// Access tokens are SHORT-LIVED (15 min) and sent in every API request header
// They contain the user's ID and role — enough for auth decisions
export function generateAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRY as jwt.SignOptions['expiresIn'],
  });
}

// ── Generate Refresh Token ────────────────────────────────────────────────────
// Refresh tokens are LONG-LIVED (7 days) and only sent to /auth/refresh
// They are stored in an HttpOnly cookie — JavaScript cannot read them
// This protects against XSS attacks stealing the token
export function generateRefreshToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRY as jwt.SignOptions['expiresIn'],
  });
}

// ── Verify Access Token ───────────────────────────────────────────────────────
// Throws if: token is expired, invalid signature, or malformed
// Returns the decoded payload if valid
export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
}

// ── Verify Refresh Token ──────────────────────────────────────────────────────
export function verifyRefreshToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as JwtPayload;
}

// ── Decode Token Without Verification ────────────────────────────────────────
// WARNING: Does NOT verify signature — only use for logging/debugging
// Never use the result of this for auth decisions
export function decodeToken(token: string): JwtPayload | null {
  return jwt.decode(token) as JwtPayload | null;
}