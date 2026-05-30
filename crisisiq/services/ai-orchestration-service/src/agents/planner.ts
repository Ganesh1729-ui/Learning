/**
 * Planner Agent
 * 
 * The Planner Agent is the entry point for every user query. It receives the raw
 * user query, analyzes it, and produces a structured task plan that specifies
 * which specialized agents to invoke and in what order.
 * 
 * The planner performs the following steps:
 * 1. Classify the query intent
 * 2. Extract key entities from the query
 * 3. Determine which specialized agents are required
 * 4. Design a DAG of agent tasks
 * 5. Estimate execution budget
 * 6. Output structured plan
 * 
 * @module agents/planner
 */

import { LLMProvider } from '../services/llm-provider';

interface QueryIntent {
  type: string;
  confidence: number;
}

interface ExtractedEntities {
  event_types: string[];
  geographies: string[];
  sectors: string[];
  time_horizon?: number;
  urgency_level: 'low' | 'medium' | 'high' | 'critical';
}

interface AgentAssignment {
  agent_name: string;
  agent_type: string;
  priority: number;
  parallel_group: number;
  dependencies: string[];
  expected_output: string;
  input_requirements: string[];
}

interface ExecutionBudget {
  max_tokens: number;
  max_cost_usd: number;
  max_duration_ms: number;
}

interface Plan {
  query_intent: QueryIntent;
  extracted_entities: ExtractedEntities;
  agent_assignments: AgentAssignment[];
  execution_dag: DAGNode[];
  total_budget: ExecutionBudget;
  confidence_threshold: number;
  fallback_strategy: string;
  estimated_duration_ms: number;
}

interface DAGNode {
  id: string;
  agent_name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  dependencies: string[];
}

/**
 * Available agent types and their capabilities
 */
const AGENT_REGISTRY = {
  'news-intelligence': {
    description: 'Gathers and synthesizes news from Reuters, AP, BBC, CNN, Al Jazeera, and regional sources',
    capabilities: ['news_gathering', 'claim_extraction', 'sentiment_analysis', 'source_verification'],
    input_types: ['query', 'time_range', 'geography'],
    output_type: 'news_report',
  },
  'weather': {
    description: 'Analyzes weather and climate data from NOAA, IMD, and OpenWeather',
    capabilities: ['weather_forecasting', 'cyclone_tracking', 'flood_risk_assessment', 'satellite_imagery'],
    input_types: ['location', 'forecast_horizon'],
    output_type: 'weather_report',
  },
  'social-media': {
    description: 'Monitors X/Twitter, Reddit, and Telegram for ground-level signals',
    capabilities: ['social_monitoring', 'sentiment_tracking', 'viral_detection', 'disinformation_detection'],
    input_types: ['keywords', 'geography', 'platforms'],
    output_type: 'social_signals_report',
  },
  'health': {
    description: 'Analyzes health and epidemiology data from WHO, CDC, and hospital systems',
    capabilities: ['disease_surveillance', 'seir_modeling', 'hospital_capacity', 'ppe_stockpile'],
    input_types: ['disease', 'location', 'population'],
    output_type: 'health_report',
  },
  'economic': {
    description: 'Analyzes economic indicators from IMF, World Bank, and market data',
    capabilities: ['gdp_impact', 'commodity_prices', 'forex_analysis', 'supply_chain'],
    input_types: ['country', 'shock_type', 'magnitude'],
    output_type: 'economic_report',
  },
  'cybersecurity': {
    description: 'Monitors cyber threats from NVD, threat intelligence feeds',
    capabilities: ['cve_analysis', 'threat_intelligence', 'infrastructure_vulnerability'],
    input_types: ['organization', 'sector', 'attack_type'],
    output_type: 'cybersecurity_report',
  },
  'knowledge-graph': {
    description: 'Queries the Neo4j knowledge graph for relational context',
    capabilities: ['entity_resolution', 'relationship_finding', 'path_tracing', 'similarity_search'],
    input_types: ['entities', 'relationship_types', 'depth'],
    output_type: 'graph_context',
  },
  'rag': {
    description: 'Retrieves relevant documents from the RAG vector store',
    capabilities: ['semantic_search', 'document_retrieval', 'reranking'],
    input_types: ['query', 'filters', 'max_results'],
    output_type: 'retrieved_documents',
  },
  'prediction': {
    description: 'Runs ML models for flood, disease, supply chain, and economic predictions',
    capabilities: ['flood_prediction', 'disease_forecast', 'supply_chain_disruption', 'economic_loss'],
    input_types: ['model_type', 'features', 'horizon'],
    output_type: 'prediction_result',
  },
};

