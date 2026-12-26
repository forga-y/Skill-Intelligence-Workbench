/**
 * DAG Workflow Runner — Executes versioned WorkflowDefinitions with dependency
 * resolution, explicit input mapping, StepRun tracking, Checkpointing,
 * Human Approval gates, Retry, and Skip support.
 */

import { createHash, randomUUID } from 'node:crypto';
import type { AgentProviderRegistry } from '../agents/registry.ts';
import type { AgentProvider } from '../contracts/agent-provider.ts';
import type { CapabilityResolver, ExecutorContext } from '../contracts/capability.ts';
import type {
  ArtifactRepository,
  WorkflowRunRepository,
} from '../contracts/repositories.ts';
import type {
  EventPublisher,
  WorkflowResumeRequest,
  WorkflowRunner,
  WorkflowStartRequest,
} from '../contracts/workflow-runner.ts';
import type {
  InjectedSkillRef,
  SqliteTraceRepository,
} from '../infrastructure/sqlite/trace-repository.ts';
import type { FileSystemSkillRegistry } from '../skills/skill-registry.ts';
import type { ToolRegistry } from '../tools/tool-registry.ts';
import { ArtifactEntity, ArtifactLifecycleStatus } from '../domain/artifact.ts';
import { assertValidArtifactContent } from '../domain/artifact-schemas.ts';
import { DomainError } from '../domain/task.ts';
import {
  NodeDefinition,
  NodeType,
  RunStatus,
  StepRun,
  StepStatus,
  WorkflowDefinition,
  WorkflowRun,
} from '../domain/workflow.ts';

export type SubjectResolverFn = (
  subjectId: string,
  versionId?: string | null,
) => Promise<Record<string, unknown> | null>;

export class DagWorkflowRunner implements WorkflowRunner {
  private readonly definitions = new Map<string, WorkflowDefinition>();

  constructor(
    private readonly runRepository: WorkflowRunRepository,
    private readonly artifactRepository: ArtifactRepository,
    private readonly capabilityResolver: CapabilityResolver,
    private readonly agentRegistry: AgentProviderRegistry,
    private readonly eventBus: EventPublisher,
    private readonly subjectResolver: SubjectResolverFn,
    private readonly toolRegistry: ToolRegistry,
    private readonly skillRegistry: FileSystemSkillRegistry,
    private readonly traceRepository?: SqliteTraceRepository,
  ) {}

  registerDefinition(definition: WorkflowDefinition): void {
    this.definitions.set(`${definition.workflowId}@${definition.version}`, definition);
  }

  getDefinition(workflowId: string, version: string): WorkflowDefinition | null {
    return this.definitions.get(`${workflowId}@${version}`) ?? null;
  }

  listDefinitions(): WorkflowDefinition[] {
    return Array.from(this.definitions.values());
  }

  async start(request: WorkflowStartRequest): Promise<WorkflowRun> {
    const now = new Date().toISOString();
    const runId = `run_${randomUUID().slice(0, 12)}`;

    const steps: StepRun[] = request.definition.nodes.map((node) => ({
      stepRunId: `step_${randomUUID().slice(0, 12)}`,
      runId,
      nodeId: node.nodeId,
      stageTitle: node.stageTitle,
      nodeType: node.nodeType,
      capabilityId: node.capabilityId ?? null,
      executorId: null,
      executorType: null,
      providerId: request.providerId ?? null,
      agentExecutionId: null,
      status: StepStatus.PENDING,
      attempt: 0,
      inputSnapshot: {},
      outputSnapshot: null,
      outputArtifactId: null,
      errorMessage: null,
      durationMs: null,
      startedAt: null,
      completedAt: null,
    }));

    const run: WorkflowRun = {
      runId,
      taskId: request.taskId,
      workflowId: request.definition.workflowId,
      workflowVersion: request.definition.version,
      status: RunStatus.RUNNING,
      inputSnapshot: {
        ...request.input,
        projectId: request.projectId,
        executorOverrides: request.executorOverrides ?? {},
        providerId: request.providerId,
      },
      contextState: {
        nodeOutputs: {},
        artifactIds: [],
      },
      checkpointNodeId: null,
      steps,
      errorSummary: null,
      createdAt: now,
      updatedAt: now,
    };

    this.runRepository.save(run);
    this.eventBus.publish({
      eventType: 'workflow.started',
      taskId: run.taskId,
      workflowRunId: run.runId,
      stepRunId: null,
      executionId: null,
      payload: {
        workflowId: run.workflowId,
        workflowVersion: run.workflowVersion,
      },
    });

    return this.executePendingNodes(run, request.definition);
  }

