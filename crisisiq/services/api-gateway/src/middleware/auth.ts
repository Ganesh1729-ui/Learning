/**
 * Auth Middleware
 * 
 * Handles JWT token validation, user context injection,
 * and permission checking for authenticated routes.
 * 
 * @module middleware/auth
 */

import { FastifyInstance, FastifyRequest, FastifyReply, HookHandlerDoneFunction } from 'fastify';
import fp from 'fastify-plugin';
import { errorUtils } from '@crisisiq/shared-utils';

interface AuthMiddlewareOptions {
  jwtPublicKey: string;
  jwtIssuer: string;
  jwtAudience: string;
  redis: FastifyInstance['redis'];
}

/**
 * Route options that require authentication
 */
export interface AuthenticatedRouteOptions {
  requiredPermissions?: string[];
  requiredTier?: ('FREE' | 'PROFESSIONAL' | 'ENTERPRISE')[];
  requiredUserType?: string[];
}

/**
 * Decode and verify JWT token
 * Also caches decoded token in Redis for performance
 */
async function verifyAndCacheToken(
  request: FastifyRequest,
  options: AuthMiddlewareOptions,
  rawToken: string
): Promise<{ id: string; email: string; user_type: string; tier: string; permissions: string[] } | null> {
  try {
    // Check cache first
    const cacheKey = `auth:token:${Buffer.from(rawToken).toString('base64url').substring(0, 32)}`;
    const cached = await options.redis.get(cacheKey);

    if (cached) {
      return JSON.parse(cached);
    }

    // Verify token using fastify-jwt
    const decoded = await request.jwtVerify();

    const payload = {
      id: decoded.sub,
      email: decoded.email,
      user_type: decoded.user_type as string,
      tier: decoded.tier as string,
      permissions: decoded.permissions as string[],
    };

    // Cache for 5 minutes
    await options.redis.set(cacheKey, JSON.stringify(payload), 'EX', 300);

    return payload;
  } catch (error) {
    return null;
  }
}

/**
 * Auth middleware plugin
 * Validates JWT tokens and injects user context
 */
async function authMiddleware(
  instance: FastifyInstance,
  options: AuthMiddlewareOptions
): Promise<void> {
  // Decorate request with user context
  instance.decorateRequest('context', null);
  instance.decorateRequest('verifyAuth', null);

  /**
   * Verify authentication for a request
   * Can be called multiple times per request
   */
  instance.decorateRequest('verifyAuth', async function (
    this: FastifyRequest,
    opts?: AuthenticatedRouteOptions
  ) {
    // Get token from Authorization header
    const authHeader = this.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new errorUtils.AuthenticationError(
        'Authentication required',
        'TOKEN_NOT_PROVIDED'
      );
    }

    const token = authHeader.substring(7);

    // Verify and decode token
    const payload = await verifyAndCacheToken(this, options, token);

    if (!payload) {
      throw new errorUtils.AuthenticationError(
        'Invalid or expired token',
        'TOKEN_INVALID'
      );
    }

    // Check user tier limits if specified
    if (opts?.requiredTier && !opts.requiredTier.includes(payload.tier as 'FREE' | 'PROFESSIONAL' | 'ENTERPRISE')) {
      throw new errorUtils.AuthenticationError(
        'Upgrade required to access this feature',
        'TIER_UPGRADE_REQUIRED'
      );
    }

    // Check required permissions
    if (opts?.requiredPermissions && opts.requiredPermissions.length > 0) {
      const hasAllPermissions = opts.requiredPermissions.every((perm) =>
        payload.permissions.includes(perm)
      );

      if (!hasAllPermissions) {
        throw new errorUtils.AuthenticationError(
          'Insufficient permissions',
          'PERMISSION_DENIED'
        );
      }
    }

    // Check user type
    if (opts?.requiredUserType && !opts.requiredUserType.includes(payload.user_type)) {
      throw new errorUtils.AuthenticationError(
        'This feature is not available for your user type',
        'PERMISSION_DENIED'
      );
    }

    // Attach to request context
    this.context = {
      ...this.context,
      userId: payload.id,
      userType: payload.user_type,
      tier: payload.tier,
      permissions: payload.permissions,
    };

    return payload;
  });
}

/**
 * Decorator for marking routes as requiring authentication
 * Also supports permission and tier requirements
 */
export function authenticated(
  routeOptions: AuthenticatedRouteOptions = {}
): (target: any, propertyKey: string, descriptor: PropertyDescriptor) => void {
  return function (
    _target: any,
    _propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const original = descriptor.value;

    descriptor.value = async function (this: any, ...args: any[]) {
      const request = args[0] as FastifyRequest;
      await request.verifyAuth(routeOptions);
      return original.apply(this, args);
    };

    return descriptor;
  };
}

/**
 * Middleware that runs before authenticated routes
 * Ensures user is authenticated before processing
 */
export function requireAuth(
  options: AuthenticatedRouteOptions = {}
) {
  return async function (
    request: FastifyRequest,
    _reply: FastifyReply
  ) {
    await request.verifyAuth(options);
  };
}

/**
 * Middleware that checks for specific permissions
 */
export function requirePermissions(...permissions: string[]) {
  return requireAuth({ requiredPermissions: permissions });
}

/**
 * Middleware that checks for admin role
 */
export function requireAdmin() {
  return requireAuth({ requiredUserType: ['ADMIN'] });
}

/**
 * Middleware that checks for enterprise tier
 */
export function requireEnterprise() {
  return requireAuth({ requiredTier: ['ENTERPRISE'] });
}

/**
 * Optional auth - attaches user if token is valid, but doesn't require it
 */
export async function optionalAuth(
  request: FastifyRequest,
  _reply: FastifyReply,
  options: AuthMiddlewareOptions
) {
  const authHeader = request.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return;
  }

  try {
    const token = authHeader.substring(7);
    const payload = await verifyAndCacheToken(request, options, token);

    if (payload) {
      request.context = {
        ...request.context,
        userId: payload.id,
        userType: payload.user_type,
        tier: payload.tier,
        permissions: payload.permissions,
      };
    }
  } catch {
    // Ignore auth errors for optional auth
  }
}

// Export as Fastify plugin
export default fp(authMiddleware, {
  name: 'auth-middleware',
});
