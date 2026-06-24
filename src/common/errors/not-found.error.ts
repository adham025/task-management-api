import { ApiError } from './api-error';

export class NotFoundError extends ApiError {
  constructor(message = 'Resource not found', details?: unknown) {
    super(404, message, details);
  }
}
