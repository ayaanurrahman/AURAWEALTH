// src/config/db.ts
import mongoose from 'mongoose';
import { env } from './env';

// Retry logic state — we'll try to reconnect if the initial connection fails
let retryCount = 0;
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 5000; // 5 seconds between retries

export async function connectDB(): Promise<void> {
  try {
    // mongoose.connect returns the mongoose instance on success
    await mongoose.connect(env.MONGODB_URI, {
      // Mongoose 7+ doesn't need most legacy options, but these are still useful:

      // How long to wait for a connection to be established
      serverSelectionTimeoutMS: 5000,

      // How long a socket can stay inactive before being closed
      socketTimeoutMS: 45000,
    });

    // Reset retry count on successful connection
    retryCount = 0;

    console.log(`✅ MongoDB connected: ${mongoose.connection.host}`);

    // Log which database we're connected to — helpful to confirm dev vs prod
    console.log(`   Database: ${mongoose.connection.name}`);

  } catch (error) {
    console.error(`❌ MongoDB connection failed (attempt ${retryCount + 1}/${MAX_RETRIES}):`, error);

    retryCount++;

    if (retryCount < MAX_RETRIES) {
      // Wait and retry — useful when Docker/Atlas takes time to be ready
      console.log(`   Retrying in ${RETRY_DELAY_MS / 1000}s...`);
      setTimeout(connectDB, RETRY_DELAY_MS);
    } else {
      // After MAX_RETRIES, give up and crash
      // A crashed server is better than a zombie server with no DB connection
      console.error('   Max retries reached. Exiting process.');
      process.exit(1);
    }
  }
}

// ── Mongoose connection event listeners ─────────────────────────────────────
// These fire on state changes AFTER the initial connection

// Fires when connection is lost (e.g. Atlas maintenance, network blip)
mongoose.connection.on('disconnected', () => {
  console.warn('⚠️  MongoDB disconnected. Attempting reconnect...');
});

// Fires when Mongoose successfully reconnects after a disconnect
mongoose.connection.on('reconnected', () => {
  console.log('✅ MongoDB reconnected.');
});

// Fires on unrecoverable connection error
mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error:', err);
});

// Graceful shutdown — close DB connection when process exits
// This prevents connection leaks during restarts/deployments
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('MongoDB connection closed (SIGINT).');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await mongoose.connection.close();
  console.log('MongoDB connection closed (SIGTERM).');
  process.exit(0);
});