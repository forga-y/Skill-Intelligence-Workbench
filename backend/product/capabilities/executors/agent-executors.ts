/**
 * Agent-Powered Capability Executors.
 * Strictly delegate LLM execution to the injected AgentProvider contract.
 * Enforces structured JSON output and explicit Facts vs Inferred Conclusions separation.
 */

import type {
  CapabilityExecutor,
  ExecutorContext,
  ExecutorResult,
} from '../../../core/contracts/capability.ts';
import { DomainError } from '../../../core/domain/task.ts';
import type { SubjectVersion } from '../../domain/subject.ts';

interface ResolvedSubjectBundle {
  subject: {
    id: string;
    name: string;
    slug: string;
    description: string;
  };
  version: SubjectVersion;
}

async function runAgentJson(
  context: ExecutorContext,
  systemInstruction: string,
  prompt: string,
  schema: Record<string, unknown>,
) {
  if (!context.provider) {
    throw new DomainError(
      'AGENT_PROVIDER_MISSING',
      'AgentExecutor requires an active AgentProvider in ExecutorContext.',
      500,
    );
  }
  const response = await context.provider.execute({
    requestId: `req_${context.stepRunId}`,
    systemInstruction,
    prompt,
    outputSchema: schema,
  });

  context.recordToolUsage('gemini.structured.invoke', {
    agentExecutionId: response.executionId,
    status: response.status === 'COMPLETED' ? 'COMPLETED' : 'FAILED',
    durationMs: response.usage?.durationMs ?? 0,
    inputSummary: `provider=${response.providerId} · model=${response.model}`,
    outputSummary:
      response.status === 'COMPLETED'
        ? `Structured JSON (${response.outputText.length} chars)`
        : response.error ?? 'Agent invocation failed',
  });

  if (response.status !== 'COMPLETED' || !response.structuredOutput) {
    throw new DomainError(
      'AGENT_EXECUTION_FAILED',
      response.error ?? 'Agent execution failed to return structured output.',
      502,
    );
  }
  return response;
}

export class AgentStructureAnalyzeExecutor implements CapabilityExecutor {
  readonly executorId = 'agent-structure-analyzer';
  readonly capabilityId = 'skill.structure.analyze';
  readonly executorType = 'agent' as const;
  readonly label = 'Agent Semantic Analyzer';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const subjectId = String(input.subjectId ?? '');
    const bundle = (await context.resolveSubjectData(subjectId)) as ResolvedSubjectBundle | null;
    if (!bundle) {
      throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${subjectId}" not found`, 404);
    }

    context.logProgress('Invoking AgentProvider for semantic structure interpretation');

    const schema = {
      type: 'object',
      properties: {
        facts: { type: 'array', items: { type: 'string' } },
        inferredConclusions: { type: 'array', items: { type: 'string' } },
        sections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              responsibility: { type: 'string' },
              couplingRisk: { type: 'string' },
            },
            required: ['title', 'responsibility', 'couplingRisk'],
          },
        },
        securityFindings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              severity: { type: 'string' },
              rule: { type: 'string' },
              detail: { type: 'string' },
            },
            required: ['severity', 'rule', 'detail'],
          },
        },
        uncertainties: { type: 'array', items: { type: 'string' } },
      },
      required: ['facts', 'inferredConclusions', 'sections', 'securityFindings', 'uncertainties'],
    };

    const skillGuide = context.getSkill('skill-structure-analysis');
    const response = await runAgentJson(
      context,
      `You are a senior Skill architecture analyst. Analyze the provided SKILL.md and file inventory. Strictly separate observable facts from inferred conclusions.${skillGuide ? `\n\nReference Skill Guide:\n${skillGuide.markdownContent}` : ''}`,
      `Subject: ${bundle.subject.name}\nFiles: ${bundle.version.files.map((f) => f.path).join(', ')}\n\nSKILL.md:\n${bundle.version.skillMarkdown.slice(0, 12000)}`,
      schema,
    );

    return {
      artifactType: 'SkillStructureReport',
      artifactTitle: `${bundle.subject.name} — Semantic Structure Report`,
      artifactSummary: `Agent-analyzed ${(response.structuredOutput?.sections as unknown[])?.length ?? 0} structural responsibilities.`,
      sourceType: 'AGENT',
      sourceRef: `${response.providerId}:${response.model}`,
      agentExecutionId: response.executionId,
      providerId: response.providerId,
      qualityPassed: true,
      output: response.structuredOutput!,
    };
  }
}

