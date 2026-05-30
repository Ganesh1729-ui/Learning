/**
 * Metrics Plugin
 * 
 * Exposes metrics endpoint for Prometheus scraping.
 */

import { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';

async function metricsPlugin(instance: FastifyInstance): Promise<void> {
  // Decorate request counter
  instance.decorate('metrics', {
    requestsTotal: 0,
    requestsByStatus: {} as Record<string, number>,
    errorsTotal: 0,
  });
}

export default fp(metricsPlugin, {
  name: 'metrics',
});
