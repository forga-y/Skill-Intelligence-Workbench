/**
 * Core Workflow Domain — Definitions, Runs, Step Runs, and Policies.
 */

export enum NodeType {
  FUNCTION = 'FUNCTION',
  TOOL = 'TOOL',
  AGENT = 'AGENT',
  HUMAN = 'HUMAN',
  CONDITION = 'CONDITION',
}

export enum FailurePolicy {
  RETRY = 'RETRY',
  FAIL = 'FAIL',
  SKIP = 'SKIP',
  WAIT = 'WAIT',
}

export enum RunStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  WAITING_INPUT = 'WAITING_INPUT',
  WAITING_APPROVAL = 'WAITING_APPROVAL',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export enum StepStatus {
  PENDING = 'PENDING',
  RUNNING = 'RUNNING',
  WAITING_INPUT = 'WAITING_INPUT',
  WAITING_APPROVAL = 'WAITING_APPROVAL',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  SKIPPED = 'SKIPPED',
  CANCELLED = 'CANCELLED',
}

export interface NodeDefinition {
  nodeId: string;
  stageTitle: string;
  stageDescription: string;
  nodeType: NodeType;
  capabilityId?: string;
  dependencies: string[];
  inputMapping: Record<string, string>;
  outputArtifactType?: string;
  allowSkip?: boolean;
  failurePolicy: FailurePolicy;
  maxRetries?: number;
  humanPrompt?: string;
}

export interface WorkflowDefinition {
  workflowId: string;
  version: string;
  name: string;
  description: string;
  entryModule: string;
  nodes: NodeDefinition[];
  metadata?: Record<string, unknown>;
}

export interface StepRun {
  stepRunId: string;
  runId: string;
  nodeId: string;
  stageTitle: string;
  nodeType: NodeType;
  capabilityId: string | null;
  executorId: string | null;
  executorType: string | null;
  providerId: string | null;
  agentExecutionId: string | null;
  status: StepStatus;
  attempt: number;
  inputSnapshot: Record<string, unknown>;
  outputSnapshot: Record<string, unknown> | null;
  outputArtifactId: string | null;
  errorMessage: string | null;
  durationMs: number | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface WorkflowRun {
  runId: string;
  taskId: string;
  workflowId: string;
  workflowVersion: string;
  status: RunStatus;
  inputSnapshot: Record<string, unknown>;
  contextState: Record<string, unknown>;
  checkpointNodeId: string | null;
  steps: StepRun[];
  errorSummary: string | null;
  createdAt: string;
  updatedAt: string;
}
