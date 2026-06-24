import { ApiError } from './api-error';

export class BadRequestError extends ApiError {
  constructor(message = 'Bad request', details?: unknown) {
    super(400, message, details);
  }
}
