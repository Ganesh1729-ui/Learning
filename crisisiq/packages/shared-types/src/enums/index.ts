/**
 * CrisisIQ Enumerations
 * 
 * This module defines all enums used across the CrisisIQ platform.
 * Enums provide type-safe constants for events, severity levels,
 * user management, and system states.
 * 
 * @module enums
 */

/**
 * Crisis event types supported by CrisisIQ
 * Each enum value represents a distinct category of crisis event
 * that the system can detect, analyze, and provide recommendations for
 */
export enum CrisisEventType {
  /** Tropical cyclones and hurricanes with wind speeds exceeding 119 km/h */
  CYCLONE = 'CYCLONE',
  /** Seismic events including earthquakes and their aftershocks */
  EARTHQUAKE = 'EARTHQUAKE',
  /** Flooding events from rivers, flash floods, and coastal flooding */
  FLOOD = 'FLOOD',
  /** Disease outbreaks including pandemics and epidemics */
  PANDEMIC = 'PANDEMIC',
  /** Armed conflicts between nations or within nations */
  WAR_CONFLICT = 'WAR_CONFLICT',
  /** Cyber attacks targeting critical infrastructure and systems */
  CYBER_ATTACK = 'CYBER_ATTACK',
  /** Supply chain disruptions affecting global trade */
  SUPPLY_CHAIN_DISRUPTION = 'SUPPLY_CHAIN_DISRUPTION',
  /** Economic shocks including market crashes and currency crises */
  ECONOMIC_SHOCK = 'ECONOMIC_SHOCK',
  /** Political instability including coups and civil unrest */
  POLITICAL_INSTABILITY = 'POLITICAL_INSTABILITY',
  /** Infrastructure failures in power, transport, or utilities */
  INFRASTRUCTURE_FAILURE = 'INFRASTRUCTURE_FAILURE',
  /** Wildfires affecting forests, vegetation, and settlements */
  WILDFIRE = 'WILDFIRE',
  /** Tsunami and associated coastal wave events */
  TSUNAMI = 'TSUNAMI',
}

/**
 * Crisis severity levels indicating the potential impact
 * and urgency of a crisis event
 */
export enum SeverityLevel {
  /** Low impact events that pose minimal immediate threat */
  LOW = 'LOW',
  /** Medium impact events requiring attention but not immediate action */
  MEDIUM = 'MEDIUM',
  /** High impact events that require active monitoring and preparation */
  HIGH = 'HIGH',
  /** Critical events posing immediate threat to life and infrastructure */
  CRITICAL = 'CRITICAL',
}

/**
 * Crisis event lifecycle status
 * Tracks where an event is in its lifecycle from detection to resolution
 */
export enum CrisisStatus {
  /** Event is being monitored for escalation */
  MONITORING = 'MONITORING',
  /** Event is actively unfolding with ongoing impacts */
  ACTIVE = 'ACTIVE',
  /** Event is escalating in severity or geographic scope */
  ESCALATING = 'ESCALATING',
  /** Event is decreasing in severity or geographic scope */
  DE_ESCALATING = 'DE_ESCALATING',
  /** Event has been resolved and no longer requires active monitoring */
  RESOLVED = 'RESOLVED',
}

/**
 * User types defining the role and access level of users
 * Each user type has different capabilities and permissions
 */
export enum UserType {
  /** Individual citizen using CrisisIQ for personal safety */
  CITIZEN = 'CITIZEN',
  /** Business entities using CrisisIQ for organizational risk management */
  BUSINESS = 'BUSINESS',
  /** Government agencies and emergency response organizations */
  GOVERNMENT = 'GOVERNMENT',
  /** Hospitals and healthcare networks */
  HOSPITAL = 'HOSPITAL',
  /** Logistics and supply chain companies */
  LOGISTICS = 'LOGISTICS',
  /** Insurance companies assessing risk */
  INSURANCE = 'INSURANCE',
  /** Academic and research institutions */
  RESEARCHER = 'RESEARCHER',
  /** Platform administrators with full access */
  ADMIN = 'ADMIN',
}

