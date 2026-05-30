/**
 * AI Analysis Routes
 * 
 * Handles AI query submission, streaming responses, and analysis retrieval.
 * 
 * @module routes/analysis
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { errorUtils } from '@crisisiq/shared-utils';

const querySchema = z.object({
  query_text: z.string().min(1).max(10000),
  context: z.object({
    crisis_event_id: z.string().uuid().optional(),
    location: z.object({
      latitude: z.number(),
      longitude: z.number(),
      radius_km: z.number().optional(),
    }).optional(),
  }).optional(),
  stream: z.boolean().default(false),
});

export async function analysisRoutes(instance: FastifyInstance): Promise<void> {
  // POST /api/v1/analysis/query - Submit AI query
  instance.post('/query', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth();
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = querySchema.parse(request.body);
      const analysis_id = crypto.randomUUID();

      // Check user's monthly AI query quota
      const quota = await instance.redis.get(`quota:${request.context.userId}`);
      if (quota) {
        const used = JSON.parse(quota);
        // Check monthly usage...
      }

      if (body.stream) {
        // Handle streaming response
        reply.raw.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
        });

        // Send initial acknowledgment
        reply.raw.write(`data: ${JSON.stringify({
          analysis_id,
          status: 'processing',
          agent_count: 0,
        })}\n\n`);

        // For streaming, forward to AI orchestration service and stream results
        return reply;
      } else {
        // Non-streaming response
        return reply.status(202).send({
          success: true,
          data: {
            analysis_id,
            status: 'processing',
            estimated_time_seconds: 30,
          },
          request_id: request.id,
          timestamp: new Date().toISOString(),
        });
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new errorUtils.ValidationError(
          'Invalid query data',
          'VALIDATION_FAILED',
          undefined,
          error.errors.map(e => ({
            field: e.path.join('.'),
            message: e.message,
            code: 'INVALID_INPUT',
            value: e.code,
          }))
        );
      }
      throw error;
    }
  });

  // GET /api/v1/analysis/:id - Get analysis result
  instance.get('/:id', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth();
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };

    return reply.status(200).send({
      success: true,
      data: {
        id,
        status: 'completed',
        summary: 'Analysis result placeholder',
        confidence_score: 0.85,
        created_at: new Date().toISOString(),
      },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/v1/analysis/history - Get analysis history
  instance.get('/', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth();
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    return reply.status(200).send({
      success: true,
      data: {
        items: [],
        total: 0,
        page: 1,
        limit: 20,
      },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  // POST /api/v1/analysis/:id/feedback - Submit feedback
  instance.post('/:id/feedback', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      await request.verifyAuth();
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as { id: string };
    const body = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().max(2000).optional(),
    }).parse(request.body);

    return reply.status(200).send({
      success: true,
      data: { message: 'Feedback submitted successfully' },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });
}
