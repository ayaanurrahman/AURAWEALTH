// src/models/GoalContribution.ts
// Each time the user adds money toward a savings goal, one document is created here

import mongoose, { Schema, Document, Model, Types } from 'mongoose';

export interface IGoalContribution extends Document {
  goalId: Types.ObjectId;
  userId: Types.ObjectId;
  amount: number;
  date: Date;
  notes?: string;
  createdAt: Date;
}

const GoalContributionSchema = new Schema<IGoalContribution>(
  {
    goalId: {
      type: Schema.Types.ObjectId,
      ref: 'Goal',
      required: true,
      index: true,
    },

    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    amount: {
      type: Number,
      required: [true, 'Contribution amount is required'],
      min: [0.01, 'Contribution must be greater than 0'],
      set: (v: number) => Math.round(v * 100) / 100,
    },

    date: {
      type: Date,
      required: true,
      default: Date.now,
    },

    notes: {
      type: String,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

GoalContributionSchema.index({ goalId: 1, date: -1 });

export const GoalContribution: Model<IGoalContribution> = mongoose.model<IGoalContribution>(
  'GoalContribution',
  GoalContributionSchema
);