  async resume(request: WorkflowResumeRequest): Promise<WorkflowRun> {
    const run = this.runRepository.findById(request.runId);
    if (!run) {
      throw new DomainError('WORKFLOW_RUN_NOT_FOUND', `WorkflowRun "${request.runId}" not found`, 404);
    }

    const definition = this.getDefinition(run.workflowId, run.workflowVersion);
    if (!definition) {
      throw new DomainError(
        'WORKFLOW_DEFINITION_NOT_FOUND',
        `Definition ${run.workflowId}@${run.workflowVersion} missing`,
        500,
      );
    }

    const step = run.steps.find((s) => s.nodeId === request.nodeId);
    if (!step) {
      throw new DomainError('STEP_NOT_FOUND', `Step "${request.nodeId}" not found`, 404);
    }

    if (
      step.status !== StepStatus.WAITING_APPROVAL &&
      step.status !== StepStatus.WAITING_INPUT
    ) {
      throw new DomainError('STEP_NOT_WAITING', `Step "${request.nodeId}" is not waiting for input`, 409);
    }

    if (request.decision === 'REJECT') {
      step.status = StepStatus.FAILED;
      step.errorMessage = String(request.payload?.note ?? 'Rejected by reviewer');
      step.completedAt = new Date().toISOString();
      run.status = RunStatus.FAILED;
      run.errorSummary = `Human review rejected at stage "${step.stageTitle}"`;
      run.updatedAt = new Date().toISOString();
      this.runRepository.save(run);

      this.eventBus.publish({
        eventType: 'approval.resolved',
        taskId: run.taskId,
        workflowRunId: run.runId,
        stepRunId: step.stepRunId,
        executionId: null,
        payload: { decision: 'REJECT', note: request.payload?.note ?? null },
      });
      this.eventBus.publish({
        eventType: 'workflow.failed',
        taskId: run.taskId,
        workflowRunId: run.runId,
        stepRunId: step.stepRunId,
        executionId: null,
        payload: { reason: run.errorSummary },
      });
      return run;
    }

    const now = new Date().toISOString();
    step.status = StepStatus.COMPLETED;
    step.outputSnapshot = {
      decision: request.decision,
      note: request.payload?.note ?? 'Approved',
      reviewedAt: now,
    };
    step.completedAt = now;
    this.setNodeOutput(run, step.nodeId, step.outputSnapshot);

    run.status = RunStatus.RUNNING;
    run.checkpointNodeId = null;
    run.updatedAt = now;
    this.runRepository.save(run);

    this.eventBus.publish({
      eventType: 'approval.resolved',
      taskId: run.taskId,
      workflowRunId: run.runId,
      stepRunId: step.stepRunId,
      executionId: null,
      payload: { decision: request.decision, note: request.payload?.note ?? null },
    });
    this.eventBus.publish({
      eventType: 'step.completed',
      taskId: run.taskId,
      workflowRunId: run.runId,
      stepRunId: step.stepRunId,
      executionId: null,
      payload: { nodeId: step.nodeId, stageTitle: step.stageTitle },
    });

    return this.executePendingNodes(run, definition);
  }

