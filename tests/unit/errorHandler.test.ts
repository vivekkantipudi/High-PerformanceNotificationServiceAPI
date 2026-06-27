import { Request, Response, NextFunction } from 'express';
import { AppError, globalErrorHandler } from '../../src/middlewares/errorHandler';

/**
 * Unit Tests: Error Handler Middleware
 *
 * Strategy: Directly invoke globalErrorHandler with mock req/res/next objects.
 * Using mockReturnThis() on status() lets the chain res.status(xxx).json(...) work
 * cleanly, and we assert on res.status and res.json independently.
 */

/** Helper: build a fresh Express-compatible mock response each test */
function buildMockRes() {
  const json = jest.fn();
  const status = jest.fn().mockReturnThis(); // res.status(x) returns res itself
  return { status, json } as unknown as Response & {
    status: jest.Mock;
    json: jest.Mock;
  };
}

function buildMockReq(overrides: Partial<Request> = {}): Request {
  return {
    path: '/api/test',
    method: 'GET',
    ...overrides,
  } as Request;
}

// ─── AppError class ───────────────────────────────────────────────────────────

describe('AppError', () => {
  it('should create an AppError with the correct message and statusCode', () => {
    const error = new AppError('Resource not found', 404);

    expect(error.message).toBe('Resource not found');
    expect(error.statusCode).toBe(404);
    expect(error.isOperational).toBe(true);
  });

  it('should be an instance of both Error and AppError', () => {
    const error = new AppError('Forbidden', 403);

    expect(error instanceof Error).toBe(true);
    expect(error instanceof AppError).toBe(true);
  });

  it('should capture a stack trace', () => {
    const error = new AppError('Bad Request', 400);

    expect(error.stack).toBeDefined();
    expect(typeof error.stack).toBe('string');
  });

  it('should support various HTTP status codes', () => {
    [400, 401, 403, 404, 409, 422, 500].forEach((code) => {
      const err = new AppError(`Error ${code}`, code);
      expect(err.statusCode).toBe(code);
      expect(err.isOperational).toBe(true);
    });
  });
});

// ─── globalErrorHandler ───────────────────────────────────────────────────────

describe('globalErrorHandler', () => {
  let mockReq: Request;
  let mockRes: Response & { status: jest.Mock; json: jest.Mock };
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = buildMockReq();
    mockRes = buildMockRes();
    mockNext = jest.fn();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should respond with AppError status code and message for operational errors (404)', () => {
    const error = new AppError('Not found', 404);

    globalErrorHandler(error, mockReq, mockRes, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(404);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Not found' });
  });

  it('should respond with AppError status code and message for operational errors (400)', () => {
    const error = new AppError('Validation error', 400);

    globalErrorHandler(error, mockReq, mockRes, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Validation error' });
  });

  it('should respond with AppError status code and message for operational errors (500)', () => {
    const error = new AppError('Service unavailable', 503);

    globalErrorHandler(error, mockReq, mockRes, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(503);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Service unavailable' });
  });

  it('should respond with 400 for Mongoose ValidationError', () => {
    const error = new Error('Mongoose document validation failed');
    error.name = 'ValidationError';

    globalErrorHandler(error, mockReq, mockRes, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Database validation failed' });
  });

  it('should respond with 400 for Mongoose CastError', () => {
    const error = new Error('Cast to ObjectId failed for value "abc"');
    error.name = 'CastError';

    globalErrorHandler(error, mockReq, mockRes, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Invalid resource identifier' });
  });

  it('should respond with 500 and a safe generic message for unexpected errors', () => {
    const error = new Error('Database connection pool exhausted at redis://internal');

    globalErrorHandler(error, mockReq, mockRes, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'An unexpected error occurred' });
  });

  it('should NOT expose internal error message in the 500 response body', () => {
    const sensitiveError = new Error('SELECT * FROM users; DROP TABLE users;');

    globalErrorHandler(sensitiveError, mockReq, mockRes, mockNext);

    const jsonCallArg = (mockRes.json as jest.Mock).mock.calls[0]?.[0] as
      | Record<string, string>
      | undefined;

    expect(jsonCallArg).toBeDefined();
    expect(JSON.stringify(jsonCallArg)).not.toContain('SELECT');
    expect(JSON.stringify(jsonCallArg)).not.toContain('DROP TABLE');
    expect(JSON.stringify(jsonCallArg)).not.toContain('users');
  });

  it('should always log the error server-side regardless of error type', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    globalErrorHandler(new Error('Some error'), mockReq, mockRes, mockNext);

    expect(consoleSpy).toHaveBeenCalledTimes(1);
  });

  it('should log request path and method alongside the error', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const req = buildMockReq({ path: '/api/notifications', method: 'POST' });

    globalErrorHandler(new Error('Logged error'), req, mockRes, mockNext);

    const loggedObj = consoleSpy.mock.calls[0]?.[1] as
      | Record<string, unknown>
      | undefined;
    expect(loggedObj?.path).toBe('/api/notifications');
    expect(loggedObj?.method).toBe('POST');
  });
});