/**
 * User subscription tiers determining API quotas and feature access
 */
export enum SubscriptionTier {
  /** Free tier with limited queries and features */
  FREE = 'FREE',
  /** Professional tier for individual power users */
  PROFESSIONAL = 'PROFESSIONAL',
  /** Enterprise tier for organizations with full feature access */
  ENTERPRISE = 'ENTERPRISE',
}

/**
 * Organization types supported by CrisisIQ
 */
export enum OrganizationType {
  /** Government agencies at any level */
  GOVERNMENT_AGENCY = 'GOVERNMENT_AGENCY',
  /** Private enterprises and corporations */
  PRIVATE_ENTERPRISE = 'PRIVATE_ENTERPRISE',
  /** Hospital networks and healthcare systems */
  HOSPITAL_NETWORK = 'HOSPITAL_NETWORK',
  /** Logistics and transportation companies */
  LOGISTICS_COMPANY = 'LOGISTICS_COMPANY',
  /** Insurance companies and underwriters */
  INSURANCE_COMPANY = 'INSURANCE_COMPANY',
  /** Non-governmental organizations */
  NGO = 'NGO',
  /** Research institutions and universities */
  RESEARCH_INSTITUTION = 'RESEARCH_INSTITUTION',
}

/**
 * Notification delivery channels
 */
export enum NotificationChannel {
  EMAIL = 'EMAIL',
  SMS = 'SMS',
  PUSH = 'PUSH',
  WHATSAPP = 'WHATSAPP',
  TELEGRAM = 'TELEGRAM',
  VOICE = 'VOICE',
}

/**
 * Notification delivery status
 */
export enum NotificationStatus {
  /** Notification is queued for delivery */
  PENDING = 'PENDING',
  /** Notification has been sent to provider */
  SENT = 'SENT',
  /** Notification has been delivered to user */
  DELIVERED = 'DELIVERED',
  /** Notification delivery has failed */
  FAILED = 'FAILED',
}

/**
 * Agent execution status
 */
export enum AgentStatus {
  /** Agent task is queued but not yet started */
  PENDING = 'PENDING',
  /** Agent is currently executing */
  RUNNING = 'RUNNING',
  /** Agent has completed successfully */
  COMPLETED = 'COMPLETED',
  /** Agent has failed with an error */
  FAILED = 'FAILED',
  /** Agent was skipped due to dependency failure */
  SKIPPED = 'SKIPPED',
}

/**
 * AI analysis query intent classification
 */
export enum QueryIntent {
  /** Immediate situation analysis for current events */
  IMMEDIATE_SITUATION_ANALYSIS = 'IMMEDIATE_SITUATION_ANALYSIS',
  /** Comprehensive risk assessment for a specific scenario */
  RISK_ASSESSMENT = 'RISK_ASSESSMENT',
  /** Impact estimation across sectors and geographies */
  IMPACT_ESTIMATION = 'IMPACT_ESTIMATION',
  /** Action recommendations for decision makers */
  ACTION_RECOMMENDATION = 'ACTION_RECOMMENDATION',
  /** Historical analysis of past events */
  HISTORICAL_ANALYSIS = 'HISTORICAL_ANALYSIS',
  /** Predictive forecasting for future scenarios */
  PREDICTIVE_FORECAST = 'PREDICTIVE_FORECAST',
  /** Monitoring setup for ongoing surveillance */
  MONITORING_SETUP = 'MONITORING_SETUP',
}

/**
 * RAG document source types
 */
export enum DocumentSourceType {
  PDF = 'PDF',
  NEWS_ARTICLE = 'NEWS_ARTICLE',
  GOVERNMENT_DOCUMENT = 'GOVERNMENT_DOCUMENT',
  RESEARCH_PAPER = 'RESEARCH_PAPER',
  POLICY_DOCUMENT = 'POLICY_DOCUMENT',
  HISTORICAL_REPORT = 'HISTORICAL_REPORT',
}

/**
 * LLM provider types
 */
