/**
 * Correlation ID Middleware
 * 
 * Generates and propagates correlation IDs for request tracing.
 * 
 * @module middleware/correlation-id
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import fp from 'fastify-plugin';
import { v4 as uuidv4 } from 'uuid';

/**
 * Plugin to add correlation ID to all requests
 */
async function correlationIdPlugin(
  instance: FastifyInstance
): Promise<void> {
  // Add correlation ID to all requests
  instance.addHook('onRequest', async (request: FastifyRequest) => {
    // Get or generate correlation ID
    const existingId = request.headers['x-correlation-id'] as string;
    const correlationId = existingId || uuidv4();

    // Store in request for use by handlers
    request.headers['x-correlation-id'] = correlationId;
  });

  // Add correlation ID to all responses
  instance.addHook('onSend', async (request: FastifyRequest, reply: FastifyReply) => {
    const correlationId = request.headers['x-correlation-id'] as string;
    if (correlationId) {
      reply.header('x-correlation-id', correlationId);
    }
  });
}

export default fp(correlationIdPlugin, {
  name: 'correlation-id',
});
