/**
 * SQLite Repository Implementations for Core Contracts.
 */

import type Database from 'better-sqlite3';
import type {
  ArtifactRepository,
  EventRepository,
  TaskRepository,
  WorkflowRunRepository,
} from '../../contracts/repositories.ts';
import { ArtifactEntity, ArtifactLifecycleStatus, ArtifactNote } from '../../domain/artifact.ts';
import { DomainEvent, DomainEventType } from '../../domain/events.ts';
import { TaskEntity, TaskStatus } from '../../domain/task.ts';
import { RunStatus, StepRun, WorkflowRun } from '../../domain/workflow.ts';

export class SqliteTaskRepository implements TaskRepository {
  constructor(private readonly db: Database.Database) {}

  save(task: TaskEntity): void {
    this.db
      .prepare(
        `INSERT INTO tasks (
          id, project_id, task_type, title, status, workflow_id, workflow_version,
          active_run_id, subject_ids_json, input_artifact_ids_json, output_artifact_ids_json,
          config_json, error_summary, created_at, updated_at
        ) VALUES (
          @id, @projectId, @taskType, @title, @status, @workflowId, @workflowVersion,
          @activeRunId, @subjectIdsJson, @inputArtifactIdsJson, @outputArtifactIdsJson,
          @configJson, @errorSummary, @createdAt, @updatedAt
        )
        ON CONFLICT(id) DO UPDATE SET
          status = excluded.status,
          active_run_id = excluded.active_run_id,
          output_artifact_ids_json = excluded.output_artifact_ids_json,
          error_summary = excluded.error_summary,
          updated_at = excluded.updated_at`,
      )
      .run({
        id: task.id,
        projectId: task.projectId,
        taskType: task.taskType,
        title: task.title,
        status: task.status,
        workflowId: task.workflowId,
        workflowVersion: task.workflowVersion,
        activeRunId: task.activeRunId,
        subjectIdsJson: JSON.stringify(task.subjectIds),
        inputArtifactIdsJson: JSON.stringify(task.inputArtifactIds),
        outputArtifactIdsJson: JSON.stringify(task.outputArtifactIds),
        configJson: JSON.stringify(task.config),
        errorSummary: task.errorSummary,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      });
  }

