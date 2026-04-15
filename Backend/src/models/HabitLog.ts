// src/models/HabitLog.ts
// Each time a user completes a habit, one HabitLog document is created
// This gives us a complete history of all completions

import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IHabitLog extends Document {
  habitId: Types.ObjectId;
  userId: Types.ObjectId;     // Redundant but speeds up "all logs for user" queries
  date: Date;                 // The date this completion is for (normalized to midnight UTC)
  value?: number;             // Actual value logged (e.g. how much they actually saved)
  notes?: string;
  createdAt: Date;
}

const HabitLogSchema = new Schema<IHabitLog>(
  {
    habitId: {
      type: Schema.Types.ObjectId,
      ref: 'Habit',
      required: true,
      index: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    // Normalized to midnight UTC — prevents duplicate completions on same day
    // "2024-01-15T00:00:00.000Z" regardless of when in the day they completed it
    date: {
      type: Date,
      required: true,
    },

    // Optional: the actual value (e.g. "I saved ₹750 today" for a ₹500 target habit)
    value: { type: Number, min: 0 },

    notes: {
      type: String,
      maxlength: [200, 'Notes cannot exceed 200 characters'],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Only need createdAt here
    versionKey: false,
  }
);

// ── Unique Constraint ─────────────────────────────────────────────────────────
// A habit can only be completed ONCE per date — this enforces it at the DB level
// If you try to insert a duplicate, MongoDB throws a unique constraint error
HabitLogSchema.index({ habitId: 1, date: 1 }, { unique: true });

// Also index by userId + date for the "show all habits completed on this date" query
HabitLogSchema.index({ userId: 1, date: -1 });

export const HabitLog: Model<IHabitLog> = mongoose.model<IHabitLog>('HabitLog', HabitLogSchema);