export class DomainExtractExecutor implements CapabilityExecutor {
  readonly executorId = 'agent-domain-extractor';
  readonly capabilityId = 'skill.domain.extract';
  readonly executorType = 'agent' as const;
  readonly label = 'Agent Domain Extractor';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const subjectId = String(input.subjectId ?? '');
    const bundle = (await context.resolveSubjectData(subjectId)) as ResolvedSubjectBundle | null;
    if (!bundle) {
      throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${subjectId}" not found`, 404);
    }

    context.logProgress('Extracting domain entities, rules, and invariants via AgentProvider');

    const schema = {
      type: 'object',
      properties: {
        domainSummary: { type: 'string' },
        entities: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              role: { type: 'string' },
            },
            required: ['name', 'role'],
          },
        },
        rules: { type: 'array', items: { type: 'string' } },
        facts: { type: 'array', items: { type: 'string' } },
        inferredConclusions: { type: 'array', items: { type: 'string' } },
        uncertainties: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'domainSummary',
        'entities',
        'rules',
        'facts',
        'inferredConclusions',
        'uncertainties',
      ],
    };

    const skillGuide = context.getSkill('domain-model-extraction');
    const response = await runAgentJson(
      context,
      `You are a Domain-Driven Design analyst. Extract explicit domain concepts, constraints, and decision rules from the Skill package. Separate verified facts from inferences.${skillGuide ? `\n\nReference Skill Guide:\n${skillGuide.markdownContent}` : ''}`,
      `Subject: ${bundle.subject.name}\nDescription: ${bundle.subject.description}\n\nSKILL.md:\n${bundle.version.skillMarkdown.slice(0, 14000)}`,
      schema,
    );

    return {
      artifactType: 'SkillDomainModel',
      artifactTitle: `${bundle.subject.name} — Domain Model`,
      artifactSummary: String(response.structuredOutput?.domainSummary ?? 'Extracted domain concepts and invariants.'),
      sourceType: 'AGENT',
      sourceRef: `${response.providerId}:${response.model}`,
      agentExecutionId: response.executionId,
      providerId: response.providerId,
      qualityPassed: true,
      output: response.structuredOutput!,
    };
  }
}

export class CapabilityExtractExecutor implements CapabilityExecutor {
  readonly executorId = 'agent-capability-extractor';
  readonly capabilityId = 'skill.capability.extract';
  readonly executorType = 'agent' as const;
  readonly label = 'Agent Capability Extractor';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const subjectId = String(input.subjectId ?? '');
    const bundle = (await context.resolveSubjectData(subjectId)) as ResolvedSubjectBundle | null;
    if (!bundle) {
      throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${subjectId}" not found`, 404);
    }

    context.logProgress('Decomposing instructions into atomic Capability candidates');

    const schema = {
      type: 'object',
      properties: {
        capabilities: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              capabilityId: { type: 'string' },
              purpose: { type: 'string' },
              suggestedExecutorType: { type: 'string' },
              reusable: { type: 'boolean' },
            },
            required: ['capabilityId', 'purpose', 'suggestedExecutorType', 'reusable'],
          },
        },
        toolDependencies: { type: 'array', items: { type: 'string' } },
        orchestrationCoupling: { type: 'string' },
        facts: { type: 'array', items: { type: 'string' } },
        inferredConclusions: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'capabilities',
        'toolDependencies',
        'orchestrationCoupling',
        'facts',
        'inferredConclusions',
      ],
    };

    const skillGuide = context.getSkill('capability-decomposition');
    const response = await runAgentJson(
      context,
      `You are an AI Systems Architect. Decompose the Skill into semantic Capabilities (describing WHAT is achieved), concrete Tool dependencies, and assess whether workflow orchestration is improperly mixed into the Skill.${skillGuide ? `\n\nReference Skill Guide:\n${skillGuide.markdownContent}` : ''}`,
      `Subject: ${bundle.subject.name}\n\nSKILL.md:\n${bundle.version.skillMarkdown.slice(0, 14000)}`,
      schema,
    );

    const count = (response.structuredOutput?.capabilities as unknown[])?.length ?? 0;

    return {
      artifactType: 'SkillCapabilityModel',
      artifactTitle: `${bundle.subject.name} — Capability Model`,
      artifactSummary: `Identified ${count} reusable capability unit(s) and tool boundaries.`,
      sourceType: 'AGENT',
      sourceRef: `${response.providerId}:${response.model}`,
      agentExecutionId: response.executionId,
      providerId: response.providerId,
      qualityPassed: true,
      output: response.structuredOutput!,
    };
  }
}

