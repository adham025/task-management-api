/**
 * Base class for all operational (expected) errors. Carries an HTTP status code
 * and an `isOperational` flag so the centralized error handler can distinguish
 * "the client did something wrong" from "we crashed" and respond accordingly.
 */
export class ApiError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.details = details;
    this.name = this.constructor.name;
    Error.captureStackTrace?.(this, this.constructor);
  }
}
