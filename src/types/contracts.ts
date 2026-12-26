/**
 * Shared Frontend DTO Contracts for Skill Intelligence Workbench.
 */

export type TaskStatus =
  | 'PENDING'
  | 'QUEUED'
  | 'RUNNING'
  | 'WAITING_INPUT'
  | 'WAITING_APPROVAL'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export type StepStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'WAITING_INPUT'
  | 'WAITING_APPROVAL'
  | 'COMPLETED'
  | 'FAILED'
  | 'SKIPPED'
  | 'CANCELLED';

export type ArtifactLifecycleStatus =
  | 'DRAFT'
  | 'VALIDATED'
  | 'PUBLISHED'
  | 'SUPERSEDED'
  | 'ARCHIVED'
  | 'INVALIDATED';

export interface SubjectFileEntry {
  path: string;
  kind: 'manifest' | 'reference' | 'script' | 'asset' | 'doc';
  sizeBytes: number;
}

export interface SubjectVersionDTO {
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

export interface DomainDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  problemStatements: string[];
  subjectCount?: number;
  artifactCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ResearchSubjectDTO {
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

export interface SubjectBundleDTO {
  subject: ResearchSubjectDTO;
  versions: SubjectVersionDTO[];
  latestVersion: SubjectVersionDTO | null;
  artifactCount?: number;
  availableArtifactTypes?: string[];
}

export interface StepRunDTO {
  stepRunId: string;
  runId: string;
  nodeId: string;
  stageTitle: string;
  nodeType: 'FUNCTION' | 'TOOL' | 'AGENT' | 'HUMAN' | 'CONDITION';
  capabilityId: string | null;
  executorId: string | null;
  executorType: string | null;
  providerId: string | null;
  agentExecutionId: string | null;
  status: StepStatus;
  attempt: number;
  inputSnapshot: Record<string, unknown>;
  outputSnapshot: Record<string, unknown> | null;
  outputArtifactId: string | null;
  errorMessage: string | null;
  durationMs: number | null;
  startedAt: string | null;
  completedAt: string | null;
}

export interface WorkflowRunDTO {
  runId: string;
  taskId: string;
  workflowId: string;
  workflowVersion: string;
  status: TaskStatus;
  inputSnapshot: Record<string, unknown>;
  contextState: Record<string, unknown>;
  checkpointNodeId: string | null;
  steps: StepRunDTO[];
  errorSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskDTO {
  id: string;
  projectId: string;
  taskType: string;
  title: string;
  status: TaskStatus;
  workflowId: string;
  workflowVersion: string;
  activeRunId: string | null;
  subjectIds: string[];
  inputArtifactIds: string[];
  outputArtifactIds: string[];
  config: Record<string, unknown>;
  errorSummary: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ArtifactDTO {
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

export interface ArtifactNoteDTO {
  noteId: string;
  artifactId: string;
  author: string;
  content: string;
  createdAt: string;
}

export interface ArtifactSchemaDTO {
  artifactType: string;
  schemaVersion: string;
  title: string;
  titleZh: string;
  description: string;
  descriptionZh: string;
  requiredFields: string[];
  properties: Record<
    string,
    {
      type: string;
      description: string;
      itemType?: string;
    }
  >;
}

export interface DomainEventDTO {
  eventId: string;
  eventType: string;
  occurredAt: string;
  taskId: string;
  workflowRunId: string | null;
  stepRunId: string | null;
  executionId: string | null;
  payload: Record<string, unknown>;
  schemaVersion: string;
}

export interface InjectedSkillRefDTO {
  skillId: string;
  version: string;
  checksum: string;
}

export interface AgentExecutionDTO {
  executionId: string;
  taskId: string;
  runId: string;
  stepRunId: string;
  capabilityId: string | null;
  executorId: string | null;
  providerId: string;
  model: string;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  injectedSkills: InjectedSkillRefDTO[];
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

export interface ToolCallDTO {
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

export interface SkillInvocationDTO {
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

export interface SkillUsageStatDTO {
  skillId: string;
  version: string;
  checksum: string;
  injectionCount: number;
  lastInvokedAt: string | null;
  capabilities: string[];
}

export interface TaskDetailDTO {
  task: TaskDTO;
  runs: WorkflowRunDTO[];
  activeRun: WorkflowRunDTO | null;
  artifacts: ArtifactDTO[];
  events: DomainEventDTO[];
  agentExecutions: AgentExecutionDTO[];
  toolCalls: ToolCallDTO[];
  skillInvocations: SkillInvocationDTO[];
}

export interface CapabilityDefinitionDTO {
  capabilityId: string;
  name: string;
  description: string;
  domain: string;
  implementations: Array<{
    executorId: string;
    executorType: string;
    label: string;
    description: string;
  }>;
  defaultExecutorId: string;
  qualityChecks: string[];
  tags: string[];
  status: string;
}

export interface WorkflowNodeDTO {
  nodeId: string;
  stageTitle: string;
  stageDescription: string;
  nodeType: string;
  capabilityId?: string;
  dependencies: string[];
  inputMapping?: Record<string, string>;
  outputArtifactType?: string;
  allowSkip?: boolean;
  failurePolicy?: string;
}

export interface WorkflowDefinitionDTO {
  workflowId: string;
  version: string;
  name: string;
  description: string;
  entryModule: string;
  runCount?: number;
  nodes: WorkflowNodeDTO[];
}

export interface LoadedSkillPackageDTO {
  skillId: string;
  name: string;
  version: string;
  domain: string;
  description: string;
  allowedTools: string[];
  checksum: string;
  markdownContent: string;
  resources: Array<{
    relativePath: string;
    kind: 'manifest' | 'reference' | 'script' | 'asset';
    sizeBytes: number;
  }>;
  hasUntrustedScripts: boolean;
  sourcePath: string;
  loadedAt: string;
}

export interface ToolWithAuditDTO {
  toolId: string;
  name: string;
  category: string;
  description: string;
  permissionScope: string;
  idempotent: boolean;
  timeoutMs: number;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  invocationCount: number;
  lastInvokedAt: string | null;
}

export interface ObservabilitySnapshotDTO {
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
  agentExecutions: AgentExecutionDTO[];
  toolCalls: ToolCallDTO[];
  skillUsage: SkillUsageStatDTO[];
  skillInvocations: SkillInvocationDTO[];
  recentTelemetry: Array<{
    id: string;
    eventName: string;
    category: string;
    properties: Record<string, unknown>;
    occurredAt: string;
  }>;
  eventCountsByName: Array<{ eventName: string; count: number }>;
}
