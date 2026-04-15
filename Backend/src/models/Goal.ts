// src/models/Goal.ts
import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { GoalCategory, GoalStatus } from '../types';

export interface IGoal extends Document {
  userId: Types.ObjectId;
  name: string;
  description?: string;
  category: GoalCategory;
  targetAmount: number;
  currentAmount: number;    // Running total of all contributions
  targetDate: Date;
  status: GoalStatus;
  emoji?: string;           // User can pick an emoji icon for their goal 🏖️ 📱 🎓
  createdAt: Date;
  updatedAt: Date;
}

const GoalSchema = new Schema<IGoal>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: [true, 'Goal name is required'],
      trim: true,
      maxlength: [150, 'Goal name cannot exceed 150 characters'],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },

    category: {
      type: String,
      required: true,
      enum: ['emergency', 'vacation', 'education', 'gadget', 'investment', 'other'],
    },

    targetAmount: {
      type: Number,
      required: [true, 'Target amount is required'],
      min: [1, 'Target amount must be at least 1'],
      set: (v: number) => Math.round(v * 100) / 100,
    },

    // This is updated every time a GoalContribution is added
    // We store it here to avoid summing all contributions every time we display the goal
    currentAmount: {
      type: Number,
      default: 0,
      min: 0,
      set: (v: number) => Math.round(v * 100) / 100,
    },

    // Target completion date — in the future
    targetDate: {
      type: Date,
      required: [true, 'Target date is required'],
    },

    status: {
      type: String,
      enum: ['active', 'paused', 'completed', 'cancelled'],
      default: 'active',
    },

    // Single emoji character for goal icon
    emoji: {
      type: String,
      maxlength: [2, 'Emoji should be a single character'],
    },
  },
  {
    timestamps: true,
    versionKey: false,

    // Add virtual field 'progressPercentage' to JSON output
    // A virtual is a calculated field — not stored in DB, computed on the fly
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Virtual: Progress Percentage ──────────────────────────────────────────────
// Computed field: how far along is this goal? (0–100)
// Because it's a virtual, it's always accurate without storing extra data
GoalSchema.virtual('progressPercentage').get(function () {
  if (this.targetAmount === 0) return 0;
  return Math.min(
    Math.round((this.currentAmount / this.targetAmount) * 100),
    100  // Cap at 100% even if somehow overfunded
  );
});

// ── Virtual: Remaining Amount ─────────────────────────────────────────────────
GoalSchema.virtual('remainingAmount').get(function () {
  return Math.max(this.targetAmount - this.currentAmount, 0);
});

GoalSchema.index({ userId: 1, status: 1 });

export const Goal: Model<IGoal> = mongoose.model<IGoal>('Goal', GoalSchema);