  findById(taskId: string): TaskEntity | null {
    const row = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId) as
      | Record<string, unknown>
      | undefined;
    return row ? mapTaskRow(row) : null;
  }

  listAll(filter?: { projectId?: string; status?: string }): TaskEntity[] {
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (filter?.projectId) {
      clauses.push('project_id = ?');
      params.push(filter.projectId);
    }
    if (filter?.status) {
      clauses.push('status = ?');
      params.push(filter.status);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM tasks ${where} ORDER BY updated_at DESC`)
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map(mapTaskRow);
  }
}

export class SqliteWorkflowRunRepository implements WorkflowRunRepository {
  constructor(private readonly db: Database.Database) {}

  save(run: WorkflowRun): void {
    this.db
      .prepare(
        `INSERT INTO workflow_runs (
          run_id, task_id, workflow_id, workflow_version, status,
          input_snapshot_json, context_state_json, checkpoint_node_id,
          steps_json, error_summary, created_at, updated_at
        ) VALUES (
          @runId, @taskId, @workflowId, @workflowVersion, @status,
          @inputSnapshotJson, @contextStateJson, @checkpointNodeId,
          @stepsJson, @errorSummary, @createdAt, @updatedAt
        )
        ON CONFLICT(run_id) DO UPDATE SET
          status = excluded.status,
          context_state_json = excluded.context_state_json,
          checkpoint_node_id = excluded.checkpoint_node_id,
          steps_json = excluded.steps_json,
          error_summary = excluded.error_summary,
          updated_at = excluded.updated_at`,
      )
      .run({
        runId: run.runId,
        taskId: run.taskId,
        workflowId: run.workflowId,
        workflowVersion: run.workflowVersion,
        status: run.status,
        inputSnapshotJson: JSON.stringify(run.inputSnapshot),
        contextStateJson: JSON.stringify(run.contextState),
        checkpointNodeId: run.checkpointNodeId,
        stepsJson: JSON.stringify(run.steps),
        errorSummary: run.errorSummary,
        createdAt: run.createdAt,
        updatedAt: run.updatedAt,
      });
  }

  findById(runId: string): WorkflowRun | null {
    const row = this.db.prepare('SELECT * FROM workflow_runs WHERE run_id = ?').get(runId) as
      | Record<string, unknown>
      | undefined;
    return row ? mapRunRow(row) : null;
  }

  findByTaskId(taskId: string): WorkflowRun[] {
    const rows = this.db
      .prepare('SELECT * FROM workflow_runs WHERE task_id = ? ORDER BY created_at ASC')
      .all(taskId) as Array<Record<string, unknown>>;
    return rows.map(mapRunRow);
  }
}

export class SqliteArtifactRepository implements ArtifactRepository {
  constructor(private readonly db: Database.Database) {}

  save(artifact: ArtifactEntity): void {
    this.db
      .prepare(
        `INSERT INTO artifacts (
          id, project_id, type, schema_version, name, summary, content_json,
          checksum, version, lifecycle_status, source_type, source_ref,
          subject_id, subject_version_id, producer_task_id, producer_run_id,
          producer_step_run_id, capability_id, executor_id, metadata_json, created_at
        ) VALUES (
          @id, @projectId, @type, @schemaVersion, @name, @summary, @contentJson,
          @checksum, @version, @lifecycleStatus, @sourceType, @sourceRef,
          @subjectId, @subjectVersionId, @producerTaskId, @producerRunId,
          @producerStepRunId, @capabilityId, @executorId, @metadataJson, @createdAt
        )
        ON CONFLICT(id) DO UPDATE SET
          lifecycle_status = excluded.lifecycle_status,
          metadata_json = excluded.metadata_json`,
      )
      .run({
        id: artifact.id,
        projectId: artifact.projectId,
        type: artifact.type,
        schemaVersion: artifact.schemaVersion,
        name: artifact.name,
        summary: artifact.summary,
        contentJson: JSON.stringify(artifact.content),
        checksum: artifact.checksum,
        version: artifact.version,
        lifecycleStatus: artifact.lifecycleStatus,
        sourceType: artifact.sourceType,
        sourceRef: artifact.sourceRef,
        subjectId: artifact.subjectId,
        subjectVersionId: artifact.subjectVersionId,
        producerTaskId: artifact.producerTaskId,
        producerRunId: artifact.producerRunId,
        producerStepRunId: artifact.producerStepRunId,
        capabilityId: artifact.capabilityId,
        executorId: artifact.executorId,
        metadataJson: JSON.stringify(artifact.metadata),
        createdAt: artifact.createdAt,
      });
  }

  findById(artifactId: string): ArtifactEntity | null {
    const row = this.db.prepare('SELECT * FROM artifacts WHERE id = ?').get(artifactId) as
      | Record<string, unknown>
      | undefined;
    return row ? mapArtifactRow(row) : null;
  }

  listAll(filter?: {
    type?: string;
    subjectId?: string;
    producerTaskId?: string;
    lifecycleStatus?: string;
  }): ArtifactEntity[] {
    const clauses: string[] = [];
    const params: unknown[] = [];

    if (filter?.type) {
      clauses.push('type = ?');
      params.push(filter.type);
    }
    if (filter?.subjectId) {
      clauses.push('subject_id = ?');
      params.push(filter.subjectId);
    }
    if (filter?.producerTaskId) {
      clauses.push('producer_task_id = ?');
      params.push(filter.producerTaskId);
    }
    if (filter?.lifecycleStatus) {
      clauses.push('lifecycle_status = ?');
      params.push(filter.lifecycleStatus);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM artifacts ${where} ORDER BY created_at DESC`)
      .all(...params) as Array<Record<string, unknown>>;

    return rows.map(mapArtifactRow);
  }

  updateLifecycleStatus(artifactId: string, status: ArtifactEntity['lifecycleStatus']): void {
    this.db
      .prepare('UPDATE artifacts SET lifecycle_status = ? WHERE id = ?')
      .run(status, artifactId);
  }

  addNote(note: ArtifactNote): void {
    this.db
      .prepare(
        `INSERT INTO artifact_notes (note_id, artifact_id, author, content, created_at)
         VALUES (@noteId, @artifactId, @author, @content, @createdAt)`,
      )
      .run(note);
  }

  listNotes(artifactId: string): ArtifactNote[] {
    const rows = this.db
      .prepare('SELECT * FROM artifact_notes WHERE artifact_id = ? ORDER BY created_at DESC')
      .all(artifactId) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      noteId: String(row.note_id),
      artifactId: String(row.artifact_id),
      author: String(row.author),
      content: String(row.content),
      createdAt: String(row.created_at),
    }));
  }
}

export class SqliteEventRepository implements EventRepository {
  constructor(private readonly db: Database.Database) {}

