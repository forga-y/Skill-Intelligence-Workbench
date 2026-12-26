/**
 * SQLite Agent, Tool & Skill Execution Trace Repository.
 * Persists fine-grained runtime spans for Agent executions, Tool calls, and Skill injections.
 */

import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

export interface InjectedSkillRef {
  skillId: string;
  version: string;
  checksum: string;
}

export interface AgentExecutionRecord {
  executionId: string;
  taskId: string;
  runId: string;
  stepRunId: string;
  capabilityId: string | null;
  executorId: string | null;
  providerId: string;
  model: string;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  injectedSkills: InjectedSkillRef[];
  systemInstruction: string;
  promptPreview: string;
  outputSchema: Record<string, unknown> | null;
  outputPreview: string | null;
  errorMessage: string | null;
  durationMs: number | null;
  inputTokens: number | null;
  outputTokens: number | null;
  startedAt: string;
  completedAt: string | null;
}

export interface ToolCallRecord {
  callId: string;
  taskId: string;
  runId: string;
  stepRunId: string;
  agentExecutionId: string | null;
  toolId: string;
  permissionScope: string;
  status: 'COMPLETED' | 'FAILED';
  inputSummary: string;
  outputSummary: string;
  durationMs: number;
  invokedAt: string;
}

export interface SkillInvocationRecord {
  invocationId: string;
  taskId: string;
  runId: string;
  stepRunId: string;
  capabilityId: string | null;
  skillId: string;
  version: string;
  checksum: string;
  invokedAt: string;
}

export interface SkillUsageStat {
  skillId: string;
  version: string;
  checksum: string;
  injectionCount: number;
  lastInvokedAt: string | null;
  capabilities: string[];
}

