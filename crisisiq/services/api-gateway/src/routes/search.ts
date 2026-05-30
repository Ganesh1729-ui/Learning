/**
 * Search Routes
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

export async function searchRoutes(instance: FastifyInstance): Promise<void> {
  instance.get('/', {
    preValidation: [async (r, reply) => { await r.verifyAuth(); }],
  }, async (request, reply) => {
    return reply.status(200).send({ success: true, data: { results: [], total: 0 }, request_id: request.id, timestamp: new Date().toISOString() });
  });

  instance.get('/suggest', {
    preValidation: [async (r, reply) => { await r.verifyAuth(); }],
  }, async (request, reply) => {
    return reply.status(200).send({ success: true, data: { suggestions: [] }, request_id: request.id, timestamp: new Date().toISOString() });
  });

  instance.post('/semantic', {
    preValidation: [async (r, reply) => { await r.verifyAuth(); }],
  }, async (request, reply) => {
    return reply.status(200).send({ success: true, data: { results: [] }, request_id: request.id, timestamp: new Date().toISOString() });
  });
}
