/**
 * Retry Utilities
 * 
 * This module provides robust retry logic with configurable strategies,
 * including exponential backoff, jitter, circuit breaking, and timeout handling.
 * All retry operations are designed to handle transient failures gracefully
 * while respecting resource limits and preventing thundering herd problems.
 * 
 * @module retry
 */

// Simple sleep utility (await this to add delays)
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Configuration options for retry operations
 */
export interface RetryOptions {
  /** Maximum number of retry attempts (default: 3) */
  maxAttempts?: number;
  /** Initial delay in milliseconds before first retry (default: 100) */
  initialDelayMs?: number;
  /** Maximum delay in milliseconds between retries (default: 30000) */
  maxDelayMs?: number;
  /** Multiplier for exponential backoff (default: 2) */
  backoffMultiplier?: number;
  /** Add random jitter to delays to prevent thundering herd (default: true) */
  jitter?: boolean;
  /** Maximum jitter factor (0-1, default: 0.3 = 30%) */
  jitterFactor?: number;
  /** Timeout for each individual attempt in milliseconds (default: 30000) */
  timeoutMs?: number;
  /** List of errors that should trigger retries */
  retryableErrors?: RetryableError[];
  /** Callback function called before each retry attempt */
  onRetry?: RetryCallback;
  /** Abort signal for cancellation */
  signal?: AbortSignal;
}

/**
 * Callback function for retry attempts
 */
export type RetryCallback = (attempt: number, error: Error, delay: number) => void;

/**
 * Types of errors that should trigger retries
 */
export enum RetryableError {
  /** Network connectivity issues */
  NETWORK_ERROR = 'NETWORK_ERROR',
  /** Request timeout */
  TIMEOUT = 'TIMEOUT',
  /** HTTP 429 Too Many Requests */
  RATE_LIMIT = 'RATE_LIMIT',
  /** HTTP 500 series server errors */
  SERVER_ERROR = 'SERVER_ERROR',
  /** Service temporarily unavailable (HTTP 503, 504) */
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  /** Database connection issues */
  DATABASE_ERROR = 'DATABASE_ERROR',
  /** Generic transient error */
  TRANSIENT = 'TRANSIENT',
}

/**
 * Retry configuration presets for common use cases
 */
export const RetryPresets = {
  /** Default retry for general API calls */
  DEFAULT: {
    maxAttempts: 3,
    initialDelayMs: 100,
    maxDelayMs: 30000,
    backoffMultiplier: 2,
    jitter: true,
    jitterFactor: 0.3,
    timeoutMs: 30000,
  },
  
  /** Quick retry for non-critical operations */
  QUICK: {
    maxAttempts: 2,
    initialDelayMs: 50,
    maxDelayMs: 5000,
    backoffMultiplier: 2,
    jitter: true,
    jitterFactor: 0.2,
    timeoutMs: 5000,
  },
  
  /** Aggressive retry for critical operations */
  AGGRESSIVE: {
    maxAttempts: 5,
    initialDelayMs: 200,
    maxDelayMs: 60000,
    backoffMultiplier: 2,
    jitter: true,
    jitterFactor: 0.2,
    timeoutMs: 60000,
  },
  
  /** LLM API retry with longer delays and higher tolerance */
  LLM_API: {
    maxAttempts: 4,
    initialDelayMs: 500,
    maxDelayMs: 120000,
    backoffMultiplier: 2,
    jitter: true,
    jitterFactor: 0.1,
    timeoutMs: 120000,
  },
  
  /** Database retry with shorter timeout */
  DATABASE: {
    maxAttempts: 3,
    initialDelayMs: 50,
    maxDelayMs: 10000,
    backoffMultiplier: 2,
    jitter: false,
    jitterFactor: 0,
    timeoutMs: 10000,
  },
  
  /** WebSocket retry for real-time connections */
  WEBSOCKET: {
    maxAttempts: 5,
    initialDelayMs: 100,
    maxDelayMs: 30000,
    backoffMultiplier: 1.5,
    jitter: true,
    jitterFactor: 0.3,
    timeoutMs: 10000,
  },
} as const;

/**
 * Result of a successful retry operation
 */
