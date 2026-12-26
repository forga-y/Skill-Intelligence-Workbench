/**
 * Bootstrap / Composition Root.
 * Assembles Core Business Agent Infrastructure (Tasks, Workflows, Skills, Tools, Telemetry)
 * with Skill Intelligence Product modules.
 */

import { GeminiAgentProvider } from '../agents/adapters/gemini-provider.ts';
import { AgentProviderRegistry } from '../agents/registry.ts';
import { TaskApplicationService } from '../application/task-service.ts';
import {
  DefaultCapabilityRegistry,
  PolicyCapabilityResolver,
} from '../capabilities/registry.ts';
import { InProcessEventBus } from '../infrastructure/observability/event-bus.ts';
import { createSqliteDatabase } from '../infrastructure/sqlite/database.ts';
import {
  SqliteArtifactRepository,
  SqliteEventRepository,
  SqliteTaskRepository,
  SqliteWorkflowRunRepository,
} from '../infrastructure/sqlite/repositories.ts';
import { SqliteTelemetryRepository } from '../infrastructure/sqlite/telemetry-repository.ts';
import { SqliteTraceRepository } from '../infrastructure/sqlite/trace-repository.ts';
import { DagWorkflowRunner } from '../orchestration/runner.ts';
import { FileSystemSkillRegistry } from '../skills/skill-registry.ts';
import { ToolRegistry } from '../tools/tool-registry.ts';
import { AsyncTaskWorker } from '../workers/in-process-worker.ts';

import { PRODUCT_CAPABILITIES } from '../../product/capabilities/definitions.ts';
import {
  AgentStructureAnalyzeExecutor,
  CapabilityExtractExecutor,
  DomainExtractExecutor,
  QualityEvaluateExecutor,
  SkillCompareExecutor,
  SkillCreateExecutor,
} from '../../product/capabilities/executors/agent-executors.ts';
import {
  PackageValidateExecutor,
  RepositoryInspectExecutor,
  StaticStructureAnalyzeExecutor,
} from '../../product/capabilities/executors/static-executors.ts';
import { SqliteSubjectRepository } from '../../product/infrastructure/subject-repository.ts';
import { seedInitialWorkspace } from '../../product/seed.ts';
import { PRODUCT_TOOLS } from '../../product/tools/definitions.ts';
import { PRODUCT_WORKFLOWS } from '../../product/workflows/definitions.ts';

export interface ApplicationContainer {
  subjectRepository: SqliteSubjectRepository;
  taskRepository: SqliteTaskRepository;
  runRepository: SqliteWorkflowRunRepository;
  artifactRepository: SqliteArtifactRepository;
  eventRepository: SqliteEventRepository;
  telemetryRepository: SqliteTelemetryRepository;
  traceRepository: SqliteTraceRepository;
  eventBus: InProcessEventBus;
  agentRegistry: AgentProviderRegistry;
  capabilityRegistry: DefaultCapabilityRegistry;
  skillRegistry: FileSystemSkillRegistry;
  toolRegistry: ToolRegistry;
  workflowRunner: DagWorkflowRunner;
  taskService: TaskApplicationService;
  healthCheck: () => { ok: boolean; dbReady: boolean };
  close: () => void;
}

export function createApplicationContainer(): ApplicationContainer {
  const db = createSqliteDatabase();

  // Core Infrastructure Ports
  const taskRepository = new SqliteTaskRepository(db);
  const runRepository = new SqliteWorkflowRunRepository(db);
  const artifactRepository = new SqliteArtifactRepository(db);
  const eventRepository = new SqliteEventRepository(db);
  const traceRepository = new SqliteTraceRepository(db);
  const telemetryRepository = new SqliteTelemetryRepository(db, traceRepository);
  const eventBus = new InProcessEventBus(eventRepository);

  // Product Repository
  const subjectRepository = new SqliteSubjectRepository(db);

  // Agent Provider Registry & Adapters
  const agentRegistry = new AgentProviderRegistry();
  agentRegistry.register(new GeminiAgentProvider(), true);

  // FileSystem Skills Registry (/skills/)
  const skillRegistry = new FileSystemSkillRegistry();

  // Tool Registry
  const toolRegistry = new ToolRegistry(db);
  for (const tool of PRODUCT_TOOLS) {
    toolRegistry.register(tool);
  }

  // Capability Registry & Executors
  const capabilityRegistry = new DefaultCapabilityRegistry();
  for (const def of PRODUCT_CAPABILITIES) {
    capabilityRegistry.registerDefinition(def);
  }
  capabilityRegistry.registerExecutor(new RepositoryInspectExecutor());
  capabilityRegistry.registerExecutor(new StaticStructureAnalyzeExecutor());
  capabilityRegistry.registerExecutor(new PackageValidateExecutor());
  capabilityRegistry.registerExecutor(new AgentStructureAnalyzeExecutor());
  capabilityRegistry.registerExecutor(new DomainExtractExecutor());
  capabilityRegistry.registerExecutor(new CapabilityExtractExecutor());
  capabilityRegistry.registerExecutor(new QualityEvaluateExecutor());
  capabilityRegistry.registerExecutor(new SkillCompareExecutor());
  capabilityRegistry.registerExecutor(new SkillCreateExecutor());

  const capabilityResolver = new PolicyCapabilityResolver(capabilityRegistry);

  // Workflow Runner
  const workflowRunner = new DagWorkflowRunner(
    runRepository,
    artifactRepository,
    capabilityResolver,
    agentRegistry,
    eventBus,
    async (subjectId, versionId) => {
      const bundle = subjectRepository.findSubjectWithVersions(subjectId);
      if (!bundle) return null;
      const version = versionId
        ? bundle.versions.find((v) => v.versionId === versionId) ?? bundle.latestVersion
        : bundle.latestVersion;
      if (!version) return null;
      return {
        subject: bundle.subject,
        version,
      };
    },
      toolRegistry,
      skillRegistry,
      traceRepository,
    );

  for (const wf of PRODUCT_WORKFLOWS) {
    workflowRunner.registerDefinition(wf);
  }

  // Worker & Application Service
  const worker = new AsyncTaskWorker(taskRepository, workflowRunner, eventBus);
  const taskService = new TaskApplicationService(
    taskRepository,
    runRepository,
    artifactRepository,
    eventRepository,
    workflowRunner,
    worker,
    eventBus,
    traceRepository,
  );

  // Seed initial realistic Skill subjects and baseline artifacts if empty
  seedInitialWorkspace({
    subjectRepository,
    taskRepository,
    runRepository,
    artifactRepository,
    eventRepository,
    traceRepository,
    skillRegistry,
    recordToolUsage: (toolId) => toolRegistry.recordInvocation(toolId),
  });

  return {
    subjectRepository,
    taskRepository,
    runRepository,
    artifactRepository,
    eventRepository,
    telemetryRepository,
    traceRepository,
    eventBus,
    agentRegistry,
    capabilityRegistry,
    skillRegistry,
    toolRegistry,
    workflowRunner,
    taskService,
    healthCheck: () => {
      try {
        db.prepare('SELECT 1').get();
        return { ok: true, dbReady: true };
      } catch {
        return { ok: false, dbReady: false };
      }
    },
    close: () => {
      try {
        db.close();
      } catch {
        // Ignore already-closed database on shutdown
      }
    },
  };
}
