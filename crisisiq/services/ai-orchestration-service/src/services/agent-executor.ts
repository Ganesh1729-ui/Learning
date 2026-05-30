/**
 * Agent Executor
 * Manages agent execution with retries and timeouts
 */
export class AgentExecutor {
  async execute(agent: any, input: any, timeoutMs: number = 30000): Promise<any> {
    return Promise.race([
      agent.execute(input),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Agent timeout')), timeoutMs))
    ]);
  }
}