export interface RetrySuccess<T> {
  success: true;
  data: T;
  attempts: number;
  totalTimeMs: number;
}

/**
 * Result of a failed retry operation
 */
export interface RetryFailure {
  success: false;
  error: Error;
  attempts: number;
  totalTimeMs: number;
  lastDelayMs: number;
}

/**
 * Result of a retry operation (success or failure)
 */
export type RetryResult<T> = RetrySuccess<T> | RetryFailure;

/**
 * Determine delay before next retry attempt using exponential backoff with jitter
 * 
 * @param attempt - Current attempt number (1-indexed)
 * @param baseDelay - Base delay in milliseconds
 * @param multiplier - Backoff multiplier
 * @param maxDelay - Maximum delay cap
 * @param jitterFactor - Jitter factor (0-1)
 * @returns Calculated delay in milliseconds
 */
export function calculateBackoffDelay(
  attempt: number,
  baseDelay: number,
  multiplier: number,
  maxDelay: number,
  jitterFactor: number
): number {
  // Calculate exponential delay: base * multiplier^(attempt-1)
  const exponentialDelay = baseDelay * Math.pow(multiplier, attempt - 1);
  
  // Cap at maximum delay
  const cappedDelay = Math.min(exponentialDelay, maxDelay);
  
  // Apply jitter: random value between (1 - jitterFactor) and (1 + jitterFactor)
  const jitterRange = cappedDelay * jitterFactor;
  const randomJitter = (Math.random() * 2 - 1) * jitterRange;
  
  const finalDelay = Math.round(cappedDelay + randomJitter);
  
  // Ensure delay is at least 0
  return Math.max(0, finalDelay);
}

/**
 * Check if an error should trigger a retry
 * 
 * @param error - Error to evaluate
 * @param retryableErrors - Types of errors that should trigger retries
 * @returns True if error is retryable
 */
export function isRetryableError(
  error: unknown,
  retryableErrors: RetryableError[]
): boolean {
  if (!(error instanceof Error)) {
    return retryableErrors.includes(RetryableError.TRANSIENT);
  }
  
  // Always retry on generic transient errors
  if (retryableErrors.includes(RetryableError.TRANSIENT)) {
    return true;
  }
  
  // Check error message patterns
  const errorMessage = error.message.toLowerCase();
  
  if (
    errorMessage.includes('network') ||
    errorMessage.includes('connect') ||
    errorMessage.includes('socket') ||
    errorMessage.includes('econnreset') ||
    errorMessage.includes('enetunreach')
  ) {
    return retryableErrors.includes(RetryableError.NETWORK_ERROR);
  }
  
  if (
    errorMessage.includes('timeout') ||
    errorMessage.includes('etimedout') ||
    errorMessage.includes('timed out')
  ) {
    return retryableErrors.includes(RetryableError.TIMEOUT);
  }
  
  if (
    errorMessage.includes('429') ||
    errorMessage.includes('too many requests') ||
    errorMessage.includes('rate limit')
  ) {
    return retryableErrors.includes(RetryableError.RATE_LIMIT);
  }
  
  if (
    errorMessage.includes('500') ||
    errorMessage.includes('502') ||
    errorMessage.includes('503') ||
    errorMessage.includes('504') ||
    errorMessage.includes('internal server error')
  ) {
    return retryableErrors.includes(RetryableError.SERVER_ERROR);
  }
  
  if (
    errorMessage.includes('503') ||
    errorMessage.includes('service unavailable') ||
    errorMessage.includes('bad gateway')
  ) {
    return retryableErrors.includes(RetryableError.SERVICE_UNAVAILABLE);
  }
  
  if (
    errorMessage.includes('database') ||
    errorMessage.includes('connection') ||
    errorMessage.includes('sequelize') ||
    errorMessage.includes('prisma')
  ) {
    return retryableErrors.includes(RetryableError.DATABASE_ERROR);
  }
  
  return false;
}

