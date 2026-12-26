/**
 * Initial Seed Data for Skill Intelligence Workbench.
 * Seeds a realistic workspace with 3 real ResearchSubjects, immutable SubjectVersions,
 * and 1 completed Research Task with validated Artifacts ready for immediate inspection and reuse.
 */

import { createHash } from 'node:crypto';
import type {
  ArtifactRepository,
  EventRepository,
  TaskRepository,
  WorkflowRunRepository,
} from '../core/contracts/repositories.ts';
import type { SqliteTraceRepository } from '../core/infrastructure/sqlite/trace-repository.ts';
import type { FileSystemSkillRegistry } from '../core/skills/skill-registry.ts';
import { ArtifactLifecycleStatus } from '../core/domain/artifact.ts';
import { TaskStatus } from '../core/domain/task.ts';
import { NodeType, RunStatus, StepStatus } from '../core/domain/workflow.ts';
import type { SqliteSubjectRepository } from './infrastructure/subject-repository.ts';

function checksumOf(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

const FRONTEND_DESIGN_MD = `---
name: frontend-design
description: Universal design constitution and domain-specific architectural guidelines for building production-grade frontend web applications.
---

# Universal Frontend Design Constitution

## 1. Domain-Native Aesthetics & Anti-Slop Bans
- Zero-Pill & Metadata Discipline: Render static metadata as unboxed text with typographic separators.
- Single-Elevation Depth: Maximum 1 level of card elevation per screen.
- 60-30-10 Color Distribution: 60% neutral canvas, 30% structural surfaces, 10% accent budget.

## 2. Top Bar Contract
Every top navigation bar follows a strict one-row, three-zone contract: Brand Wordmark — 4-5 Concise Nav Links — 1 Primary Action.

## 3. High-Fidelity Image Asset Generation
- Never use fragile external URLs.
- Batch generate_image calls in a single turn with explicit AspectRatio.

## 4. Mandatory Domain Reference Routing
Read the corresponding reference file in references/ before modifying any frontend code.`;

const GEMINI_API_MD = `---
name: gemini-api
description: Model selection guidance and coding patterns for the @google/genai TypeScript SDK using the Interactions API.
---

# Gemini API Guidance

## 1. @google/genai Models
- Basic Text Tasks: gemini-4-hydrogen
- Complex Text Tasks: gemini-4-neon
- Deep Reasoning Tasks: gemini-4-carbon
- Calibrated Classification & Rubrics: gemini-decision-2

## 2. Server-Side API Patterns
- Always invoke @google/genai from server-side routes using ai.interactions.create().
- Never expose GEMINI_API_KEY in client bundles.
- Pass User-Agent: aistudio-build in httpOptions.
- Use response_format for structured JSON outputs.`;

const FIREBASE_RPC_MD = `---
name: firebase-integration-rpc
description: Integrates Firebase Firestore and Auth into applications, generates secure rules, and enforces role-based access control.
---

# Firebase Integration & Security Rules

## 1. Provisioning Workflow
- Design firebase-blueprint.json before provisioning.
- Confirm user acceptance before executing ProvisionFirebase RPC.

## 2. Security Rules Hardening
- Enforce request.auth != null on all protected collections.
- Validate schema fields and ownership invariants in firestore.rules.
- Never allow unauthenticated wildcard writes.`;

export function seedInitialWorkspace(deps: {
  subjectRepository: SqliteSubjectRepository;
  taskRepository: TaskRepository;
  runRepository: WorkflowRunRepository;
  artifactRepository: ArtifactRepository;
  eventRepository: EventRepository;
  traceRepository?: SqliteTraceRepository;
  skillRegistry?: FileSystemSkillRegistry;
  recordToolUsage?: (toolId: string) => void;
}): void {
  const now = new Date().toISOString();
  seedDomainsAndBackfill(deps.subjectRepository, now);

  const existingSubjects = deps.subjectRepository.listSubjects();
  if (existingSubjects.length > 0) {
    if (
      deps.traceRepository &&
      deps.traceRepository.countAgentExecutions() === 0 &&
      deps.taskRepository.findById('tsk_seed_fd_01')
    ) {
      seedBaselineTraces(deps.traceRepository, deps.skillRegistry, now);
    }
    return;
  }

  const projectId = 'proj_skill_lab';

  deps.subjectRepository.saveProject({
    id: projectId,
    name: 'Core Skill Ecosystem Research',
    description: 'Primary research workspace evaluating architecture, capabilities, and security boundaries across foundational skills.',
    createdAt: now,
  });

  // 1. Subject: frontend-design
  deps.subjectRepository.saveSubject({
    id: 'subj_frontend_design',
    projectId,
    domainId: 'dom_frontend_ui',
    slug: 'frontend-design',
    name: 'frontend-design',
    subjectType: 'skill_package',
    description: 'Universal design constitution enforcing typography, 60-30-10 color balance, and domain reference routing.',
    tags: ['design-system', 'ui-architecture', 'reference-routed'],
    latestVersionId: 'ver_fd_v1',
    createdAt: now,
    updatedAt: now,
  });
  deps.subjectRepository.saveVersion({
    versionId: 'ver_fd_v1',
    subjectId: 'subj_frontend_design',
    versionLabel: 'v1.4.0',
    sourceType: 'builtin',
    sourceUrl: 'skills://system_skills/frontend_design',
    checksum: checksumOf(FRONTEND_DESIGN_MD),
    skillMarkdown: FRONTEND_DESIGN_MD,
    files: [
      { path: 'SKILL.md', kind: 'manifest', sizeBytes: FRONTEND_DESIGN_MD.length },
      { path: 'references/1_ecommerce_retail.md', kind: 'reference', sizeBytes: 4200 },
      { path: 'references/3_saas_dashboard.md', kind: 'reference', sizeBytes: 5651 },
      { path: 'references/8_science_space_biotech.md', kind: 'reference', sizeBytes: 4890 },
    ],
    importedAt: now,
  });

  // 2. Subject: gemini-api
  deps.subjectRepository.saveSubject({
    id: 'subj_gemini_api',
    projectId,
    domainId: 'dom_agent_sdk',
    slug: 'gemini-api',
    name: 'gemini-api',
    subjectType: 'skill_package',
    description: 'Model catalog and Interactions API integration contract for @google/genai TypeScript SDK.',
    tags: ['sdk-contract', 'server-side', 'structured-json'],
    latestVersionId: 'ver_ga_v1',
    createdAt: now,
    updatedAt: now,
  });
  deps.subjectRepository.saveVersion({
    versionId: 'ver_ga_v1',
    subjectId: 'subj_gemini_api',
    versionLabel: 'v2.4.0',
    sourceType: 'builtin',
    sourceUrl: 'skills://system_skills/gemini_api',
    checksum: checksumOf(GEMINI_API_MD),
    skillMarkdown: GEMINI_API_MD,
    files: [
      { path: 'SKILL.md', kind: 'manifest', sizeBytes: GEMINI_API_MD.length },
      { path: 'references/tools_and_grounding.md', kind: 'reference', sizeBytes: 8120 },
      { path: 'references/image_video_music.md', kind: 'reference', sizeBytes: 7430 },
    ],
    importedAt: now,
  });

  // 3. Subject: firebase-integration-rpc
  deps.subjectRepository.saveSubject({
    id: 'subj_firebase_rpc',
    projectId,
    domainId: 'dom_cloud_security',
    slug: 'firebase-integration-rpc',
    name: 'firebase-integration-rpc',
    subjectType: 'skill_package',
    description: 'Schema blueprint, Firestore rules hardening, and RPC provisioning protocol for Firebase.',
    tags: ['persistence', 'rbac', 'security-rules'],
    latestVersionId: 'ver_fb_v1',
    createdAt: now,
    updatedAt: now,
  });
  deps.subjectRepository.saveVersion({
    versionId: 'ver_fb_v1',
    subjectId: 'subj_firebase_rpc',
    versionLabel: 'v1.2.0',
    sourceType: 'builtin',
    sourceUrl: 'skills://system_skills/firebase-integration-rpc',
    checksum: checksumOf(FIREBASE_RPC_MD),
    skillMarkdown: FIREBASE_RPC_MD,
    files: [
      { path: 'SKILL.md', kind: 'manifest', sizeBytes: FIREBASE_RPC_MD.length },
      { path: 'scripts/validate-rules.sh', kind: 'script', sizeBytes: 940 },
    ],
    importedAt: now,
  });

  // Seed one completed baseline Research Task + validated Artifacts for frontend-design
  // so Artifacts, Compare (reusing existing artifacts!), and Create work immediately.
  const taskId = 'tsk_seed_fd_01';
  const runId = 'run_seed_fd_01';

  deps.artifactRepository.save({
    id: 'art_seed_fd_inv',
    projectId,
    type: 'FileInventory',
    schemaVersion: '1.0',
    name: 'frontend-design — File Inventory',
    summary: '4 files indexed from v1.4.0 (1 manifest, 3 domain references)',
    content: {
      subjectId: 'subj_frontend_design',
      subjectName: 'frontend-design',
      versionLabel: 'v1.4.0',
      hasFrontmatter: true,
      totalFiles: 4,
      filesByKind: { manifest: 1, reference: 3 },
    },
    checksum: 'a81d90c3f21b4012',
    version: 1,
    lifecycleStatus: ArtifactLifecycleStatus.VALIDATED,
    sourceType: 'FUNCTION',
    sourceRef: 'static-repository-inspector',
    subjectId: 'subj_frontend_design',
    subjectVersionId: 'ver_fd_v1',
    producerTaskId: taskId,
    producerRunId: runId,
    producerStepRunId: 'step_seed_01',
    capabilityId: 'repository.inspect',
    executorId: 'static-repository-inspector',
    metadata: {},
    createdAt: now,
  });

  deps.artifactRepository.save({
    id: 'art_seed_fd_str',
    projectId,
    type: 'SkillStructureReport',
    schemaVersion: '1.0',
    name: 'frontend-design — Structure Report',
    summary: '4 instruction sections, 3 references, 0 scripts. Clean reference-routing layout.',
    content: {
      subjectId: 'subj_frontend_design',
      facts: [
        'Frontmatter present: true',
        'Declared skill name: frontend-design',
        'Reference files: 3, Script files: 0',
      ],
      sections: [
        { level: 2, title: '1. Domain-Native Aesthetics & Anti-Slop Bans', lineCount: 6 },
        { level: 2, title: '2. Top Bar Contract', lineCount: 3 },
        { level: 2, title: '3. High-Fidelity Image Asset Generation', lineCount: 4 },
        { level: 2, title: '4. Mandatory Domain Reference Routing', lineCount: 2 },
      ],
      securityFindings: [],
      uncertainties: [],
    },
    checksum: 'b92e11a7c4d03819',
    version: 1,
    lifecycleStatus: ArtifactLifecycleStatus.VALIDATED,
    sourceType: 'FUNCTION',
    sourceRef: 'static-structure-analyzer',
    subjectId: 'subj_frontend_design',
    subjectVersionId: 'ver_fd_v1',
    producerTaskId: taskId,
    producerRunId: runId,
    producerStepRunId: 'step_seed_02',
    capabilityId: 'skill.structure.analyze',
    executorId: 'static-structure-analyzer',
    metadata: {},
    createdAt: now,
  });

  deps.artifactRepository.save({
    id: 'art_seed_fd_cap',
    projectId,
    type: 'SkillCapabilityModel',
    schemaVersion: '1.0',
    name: 'frontend-design — Capability Model',
    summary: 'Identified 3 reusable capability units: design constitution checks, domain routing, and batch media asset protocol.',
    content: {
      capabilities: [
        {
          capabilityId: 'design.constitution.enforce',
          purpose: 'Enforce zero-pill, typography, and 60-30-10 color constraints',
          suggestedExecutorType: 'function',
          reusable: true,
        },
        {
          capabilityId: 'design.domain_reference.route',
          purpose: 'Select mandatory domain-specific style guide prior to UI generation',
          suggestedExecutorType: 'agent',
          reusable: true,
        },
        {
          capabilityId: 'media.batch_asset.generate',
          purpose: 'Coordinate single-turn image generation with aspect-ratio contracts',
          suggestedExecutorType: 'tool',
          reusable: true,
        },
      ],
      toolDependencies: ['view_file', 'generate_image'],
      orchestrationCoupling: 'Low — instructions declare rules and routing triggers without hardcoding workflow engine state.',
      facts: [
        'Explicitly routes domain references via references/ directory',
        'Constrains generate_image to single parallel batch',
      ],
      inferredConclusions: [
        'Well-suited for decomposition into independent static lint checks plus agent routing',
      ],
    },
    checksum: 'c74f02d8a1129e44',
    version: 1,
    lifecycleStatus: ArtifactLifecycleStatus.PUBLISHED,
    sourceType: 'AGENT',
    sourceRef: 'gemini-interactions:gemini-4-hydrogen',
    subjectId: 'subj_frontend_design',
    subjectVersionId: 'ver_fd_v1',
    producerTaskId: taskId,
    producerRunId: runId,
    producerStepRunId: 'step_seed_03',
    capabilityId: 'skill.capability.extract',
    executorId: 'agent-capability-extractor',
    metadata: {},
    createdAt: now,
  });

  deps.taskRepository.save({
    id: taskId,
    projectId,
    taskType: 'skill.research.full',
    title: 'Baseline Research: frontend-design',
    status: TaskStatus.COMPLETED,
    workflowId: 'skill.research.full',
    workflowVersion: '1.0',
    activeRunId: runId,
    subjectIds: ['subj_frontend_design'],
    inputArtifactIds: [],
    outputArtifactIds: ['art_seed_fd_inv', 'art_seed_fd_str', 'art_seed_fd_cap'],
    config: {},
    errorSummary: null,
    createdAt: now,
    updatedAt: now,
  });

  deps.runRepository.save({
    runId,
    taskId,
    workflowId: 'skill.research.full',
    workflowVersion: '1.0',
    status: RunStatus.COMPLETED,
    inputSnapshot: { subjectId: 'subj_frontend_design' },
    contextState: {
      artifactIds: ['art_seed_fd_inv', 'art_seed_fd_str', 'art_seed_fd_cap'],
    },
    checkpointNodeId: null,
    errorSummary: null,
    createdAt: now,
    updatedAt: now,
    steps: [
      {
        stepRunId: 'step_seed_01',
        runId,
        nodeId: 'inspect_source',
        stageTitle: 'Source & File Inventory',
        nodeType: NodeType.FUNCTION,
        capabilityId: 'repository.inspect',
        executorId: 'static-repository-inspector',
        executorType: 'function',
        providerId: null,
        agentExecutionId: null,
        status: StepStatus.COMPLETED,
        attempt: 1,
        inputSnapshot: { subjectId: 'subj_frontend_design' },
        outputSnapshot: { totalFiles: 4 },
        outputArtifactId: 'art_seed_fd_inv',
        errorMessage: null,
        durationMs: 14,
        startedAt: now,
        completedAt: now,
      },
      {
        stepRunId: 'step_seed_02',
        runId,
        nodeId: 'analyze_structure',
        stageTitle: 'Structure & Boundary Analysis',
        nodeType: NodeType.FUNCTION,
        capabilityId: 'skill.structure.analyze',
        executorId: 'static-structure-analyzer',
        executorType: 'function',
        providerId: null,
        agentExecutionId: null,
        status: StepStatus.COMPLETED,
        attempt: 1,
        inputSnapshot: { subjectId: 'subj_frontend_design' },
        outputSnapshot: { sectionsCount: 4 },
        outputArtifactId: 'art_seed_fd_str',
        errorMessage: null,
        durationMs: 19,
        startedAt: now,
        completedAt: now,
      },
      {
        stepRunId: 'step_seed_03',
        runId,
        nodeId: 'extract_capabilities',
        stageTitle: 'Capability Decomposition',
        nodeType: NodeType.AGENT,
        capabilityId: 'skill.capability.extract',
        executorId: 'agent-capability-extractor',
        executorType: 'agent',
        providerId: 'gemini-interactions',
        agentExecutionId: 'exec_seed_01',
        status: StepStatus.COMPLETED,
        attempt: 1,
        inputSnapshot: { subjectId: 'subj_frontend_design' },
        outputSnapshot: { capabilityCount: 3 },
        outputArtifactId: 'art_seed_fd_cap',
        errorMessage: null,
        durationMs: 820,
        startedAt: now,
        completedAt: now,
      },
    ],
  });

  deps.eventRepository.append({
    eventId: 'evt_seed_01',
    eventType: 'workflow.completed',
    occurredAt: now,
    taskId,
    workflowRunId: runId,
    stepRunId: null,
    executionId: null,
    payload: { artifactCount: 3 },
    schemaVersion: '1.0',
  });

  if (deps.recordToolUsage) {
    deps.recordToolUsage('repo.snapshot.read');
    deps.recordToolUsage('repo.snapshot.read');
    deps.recordToolUsage('markdown.ast.parse');
    deps.recordToolUsage('markdown.ast.parse');
    deps.recordToolUsage('security.boundary.scan');
    deps.recordToolUsage('gemini.structured.invoke');
  }

  if (deps.traceRepository) {
    seedBaselineTraces(deps.traceRepository, deps.skillRegistry, now);
  }
}

function seedBaselineTraces(
  traceRepository: SqliteTraceRepository,
  skillRegistry: FileSystemSkillRegistry | undefined,
  now: string,
): void {
  const taskId = 'tsk_seed_fd_01';
  const runId = 'run_seed_fd_01';
  const capSkill = skillRegistry?.get('capability-decomposition');

  traceRepository.recordToolCall({
    callId: 'call_seed_01',
    taskId,
    runId,
    stepRunId: 'step_seed_01',
    agentExecutionId: null,
    toolId: 'repo.snapshot.read',
    permissionScope: 'READ_ONLY',
    status: 'COMPLETED',
    inputSummary: 'subjectId=subj_frontend_design (v1.4.0)',
    outputSummary: '4 files indexed from snapshot',
    durationMs: 6,
    invokedAt: now,
  });

  traceRepository.recordToolCall({
    callId: 'call_seed_02',
    taskId,
    runId,
    stepRunId: 'step_seed_01',
    agentExecutionId: null,
    toolId: 'markdown.ast.parse',
    permissionScope: 'SANDBOXED_PARSE',
    status: 'COMPLETED',
    inputSummary: 'SKILL.md (1,042 chars)',
    outputSummary: 'Frontmatter present=true, 4 sections parsed',
    durationMs: 8,
    invokedAt: now,
  });

  traceRepository.recordToolCall({
    callId: 'call_seed_03',
    taskId,
    runId,
    stepRunId: 'step_seed_02',
    agentExecutionId: null,
    toolId: 'repo.snapshot.read',
    permissionScope: 'READ_ONLY',
    status: 'COMPLETED',
    inputSummary: 'subjectId=subj_frontend_design',
    outputSummary: 'Loaded manifest + 3 reference paths',
    durationMs: 5,
    invokedAt: now,
  });

  traceRepository.recordToolCall({
    callId: 'call_seed_04',
    taskId,
    runId,
    stepRunId: 'step_seed_02',
    agentExecutionId: null,
    toolId: 'markdown.ast.parse',
    permissionScope: 'SANDBOXED_PARSE',
    status: 'COMPLETED',
    inputSummary: 'Extract heading hierarchy',
    outputSummary: '4 instruction headings extracted',
    durationMs: 7,
    invokedAt: now,
  });

  traceRepository.recordToolCall({
    callId: 'call_seed_05',
    taskId,
    runId,
    stepRunId: 'step_seed_02',
    agentExecutionId: null,
    toolId: 'security.boundary.scan',
    permissionScope: 'SANDBOXED_PARSE',
    status: 'COMPLETED',
    inputSummary: 'Scan scripts & secret patterns',
    outputSummary: '0 scripts, 0 security findings',
    durationMs: 7,
    invokedAt: now,
  });

  traceRepository.recordSkillInvocation({
    invocationId: 'skinv_seed_01',
    taskId,
    runId,
    stepRunId: 'step_seed_03',
    capabilityId: 'skill.capability.extract',
    skillId: capSkill?.skillId ?? 'capability-decomposition',
    version: capSkill?.version ?? '1.0.0',
    checksum: capSkill?.checksum ?? 'baseline0001',
    invokedAt: now,
  });

  traceRepository.recordToolCall({
    callId: 'call_seed_06',
    taskId,
    runId,
    stepRunId: 'step_seed_03',
    agentExecutionId: 'exec_seed_01',
    toolId: 'gemini.structured.invoke',
    permissionScope: 'EXTERNAL_MODEL_API',
    status: 'COMPLETED',
    inputSummary: 'capability=skill.capability.extract · schema=SkillCapabilityModel',
    outputSummary: 'Returned 3 reusable capabilities + 2 tool dependencies',
    durationMs: 820,
    invokedAt: now,
  });

  traceRepository.saveAgentExecution({
    executionId: 'exec_seed_01',
    taskId,
    runId,
    stepRunId: 'step_seed_03',
    capabilityId: 'skill.capability.extract',
    executorId: 'agent-capability-extractor',
    providerId: 'gemini-interactions',
    model: 'gemini-4-hydrogen',
    status: 'COMPLETED',
    injectedSkills: [
      {
        skillId: capSkill?.skillId ?? 'capability-decomposition',
        version: capSkill?.version ?? '1.0.0',
        checksum: capSkill?.checksum ?? 'baseline0001',
      },
    ],
    systemInstruction:
      'You are an AI Systems Architect. Decompose the Skill into semantic Capabilities (describing WHAT is achieved), concrete Tool dependencies, and assess whether workflow orchestration is improperly mixed into the Skill.',
    promptPreview:
      'Subject: frontend-design\n\nSKILL.md:\n# Universal Frontend Design Constitution\n## 1. Domain-Native Aesthetics & Anti-Slop Bans\n## 2. Top Bar Contract\n## 3. High-Fidelity Image Asset Generation\n## 4. Mandatory Domain Reference Routing',
    outputSchema: {
      type: 'object',
      required: ['capabilities', 'toolDependencies', 'orchestrationCoupling'],
    },
    outputPreview: JSON.stringify(
      {
        capabilities: [
          'design.constitution.enforce',
          'design.domain_reference.route',
          'media.batch_asset.generate',
        ],
        toolDependencies: ['view_file', 'generate_image'],
        orchestrationCoupling: 'Low — instructions declare rules without hardcoding engine state.',
      },
      null,
      2,
    ),
    errorMessage: null,
    durationMs: 820,
    inputTokens: null,
    outputTokens: null,
    startedAt: now,
    completedAt: now,
  });
}

function seedDomainsAndBackfill(
  subjectRepository: SqliteSubjectRepository,
  now: string,
): void {
  const existingDomains = subjectRepository.listDomains();
  if (existingDomains.length === 0) {
    subjectRepository.saveDomain({
      id: 'dom_frontend_ui',
      slug: 'frontend-architecture',
      name: 'Frontend Architecture & Design Systems',
      description:
        'Design constitutions, layout systems, typographic hierarchy, and domain-routed UI engineering skills.',
      problemStatements: [
        'Enforce consistent visual identity and eliminate generic AI UI patterns',
        'Decouple design rules into domain-specific reference modules',
        'Validate asset pipelines and responsive workbench constraints',
      ],
      createdAt: now,
      updatedAt: now,
    });

    subjectRepository.saveDomain({
      id: 'dom_agent_sdk',
      slug: 'llm-sdk-agents',
      name: 'LLM SDK & Structured Agent Integration',
      description:
        'Model selection contracts, server-side proxy patterns, structured JSON schemas, and agent tool boundaries.',
      problemStatements: [
        'Standardize structured JSON output contracts across agent executions',
        'Enforce server-side API key isolation and retry policies',
        'Prevent orchestration leakage into declarative Skill instructions',
      ],
      createdAt: now,
      updatedAt: now,
    });

    subjectRepository.saveDomain({
      id: 'dom_cloud_security',
      slug: 'cloud-persistence-security',
      name: 'Cloud Persistence & Security Governance',
      description:
        'Database blueprints, access-control rules, secret isolation, and deployment verification skills.',
      problemStatements: [
        'Audit Firestore / SQL security rules and role-based access invariants',
        'Isolate untrusted validation scripts from automatic host execution',
        'Verify schema migrations before production provisioning',
      ],
      createdAt: now,
      updatedAt: now,
    });
  }

  const defaultDomainBySubjectId: Record<string, string> = {
    subj_frontend_design: 'dom_frontend_ui',
    subj_gemini_api: 'dom_agent_sdk',
    subj_firebase_rpc: 'dom_cloud_security',
  };

  for (const bundle of subjectRepository.listSubjects()) {
    if (!bundle.subject.domainId && defaultDomainBySubjectId[bundle.subject.id]) {
      subjectRepository.updateSubjectDomain(
        bundle.subject.id,
        defaultDomainBySubjectId[bundle.subject.id],
      );
    }
  }
}
