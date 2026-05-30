/**
 * Load Shedding Service
 * 
 * Implements token bucket algorithm for load shedding under high traffic.
 */

import type { FastifyRequest } from 'fastify';

interface LoadSheddingOptions {
  globalLimit: number;
  perUserLimit: number;
  windowMs: number;
}

interface TokenBucket {
  tokens: number;
  lastRefill: number;
}

export class LoadSheddingService {
  private globalLimit: number;
  private perUserLimit: number;
  private windowMs: number;
  private globalBucket: TokenBucket;
  private userBuckets: Map<string, TokenBucket>;
  private isActive: boolean = false;

  constructor(options: LoadSheddingOptions) {
    this.globalLimit = options.globalLimit;
    this.perUserLimit = options.perUserLimit;
    this.windowMs = options.windowMs;
    this.globalBucket = { tokens: options.globalLimit, lastRefill: Date.now() };
    this.userBuckets = new Map();
  }

  /**
   * Check if request should be load shed
   */
  async shouldShed(request: FastifyRequest): Promise<boolean> {
    // Check global bucket
    this.refillBucket(this.globalBucket);
    if (this.globalBucket.tokens <= 0) {
      this.isActive = true;
      return true;
    }
    this.globalBucket.tokens--;

    // Check per-user bucket if authenticated
    const userId = request.context?.userId;
    if (userId) {
      let userBucket = this.userBuckets.get(userId);
      if (!userBucket) {
        userBucket = { tokens: this.perUserLimit, lastRefill: Date.now() };
        this.userBuckets.set(userId, userBucket);
      }
      this.refillBucket(userBucket);
      if (userBucket.tokens <= 0) {
        return true;
      }
      userBucket.tokens--;
    }

    this.isActive = false;
    return false;
  }

  /**
   * Refill bucket based on elapsed time
   */
  private refillBucket(bucket: TokenBucket): void {
    const now = Date.now();
    const elapsed = now - bucket.lastRefill;
    const refills = Math.floor(elapsed / this.windowMs);
    if (refills > 0) {
      bucket.tokens = Math.min(this.globalLimit, bucket.tokens + refills);
      bucket.lastRefill = now;
    }
  }

  /**
   * Check if load shedding is active
   */
  isActive(): boolean {
    // Check if global bucket is depleted
    this.refillBucket(this.globalBucket);
    return this.globalBucket.tokens <= this.globalLimit * 0.1; // Active at 10% capacity
  }

  /**
   * Get current global bucket fill percentage
   */
  getGlobalFillPercentage(): number {
    this.refillBucket(this.globalBucket);
    return (this.globalBucket.tokens / this.globalLimit) * 100;
  }
}
