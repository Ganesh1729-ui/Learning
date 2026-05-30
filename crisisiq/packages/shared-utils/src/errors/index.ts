/**
 * Error Classes and Utilities
 * 
 * This module defines custom error classes used throughout CrisisIQ,
 * providing consistent error handling, categorization, and HTTP status mapping.
 * All errors are designed to be serializable for API responses.
 * 
 * @module errors
 */

/**
 * Base error class for CrisisIQ application errors
 * Provides consistent error structure with code, message, status, and details
 */
export class AppError extends Error {
  /** Unique error code for programmatic handling */
  public readonly code: string;
  /** HTTP status code */
  public readonly statusCode: number;
  /** Additional error context */
  public readonly details?: Record<string, unknown>;
  /** Whether this error should be logged */
  public readonly loggable: boolean;
  /** Original error for debugging */
  public readonly cause?: Error;

  constructor(
    message: string,
    code: string,
    statusCode: number = 500,
    details?: Record<string, unknown>,
    cause?: Error
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.loggable = statusCode >= 500;
    this.cause = cause;
    
    // Maintains proper stack trace in V8 engines
    Error.captureStackTrace(this, this.constructor);
  }

  /**
   * Convert error to JSON-serializable object
   * Used for API responses and logging
   */
  toJSON(): ErrorResponse {
    return {
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
    };
  }
}

/**
 * Error response structure for API
 */
export interface ErrorResponse {
  code: string;
  message: string;
  statusCode: number;
  details?: Record<string, unknown>;
}

/**
 * Authentication error codes
 */
export const AuthErrorCodes = {
  INVALID_CREDENTIALS: 'AUTH_001',
  TOKEN_EXPIRED: 'AUTH_002',
  TOKEN_INVALID: 'AUTH_003',
  TOKEN_NOT_PROVIDED: 'AUTH_004',
  INVALID_REFRESH_TOKEN: 'AUTH_005',
  MFA_REQUIRED: 'AUTH_006',
  MFA_INVALID_CODE: 'AUTH_007',
  ACCOUNT_LOCKED: 'AUTH_008',
  ACCOUNT_DISABLED: 'AUTH_009',
  EMAIL_NOT_VERIFIED: 'AUTH_010',
  PERMISSION_DENIED: 'AUTH_011',
  RATE_LIMIT_EXCEEDED: 'AUTH_012',
  REGISTRATION_DISABLED: 'AUTH_013',
  EMAIL_ALREADY_EXISTS: 'AUTH_014',
  PASSWORD_WEAK: 'AUTH_015',
} as const;

/**
 * Authentication errors
 */
export class AuthenticationError extends AppError {
  constructor(
    message: string,
    code: keyof typeof AuthErrorCodes,
    details?: Record<string, unknown>
  ) {
    super(message, AuthErrorCodes[code], getAuthStatusCode(code), details);
  }
}

function getAuthStatusCode(code: keyof typeof AuthErrorCodes): number {
  switch (code) {
    case 'INVALID_CREDENTIALS':
    case 'TOKEN_INVALID':
    case 'MFA_INVALID_CODE':
    case 'INVALID_REFRESH_TOKEN':
      return 401;
    case 'TOKEN_EXPIRED':
    case 'TOKEN_NOT_PROVIDED':
    case 'MFA_REQUIRED':
      return 401;
    case 'PERMISSION_DENIED':
      return 403;
    case 'ACCOUNT_LOCKED':
    case 'ACCOUNT_DISABLED':
      return 403;
    case 'EMAIL_NOT_VERIFIED':
      return 403;
    case 'RATE_LIMIT_EXCEEDED':
    case 'REGISTRATION_DISABLED':
      return 429;
    case 'EMAIL_ALREADY_EXISTS':
      return 409;
    default:
      return 401;
  }
}

/**
 * Validation error codes
 */
export const ValidationErrorCodes = {
  VALIDATION_FAILED: 'VAL_001',
  INVALID_INPUT: 'VAL_002',
  MISSING_FIELD: 'VAL_003',
  INVALID_FORMAT: 'VAL_004',
  INVALID_ENUM_VALUE: 'VAL_005',
  SCHEMA_VIOLATION: 'VAL_006',
  FILE_TOO_LARGE: 'VAL_007',
  FILE_TYPE_NOT_ALLOWED: 'VAL_008',
  QUOTA_EXCEEDED: 'VAL_009',
} as const;

/**
 * Validation errors for invalid input data
 */
export class ValidationError extends AppError {
  /** Array of field-specific validation errors */
  public readonly fieldErrors?: FieldError[];

