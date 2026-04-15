// src/models/Habit.ts
import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { HabitFrequency, HabitCategory } from '../types';

export interface IHabit extends Document {
  userId: Types.ObjectId;
  name: string;
  description?: string;
  category: HabitCategory;
  frequency: HabitFrequency;
  targetValue?: number;       // Optional: e.g. target savings amount per day
  targetUnit?: string;        // Optional: e.g. "INR", "minutes"
  currentStreak: number;
  bestStreak: number;
  lastCompletedAt?: Date;     // Date of most recent completion (for streak logic)
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const HabitSchema = new Schema<IHabit>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: [true, 'Habit name is required'],
      trim: true,
      maxlength: [150, 'Habit name cannot exceed 150 characters'],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },

    category: {
      type: String,
      required: true,
      enum: ['saving', 'budgeting', 'investing', 'debt', 'learning'],
    },

    frequency: {
      type: String,
      required: true,
      enum: ['daily', 'weekly', 'monthly'],
    },

    // Optional numeric goal — e.g. "save 500 every day"
    targetValue: { type: Number, min: 0 },
    targetUnit: { type: String, maxlength: 20 },

    // ── Streak Tracking ──
    // These are updated every time a HabitLog is created

    // Current unbroken streak — resets to 0 if user misses a period
    currentStreak: {
      type: Number,
      default: 0,
      min: 0,
    },

    // All-time best streak — never resets, only grows
    bestStreak: {
      type: Number,
      default: 0,
      min: 0,
    },

    // When was this habit last marked complete?
    // Used to calculate if the streak should continue or reset
    lastCompletedAt: { type: Date },

    // Soft delete — archived habits are hidden from UI but data is preserved
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Query pattern: "all active habits for user X"
HabitSchema.index({ userId: 1, isArchived: 1 });

export const Habit: Model<IHabit> = mongoose.model<IHabit>('Habit', HabitSchema);