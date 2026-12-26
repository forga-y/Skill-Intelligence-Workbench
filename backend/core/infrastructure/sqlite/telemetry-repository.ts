/**
 * SQLite Product Telemetry & Agent Observability Repository.
 * Captures client interaction telemetry and aggregates system + Agent/Tool/Skill trace metrics.
 */

import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';
import type {
  AgentExecutionRecord,
  SkillInvocationRecord,
  SkillUsageStat,
  SqliteTraceRepository,
  ToolCallRecord,
} from './trace-repository.ts';

export interface TelemetryEventRecord {
  id: string;
  eventName: string;
  category: 'navigation' | 'workflow' | 'governance' | 'artifact';
  properties: Record<string, unknown>;
  occurredAt: string;
}

export interface ObservabilitySnapshot {
  metrics: {
    totalTasks: number;
    completedTasks: number;
    failedTasks: number;
    waitingApprovalTasks: number;
    totalArtifacts: number;
    publishedArtifacts: number;
    avgStepDurationMs: number;
    totalToolInvocations: number;
    totalTelemetryEvents: number;
    totalAgentExecutions: number;
    failedAgentExecutions: number;
    avgAgentDurationMs: number;
    totalSkillInjections: number;
  };
  agentExecutions: AgentExecutionRecord[];
  toolCalls: ToolCallRecord[];
  skillUsage: SkillUsageStat[];
  skillInvocations: SkillInvocationRecord[];
  recentTelemetry: TelemetryEventRecord[];
  eventCountsByName: Array<{ eventName: string; count: number }>;
}

export class SqliteTelemetryRepository {
  constructor(
    private readonly db: Database.Database,
    private readonly traceRepository?: SqliteTraceRepository,
  ) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS telemetry_events (
        id TEXT PRIMARY KEY,
        event_name TEXT NOT NULL,
        category TEXT NOT NULL,
        properties_json TEXT NOT NULL,
        occurred_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_telemetry_time ON telemetry_events(occurred_at DESC);
    `);
  }

  track(params: {
    eventName: string;
    category: TelemetryEventRecord['category'];
    properties?: Record<string, unknown>;
  }): TelemetryEventRecord {
    const record: TelemetryEventRecord = {
      id: `tel_${randomUUID().slice(0, 12)}`,
      eventName: params.eventName,
      category: params.category,
      properties: params.properties ?? {},
      occurredAt: new Date().toISOString(),
    };

    this.db
      .prepare(
        `INSERT INTO telemetry_events (id, event_name, category, properties_json, occurred_at)
         VALUES (@id, @eventName, @category, @propertiesJson, @occurredAt)`,
      )
      .run({
        id: record.id,
        eventName: record.eventName,
        category: record.category,
        propertiesJson: JSON.stringify(record.properties),
        occurredAt: record.occurredAt,
      });

    return record;
  }

  getObservabilitySnapshot(): ObservabilitySnapshot {
    const taskStats = this.db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) as completed,
          SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed,
          SUM(CASE WHEN status IN ('WAITING_APPROVAL', 'WAITING_INPUT') THEN 1 ELSE 0 END) as waiting
         FROM tasks`,
      )
      .get() as Record<string, unknown>;

    const artifactStats = this.db
      .prepare(
        `SELECT
          COUNT(*) as total,
          SUM(CASE WHEN lifecycle_status = 'PUBLISHED' THEN 1 ELSE 0 END) as published
         FROM artifacts`,
      )
      .get() as Record<string, unknown>;

    const toolStats = this.db
      .prepare(`SELECT COALESCE(SUM(invocation_count), 0) as total FROM tool_audit_stats`)
      .get() as Record<string, unknown>;

    const runs = this.db
      .prepare(`SELECT steps_json FROM workflow_runs`)
      .all() as Array<Record<string, unknown>>;

    let durationSum = 0;
    let durationCount = 0;
    for (const row of runs) {
      const steps = JSON.parse(String(row.steps_json)) as Array<{ durationMs?: number | null }>;
      for (const step of steps) {
        if (typeof step.durationMs === 'number' && step.durationMs >= 0) {
          durationSum += step.durationMs;
          durationCount += 1;
        }
      }
    }

    const totalTelemetryRow = this.db
      .prepare(`SELECT COUNT(*) as total FROM telemetry_events`)
      .get() as Record<string, unknown>;

    const recentRows = this.db
      .prepare(`SELECT * FROM telemetry_events ORDER BY occurred_at DESC LIMIT 200`)
      .all() as Array<Record<string, unknown>>;

    const groupedRows = this.db
      .prepare(
        `SELECT event_name as eventName, COUNT(*) as count
         FROM telemetry_events
         GROUP BY event_name
         ORDER BY count DESC
         LIMIT 12`,
      )
      .all() as Array<Record<string, unknown>>;

    const agentExecutions = this.traceRepository
      ? this.traceRepository.listAgentExecutions({ limit: 200 })
      : [];
    const toolCalls = this.traceRepository
      ? this.traceRepository.listToolCalls({ limit: 200 })
      : [];
    const skillUsage = this.traceRepository
      ? this.traceRepository.getSkillUsageStats()
      : [];
    const skillInvocations = this.traceRepository
      ? this.traceRepository.listSkillInvocations({ limit: 200 })
      : [];

    const agentAggRow = this.traceRepository
      ? (this.db
          .prepare(
            `SELECT
              COUNT(*) as total,
              SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed,
              AVG(duration_ms) as avgDuration
             FROM agent_executions`,
          )
          .get() as Record<string, unknown>)
      : null;

    const skillTotalRow = this.traceRepository
      ? (this.db
          .prepare(`SELECT COUNT(*) as total FROM skill_invocations`)
          .get() as Record<string, unknown>)
      : null;

    return {
      metrics: {
        totalTasks: Number(taskStats?.total ?? 0),
        completedTasks: Number(taskStats?.completed ?? 0),
        failedTasks: Number(taskStats?.failed ?? 0),
        waitingApprovalTasks: Number(taskStats?.waiting ?? 0),
        totalArtifacts: Number(artifactStats?.total ?? 0),
        publishedArtifacts: Number(artifactStats?.published ?? 0),
        avgStepDurationMs: durationCount > 0 ? Math.round(durationSum / durationCount) : 0,
        totalToolInvocations: Number(toolStats?.total ?? 0),
        totalTelemetryEvents: Number(totalTelemetryRow?.total ?? 0),
        totalAgentExecutions: Number(agentAggRow?.total ?? 0),
        failedAgentExecutions: Number(agentAggRow?.failed ?? 0),
        avgAgentDurationMs: agentAggRow?.avgDuration
          ? Math.round(Number(agentAggRow.avgDuration))
          : 0,
        totalSkillInjections: Number(skillTotalRow?.total ?? 0),
      },
      agentExecutions,
      toolCalls,
      skillUsage,
      skillInvocations,
      recentTelemetry: recentRows.map((r) => ({
        id: String(r.id),
        eventName: String(r.event_name),
        category: r.category as TelemetryEventRecord['category'],
        properties: JSON.parse(String(r.properties_json)) as Record<string, unknown>,
        occurredAt: String(r.occurred_at),
      })),
      eventCountsByName: groupedRows.map((g) => ({
        eventName: String(g.eventName),
        count: Number(g.count ?? 0),
      })),
    };
  }
}
