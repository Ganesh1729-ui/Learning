/**
 * Document Routes
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

export async function documentRoutes(instance: FastifyInstance): Promise<void> {
  instance.post('/upload', {
    preValidation: [async (r, reply) => { await r.verifyAuth(); }],
  }, async (request, reply) => {
    return reply.status(202).send({ success: true, data: { document_id: crypto.randomUUID(), status: 'pending' }, request_id: request.id, timestamp: new Date().toISOString() });
  });

  instance.get('/', {
    preValidation: [async (r, reply) => { await r.verifyAuth(); }],
  }, async (request, reply) => {
    return reply.status(200).send({ success: true, data: { items: [], total: 0 }, request_id: request.id, timestamp: new Date().toISOString() });
  });

  instance.get('/:id', {
    preValidation: [async (r, reply) => { await r.verifyAuth(); }],
  }, async (request, reply) => {
    return reply.status(200).send({ success: true, data: { id: request.params.id }, request_id: request.id, timestamp: new Date().toISOString() });
  });

  instance.get('/:id/status', {
    preValidation: [async (r, reply) => { await r.verifyAuth(); }],
  }, async (request, reply) => {
    return reply.status(200).send({ success: true, data: { status: 'indexing', progress_percent: 50 }, request_id: request.id, timestamp: new Date().toISOString() });
  });

  instance.delete('/:id', {
    preValidation: [async (r, reply) => { await r.verifyAuth({ requiredUserType: ['ADMIN'] }); }],
  }, async (request, reply) => {
    return reply.status(200).send({ success: true, data: { message: 'Deleted' }, request_id: request.id, timestamp: new Date().toISOString() });
  });
}
