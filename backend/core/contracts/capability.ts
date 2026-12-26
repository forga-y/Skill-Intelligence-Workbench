/**
 * Core Capability & Executor Contracts (Strategy + Registry + Resolver Pattern).
 */

import type { AgentProvider } from './agent-provider.ts';
import type { LoadedSkillPackage } from '../skills/skill-registry.ts';

export type ExecutorType = 'function' | 'agent' | 'tool' | 'external' | 'subworkflow';

export interface CapabilityImplementationRef {
  executorId: string;
  executorType: ExecutorType;
  label: string;
  description: string;
}

export interface CapabilityDefinition {
  capabilityId: string;
  name: string;
  description: string;
  domain: string;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  implementations: CapabilityImplementationRef[];
  defaultExecutorId: string;
  qualityChecks: string[];
  tags: string[];
  status: 'ACTIVE' | 'DRAFT' | 'DEPRECATED';
}

export interface ToolUsageMetadata {
  inputSummary?: string;
  outputSummary?: string;
  durationMs?: number;
  status?: 'COMPLETED' | 'FAILED';
  agentExecutionId?: string;
}

export interface ExecutorContext {
  taskId: string;
  runId: string;
  stepRunId: string;
  provider?: AgentProvider;
  logProgress: (message: string, details?: Record<string, unknown>) => void;
  recordToolUsage: (toolId: string, metadata?: ToolUsageMetadata) => void;
  getSkill: (skillId: string) => LoadedSkillPackage | null;
  resolveSubjectData: (subjectId: string, versionId?: string | null) => Promise<Record<string, unknown> | null>;
  resolveArtifact: (artifactId: string) => Record<string, unknown> | null;
  listSubjectArtifacts: (subjectId: string) => Array<Record<string, unknown>>;
}

export interface ExecutorResult {
  output: Record<string, unknown>;
  artifactTitle?: string;
  artifactSummary?: string;
  artifactType?: string;
  sourceType: 'FUNCTION' | 'AGENT' | 'HUMAN' | 'SYSTEM';
  sourceRef: string;
  agentExecutionId?: string;
  providerId?: string;
  qualityPassed?: boolean;
  metadata?: Record<string, unknown>;
}

export interface CapabilityExecutor {
  readonly executorId: string;
  readonly capabilityId: string;
  readonly executorType: ExecutorType;
  readonly label: string;
  execute(input: Record<string, unknown>, context: ExecutorContext): Promise<ExecutorResult>;
}

export interface CapabilityRegistry {
  registerDefinition(definition: CapabilityDefinition): void;
  registerExecutor(executor: CapabilityExecutor): void;
  getDefinition(capabilityId: string): CapabilityDefinition | null;
  listDefinitions(): CapabilityDefinition[];
  getExecutor(executorId: string): CapabilityExecutor | null;
  listExecutorsForCapability(capabilityId: string): CapabilityExecutor[];
}

export interface CapabilityResolver {
  resolve(
    capabilityId: string,
    preferredExecutorId?: string,
  ): CapabilityExecutor;
}
