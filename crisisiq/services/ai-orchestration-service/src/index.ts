/**
 * CrisisIQ AI Orchestration Service
 * 
 * This service orchestrates multi-agent AI analysis for crisis intelligence.
 * It receives user queries, plans agent execution, runs specialized agents,
 * and synthesizes results into coherent intelligence reports.
 * 
 * Architecture:
 * - Planner Agent: Decomposes queries into agent tasks
 * - Specialized Agents: News, Weather, Social, Health, etc.
 * - Critic Agent: Verifies and cross-checks outputs
 * - Synthesis: Combines outputs into final response
 * 
 * @module ai-orchestration-service
 */

import Fastify from 'fastify';
import { v4 as uuidv4 } from 'uuid';
import { createWinstonLogger } from '@crisisiq/shared-observability';
import { PlannerAgent } from './agents/planner';
import { NewsIntelligenceAgent } from './agents/news-intelligence';
import { WeatherAgent } from './agents/weather';
import { SocialMediaAgent } from './agents/social-media';
import { HealthAgent } from './agents/health';
import { KnowledgeGraphAgent } from './agents/knowledge-graph';
import { RAGAgent } from './agents/rag';
import { PredictionAgent } from './agents/prediction';
import { CriticAgent } from './agents/critic';
import { LLMProvider } from './services/llm-provider';
import { AgentExecutor } from './services/agent-executor';

const logger = createWinstonLogger({
  service: 'ai-orchestration-service',
  level: process.env.LOG_LEVEL || 'info',
});

interface AnalysisRequest {
  analysis_id: string;
  trace_id: string;
  user_id: string;
  query_text: string;
  user_context: {
    user_type: string;
    tier: string;
    location?: { latitude: number; longitude: number };
  };
  context?: {
    crisis_event_id?: string;
    session_id?: string;
  };
}

interface AgentResult {
  agent_name: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  output?: unknown;
  error?: string;
  duration_ms?: number;
}

/**
 * AI Orchestration Service
 * Main orchestration engine that coordinates multi-agent analysis
 */
class AIOrchestrationService {
  private llmProvider: LLMProvider;
  private agentExecutor: AgentExecutor;
  private planner: PlannerAgent;
  private agents: Map<string, any>;
  private critic: CriticAgent;

  constructor() {
    this.llmProvider = new LLMProvider();
    this.agentExecutor = new AgentExecutor();
    this.planner = new PlannerAgent(this.llmProvider);
    this.critic = new CriticAgent(this.llmProvider);
    this.agents = new Map();

    // Initialize specialized agents
    this.initializeAgents();
  }

  /**
   * Initialize all specialized agents
   */
  private initializeAgents(): void {
    // News Intelligence Agent - Gathers news from various sources
    this.agents.set('news-intelligence', new NewsIntelligenceAgent(this.llmProvider));

    // Weather/Meteorological Agent
    this.agents.set('weather', new WeatherAgent(this.llmProvider));

    // Social Media Signals Agent
    this.agents.set('social-media', new SocialMediaAgent(this.llmProvider));

    // Health/Epidemiology Agent
    this.agents.set('health', new HealthAgent(this.llmProvider));

    // Knowledge Graph Agent
    this.agents.set('knowledge-graph', new KnowledgeGraphAgent(this.llmProvider));

    // RAG Retrieval Agent
    this.agents.set('rag', new RAGAgent(this.llmProvider));

    // Prediction Agent
    this.agents.set('prediction', new PredictionAgent(this.llmProvider));

    logger.info('All specialized agents initialized', {
      agent_count: this.agents.size,
    });
  }

