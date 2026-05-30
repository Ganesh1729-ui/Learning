/**
 * Shared Observability Package
 * 
 * Provides comprehensive observability utilities including structured logging,
 * distributed tracing, metrics collection, and correlation ID management.
 */

import pino from 'pino';
import { AsyncLocalStorage } from 'async_hooks';

// ============================================================================
// Logger Configuration
// ============================================================================

/**
 * Logger configuration options
 */
export interface LoggerConfig {
  service: string;
  level?: 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';
  prettyPrint?: boolean;
  colorize?: boolean;
  redactFields?: string[];
}

/**
 * Default redact fields for security
 */
const DEFAULT_REDACT_FIELDS = [
  'password', 'hashedPassword', 'mfaSecret', 'apiKey', 'Authorization',
  'Cookie', 'set-cookie', 'secret', 'token', 'accessToken', 'refreshToken',
];

/**
 * Create Pino logger
 */
export function createWinstonLogger(config: LoggerConfig) {
  const {
    service,
    level = 'info',
    prettyPrint = false,
    colorize = true,
    redactFields = DEFAULT_REDACT_FIELDS,
  } = config;

  return pino({
    name: service,
    level,
    redact: {
      paths: redactFields,
      censor: '[REDACTED]',
    },
    base: {
      service,
      version: process.env.npm_package_version || '1.0.0',
      pid: process.pid,
      hostname: process.env.HOSTNAME || require('os').hostname(),
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

// ============================================================================
// Async Local Storage for Request Context
// ============================================================================

export const asyncLocalStorage = new AsyncLocalStorage<Map<string, unknown>>();

export function getRequestContext(): Map<string, unknown> | undefined {
  return asyncLocalStorage.getStore();
}

export function runWithContext<T>(
  context: Record<string, unknown>,
  fn: () => T
): T {
  const contextMap = new Map(Object.entries(context));
  return asyncLocalStorage.run(contextMap, fn);
}

// ============================================================================
// Structured Log Helpers
// ============================================================================

export const LogLevel = {
  EMERGENCY: 'emergency',
  ALERT: 'alert',
  CRITICAL: 'critical',
  ERROR: 'error',
  WARNING: 'warn',
  NOTICE: 'notice',
  INFO: 'info',
  DEBUG: 'debug',
  TRACE: 'trace',
} as const;

export function logHttpRequest(
  logger: pino.Logger,
  options: {
    method: string;
    url: string;
    statusCode: number;
    duration: number;
    traceId?: string;
    userId?: string;
    requestId?: string;
  }
) {
  const { method, url, statusCode, duration, traceId, userId, requestId } = options;
  const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';

  logger[level]({
    msg: `${method} ${url}`,
    http: { method, url, statusCode, duration },
    traceId, userId, requestId,
  });
}

// ============================================================================
// Metrics Export
// ============================================================================

export class MetricsRegistry {
  private counters = new Map<string, number>();
  private gauges = new Map<string, number>();
  private histograms = new Map<string, number[]>();

  counter(name: string, value = 1): void {
    this.counters.set(name, (this.counters.get(name) || 0) + value);
  }

  gauge(name: string, value: number): void {
    this.gauges.set(name, value);
  }

  histogram(name: string, value: number): void {
    const values = this.histograms.get(name) || [];
    values.push(value);
    if (values.length > 1000) values.shift();
    this.histograms.set(name, values);
  }

  percentile(name: string, p: number): number {
    const values = this.histograms.get(name) || [];
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[Math.max(0, index)];
  }

  toPrometheusFormat(): string {
    const lines: string[] = [];

    for (const [name, value] of this.counters) {
      lines.push(`# HELP ${name} ${name}`);
      lines.push(`# TYPE ${name} counter`);
      lines.push(`${name} ${value}`);
    }

    for (const [name, value] of this.gauges) {
      lines.push(`# HELP ${name} ${name}`);
      lines.push(`# TYPE ${name} gauge`);
      lines.push(`${name} ${value}`);
    }

    for (const [name, values] of this.histograms) {
      if (values.length === 0) continue;
      const sum = values.reduce((a, b) => a + b, 0);
      lines.push(`# HELP ${name} ${name}`);
      lines.push(`# TYPE ${name} histogram`);
      lines.push(`${name}_sum ${sum}`);
      lines.push(`${name}_count ${values.length}`);
    }

    return lines.join('\n');
  }
}

export const metrics = new MetricsRegistry();

// ============================================================================
// Tracing
// ============================================================================

export type ComponentHealthStatus = 'healthy' | 'degraded' | 'unhealthy';

export interface HealthCheckResult {
  component: string;
  status: ComponentHealthStatus;
  latencyMs?: number;
  message?: string;
  timestamp: Date;
}

export async function withHealthCheck(
  component: string,
  fn: () => Promise<void>,
  timeoutMs = 5000
): Promise<HealthCheckResult> {
  const startTime = Date.now();

  try {
    await Promise.race([
      fn(),
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error('Timeout')), timeoutMs)),
    ]);
    return {
      component,
      status: 'healthy',
      latencyMs: Date.now() - startTime,
      timestamp: new Date(),
    };
  } catch (error) {
    return {
      component,
      status: 'unhealthy',
      latencyMs: Date.now() - startTime,
      message: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date(),
    };
  }
}

export default {
  createWinstonLogger,
  asyncLocalStorage,
  getRequestContext,
  runWithContext,
  LogLevel,
  logHttpRequest,
  MetricsRegistry,
  metrics,
  withHealthCheck,
};
