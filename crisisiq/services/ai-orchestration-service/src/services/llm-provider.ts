/**
 * LLM Provider Service
 * 
 * Handles communication with multiple LLM providers (OpenAI, Claude, Gemini, etc.)
 * with retry logic, circuit breaking, and cost tracking.
 * 
 * @module services/llm-provider
 */

import { CircuitBreaker, CircuitState } from '@crisisiq/shared-utils';

interface LLMConfig {
  provider: string;
  model: string;
  apiKey: string;
  baseUrl?: string;
}

interface CompletionRequest {
  provider: string;
  model: string;
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  tools?: any[];
  stream?: boolean;
}

interface CompletionResponse {
  content: string;
  model: string;
  provider: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  latency_ms: number;
  finish_reason: string;
  tool_calls?: any[];
}

interface ProviderHealth {
  provider: string;
  status: 'healthy' | 'degraded' | 'unavailable';
  latency_p50_ms: number;
  error_rate: number;
}

/**
 * Cost per 1M tokens for each provider/model
 */
const LLM_COSTS: Record<string, Record<string, { input: number; output: number }>> = {
  openai: {
    'gpt-4o': { input: 5.0, output: 15.0 },
    'gpt-4o-mini': { input: 0.15, output: 0.60 },
    'gpt-4-turbo': { input: 10.0, output: 30.0 },
    'gpt-3.5-turbo': { input: 0.5, output: 1.5 },
  },
  anthropic: {
    'claude-3-5-sonnet-20241022': { input: 3.0, output: 15.0 },
    'claude-3-opus-20240229': { input: 15.0, output: 75.0 },
    'claude-3-sonnet-20240229': { input: 3.0, output: 15.0 },
    'claude-3-haiku-20240307': { input: 0.25, output: 1.25 },
  },
  google: {
    'gemini-1.5-pro': { input: 1.25, output: 5.0 },
    'gemini-1.5-flash': { input: 0.075, output: 0.30 },
    'gemini-1.0-pro': { input: 0.5, output: 1.5 },
  },
  deepseek: {
    'deepseek-chat': { input: 0.14, output: 0.28 },
    'deepseek-coder': { input: 0.14, output: 0.28 },
  },
  qwen: {
    'qwen-2.5-72b-instruct': { input: 0.9, output: 0.9 },
    'qwen-2.5-7b-instruct': { input: 0.07, output: 0.07 },
  },
};

/**
 * LLM Provider Service
 * Routes requests to appropriate LLM providers with failover
 */
export class LLMProvider {
  private circuits: Map<string, CircuitBreaker>;
  private latencyTracker: Map<string, number[]>;
  private errorTracker: Map<string, { errors: number; total: number }>;

  constructor() {
    this.circuits = new Map();
    this.latencyTracker = new Map();
    this.errorTracker = new Map();

    // Initialize circuit breakers for each provider
    ['openai', 'anthropic', 'google', 'deepseek', 'qwen'].forEach((provider) => {
      this.circuits.set(provider, new CircuitBreaker({
        failureThreshold: 5,
        resetTimeoutMs: 60000,
        halfOpenSuccessThreshold: 3,
      }));

      this.latencyTracker.set(provider, []);
      this.errorTracker.set(provider, { errors: 0, total: 0 });
    });
  }

  /**
   * Complete a prompt using the specified provider
   */
  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const startTime = Date.now();
    const provider = request.provider.toLowerCase();

    // Check circuit breaker
    const circuit = this.circuits.get(provider);
    if (circuit && !circuit.isAvailable()) {
      // Fall back to alternative provider
      const fallback = this.getFallbackProvider(provider);
      if (fallback) {
        request.provider = fallback;
        return this.complete(request);
      }
      throw new Error(`Provider ${provider} is unavailable`);
    }

