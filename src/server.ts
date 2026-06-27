import dotenv from 'dotenv';

// Load .env file BEFORE importing any module that reads environment variables
dotenv.config();

import { createApp } from './app';
import { connectDatabase } from './config/database';

const PORT = parseInt(process.env.PORT ?? '3000', 10);

async function bootstrap(): Promise<void> {
  try {
    // 1. Connect to MongoDB before binding the HTTP server
    await connectDatabase();
    console.log('[Server] Database connection established');

    // 2. Create the Express application
    const app = createApp();

    // 3. Start listening for HTTP traffic
    app.listen(PORT, () => {
      console.log(`[Server] Notification Service running on port ${PORT}`);
      console.log(`[Server] Health check: http://localhost:${PORT}/health`);
      console.log(`[Server] Environment: ${process.env.NODE_ENV ?? 'development'}`);
    });
  } catch (error) {
    console.error('[Server] Failed to start:', error);
    process.exit(1);
  }
}

// Handle unhandled promise rejections gracefully
process.on('unhandledRejection', (reason: unknown) => {
  console.error('[Server] Unhandled promise rejection:', reason);
  process.exit(1);
});

// Handle uncaught exceptions gracefully
process.on('uncaughtException', (error: Error) => {
  console.error('[Server] Uncaught exception:', error);
  process.exit(1);
});

bootstrap();
