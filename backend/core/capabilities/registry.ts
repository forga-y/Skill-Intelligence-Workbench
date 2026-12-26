/**
 * Capability Registry & Policy-Based Resolver (Registry + Strategy Pattern).
 */

import type {
  CapabilityDefinition,
  CapabilityExecutor,
  CapabilityRegistry,
  CapabilityResolver,
} from '../contracts/capability.ts';
import { DomainError } from '../domain/task.ts';

export class DefaultCapabilityRegistry implements CapabilityRegistry {
  private readonly definitions = new Map<string, CapabilityDefinition>();
  private readonly executors = new Map<string, CapabilityExecutor>();

  registerDefinition(definition: CapabilityDefinition): void {
    this.definitions.set(definition.capabilityId, definition);
  }

  registerExecutor(executor: CapabilityExecutor): void {
    this.executors.set(executor.executorId, executor);
  }

  getDefinition(capabilityId: string): CapabilityDefinition | null {
    return this.definitions.get(capabilityId) ?? null;
  }

  listDefinitions(): CapabilityDefinition[] {
    return Array.from(this.definitions.values());
  }

  getExecutor(executorId: string): CapabilityExecutor | null {
    return this.executors.get(executorId) ?? null;
  }

  listExecutorsForCapability(capabilityId: string): CapabilityExecutor[] {
    return Array.from(this.executors.values()).filter((e) => e.capabilityId === capabilityId);
  }
}

export class PolicyCapabilityResolver implements CapabilityResolver {
  constructor(private readonly registry: CapabilityRegistry) {}

  resolve(capabilityId: string, preferredExecutorId?: string): CapabilityExecutor {
    const def = this.registry.getDefinition(capabilityId);
    if (!def) {
      throw new DomainError('CAPABILITY_NOT_FOUND', `Capability "${capabilityId}" is not registered`, 404);
    }

    if (preferredExecutorId) {
      const preferred = this.registry.getExecutor(preferredExecutorId);
      if (preferred && preferred.capabilityId === capabilityId) {
        return preferred;
      }
    }

    const defaultExec = this.registry.getExecutor(def.defaultExecutorId);
    if (defaultExec) {
      return defaultExec;
    }

    const available = this.registry.listExecutorsForCapability(capabilityId);
    if (available.length === 0) {
      throw new DomainError(
        'EXECUTOR_NOT_FOUND',
        `No executor registered for capability "${capabilityId}"`,
        500,
      );
    }
    return available[0];
  }
}