  append(event: DomainEvent): void {
    this.db
      .prepare(
        `INSERT INTO events (
          event_id, event_type, occurred_at, task_id, workflow_run_id,
          step_run_id, execution_id, payload_json, schema_version
        ) VALUES (
          @eventId, @eventType, @occurredAt, @taskId, @workflowRunId,
          @stepRunId, @executionId, @payloadJson, @schemaVersion
        )`,
      )
      .run({
        eventId: event.eventId,
        eventType: event.eventType,
        occurredAt: event.occurredAt,
        taskId: event.taskId,
        workflowRunId: event.workflowRunId,
        stepRunId: event.stepRunId,
        executionId: event.executionId,
        payloadJson: JSON.stringify(event.payload),
        schemaVersion: event.schemaVersion,
      });
  }

  listByTask(taskId: string): DomainEvent[] {
    const rows = this.db
      .prepare('SELECT * FROM events WHERE task_id = ? ORDER BY occurred_at ASC')
      .all(taskId) as Array<Record<string, unknown>>;
    return rows.map(mapEventRow);
  }

  listRecent(limit = 50): DomainEvent[] {
    const rows = this.db
      .prepare('SELECT * FROM events ORDER BY occurred_at DESC LIMIT ?')
      .all(limit) as Array<Record<string, unknown>>;
    return rows.map(mapEventRow);
  }
}

function mapTaskRow(row: Record<string, unknown>): TaskEntity {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    taskType: String(row.task_type),
    title: String(row.title),
    status: row.status as TaskStatus,
    workflowId: String(row.workflow_id),
    workflowVersion: String(row.workflow_version),
    activeRunId: row.active_run_id ? String(row.active_run_id) : null,
    subjectIds: JSON.parse(String(row.subject_ids_json)) as string[],
    inputArtifactIds: JSON.parse(String(row.input_artifact_ids_json)) as string[],
    outputArtifactIds: JSON.parse(String(row.output_artifact_ids_json)) as string[],
    config: JSON.parse(String(row.config_json)) as Record<string, unknown>,
    errorSummary: row.error_summary ? String(row.error_summary) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapRunRow(row: Record<string, unknown>): WorkflowRun {
  return {
    runId: String(row.run_id),
    taskId: String(row.task_id),
    workflowId: String(row.workflow_id),
    workflowVersion: String(row.workflow_version),
    status: row.status as RunStatus,
    inputSnapshot: JSON.parse(String(row.input_snapshot_json)) as Record<string, unknown>,
    contextState: JSON.parse(String(row.context_state_json)) as Record<string, unknown>,
    checkpointNodeId: row.checkpoint_node_id ? String(row.checkpoint_node_id) : null,
    steps: JSON.parse(String(row.steps_json)) as StepRun[],
    errorSummary: row.error_summary ? String(row.error_summary) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapArtifactRow(row: Record<string, unknown>): ArtifactEntity {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    type: String(row.type),
    schemaVersion: String(row.schema_version),
    name: String(row.name),
    summary: String(row.summary),
    content: JSON.parse(String(row.content_json)) as Record<string, unknown>,
    checksum: String(row.checksum),
    version: Number(row.version),
    lifecycleStatus: row.lifecycle_status as ArtifactLifecycleStatus,
    sourceType: row.source_type as ArtifactEntity['sourceType'],
    sourceRef: String(row.source_ref),
    subjectId: row.subject_id ? String(row.subject_id) : null,
    subjectVersionId: row.subject_version_id ? String(row.subject_version_id) : null,
    producerTaskId: row.producer_task_id ? String(row.producer_task_id) : null,
    producerRunId: row.producer_run_id ? String(row.producer_run_id) : null,
    producerStepRunId: row.producer_step_run_id ? String(row.producer_step_run_id) : null,
    capabilityId: row.capability_id ? String(row.capability_id) : null,
    executorId: row.executor_id ? String(row.executor_id) : null,
    metadata: JSON.parse(String(row.metadata_json)) as Record<string, unknown>,
    createdAt: String(row.created_at),
  };
}

function mapEventRow(row: Record<string, unknown>): DomainEvent {
  return {
    eventId: String(row.event_id),
    eventType: row.event_type as DomainEventType,
    occurredAt: String(row.occurred_at),
    taskId: String(row.task_id),
    workflowRunId: row.workflow_run_id ? String(row.workflow_run_id) : null,
    stepRunId: row.step_run_id ? String(row.step_run_id) : null,
    executionId: row.execution_id ? String(row.execution_id) : null,
    payload: JSON.parse(String(row.payload_json)) as Record<string, unknown>,
    schemaVersion: String(row.schema_version),
  };
}