/**
 * Query intent classifiers
 */
const INTENT_PATTERNS = {
  IMMEDIATE_SITUATION_ANALYSIS: [
    'what is happening',
    'current situation',
    'latest update',
    'right now',
    'ongoing',
    'active',
  ],
  RISK_ASSESSMENT: [
    'risk assessment',
    'how risky',
    'threat level',
    'exposure',
    'vulnerability',
    'danger',
  ],
  IMPACT_ESTIMATION: [
    'impact on',
    'effect on',
    'how will',
    'consequences',
    'damage estimate',
    'economic loss',
  ],
  ACTION_RECOMMENDATION: [
    'what should',
    'recommend',
    'action plan',
    'response',
    'preparation',
    'steps to take',
  ],
  HISTORICAL_ANALYSIS: [
    'historical',
    'past events',
    'similar to',
    'previously',
    'compare to',
  ],
  PREDICTIVE_FORECAST: [
    'predict',
    'forecast',
    'will happen',
    'expect',
    'projected',
    'estimate future',
  ],
  MONITORING_SETUP: [
    'monitor',
    'track',
    'alert me',
    'watch',
    'subscribe',
    'notification',
  ],
};

/**
 * Planner Agent
 * Analyzes queries and creates execution plans for specialized agents
 */
export class PlannerAgent {
  private llmProvider: LLMProvider;
  private systemPrompt: string;

  constructor(llmProvider: LLMProvider) {
    this.llmProvider = llmProvider;
    this.systemPrompt = this.buildSystemPrompt();
  }

  /**
   * Build the system prompt for the planner
   */
  private buildSystemPrompt(): string {
    return `You are a crisis intelligence planner. Your job is to analyze user queries and create optimal execution plans for specialized agents.

## Your Task
Given a user query about a crisis or emergency situation, you must:
1. Classify the query intent
2. Extract key entities (event types, geographies, sectors)
3. Select the most appropriate specialized agents
4. Design an execution plan (DAG) showing dependencies
5. Estimate the execution budget

## Available Agents
${Object.entries(AGENT_REGISTRY)
  .map(([name, config]) => `- ${name}: ${config.description}`)
  .join('\n')}

## Intent Classification
Classify queries into one of:
- IMMEDIATE_SITUATION_ANALYSIS: Current or recent events
- RISK_ASSESSMENT: Threat and vulnerability analysis
- IMPACT_ESTIMATION: Effect and consequence analysis
- ACTION_RECOMMENDATION: Steps and recommendations
- HISTORICAL_ANALYSIS: Past event comparison
- PREDICTIVE_FORECAST: Future projection
- MONITORING_SETUP: Alert configuration

## Output Format
Respond with valid JSON in this format:
{
  "query_intent": { "type": "...", "confidence": 0.0-1.0 },
  "extracted_entities": {
    "event_types": ["CYCLONE", "FLOOD", ...],
    "geographies": ["IN", "US", ...],
    "sectors": ["healthcare", "logistics", ...],
    "urgency_level": "low|medium|high|critical"
  },
  "agent_assignments": [
    {
      "agent_name": "news_gatherer",
      "agent_type": "news-intelligence",
      "priority": 1-5,
      "parallel_group": 0-3,
      "dependencies": [],
      "expected_output": "...",
      "input_requirements": ["query", "time_range"]
    }
  ],
  "execution_budget": {
    "max_tokens": 10000,
    "max_cost_usd": 0.50,
    "max_duration_ms": 30000
  },
  "confidence_threshold": 0.7,
  "fallback_strategy": "If primary agents fail, fall back to single-agent general query"
}

## Rules
- Be conservative with agent selection (only include necessary agents)
- Set parallel_group based on dependencies (0 = first, 1 = depends on 0, etc.)
- Consider urgency level when setting priority
- Estimate budget based on query complexity
- Always include knowledge-graph agent for relational context
- Include rag agent for document retrieval when relevant

## Example
Query: "What's the current situation with Cyclone Fani in Odisha?"
Response: {
  "query_intent": { "type": "IMMEDIATE_SITUATION_ANALYSIS", "confidence": 0.95 },
  "extracted_entities": {
    "event_types": ["CYCLONE"],
    "geographies": ["IN"],
    "sectors": [],
    "urgency_level": "high"
  },
  "agent_assignments": [
    { "agent_name": "news_gatherer", "agent_type": "news-intelligence", ... },
    { "agent_name": "weather_analysis", "agent_type": "weather", ... },
    { "agent_name": "impact_analyst", "agent_type": "knowledge-graph", ... }
  ],
  ...
}`;
  }