  constructor(
    message: string,
    code: keyof typeof ValidationErrorCodes = 'VALIDATION_FAILED',
    details?: Record<string, unknown>,
    fieldErrors?: FieldError[]
  ) {
    super(message, ValidationErrorCodes[code], 400, details);
    this.fieldErrors = fieldErrors;
  }

  toJSON(): ErrorResponse {
    return {
      ...super.toJSON(),
      details: {
        ...this.details,
        fieldErrors: this.fieldErrors,
      },
    };
  }
}

/**
 * Individual field validation error
 */
export interface FieldError {
  field: string;
  message: string;
  code: string;
  value?: unknown;
}

/**
 * Resource error codes
 */
export const ResourceErrorCodes = {
  NOT_FOUND: 'RES_001',
  ALREADY_EXISTS: 'RES_002',
  CONFLICT: 'RES_003',
  GONE: 'RES_004',
  DELETED: 'RES_005',
} as const;

/**
 * Resource not found error
 */
export class NotFoundError extends AppError {
  /** Type of resource that was not found */
  public readonly resourceType: string;
  /** ID of resource that was not found */
  public readonly resourceId?: string;

  constructor(
    message: string,
    resourceType: string,
    resourceId?: string
  ) {
    super(message, ResourceErrorCodes.NOT_FOUND, 404, {
      resourceType,
      resourceId,
    });
    this.resourceType = resourceType;
    this.resourceId = resourceId;
  }
}

/**
 * Resource already exists error
 */
export class ConflictError extends AppError {
  constructor(
    message: string,
    code: keyof typeof ResourceErrorCodes = 'ALREADY_EXISTS'
  ) {
    super(message, ResourceErrorCodes[code], 409);
  }
}

/**
 * Business logic error codes
 */
export const BusinessErrorCodes = {
  BUSINESS_RULE_VIOLATION: 'BIZ_001',
  QUOTA_EXCEEDED: 'BIZ_002',
  SUBSCRIPTION_REQUIRED: 'BIZ_003',
  TIER_UPGRADE_REQUIRED: 'BIZ_004',
  OPERATION_NOT_ALLOWED: 'BIZ_005',
  MAINTENANCE_MODE: 'BIZ_006',
} as const;

/**
 * Business logic errors
 */
export class BusinessError extends AppError {
  constructor(
    message: string,
    code: keyof typeof BusinessErrorCodes = 'BUSINESS_RULE_VIOLATION',
    details?: Record<string, unknown>
  ) {
    super(message, BusinessErrorCodes[code], 422, details);
  }
}

/**
 * Database error codes
 */
export const DatabaseErrorCodes = {
  CONNECTION_FAILED: 'DB_001',
  QUERY_FAILED: 'DB_002',
  TRANSACTION_FAILED_OPTIMISTIC_LOCK: 'DB_003',
  CONSTRAINT_VIOLATION: 'DB_004',
  MIGRATION_FAILED: 'DB_005',
} as const;

/**
 * Database operation errors
 */
export class DatabaseError extends AppError {
  constructor(
    message: string,
    code: keyof typeof DatabaseErrorCodes,
    cause?: Error
  ) {
    super(message, DatabaseErrorCodes[code], 503, undefined, cause);
    this.loggable = true;
  }
}

/**
 * External service error codes
 */
export const ExternalServiceErrorCodes = {
  SERVICE_UNAVAILABLE: 'EXT_001',
  SERVICE_TIMEOUT: 'EXT_002',
  RATE_LIMIT_EXCEEDED: 'EXT_003',
  API_KEY_EXPIRED: 'EXT_004',
  REQUEST_FAILED: 'EXT_005',
} as const;

/**
 * External service errors (APIs, databases, etc.)
 */
export class ExternalServiceError extends AppError {
  /** Name of the external service */
  public readonly serviceName: string;

  constructor(
    message: string,
    serviceName: string,
    code: keyof typeof ExternalServiceErrorCodes = 'SERVICE_UNAVAILABLE',
    cause?: Error
  ) {
    super(message, ExternalServiceErrorCodes[code], getExternalServiceStatusCode(code), {
      serviceName,
    }, cause);
    this.serviceName = serviceName;
    this.loggable = true;
  }
}

function getExternalServiceStatusCode(code: keyof typeof ExternalServiceErrorCodes): number {
  switch (code) {
    case 'SERVICE_UNAVAILABLE':
      return 503;
    case 'SERVICE_TIMEOUT':
      return 504;
    case 'RATE_LIMIT_EXCEEDED':
      return 429;
    default:
      return 502;
  }
}

/**
 * LLM/AI operation error codes
 */
