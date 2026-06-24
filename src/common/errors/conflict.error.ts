import { ApiError } from './api-error';

export class ConflictError extends ApiError {
  constructor(message = 'Resource already exists', details?: unknown) {
    super(409, message, details);
  }
}
