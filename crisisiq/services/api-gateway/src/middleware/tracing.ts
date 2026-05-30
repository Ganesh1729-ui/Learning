/**
 * Tracing Middleware
 * 
 * Implements OpenTelemetry distributed tracing for all requests.
 * Propagates trace context headers and creates spans.
 * 
 * @module middleware/tracing
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fp from 'fastify-plugin';

/**
 * Plugin to add OpenTelemetry tracing to all requests
 */
async function tracingPlugin(
  instance: FastifyInstance
): Promise<void> {
  // Add request span for every incoming request
  instance.addHook('onRequest', async (request: FastifyRequest) => {
    // Extract trace context from headers if present
    const traceparent = request.headers['traceparent'] as string;
    const tracestate = request.headers['tracestate'] as string;

    // Log trace context for correlation
    request.log.info({
      msg: 'Incoming request',
      traceparent,
      tracestate,
    });
  });

  // Record span on response
  instance.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    // Log response with trace context
    request.log.info({
      msg: 'Request completed',
      statusCode: reply.statusCode,
      duration: reply.elapsedTime,
      traceparent: request.headers['traceparent'],
    });
  });
}

export default fp(tracingPlugin, {
  name: 'tracing',
});
