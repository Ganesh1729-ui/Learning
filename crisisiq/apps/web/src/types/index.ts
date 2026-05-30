/**
 * CrisisIQ Type Definitions
 * Shared TypeScript types for the frontend application.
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
  last_login_at: string | null;
  created_at: string;
}

export type UserType = 'CITIZEN' | 'BUSINESS' | 'GOVERNMENT' | 'HOSPITAL' | 'LOGISTICS' | 'INSURANCE' | 'RESEARCHER' | 'ADMIN';
export type SubscriptionTier = 'FREE' | 'PROFESSIONAL' | 'ENTERPRISE';
export type SeverityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type CrisisStatus = 'MONITORING' | 'ACTIVE' | 'ESCALATING' | 'DE_ESCALATING' | 'RESOLVED';
export type CrisisEventType = 'CYCLONE' | 'EARTHQUAKE' | 'FLOOD' | 'PANDEMIC' | 'WAR_CONFLICT' | 'CYBER_ATTACK' | 'SUPPLY_CHAIN_DISRUPTION' | 'ECONOMIC_SHOCK' | 'POLITICAL_INSTABILITY' | 'INFRASTRUCTURE_FAILURE' | 'WILDFIRE' | 'TSUNAMI';

export interface CrisisEvent {
  id: string;
  event_type: CrisisEventType;
  title: string;
  description: string;
  severity: SeverityLevel;
  status: CrisisStatus;
  latitude: number | null;
  longitude: number | null;
  affected_countries: string[];
  started_at: string;
  confidence_score: number;
  created_at: string;
}

export interface Alert {
  id: string;
  crisis_event_id: string;
  severity: SeverityLevel;
  title: string;
  summary: string;
  affected_countries: string[];
  generated_at: string;
}

export interface AIAnalysis {
  id: string;
  query_text: string;
  summary: string;
  risk_assessment: Record<string, number>;
  confidence_score: number;
  created_at: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: { code: string; message: string } | null;
  request_id: string;
  timestamp: string;
}
