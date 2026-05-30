/**
 * CrisisIQ Core Interfaces
 * 
 * This module defines TypeScript interfaces for all core entities
 * and data transfer objects used throughout the CrisisIQ platform.
 * 
 * @module interfaces
 */

import type { UUID } from 'uuid';
import type {
  UserType,
  SubscriptionTier,
  OrganizationType,
  CrisisEventType,
  SeverityLevel,
  CrisisStatus,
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
// Base Types
// ============================================================================

/** UUID type alias for type safety */
export type { UUID } from 'uuid';

/**
 * Standard API response envelope
 * All API responses follow this structure for consistency
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
  request_id: string;
  timestamp: string;
}

/**
 * API error structure
 */
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Pagination parameters for list endpoints
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
  sort_by?: string;
  sort_order?: 'asc' | 'desc';
}

/**
 * Paginated response structure
 */
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  has_next: boolean;
  has_prev: boolean;
}

// ============================================================================
// User and Organization Interfaces
// ============================================================================

/**
 * User entity as stored in PostgreSQL
 */
export interface User {
  id: string;
  email: string;
  hashed_password: string | null;
  display_name: string;
  user_type: UserType;
  organization_id: string | null;
  tier: SubscriptionTier;
  is_email_verified: boolean;
  is_mfa_enabled: boolean;
  mfa_secret: string | null;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

/**
 * User registration request
 */
export interface RegisterRequest {
  email: string;
  password: string;
  display_name: string;
  user_type: UserType;
  organization_name?: string;
  organization_type?: OrganizationType;
  country_code?: string;
}

/**
 * User login request
 */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Auth tokens response
 */
export interface AuthTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string;
}

/**
 * User profile for API responses (excludes sensitive fields)
 */
export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  user_type: UserType;
  organization_id: string | null;
  tier: SubscriptionTier;
  is_email_verified: boolean;
  is_mfa_enabled: boolean;
  last_login_at: Date | null;
  created_at: Date;
}

/**
 * Organization entity
 */
export interface Organization {
  id: string;
  name: string;
  slug: string;
  org_type: OrganizationType;
  country_code: string;
  subscription_plan: string;
  max_users: number;
  max_monthly_ai_queries: number;
  api_key_hash: string | null;
  created_at: Date;
  metadata: Record<string, unknown>;
}

/**
 * JWT payload structure
 */
export interface JWTPayload {
  sub: string;
  email: string;
  user_type: UserType;
  organization_id: string | null;
  tier: SubscriptionTier;
  permissions: string[];
  iat: number;
  exp: number;
  iss: string;
  aud: string;
}

// ============================================================================
// Crisis Event Interfaces
// ============================================================================

/**
 * Crisis event entity
 */
export interface CrisisEvent {
  id: string;
  event_type: CrisisEventType;
  title: string;
  description: string;
  severity: SeverityLevel;
  status: CrisisStatus;
  latitude: number | null;
  longitude: number | null;
  geo_radius_km: number | null;
  affected_countries: string[];
  affected_regions: string[];
  started_at: Date;
  estimated_end_at: Date | null;
  confidence_score: number;
  source_urls: string[];
  ai_analysis_id: string | null;
  created_by_agent: string | null;
  created_at: Date;
  updated_at: Date;
}

/**
 * Crisis event creation request
 */
export interface CreateCrisisEventRequest {
  event_type: CrisisEventType;
  title: string;
  description: string;
  severity: SeverityLevel;
  latitude?: number;
  longitude?: number;
  geo_radius_km?: number;
  affected_countries: string[];
  affected_regions?: string[];
  source_urls?: string[];
}

/**
 * Crisis event list filter parameters
 */
export interface CrisisEventFilter {
  event_type?: CrisisEventType;
  severity?: SeverityLevel;
  status?: CrisisStatus;
  country?: string;
  date_from?: Date;
  date_to?: Date;
  lat?: number;
  lng?: number;
  radius_km?: number;
}

/**
 * Crisis event with related AI analysis
 */
export interface CrisisEventWithAnalysis extends CrisisEvent {
  latest_analysis: AIAnalysis | null;
  timeline?: CrisisEventUpdate[];
}

/**
 * Crisis event timeline update
 */
export interface CrisisEventUpdate {
  id: string;
  event_id: string;
  update_type: 'status_change' | 'severity_change' | 'new_info' | 'analysis_complete';
  description: string;
  created_at: Date;
}

