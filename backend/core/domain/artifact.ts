/**
 * Core Artifact Domain — Versioned, Provenance-Tracked Output Assets.
 */

export enum ArtifactLifecycleStatus {
  DRAFT = 'DRAFT',
  VALIDATED = 'VALIDATED',
  PUBLISHED = 'PUBLISHED',
  SUPERSEDED = 'SUPERSEDED',
  ARCHIVED = 'ARCHIVED',
  INVALIDATED = 'INVALIDATED',
}

export interface ArtifactEntity {
  id: string;
  projectId: string;
  type: string;
  schemaVersion: string;
  name: string;
  summary: string;
  content: Record<string, unknown>;
  checksum: string;
  version: number;
  lifecycleStatus: ArtifactLifecycleStatus;
  sourceType: 'FUNCTION' | 'AGENT' | 'HUMAN' | 'SYSTEM';
  sourceRef: string;
  subjectId: string | null;
  subjectVersionId: string | null;
  producerTaskId: string | null;
  producerRunId: string | null;
  producerStepRunId: string | null;
  capabilityId: string | null;
  executorId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ArtifactNote {
  noteId: string;
  artifactId: string;
  author: string;
  content: string;
  createdAt: string;
}