/**
 * Execute a function with retry logic
 * 
 * @param fn - Async function to execute
 * @param options - Retry configuration options
 * @returns Promise resolving to retry result
 * @example
 * const result = await withRetry(
 *   async () => fetchDataFromAPI(),
 *   RetryPresets.LLM_API
 * );
 * 
 * if (!result.success) {
 *   console.error('Failed after retries:', result.error);
 * } else {
 *   console.log('Success after', result.attempts, 'attempts');
 * }
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<RetryResult<T>> {
  const startTime = Date.now();
  
  const {
    maxAttempts = 3,
    initialDelayMs = 100,
    maxDelayMs = 30000,
    backoffMultiplier = 2,
    jitter = true,
    jitterFactor = 0.3,
    timeoutMs = 30000,
    retryableErrors = [
      RetryableError.NETWORK_ERROR,
      RetryableError.TIMEOUT,
      RetryableError.RATE_LIMIT,
      RetryableError.SERVER_ERROR,
      RetryableError.SERVICE_UNAVAILABLE,
      RetryableError.TRANSIENT,
    ],
    onRetry,
    signal,
  } = options;
  
  // Check if already aborted
  if (signal?.aborted) {
    return {
      success: false,
      error: new Error('Operation aborted'),
      attempts: 0,
      totalTimeMs: Date.now() - startTime,
      lastDelayMs: 0,
    };
  }
  
  let lastError: Error | null = null;
  let lastDelayMs = 0;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // Check abort signal before each attempt
    if (signal?.aborted) {
      return {
        success: false,
        error: new Error('Operation aborted'),
        attempts: attempt - 1,
        totalTimeMs: Date.now() - startTime,
        lastDelayMs: 0,
      };
    }
    
    try {
      // Execute with optional timeout
      const result = await runWithTimeout(fn, timeoutMs);
      
      return {
        success: true,
        data: result,
        attempts: attempt,
        totalTimeMs: Date.now() - startTime,
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Don't retry if this was the last attempt
      if (attempt === maxAttempts) {
        break;
      }
      
      // Don't retry if error is not retryable
      if (!isRetryableError(error, retryableErrors)) {
        break;
      }
      
      // Calculate delay for next retry
      lastDelayMs = calculateBackoffDelay(
        attempt,
        initialDelayMs,
        backoffMultiplier,
        maxDelayMs,
        jitter ? jitterFactor : 0
      );
      
      // Call retry callback if provided
      if (onRetry) {
        onRetry(attempt, lastError, lastDelayMs);
      }
      
      // Wait before next attempt
      if (lastDelayMs > 0) {
        await sleep(lastDelayMs);
      }
    }
  }
  
  // All retries exhausted
  return {
    success: false,
    error: lastError || new Error('Operation failed after retries'),
    attempts: maxAttempts,
    totalTimeMs: Date.now() - startTime,
    lastDelayMs,
  };
}

/**
 * Run an async function with a timeout
 * 
 * @param fn - Function to execute
 * @param timeoutMs - Timeout in milliseconds
 * @param signal - Abort signal for cancellation
 * @returns Promise resolving to function result
 * @throws Error if timeout is exceeded
 */
export async function runWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Operation timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    
    // Handle abort signal
    const handleAbort = () => {
      clearTimeout(timeout);
      reject(new Error('Operation aborted'));
    };
    
    if (signal) {
      signal.addEventListener('abort', handleAbort);
    }
    
    // Execute the function
    fn()
      .then((result) => {
        clearTimeout(timeout);
        if (signal) {
          signal.removeEventListener('abort', handleAbort);
        }
        resolve(result);
      })
      .catch((error) => {
        clearTimeout(timeout);
        if (signal) {
          signal.removeEventListener('abort', handleAbort);
        }
        reject(error);
      });
  });
}

/**
 * Simple sleep utility (await this to add delays)
 * 
 * @param ms - Duration in milliseconds
 * @returns Promise that resolves after the delay
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Create a retry wrapper for a specific function
 * Useful for wrapping external API clients
 * 
 * @param fn - Function to wrap with retry
 * @param options - Retry configuration
 * @returns Wrapped function with automatic retry
 * @example
 * const fetchWithRetry = withRetry(
 *   (url: string) => fetch(url).then(r => r),
 *   RetryPresets.LLM_API
 * );
 * 
 * const result = await fetchWithRetry('https://api.example.com/data');
 */