// ============================================================================
// AI Analysis Interfaces
// ============================================================================

/**
 * AI analysis entity
 */
export interface AIAnalysis {
  id: string;
  crisis_event_id: string | null;
  query_text: string;
  session_id: string;
  user_id: string;
  agent_trace_id: string;
  situation_summary: string;
  risk_assessment: RiskAssessment;
  impact_estimations: ImpactEstimations;
  recommended_actions: RecommendedActions;
  confidence_score: number;
  evidence_sources: EvidenceSource[];
  reasoning_trace: string | null;
  model_used: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_cost_usd: number;
  latency_ms: number;
  created_at: Date;
}

/**
 * Risk assessment by domain
 */
export interface RiskAssessment {
  economic: number;
  humanitarian: number;
  infrastructure: number;
  political: number;
  health: number;
  supply_chain: number;
  overall: number;
}

/**
 * Impact estimations by sector
 */
export interface ImpactEstimations {
  agriculture: number;
  manufacturing: number;
  services: number;
  infrastructure: number;
  healthcare: number;
  logistics: number;
  total_usd: number;
  affected_population: number;
}

/**
 * Role-specific recommended actions
 */
export interface RecommendedActions {
  government?: ActionItem[];
  hospital?: ActionItem[];
  logistics?: ActionItem[];
  citizen?: ActionItem[];
  business?: ActionItem[];
  insurance?: ActionItem[];
}

/**
 * Single action item with details
 */
export interface ActionItem {
  priority: number;
  action: string;
  rationale: string;
  evidence: string[];
  deadline?: string;
}

/**
 * Evidence source with credibility scoring
 */
export interface EvidenceSource {
  source: string;
  source_type: string;
  credibility_score: number;
  url?: string;
  published_at?: string;
  claim?: string;
}

/**
 * AI query request
 */
export interface AIQueryRequest {
  query_text: string;
  context?: {
    crisis_event_id?: string;
    location?: {
      latitude: number;
      longitude: number;
      radius_km?: number;
    };
  };
  stream?: boolean;
}

/**
 * AI query response
 */
export interface AIQueryResponse {
  analysis_id: string;
  status: 'completed' | 'processing' | 'failed';
  result?: AIAnalysis;
}

/**
 * Feedback submission for RLHF
 */
export interface AnalysisFeedback {
  analysis_id: string;
  rating: number;
  comment?: string;
}

// ============================================================================
// Agent System Interfaces
// ============================================================================

/**
 * Planner output defining the agent execution DAG
 */
export interface PlannerOutput {
  query_intent: QueryIntent;
  extracted_entities: ExtractedEntities;
  agent_assignments: AgentAssignment[];
  execution_dag: DAGNode[];
  total_budget: ExecutionBudget;
  confidence_threshold: number;
  fallback_strategy: string;
  estimated_duration_ms: number;
}

/**
 * Entities extracted from user query
 */
