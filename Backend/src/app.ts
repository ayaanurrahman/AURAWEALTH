// src/app.ts
// Express application setup — all middleware and routes registered here
// Kept separate from server.ts so it can be imported in tests without starting the server

import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import { generalLimiter } from "./middleware/rateLimiter";
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/auth.routes';

const app: Application = express();

// ── Security Headers (Helmet) ──────────────────────────────────────────────────
// Helmet sets a bunch of HTTP headers that protect against common web vulnerabilities
// e.g. XSS, clickjacking, MIME sniffing, etc.
app.use(
  helmet({
    // Content Security Policy — restrict what sources can load scripts, styles, etc.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "https://res.cloudinary.com"],
        scriptSrc: ["'self'"],
        connectSrc: ["'self'"],
      },
    },
    // Cross-Origin Resource Policy
    crossOriginEmbedderPolicy: false, // Disable if causing issues with Cloudinary
  })
);

// ── CORS ───────────────────────────────────────────────────────────────────────
// Allow requests only from the frontend URL
// In production, this prevents other websites from calling your API
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman, curl in dev)
      if (!origin && env.NODE_ENV === 'development') {
        return callback(null, true);
      }

      // Allow the configured frontend URL
      if (origin === env.CLIENT_URL) {
        return callback(null, true);
      }

      // Block all other origins
      callback(new Error(`CORS blocked request from: ${origin}`));
    },
    credentials: true,  // CRITICAL: allows cookies to be sent cross-origin
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ── Body Parsers ───────────────────────────────────────────────────────────────
// Parse JSON request bodies — limit size to 10mb to prevent large payload attacks
app.use(express.json({ limit: '10mb' }));

// Parse URL-encoded form data
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Parse cookies — needed to read the refresh token HttpOnly cookie
app.use(cookieParser());

// ── General Rate Limiter ───────────────────────────────────────────────────────
// Apply to all routes — 100 requests per 15 minutes per IP
app.use(generalLimiter);

// ── Health Check ───────────────────────────────────────────────────────────────
// Simple endpoint to check if the server is alive
// Used by monitoring tools and deployment platforms
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'AURAWEALTH API is running',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// ── API Routes ─────────────────────────────────────────────────────────────────
// All routes are prefixed with /api/v1
// Version prefix allows us to release /api/v2 in the future without breaking v1 clients
app.use('/api/v1/auth', authRoutes);

// Placeholder routes — wired up in Week 2
// app.use('/api/v1/transactions', transactionRoutes);
// app.use('/api/v1/habits', habitRoutes);
// app.use('/api/v1/goals', goalRoutes);
// app.use('/api/v1/dashboard', dashboardRoutes);
// app.use('/api/v1/admin', adminRoutes);

// ── 404 Handler ────────────────────────────────────────────────────────────────
// Catches any request that doesn't match a registered route
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found.`,
  });
});

// ── Global Error Handler ───────────────────────────────────────────────────────
// MUST be last — Express identifies error handlers by their 4 parameters
app.use(errorHandler);

export default app;