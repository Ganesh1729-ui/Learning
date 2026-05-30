/**
 * CrisisIQ Zod Schemas
 * 
 * This module defines Zod schemas for runtime validation of all API requests
 * and responses. Schemas are used for input validation, type inference,
 * and automatic API documentation generation.
 * 
 * @module schemas
 */

import { z } from 'zod';
import {
  CrisisEventType,
  SeverityLevel,
  CrisisStatus,
  UserType,
  SubscriptionTier,
  OrganizationType,
  NotificationChannel,
  NotificationStatus,
  AgentStatus,
  QueryIntent,
  LLMProvider,
  CircuitState,
  VerificationStatus,
  SessionType,
  DocumentSourceType,
  InfrastructureAssetType,
  SupplyChainCommodity,
} from '../enums';

// ============================================================================
// Auth Schemas
// ============================================================================

/**
 * User registration request schema
 */
export const RegisterRequestSchema = z.object({
  email: z.string().email('Invalid email format').max(255),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]+$/,
      'Password must contain at least one uppercase, one lowercase, one number, and one special character'
    ),
  display_name: z.string().min(1, 'Display name is required').max(255),
  user_type: z.nativeEnum(UserType),
  organization_name: z.string().max(255).optional(),
  organization_type: z.nativeEnum(OrganizationType).optional(),
  country_code: z.string().length(2).optional(),
});

export type RegisterRequestInput = z.infer<typeof RegisterRequestSchema>;

/**
 * User login request schema
 */
export const LoginRequestSchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
});

export type LoginRequestInput = z.infer<typeof LoginRequestSchema>;

/**
 * Password reset request schema
 */
export const PasswordResetRequestSchema = z.object({
  email: z.string().email('Invalid email format'),
});

export type PasswordResetRequestInput = z.infer<typeof PasswordResetRequestSchema>;

/**
 * Password reset confirmation schema
 */
export const PasswordResetConfirmSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  new_password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters')
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]+$/,
      'Password must contain at least one uppercase, one lowercase, one number, and one special character'
    ),
});

export type PasswordResetConfirmInput = z.infer<typeof PasswordResetConfirmSchema>;

/**
 * MFA setup response schema (contains QR code URL)
 */
export const MFASetupResponseSchema = z.object({
  secret: z.string(),
  qr_code_url: z.string().url(),
});

export type MFASetupResponseInput = z.infer<typeof MFASetupResponseSchema>;

/**
 * MFA verification schema
 */
export const MFAVerifySchema = z.object({
  code: z.string().length(6, 'MFA code must be 6 digits'),
});

export type MFAVerifyInput = z.infer<typeof MFAVerifySchema>;

// ============================================================================
// Crisis Event Schemas
// ============================================================================

/**
 * Create crisis event request schema
 */
export const CreateCrisisEventRequestSchema = z.object({
  event_type: z.nativeEnum(CrisisEventType),
  title: z.string().min(1, 'Title is required').max(500),
  description: z.string().min(1, 'Description is required'),
  severity: z.nativeEnum(SeverityLevel),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  geo_radius_km: z.number().positive().optional(),
  affected_countries: z.array(z.string().length(2)).min(1, 'At least one affected country is required'),
  affected_regions: z.array(z.string()).optional(),
  source_urls: z.array(z.string().url()).optional(),
});

export type CreateCrisisEventRequestInput = z.infer<typeof CreateCrisisEventRequestSchema>;

/**
 * Crisis event list filter schema
 */
