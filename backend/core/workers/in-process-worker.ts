/**
 * Async Task Worker — Decouples HTTP Request lifecycle from long-running
 * Workflow execution. Worker does NOT implement Workflow logic; it delegates to WorkflowRunner.
 */

import type { TaskRepository } from '../contracts/repositories.ts';
import type { EventPublisher, WorkflowRunner } from '../contracts/workflow-runner.ts';
import { assertValidTaskTransition, TaskEntity, TaskStatus } from '../domain/task.ts';
import { RunStatus, WorkflowDefinition, WorkflowRun } from '../domain/workflow.ts';

export interface EnqueuedTaskCommand {
  taskId: string;
  definition: WorkflowDefinition;
  input: Record<string, unknown>;
  executorOverrides?: Record<string, string>;
  providerId?: string;
}

export class AsyncTaskWorker {
  private readonly activeTasks = new Set<string>();

  constructor(
    private readonly taskRepository: TaskRepository,
    private readonly workflowRunner: WorkflowRunner,
    private readonly eventBus: EventPublisher,
  ) {}

  enqueue(command: EnqueuedTaskCommand): void {
    setImmediate(() => {
      void this.process(command);
    });
  }

  async process(command: EnqueuedTaskCommand): Promise<void> {
    if (this.activeTasks.has(command.taskId)) {
      return;
    }
    this.activeTasks.add(command.taskId);

    try {
      const task = this.taskRepository.findById(command.taskId);
      if (!task || task.status === TaskStatus.CANCELLED) {
        return;
      }

      assertValidTaskTransition(task.status, TaskStatus.RUNNING);
      task.status = TaskStatus.RUNNING;
      task.updatedAt = new Date().toISOString();
      this.taskRepository.save(task);
      this.publishTaskUpdated(task);

      const run = await this.workflowRunner.start({
        taskId: task.id,
        projectId: task.projectId,
        definition: command.definition,
        input: command.input,
        executorOverrides: command.executorOverrides,
        providerId: command.providerId,
      });

      this.syncTaskFromRun(task.id, run);
    } catch (err) {
      const task = this.taskRepository.findById(command.taskId);
      if (task && task.status !== TaskStatus.CANCELLED) {
        task.status = TaskStatus.FAILED;
        task.errorSummary = err instanceof Error ? err.message : 'Worker execution failed';
        task.updatedAt = new Date().toISOString();
        this.taskRepository.save(task);
        this.publishTaskUpdated(task);
      }
    } finally {
      this.activeTasks.delete(command.taskId);
    }
  }

  syncTaskFromRun(taskId: string, run: WorkflowRun): TaskEntity | null {
    const task = this.taskRepository.findById(taskId);
    if (!task) return null;

    task.activeRunId = run.runId;
    task.errorSummary = run.errorSummary;

    const producedIds = Array.isArray(run.contextState.artifactIds)
      ? (run.contextState.artifactIds as string[])
      : [];
    const mergedOutputs = Array.from(new Set([...task.outputArtifactIds, ...producedIds]));
    task.outputArtifactIds = mergedOutputs;

    const mappedStatus = mapRunStatusToTaskStatus(run.status);
    if (task.status !== mappedStatus) {
      // Allow sync even if already in same terminal state
      if (task.status !== TaskStatus.CANCELLED) {
        task.status = mappedStatus;
      }
    }
    task.updatedAt = new Date().toISOString();
    this.taskRepository.save(task);
    this.publishTaskUpdated(task);
    return task;
  }

  private publishTaskUpdated(task: TaskEntity): void {
    this.eventBus.publish({
      eventType: 'task.updated',
      taskId: task.id,
      workflowRunId: task.activeRunId,
      stepRunId: null,
      executionId: null,
      payload: {
        status: task.status,
        errorSummary: task.errorSummary,
        outputArtifactIds: task.outputArtifactIds,
      },
    });
  }
}

function mapRunStatusToTaskStatus(status: RunStatus): TaskStatus {
  switch (status) {
    case RunStatus.PENDING:
      return TaskStatus.QUEUED;
    case RunStatus.RUNNING:
      return TaskStatus.RUNNING;
    case RunStatus.WAITING_INPUT:
      return TaskStatus.WAITING_INPUT;
    case RunStatus.WAITING_APPROVAL:
      return TaskStatus.WAITING_APPROVAL;
    case RunStatus.COMPLETED:
      return TaskStatus.COMPLETED;
    case RunStatus.FAILED:
      return TaskStatus.FAILED;
    case RunStatus.CANCELLED:
      return TaskStatus.CANCELLED;
  }
}
