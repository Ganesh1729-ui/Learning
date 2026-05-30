/**
 * CrisisIQ API Gateway
 * 
 * The API Gateway is the single entry point for all client requests.
 * It handles authentication, rate limiting, request routing, response caching,
 * distributed tracing, and load shedding for the entire CrisisIQ platform.
 * 
 * Features:
 * - JWT token validation with Redis caching of public keys
 * - Per-user and per-IP rate limiting using Redis sliding window
 * - Request/response logging with correlation IDs
 * - OpenTelemetry trace context propagation
 * - Service discovery via Consul for downstream routing
 * - Redis-based Caching with cache invalidation on Kafka events
 * - Load shedding using token bucket algorithm
 * - Health check endpoints for Kubernetes probes
 * 
 * @module api-gateway
 */

import Fastify, { FastifyInstance, FastifyError, FastifyRequest, FastifyReply } from 'fastify';
import { serializerCompiler, validatorCompiler, ZodTypeProvider, ZodError } from 'fastify-type-provider-zod';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { createWinstonLogger } from '@crisisiq/shared-observability';
import { errorUtils } from '@crisisiq/shared-utils';
import { v4 as uuidv4 } from 'uuid';
import { tracer } from '@crisisiq/shared-observability';

// Import route handlers
import { authRoutes } from './routes/auth';
import { crisisRoutes } from './routes/crises';
import { analysisRoutes } from './routes/analysis';
import { alertRoutes } from './routes/alerts';
import { searchRoutes } from './routes/search';
import { knowledgeRoutes } from './routes/knowledge';
import { predictionRoutes } from './routes/predictions';
import { documentRoutes } from './routes/documents';
import { healthRoutes } from './routes/health';
import { websocketRoutes } from './routes/websocket';

// Import middleware
import { correlationIdMiddleware } from './middleware/correlation-id';
import { authMiddleware } from './middleware/auth';
import { rateLimitMiddleware } from './middleware/rate-limit';
import { tracingMiddleware } from './middleware/tracing';
import { errorHandler } from './middleware/error-handler';

// Import plugins
import { redisPlugin } from './plugins/redis';
import { serviceDiscoveryPlugin } from './plugins/service-discovery';
import { metricsPlugin } from './plugins/metrics';

// Import services
import { CacheService } from './services/cache';
import { LoadSheddingService } from './services/load-shedding';
import { CircuitBreakerService } from './services/circuit-breaker';

// Type definitions
export interface GatewayConfig {
  port: number;
  host: string;
  environment: string;
  corsOrigins: string[];
  jwtPublicKey: string;
  jwtIssuer: string;
  jwtAudience: string;
  redis: {
    host: string;
    port: number;
    password?: string;
    db?: number;
  };
  rateLimits: {
    free: { max: number; timeWindow: string };
    professional: { max: number; timeWindow: string };
    enterprise: { max: number; timeWindow: string };
  };
  services: {
    auth: string;
    user: string;
    aiOrchestration: string;
    knowledgeGraph: string;
    alert: string;
    search: string;
    prediction: string;
    notification: string;
    document: string;
  };
}

export interface RequestContext {
  requestId: string;
  correlationId: string;
  userId?: string;
  userType?: string;
  organizationId?: string;
  tier?: string;
  permissions?: string[];
  startTime: number;
}

declare module 'fastify' {
  interface FastifyRequest {
    context: RequestContext;
  }
  interface FastifyInstance {
    cache: CacheService;
    loadShedding: LoadSheddingService;
    circuitBreaker: CircuitBreakerService;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      sub: string;
      email: string;
      user_type: string;
      organization_id: string | null;
      tier: string;
      permissions: string[];
      iat: number;
      exp: number;
      iss: string;
      aud: string;
    };
    user: {
      id: string;
      email: string;
      user_type: string;
      organization_id: string | null;
      tier: string;
      permissions: string[];
    };
  }
}

/**
 * Build the Fastify application with all routes, plugins, and middleware
 * This function initializes the server but does not start it (allows for testing)
 * 
 * @param config - Gateway configuration
 * @returns Configured FastifyInstance ready to listen
 */
