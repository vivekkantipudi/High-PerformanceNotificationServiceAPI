import express, { Application, Request, Response, NextFunction } from 'express';
import notificationRoutes from './routes/notificationRoutes';
import { globalErrorHandler } from './middlewares/errorHandler';

/**
 * Creates and configures the Express application.
 *
 * Exported as a factory function (rather than a singleton) so that
 * integration tests can create fresh app instances without port conflicts.
 */
export function createApp(): Application {
  const app = express();

  // ─── Body Parsing Middleware ────────────────────────────────────────────────
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // ─── Security Headers (minimal, without extra dependencies) ─────────────────
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
  });

  // ─── Health Check ────────────────────────────────────────────────────────────
  /**
   * GET /health
   *
   * Used by Docker Compose health checks and load balancers to verify
   * the application is running and accepting connections.
   */
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'notification-service',
      timestamp: new Date().toISOString(),
    });
  });

  // ─── API Routes ──────────────────────────────────────────────────────────────
  app.use('/api/notifications', notificationRoutes);

  // ─── 404 Handler ─────────────────────────────────────────────────────────────
  /**
   * Catches requests to routes that don't exist.
   * Must be defined after all valid routes.
   */
  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      error: `Route not found`,
    });
  });

  // ─── Global Error Handler ────────────────────────────────────────────────────
  /**
   * Express identifies error handlers by the 4-argument signature.
   * Must be registered LAST, after all routes and middleware.
   */
  app.use(globalErrorHandler);

  return app;
}