export interface ExtractedEntities {
  event_types: CrisisEventType[];
  geographies: string[];
  sectors: string[];
  time_horizon?: number;
  urgency_level: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Agent assignment within the planner output
 */
export interface AgentAssignment {
  agent_name: string;
  agent_type: string;
  priority: number;
  parallel_group: number;
  dependencies: string[];
  expected_output: string;
}

/**
 * DAG node for execution ordering
 */
export interface DAGNode {
  id: string;
  agent_name: string;
  status: AgentStatus;
  started_at?: Date;
  completed_at?: Date;
  retry_count: number;
  error?: string;
}

/**
 * Execution budget estimation
 */
export interface ExecutionBudget {
  max_tokens: number;
  max_cost_usd: number;
  max_duration_ms: number;
}

/**
 * Agent execution log entry
 */
export interface AgentExecutionLog {
  id: string;
  trace_id: string;
  agent_name: string;
  agent_type: string;
  parent_agent_id: string | null;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  tool_calls: ToolCall[];
  status: AgentStatus;
  error_message: string | null;
  started_at: Date;
  completed_at: Date | null;
  duration_ms: number | null;
  model_used: string | null;
  tokens_used: number | null;
  cost_usd: number | null;
}

/**
 * Tool call record
 */
export interface ToolCall {
  tool_name: string;
  input: Record<string, unknown>;
  output: unknown;
  started_at: Date;
  completed_at: Date;
  success: boolean;
  error?: string;
}

/**
 * Agent session state stored in MongoDB
 */
export interface AgentSessionState {
  trace_id: string;
  user_id: string;
  query: string;
  session_type: SessionType;
  planner_output: PlannerOutput;
  agent_states: AgentState[];
  knowledge_graph_context: KnowledgeGraphSnapshot | null;
  rag_retrieved_chunks: RetrievedChunk[];
  reasoning_tree: ReasoningTreeNode | null;
  debate_log: DebateExchange[];
  final_response_draft: string | null;
  verification_status: VerificationStatus;
  created_at: Date;
  updated_at: Date;
}

/**
 * Individual agent state within a session
 */
export interface AgentState {
  agent_name: string;
  status: AgentStatus;
  input: Record<string, unknown>;
  output: Record<string, unknown> | null;
  started_at: Date | null;
  completed_at: Date | null;
  retry_count: number;
  error_history: string[];
  tool_calls: ToolCall[];
  active_tools: string[];
}

/**
 * Retrieved RAG chunk with similarity score
 */
export interface RetrievedChunk {
  chunk_id: string;
  document_id: string;
  content: string;
  similarity_score: number;
  metadata: Record<string, unknown>;
}

/**
 * Reasoning tree node for tree-of-thought reasoning
 */
export interface ReasoningTreeNode {
  id: string;
  content: string;
  parent_id: string | null;
  children: ReasoningTreeNode[];
  score?: number;
  verified: boolean;
}

/**
 * Debate exchange between agents
 */
export interface DebateExchange {
  agent_name: string;
  position: 'optimistic' | 'pessimistic';
  argument: string;
  evidence: string[];
  timestamp: Date;
}

/**
 * Knowledge graph snapshot
 */
export interface KnowledgeGraphSnapshot {
  nodes: KnowledgeGraphNode[];
  relationships: KnowledgeGraphRelationship[];
  query_time_ms: number;
}

/**
 * Knowledge graph node
 */
export interface KnowledgeGraphNode {
  id: string;
  type: string;
  labels: string[];
  properties: Record<string, unknown>;
}

/**
 * Knowledge graph relationship
 */
export interface KnowledgeGraphRelationship {
  id: string;
  type: string;
  source_node_id: string;
  target_node_id: string;
  properties: Record<string, unknown>;
}

// ============================================================================
// Alert Interfaces
// ============================================================================

/**
 * Alert subscription entity
 */
export interface AlertSubscription {
  id: string;
  user_id: string;
  event_types: CrisisEventType[];
  severity_threshold: SeverityLevel;
  countries: string[];
  keywords: string[];
  notification_channels: NotificationChannel[];
  is_active: boolean;
  created_at: Date;
}

/**
 * Alert subscription creation request
 */
export interface CreateAlertSubscriptionRequest {
  event_types: CrisisEventType[];
  severity_threshold?: SeverityLevel;
  countries?: string[];
  keywords?: string[];
  notification_channels: NotificationChannel[];
}

/**
 * Generated alert object
 */
export interface Alert {
  id: string;
  crisis_event_id: string;
  severity: SeverityLevel;
  title: string;
  summary: string;
  affected_countries: string[];
  recommended_actions: ActionItem[];
  generated_at: Date;
}

/**
 * Notification entity
 */
export interface Notification {
  id: string;
  user_id: string;
  alert_id: string | null;
  channel: NotificationChannel;
  status: NotificationStatus;
  subject: string | null;
  body: string;
  sent_at: Date | null;
  delivered_at: Date | null;
  failed_reason: string | null;
  created_at: Date;
}

// ============================================================================
// Search Interfaces
// ============================================================================

/**
 * Search request parameters
 */
export interface SearchRequest {
  q: string;
  type?: 'EVENTS' | 'DOCUMENTS' | 'ORGANIZATIONS' | 'ALL';
  filters?: SearchFilters;
  page?: number;
  limit?: number;
}

/**
 * Search filters
 */
export interface SearchFilters {
  event_types?: CrisisEventType[];
  severity?: SeverityLevel[];
  date_from?: Date;
  date_to?: Date;
  countries?: string[];
  relevance_min?: number;
}

/**
 * Search result item
 */
export interface SearchResultItem {
  id: string;
  type: 'EVENT' | 'DOCUMENT' | 'ORGANIZATION';
  title: string;
  summary: string;
  relevance_score: number;
  highlights: string[];
  metadata: Record<string, unknown>;
}

/**
 * Search response
 */
export interface SearchResponse {
  results: SearchResultItem[];
  total: number;
  query_time_ms: number;
  suggestions: string[];
}

// ============================================================================
// Knowledge Graph Interfaces
// ============================================================================

/**
 * Knowledge graph entity
 */
export interface KGEntity {
  id: string;
  type: string;
  labels: string[];
  properties: Record<string, unknown>;
  relationships?: KGRelationship[];
}

/**
 * Knowledge graph relationship
 */
export interface KGRelationship {
  id: string;
  type: string;
  source_id: string;
  target_id: string;
  source_type: string;
  target_type: string;
  properties: Record<string, unknown>;
}

/**
 * KG query request
 */
export interface KGQueryRequest {
  cypher: string;
  parameters?: Record<string, unknown>;
}

// ============================================================================
// Prediction Interfaces
// ============================================================================

/**
 * Flood prediction request
 */
export interface FloodPredictionRequest {
  catchment_id?: string;
  catchment_geometry: GeoJSON.Polygon;
  forecast_horizon_hours: number;
  rainfall_forecast?: number[];
  upstream_reservoir_levels?: number[];
}

/**
 * Disease prediction request
 */
export interface DiseasePredictionRequest {
  disease_id: string;
  country_code: string;
  forecast_horizon_days: number;
  initial_infected?: number;
}

/**
 * Supply chain prediction request
 */
export interface SupplyChainPredictionRequest {
  commodity: SupplyChainCommodity;
  crisis_event_ids: string[];
}

/**
 * Economic loss prediction request
 */
export interface EconomicLossPredictionRequest {
  crisis_event_id: string;
  affected_area_km2: number;
}

/**
 * Prediction result base
 */
export interface PredictionResult {
  id: string;
  model_type: string;
  predictions: unknown;
  confidence_intervals: ConfidenceInterval[];
  executed_at: Date;
  valid_until: Date;
}

/**
 * Confidence interval
 */
export interface ConfidenceInterval {
  percentile: number;
  lower: number;
  upper: number;
}

// ============================================================================
// Document Interfaces
// ============================================================================

/**
 * RAG document entity
 */
export interface RAGDocument {
  id: string;
  title: string;
  source_url: string | null;
  source_type: DocumentSourceType;
  content_hash: string;
  language: string;
  uploaded_by: string | null;
  chunk_count: number;
  embedding_model: string;
  indexed_at: Date | null;
  created_at: Date;
  metadata: Record<string, unknown>;
}

/**
 * RAG chunk entity
 */
export interface RAGChunk {
  id: string;
  document_id: string;
  chunk_index: number;
  content: string;
  token_count: number;
  created_at: Date;
}

/**
 * Document upload request
 */
export interface DocumentUploadRequest {
  title: string;
  source_url?: string;
  source_type?: DocumentSourceType;
  metadata?: Record<string, unknown>;
}

/**
 * Document ingestion status
 */
export interface DocumentIngestionStatus {
  document_id: string;
  status: 'pending' | 'extracting' | 'chunking' | 'embedding' | 'indexing' | 'completed' | 'failed';
  progress_percent: number;
  current_step: string;
  error?: string;
  started_at: Date;
  updated_at: Date;
}

// ============================================================================
// WebSocket Interface
// ============================================================================

/**
 * WebSocket message envelope
 */
export interface WSMessage {
  type: WSMessageType;
  payload: unknown;
  request_id?: string;
  timestamp: string;
}

/**
 * WebSocket message types
 */
export enum WSMessageType {
  CRISIS_UPDATE = 'CRISIS_UPDATE',
  ALERT_DISPATCHED = 'ALERT_DISPATCHED',
  AGENT_PROGRESS = 'AGENT_PROGRESS',
  SYSTEM_HEALTH = 'SYSTEM_HEALTH',
  SUBSCRIBE_ACK = 'SUBSCRIBE_ACK',
  ERROR = 'ERROR',
}

/**
 * Crisis update WebSocket message
 */
export interface WSCrisisUpdate {
  event_id: string;
  event_type: CrisisEventType;
  title: string;
  severity: SeverityLevel;
  status: CrisisStatus;
  update_type: 'status_change' | 'severity_change' | 'new_analysis';
  description: string;
}

/**
 * Alert dispatched WebSocket message
 */
export interface WSAlertDispatched {
  alert_id: string;
  severity: SeverityLevel;
  title: string;
  summary: string;
  affected_countries: string[];
}

/**
 * Agent progress WebSocket message
 */
export interface WSAgentProgress {
  trace_id: string;
  analysis_id: string;
  agent_name: string;
  status: AgentStatus;
  partial_output?: string;
  progress_percent?: number;
  completed_at?: Date;
}

// ============================================================================
// LLM Provider Interfaces
// ============================================================================

/**
 * LLM completion request
 */
export interface LLMCompletionRequest {
  provider: LLMProvider;
  model: string;
  messages: LLMMessage[];
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  tools?: LLMFunctionDef[];
  stream?: boolean;
}

/**
 * LLM message
 */
export interface LLMMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string;
  tool_calls?: LLMFunctionCall[];
  tool_call_id?: string;
}