  /**
   * Create an execution plan for a query
   */
  async createPlan(request: {
    query_text: string;
    user_context: { user_type: string; tier: string };
    context?: { crisis_event_id?: string };
  }): Promise<Plan> {
    try {
      // Use LLM to create the plan
      const response = await this.llmProvider.complete({
        provider: 'claude',
        model: 'claude-3-5-sonnet-20241022',
        messages: [
          { role: 'system', content: this.systemPrompt },
          {
            role: 'user',
            content: `Analyze this query and create an execution plan:\n\nQuery: ${request.query_text}\n\nUser Type: ${request.user_context.user_type}\nTier: ${request.user_context.tier}`,
          },
        ],
        temperature: 0.1,
        max_tokens: 2000,
      });

      // Parse the plan from the response
      const plan = this.parsePlanResponse(response.content, request);

      // Validate and enrich the plan
      return this.validateAndEnrichPlan(plan, request);
    } catch (error) {
      // Fallback to simple plan on error
      return this.createFallbackPlan(request);
    }
  }

  /**
   * Parse the LLM response into a plan object
   */
  private parsePlanResponse(content: string, request: any): Partial<Plan> {
    try {
      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch {
      // Fall through to fallback
    }

    return {};
  }

  /**
   * Validate and enrich the plan with defaults
   */
  private validateAndEnrichPlan(plan: Partial<Plan>, request: any): Plan {
    return {
      query_intent: plan.query_intent || {
        type: 'IMMEDIATE_SITUATION_ANALYSIS',
        confidence: 0.5,
      },
      extracted_entities: plan.extracted_entities || {
        event_types: [],
        geographies: [],
        sectors: [],
        urgency_level: 'medium',
      },
      agent_assignments: plan.agent_assignments || this.getDefaultAgents(request),
      execution_dag: (plan.agent_assignments || []).map((a, i) => ({
        id: `agent_${i}`,
        agent_name: a.agent_name,
        status: 'pending' as const,
        dependencies: a.dependencies || [],
      })),
      total_budget: plan.total_budget || {
        max_tokens: 10000,
        max_cost_usd: 0.5,
        max_duration_ms: 30000,
      },
      confidence_threshold: plan.confidence_threshold || 0.7,
      fallback_strategy: plan.fallback_strategy || 'Use single-agent general analysis',
      estimated_duration_ms: plan.total_budget?.max_duration_ms || 30000,
    };
  }

  /**
   * Get default agent assignments for simple queries
   */
  private getDefaultAgents(request: any): AgentAssignment[] {
    return [
      {
        agent_name: 'news_gatherer',
        agent_type: 'news-intelligence',
        priority: 1,
        parallel_group: 0,
        dependencies: [],
        expected_output: 'News summary with key facts',
        input_requirements: ['query', 'time_range'],
      },
      {
        agent_name: 'context_enricher',
        agent_type: 'knowledge-graph',
        priority: 1,
        parallel_group: 0,
        dependencies: [],
        expected_output: 'Related entities and relationships',
        input_requirements: ['query'],
      },
      {
        agent_name: 'synthesizer',
        agent_type: 'rag',
        priority: 2,
        parallel_group: 1,
        dependencies: ['news_gatherer', 'context_enricher'],
        expected_output: 'Retrieved relevant documents',
        input_requirements: ['query'],
      },
    ];
  }

  /**
   * Create a fallback plan for when LLM planning fails
   */
  private createFallbackPlan(request: any): Plan {
    return {
      query_intent: {
        type: 'IMMEDIATE_SITUATION_ANALYSIS',
        confidence: 0.3,
      },
      extracted_entities: {
        event_types: [],
        geographies: [],
        sectors: [],
        urgency_level: 'medium',
      },
      agent_assignments: [
        {
          agent_name: 'general_analyzer',
          agent_type: 'news-intelligence',
          priority: 1,
          parallel_group: 0,
          dependencies: [],
          expected_output: 'General analysis of the query',
          input_requirements: ['query'],
        },
      ],
      execution_dag: [
        {
          id: 'general_analyzer',
          agent_name: 'general_analyzer',
          status: 'pending',
          dependencies: [],
        },
      ],
      total_budget: {
        max_tokens: 5000,
        max_cost_usd: 0.25,
        max_duration_ms: 15000,
      },
      confidence_threshold: 0.5,
      fallback_strategy: 'Single-agent analysis with news intelligence',
      estimated_duration_ms: 15000,
    };
  }

  /**
   * Classify query intent using pattern matching
   */
  classifyIntent(query: string): { type: string; confidence: number } {
    const lowerQuery = query.toLowerCase();

    for (const [intent, patterns] of Object.entries(INTENT_PATTERNS)) {
      for (const pattern of patterns) {
        if (lowerQuery.includes(pattern)) {
          return { type: intent, confidence: 0.8 };
        }
      }
    }

    return { type: 'IMMEDIATE_SITUATION_ANALYSIS', confidence: 0.5 };
  }

  /**
   * Extract entities from query
   */
  extractEntities(query: string): ExtractedEntities {
    const entities: ExtractedEntities = {
      event_types: [],
      geographies: [],
      sectors: [],
      urgency_level: 'medium',
    };

    // Extract event types
    const eventTypePatterns: Record<string, string[]> = {
      CYCLONE: ['cyclone', 'hurricane', 'typhoon'],
      EARTHQUAKE: ['earthquake', 'tremor', 'seismic'],
      FLOOD: ['flood', 'flooding', 'inundation'],
      PANDEMIC: ['pandemic', 'epidemic', 'outbreak', 'disease'],
      WAR_CONFLICT: ['war', 'conflict', 'military', 'attack'],
      CYBER_ATTACK: ['cyber', 'hack', 'ransomware', 'breach'],
    };

    for (const [eventType, patterns] of Object.entries(eventTypePatterns)) {
      if (patterns.some(p => query.toLowerCase().includes(p))) {
        entities.event_types.push(eventType);
      }
    }

    // Extract geographies (country codes)
    const countryPatterns: Record<string, string> = {
      'IN': ['india', 'indian'],
      'US': ['united states', 'america', 'american', 'usa'],
      'UK': ['united kingdom', 'britain', 'british'],
      'CN': ['china', 'chinese'],
      'JP': ['japan', 'japanese'],
      'AU': ['australia', 'australian'],
      'BR': ['brazil', 'brazilian'],
      'RU': ['russia', 'russian'],
      'DE': ['germany', 'german'],
      'FR': ['france', 'french'],
    };

    for (const [code, patterns] of Object.entries(countryPatterns)) {
      if (patterns.some(p => query.toLowerCase().includes(p))) {
        entities.geographies.push(code);
      }
    }

    // Extract urgency indicators
    const urgencyPatterns = {
      critical: ['emergency', 'urgent', 'critical', 'disaster', 'crisis'],
      high: ['danger', 'severe', 'serious', 'warning'],
      low: ['minor', 'low', 'small'],
    };

    for (const [level, patterns] of Object.entries(urgencyPatterns)) {
      if (patterns.some(p => query.toLowerCase().includes(p))) {
        entities.urgency_level = level as ExtractedEntities['urgency_level'];
        break;
      }
    }

    // Extract sectors
    const sectorPatterns: Record<string, string[]> = {
      healthcare: ['hospital', 'health', 'medical', 'healthcare'],
      logistics: ['logistics', 'supply chain', 'shipping', 'transport'],
      energy: ['energy', 'oil', 'gas', 'power', 'electricity'],
      finance: ['bank', 'financial', 'economy', 'market'],
      agriculture: ['agriculture', 'farm', 'crop', 'food'],
    };

    for (const [sector, patterns] of Object.entries(sectorPatterns)) {
      if (patterns.some(p => query.toLowerCase().includes(p))) {
        entities.sectors.push(sector);
      }
    }

    return entities;
  }
}
