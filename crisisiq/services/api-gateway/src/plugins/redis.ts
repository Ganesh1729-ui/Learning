/**
 * Redis Plugin
 * 
 * Connect to Redis and provide Redis client to all routes.
 */

import { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import Redis from 'ioredis';

interface RedisPluginOptions {
  host: string;
  port: number;
  password?: string;
  db?: number;
}

async function redisPlugin(
  instance: FastifyInstance,
  options: RedisPluginOptions
): Promise<void> {
  const redis = new Redis({
    host: options.host,
    port: options.port,
    password: options.password,
    db: options.db || 0,
    retryStrategy: (times: number) => {
      const delay = Math.min(times * 50, 2000);
      return delay;
    },
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  redis.on('error', (err) => {
    instance.log.error('Redis connection error:', err);
  });

  redis.on('connect', () => {
    instance.log.info('Redis connected');
  });

  redis.on('ready', () => {
    instance.log.info('Redis ready');
  });

  // Decorate the Fastify instance with Redis client
  instance.decorate('redis', redis);

  // Close Redis connection on app close
  instance.addHook('onClose', async () => {
    await redis.quit();
  });
}

export default fp(redisPlugin, {
  name: 'redis',
});