  async retryStep(runId: string, stepRunId: string): Promise<WorkflowRun> {
    const run = this.runRepository.findById(runId);
    if (!run) {
      throw new DomainError('WORKFLOW_RUN_NOT_FOUND', `WorkflowRun "${runId}" not found`, 404);
    }
    const definition = this.getDefinition(run.workflowId, run.workflowVersion);
    if (!definition) {
      throw new DomainError('WORKFLOW_DEFINITION_NOT_FOUND', 'Workflow definition missing', 500);
    }
    const step = run.steps.find((s) => s.stepRunId === stepRunId);
    if (!step) {
      throw new DomainError('STEP_NOT_FOUND', `StepRun "${stepRunId}" not found`, 404);
    }

    step.status = StepStatus.PENDING;
    step.errorMessage = null;
    step.completedAt = null;
    run.status = RunStatus.RUNNING;
    run.errorSummary = null;
    run.updatedAt = new Date().toISOString();
    this.runRepository.save(run);

    return this.executePendingNodes(run, definition);
  }

  async skipStep(runId: string, stepRunId: string): Promise<WorkflowRun> {
    const run = this.runRepository.findById(runId);
    if (!run) {
      throw new DomainError('WORKFLOW_RUN_NOT_FOUND', `WorkflowRun "${runId}" not found`, 404);
    }
    const definition = this.getDefinition(run.workflowId, run.workflowVersion);
    if (!definition) {
      throw new DomainError('WORKFLOW_DEFINITION_NOT_FOUND', 'Workflow definition missing', 500);
    }
    const step = run.steps.find((s) => s.stepRunId === stepRunId);
    if (!step) {
      throw new DomainError('STEP_NOT_FOUND', `StepRun "${stepRunId}" not found`, 404);
    }
    const nodeDef = definition.nodes.find((n) => n.nodeId === step.nodeId);
    if (!nodeDef?.allowSkip) {
      throw new DomainError('SKIP_NOT_ALLOWED', `Stage "${step.stageTitle}" does not allow skipping`, 409);
    }

    const now = new Date().toISOString();
    step.status = StepStatus.SKIPPED;
    step.errorMessage = null;
    step.outputSnapshot = { skipped: true, reason: 'Skipped by user' };
    step.completedAt = now;
    this.setNodeOutput(run, step.nodeId, step.outputSnapshot);

    run.status = RunStatus.RUNNING;
    run.errorSummary = null;
    run.updatedAt = now;
    this.runRepository.save(run);

    this.eventBus.publish({
      eventType: 'step.skipped',
      taskId: run.taskId,
      workflowRunId: run.runId,
      stepRunId: step.stepRunId,
      executionId: null,
      payload: { nodeId: step.nodeId, stageTitle: step.stageTitle },
    });

    return this.executePendingNodes(run, definition);
  }

  async cancel(runId: string): Promise<WorkflowRun> {
    const run = this.runRepository.findById(runId);
    if (!run) {
      throw new DomainError('WORKFLOW_RUN_NOT_FOUND', `WorkflowRun "${runId}" not found`, 404);
    }
    const now = new Date().toISOString();
    run.status = RunStatus.CANCELLED;
    run.updatedAt = now;
    for (const step of run.steps) {
      if (step.status === StepStatus.RUNNING && step.agentExecutionId) {
        const provider = this.agentRegistry.get(step.providerId ?? undefined);
        if (provider) {
          void provider.cancel(step.agentExecutionId);
        }
      }
      if (
        step.status === StepStatus.PENDING ||
        step.status === StepStatus.RUNNING ||
        step.status === StepStatus.WAITING_APPROVAL ||
        step.status === StepStatus.WAITING_INPUT
      ) {
        step.status = StepStatus.CANCELLED;
        step.completedAt = now;
      }
    }
    this.runRepository.save(run);

    this.eventBus.publish({
      eventType: 'workflow.cancelled',
      taskId: run.taskId,
      workflowRunId: run.runId,
      stepRunId: null,
      executionId: null,
      payload: {},
    });
    return run;
  }

  getStatus(runId: string): WorkflowRun | null {
    return this.runRepository.findById(runId);
  }

