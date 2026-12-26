/**
 * Skill Intelligence Product Domain — ResearchSubject, SubjectVersion, and Project.
 */

export interface SubjectFileEntry {
  path: string;
  kind: 'manifest' | 'reference' | 'script' | 'asset' | 'doc';
  sizeBytes: number;
  content?: string;
}

export interface SubjectVersion {
  versionId: string;
  subjectId: string;
  versionLabel: string;
  sourceType: 'git' | 'upload' | 'builtin';
  sourceUrl: string;
  checksum: string;
  skillMarkdown: string;
  files: SubjectFileEntry[];
  importedAt: string;
}

export interface DomainEntity {
  id: string;
  slug: string;
  name: string;
  description: string;
  problemStatements: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ResearchSubject {
  id: string;
  projectId: string;
  domainId: string | null;
  slug: string;
  name: string;
  subjectType: 'skill_package' | 'repository';
  description: string;
  tags: string[];
  latestVersionId: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubjectWithVersions {
  subject: ResearchSubject;
  versions: SubjectVersion[];
  latestVersion: SubjectVersion | null;
}

export interface ProjectEntity {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}