export const CrisisEventFilterSchema = z.object({
  event_type: z.nativeEnum(CrisisEventType).optional(),
  severity: z.nativeEnum(SeverityLevel).optional(),
  status: z.nativeEnum(CrisisStatus).optional(),
  country: z.string().length(2).optional(),
  date_from: z.string().datetime().optional(),
  date_to: z.string().datetime().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  radius_km: z.number().positive().optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().min(1).max(100).default(20),
  sort_by: z.enum(['created_at', 'started_at', 'severity', 'confidence_score']).default('created_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
});

export type CrisisEventFilterInput = z.infer<typeof CrisisEventFilterSchema>;

/**
 * Update crisis status request schema
 */
export const UpdateCrisisStatusRequestSchema = z.object({
  status: z.nativeEnum(CrisisStatus),
  notes: z.string().max(1000).optional(),
});

export type UpdateCrisisStatusRequestInput = z.infer<typeof UpdateCrisisStatusRequestSchema>;

// ============================================================================
// AI Analysis Schemas
// ============================================================================

/**
 * AI query request schema
 */
export const AIQueryRequestSchema = z.object({
  query_text: z.string().min(1, 'Query text is required').max(10000),
  context: z
    .object({
      crisis_event_id: z.string().uuid().optional(),
      location: z
        .object({
          latitude: z.number().min(-90).max(90),
          longitude: z.number().min(-180).max(180),
          radius_km: z.number().positive().optional(),
        })
        .optional(),
    })
    .optional(),
  stream: z.boolean().default(false),
});

export type AIQueryRequestInput = z.infer<typeof AIQueryRequestSchema>;

/**
 * Analysis feedback schema
 */
export const AnalysisFeedbackSchema = z.object({
  analysis_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(2000).optional(),
});

export type AnalysisFeedbackInput = z.infer<typeof AnalysisFeedbackSchema>;

// ============================================================================
// Alert Schemas
// ============================================================================

/**
 * Create alert subscription request schema
 */
export const CreateAlertSubscriptionRequestSchema = z.object({
  event_types: z.array(z.nativeEnum(CrisisEventType)).min(1, 'At least one event type is required'),
  severity_threshold: z.nativeEnum(SeverityLevel).default(SeverityLevel.HIGH),
  countries: z.array(z.string().length(2)).default([]),
  keywords: z.array(z.string().min(1).max(100)).default([]),
  notification_channels: z
    .array(z.nativeEnum(NotificationChannel))
    .min(1, 'At least one notification channel is required'),
});

export type CreateAlertSubscriptionRequestInput = z.infer<typeof CreateAlertSubscriptionRequestSchema>;

/**
 * Update alert subscription request schema
 */
export const UpdateAlertSubscriptionRequestSchema = CreateAlertSubscriptionRequestSchema.partial();

export type UpdateAlertSubscriptionRequestInput = z.infer<typeof UpdateAlertSubscriptionRequestSchema>;

// ============================================================================
// Search Schemas
// ============================================================================

/**
 * Search request schema
 */
export const SearchRequestSchema = z.object({
  q: z.string().min(1, 'Search query is required').max(500),
  type: z.enum(['EVENTS', 'DOCUMENTS', 'ORGANIZATIONS', 'ALL']).default('ALL'),
  filters: z
    .object({
      event_types: z.array(z.nativeEnum(CrisisEventType)).optional(),
      severity: z.array(z.nativeEnum(SeverityLevel)).optional(),
      date_from: z.string().datetime().optional(),
      date_to: z.string().datetime().optional(),
      countries: z.array(z.string().length(2)).optional(),
      relevance_min: z.number().min(0).max(1).optional(),
    })
    .optional(),
  page: z.number().int().positive().default(1),
  limit: z.number().int().min(1).max(100).default(20),
});

export type SearchRequestInput = z.infer<typeof SearchRequestSchema>;

// ============================================================================
// Knowledge Graph Schemas
// ============================================================================

/**
 * KG query request schema
 */
export const KGQueryRequestSchema = z.object({
  cypher: z.string().min(1, 'Cypher query is required').max(5000),
  parameters: z.record(z.unknown()).optional(),
});

export type KGQueryRequestInput = z.infer<typeof KGQueryRequestSchema>;

// ============================================================================
// Prediction Schemas
// ============================================================================

/**
 * Flood prediction request schema
 */
export const FloodPredictionRequestSchema = z.object({
  catchment_id: z.string().optional(),
  catchment_geometry: z.object({
    type: z.literal('Polygon'),
    coordinates: z.array(z.array(z.number())),
  }),
  forecast_horizon_hours: z.number().int().min(1).max(168),
  rainfall_forecast: z.array(z.number()).optional(),
  upstream_reservoir_levels: z.array(z.number()).optional(),
});

export type FloodPredictionRequestInput = z.infer<typeof FloodPredictionRequestSchema>;

/**
 * Disease prediction request schema
 */
export const DiseasePredictionRequestSchema = z.object({
  disease_id: z.string(),
  country_code: z.string().length(2),
  forecast_horizon_days: z.number().int().min(1).max(90),
  initial_infected: z.number().int().nonnegative().optional(),
});

export type DiseasePredictionRequestInput = z.infer<typeof DiseasePredictionRequestSchema>;

/**
 * Supply chain prediction request schema
 */
export const SupplyChainPredictionRequestSchema = z.object({
  commodity: z.nativeEnum(SupplyChainCommodity),
  crisis_event_ids: z.array(z.string().uuid()).min(1),
});

export type SupplyChainPredictionRequestInput = z.infer<typeof SupplyChainPredictionRequestSchema>;

/**
 * Economic loss prediction request schema
 */
export const EconomicLossPredictionRequestSchema = z.object({
  crisis_event_id: z.string().uuid(),
  affected_area_km2: z.number().positive(),
});

export type EconomicLossPredictionRequestInput = z.infer<typeof EconomicLossPredictionRequestSchema>;

// ============================================================================
// Document Validation Schemas
// ============================================================================

/**
 * Document metadata schema (without file)
 */
export const DocumentMetadataSchema = z.object({
  title: z.string().min(1, 'Title is required').max(500),
  source_url: z.string().url().optional(),
  source_type: z.nativeEnum(DocumentSourceType).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type DocumentMetadataInput = z.infer<typeof DocumentMetadataSchema>;

/**
 * Allowed file types for document upload
 */
export const ALLOWED_DOCUMENT_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/html',
  'text/plain',
] as const;

/**
 * Maximum file size for document upload (100MB)
 */
export const MAX_DOCUMENT_SIZE = 100 * 1024 * 1024;

// ============================================================================
// Pagination Schemas
// ============================================================================

/**
 * Generic pagination params schema
 */
export const PaginationParamsSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().min(1).max(100).default(20),
  sort_by: z.string().optional(),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationParamsInput = z.infer<typeof PaginationParamsSchema>;

// ============================================================================
// WebSocket Schemas
// ============================================================================

/**
 * WebSocket subscription message schema
 */
export const WSSubscribeMessageSchema = z.object({
  type: z.enum(['SUBSCRIBE_CRISIS', 'UNSUBSCRIBE_CRISIS', 'SUBSCRIBE_ALERTS', 'UNSUBSCRIBE_ALERTS']),
  event_ids: z.array(z.string().uuid()).optional(),
});

export type WSSubscribeMessageInput = z.infer<typeof WSSubscribeMessageSchema>;

// ============================================================================
// LLM Provider Schemas
// ============================================================================

/**
 * LLM completion request schema
 */
export const LLMCompletionRequestSchema = z.object({
  provider: z.nativeEnum(LLMProvider),
  model: z.string().min(1),
  messages: z.array(
    z.object({
      role: z.enum(['system', 'user', 'assistant', 'tool']),
      content: z.string().min(1),
      name: z.string().optional(),
    })
  ),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().positive().max(128000).optional(),
  top_p: z.number().min(0).max(1).optional(),
  tools: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        parameters: z.record(z.unknown()),
      })
    )
    .optional(),
  stream: z.boolean().default(false),
});