/**
 * LLM function definition
 */
export interface LLMFunctionDef {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

/**
 * LLM function call
 */
export interface LLMFunctionCall {
  id: string;
  name: string;
  arguments: string;
}

/**
 * LLM completion response
 */
export interface LLMCompletionResponse {
  content: string;
  model: string;
  provider: LLMProvider;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  latency_ms: number;
  finish_reason: string;
  tool_calls?: LLMFunctionCall[];
}

/**
 * LLM provider health status
 */
export interface LLMProviderHealth {
  provider: LLMProvider;
  status: 'healthy' | 'degraded' | 'unavailable';
  latency_p50_ms: number;
  latency_p99_ms: number;
  error_rate: number;
  last_checked: Date;
}

// ============================================================================
// System Health Interfaces
// ============================================================================

/**
 * System health status
 */
export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  components: ComponentHealth[];
  timestamp: Date;
}

/**
 * Individual component health
 */
export interface ComponentHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  latency_ms?: number;
  error_rate?: number;
  message?: string;
}

// ============================================================================
// Kafka Event Interfaces
// ============================================================================

/**
 * Raw ingested event (from Kafka consumer)
 */
export interface RawIngestedEvent {
  event_id: string;
  source: string;
  source_id: string;
  raw_payload: Buffer;
  ingested_at: number;
  schema_version: number;
}

