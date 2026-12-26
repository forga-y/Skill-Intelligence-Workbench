/**
 * Core Observability Domain Event Contract.
 */

export type DomainEventType =
  | 'task.created'
  | 'task.updated'
  | 'workflow.started'
  | 'workflow.paused'
  | 'workflow.completed'
  | 'workflow.failed'
  | 'workflow.cancelled'
  | 'step.started'
  | 'step.progress'
  | 'step.completed'
  | 'step.failed'
  | 'step.skipped'
  | 'agent.execution.started'
  | 'agent.execution.completed'
  | 'tool.invoked'
  | 'skill.loaded'
  | 'artifact.created'
  | 'approval.required'
  | 'approval.resolved';

export interface DomainEvent {
  eventId: string;
  eventType: DomainEventType;
  occurredAt: string;
  taskId: string;
  workflowRunId: string | null;
  stepRunId: string | null;
  executionId: string | null;
  payload: Record<string, unknown>;
  schemaVersion: string;
}