  private async executePendingNodes(
    run: WorkflowRun,
    definition: WorkflowDefinition,
  ): Promise<WorkflowRun> {
    while (true) {
      const latestRun = this.runRepository.findById(run.runId);
      if (latestRun?.status === RunStatus.CANCELLED) {
        return latestRun;
      }

      const readyNodes: Array<{ node: NodeDefinition; step: StepRun }> = [];
      for (const node of definition.nodes) {
        const step = run.steps.find((s) => s.nodeId === node.nodeId);
        if (!step || step.status !== StepStatus.PENDING) continue;

        const depsSatisfied = node.dependencies.every((depId) => {
          const depStep = run.steps.find((s) => s.nodeId === depId);
          return (
            depStep &&
            (depStep.status === StepStatus.COMPLETED || depStep.status === StepStatus.SKIPPED)
          );
        });

        if (depsSatisfied) {
          readyNodes.push({ node, step });
        }
      }

      if (readyNodes.length === 0) {
        break;
      }

      const runnableExecutions = readyNodes.filter(
        ({ node }) => node.nodeType !== NodeType.HUMAN,
      );

      if (runnableExecutions.length > 0) {
        const results = await Promise.all(
          runnableExecutions.map(({ node, step }) => this.executeNode(run, node, step)),
        );
        if (results.some((ok) => !ok)) {
          return run;
        }
        continue;
      }

      // Pause at the first ready HUMAN review/input gate when no executable nodes remain
      const humanGate = readyNodes.find(({ node }) => node.nodeType === NodeType.HUMAN);
      if (humanGate) {
        const { node, step } = humanGate;
        const now = new Date().toISOString();
        step.status = StepStatus.WAITING_APPROVAL;
        step.startedAt = step.startedAt ?? now;
        step.inputSnapshot = this.resolveNodeInputs(run, node);
        run.status = RunStatus.WAITING_APPROVAL;
        run.checkpointNodeId = node.nodeId;
        run.updatedAt = now;
        this.runRepository.save(run);

        this.eventBus.publish({
          eventType: 'approval.required',
          taskId: run.taskId,
          workflowRunId: run.runId,
          stepRunId: step.stepRunId,
          executionId: null,
          payload: {
            nodeId: node.nodeId,
            stageTitle: node.stageTitle,
            prompt: node.humanPrompt ?? 'Review intermediate artifacts before proceeding.',
          },
        });
        this.eventBus.publish({
          eventType: 'workflow.paused',
          taskId: run.taskId,
          workflowRunId: run.runId,
          stepRunId: step.stepRunId,
          executionId: null,
          payload: { reason: 'WAITING_APPROVAL', nodeId: node.nodeId },
        });
        return run;
      }
    }

    const allDone = run.steps.every(
      (s) => s.status === StepStatus.COMPLETED || s.status === StepStatus.SKIPPED,
    );
    if (allDone) {
      run.status = RunStatus.COMPLETED;
      run.updatedAt = new Date().toISOString();
      this.runRepository.save(run);
      this.eventBus.publish({
        eventType: 'workflow.completed',
        taskId: run.taskId,
        workflowRunId: run.runId,
        stepRunId: null,
        executionId: null,
        payload: {
          artifactIds: run.contextState.artifactIds ?? [],
        },
      });
    }

    return run;
  }

