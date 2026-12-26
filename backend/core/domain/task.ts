/**
 * Core Business Agent Application Domain — Task Lifecycle & State Machine.
 * Zero dependencies on Express, SQLite, LangGraph, or Agent Runtimes.
 */

export enum TaskStatus {
  PENDING = 'PENDING',
  QUEUED = 'QUEUED',
  RUNNING = 'RUNNING',
  WAITING_INPUT = 'WAITING_INPUT',
  WAITING_APPROVAL = 'WAITING_APPROVAL',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export const TASK_VALID_TRANSITIONS: Record<TaskStatus, ReadonlyArray<TaskStatus>> = {
  [TaskStatus.PENDING]: [TaskStatus.QUEUED, TaskStatus.RUNNING, TaskStatus.CANCELLED],
  [TaskStatus.QUEUED]: [TaskStatus.RUNNING, TaskStatus.FAILED, TaskStatus.CANCELLED],
  [TaskStatus.RUNNING]: [
    TaskStatus.WAITING_INPUT,
    TaskStatus.WAITING_APPROVAL,
    TaskStatus.COMPLETED,
    TaskStatus.FAILED,
    TaskStatus.CANCELLED,
  ],
  [TaskStatus.WAITING_INPUT]: [TaskStatus.RUNNING, TaskStatus.FAILED, TaskStatus.CANCELLED],
  [TaskStatus.WAITING_APPROVAL]: [TaskStatus.RUNNING, TaskStatus.FAILED, TaskStatus.CANCELLED],
  [TaskStatus.COMPLETED]: [TaskStatus.RUNNING], // When explicit rerun is triggered
  [TaskStatus.FAILED]: [TaskStatus.QUEUED, TaskStatus.RUNNING, TaskStatus.CANCELLED],
  [TaskStatus.CANCELLED]: [],
};

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export interface TaskEntity {
  id: string;
  projectId: string;
  taskType: string;
  title: string;
  status: TaskStatus;
  workflowId: string;
  workflowVersion: string;
  activeRunId: string | null;
  subjectIds: string[];
  inputArtifactIds: string[];
  outputArtifactIds: string[];
  config: Record<string, unknown>;
  errorSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export function assertValidTaskTransition(current: TaskStatus, next: TaskStatus): void {
  if (current === next) return;
  const allowed = TASK_VALID_TRANSITIONS[current] ?? [];
  if (!allowed.includes(next)) {
    throw new DomainError(
      'INVALID_TASK_TRANSITION',
      `Cannot transition task from ${current} to ${next}`,
      409,
    );
  }
}