export async function buildApp(config: GatewayConfig): Promise<FastifyInstance> {
  // Initialize structured logger
  const logger = createWinstonLogger({
    service: 'api-gateway',
    level: config.environment === 'production' ? 'info' : 'debug',
    prettyPrint: config.environment !== 'production',
  });

  // Create Fastify instance with optimized settings for high throughput
  const app = Fastify({
    logger: logger as unknown as FastifyInstance['logger'],
    serializerCompiler,
    validatorCompiler,
    requestIdHeader: 'x-request-id',
    requestIdLogLabel: 'requestId',
    genReqId: () => uuidv4(),
    disableRequestLogging: false,
    bodyLimit: 10 * 1024 * 1024, // 10MB body limit for file uploads
    caseSensitive: false, // Case-insensitive routing
    trustProxy: true, // Trust X-Forwarded-* headers from load balancers
  });

  // Register sensible plugin for good error handling defaults
  await app.register(sensible);

  // Register CORS with configurable origins
  await app.register(cors, {
    origin: config.corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Request-ID',
      'X-Correlation-ID',
      'X-Trace-ID',
      'X-Forwarded-For',
      'X-User-Agent',
    ],
    exposedHeaders: [
      'X-Request-ID',
      'X-Total-Count',
      'X-Total-Pages',
      'X-Current-Page',
      'X-Per-Page',
      'X-Has-Next',
      'X-Has-Prev',
      'X-Rate-Limit-Remaining',
      'X-Rate-Limit-Reset',
    ],
    maxAge: 86400, // 24 hours cache for preflight
  });

  // Register Helmet for security headers
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'nonce-{NONCE}'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:', 'blob:'],
        connectSrc: ["'self'", 'https://api.openai.com', 'https://api.anthropic.com'],
        fontSrc: ["'self'", 'data:'],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'", 'blob:'],
        frameSrc: ["'none'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  // Register WebSocket support
  await app.register(websocket, {
    options: {
      maxPayload: 10 * 1024 * 1024, // 10MB max WebSocket message
      clientTracking: true,
    },
  });

  // Register metrics and health endpoints
  await app.register(metricsPlugin);

  // Register Redis plugin for caching and rate limiting
  await app.register(redisPlugin, config.redis);

  // Register service discovery plugin for downstream routing
  await app.register(serviceDiscoveryPlugin, config.services);

  // Create application services
  app.cache = new CacheService(app.redis);
  app.loadShedding = new LoadSheddingService({
    globalLimit: config.environment === 'production' ? 10000 : 100000,
    perUserLimit: 100,
    windowMs: 1000,
  });
  app.circuitBreaker = new CircuitBreakerService();

  // Register global middleware
  await app.register(correlationIdMiddleware);
  await app.register(tracingMiddleware);

  // Register rate limiting middleware
  await app.register(rateLimitMiddleware, {
    rateLimits: config.rateLimits,
    redis: app.redis,
  });

  // Register authentication middleware
  await app.register(authMiddleware, {
    jwtPublicKey: config.jwtPublicKey,
    jwtIssuer: config.jwtIssuer,
    jwtAudience: config.jwtAudience,
    redis: app.redis,
  });

  // Set custom error handler
  await app.setErrorHandler(errorHandler);

  // Set custom not found handler
  await app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      success: false,
      data: null,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${request.method} ${request.url} not found`,
      },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // Register health check routes (no auth required)
  await app.register(healthRoutes);

  // Register auth routes (no auth required for login/register)
  await app.register(authRoutes, { prefix: '/api/v1/auth' });

  // Register authenticated routes
  await app.register(analysisRoutes, { prefix: '/api/v1/analysis' });
  await app.register(crisisRoutes, { prefix: '/api/v1/crises' });
  await app.register(alertRoutes, { prefix: '/api/v1/alerts' });
  await app.register(searchRoutes, { prefix: '/api/v1/search' });
  await app.register(knowledgeRoutes, { prefix: '/api/v1/knowledge' });
  await app.register(predictionRoutes, { prefix: '/api/v1/predictions' });
  await app.register(documentRoutes, { prefix: '/api/v1/documents' });

  // Register WebSocket routes
  await app.register(websocketRoutes, { prefix: '/ws' });

  // Add request/response hooks for logging and metrics
  app.addHook('onRequest', async (request) => {
    // Start timing
    request.context = {
      requestId: request.id,
      correlationId: (request.headers['x-correlation-id'] as string) || request.id,
      startTime: Date.now(),
    };

    // Check load shedding before processing
    const shouldShed = await app.loadShedding.shouldShed(request);
    if (shouldShed) {
      throw errorUtils.errorUtils
        .BusinessError(
          'System is under high load. Please try again later.',
          'MAINTENANCE_MODE'
        );
    }
  });

  app.addHook('onResponse', async (request, reply) => {
    // Log request completion
    const duration = Date.now() - request.context.startTime;
    const severity = reply.statusCode >= 500 ? 'error' : reply.statusCode >= 400 ? 'warn' : 'info';

    request.log[severity]({
      msg: 'Request completed',
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      duration,
      userId: request.context.userId,
    });

    // Record metrics
    if (request.context.userId) {
      await app.redis.incr(`metrics:requests:${request.context.userId}:${new Date().toISOString().split('T')[0]}`);
    }
  });

  return app;
}

/**
 * Start the API Gateway server
 * 
 * @param config - Gateway configuration
 * @returns Running server instance
 */
export async function startServer(config: GatewayConfig): Promise<FastifyInstance> {
  const app = await buildApp(config);

  try {
    const address = await app.listen({
      port: config.port,
      host: config.host,
      listen backlog: 511,
    });

    app.log.info(`🚀 CrisisIQ API Gateway started`);
    app.log.info(`   Environment: ${config.environment}`);
    app.log.info(`   Listening on: ${address}`);
    app.log.info(`   Health check: ${address}/health/live`);
    app.log.info(`   Ready check: ${address}/health/ready`);
    app.log.info(`   WebSocket: ${address}/ws`);

    return app;
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

// ============================================================================
// Graceful Shutdown
// ============================================================================

/**
 * Handle graceful shutdown signals
 * Ensures in-flight requests complete before shutdown
 */
async function handleShutdown(app: FastifyInstance) {
  const signals: NodeJS.Signals[] = ['SIGTERM', 'SIGINT', 'SIGQUIT'];

  for (const signal of signals) {
    process.on(signal, async () => {
      app.log.info(`Received ${signal}, starting graceful shutdown...`);

      try {
        // Stop accepting new connections
        await app.close();

        // Wait for in-flight requests (max 30 seconds)
        const shutdownTimeout = setTimeout(() => {
          app.log.error('Shutdown timeout exceeded, forcing exit');
          process.exit(1);
        }, 30000);

        clearTimeout(shutdownTimeout);

        app.log.info('Graceful shutdown completed');
        process.exit(0);
      } catch (err) {
        app.log.error(err, 'Error during shutdown');
        process.exit(1);
      }
    });
  }
}

/**
 * Main entry point when running directly
 */
if (require.main === module) {
  // Load configuration from environment variables
  const config: GatewayConfig = {
    port: parseInt(process.env.PORT || '8080', 10),
    host: process.env.HOST || '0.0.0.0',
    environment: process.env.NODE_ENV || 'development',
    corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000').split(','),
    jwtPublicKey: process.env.JWT_PUBLIC_KEY || '',
    jwtIssuer: process.env.JWT_ISSUER || 'crisisiq',
    jwtAudience: process.env.JWT_AUDIENCE || 'crisisiq-api',
    redis: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
      password: process.env.REDIS_PASSWORD,
      db: parseInt(process.env.REDIS_DB || '0', 10),
    },
    rateLimits: {
      free: { max: 100, timeWindow: '1 minute' },
      professional: { max: 1000, timeWindow: '1 minute' },
      enterprise: { max: 10000, timeWindow: '1 minute' },
    },
    services: {
      auth: process.env.SERVICE_AUTH || 'http://auth-service:8081',
      user: process.env.SERVICE_USER || 'http://user-service:8082',
      aiOrchestration: process.env.SERVICE_AI_ORCHESTRATION || 'http://ai-orchestration-service:8083',
      knowledgeGraph: process.env.SERVICE_KNOWLEDGE_GRAPH || 'http://knowledge-graph-service:8084',
      alert: process.env.SERVICE_ALERT || 'http://alert-service:8085',
      search: process.env.SERVICE_SEARCH || 'http://search-service:8086',
      prediction: process.env.SERVICE_PREDICTION || 'http://prediction-service:8087',
      notification: process.env.SERVICE_NOTIFICATION || 'http://notification-service:8088',
      document: process.env.SERVICE_DOCUMENT || 'http://document-service:8089',
    },
  };

  startServer(config).then((app) => {
    handleShutdown(app);
  });
}

export { buildApp };
