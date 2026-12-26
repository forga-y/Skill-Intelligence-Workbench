/**
 * Core Tool Registry & Execution Governance Contract.
 */

import type Database from 'better-sqlite3';

export type ToolCategory = 'repository' | 'parser' | 'security' | 'storage' | 'ai-runtime';

export interface ToolDefinition {
  toolId: string;
  name: string;
  category: ToolCategory;
  description: string;
  permissionScope: 'READ_ONLY' | 'SANDBOXED_PARSE' | 'ARTIFACT_WRITE' | 'EXTERNAL_MODEL_API';
  idempotent: boolean;
  timeoutMs: number;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
}

export interface ToolWithAudit extends ToolDefinition {
  invocationCount: number;
  lastInvokedAt: string | null;
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  constructor(private readonly db: Database.Database) {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tool_audit_stats (
        tool_id TEXT PRIMARY KEY,
        invocation_count INTEGER NOT NULL DEFAULT 0,
        last_invoked_at TEXT
      );
    `);
  }

  register(tool: ToolDefinition): void {
    this.tools.set(tool.toolId, tool);
    this.db
      .prepare(
        `INSERT INTO tool_audit_stats (tool_id, invocation_count, last_invoked_at)
         VALUES (?, 0, NULL)
         ON CONFLICT(tool_id) DO NOTHING`,
      )
      .run(tool.toolId);
  }

  get(toolId: string): ToolDefinition | null {
    return this.tools.get(toolId) ?? null;
  }

  recordInvocation(toolId: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO tool_audit_stats (tool_id, invocation_count, last_invoked_at)
         VALUES (?, 1, ?)
         ON CONFLICT(tool_id) DO UPDATE SET
           invocation_count = invocation_count + 1,
           last_invoked_at = excluded.last_invoked_at`,
      )
      .run(toolId, now);
  }

  listAll(): ToolWithAudit[] {
    const statsRows = this.db
      .prepare('SELECT * FROM tool_audit_stats')
      .all() as Array<Record<string, unknown>>;
    const statsMap = new Map(
      statsRows.map((r) => [
        String(r.tool_id),
        {
          invocationCount: Number(r.invocation_count ?? 0),
          lastInvokedAt: r.last_invoked_at ? String(r.last_invoked_at) : null,
        },
      ]),
    );

    return Array.from(this.tools.values()).map((tool) => {
      const stat = statsMap.get(tool.toolId);
      return {
        ...tool,
        invocationCount: stat?.invocationCount ?? 0,
        lastInvokedAt: stat?.lastInvokedAt ?? null,
      };
    });
  }
}
