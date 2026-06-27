import { Request, Response, NextFunction } from 'express';

/**
 * Custom application error class for operational errors.
 *
 * Operational errors are expected failures (invalid input, not found, etc.)
 * that should be surfaced to the client with a specific HTTP status code.
 *
 * Programming bugs or unexpected failures should use plain Error objects
 * and will be caught and masked by the globalErrorHandler.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    // Restore prototype chain (required when extending built-in Error in TypeScript)
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Global Express error-handling middleware.
 *
 * Express identifies error handlers by their 4-argument signature (err, req, res, next).
 * This middleware must be registered LAST in the Express middleware chain.
 *
 * Security principle: Never expose stack traces or raw database errors to clients.
 * Operational errors get their message surfaced; programming bugs get a generic 500.
 */
export function globalErrorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  // next is required in Express error handler signature even if unused
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  // Always log the full error server-side for debugging
  console.error('[ErrorHandler]', {
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  // Operational errors: safe to surface the message to the client
  if (err instanceof AppError && err.isOperational) {
    res.status(err.statusCode).json({
      error: err.message,
    });
    return;
  }

  // Mongoose validation errors
  if (err.name === 'ValidationError') {
    res.status(400).json({
      error: 'Database validation failed',
    });
    return;
  }

  // Mongoose CastError (e.g. invalid ObjectId format)
  if (err.name === 'CastError') {
    res.status(400).json({
      error: 'Invalid resource identifier',
    });
    return;
  }

  // Generic / unexpected errors — DO NOT expose internals
  res.status(500).json({
    error: 'An unexpected error occurred',
  });
}
