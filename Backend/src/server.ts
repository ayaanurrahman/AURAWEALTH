// server.ts (in root of /server — NOT inside /src)
// This is the entry point. It:
// 1. Loads .env
// 2. Validates environment variables
// 3. Connects to MongoDB
// 4. Starts the HTTP server

import 'dotenv/config'; // Load .env file FIRST — before importing anything that reads env vars
import { env } from "./config/env";   // Now safe to validate
import { connectDB } from './config/db';
import app from './app';

async function startServer(): Promise<void> {
  try {
    // Connect to MongoDB before accepting any requests
    await connectDB();

    // Start listening for HTTP requests
    const server = app.listen(env.PORT, () => {
      console.log(`\n🚀 AURAWEALTH API running`);
      console.log(`   Mode:        ${env.NODE_ENV}`);
      console.log(`   Port:        ${env.PORT}`);
      console.log(`   Health:      http://localhost:${env.PORT}/health`);
      console.log(`   API base:    http://localhost:${env.PORT}/api/v1\n`);
    });

    // Graceful shutdown — finish in-flight requests before closing
    // This prevents dropped requests during deployments
    process.on('SIGTERM', () => {
      console.log('SIGTERM received. Closing server gracefully...');
      server.close(() => {
        console.log('HTTP server closed.');
        process.exit(0);
      });
    });

  } catch (err) {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  }
}

startServer();