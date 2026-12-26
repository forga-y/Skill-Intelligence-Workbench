/**
 * Core Application Use Cases — TaskApplicationService.
 * Coordinates Domain rules, TaskRepository, WorkflowRunner, and AsyncTaskWorker.
 */

import { randomUUID } from 'node:crypto';
import type {
  ArtifactRepository,
  EventRepository,
  TaskRepository,
  WorkflowRunRepository,
} from '../contracts/repositories.ts';
import type { EventPublisher } from '../contracts/workflow-runner.ts';
import { ArtifactEntity } from '../domain/artifact.ts';
import { DomainEvent } from '../domain/events.ts';
import { assertValidTaskTransition, DomainError, TaskEntity, TaskStatus } from '../domain/task.ts';
import { WorkflowDefinition, WorkflowRun } from '../domain/workflow.ts';
import type { DagWorkflowRunner } from '../orchestration/runner.ts';
import type {
  AgentExecutionRecord,
  SkillInvocationRecord,
  SqliteTraceRepository,
  ToolCallRecord,
} from '../infrastructure/sqlite/trace-repository.ts';
import type { AsyncTaskWorker } from '../workers/in-process-worker.ts';

export interface CreateTaskCommand {
  projectId: string;
  taskType: string;
  title: string;
  workflowId: string;
  workflowVersion: string;
  subjectIds: string[];
  inputArtifactIds?: string[];
  input: Record<string, unknown>;
  executorOverrides?: Record<string, string>;
  providerId?: string;
}

export interface TaskDetailView {
  task: TaskEntity;
  runs: WorkflowRun[];
  activeRun: WorkflowRun | null;
  artifacts: ArtifactEntity[];
  events: DomainEvent[];
  agentExecutions: AgentExecutionRecord[];
  toolCalls: ToolCallRecord[];
  skillInvocations: SkillInvocationRecord[];
}

export class TaskApplicationService {
  constructor(
    private readonly taskRepository: TaskRepository,
    private readonly runRepository: WorkflowRunRepository,
    private readonly artifactRepository: ArtifactRepository,
    private readonly eventRepository: EventRepository,
    private readonly workflowRunner: DagWorkflowRunner,
    private readonly worker: AsyncTaskWorker,
    private readonly eventBus: EventPublisher,
    private readonly traceRepository?: SqliteTraceRepository,
  ) {}

  createAndEnqueueTask(command: CreateTaskCommand): TaskEntity {
    const definition: WorkflowDefinition | null = this.workflowRunner.getDefinition(
      command.workflowId,
      command.workflowVersion,
    );
    if (!definition) {
      throw new DomainError(
        'WORKFLOW_DEFINITION_NOT_FOUND',
        `Workflow "${command.workflowId}@${command.workflowVersion}" is not registered`,
        404,
      );
    }

    const now = new Date().toISOString();
    const task: TaskEntity = {
      id: `tsk_${randomUUID().slice(0, 12)}`,
      projectId: command.projectId,
      taskType: command.taskType,
      title: command.title,
      status: TaskStatus.QUEUED,
      workflowId: definition.workflowId,
      workflowVersion: definition.version,
      activeRunId: null,
      subjectIds: command.subjectIds,
      inputArtifactIds: command.inputArtifactIds ?? [],
      outputArtifactIds: [],
      config: {
        executorOverrides: command.executorOverrides ?? {},
        providerId: command.providerId ?? null,
      },
      errorSummary: null,
      createdAt: now,
      updatedAt: now,
    };

    this.taskRepository.save(task);
    this.eventBus.publish({
      eventType: 'task.created',
      taskId: task.id,
      workflowRunId: null,
      stepRunId: null,
      executionId: null,
      payload: {
        title: task.title,
        taskType: task.taskType,
        workflowId: task.workflowId,
        workflowVersion: task.workflowVersion,
      },
    });

    this.worker.enqueue({
      taskId: task.id,
      definition,
      input: {
        ...command.input,
        subjectIds: command.subjectIds,
        inputArtifactIds: command.inputArtifactIds ?? [],
      },
      executorOverrides: command.executorOverrides,
      providerId: command.providerId,
    });

    return task;
  }

  listTasks(filter?: { projectId?: string; status?: string }): TaskEntity[] {
    return this.taskRepository.listAll(filter);
  }

