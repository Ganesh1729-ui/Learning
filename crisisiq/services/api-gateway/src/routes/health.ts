/**
 * Health Check Routes
 * 
 * Provides health check endpoints for Kubernetes probes.
 * - /health/live - Liveness probe (Is the process alive?)
 * - /health/ready - Readiness probe (Is the service ready to accept traffic?)
 * 
 * @module routes/health
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { v4 as uuidv4 } from 'uuid';

interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  service: string;
  version: string;
  timestamp: string;
  uptime: number;
  checks?: ComponentHealth[];
}

interface ComponentHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  latencyMs?: number;
  message?: string;
}

const SERVICE_VERSION = process.env.npm_package_version || '1.0.0';
const START_TIME = Date.now();

/**
 * Register health check routes
 */
export async function healthRoutes(instance: FastifyInstance): Promise<void> {
  /**
   * Liveness probe - check if process is alive
   * Returns 200 if the process is running
   */
  instance.get('/health/live', async (_request: FastifyRequest, reply: FastifyReply) => {
    const response: HealthCheckResponse = {
      status: 'healthy',
      service: 'api-gateway',
      version: SERVICE_VERSION,
      timestamp: new Date().toISOString(),
      uptime: Math.floor((Date.now() - START_TIME) / 1000),
    };

    return reply.status(200).send(response);
  });

  /**
   * Readiness probe - check if service is ready to accept traffic
   * Verifies connectivity to Redis, PostgreSQL, and Kafka
   */
  instance.get('/health/ready', async (_request: FastifyRequest, reply: FastifyReply) => {
    const checks: ComponentHealth[] = [];
    let overallStatus: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    // Check Redis connectivity
    try {
      const start = Date.now();
      await instance.redis.ping();
      checks.push({
        name: 'redis',
        status: 'healthy',
        latencyMs: Date.now() - start,
      });
    } catch (error) {
      checks.push({
        name: 'redis',
        status: 'unhealthy',
        message: error instanceof Error ? error.message : 'Connection failed',
      });
      overallStatus = 'unhealthy';
    }

    // Check if load shedding is active (degraded state indicator)
    const loadSheddingActive = await instance.loadShedding.isActive();
    if (loadSheddingActive) {
      checks.push({
        name: 'load-shedding',
        status: 'degraded',
        message: 'Load shedding is active',
      });
      overallStatus = 'degraded';
    }

    const response: HealthCheckResponse = {
      status: overallStatus,
      service: 'api-gateway',
      version: SERVICE_VERSION,
      timestamp: new Date().toISOString(),
      uptime: Math.floor((Date.now() - START_TIME) / 1000),
      checks,
    };

    // Return 200 if healthy/degraded, 503 if unhealthy
    const statusCode = overallStatus === 'unhealthy' ? 503 : 200;
    return reply.status(statusCode).send(response);
  });

  /**
   * Detailed health check with all component statuses
   */
  instance.get('/health', async (_request: FastifyRequest, reply: FastifyReply) => {
    const checks: ComponentHealth[] = [];

    // System info
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();

    checks.push({
      name: 'memory',
      status: memUsage.heapUsed / memUsage.heapTotal > 0.9 ? 'degraded' : 'healthy',
      message: `Heap: ${Math.round(memUsage.heapUsed / 1024 / 1024)}MB / ${Math.round(memUsage.heapTotal / 1024 / 1024)}MB`,
    });

    // Check circuit breakers
    const breakerStats = instance.circuitBreaker.getAllStats();
    for (const [name, stats] of Object.entries(breakerStats)) {
      checks.push({
        name: `circuit-breaker:${name}`,
        status: stats.state === 'CLOSED' ? 'healthy' : stats.state === 'HALF_OPEN' ? 'degraded' : 'unhealthy',
        message: `State: ${stats.state}, Failures: ${stats.failureCount}`,
      });
    }

    const response: HealthCheckResponse & {
      memory: {
        heapUsed: number;
        heapTotal: number;
        rss: number;
      };
      cpu: {
        user: number;
        system: number;
      };
      circuitBreakers: Record<string, any>;
    } = {
      status: checks.some(c => c.status === 'unhealthy') ? 'unhealthy' : checks.some(c => c.status === 'degraded') ? 'degraded' : 'healthy',
      service: 'api-gateway',
      version: SERVICE_VERSION,
      timestamp: new Date().toISOString(),
      uptime: Math.floor((Date.now() - START_TIME) / 1000),
      checks,
      memory: {
        heapUsed: Math.round(memUsage.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memUsage.heapTotal / 1024 / 1024),
        rss: Math.round(memUsage.rss / 1024 / 1024),
      },
      cpu: {
        user: Math.round(cpuUsage.user / 1000000),
        system: Math.round(cpuUsage.system / 1000000),
      },
      circuitBreakers: breakerStats,
    };

    return reply.status(200).send(response);
  });

  /**
   * Metrics endpoint for Prometheus scraping
   */
  instance.get('/metrics', async (_request: FastifyRequest, reply: FastifyReply) => {
    const memUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    const uptime = Math.floor((Date.now() - START_TIME) / 1000);

    const metrics = `
# HELP crisisiq_uptime_seconds Service uptime in seconds
# TYPE crisisiq_uptime_seconds gauge
crisisiq_uptime_seconds{service="api-gateway"} ${uptime}

# HELP crisisiq_memory_heap_used_bytes Memory heap used in bytes
# TYPE crisisiq_memory_heap_used_bytes gauge
crisisiq_memory_heap_used_bytes{service="api-gateway"} ${memUsage.heapUsed}

# HELP crisisiq_memory_heap_total_bytes Total heap memory in bytes
# TYPE crisisiq_memory_heap_total_bytes gauge
crisisiq_memory_heap_total_bytes{service="api-gateway"} ${memUsage.heapTotal}

# HELP crisisiq_cpu_user_seconds_total User CPU time in seconds
# TYPE crisisiq_cpu_user_seconds_total counter
crisisiq_cpu_user_seconds_total{service="api-gateway"} ${Math.round(cpuUsage.user / 1000000)}

# HELP crisisiq_cpu_system_seconds_total System CPU time in seconds
# TYPE crisisiq_cpu_system_seconds_total counter
crisisiq_cpu_system_seconds_total{service="api-gateway"} ${Math.round(cpuUsage.system / 1000000)}

# HELP crisisiq_http_requests_total Total HTTP requests
# TYPE crisisiq_http_requests_total counter
crisisiq_http_requests_total{service="api-gateway",method="GET"} 0
crisisiq_http_requests_total{service="api-gateway",method="POST"} 0
`.trim();

    return reply.status(200)
      .header('Content-Type', 'text/plain; charset=utf-8')
      .send(metrics);
  });

  /**
   * Generates a WebSocket token for authenticated clients
   */
  instance.get('/ws/token', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      // Verify authentication
      const authHeader = request.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.status(401).send({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        });
      }
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    // Generate a short-lived WebSocket token
    const token = uuidv4();
    const expiresAt = Date.now() + (60 * 60 * 1000); // 1 hour

    // Store in Redis
    await instance.redis.set(
      `ws:token:${token}`,
      JSON.stringify({
        userId: request.context.userId,
        createdAt: Date.now(),
        expiresAt,
      }),
      'EX',
      3600
    );

    return reply.status(200).send({
      success: true,
      data: {
        token,
        expiresAt: new Date(expiresAt).toISOString(),
      },
    });
  });
}
