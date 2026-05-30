/**
 * Cache Service
 * 
 * Provides Redis-based caching with automatic invalidation.
 */

import type { Redis } from 'ioredis';

export class CacheService {
  private redis: Redis;
  private prefix = 'cache:';

  constructor(redis: Redis) {
    this.redis = redis;
  }

  /**
   * Get cached value
   */
  async get<T>(key: string): Promise<T | null> {
    const data = await this.redis.get(`${this.prefix}${key}`);
    if (!data) return null;
    try {
      return JSON.parse(data) as T;
    } catch {
      return null;
    }
  }

  /**
   * Set cached value with optional TTL
   */
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const data = JSON.stringify(value);
    if (ttlSeconds) {
      await this.redis.setex(`${this.prefix}${key}`, ttlSeconds, data);
    } else {
      await this.redis.set(`${this.prefix}${key}`, data);
    }
  }

  /**
   * Delete cached value
   */
  async delete(key: string): Promise<void> {
    await this.redis.del(`${this.prefix}${key}`);
  }

  /**
   * Delete all keys matching a pattern
   */
  async deletePattern(pattern: string): Promise<void> {
    const keys = await this.redis.keys(`${this.prefix}${pattern}`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }

  /**
   * Subscribe to cache invalidation events
   */
  async subscribeToInvalidation(callback: (pattern: string) => void): Promise<void> {
    const subscriber = this.redis.duplicate();
    await subscriber.subscribe('cache:invalidate');
    subscriber.on('message', (_channel, message) => {
      try {
        const { pattern } = JSON.parse(message);
        callback(pattern);
      } catch {
        // Ignore invalid messages
      }
    });
  }
}
