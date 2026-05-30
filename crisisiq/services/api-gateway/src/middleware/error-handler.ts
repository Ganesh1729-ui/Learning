/**
 * Error Handler Middleware
 * 
 * Centralized error handling for the API Gateway.
 * Converts all errors to consistent API response format,
 * handles validation errors, and logs appropriately.
 * 
 * @module middleware/error-handler
 */

import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { errorUtils } from '@crisisiq/shared-utils';
import { createWinstonLogger } from '@crisisiq/shared-observability';

const logger = createWinstonLogger({
  service: 'api-gateway',
  component: 'error-handler',
});

/**
 * Custom error response structure
 */
interface ErrorResponse {
  success: false;
  data: null;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
    fieldErrors?: Array<{
      field: string;
      message: string;
      code: string;
    }>;
  };
  request_id: string;
  timestamp: string;
}

/**
 * Map HTTP status codes to appropriate log levels
 */
function getLogLevel(statusCode: number): 'error' | 'warn' | 'info' {
  if (statusCode >= 500) return 'error';
  if (statusCode >= 400) return 'warn';
  return 'info';
}

/**
 * Determine status code from error type
 */
function determineStatusCode(error: FastifyError | Error): number {
  if ('statusCode' in error) {
    return error.statusCode || 500;
  }

  if (error instanceof errorUtils.ValidationError) {
    return 400;
  }

  if (error instanceof errorUtils.AuthenticationError) {
    return 401;
  }

  if (error instanceof errorUtils.BusinessError) {
    return 422;
  }

  if (error instanceof errorUtils.NotFoundError) {
    return 404;
  }

  if (error instanceof errorUtils.ExternalServiceError) {
    return 503;
  }

  if (error instanceof errorUtils.AIError) {
    return 500;
  }

  return 500;
}

/**
 * Format Zod validation errors to field error format
 */
function formatZodErrors(zodError: ZodError): Array<{ field: string; message: string; code: string }> {
  return zodError.errors.map((issue) => {
    const path = issue.path.join('.') || 'unknown';
    return {
      field: path,
      message: issue.message,
      code: 'VALIDATION_ERROR',
    };
  });
}

/**
 * Convert any error to a consistent API response format
 */
function formatErrorResponse(
  error: FastifyError | Error,
  requestId: string
): ErrorResponse {
  let statusCode = determineStatusCode(error);
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected error occurred';
  let details: Record<string, unknown> | undefined;
  let fieldErrors: ErrorResponse['error']['fieldErrors'] | undefined;

  // Handle Fastify errors
  if ('statusCode' in error && 'validation' in error) {
    code = 'VALIDATION_FAILED';
    message = 'Request validation failed';
    details = { validation: error.validation };
    
    if (error instanceof ZodError) {
      fieldErrors = formatZodErrors(error);
    }
  }

  // Handle AppError instances
  if (error instanceof errorUtils.AppError) {
    statusCode = error.statusCode;
    code = error.code;
    message = error.message;
    details = error.details;

    if (error instanceof errorUtils.ValidationError && error.fieldErrors) {
      fieldErrors = error.fieldErrors.map((fe) => ({
        field: fe.field,
        message: fe.message,
        code: fe.code,
      }));
    }
  }

  // Handle Zod errors
  if (error instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_FAILED';
    message = 'Request validation failed';
    fieldErrors = formatZodErrors(error);
  }

  // Handle standard errors
  if (error instanceof Error && !(error instanceof errorUtils.AppError)) {
    code = 'INTERNAL_ERROR';
    message = process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : error.message;
  }

  return {
    success: false,
    data: null,
    error: {
      code,
      message,
      details,
      fieldErrors,
    },
    request_id: requestId,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Check if error should be reported to error tracking service
 */
function shouldReport(statusCode: number): boolean {
  // Don't report expected client errors
  if (statusCode === 404 || statusCode === 429 || statusCode === 401) {
    return false;
  }

  // Report server errors
  if (statusCode >= 500) {
    return true;
  }

  return false;
}

/**
 * Main error handler for Fastify
 * Converts all errors to consistent JSON responses
 */
export async function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  // Get request ID for correlation
  const requestId = request.id;

  // Determine HTTP status code
  const statusCode = determineStatusCode(error);

  // Format error response
  const response = formatErrorResponse(error, requestId);

  // Log error with appropriate level
  const logLevel = getLogLevel(statusCode);
  const logData = {
    requestId,
    method: request.method,
    url: request.url,
    statusCode,
    code: response.error.code,
    userId: request.context?.userId,
    stack: process.env.NODE_ENV !== 'production' && error instanceof Error ? error.stack : undefined,
  };

  logger[logLevel](error, 'Request error', logData);

  // Report to error tracking if needed
  if (shouldReport(statusCode) && statusCode >= 500) {
    // Here you would send to Sentry, Datadog, etc.
    // await sentry.captureException(error, { request });
  }

  // Send response
  await reply.status(statusCode).send(response);
}

/**
 * Create a validation error from a Zod error
 * Used by route handlers to return fast validation errors
 */
export function createValidationError(zodError: ZodError): errorUtils.ValidationError {
  const fieldErrors = formatZodErrors(zodError).map((fe) => ({
    field: fe.field,
    message: fe.message,
    code: fe.code,
    value: undefined,
  }));

  return new errorUtils.ValidationError(
    'Request validation failed',
    'VALIDATION_FAILED',
    { fieldErrors },
    fieldErrors
  );
}

/**
 * Create a not found error
 */
export function createNotFoundError(resourceType: string, resourceId?: string): errorUtils.NotFoundError {
  const message = resourceId
    ? `${resourceType} with ID ${resourceId} not found`
    : `${resourceType} not found`;

  return new errorUtils.NotFoundError(message, resourceType, resourceId);
}

/**
 * Create an unauthorized error
 */
export function createUnauthorizedError(code: keyof typeof errorUtils.AuthErrorCodes = 'INVALID_CREDENTIALS'): errorUtils.AuthenticationError {
  return new errorUtils.AuthenticationError(
    'Authentication required',
    code
  );
}

/**
 * Create a forbidden error
 */
export function createForbiddenError(message = 'Access denied'): errorUtils.AuthenticationError {
  return new errorUtils.AuthenticationError(
    message,
    'PERMISSION_DENIED'
  );
}

/**
 * Check if error is a client error (4xx)
 */
export function isClientError(error: Error): boolean {
  if (error instanceof errorUtils.AppError) {
    return error.statusCode >= 400 && error.statusCode < 500;
  }
  return false;
}

/**
 * Check if error is a server error (5xx)
 */
export function isServerError(error: Error): boolean {
  if (error instanceof errorUtils.AppError) {
    return error.statusCode >= 500;
  }
  return false;
}
