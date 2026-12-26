/**
 * Agent Provider Registry & Factory.
 */

import type { AgentProvider } from '../contracts/agent-provider.ts';
import { DomainError } from '../domain/task.ts';

export class AgentProviderRegistry {
  private readonly providers = new Map<string, AgentProvider>();
  private defaultProviderId: string | null = null;

  register(provider: AgentProvider, isDefault = false): void {
    this.providers.set(provider.providerId, provider);
    if (isDefault || !this.defaultProviderId) {
      this.defaultProviderId = provider.providerId;
    }
  }

  get(providerId?: string): AgentProvider {
    const targetId = providerId ?? this.defaultProviderId;
    if (!targetId) {
      throw new DomainError('AGENT_PROVIDER_MISSING', 'No AgentProvider registered', 500);
    }
    const provider = this.providers.get(targetId);
    if (!provider) {
      throw new DomainError('AGENT_PROVIDER_NOT_FOUND', `AgentProvider "${targetId}" is not registered`, 404);
    }
    return provider;
  }

  list(): Array<{
    providerId: string;
    displayName: string;
    capabilities: AgentProvider['capabilities'];
    isDefault: boolean;
  }> {
    return Array.from(this.providers.values()).map((p) => ({
      providerId: p.providerId,
      displayName: p.displayName,
      capabilities: p.capabilities,
      isDefault: p.providerId === this.defaultProviderId,
    }));
  }
}
