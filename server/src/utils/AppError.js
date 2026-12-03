export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const Errors = {
  badRequest: (message = 'Bad request', details = null, code = 'BAD_REQUEST') =>
    new AppError(message, 400, code, details),
  unauthorized: (message = 'Authentication required', code = 'UNAUTHORIZED') =>
    new AppError(message, 401, code),
  forbidden: (message = 'You do not have permission to perform this action', code = 'FORBIDDEN') =>
    new AppError(message, 403, code),
  notFound: (message = 'Resource not found', code = 'NOT_FOUND') =>
    new AppError(message, 404, code),
  conflict: (message = 'Resource already exists', code = 'CONFLICT') =>
    new AppError(message, 409, code),
};