    try {
      let response: CompletionResponse;

      switch (provider) {
        case 'openai':
          response = await this.callOpenAI(request);
          break;
        case 'claude':
        case 'anthropic':
          response = await this.callAnthropic(request);
          break;
        case 'gemini':
        case 'google':
          response = await this.callGemini(request);
          break;
        default:
          response = await this.callOpenAI(request);
      }

      // Record success
      this.recordSuccess(provider, Date.now() - startTime);
      circuit?.recordSuccess();

      return response;
    } catch (error) {
      // Record failure
      this.recordFailure(provider);
      circuit?.recordFailure();
      throw error;
    }
  }

  /**
   * Call OpenAI API
   */
  private async callOpenAI(request: CompletionRequest): Promise<CompletionResponse> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OpenAI API key not configured');

    const startTime = Date.now();

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.max_tokens ?? 4000,
        top_p: request.top_p,
        tools: request.tools,
        stream: request.stream ?? false,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${error}`);
    }

    const data = await response.json() as any;
    const latency = Date.now() - startTime;

    return this.formatOpenAIResponse(data, latency);
  }

  /**
   * Call Anthropic API
   */
  private async callAnthropic(request: CompletionRequest): Promise<CompletionResponse> {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error('Anthropic API key not configured');

    const startTime = Date.now();

    // Convert messages format for Anthropic
    const systemMessage = request.messages.find(m => m.role === 'system');
    const userMessages = request.messages.filter(m => m.role !== 'system');

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: request.model,
        system: systemMessage?.content,
        messages: userMessages.map(m => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: m.content,
        })),
        temperature: request.temperature ?? 0.7,
        max_tokens: request.max_tokens ?? 4096,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Anthropic API error: ${response.status} - ${error}`);
    }

    const data = await response.json() as any;
    const latency = Date.now() - startTime;

    return {
      content: data.content[0]?.text || '',
      model: request.model,
      provider: 'anthropic',
      prompt_tokens: data.usage?.input_tokens || 0,
      completion_tokens: data.usage?.output_tokens || 0,
      total_tokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      cost_usd: this.calculateCost('anthropic', request.model, data.usage?.input_tokens || 0, data.usage?.output_tokens || 0),
      latency_ms: latency,
      finish_reason: data.stop_reason || 'end_turn',
    };
  }

  /**
   * Call Google Gemini API
   */
  private async callGemini(request: CompletionRequest): Promise<CompletionResponse> {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) throw new Error('Google API key not configured');

    const startTime = Date.now();

    // Convert messages format for Gemini
    const contents = request.messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${request.model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: request.temperature ?? 0.7,
            maxOutputTokens: request.max_tokens ?? 4096,
          },
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${error}`);
    }

    const data = await response.json() as any;
    const latency = Date.now() - startTime;

    return {
      content: data.candidates?.[0]?.content?.parts?.[0]?.text || '',
      model: request.model,
      provider: 'google',
      prompt_tokens: 0, // Gemini doesn't return token counts in same way
      completion_tokens: 0,
      total_tokens: 0,
      cost_usd: 0,
      latency_ms: latency,
      finish_reason: data.candidates?.[0]?.finishReason || 'STOP',
    };
  }

  /**
   * Format OpenAI response to standard format
   */
  private formatOpenAIResponse(data: any, latency: number): CompletionResponse {
    const usage = data.usage || {};

    return {
      content: data.choices?.[0]?.message?.content || '',
      model: data.model,
      provider: 'openai',
      prompt_tokens: usage.prompt_tokens || 0,
      completion_tokens: usage.completion_tokens || 0,
      total_tokens: usage.total_tokens || 0,
      cost_usd: this.calculateCost(
        'openai',
        data.model,
        usage.prompt_tokens || 0,
        usage.completion_tokens || 0
      ),
      latency_ms: latency,
      finish_reason: data.choices?.[0]?.finish_reason || 'stop',
      tool_calls: data.choices?.[0]?.message?.tool_calls,
    };
  }

  /**
   * Calculate cost for a request
   */
  private calculateCost(
    provider: string,
    model: string,
    promptTokens: number,
    completionTokens: number
  ): number {
    const costs = LLM_COSTS[provider]?.[model];
    if (!costs) return 0;

    const promptCost = (promptTokens / 1_000_000) * costs.input;
    const completionCost = (completionTokens / 1_000_000) * costs.output;

    return promptCost + completionCost;
  }

  /**
   * Get fallback provider when primary is unavailable
   */
  private getFallbackProvider(primary: string): string | null {
    const fallbacks: Record<string, string[]> = {
      openai: ['anthropic', 'google'],
      anthropic: ['openai', 'google'],
      google: ['openai', 'anthropic'],
      deepseek: ['openai', 'anthropic'],
      qwen: ['openai', 'anthropic'],
    };

    const options = fallbacks[primary] || [];
    for (const provider of options) {
      const circuit = this.circuits.get(provider);
      if (circuit?.isAvailable()) {
        return provider;
      }
    }

    return null;
  }

  /**
   * Record successful request
   */
  private recordSuccess(provider: string, latency: number): void {
    const latencies = this.latencyTracker.get(provider) || [];
    latencies.push(latency);
    if (latencies.length > 100) latencies.shift();
    this.latencyTracker.set(provider, latencies);

    const errors = this.errorTracker.get(provider);
    if (errors) {
      errors.total++;
    }
  }

  /**
   * Record failed request
   */
  private recordFailure(provider: string): void {
    const errors = this.errorTracker.get(provider) || { errors: 0, total: 0 };
    errors.errors++;
    errors.total++;
    this.errorTracker.set(provider, errors);
  }

  /**
   * Get health status for all providers
   */
  getHealth(): ProviderHealth[] {
    const results: ProviderHealth[] = [];

    for (const [provider, latencies] of this.latencyTracker.entries()) {
      const errors = this.errorTracker.get(provider) || { errors: 0, total: 0 };
      const circuit = this.circuits.get(provider);
      const state = circuit?.getState() || CircuitState.CLOSED;

      const avgLatency = latencies.length > 0
        ? latencies.reduce((a, b) => a + b, 0) / latencies.length
        : 0;

      const errorRate = errors.total > 0 ? errors.errors / errors.total : 0;

      let status: ProviderHealth['status'] = 'healthy';
      if (state === CircuitState.OPEN) status = 'unavailable';
      else if (errorRate > 0.1 || avgLatency > 5000) status = 'degraded';

      results.push({
        provider,
        status,
        latency_p50_ms: avgLatency,
        error_rate: errorRate,
      });
    }

    return results;
  }
}
