export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const errors = {
  unauthorized: (message = 'Sign in to continue.') => new AppError(401, 'AUTHENTICATION_REQUIRED', message),
  forbidden: (message = 'You do not have permission to do this.') => new AppError(403, 'FORBIDDEN', message),
  notFound: (message = 'Not found.') => new AppError(404, 'NOT_FOUND', message),
  conflict: (message: string, details?: unknown) => new AppError(409, 'CONFLICT', message, details),
  validation: (message: string, details?: unknown) => new AppError(400, 'VALIDATION_ERROR', message, details),
  unprocessable: (code: string, message: string, details?: unknown) => new AppError(422, code, message, details),
  tooMany: (message = 'Too many requests. Try again later.') => new AppError(429, 'RATE_LIMITED', message),
  unavailable: (message: string) => new AppError(503, 'SERVICE_UNAVAILABLE', message),
};
