/**
 * Service Discovery Plugin
 * 
 * Provides service URLs for downstream service routing.
 */

import { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';

interface ServiceDiscoveryOptions {
  auth: string;
  user: string;
  aiOrchestration: string;
  knowledgeGraph: string;
  alert: string;
  search: string;
  prediction: string;
  notification: string;
  document: string;
}

async function serviceDiscoveryPlugin(
  instance: FastifyInstance,
  options: ServiceDiscoveryOptions
): Promise<void> {
  // Decorate with service URLs
  instance.decorate('services', {
    auth: options.auth,
    user: options.user,
    aiOrchestration: options.aiOrchestration,
    knowledgeGraph: options.knowledgeGraph,
    alert: options.alert,
    search: options.search,
    prediction: options.prediction,
    notification: options.notification,
    document: options.document,
  });

  // Helper method to get service URL
  instance.decorate('getServiceUrl', (serviceName: string): string => {
    const services = instance.services as Record<string, string>;
    return services[serviceName] || '';
  });
}

export default fp(serviceDiscoveryPlugin, {
  name: 'service-discovery',
});