export function createRetryWrapper<T extends (...args: unknown[]) => Promise<unknown>>(
  fn: T,
  options: RetryOptions = {}
): T {
  return ((...args: Parameters<T>) => {
    return withRetry(
      () => fn(...args) as Promise<ReturnType<T>>,
      options
    ).then((result) => {
      if (result.success) {
        return result.data;
      }
      throw result.error;
    }) as Promise<ReturnType<T>>;
  }) as T;
}

// ============================================================================
// Circuit Breaker Implementation
// ============================================================================

/**
 * Circuit breaker states
 */
export enum CircuitState {
  /** Circuit is closed, requests flow normally */
  CLOSED = 'CLOSED',
  /** Circuit is open, requests are blocked */
  OPEN = 'OPEN',
  /** Circuit is half-open, testing if service is healthy */
  HALF_OPEN = 'HALF_OPEN',
}

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerOptions {
  /** Number of failures before opening circuit (default: 5) */
  failureThreshold?: number;
  /** Time in ms to wait before attempting to close circuit (default: 60000) */
  resetTimeoutMs?: number;
  /** Success count required to close circuit from half-open (default: 3) */
  halfOpenSuccessThreshold?: number;
  /** Callback when circuit state changes */
  onStateChange?: (state: CircuitState) => void;
}

/**
 * Circuit breaker for preventing cascade failures
 * Uses the circuit breaker pattern to stop requests to failing services
 */
export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount: number = 0;
  private successCount: number = 0;
  private lastFailureTime: number = 0;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly halfOpenSuccessThreshold: number;
  private readonly onStateChange?: (state: CircuitState) => void;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeoutMs = options.resetTimeoutMs ?? 60000;
    this.halfOpenSuccessThreshold = options.halfOpenSuccessThreshold ?? 3;
    this.onStateChange = options.onStateChange;
  }

  /**
   * Get current circuit state
   */
  getState(): CircuitState {
    // Check if we should transition from OPEN to HALF_OPEN
    if (this.state === CircuitState.OPEN) {
      const timeSinceLastFailure = Date.now() - this.lastFailureTime;
      if (timeSinceLastFailure >= this.resetTimeoutMs) {
        this.setState(CircuitState.HALF_OPEN);
      }
    }
    return this.state;
  }

  /**
   * Check if requests are allowed through
   */
  isAllowed(): boolean {
    return this.getState() !== CircuitState.OPEN;
  }

  /**
   * Execute a function through the circuit breaker
   * 
   * @param fn - Function to execute
   * @returns Promise resolving to function result
   * @throws Error if circuit is open or if function fails
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.isAllowed()) {
      throw new Error('Circuit breaker is OPEN');
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  /**
   * Record a successful operation
   */
  private onSuccess(): void {
    if (this.state === CircuitState.HALF_OPEN) {
      this.successCount++;
      if (this.successCount >= this.halfOpenSuccessThreshold) {
        this.setState(CircuitState.CLOSED);
        this.failureCount = 0;
        this.successCount = 0;
      }
    } else {
      // Reset failure count on success in closed state
      this.failureCount = 0;
    }
  }

  /**
   * Record a failed operation
   */
  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.state === CircuitState.HALF_OPEN) {
      // Immediately open circuit on failure in half-open state
      this.setState(CircuitState.OPEN);
      this.successCount = 0;
    } else if (this.failureCount >= this.failureThreshold) {
      this.setState(CircuitState.OPEN);
    }
  }

  /**
   * Set circuit state and notify callback
   */
  private setState(newState: CircuitState): void {
    if (this.state !== newState) {
      this.state = newState;
      this.onStateChange?.(newState);
    }
  }

  /**
   * Manually reset the circuit breaker
   */
  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureTime = 0;
    this.onStateChange?.(CircuitState.CLOSED);
  }

  /**
   * Get circuit breaker statistics
   */
  getStats(): {
    state: CircuitState;
    failureCount: number;
    successCount: number;
    lastFailureTime: number;
  } {
    return {
      state: this.getState(),
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime,
    };
  }
}

export const retryUtils = {
  withRetry,
  runWithTimeout,
  sleep,
  createRetryWrapper,
  calculateBackoffDelay,
  isRetryableError,
  CircuitBreaker,
  CircuitState,
  RetryPresets,
  RetryableError,
  RetryOptions,
  RetryCallback,
};
