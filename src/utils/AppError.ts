// Error "esperado" de la aplicación: lleva el código HTTP y un código legible.
// errorHandler lo convierte en { error: { code, message } }.
// Cualquier otro error (no AppError) se trata como 500.

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }

  static badRequest(message: string, details?: unknown) {
    return new AppError(400, "VALIDATION_ERROR", message, details);
  }

  static unauthorized(message: string) {
    return new AppError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message: string) {
    return new AppError(403, "FORBIDDEN", message);
  }

  static notFound(message: string) {
    return new AppError(404, "NOT_FOUND", message);
  }

  static conflict(message: string) {
    return new AppError(409, "CONFLICT", message);
  }
}