export class QualityEvaluateExecutor implements CapabilityExecutor {
  readonly executorId = 'agent-quality-evaluator';
  readonly capabilityId = 'skill.quality.evaluate';
  readonly executorType = 'agent' as const;
  readonly label = 'Agent Quality Synthesizer';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const subjectId = String(input.subjectId ?? '');
    const bundle = (await context.resolveSubjectData(subjectId)) as ResolvedSubjectBundle | null;
    if (!bundle) {
      throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${subjectId}" not found`, 404);
    }

    context.logProgress('Synthesizing validated research artifacts into Quality Assessment');

    const schema = {
      type: 'object',
      properties: {
        overallReadiness: { type: 'string' },
        executiveSummary: { type: 'string' },
        strengths: { type: 'array', items: { type: 'string' } },
        gaps: { type: 'array', items: { type: 'string' } },
        recommendations: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'overallReadiness',
        'executiveSummary',
        'strengths',
        'gaps',
        'recommendations',
      ],
    };

    const response = await runAgentJson(
      context,
      'Synthesize the upstream Structure, Domain, and Capability models into an honest, evidence-backed Quality Assessment. Avoid vague scores; focus on concrete architectural strengths, gaps, and next actions.',
      `Subject: ${bundle.subject.name}\nUpstream Artifacts:\n${JSON.stringify({
        structureReport: input.structureReport ?? null,
        domainModel: input.domainModel ?? null,
        capabilityModel: input.capabilityModel ?? null,
        reviewDecision: input.reviewDecision ?? null,
      }).slice(0, 14000)}`,
      schema,
    );

    return {
      artifactType: 'SkillQualityAssessment',
      artifactTitle: `${bundle.subject.name} — Quality Assessment`,
      artifactSummary: String(response.structuredOutput?.executiveSummary ?? 'Quality synthesis completed.'),
      sourceType: 'AGENT',
      sourceRef: `${response.providerId}:${response.model}`,
      agentExecutionId: response.executionId,
      providerId: response.providerId,
      qualityPassed: true,
      output: response.structuredOutput!,
    };
  }
}

export class SkillCompareExecutor implements CapabilityExecutor {
  readonly executorId = 'agent-skill-comparator';
  readonly capabilityId = 'skill.compare';
  readonly executorType = 'agent' as const;
  readonly label = 'Agent Comparative Analyzer';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const subjectIds = Array.isArray(input.subjectIds)
      ? input.subjectIds.map(String)
      : [];
    if (subjectIds.length < 2) {
      throw new DomainError(
        'INSUFFICIENT_SUBJECTS',
        'At least two ResearchSubjects are required for comparison.',
      );
    }

    context.logProgress('Resolving reusable Artifacts across selected subjects', { subjectIds });

    const reusedArtifactIds: string[] = [];
    const comparisonInputs: Array<Record<string, unknown>> = [];

    for (const sid of subjectIds) {
      const bundle = (await context.resolveSubjectData(sid)) as ResolvedSubjectBundle | null;
      if (!bundle) continue;

      const existingArtifacts = context.listSubjectArtifacts(sid);
      const latestStructure = existingArtifacts.find((a) => a.type === 'SkillStructureReport');
      const latestDomain = existingArtifacts.find((a) => a.type === 'SkillDomainModel');
      const latestCap = existingArtifacts.find((a) => a.type === 'SkillCapabilityModel');

      for (const art of [latestStructure, latestDomain, latestCap]) {
        if (art?.id) reusedArtifactIds.push(String(art.id));
      }

      comparisonInputs.push({
        subjectId: sid,
        subjectName: bundle.subject.name,
        version: bundle.version.versionLabel,
        reusedArtifacts: {
          structure: latestStructure?.content ?? null,
          domain: latestDomain?.content ?? null,
          capabilities: latestCap?.content ?? null,
        },
        rawExcerpt:
          !latestStructure && !latestDomain
            ? bundle.version.skillMarkdown.slice(0, 4000)
            : undefined,
      });
    }