  private async executeNode(
    run: WorkflowRun,
    node: NodeDefinition,
    step: StepRun,
  ): Promise<boolean> {
    const startMs = Date.now();
    const startedAt = new Date().toISOString();

    step.attempt += 1;
    step.status = StepStatus.RUNNING;
    step.startedAt = startedAt;
    step.errorMessage = null;
    step.inputSnapshot = this.resolveNodeInputs(run, node);
    run.updatedAt = startedAt;
    this.runRepository.save(run);

    this.eventBus.publish({
      eventType: 'step.started',
      taskId: run.taskId,
      workflowRunId: run.runId,
      stepRunId: step.stepRunId,
      executionId: null,
      payload: {
        nodeId: node.nodeId,
        stageTitle: node.stageTitle,
        capabilityId: node.capabilityId ?? null,
      },
    });

    try {
      if (!node.capabilityId) {
        throw new DomainError(
          'CAPABILITY_REQUIRED',
          `Node "${node.nodeId}" has no capabilityId assigned`,
          500,
        );
      }

      const overrides = (run.inputSnapshot.executorOverrides ?? {}) as Record<string, string>;
      const preferredExecutorId = overrides[node.capabilityId] ?? overrides[node.nodeId];
      const executor = this.capabilityResolver.resolve(node.capabilityId, preferredExecutorId);

      step.executorId = executor.executorId;
      step.executorType = executor.executorType;

      const providerId = (run.inputSnapshot.providerId as string | undefined) ?? undefined;
      const provider =
        executor.executorType === 'agent' ? this.agentRegistry.get(providerId) : undefined;
      if (provider) {
        step.providerId = provider.providerId;
      }

      const injectedSkillsForStep: InjectedSkillRef[] = [];
      let latestExecutionIdForStep: string | null = null;

      const instrumentedProvider: AgentProvider | undefined = provider
        ? {
            providerId: provider.providerId,
            displayName: provider.displayName,
            capabilities: provider.capabilities,
            cancel: (executionId) => provider.cancel(executionId),
            execute: async (request) => {
              const execId = request.executionId || `exec_${randomUUID().slice(0, 12)}`;
              const execStartedAt = new Date().toISOString();
              latestExecutionIdForStep = execId;
              step.agentExecutionId = execId;
              this.runRepository.save(run);

              if (this.traceRepository) {
                this.traceRepository.saveAgentExecution({
                  executionId: execId,
                  taskId: run.taskId,
                  runId: run.runId,
                  stepRunId: step.stepRunId,
                  capabilityId: node.capabilityId ?? null,
                  executorId: executor.executorId,
                  providerId: provider.providerId,
                  model: 'gemini-4-hydrogen',
                  status: 'RUNNING',
                  injectedSkills: [...injectedSkillsForStep],
                  systemInstruction: request.systemInstruction.slice(0, 6000),
                  promptPreview: request.prompt.slice(0, 8000),
                  outputSchema: request.outputSchema ?? null,
                  outputPreview: null,
                  errorMessage: null,
                  durationMs: null,
                  inputTokens: null,
                  outputTokens: null,
                  startedAt: execStartedAt,
                  completedAt: null,
                });
              }

              this.eventBus.publish({
                eventType: 'agent.execution.started',
                taskId: run.taskId,
                workflowRunId: run.runId,
                stepRunId: step.stepRunId,
                executionId: execId,
                payload: {
                  providerId: provider.providerId,
                  capabilityId: node.capabilityId,
                  executorId: executor.executorId,
                },
              });

              try {
                const response = await provider.execute({
                  ...request,
                  executionId: execId,
                });
                const execCompletedAt = new Date().toISOString();
                latestExecutionIdForStep = response.executionId;

                if (this.traceRepository) {
                  const serializedOut = response.structuredOutput
                    ? JSON.stringify(response.structuredOutput, null, 2)
                    : response.outputText;
                  this.traceRepository.saveAgentExecution({
                    executionId: response.executionId,
                    taskId: run.taskId,
                    runId: run.runId,
                    stepRunId: step.stepRunId,
                    capabilityId: node.capabilityId ?? null,
                    executorId: executor.executorId,
                    providerId: response.providerId,
                    model: response.model,
                    status: response.status,
                    injectedSkills: [...injectedSkillsForStep],
                    systemInstruction: request.systemInstruction.slice(0, 6000),
                    promptPreview: request.prompt.slice(0, 8000),
                    outputSchema: request.outputSchema ?? null,
                    outputPreview: serializedOut ? serializedOut.slice(0, 8000) : null,
                    errorMessage: response.error ?? null,
                    durationMs: response.usage?.durationMs ?? null,
                    inputTokens: response.usage?.inputTokens ?? null,
                    outputTokens: response.usage?.outputTokens ?? null,
                    startedAt: execStartedAt,
                    completedAt: execCompletedAt,
                  });
                }
                return response;
              } catch (execErr) {
                const execFailedAt = new Date().toISOString();
                if (this.traceRepository) {
                  this.traceRepository.saveAgentExecution({
                    executionId: execId,
                    taskId: run.taskId,
                    runId: run.runId,
                    stepRunId: step.stepRunId,
                    capabilityId: node.capabilityId ?? null,
                    executorId: executor.executorId,
                    providerId: provider.providerId,
                    model: 'gemini-4-hydrogen',
                    status: 'FAILED',
                    injectedSkills: [...injectedSkillsForStep],
                    systemInstruction: request.systemInstruction.slice(0, 6000),
                    promptPreview: request.prompt.slice(0, 8000),
                    outputSchema: request.outputSchema ?? null,
                    outputPreview: null,
                    errorMessage:
                      execErr instanceof Error ? execErr.message : 'Agent invocation threw',
                    durationMs: Date.now() - startMs,
                    inputTokens: null,
                    outputTokens: null,
                    startedAt: execStartedAt,
                    completedAt: execFailedAt,
                  });
                }
                throw execErr;
              }
            },
          }
        : undefined;

      const context: ExecutorContext = {
        taskId: run.taskId,
        runId: run.runId,
        stepRunId: step.stepRunId,
        provider: instrumentedProvider,
        logProgress: (message, details) => {
          this.eventBus.publish({
            eventType: 'step.progress',
            taskId: run.taskId,
            workflowRunId: run.runId,
            stepRunId: step.stepRunId,
            executionId: latestExecutionIdForStep,
            payload: { message, ...(details ?? {}) },
          });
        },
        recordToolUsage: (toolId, metadata) => {
          this.toolRegistry.recordInvocation(toolId);
          const toolDef = this.toolRegistry.get(toolId);
          const scope = toolDef?.permissionScope ?? 'READ_ONLY';
          const invokedAt = new Date().toISOString();
          if (this.traceRepository) {
            this.traceRepository.recordToolCall({
              taskId: run.taskId,
              runId: run.runId,
              stepRunId: step.stepRunId,
              agentExecutionId: metadata?.agentExecutionId ?? latestExecutionIdForStep,
              toolId,
              permissionScope: scope,
              status: metadata?.status ?? 'COMPLETED',
              inputSummary: metadata?.inputSummary ?? `${node.nodeId} (${executor.executorId})`,
              outputSummary: metadata?.outputSummary ?? 'Executed within capability contract',
              durationMs: metadata?.durationMs ?? 8,
              invokedAt,
            });
          }
          this.eventBus.publish({
            eventType: 'tool.invoked',
            taskId: run.taskId,
            workflowRunId: run.runId,
            stepRunId: step.stepRunId,
            executionId: metadata?.agentExecutionId ?? latestExecutionIdForStep,
            payload: {
              toolId,
              permissionScope: scope,
              status: metadata?.status ?? 'COMPLETED',
              inputSummary: metadata?.inputSummary ?? null,
            },
          });
        },
        getSkill: (skillId) => {
          const skill = this.skillRegistry.get(skillId);
          if (skill) {
            const alreadyTracked = injectedSkillsForStep.some(
              (s) => s.skillId === skill.skillId,
            );
            if (!alreadyTracked) {
              injectedSkillsForStep.push({
                skillId: skill.skillId,
                version: skill.version,
                checksum: skill.checksum,
              });
              if (this.traceRepository) {
                this.traceRepository.recordSkillInvocation({
                  taskId: run.taskId,
                  runId: run.runId,
                  stepRunId: step.stepRunId,
                  capabilityId: node.capabilityId ?? null,
                  skillId: skill.skillId,
                  version: skill.version,
                  checksum: skill.checksum,
                  invokedAt: new Date().toISOString(),
                });
              }
              this.eventBus.publish({
                eventType: 'skill.loaded',
                taskId: run.taskId,
                workflowRunId: run.runId,
                stepRunId: step.stepRunId,
                executionId: latestExecutionIdForStep,
                payload: {
                  skillId: skill.skillId,
                  version: skill.version,
                  checksum: skill.checksum,
                },
              });
            }
          }
          return skill;
        },
        resolveSubjectData: (subjectId, versionId) => this.subjectResolver(subjectId, versionId),
        resolveArtifact: (artifactId) => {
          const art = this.artifactRepository.findById(artifactId);
          return art ? (art as unknown as Record<string, unknown>) : null;
        },
        listSubjectArtifacts: (subjectId) =>
          this.artifactRepository
            .listAll({ subjectId })
            .map((a) => a as unknown as Record<string, unknown>),
      };

      const result = await executor.execute(step.inputSnapshot, context);
      const completedAt = new Date().toISOString();

      step.agentExecutionId = result.agentExecutionId ?? null;
      step.durationMs = Date.now() - startMs;
      step.outputSnapshot = result.output;
      step.completedAt = completedAt;
      step.status = StepStatus.COMPLETED;

      if (provider) {
        this.eventBus.publish({
          eventType: 'agent.execution.completed',
          taskId: run.taskId,
          workflowRunId: run.runId,
          stepRunId: step.stepRunId,
          executionId: result.agentExecutionId ?? null,
          payload: {
            providerId: provider.providerId,
            durationMs: step.durationMs,
          },
        });
      }

      // Persist Artifact when node produces one
      const artifactType = result.artifactType ?? node.outputArtifactType;
      if (artifactType) {
        const artifact = this.createArtifact({
          run,
          step,
          node,
          artifactType,
          title: result.artifactTitle ?? `${node.stageTitle} Output`,
          summary: result.artifactSummary ?? `Generated by ${executor.label}`,
          content: result.output,
          sourceType: result.sourceType,
          sourceRef: result.sourceRef,
          qualityPassed: result.qualityPassed,
          metadata: result.metadata,
        });
        step.outputArtifactId = artifact.id;
        const artifactIds = Array.isArray(run.contextState.artifactIds)
          ? (run.contextState.artifactIds as string[])
          : [];
        artifactIds.push(artifact.id);
        run.contextState.artifactIds = artifactIds;

        this.eventBus.publish({
          eventType: 'artifact.created',
          taskId: run.taskId,
          workflowRunId: run.runId,
          stepRunId: step.stepRunId,
          executionId: step.agentExecutionId,
          payload: {
            artifactId: artifact.id,
            artifactType: artifact.type,
            name: artifact.name,
            version: artifact.version,
          },
        });
      }

      this.setNodeOutput(run, node.nodeId, {
        ...result.output,
        _artifactId: step.outputArtifactId,
      });

      run.updatedAt = completedAt;
      this.runRepository.save(run);

      this.eventBus.publish({
        eventType: 'step.completed',
        taskId: run.taskId,
        workflowRunId: run.runId,
        stepRunId: step.stepRunId,
        executionId: step.agentExecutionId,
        payload: {
          nodeId: node.nodeId,
          stageTitle: node.stageTitle,
          durationMs: step.durationMs,
          outputArtifactId: step.outputArtifactId,
        },
      });

      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Node execution failed';
      const failedAt = new Date().toISOString();

      step.status = StepStatus.FAILED;
      step.errorMessage = message;
      step.durationMs = Date.now() - startMs;
      step.completedAt = failedAt;

      run.status = RunStatus.FAILED;
      run.checkpointNodeId = node.nodeId;
      run.errorSummary = `${node.stageTitle}: ${message}`;
      run.updatedAt = failedAt;
      this.runRepository.save(run);

      this.eventBus.publish({
        eventType: 'step.failed',
        taskId: run.taskId,
        workflowRunId: run.runId,
        stepRunId: step.stepRunId,
        executionId: step.agentExecutionId,
        payload: {
          nodeId: node.nodeId,
          stageTitle: node.stageTitle,
          error: message,
        },
      });
      this.eventBus.publish({
        eventType: 'workflow.failed',
        taskId: run.taskId,
        workflowRunId: run.runId,
        stepRunId: step.stepRunId,
        executionId: null,
        payload: { error: run.errorSummary },
      });

      return false;
    }
  }