  getTaskDetail(taskId: string): TaskDetailView {
    const task = this.taskRepository.findById(taskId);
    if (!task) {
      throw new DomainError('TASK_NOT_FOUND', `Task "${taskId}" not found`, 404);
    }

    const runs = this.runRepository.findByTaskId(taskId);
    const activeRun =
      runs.find((r) => r.runId === task.activeRunId) ?? runs[runs.length - 1] ?? null;
    const artifacts = this.artifactRepository.listAll({ producerTaskId: taskId });
    const events = this.eventRepository.listByTask(taskId);
    const agentExecutions = this.traceRepository
      ? this.traceRepository.listAgentExecutions({ taskId })
      : [];
    const toolCalls = this.traceRepository
      ? this.traceRepository.listToolCalls({ taskId })
      : [];
    const skillInvocations = this.traceRepository
      ? this.traceRepository.listSkillInvocations({ taskId })
      : [];

    return {
      task,
      runs,
      activeRun,
      artifacts,
      events,
      agentExecutions,
      toolCalls,
      skillInvocations,
    };
  }

  async submitDecision(
    taskId: string,
    nodeId: string,
    decision: 'APPROVE' | 'REJECT' | 'SUBMIT_INPUT',
    payload?: Record<string, unknown>,
  ): Promise<TaskDetailView> {
    const task = this.taskRepository.findById(taskId);
    if (!task || !task.activeRunId) {
      throw new DomainError('TASK_OR_RUN_NOT_FOUND', `Active workflow run not found for "${taskId}"`, 404);
    }

    assertValidTaskTransition(task.status, TaskStatus.RUNNING);
    task.status = TaskStatus.RUNNING;
    task.updatedAt = new Date().toISOString();
    this.taskRepository.save(task);

    const run = await this.workflowRunner.resume({
      runId: task.activeRunId,
      nodeId,
      decision,
      payload,
    });
    this.worker.syncTaskFromRun(task.id, run);
    return this.getTaskDetail(taskId);
  }

  async retryStep(taskId: string, stepRunId: string): Promise<TaskDetailView> {
    const task = this.taskRepository.findById(taskId);
    if (!task || !task.activeRunId) {
      throw new DomainError('TASK_OR_RUN_NOT_FOUND', `Active workflow run not found for "${taskId}"`, 404);
    }
    assertValidTaskTransition(task.status, TaskStatus.RUNNING);
    task.status = TaskStatus.RUNNING;
    task.errorSummary = null;
    task.updatedAt = new Date().toISOString();
    this.taskRepository.save(task);

    const run = await this.workflowRunner.retryStep(task.activeRunId, stepRunId);
    this.worker.syncTaskFromRun(task.id, run);
    return this.getTaskDetail(taskId);
  }

  async skipStep(taskId: string, stepRunId: string): Promise<TaskDetailView> {
    const task = this.taskRepository.findById(taskId);
    if (!task || !task.activeRunId) {
      throw new DomainError('TASK_OR_RUN_NOT_FOUND', `Active workflow run not found for "${taskId}"`, 404);
    }
    assertValidTaskTransition(task.status, TaskStatus.RUNNING);
    task.status = TaskStatus.RUNNING;
    task.errorSummary = null;
    task.updatedAt = new Date().toISOString();
    this.taskRepository.save(task);

    const run = await this.workflowRunner.skipStep(task.activeRunId, stepRunId);
    this.worker.syncTaskFromRun(task.id, run);
    return this.getTaskDetail(taskId);
  }

  async cancelTask(taskId: string): Promise<TaskDetailView> {
    const task = this.taskRepository.findById(taskId);
    if (!task) {
      throw new DomainError('TASK_NOT_FOUND', `Task "${taskId}" not found`, 404);
    }
    assertValidTaskTransition(task.status, TaskStatus.CANCELLED);
    task.status = TaskStatus.CANCELLED;
    task.updatedAt = new Date().toISOString();
    this.taskRepository.save(task);

    if (task.activeRunId) {
      await this.workflowRunner.cancel(task.activeRunId);
    }
    this.eventBus.publish({
      eventType: 'task.updated',
      taskId: task.id,
      workflowRunId: task.activeRunId,
      stepRunId: null,
      executionId: null,
      payload: { status: task.status },
    });
    return this.getTaskDetail(taskId);
  }
}
