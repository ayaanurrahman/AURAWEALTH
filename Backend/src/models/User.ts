// src/models/User.ts
import mongoose, { Schema, Document, Model } from 'mongoose';
import { UserRole, CurrencyCode } from '../types';

// ── IUser Interface ───────────────────────────────────────────────────────────
// Represents the shape of a user document in MongoDB
// We extend Document so Mongoose methods (_id, save(), etc.) are included
export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isEmailVerified: boolean;
  isActive: boolean;
  currency: CurrencyCode;
  timezone: string;
  avatar?: string;

  // Stored as hashed strings (SHA-256) — for refresh token rotation
  // Array because a user can be logged in on multiple devices simultaneously
  refreshTokens: string[];

  // For password reset flow
  passwordResetToken?: string;     // SHA-256 hash of the token sent via email
  passwordResetExpiry?: Date;       // Token expires after 1 hour

  // For email verification flow
  emailVerificationToken?: string;
  emailVerificationExpiry?: Date;

  // Login attempt tracking (for account lockout feature)
  failedLoginAttempts: number;
  lockoutUntil?: Date;

  createdAt: Date;
  updatedAt: Date;
}

// ── User Schema ───────────────────────────────────────────────────────────────
const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,         // MongoDB creates a unique index automatically
      lowercase: true,      // Always store email in lowercase
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,  // Basic email format validation
        'Please provide a valid email address',
      ],
    },

    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      // CRITICAL: select: false means passwordHash is NEVER returned
      // in query results unless explicitly requested with .select('+passwordHash')
      select: false,
    },

    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },

    isEmailVerified: {
      type: Boolean,
      default: false,
    },

    isActive: {
      type: Boolean,
      default: true,  // Admins can set this to false to deactivate users
    },

    currency: {
      type: String,
      enum: ['INR', 'USD', 'EUR', 'GBP', 'AED'],
      default: 'INR',  // India-first product
    },

    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },

    avatar: {
      type: String,  // Cloudinary URL in Phase 2
    },

    // Array of hashed refresh tokens (one per device/session)
    refreshTokens: {
      type: [String],
      default: [],
      select: false,  // Never expose refresh tokens in API responses
    },

    // Password reset fields
    passwordResetToken: {
      type: String,
      select: false,
    },
    passwordResetExpiry: {
      type: Date,
      select: false,
    },

    // Email verification fields
    emailVerificationToken: {
      type: String,
      select: false,
    },
    emailVerificationExpiry: {
      type: Date,
      select: false,
    },

    // Security: track failed logins to implement account lockout
    failedLoginAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    lockoutUntil: {
      type: Date,
      select: false,
    },
  },
  {
    // Automatically adds createdAt and updatedAt timestamps
    timestamps: true,

    // Remove __v (version key) from all responses — it's internal to Mongoose
    versionKey: false,

    // Transform the document when converting to JSON
    // Removes sensitive fields from all API responses
    toJSON: {
      transform(doc, ret: Record<string, any>) { // Cast ret to a flexible object
        delete ret.passwordHash;
        delete ret.refreshTokens;
        delete ret.passwordResetToken;
        delete ret.passwordResetExpiry;
        delete ret.emailVerificationToken;
        delete ret.emailVerificationExpiry;
        delete ret.failedLoginAttempts;
        delete ret.lockoutUntil;
        return ret;
      },
    },
  }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
// email already has a unique index from unique: true above
// Add index on passwordResetToken for fast lookups during password reset
UserSchema.index({ passwordResetToken: 1 }, { sparse: true }); // sparse: skip nulls
UserSchema.index({ emailVerificationToken: 1 }, { sparse: true });

// ── Export Model ──────────────────────────────────────────────────────────────
export const User: Model<IUser> = mongoose.model<IUser>('User', UserSchema);