export const AIErrorCodes = {
  MODEL_UNAVAILABLE: 'AI_001',
  MODEL_TIMEOUT: 'AI_002',
  CONTENT_FILTERED: 'AI_003',
  PROMPT_TOO_LONG: 'AI_004',
  RATE_LIMIT_EXCEEDED: 'AI_005',
  COSTS_EXCEEDED: 'AI_006',
  CIRCUIT_BREAKER_OPEN: 'AI_007',
  PROMPT_INJECTION_DETECTED: 'AI_008',
  ANALYSIS_TIMEOUT: 'AI_009',
} as const;

/**
 * AI/LLM operation errors
 */
export class AIError extends AppError {
  /** LLM provider name */
  public readonly provider?: string;
  /** Model that failed */
  public readonly model?: string;

  constructor(
    message: string,
    code: keyof typeof AIErrorCodes,
    details?: Record<string, unknown>,
    cause?: Error
  ) {
    super(message, AIErrorCodes[code], getAIStatusCode(code), details, cause);
    this.provider = details?.provider as string | undefined;
    this.model = details?.model as string | undefined;
  }
}

function getAIStatusCode(code: keyof typeof AIErrorCodes): number {
  switch (code) {
    case 'MODEL_UNAVAILABLE':
      return 503;
    case 'MODEL_TIMEOUT':
    case 'ANALYSIS_TIMEOUT':
      return 504;
    case 'RATE_LIMIT_EXCEEDED':
    case 'COSTS_EXCEEDED':
      return 429;
    case 'CONTENT_FILTERED':
    case 'PROMPT_INJECTION_DETECTED':
      return 400;
    default:
      return 500;
  }
}

/**
 * System error codes for infrastructure issues
 */
export const SystemErrorCodes = {
  INTERNAL_ERROR: 'SYS_001',
  BAD_GATEWAY: 'SYS_002',
  SERVICE_UNAVAILABLE: 'SYS_003',
  HEALTH_CHECK_FAILED: 'SYS_004',
} as const;

/**
 * System/infrastructure errors
 */
export class SystemError extends AppError {
  constructor(
    message: string,
    code: keyof typeof SystemErrorCodes = 'INTERNAL_ERROR',
    cause?: Error
  ) {
    super(message, SystemErrorCodes[code], getSystemStatusCode(code), undefined, cause);
    this.loggable = true;
  }
}

function getSystemStatusCode(code: keyof typeof SystemErrorCodes): number {
  switch (code) {
    case 'INTERNAL_ERROR':
      return 500;
    case 'BAD_GATEWAY':
      return 502;
    case 'SERVICE_UNAVAILABLE':
    case 'HEALTH_CHECK_FAILED':
      return 503;
    default:
      return 500;
  }
}

// ============================================================================
// Error Factory Functions
// ============================================================================

/**
 * Create a normalized error from various error types
 * Useful for error handling middleware
 * 
 * @param error - Any error type
 * @returns Normalized AppError instance
 */
export function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  
  if (error instanceof Error) {
    return new SystemError(
      process.env.NODE_ENV === 'production' 
        ? 'An unexpected error occurred' 
        : error.message,
      'INTERNAL_ERROR',
      error
    );
  }
  
  return new SystemError(
    'An unknown error occurred',
    'INTERNAL_ERROR'
  );
}

/**
 * Check if error is a client error (4xx status code)
 * 
 * @param error - Error to check
 * @returns True if client error
 */
export function isClientError(error: AppError): boolean {
  return error.statusCode >= 400 && error.statusCode < 500;
}

/**
 * Check if error is a server error (5xx status code)
 * 
 * @param error - Error to check
 * @returns True if server error
 */
export function isServerError(error: AppError): boolean {
  return error.statusCode >= 500;
}

/**
 * Check if error should be reported to error tracking service
 * 
 * @param error - Error to check
 * @returns True if should be reported
 */
export function shouldReportError(error: AppError): boolean {
  // Don't report expected errors
  if (error.statusCode === 404 || error.statusCode === 429) {
    return false;
  }
  
  // Report server errors
  if (error.statusCode >= 500) {
    return true;
  }
  
  // Check loggable flag
  return error.loggable;
}

export const errorUtils = {
  normalizeError,
  isClientError,
  isServerError,
  shouldReportError,
  AppError,
  AuthenticationError,
  ValidationError,
  NotFoundError,
  ConflictError,
  BusinessError,
  DatabaseError,
  ExternalServiceError,
  AIError,
  SystemError,
  AuthErrorCodes,
  ValidationErrorCodes,
  ResourceErrorCodes,
  BusinessErrorCodes,
  DatabaseErrorCodes,
  ExternalServiceErrorCodes,
  AIErrorCodes,
  SystemErrorCodes,
};
