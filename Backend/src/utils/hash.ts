// src/utils/hash.ts
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// ── Password Hashing ──────────────────────────────────────────────────────────
// Cost factor of 12 is the current security recommendation
// Higher = more secure but slower. At 12, hashing takes ~250ms (good trade-off)
// At 10 it's ~65ms (too fast = easier to brute force)
const SALT_ROUNDS = 12;

// Hash a plain-text password before storing in MongoDB
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

// Compare a plain-text password against a stored hash
// bcrypt.compare handles timing attacks — always takes same time regardless of match
export async function comparePassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}

// ── Token Hashing ─────────────────────────────────────────────────────────────
// We store a SHA-256 hash of refresh tokens in the DB — NOT the raw token
// If the DB is compromised, attackers can't use the hashed tokens
// SHA-256 is fine here (not bcrypt) because tokens are already random/long
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

// ── Secure Random Token ───────────────────────────────────────────────────────
// Generate a cryptographically secure random token for password reset links
// 32 bytes → 64 character hex string
export function generateSecureToken(): string {
  return crypto.randomBytes(32).toString('hex');
}