export type LLMCompletionRequestInput = z.infer<typeof LLMCompletionRequestSchema>;

// ============================================================================
// Error Response Schemas
// ============================================================================

/**
 * Standard API error response schema
 */
export const ApiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.unknown()).optional(),
});

export type ApiErrorOutput = z.infer<typeof ApiErrorSchema>;

/**
 * Standard API response envelope schema
 */
export const ApiResponseSchema = z.object({
  success: z.boolean(),
  data: z.unknown().nullable(),
  error: ApiErrorSchema.nullable(),
  request_id: z.string().uuid(),
  timestamp: z.string().datetime(),
});

export type ApiResponseOutput = z.infer<typeof ApiResponseSchema>;

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Parse and validate data against a schema
 * @param schema - Zod schema to validate against
 * @param data - Data to validate
 * @returns Parsed and validated data
 * @throws ZodError if validation fails
 */
export function validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
  return schema.parse(data);
}

/**
 * Safely parse data against a schema without throwing
 * @param schema - Zod schema to validate against
 * @param data - Data to validate
 * @returns Object with success status and either parsed data or errors
 */
export function safeValidate<T>(schema: z.ZodSchema<T>, data: unknown) {
  return schema.safeParse(data);
}

/**
 * Create a validated request handler wrapper
 * @param schema - Zod schema for the request body
 * @returns Express middleware that validates request body
 */
export function validateRequest(schema: z.ZodSchema) {
  return (data: unknown) => {
    const result = safeValidate(schema, data);
    if (!result.success) {
      return {
        valid: false as const,
        errors: result.error.errors,
      };
    }
    return {
      valid: true as const,
      data: result.data,
    };
  };
}