export class SqliteTraceRepository {
  constructor(private readonly db: Database.Database) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS agent_executions (
        execution_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        step_run_id TEXT NOT NULL,
        capability_id TEXT,
        executor_id TEXT,
        provider_id TEXT NOT NULL,
        model TEXT NOT NULL,
        status TEXT NOT NULL,
        injected_skills_json TEXT NOT NULL,
        system_instruction TEXT NOT NULL,
        prompt_preview TEXT NOT NULL,
        output_schema_json TEXT,
        output_preview TEXT,
        error_message TEXT,
        duration_ms INTEGER,
        input_tokens INTEGER,
        output_tokens INTEGER,
        started_at TEXT NOT NULL,
        completed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS tool_calls (
        call_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        step_run_id TEXT NOT NULL,
        agent_execution_id TEXT,
        tool_id TEXT NOT NULL,
        permission_scope TEXT NOT NULL,
        status TEXT NOT NULL,
        input_summary TEXT NOT NULL,
        output_summary TEXT NOT NULL,
        duration_ms INTEGER NOT NULL,
        invoked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS skill_invocations (
        invocation_id TEXT PRIMARY KEY,
        task_id TEXT NOT NULL,
        run_id TEXT NOT NULL,
        step_run_id TEXT NOT NULL,
        capability_id TEXT,
        skill_id TEXT NOT NULL,
        version TEXT NOT NULL,
        checksum TEXT NOT NULL,
        invoked_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_agent_exec_task ON agent_executions(task_id, started_at DESC);
      CREATE INDEX IF NOT EXISTS idx_agent_exec_time ON agent_executions(started_at DESC);
      CREATE INDEX IF NOT EXISTS idx_tool_calls_task ON tool_calls(task_id, invoked_at ASC);
      CREATE INDEX IF NOT EXISTS idx_tool_calls_time ON tool_calls(invoked_at DESC);
      CREATE INDEX IF NOT EXISTS idx_skill_inv_task ON skill_invocations(task_id, invoked_at ASC);
      CREATE INDEX IF NOT EXISTS idx_skill_inv_time ON skill_invocations(invoked_at DESC);
    `);
  }

  saveAgentExecution(record: AgentExecutionRecord): void {
    this.db
      .prepare(
        `INSERT INTO agent_executions (
          execution_id, task_id, run_id, step_run_id, capability_id, executor_id,
          provider_id, model, status, injected_skills_json, system_instruction,
          prompt_preview, output_schema_json, output_preview, error_message,
          duration_ms, input_tokens, output_tokens, started_at, completed_at
        ) VALUES (
          @executionId, @taskId, @runId, @stepRunId, @capabilityId, @executorId,
          @providerId, @model, @status, @injectedSkillsJson, @systemInstruction,
          @promptPreview, @outputSchemaJson, @outputPreview, @errorMessage,
          @durationMs, @inputTokens, @outputTokens, @startedAt, @completedAt
        )
        ON CONFLICT(execution_id) DO UPDATE SET
          status = excluded.status,
          injected_skills_json = excluded.injected_skills_json,
          output_preview = excluded.output_preview,
          error_message = excluded.error_message,
          duration_ms = excluded.duration_ms,
          input_tokens = excluded.input_tokens,
          output_tokens = excluded.output_tokens,
          completed_at = excluded.completed_at`,
      )
      .run({
        executionId: record.executionId,
        taskId: record.taskId,
        runId: record.runId,
        stepRunId: record.stepRunId,
        capabilityId: record.capabilityId,
        executorId: record.executorId,
        providerId: record.providerId,
        model: record.model,
        status: record.status,
        injectedSkillsJson: JSON.stringify(record.injectedSkills),
        systemInstruction: record.systemInstruction,
        promptPreview: record.promptPreview,
        outputSchemaJson: record.outputSchema ? JSON.stringify(record.outputSchema) : null,
        outputPreview: record.outputPreview,
        errorMessage: record.errorMessage,
        durationMs: record.durationMs,
        inputTokens: record.inputTokens,
        outputTokens: record.outputTokens,
        startedAt: record.startedAt,
        completedAt: record.completedAt,
      });
  }

  recordToolCall(params: Omit<ToolCallRecord, 'callId'> & { callId?: string }): ToolCallRecord {
    const record: ToolCallRecord = {
      callId: params.callId ?? `call_${randomUUID().slice(0, 12)}`,
      taskId: params.taskId,
      runId: params.runId,
      stepRunId: params.stepRunId,
      agentExecutionId: params.agentExecutionId,
      toolId: params.toolId,
      permissionScope: params.permissionScope,
      status: params.status,
      inputSummary: params.inputSummary,
      outputSummary: params.outputSummary,
      durationMs: params.durationMs,
      invokedAt: params.invokedAt,
    };

    this.db
      .prepare(
        `INSERT INTO tool_calls (
          call_id, task_id, run_id, step_run_id, agent_execution_id, tool_id,
          permission_scope, status, input_summary, output_summary, duration_ms, invoked_at
        ) VALUES (
          @callId, @taskId, @runId, @stepRunId, @agentExecutionId, @toolId,
          @permissionScope, @status, @inputSummary, @outputSummary, @durationMs, @invokedAt
        )
        ON CONFLICT(call_id) DO NOTHING`,
      )
      .run(record);

    return record;
  }

  recordSkillInvocation(
    params: Omit<SkillInvocationRecord, 'invocationId'> & { invocationId?: string },
  ): SkillInvocationRecord {
    const record: SkillInvocationRecord = {
      invocationId: params.invocationId ?? `skinv_${randomUUID().slice(0, 12)}`,
      taskId: params.taskId,
      runId: params.runId,
      stepRunId: params.stepRunId,
      capabilityId: params.capabilityId,
      skillId: params.skillId,
      version: params.version,
      checksum: params.checksum,
      invokedAt: params.invokedAt,
    };

    this.db
      .prepare(
        `INSERT INTO skill_invocations (
          invocation_id, task_id, run_id, step_run_id, capability_id,
          skill_id, version, checksum, invoked_at
        ) VALUES (
          @invocationId, @taskId, @runId, @stepRunId, @capabilityId,
          @skillId, @version, @checksum, @invokedAt
        )
        ON CONFLICT(invocation_id) DO NOTHING`,
      )
      .run(record);

    return record;
  }

  listAgentExecutions(filter?: {
    taskId?: string;
    status?: string;
    limit?: number;
  }): AgentExecutionRecord[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = { limit: filter?.limit ?? 200 };
    if (filter?.taskId) {
      clauses.push('task_id = @taskId');
      params.taskId = filter.taskId;
    }
    if (filter?.status) {
      clauses.push('status = @status');
      params.status = filter.status;
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = this.db
      .prepare(`SELECT * FROM agent_executions ${where} ORDER BY started_at DESC LIMIT @limit`)
      .all(params) as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      executionId: String(row.execution_id),
      taskId: String(row.task_id),
      runId: String(row.run_id),
      stepRunId: String(row.step_run_id),
      capabilityId: row.capability_id ? String(row.capability_id) : null,
      executorId: row.executor_id ? String(row.executor_id) : null,
      providerId: String(row.provider_id),
      model: String(row.model),
      status: row.status as AgentExecutionRecord['status'],
      injectedSkills: JSON.parse(String(row.injected_skills_json)) as InjectedSkillRef[],
      systemInstruction: String(row.system_instruction),
      promptPreview: String(row.prompt_preview),
      outputSchema: row.output_schema_json
        ? (JSON.parse(String(row.output_schema_json)) as Record<string, unknown>)
        : null,
      outputPreview: row.output_preview ? String(row.output_preview) : null,
      errorMessage: row.error_message ? String(row.error_message) : null,
      durationMs: row.duration_ms !== null ? Number(row.duration_ms) : null,
      inputTokens: row.input_tokens !== null ? Number(row.input_tokens) : null,
      outputTokens: row.output_tokens !== null ? Number(row.output_tokens) : null,
      startedAt: String(row.started_at),
      completedAt: row.completed_at ? String(row.completed_at) : null,
    }));
  }

  listToolCalls(filter?: {
    taskId?: string;
    toolId?: string;
    limit?: number;
  }): ToolCallRecord[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = { limit: filter?.limit ?? 200 };
    if (filter?.taskId) {
      clauses.push('task_id = @taskId');
      params.taskId = filter.taskId;
    }
    if (filter?.toolId) {
      clauses.push('tool_id = @toolId');
      params.toolId = filter.toolId;
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const order = filter?.taskId ? 'ASC' : 'DESC';
    const rows = this.db
      .prepare(`SELECT * FROM tool_calls ${where} ORDER BY invoked_at ${order} LIMIT @limit`)
      .all(params) as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      callId: String(row.call_id),
      taskId: String(row.task_id),
      runId: String(row.run_id),
      stepRunId: String(row.step_run_id),
      agentExecutionId: row.agent_execution_id ? String(row.agent_execution_id) : null,
      toolId: String(row.tool_id),
      permissionScope: String(row.permission_scope),
      status: row.status as ToolCallRecord['status'],
      inputSummary: String(row.input_summary),
      outputSummary: String(row.output_summary),
      durationMs: Number(row.duration_ms ?? 0),
      invokedAt: String(row.invoked_at),
    }));
  }

  listSkillInvocations(filter?: {
    taskId?: string;
    skillId?: string;
    limit?: number;
  }): SkillInvocationRecord[] {
    const clauses: string[] = [];
    const params: Record<string, unknown> = { limit: filter?.limit ?? 200 };
    if (filter?.taskId) {
      clauses.push('task_id = @taskId');
      params.taskId = filter.taskId;
    }
    if (filter?.skillId) {
      clauses.push('skill_id = @skillId');
      params.skillId = filter.skillId;
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const order = filter?.taskId ? 'ASC' : 'DESC';
    const rows = this.db
      .prepare(
        `SELECT * FROM skill_invocations ${where} ORDER BY invoked_at ${order} LIMIT @limit`,
      )
      .all(params) as Array<Record<string, unknown>>;

    return rows.map((row) => ({
      invocationId: String(row.invocation_id),
      taskId: String(row.task_id),
      runId: String(row.run_id),
      stepRunId: String(row.step_run_id),
      capabilityId: row.capability_id ? String(row.capability_id) : null,
      skillId: String(row.skill_id),
      version: String(row.version),
      checksum: String(row.checksum),
      invokedAt: String(row.invoked_at),
    }));
  }

  getSkillUsageStats(): SkillUsageStat[] {
    const rows = this.db
      .prepare(`SELECT * FROM skill_invocations ORDER BY invoked_at DESC`)
      .all() as Array<Record<string, unknown>>;

    const map = new Map<
      string,
      {
        skillId: string;
        version: string;
        checksum: string;
        injectionCount: number;
        lastInvokedAt: string | null;
        capabilities: Set<string>;
      }
    >();

    for (const row of rows) {
      const skillId = String(row.skill_id);
      const existing = map.get(skillId);
      if (!existing) {
        map.set(skillId, {
          skillId,
          version: String(row.version),
          checksum: String(row.checksum),
          injectionCount: 1,
          lastInvokedAt: String(row.invoked_at),
          capabilities: new Set(row.capability_id ? [String(row.capability_id)] : []),
        });
      } else {
        existing.injectionCount += 1;
        if (row.capability_id) {
          existing.capabilities.add(String(row.capability_id));
        }
      }
    }

    return Array.from(map.values()).map((entry) => ({
      skillId: entry.skillId,
      version: entry.version,
      checksum: entry.checksum,
      injectionCount: entry.injectionCount,
      lastInvokedAt: entry.lastInvokedAt,
      capabilities: Array.from(entry.capabilities),
    }));
  }

  countAgentExecutions(): number {
    const row = this.db
      .prepare(`SELECT COUNT(*) as total FROM agent_executions`)
      .get() as Record<string, unknown>;
    return Number(row?.total ?? 0);
  }
}
