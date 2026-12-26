/**
 * Application error taxonomy.
 *
 * Services throw typed errors; the error middleware maps them to HTTP responses.
 * Never leak internal details for 5xx errors (WORKFLOW.md §16 / coding-standards §6).
 */
export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "VALIDATION_FAILED"
  | "INTERNAL";

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  VALIDATION_FAILED: 422,
  INTERNAL: 500,
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;
  /** Errors with `expose = true` are safe to show the client. */
  readonly expose: boolean;

  constructor(code: ErrorCode, message: string, options?: { details?: unknown; cause?: unknown }) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = STATUS_BY_CODE[code];
    this.details = options?.details;
    this.expose = this.status < 500;
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }

  static badRequest(message: string, details?: unknown): AppError {
    return new AppError("BAD_REQUEST", message, { details });
  }
  static unauthorized(message = "Authentication required"): AppError {
    return new AppError("UNAUTHORIZED", message);
  }
  static forbidden(message = "Not permitted"): AppError {
    return new AppError("FORBIDDEN", message);
  }
  static notFound(message = "Not found"): AppError {
    return new AppError("NOT_FOUND", message);
  }
  static conflict(message: string, details?: unknown): AppError {
    return new AppError("CONFLICT", message, { details });
  }
  static validation(message = "Validation failed", details?: unknown): AppError {
    return new AppError("VALIDATION_FAILED", message, { details });
  }
  static internal(message = "Internal server error", cause?: unknown): AppError {
    return new AppError("INTERNAL", message, { cause });
  }
}

export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}
