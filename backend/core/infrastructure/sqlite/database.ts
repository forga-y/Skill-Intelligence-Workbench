/**
 * SQLite Database Initialization for Core Business Agent Infrastructure.
 */

import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

export function createSqliteDatabase(dbPath?: string): Database.Database {
  const resolvedPath =
    dbPath ?? path.resolve(process.cwd(), 'data', 'skill-intelligence.sqlite');
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new Database(resolvedPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      task_type TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL,
      workflow_id TEXT NOT NULL,
      workflow_version TEXT NOT NULL,
      active_run_id TEXT,
      subject_ids_json TEXT NOT NULL,
      input_artifact_ids_json TEXT NOT NULL,
      output_artifact_ids_json TEXT NOT NULL,
      config_json TEXT NOT NULL,
      error_summary TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workflow_runs (
      run_id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      workflow_id TEXT NOT NULL,
      workflow_version TEXT NOT NULL,
      status TEXT NOT NULL,
      input_snapshot_json TEXT NOT NULL,
      context_state_json TEXT NOT NULL,
      checkpoint_node_id TEXT,
      steps_json TEXT NOT NULL,
      error_summary TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS artifacts (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      type TEXT NOT NULL,
      schema_version TEXT NOT NULL,
      name TEXT NOT NULL,
      summary TEXT NOT NULL,
      content_json TEXT NOT NULL,
      checksum TEXT NOT NULL,
      version INTEGER NOT NULL,
      lifecycle_status TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      subject_id TEXT,
      subject_version_id TEXT,
      producer_task_id TEXT,
      producer_run_id TEXT,
      producer_step_run_id TEXT,
      capability_id TEXT,
      executor_id TEXT,
      metadata_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      event_id TEXT PRIMARY KEY,
      event_type TEXT NOT NULL,
      occurred_at TEXT NOT NULL,
      task_id TEXT NOT NULL,
      workflow_run_id TEXT,
      step_run_id TEXT,
      execution_id TEXT,
      payload_json TEXT NOT NULL,
      schema_version TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS artifact_notes (
      note_id TEXT PRIMARY KEY,
      artifact_id TEXT NOT NULL,
      author TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_updated ON tasks(updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_runs_task ON workflow_runs(task_id);
    CREATE INDEX IF NOT EXISTS idx_artifacts_subject ON artifacts(subject_id, type);
    CREATE INDEX IF NOT EXISTS idx_events_task ON events(task_id, occurred_at ASC);
    CREATE INDEX IF NOT EXISTS idx_artifact_notes_artifact ON artifact_notes(artifact_id, created_at DESC);
  `);

  return db;
}
