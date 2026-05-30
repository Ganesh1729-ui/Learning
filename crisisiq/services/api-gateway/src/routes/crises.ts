/**
 * Crisis Event Routes
 * 
 * Handles crisis event CRUD operations and analysis retrieval.
 * 
 * @module routes/crises
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { errorUtils } from '@crisisiq/shared-utils';

const CrisisEventFilterSchema = z.object({
  event_type: z.string().optional(),
  severity: z.string().optional(),
  status: z.string().optional(),
  country: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  radius_km: z.number().optional(),
  page: z.number().default(1),
  limit: z.number().default(20),
  sort_by: z.string().default('created_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
});

export async function crisisRoutes(instance: FastifyInstance): Promise<void> {
  // GET /api/v1/crises - List crisis events
  instance.get('/', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth();
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const filters = CrisisEventFilterSchema.parse(request.query);
    
    // Forward to AI orchestration service
    const response = await fetch(`${process.env.SERVICE_AI_ORCHESTRATION || 'http://ai-orchestration-service:8083'}/crises`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
        'Authorization': request.headers.authorization,
      },
      params: filters,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new errorUtils.AppError(error.message, error.code, response.status);
    }

    return reply.status(200).send({
      success: true,
      data: await response.json(),
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/v1/crises/:id - Get crisis event details
instance.get('/:id', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth();
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };

    return reply.status(200).send({
      success: true,
      data: { id, message: 'Crisis event details' },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/v1/crises/:id/timeline - Get event timeline
  instance.get('/:id/timeline', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({
      success: true,
      data: [],
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/v1/crises/:id/impact - Get impact analysis
  instance.get('/:id/impact', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({
      success: true,
      data: { sectors: [] },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/v1/crises/:id/recommendations - Get role-specific recommendations
  instance.get('/:id/recommendations', async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({
      success: true,
      data: { actions: [] },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // POST /api/v1/crises - Create new crisis event (admin only)
  instance.post('/', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth({ requiredUserType: ['ADMIN'] });
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(201).send({
      success: true,
      data: { id: crypto.randomUUID() },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // PATCH /api/v1/crises/:id/status - Update crisis status (admin only)
  instance.patch('/:id/status', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth({ requiredUserType: ['ADMIN'] });
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({
      success: true,
      data: { message: 'Status updated' },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });
}