export enum LLMProvider {
  OPENAI = 'OPENAI',
  GEMINI = 'GEMINI',
  CLAUDE = 'CLAUDE',
  DEEPSEEK = 'DEEPSEEK',
  QWEN = 'QWEN',
}

/**
 * Circuit breaker states for LLM providers
 */
export enum CircuitState {
  /** Circuit is closed, requests flow normally */
  CLOSED = 'CLOSED',
  /** Circuit is open, requests are blocked */
  OPEN = 'OPEN',
  /** Circuit is half-open, testing if service is healthy */
  HALF_OPEN = 'HALF_OPEN',
}

/**
 * Verification status for agent outputs
 */
export enum VerificationStatus {
  /** Output has not been verified */
  UNVERIFIED = 'UNVERIFIED',
  /** Output has been partially verified */
  PARTIALLY_VERIFIED = 'PARTIALLY_VERIFIED',
  /** Output has passed all verification checks */
  VERIFIED = 'VERIFIED',
  /** Output has failed verification checks */
  FAILED_VERIFICATION = 'FAILED_VERIFICATION',
}

/**
 * Session types for agent executions
 */
export enum SessionType {
  /** Real-time query from user */
  REALTIME_QUERY = 'REALTIME_QUERY',
  /** Background monitoring session */
  BACKGROUND_MONITOR = 'BACKGROUND_MONITOR',
  /** Scheduled report generation */
  SCHEDULED_REPORT = 'SCHEDULED_REPORT',
}

/**
 * User activity event types for analytics
 */
export enum UserActivityEventType {
  PAGE_VIEW = 'PAGE_VIEW',
  QUERY_SUBMITTED = 'QUERY_SUBMITTED',
  ALERT_VIEWED = 'ALERT_VIEWED',
  DOCUMENT_OPENED = 'DOCUMENT_OPENED',
  MAP_INTERACTED = 'MAP_INTERACTED',
  RECOMMENDATION_CLICKED = 'RECOMMENDATION_CLICKED',
  EXPORT_GENERATED = 'EXPORT_GENERATED',
}

/**
 * Infrastructure asset types
 */
export enum InfrastructureAssetType {
  HOSPITAL = 'HOSPITAL',
  POWER_PLANT = 'POWER_PLANT',
  PORT = 'PORT',
  AIRPORT = 'AIRPORT',
  RAILWAY = 'RAILWAY',
  SEMICONDUCTOR_FAB = 'SEMICONDUCTOR_FAB',
  OIL_REFINERY = 'OIL_REFINERY',
  WATER_TREATMENT = 'WATER_TREATMENT',
  DATA_CENTER = 'DATA_CENTER',
  TELECOMMUNICATIONS_TOWER = 'TELECOMMUNICATIONS_TOWER',
  BRIDGE = 'BRIDGE',
  HIGHWAY = 'HIGHWAY',
}

/**
 * Supply chain commodity types
 */
export enum SupplyChainCommodity {
  SEMICONDUCTORS = 'SEMICONDUCTORS',
  CRUDE_OIL = 'CRUDE_OIL',
  NATURAL_GAS = 'NATURAL_GAS',
  WHEAT = 'WHEAT',
  RARE_EARTH_METALS = 'RARE_EARTH_METALS',
  PHARMACEUTICALS = 'PHARMACEUTICALS',
  AUTOMOTIVE_PARTS = 'AUTOMOTIVE_PARTS',
}

/**
 * Data ingestion source types
 */
export enum DataSource {
  REUTERS = 'REUTERS',
  AP = 'AP',
  BBC = 'BBC',
  CNN = 'CNN',
  AL_JAZEERA = 'AL_JAZEERA',
  X_TWITTER = 'X_TWITTER',
  REDDIT = 'REDDIT',
  TELEGRAM = 'TELEGRAM',
  NOAA = 'NOAA',
  IMD = 'IMD',
  OPENWEATHER = 'OPENWEATHER',
  WHO = 'WHO',
  CDC = 'CDC',
  IMF = 'IMF',
  CVE_NVD = 'CVE_NVD',
}
