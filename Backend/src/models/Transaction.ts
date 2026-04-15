// src/models/Transaction.ts
import mongoose, { Schema, Document, Model, Types } from 'mongoose';
import { TransactionType, TransactionCategory } from '../types';

export interface ITransaction extends Document {
  userId: Types.ObjectId;       // References User._id — every transaction belongs to one user
  type: TransactionType;
  title: string;
  amount: number;
  category: TransactionCategory;
  date: Date;
  notes?: string;
  isRecurring: boolean;
  recurringFrequency?: 'daily' | 'weekly' | 'monthly';
  receiptUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TransactionSchema = new Schema<ITransaction>(
  {
    // ref: 'User' links this to the User collection — enables Mongoose .populate()
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,  // Index because we query "all transactions for user X" VERY often
    },

    type: {
      type: String,
      enum: ['income', 'expense'],
      required: [true, 'Transaction type is required'],
    },

    title: {
      type: String,
      required: [true, 'Transaction title is required'],
      trim: true,
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },

    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
      // Round to 2 decimal places before saving
      // This prevents floating point weirdness in financial calculations
      set: (v: number) => Math.round(v * 100) / 100,
    },

    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: [
        // Expense categories
        'food', 'transport', 'rent', 'utilities', 'entertainment',
        'health', 'education', 'shopping', 'other',
        // Income categories
        'salary', 'freelance', 'investment', 'business', 'gift',
      ],
    },

    // The actual date of the transaction (could be past, for manual entry)
    // NOT createdAt — user might be entering a transaction from last week
    date: {
      type: Date,
      required: [true, 'Transaction date is required'],
      index: true,  // Index because we filter by date range constantly
    },

    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },

    isRecurring: {
      type: Boolean,
      default: false,
    },

    // Only required when isRecurring is true
    recurringFrequency: {
      type: String,
      enum: ['daily', 'weekly', 'monthly'],
    },

    receiptUrl: {
      type: String,  // Cloudinary URL — Phase 2 feature
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// ── Compound Index ────────────────────────────────────────────────────────────
// Most common query: "get all transactions for user X sorted by date"
// A compound index on both fields makes this query extremely fast
TransactionSchema.index({ userId: 1, date: -1 });

// Also index by type — for "all expenses this month" type queries
TransactionSchema.index({ userId: 1, type: 1, date: -1 });

export const Transaction: Model<ITransaction> = mongoose.model<ITransaction>(
  'Transaction',
  TransactionSchema
);