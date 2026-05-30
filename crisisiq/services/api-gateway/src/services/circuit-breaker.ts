/**
 * Circuit Breaker Service
 * 
 * Manages circuit breakers for downstream services.
 * Tracks failure counts and opens circuits when services are unhealthy.
 */

import { CircuitState } from '@crisisiq/shared-utils';

interface CircuitBreakerStats {
  state: string;
  failureCount: number;
  lastFailureTime: number;
}

interface CircuitBreakerConfig {
  failureThreshold: number;
  resetTimeoutMs: number;
}

export class CircuitBreakerService {
  private circuits: Map<string, {
    state: CircuitState;
    failureCount: number;
    lastFailureTime: number;
    config: CircuitBreakerConfig;
  }>;

  constructor() {
    this.circuits = new Map();
  }

  /**
   * Get or create a circuit breaker for a service
   */
  private getOrCreate(serviceName: string): {
    state: CircuitState;
    failureCount: number;
    lastFailureTime: number;
    config: CircuitBreakerConfig;
  } {
    let circuit = this.circuits.get(serviceName);
    if (!circuit) {
      circuit = {
        state: CircuitState.CLOSED,
        failureCount: 0,
        lastFailureTime: 0,
        config: {
          failureThreshold: 5,
          resetTimeoutMs: 60000,
        },
      };
      this.circuits.set(serviceName, circuit);
    }
    return circuit;
  }

  /**
   * Record a successful call
   */
  recordSuccess(serviceName: string): void {
    const circuit = this.getOrCreate(serviceName);
    if (circuit.state === CircuitState.HALF_OPEN) {
      circuit.state = CircuitState.CLOSED;
      circuit.failureCount = 0;
    }
  }

  /**
   * Record a failed call
   */
  recordFailure(serviceName: string): void {
    const circuit = this.getOrCreate(serviceName);
    circuit.failureCount++;
    circuit.lastFailureTime = Date.now();

    if (circuit.state === CircuitState.HALF_OPEN) {
      circuit.state = CircuitState.OPEN;
    } else if (circuit.failureCount >= circuit.config.failureThreshold) {
      circuit.state = CircuitState.OPEN;
    }
  }

  /**
   * Check if service is available
   */
  isAvailable(serviceName: string): boolean {
    const circuit = this.getOrCreate(serviceName);
    
    if (circuit.state === CircuitState.OPEN) {
      const elapsed = Date.now() - circuit.lastFailureTime;
      // Transition to half-open after reset timeout
      if (elapsed >= circuit.config.resetTimeoutMs) {
        circuit.state = CircuitState.HALF_OPEN;
        return true;
      }
      return false;
    }
    
    return true;
  }

  /**
   * Get stats for all circuits
   */
  getAllStats(): Record<string, CircuitBreakerStats> {
    const stats: Record<string, CircuitBreakerStats> = {};
    
    for (const [name, circuit] of this.circuits.entries()) {
      // Check if OPEN circuit should transition
      if (circuit.state === CircuitState.OPEN) {
        const elapsed = Date.now() - circuit.lastFailureTime;
        if (elapsed >= circuit.config.resetTimeoutMs) {
          circuit.state = CircuitState.HALF_OPEN;
        }
      }
      
      stats[name] = {
        state: circuit.state,
        failureCount: circuit.failureCount,
        lastFailureTime: circuit.lastFailureTime,
      };
    }
    
    return stats;
  }

  /**
   * Reset a specific circuit
   */
  reset(serviceName: string): void {
    const circuit = this.circuits.get(serviceName);
    if (circuit) {
      circuit.state = CircuitState.CLOSED;
      circuit.failureCount = 0;
      circuit.lastFailureTime = 0;
    }
  }

  /**
   * Reset all circuits
   */
  resetAll(): void {
    for (const circuit of this.circuits.values()) {
      circuit.state = CircuitState.CLOSED;
      circuit.failureCount = 0;
      circuit.lastFailureTime = 0;
    }
  }
}