  private resolveNodeInputs(run: WorkflowRun, node: NodeDefinition): Record<string, unknown> {
    const resolved: Record<string, unknown> = {};
    const nodeOutputs = (run.contextState.nodeOutputs ?? {}) as Record<string, Record<string, unknown>>;

    for (const [targetKey, sourcePath] of Object.entries(node.inputMapping)) {
      if (sourcePath.startsWith('input.')) {
        const key = sourcePath.slice('input.'.length);
        resolved[targetKey] = run.inputSnapshot[key];
      } else if (sourcePath.startsWith('nodes.')) {
        const parts = sourcePath.slice('nodes.'.length).split('.');
        const [sourceNodeId, ...rest] = parts;
        let value: unknown = nodeOutputs[sourceNodeId];
        for (const segment of rest) {
          if (value && typeof value === 'object') {
            value = (value as Record<string, unknown>)[segment];
          } else {
            value = undefined;
          }
        }
        resolved[targetKey] = value;
      }
    }
    return resolved;
  }

  private setNodeOutput(run: WorkflowRun, nodeId: string, output: Record<string, unknown>): void {
    const nodeOutputs = (run.contextState.nodeOutputs ?? {}) as Record<string, Record<string, unknown>>;
    nodeOutputs[nodeId] = output;
    run.contextState.nodeOutputs = nodeOutputs;
  }