  /**
   * Process an analysis request
   * Main entry point for processing user queries
   */
  async processAnalysis(request: AnalysisRequest): Promise<{
    analysis_id: string;
    status: 'completed' | 'failed' | 'partial';
    result?: AnalysisResult;
    agent_results: AgentResult[];
    error?: string;
  }> {
    const startTime = Date.now();
    const agentResults: AgentResult[] = [];

    try {
      logger.info('Starting analysis', {
        analysis_id: request.analysis_id,
        trace_id: request.trace_id,
        query: request.query_text.substring(0, 100),
      });

      // Step 1: Planning - Decompose query into agent tasks
      const plan = await this.planner.createPlan(request);

      logger.info('Plan created', {
        analysis_id: request.analysis_id,
        agent_count: plan.agent_assignments.length,
      });

      // Step 2: Execute agents in parallel groups
      for (const group of this.getParallelGroups(plan)) {
        const groupResults = await Promise.allSettled(
          group.map((assignment) => this.executeAgent(assignment, request, plan))
        );

        // Record results
        groupResults.forEach((result, index) => {
          const assignment = group[index];
          if (result.status === 'fulfilled') {
            agentResults.push(result.value);
          } else {
            agentResults.push({
              agent_name: assignment.agent_name,
              status: 'failed',
              error: result.reason?.message || 'Unknown error',
            });
          }
        });
      }

      // Step 3: Critic verification
      const verificationResult = await this.critic.verify(agentResults, plan);

      if (!verificationResult.passed && verificationResult.retry_agents.length > 0) {
        logger.info('Critic found issues, retrying agents', {
          analysis_id: request.analysis_id,
          retry_agents: verificationResult.retry_agents,
        });

        // Retry failed agents
        for (const agentName of verificationResult.retry_agents) {
          const assignment = plan.agent_assignments.find(a => a.agent_name === agentName);
          if (assignment) {
            const result = await this.executeAgent(assignment, request, plan);
            agentResults.push(result);
          }
        }
      }

      // Step 4: Synthesize final result
      const result = await this.synthesizeResults(agentResults, request, plan);

      const duration = Date.now() - startTime;

      logger.info('Analysis completed', {
        analysis_id: request.analysis_id,
        duration_ms: duration,
        agents_completed: agentResults.filter(r => r.status === 'completed').length,
      });

      return {
        analysis_id: request.analysis_id,
        status: 'completed',
        result: {
          ...result,
          metadata: {
            trace_id: request.trace_id,
            duration_ms: duration,
            agents_used: agentResults.filter(r => r.status === 'completed').map(r => r.agent_name),
            verification_score: verificationResult.score,
          },
        },
        agent_results: agentResults,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error('Analysis failed', {
        analysis_id: request.analysis_id,
        error: errorMessage,
        trace: error instanceof Error ? error.stack : undefined,
      });

      return {
        analysis_id: request.analysis_id,
        status: 'failed',
        error: errorMessage,
        agent_results: agentResults,
      };
    }
  }

  /**
   * Execute a single agent
   */
  private async executeAgent(
    assignment: { agent_name: string; agent_type: string },
    request: AnalysisRequest,
    plan: any
  ): Promise<AgentResult> {
    const startTime = Date.now();

    try {
      const agent = this.agents.get(assignment.agent_type);

      if (!agent) {
        throw new Error(`Unknown agent type: ${assignment.agent_type}`);
      }

      logger.debug('Executing agent', {
        analysis_id: request.analysis_id,
        agent_name: assignment.agent_name,
        agent_type: assignment.agent_type,
      });

      const output = await agent.execute({
        query: request.query_text,
        userContext: request.user_context,
        context: request.context,
        previousOutputs: [], // TODO: Add previous agent outputs
        knowledgeGraphContext: null, // TODO: Fetch from KG
        ragContext: null, // TODO: Fetch from RAG
      });

      return {
        agent_name: assignment.agent_name,
        status: 'completed',
        output,
        duration_ms: Date.now() - startTime,
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';

      logger.error('Agent execution failed', {
        analysis_id: request.analysis_id,
        agent_name: assignment.agent_name,
        error: errorMessage,
      });

      return {
        agent_name: assignment.agent_name,
        status: 'failed',
        error: errorMessage,
        duration_ms: Date.now() - startTime,
      };
    }
  }

  /**
   * Group agent assignments by parallel execution level
   */
  private getParallelGroups(plan: any): any[][] {
    const groups: any[][] = [];
    const maxParallel = Math.max(...plan.agent_assignments.map((a: any) => a.parallel_group || 0));

    for (let i = 0; i <= maxParallel; i++) {
      const group = plan.agent_assignments.filter((a: any) => (a.parallel_group || 0) === i);
      if (group.length > 0) {
        groups.push(group);
      }
    }

    return groups;
  }

  /**
   * Synthesize agent outputs into final result
   */
  private async synthesizeResults(
    agentResults: AgentResult[],
    request: AnalysisRequest,
    plan: any
  ): Promise<AnalysisResult> {
    // Collect all agent outputs
    const outputs = agentResults
      .filter(r => r.status === 'completed' && r.output)
      .map(r => r.output);

    // Build synthesis prompt
    const synthesisPrompt = this.buildSynthesisPrompt(request, outputs, plan);

    // Call LLM for synthesis
    const response = await this.llmProvider.complete({
      provider: 'claude',
      model: 'claude-3-5-sonnet-20241022',
      messages: [
        {
          role: 'system',
          content: `You are a crisis intelligence synthesizer. Based on the outputs from multiple specialized agents, synthesize a comprehensive intelligence report. Format the output as JSON with the following structure: { "summary": "...", "risk_assessment": { "economic": 0-1, "humanitarian": 0-1, ... }, "impact_estimations": { ... }, "recommended_actions": { "government": [...], "hospital": [...], ... }, "confidence_score": 0-1, "evidence_sources": [...] }`,
        },
        {
          role: 'user',
          content: synthesisPrompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 4000,
    });

    // Parse response
    try {
      return JSON.parse(response.content);
    } catch {
      return {
        summary: response.content.substring(0, 500),
        risk_assessment: {},
        impact_estimations: {},
        recommended_actions: {},
        confidence_score: 0.5,
        evidence_sources: [],
      };
    }
  }

  /**
   * Build prompt for synthesis
   */
  private buildSynthesisPrompt(request: AnalysisRequest, outputs: unknown[], plan: any): string {
    return `User Query: ${request.query_text}

User Type: ${request.user_context.user_type}
Subscription Tier: ${request.user_context.tier}

Agent Outputs:
${outputs.map((o, i) => `Agent ${i + 1}: ${JSON.stringify(o, null, 2)}`).join('\n\n')}

Please synthesize these outputs into a coherent intelligence report.`;
  }
}

/**
 * Analysis result structure
 */
interface AnalysisResult {
  summary: string;
  risk_assessment: Record<string, number>;
  impact_estimations: Record<string, unknown>;
  recommended_actions: Record<string, unknown[]>;
  confidence_score: number;
  evidence_sources: unknown[];
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Fastify Server
// ============================================================================

const app = Fastify({
  logger: logger as unknown as typeof app.log,
});

/**
 * POST /api/v1/analysis/query
 * Submit a new analysis query
 */
app.post('/api/v1/analysis/query', async (request, reply) => {
  const body = request.body as AnalysisRequest;

  if (!body.query_text) {
    return reply.status(400).send({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'query_text is required' },
    });
  }

  const analysisId = uuidv4();
  const traceId = uuidv4();

  const orchestrator = new AIOrchestrationService();

  // Process in background
  const result = await orchestrator.processAnalysis({
    ...body,
    analysis_id: analysisId,
    trace_id: traceId,
  });

  return reply.status(200).send({
    success: true,
    data: {
      analysis_id: analysisId,
      trace_id: traceId,
      status: result.status,
      result: result.result,
    },
  });
});

/**
 * GET /api/v1/analysis/:id
 * Get analysis result by ID
 */
app.get('/api/v1/analysis/:id', async (request, reply) => {
  const { id } = request.params as { id: string };

  // TODO: Fetch from database
  return reply.status(200).send({
    success: true,
    data: {
      id,
      status: 'completed',
    },
  });
});

/**
 * Health check
 */
app.get('/health', async (_request, reply) => {
  return reply.status(200).send({
    status: 'healthy',
    service: 'ai-orchestration-service',
    timestamp: new Date().toISOString(),
  });
});

// Start server
const PORT = parseInt(process.env.PORT || '8083', 10);

app.listen({ port: PORT, host: '0.0.0.0' }).then(() => {
  logger.info(`AI Orchestration Service started on port ${PORT}`);
});

export { AIOrchestrationService };
