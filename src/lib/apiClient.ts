/**
 * Typed REST & SSE Client for Skill Intelligence Backend.
 */

import type {
  ArtifactDTO,
  ArtifactLifecycleStatus,
  ArtifactNoteDTO,
  ArtifactSchemaDTO,
  CapabilityDefinitionDTO,
  DomainDTO,
  DomainEventDTO,
  LoadedSkillPackageDTO,
  ObservabilitySnapshotDTO,
  SubjectBundleDTO,
  TaskDTO,
  TaskDetailDTO,
  ToolWithAuditDTO,
  WorkflowDefinitionDTO,
} from '../types/contracts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & {
    error?: { code?: string; message?: string };
  };

  if (!res.ok) {
    throw new Error(data.error?.message || `Request failed (${res.status})`);
  }
  return data;
}

export const apiClient = {
  listDomains: () => requestJson<{ domains: DomainDTO[] }>('/api/domains'),

  createDomain: (payload: {
    name: string;
    description: string;
    problemStatements: string[];
  }) =>
    requestJson<{ domain: DomainDTO }>('/api/domains', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listSchemas: () => requestJson<{ schemas: ArtifactSchemaDTO[] }>('/api/schemas'),

  listSubjects: () => requestJson<{ subjects: SubjectBundleDTO[] }>('/api/subjects'),

  assignSubjectDomain: (subjectId: string, domainId: string | null) =>
    requestJson<SubjectBundleDTO>(
      `/api/subjects/${encodeURIComponent(subjectId)}/domain`,
      {
        method: 'PATCH',
        body: JSON.stringify({ domainId }),
      },
    ),

  importSubject: (payload: {
    name?: string;
    description?: string;
    versionLabel?: string;
    sourceUrl?: string;
    tags?: string[];
    skillMarkdown: string;
    subjectId?: string;
    domainId?: string | null;
  }) =>
    requestJson<SubjectBundleDTO>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listCapabilities: () =>
    requestJson<{ capabilities: CapabilityDefinitionDTO[] }>('/api/capabilities'),

  listSkills: () => requestJson<{ skills: LoadedSkillPackageDTO[] }>('/api/skills'),

  reloadSkills: () =>
    requestJson<{ skills: LoadedSkillPackageDTO[] }>('/api/skills/reload', {
      method: 'POST',
    }),

  registerSkill: (payload: {
    skillId: string;
    version: string;
    domain: string;
    description: string;
    allowedTools: string[];
    bodyMarkdown: string;
  }) =>
    requestJson<{ skill: LoadedSkillPackageDTO }>('/api/skills', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listTools: () => requestJson<{ tools: ToolWithAuditDTO[] }>('/api/tools'),

  listWorkflows: () =>
    requestJson<{ workflows: WorkflowDefinitionDTO[] }>('/api/workflows'),

  getTelemetry: () => requestJson<ObservabilitySnapshotDTO>('/api/telemetry'),

  trackTelemetry: (payload: {
    eventName: string;
    category: 'navigation' | 'workflow' | 'governance' | 'artifact';
    properties?: Record<string, unknown>;
  }) =>
    requestJson('/api/telemetry', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listTasks: (status?: string) =>
    requestJson<{ tasks: TaskDTO[] }>(
      status ? `/api/tasks?status=${encodeURIComponent(status)}` : '/api/tasks',
    ),

  createTask: (payload: {
    title: string;
    workflowId: string;
    workflowVersion?: string;
    subjectIds: string[];
    inputArtifactIds?: string[];
    input?: Record<string, unknown>;
    executorOverrides?: Record<string, string>;
  }) =>
    requestJson<{ task: TaskDTO }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getTaskDetail: (taskId: string) =>
    requestJson<TaskDetailDTO>(`/api/tasks/${encodeURIComponent(taskId)}`),

  submitDecision: (
    taskId: string,
    nodeId: string,
    decision: 'APPROVE' | 'REJECT' | 'SUBMIT_INPUT',
    note?: string,
  ) =>
    requestJson<TaskDetailDTO>(`/api/tasks/${encodeURIComponent(taskId)}/decisions`, {
      method: 'POST',
      body: JSON.stringify({ nodeId, decision, note }),
    }),

  retryStep: (taskId: string, stepId: string) =>
    requestJson<TaskDetailDTO>(
      `/api/tasks/${encodeURIComponent(taskId)}/steps/${encodeURIComponent(stepId)}/retry`,
      { method: 'POST' },
    ),

  skipStep: (taskId: string, stepId: string) =>
    requestJson<TaskDetailDTO>(
      `/api/tasks/${encodeURIComponent(taskId)}/steps/${encodeURIComponent(stepId)}/skip`,
      { method: 'POST' },
    ),

  cancelTask: (taskId: string) =>
    requestJson<TaskDetailDTO>(`/api/tasks/${encodeURIComponent(taskId)}/cancel`, {
      method: 'POST',
    }),

  listArtifacts: (params?: { type?: string; subjectId?: string }) => {
    const search = new URLSearchParams();
    if (params?.type) search.set('type', params.type);
    if (params?.subjectId) search.set('subjectId', params.subjectId);
    const qs = search.toString();
    return requestJson<{ artifacts: ArtifactDTO[] }>(qs ? `/api/artifacts?${qs}` : '/api/artifacts');
  },

  updateArtifactStatus: (artifactId: string, status: ArtifactLifecycleStatus) =>
    requestJson<{ artifact: ArtifactDTO }>(
      `/api/artifacts/${encodeURIComponent(artifactId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
    ),

  listArtifactNotes: (artifactId: string) =>
    requestJson<{ notes: ArtifactNoteDTO[] }>(
      `/api/artifacts/${encodeURIComponent(artifactId)}/notes`,
    ),

  addArtifactNote: (artifactId: string, payload: { author?: string; content: string }) =>
    requestJson<{ note: ArtifactNoteDTO; notes: ArtifactNoteDTO[] }>(
      `/api/artifacts/${encodeURIComponent(artifactId)}/notes`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  subscribeEvents: (onEvent: (event: DomainEventDTO) => void): (() => void) => {
    const source = new EventSource('/api/events/stream');
    source.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as DomainEventDTO;
        onEvent(parsed);
      } catch {
        // Ignore malformed frames
      }
    };
    return () => {
      source.close();
    };
  },
};
