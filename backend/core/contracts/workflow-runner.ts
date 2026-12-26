/**
 * Core Workflow Runner Contract & Event Publisher Port.
 */

import type { DomainEvent, DomainEventType } from '../domain/events.ts';
import type { WorkflowDefinition, WorkflowRun } from '../domain/workflow.ts';

export interface WorkflowStartRequest {
  taskId: string;
  projectId: string;
  definition: WorkflowDefinition;
  input: Record<string, unknown>;
  executorOverrides?: Record<string, string>;
  providerId?: string;
}

export interface WorkflowResumeRequest {
  runId: string;
  nodeId: string;
  decision: 'APPROVE' | 'REJECT' | 'SUBMIT_INPUT';
  payload?: Record<string, unknown>;
}

export interface WorkflowRunner {
  start(request: WorkflowStartRequest): Promise<WorkflowRun>;
  resume(request: WorkflowResumeRequest): Promise<WorkflowRun>;
  retryStep(runId: string, stepRunId: string): Promise<WorkflowRun>;
  skipStep(runId: string, stepRunId: string): Promise<WorkflowRun>;
  cancel(runId: string): Promise<WorkflowRun>;
  getStatus(runId: string): WorkflowRun | null;
}

export interface EventPublisher {
  publish(event: Omit<DomainEvent, 'eventId' | 'occurredAt' | 'schemaVersion'>): DomainEvent;
  subscribe(listener: (event: DomainEvent) => void): () => void;
}

export type { DomainEventType };
