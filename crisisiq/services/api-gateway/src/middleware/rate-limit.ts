/**
 * Rate Limit Middleware
 * 
 * Implements distributed rate limiting using Redis sliding window algorithm.
 * Supports per-user and per-IP limits with configurable tiers.
 * 
 * @module middleware/rate-limit
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fp from 'fastify-plugin';
import { errorUtils } from '@crisisiq/shared-utils';

interface RateLimitMiddlewareOptions {
  rateLimits: {
    free: { max: number; timeWindow: string };
    professional: { max: number; timeWindow: string };
    enterprise: { max: number; timeWindow: string };
  };
  redis: any;
}

/**
 * Rate limit tier configuration
 */
interface RateLimitConfig {
  max: number;
  windowMs: number;
}

/**
 * Parse time window string to milliseconds
 */
function parseTimeWindow(timeWindow: string): number {
  const match = timeWindow.match(/^(\d+)\s*(second|minute|hour|day)s?$/i);
  if (!match) return 60000; // Default to 1 minute

  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case 'second':
      return value * 1000;
    case 'minute':
      return value * 60 * 1000;
    case 'hour':
      return value * 60 * 60 * 1000;
    case 'day':
      return value * 24 * 60 * 60 * 1000;
    default:
      return value * 60 * 1000;
  }
}

/**
 * Get rate limit configuration based on user tier
 */
function getRateLimitConfig(tier: string, options: RateLimitMiddlewareOptions): RateLimitConfig {
  switch (tier) {
    case 'PROFESSIONAL':
      return {
        max: options.rateLimits.professional.max,
        windowMs: parseTimeWindow(options.rateLimits.professional.timeWindow),
      };
    case 'ENTERPRISE':
      return {
        max: options.rateLimits.enterprise.max,
        windowMs: parseTimeWindow(options.rateLimits.enterprise.timeWindow),
      };
    case 'FREE':
    default:
      return {
        max: options.rateLimits.free.max,
        windowMs: parseTimeWindow(options.rateLimits.free.timeWindow),
      };
  }
}

/**
 * Sliding window rate limiter using Redis
 * Tracks requests in a sorted set with timestamps
 */
class SlidingWindowRateLimiter {
  private redis: any;

  /**
   * Check if a request should be rate limited
   * Uses a sorted set to track request timestamps within the window
   */
  async isAllowed(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<{ allowed: boolean; remaining: number; resetMs: number }> {
    const now = Date.now();
    const windowStart = now - windowMs;

    // Use Redis transaction for atomic operations
    const multi = this.redis.multi();

    // Remove expired entries
    multi.zremrangebyscore(key, 0, windowStart);

    // Count current requests in window
    multi.zcard(key);

    // Get the oldest request timestamp
    multi.zrange(key, 0, 0, 'WITHSCORES');

    // Execute transaction
    const results = await multi.exec();
    
    const currentCount = results[1][1] as number;
    const oldestRequest = results[3][1] as string[];
    const oldestTimestamp = oldestRequest.length > 1 ? parseInt(oldestRequest[1], 10) : 0;

    // Calculate remaining requests and reset time
    const remaining = Math.max(0, maxRequests - currentCount - 1);
    const resetMs = oldestTimestamp > 0 ? (oldestTimestamp + windowMs) - now : windowMs;

    // Check if allowed
    if (currentCount >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        resetMs,
      };
    }

    // Add current request timestamp
    await this.redis.multi()
      .zadd(key, now, `${now}-${Math.random()}`)
      .pexpire(key, windowMs)
      .exec();

    return {
      allowed: true,
      remaining,
      resetMs,
    };
  }

  constructor(redis: any) {
    this.redis = redis;
  }
}

/**
 * Rate limit middleware plugin
 */
async function rateLimitMiddleware(
  instance: FastifyInstance,
  options: RateLimitMiddlewareOptions
): Promise<void> {
  const limiter = new SlidingWindowRateLimiter(options.redis);

  // Decorate request with rate limit check method
  instance.decorateRequest('checkRateLimit', null);

  /**
   * Check rate limit for the request
   * Called before processing each authenticated request
   */
  instance.decorateRequest('checkRateLimit', async function (
    this: FastifyRequest
  ): Promise<void> {
    // Get user identifier (prefer user ID, fall back to IP)
    const identifier = this.context?.userId || this.ip;

    if (!identifier) {
      return; // Skip if no identifier
    }

    // Determine tier
    const tier = this.context?.tier || 'FREE';

    // Get rate limit config
    const config = getRateLimitConfig(tier, options);

    // Update identifier to include tier for separate limits
    const key = `ratelimit:${tier.toLowerCase()}:${identifier}`;

    // Check rate limit
    const result = await limiter.isAllowed(key, config.max, config.windowMs);

    // Add rate limit headers
    this.headers['x-ratelimit-limit'] = String(config.max);
    this.headers['x-ratelimit-remaining'] = String(result.remaining);
    this.headers['x-ratelimit-reset'] = String(Date.now() + result.resetMs);

    if (!result.allowed) {
      throw new errorUtils.AppError(
        `Rate limit exceeded. Please wait ${Math.ceil(result.resetMs / 1000)} seconds.`,
        'RATE_LIMIT_EXCEEDED',
        429,
        {
          limit: config.max,
          windowMs: config.windowMs,
          resetInMs: result.resetMs,
        }
      );
    }
  });

  /**
   * Create rate limit check hook for authenticated routes
   */
  instance.decorate('createRateLimitHook', function () {
    return async (request: FastifyRequest, _reply: FastifyReply) => {
      await request.checkRateLimit();
    };
  });
}

export default fp(rateLimitMiddleware, {
  name: 'rate-limit-middleware',
});

export { SlidingWindowRateLimiter, getRateLimitConfig };