/**
 * Processed event (published to Kafka)
 */
export interface ProcessedEvent {
  event_id: string;
  normalized_event: NormalizedEvent;
  entities: ExtractedEntity[];
  geo_tags: GeoTag[];
  relevance_score: number;
  processed_at: number;
}

/**
 * Normalized event after preprocessing
 */
export interface NormalizedEvent {
  title: string;
  description: string;
  event_type_guess: string;
  language: string;
  published_at: number;
  source_url?: string;
}

/**
 * Extracted entity from NLP
 */
export interface ExtractedEntity {
  entity_type: string;
  entity_value: string;
  confidence: number;
}

/**
 * Geo tag from location extraction
 */
export interface GeoTag {
  place_name: string;
  lat: number;
  lng: number;
  confidence: number;
}

/**
 * Crisis detected event
 */
export interface CrisisDetectedEvent {
  crisis_event_id: string;
  event_type: CrisisEventType;
  severity: SeverityLevel;
  confidence_score: number;
  affected_entities: string[];
  trigger_events: string[];
  detected_at: number;
}

/**
 * Alert generated event
 */
export interface AlertGeneratedEvent {
  alert_id: string;
  crisis_event_id: string;
  severity: SeverityLevel;
  title: string;
  summary: string;
  affected_countries: string[];
  recommended_actions: ActionItem[];
  generated_at: number;
}

/**
 * AI analysis request event
 */
export interface AIAnalysisRequestEvent {
  analysis_id: string;
  trace_id: string;
  user_id: string;
  query_text: string;
  context: Buffer;
  priority: 'CRITICAL' | 'HIGH' | 'NORMAL';
  requested_at: number;
  timeout_ms: number;
}

// ============================================================================
// Geographic Types (GeoJSON)
// ============================================================================

export namespace GeoJSON {
  interface Position {
    0: number;
    1: number;
  }

  interface Polygon {
    type: 'Polygon';
    coordinates: Position[][];
  }

  interface Point {
    type: 'Point';
    coordinates: Position;
  }
}