  private createArtifact(params: {
    run: WorkflowRun;
    step: StepRun;
    node: NodeDefinition;
    artifactType: string;
    title: string;
    summary: string;
    content: Record<string, unknown>;
    sourceType: 'FUNCTION' | 'AGENT' | 'HUMAN' | 'SYSTEM';
    sourceRef: string;
    qualityPassed?: boolean;
    metadata?: Record<string, unknown>;
  }): ArtifactEntity {
    const subjectIds = (params.run.inputSnapshot.subjectIds as string[] | undefined) ?? [];
    const primarySubjectId = subjectIds[0] ?? (params.run.inputSnapshot.subjectId as string | undefined) ?? null;

    const existingSameType = primarySubjectId
      ? this.artifactRepository.listAll({
          subjectId: primarySubjectId,
          type: params.artifactType,
        })
      : [];
    const nextVersion =
      existingSameType.reduce((max, item) => Math.max(max, item.version), 0) + 1;

    for (const prev of existingSameType) {
      if (prev.lifecycleStatus === ArtifactLifecycleStatus.VALIDATED || prev.lifecycleStatus === ArtifactLifecycleStatus.PUBLISHED) {
        this.artifactRepository.updateLifecycleStatus(prev.id, ArtifactLifecycleStatus.SUPERSEDED);
      }
    }

    const validation = assertValidArtifactContent(params.artifactType, params.content);

    const serialized = JSON.stringify(params.content);
    const checksum = createHash('sha256').update(serialized).digest('hex').slice(0, 16);

    const artifact: ArtifactEntity = {
      id: `art_${randomUUID().slice(0, 12)}`,
      projectId: String(params.run.inputSnapshot.projectId ?? 'proj_default'),
      type: params.artifactType,
      schemaVersion: validation.schemaVersion,
      name: params.title,
      summary: params.summary,
      content: params.content,
      checksum,
      version: nextVersion,
      lifecycleStatus: params.qualityPassed
        ? ArtifactLifecycleStatus.VALIDATED
        : ArtifactLifecycleStatus.DRAFT,
      sourceType: params.sourceType,
      sourceRef: params.sourceRef,
      subjectId: primarySubjectId,
      subjectVersionId: (params.run.inputSnapshot.subjectVersionId as string | undefined) ?? null,
      producerTaskId: params.run.taskId,
      producerRunId: params.run.runId,
      producerStepRunId: params.step.stepRunId,
      capabilityId: params.step.capabilityId,
      executorId: params.step.executorId,
      metadata: {
        ...(params.metadata ?? {}),
        schemaValidated: validation.valid,
        schemaVersion: validation.schemaVersion,
      },
      createdAt: new Date().toISOString(),
    };

    this.artifactRepository.save(artifact);
    return artifact;
  }
}
