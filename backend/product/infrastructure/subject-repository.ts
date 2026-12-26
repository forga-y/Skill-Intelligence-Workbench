/**
 * SQLite Persistence for Skill Intelligence Product Domain (Projects, Domains, Subjects, Versions).
 */

import type Database from 'better-sqlite3';
import type {
  DomainEntity,
  ProjectEntity,
  ResearchSubject,
  SubjectFileEntry,
  SubjectVersion,
  SubjectWithVersions,
} from '../domain/subject.ts';

export class SqliteSubjectRepository {
  constructor(private readonly db: Database.Database) {
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS domains (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        description TEXT NOT NULL,
        problem_statements_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subjects (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        domain_id TEXT,
        slug TEXT NOT NULL,
        name TEXT NOT NULL,
        subject_type TEXT NOT NULL,
        description TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        latest_version_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS subject_versions (
        version_id TEXT PRIMARY KEY,
        subject_id TEXT NOT NULL,
        version_label TEXT NOT NULL,
        source_type TEXT NOT NULL,
        source_url TEXT NOT NULL,
        checksum TEXT NOT NULL,
        skill_markdown TEXT NOT NULL,
        files_json TEXT NOT NULL,
        imported_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_subject_versions_subject ON subject_versions(subject_id, imported_at DESC);
    `);

    // Idempotent column migration for existing SQLite files created before domain_id existed
    const subjectColumns = this.db.prepare('PRAGMA table_info(subjects)').all() as Array<{
      name: string;
    }>;
    if (!subjectColumns.some((col) => col.name === 'domain_id')) {
      this.db.exec('ALTER TABLE subjects ADD COLUMN domain_id TEXT');
    }
    this.db.exec('CREATE INDEX IF NOT EXISTS idx_subjects_domain ON subjects(domain_id)');
  }

  saveProject(project: ProjectEntity): void {
    this.db
      .prepare(
        `INSERT INTO projects (id, name, description, created_at)
         VALUES (@id, @name, @description, @createdAt)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description`,
      )
      .run(project);
  }

  listProjects(): ProjectEntity[] {
    const rows = this.db
      .prepare('SELECT * FROM projects ORDER BY created_at ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      description: String(r.description),
      createdAt: String(r.created_at),
    }));
  }

  saveDomain(domain: DomainEntity): void {
    this.db
      .prepare(
        `INSERT INTO domains (
          id, slug, name, description, problem_statements_json, created_at, updated_at
        ) VALUES (
          @id, @slug, @name, @description, @problemStatementsJson, @createdAt, @updatedAt
        )
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          description = excluded.description,
          problem_statements_json = excluded.problem_statements_json,
          updated_at = excluded.updated_at`,
      )
      .run({
        id: domain.id,
        slug: domain.slug,
        name: domain.name,
        description: domain.description,
        problemStatementsJson: JSON.stringify(domain.problemStatements),
        createdAt: domain.createdAt,
        updatedAt: domain.updatedAt,
      });
  }

  listDomains(): DomainEntity[] {
    const rows = this.db
      .prepare('SELECT * FROM domains ORDER BY updated_at DESC, created_at ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map(mapDomainRow);
  }

  findDomainById(domainId: string): DomainEntity | null {
    const row = this.db.prepare('SELECT * FROM domains WHERE id = ?').get(domainId) as
      | Record<string, unknown>
      | undefined;
    return row ? mapDomainRow(row) : null;
  }

  saveSubject(subject: ResearchSubject): void {
    this.db
      .prepare(
        `INSERT INTO subjects (
          id, project_id, domain_id, slug, name, subject_type, description,
          tags_json, latest_version_id, created_at, updated_at
        ) VALUES (
          @id, @projectId, @domainId, @slug, @name, @subjectType, @description,
          @tagsJson, @latestVersionId, @createdAt, @updatedAt
        )
        ON CONFLICT(id) DO UPDATE SET
          domain_id = excluded.domain_id,
          name = excluded.name,
          description = excluded.description,
          tags_json = excluded.tags_json,
          latest_version_id = excluded.latest_version_id,
          updated_at = excluded.updated_at`,
      )
      .run({
        id: subject.id,
        projectId: subject.projectId,
        domainId: subject.domainId ?? null,
        slug: subject.slug,
        name: subject.name,
        subjectType: subject.subjectType,
        description: subject.description,
        tagsJson: JSON.stringify(subject.tags),
        latestVersionId: subject.latestVersionId,
        createdAt: subject.createdAt,
        updatedAt: subject.updatedAt,
      });
  }

  updateSubjectDomain(subjectId: string, domainId: string | null): void {
    this.db
      .prepare('UPDATE subjects SET domain_id = ?, updated_at = ? WHERE id = ?')
      .run(domainId, new Date().toISOString(), subjectId);
  }

  saveVersion(version: SubjectVersion): void {
    this.db
      .prepare(
        `INSERT INTO subject_versions (
          version_id, subject_id, version_label, source_type, source_url,
          checksum, skill_markdown, files_json, imported_at
        ) VALUES (
          @versionId, @subjectId, @versionLabel, @sourceType, @sourceUrl,
          @checksum, @skillMarkdown, @filesJson, @importedAt
        )
        ON CONFLICT(version_id) DO NOTHING`,
      )
      .run({
        versionId: version.versionId,
        subjectId: version.subjectId,
        versionLabel: version.versionLabel,
        sourceType: version.sourceType,
        sourceUrl: version.sourceUrl,
        checksum: version.checksum,
        skillMarkdown: version.skillMarkdown,
        filesJson: JSON.stringify(version.files),
        importedAt: version.importedAt,
      });
  }

  listSubjects(): SubjectWithVersions[] {
    const rows = this.db
      .prepare('SELECT * FROM subjects ORDER BY updated_at DESC')
      .all() as Array<Record<string, unknown>>;

    return rows.map((row) => {
      const subject = mapSubjectRow(row);
      const versions = this.listVersions(subject.id);
      const latestVersion =
        versions.find((v) => v.versionId === subject.latestVersionId) ?? versions[0] ?? null;
      return { subject, versions, latestVersion };
    });
  }

  findSubjectWithVersions(subjectId: string): SubjectWithVersions | null {
    const row = this.db.prepare('SELECT * FROM subjects WHERE id = ?').get(subjectId) as
      | Record<string, unknown>
      | undefined;
    if (!row) return null;
    const subject = mapSubjectRow(row);
    const versions = this.listVersions(subject.id);
    const latestVersion =
      versions.find((v) => v.versionId === subject.latestVersionId) ?? versions[0] ?? null;
    return { subject, versions, latestVersion };
  }

  listVersions(subjectId: string): SubjectVersion[] {
    const rows = this.db
      .prepare('SELECT * FROM subject_versions WHERE subject_id = ? ORDER BY imported_at DESC')
      .all(subjectId) as Array<Record<string, unknown>>;
    return rows.map(mapVersionRow);
  }

  findVersion(versionId: string): SubjectVersion | null {
    const row = this.db
      .prepare('SELECT * FROM subject_versions WHERE version_id = ?')
      .get(versionId) as Record<string, unknown> | undefined;
    return row ? mapVersionRow(row) : null;
  }
}

function mapDomainRow(row: Record<string, unknown>): DomainEntity {
  return {
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: String(row.description),
    problemStatements: JSON.parse(String(row.problem_statements_json)) as string[],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapSubjectRow(row: Record<string, unknown>): ResearchSubject {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    domainId: row.domain_id ? String(row.domain_id) : null,
    slug: String(row.slug),
    name: String(row.name),
    subjectType: row.subject_type as ResearchSubject['subjectType'],
    description: String(row.description),
    tags: JSON.parse(String(row.tags_json)) as string[],
    latestVersionId: String(row.latest_version_id),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapVersionRow(row: Record<string, unknown>): SubjectVersion {
  return {
    versionId: String(row.version_id),
    subjectId: String(row.subject_id),
    versionLabel: String(row.version_label),
    sourceType: row.source_type as SubjectVersion['sourceType'],
    sourceUrl: String(row.source_url),
    checksum: String(row.checksum),
    skillMarkdown: String(row.skill_markdown),
    files: JSON.parse(String(row.files_json)) as SubjectFileEntry[],
    importedAt: String(row.imported_at),
  };
}
