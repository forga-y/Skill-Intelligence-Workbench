/**
 * Core Persistence Port Contracts (Repository Pattern + Dependency Inversion).
 */

import type { ArtifactEntity } from '../domain/artifact.ts';
import type { DomainEvent } from '../domain/events.ts';
import type { TaskEntity } from '../domain/task.ts';
import type { WorkflowRun } from '../domain/workflow.ts';

export interface TaskRepository {
  save(task: TaskEntity): void;
  findById(taskId: string): TaskEntity | null;
  listAll(filter?: { projectId?: string; status?: string }): TaskEntity[];
}

export interface WorkflowRunRepository {
  save(run: WorkflowRun): void;
  findById(runId: string): WorkflowRun | null;
  findByTaskId(taskId: string): WorkflowRun[];
}

export interface ArtifactRepository {
  save(artifact: ArtifactEntity): void;
  findById(artifactId: string): ArtifactEntity | null;
  listAll(filter?: {
    type?: string;
    subjectId?: string;
    producerTaskId?: string;
    lifecycleStatus?: string;
  }): ArtifactEntity[];
  updateLifecycleStatus(artifactId: string, status: ArtifactEntity['lifecycleStatus']): void;
}

export interface EventRepository {
  append(event: DomainEvent): void;
  listByTask(taskId: string): DomainEvent[];
  listRecent(limit?: number): DomainEvent[];
}