    const schema = {
      type: 'object',
      properties: {
        summary: { type: 'string' },
        dimensions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              dimension: { type: 'string' },
              findings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    subjectName: { type: 'string' },
                    assessment: { type: 'string' },
                  },
                  required: ['subjectName', 'assessment'],
                },
              },
            },
            required: ['dimension', 'findings'],
          },
        },
        tradeoffs: { type: 'array', items: { type: 'string' } },
        recommendation: { type: 'string' },
      },
      required: ['summary', 'dimensions', 'tradeoffs', 'recommendation'],
    };

    const response = await runAgentJson(
      context,
      'Compare the provided Skill packages across normalized engineering dimensions (Scope Clarity, Capability Modularity, Security Boundary, Reusability). Leverage the reused artifacts and note any missing dimensions.',
      `Focus Dimensions: ${String(input.focusDimensions ?? 'Scope, Modularity, Security, Reusability')}\n\nSubjects:\n${JSON.stringify(comparisonInputs).slice(0, 15000)}`,
      schema,
    );

    return {
      artifactType: 'SkillComparisonReport',
      artifactTitle: `Comparative Analysis (${comparisonInputs.map((c) => c.subjectName).join(' vs ')})`,
      artifactSummary: `${String(response.structuredOutput?.summary ?? 'Comparison complete.')} Reused ${reusedArtifactIds.length} existing artifact(s).`,
      sourceType: 'AGENT',
      sourceRef: `${response.providerId}:${response.model}`,
      agentExecutionId: response.executionId,
      providerId: response.providerId,
      qualityPassed: true,
      output: {
        ...response.structuredOutput!,
        reusedArtifactIds,
        comparedSubjectIds: subjectIds,
      },
    };
  }
}

export class SkillCreateExecutor implements CapabilityExecutor {
  readonly executorId = 'agent-skill-creator';
  readonly capabilityId = 'skill.package.create';
  readonly executorType = 'agent' as const;
  readonly label = 'Agent Skill Architect';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const goal = String(input.goal ?? '').trim();
    const targetName = String(input.targetName ?? 'custom-skill-package').trim();
    const domainName = String(input.domainName ?? '').trim();
    const domainProblems = Array.isArray(input.domainProblems)
      ? input.domainProblems.map(String).filter(Boolean)
      : [];
    const artifactIds = Array.isArray(input.inputArtifactIds)
      ? input.inputArtifactIds.map(String)
      : [];

    if (!goal) {
      throw new DomainError('MISSING_CREATION_GOAL', 'A creation goal is required.');
    }

    const sourceArtifacts = artifactIds
      .map((id) => context.resolveArtifact(id))
      .filter((a): a is Record<string, unknown> => a !== null);

    context.logProgress('Synthesizing modular SKILL.md package', {
      artifactCount: sourceArtifacts.length,
      domainName: domainName || null,
    });

    const schema = {
      type: 'object',
      properties: {
        packageName: { type: 'string' },
        creationPlan: {
          type: 'object',
          properties: {
            objective: { type: 'string' },
            retainedCapabilities: { type: 'array', items: { type: 'string' } },
            excludedWorkflowCoupling: { type: 'array', items: { type: 'string' } },
          },
          required: ['objective', 'retainedCapabilities', 'excludedWorkflowCoupling'],
        },
        recommendedFiles: { type: 'array', items: { type: 'string' } },
        skillMarkdown: { type: 'string' },
      },
      required: ['packageName', 'creationPlan', 'recommendedFiles', 'skillMarkdown'],
    };

    const skillGuide = context.getSkill('skill-package-synthesis');
    const domainBlock = domainName
      ? `\nTarget Domain: ${domainName}${domainProblems.length > 0 ? `\nDomain Problems:\n- ${domainProblems.join('\n- ')}` : ''}`
      : '';
    const artifactsBlock =
      sourceArtifacts.length > 0
        ? `\nSource Artifacts:\n${JSON.stringify(
            sourceArtifacts.map((a) => ({
              id: a.id,
              type: a.type,
              name: a.name,
              content: a.content,
            })),
          ).slice(0, 14000)}`
        : '\nSource Artifacts: None selected (author cleanly from Domain objective and engineering standards).';

    const response = await runAgentJson(
      context,
      `You are a Skill Architect. Design and construct a clean, portable SKILL.md package with valid YAML frontmatter (name, description), clear instructions, and zero workflow-engine or database state coupling.${skillGuide ? `\n\nReference Skill Guide:\n${skillGuide.markdownContent}` : ''}`,
      `Target Skill Name: ${targetName}\nCreation Goal: ${goal}${domainBlock}${artifactsBlock}`,
      schema,
    );

    return {
      artifactType: 'SkillPackage',
      artifactTitle: `${String(response.structuredOutput?.packageName ?? targetName)} — Skill Package`,
      artifactSummary:
        sourceArtifacts.length > 0
          ? `Synthesized modular SkillPackage from ${sourceArtifacts.length} research artifact(s).`
          : `Authored modular SkillPackage${domainName ? ` for domain "${domainName}"` : ''}.`,
      sourceType: 'AGENT',
      sourceRef: `${response.providerId}:${response.model}`,
      agentExecutionId: response.executionId,
      providerId: response.providerId,
      qualityPassed: false, // Awaiting static validation + human review
      output: {
        ...response.structuredOutput!,
        sourceArtifactIds: artifactIds,
        domainName: domainName || null,
      },
    };
  }
}
