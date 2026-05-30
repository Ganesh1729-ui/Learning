/**
 * Authentication Routes
 * 
 * Handles user authentication including registration, login, logout,
 * password reset, OAuth, and MFA setup.
 * 
 * @module routes/auth
 */

import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { RegisterRequestSchema, LoginRequestSchema, PasswordResetRequestSchema, MFAVerifySchema } from '@crisisiq/shared-types';
import { errorUtils } from '@crisisiq/shared-utils';
import { v4 as uuidv4 } from 'uuid';

/**
 * Registration request schema
 */
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  display_name: z.string().min(1).max(255),
  user_type: z.enum(['CITIZEN', 'BUSINESS', 'GOVERNMENT', 'HOSPITAL', 'LOGISTICS', 'INSURANCE', 'RESEARCHER', 'ADMIN']),
  organization_name: z.string().max(255).optional(),
  organization_type: z.string().optional(),
  country_code: z.string().length(2).optional(),
});

/**
 * Login request schema
 */
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

/**
 * OAuth callback schema
 */
const oauthCallbackSchema = z.object({
  code: z.string().min(1),
  state: z.string().optional(),
  redirect_uri: z.string().url().optional(),
});

/**
 * Register authentication routes
 */
export async function authRoutes(instance: FastifyInstance): Promise<void> {
  /**
   * POST /api/v1/auth/register
   * Create a new user account
   */
  instance.post('/register', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = registerSchema.parse(request.body);

      // Forward to auth service
      const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-ID': request.id,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new errorUtils.ValidationError(
          error.message || 'Registration failed',
          'VALIDATION_FAILED',
          error.details
        );
      }

      const result = await response.json();

      return reply.status(201).send({
        success: true,
        data: result,
        request_id: request.id,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new errorUtils.ValidationError(
          'Invalid registration data',
          'VALIDATION_FAILED',
          undefined,
          error.errors.map((e) => ({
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

  /**
   * POST /api/v1/auth/login
   * Authenticate user and return tokens
   */
  instance.post('/login', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = loginSchema.parse(request.body);

      // Forward to auth service
      const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-ID': request.id,
          'X-Forwarded-For': request.ip,
          'User-Agent': request.headers['user-agent'] || '',
        },
        body: JSON.stringify({
          ...body,
          ip_address: request.ip,
          user_agent: request.headers['user-agent'],
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new errorUtils.AuthenticationError(
          error.message || 'Invalid credentials',
          'INVALID_CREDENTIALS'
        );
      }

      const result = await response.json();

      // Set refresh token as HttpOnly cookie
      if (result.refresh_token) {
        reply.setCookie('refresh_token', result.refresh_token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
          path: '/',
          maxAge: 30 * 24 * 60 * 60, // 30 days
        });
      }

      return reply.status(200).send({
        success: true,
        data: {
          access_token: result.access_token,
          token_type: 'Bearer',
          expires_in: 900, // 15 minutes
        },
        request_id: request.id,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      throw error;
    }
  });

  /**
   * POST /api/v1/auth/refresh
   * Refresh access token using refresh token cookie
   */
  instance.post('/refresh', async (request: FastifyRequest, reply: FastifyReply) => {
    const refreshToken = request.cookies.refresh_token;

    if (!refreshToken) {
      throw new errorUtils.AuthenticationError(
        'Refresh token required',
        'TOKEN_NOT_PROVIDED'
      );
    }

    // Forward to auth service
    const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new errorUtils.AuthenticationError(
        error.message || 'Invalid refresh token',
        'INVALID_REFRESH_TOKEN'
      );
    }

    const result = await response.json();

    // Set new refresh token
    if (result.refresh_token) {
      reply.setCookie('refresh_token', result.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return reply.status(200).send({
      success: true,
      data: {
        access_token: result.access_token,
        token_type: 'Bearer',
        expires_in: 900,
      },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/logout
   * Invalidate refresh token
   */
  instance.post('/logout', async (request: FastifyRequest, reply: FastifyReply) => {
    const refreshToken = request.cookies.refresh_token;

    if (refreshToken) {
      // Invalidate in auth service
      await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-ID': request.id,
          'Authorization': request.headers.authorization || '',
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      }).catch(() => {
        // Ignore errors - logout should succeed even if token is invalid
      });

      // Clear cookie
      reply.clearCookie('refresh_token', {
        path: '/',
      });
    }

    return reply.status(200).send({
      success: true,
      data: { message: 'Logged out successfully' },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/password/reset/request
   * Request password reset email
   */
  instance.post('/password/reset/request', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = PasswordResetRequestSchema.parse(request.body);

    // Forward to auth service
    await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/password/reset/request`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
      },
      body: JSON.stringify(body),
    }).catch(() => {
      // Ignore errors - don't reveal if email exists
    });

    // Always return success to prevent email enumeration
    return reply.status(200).send({
      success: true,
      data: { message: 'If the email exists, a reset link has been sent' },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/password/reset/confirm
   * Confirm password reset with token
   */
  instance.post('/password/reset/confirm', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = z.object({
      token: z.string().min(1),
      new_password: z.string().min(8),
    }).parse(request.body);

    // Forward to auth service
    const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/password/reset/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new errorUtils.ValidationError(
        error.message || 'Password reset failed',
        'VALIDATION_FAILED'
      );
    }

    return reply.status(200).send({
      success: true,
      data: { message: 'Password reset successful' },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/mfa/setup
   * Setup MFA with TOTP
   */
  instance.post('/mfa/setup', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      const authHeader = request.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.status(401).send({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        });
      }
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    // Forward to auth service
    const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/mfa/setup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
        'Authorization': request.headers.authorization,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new errorUtils.ValidationError(
        error.message || 'MFA setup failed',
        'VALIDATION_FAILED'
      );
    }

    const result = await response.json();

    return reply.status(200).send({
      success: true,
      data: result,
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/mfa/verify
   * Verify MFA code and enable MFA
   */
  instance.post('/mfa/verify', {
    preValidation: [async (request: FastifyRequest, reply: FastifyReply) => {
      const authHeader = request.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return reply.status(401).send({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
        });
      }
    }],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = MFAVerifySchema.parse(request.body);

    // Forward to auth service
    const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/mfa/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
        'Authorization': request.headers.authorization,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new errorUtils.AuthenticationError(
        error.message || 'Invalid MFA code',
        'MFA_INVALID_CODE'
      );
    }

    return reply.status(200).send({
      success: true,
      data: { message: 'MFA enabled successfully' },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/oauth/google/callback
   * Handle Google OAuth callback
   */
  instance.post('/oauth/google/callback', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = oauthCallbackSchema.parse(request.body);

    // Forward to auth service
    const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/oauth/google/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new errorUtils.ValidationError(
        error.message || 'OAuth authentication failed',
        'VALIDATION_FAILED'
      );
    }

    const result = await response.json();

    // Set refresh token as HttpOnly cookie
    if (result.refresh_token) {
      reply.setCookie('refresh_token', result.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return reply.status(200).send({
      success: true,
      data: {
        access_token: result.access_token,
        token_type: 'Bearer',
        expires_in: 900,
        user: result.user,
      },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * POST /api/v1/auth/oauth/microsoft/callback
   * Handle Microsoft OAuth callback
   */
  instance.post('/oauth/microsoft/callback', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = oauthCallbackSchema.parse(request.body);

    // Forward to auth service
    const response = await fetch(`${process.env.SERVICE_AUTH || 'http://auth-service:8081'}/auth/oauth/microsoft/callback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': request.id,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new errorUtils.ValidationError(
        error.message || 'OAuth authentication failed',
        'VALIDATION_FAILED'
      );
    }

    const result = await response.json();

    if (result.refresh_token) {
      reply.setCookie('refresh_token', result.refresh_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 30 * 24 * 60 * 60,
      });
    }

    return reply.status(200).send({
      success: true,
      data: {
        access_token: result.access_token,
        token_type: 'Bearer',
        expires_in: 900,
        user: result.user,
      },
      request_id: request.id,
      timestamp: new Date().toISOString(),
    });
  });
}
