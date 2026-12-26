/**
 * Skill Intelligence Product Capability Catalog.
 * Capability semantics are decoupled from concrete Executor implementations.
 */

import type { CapabilityDefinition } from '../../core/contracts/capability.ts';

export const PRODUCT_CAPABILITIES: CapabilityDefinition[] = [
  {
    capabilityId: 'repository.inspect',
    name: 'Source & File Inventory Inspection',
    description:
      'Inspect a ResearchSubject snapshot, parse frontmatter, enumerate files, and generate a verifiable FileInventory.',
    domain: 'skill-research',
    inputSchema: {
      type: 'object',
      required: ['subjectId'],
      properties: {
        subjectId: { type: 'string' },
        subjectVersionId: { type: 'string' },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['subjectName', 'versionLabel', 'checksum', 'fileInventory'],
    },
    implementations: [
      {
        executorId: 'static-repository-inspector',
        executorType: 'function',
        label: 'Static Snapshot Parser',
        description: 'Deterministic parser extracting frontmatter, headings, and file classification.',
      },
    ],
    defaultExecutorId: 'static-repository-inspector',
    qualityChecks: ['checksum-verified', 'frontmatter-parsed', 'file-inventory-complete'],
    tags: ['inspection', 'deterministic'],
    status: 'ACTIVE',
  },
  {
    capabilityId: 'skill.structure.analyze',
    name: 'Skill Structure & Security Analysis',
    description:
      'Analyze directory organization, resource references, instruction sections, and external untrusted script boundaries.',
    domain: 'skill-research',
    inputSchema: {
      type: 'object',
      required: ['subjectId'],
      properties: {
        subjectId: { type: 'string' },
        fileInventory: { type: 'object' },
      },
    },
    outputSchema: {
      type: 'object',
      required: ['sections', 'resourceCategories', 'securityFindings'],
    },
    implementations: [
      {
        executorId: 'static-structure-analyzer',
        executorType: 'function',
        label: 'Static Rule Analyzer',
        description: 'Fast deterministic markdown AST and security boundary analyzer.',
      },
      {
        executorId: 'agent-structure-analyzer',
        executorType: 'agent',
        label: 'Agent Semantic Analyzer',
        description: 'Uses AgentProvider to interpret intent, section responsibilities, and coupling risks.',
      },
    ],
    defaultExecutorId: 'static-structure-analyzer',
    qualityChecks: ['schema-valid', 'source-files-traceable', 'required-sections-present'],
    tags: ['structure', 'multi-implementation'],
    status: 'ACTIVE',
  },
  {
    capabilityId: 'skill.domain.extract',
    name: 'Domain Concepts & Rules Extraction',
    description:
      'Extract core domain entities, invariants, constraints, and decision rules with explicit fact vs inference separation.',
    domain: 'skill-research',
    inputSchema: {
      type: 'object',
      required: ['subjectId'],
    },
    outputSchema: {
      type: 'object',
      required: ['domainSummary', 'entities', 'rules', 'facts', 'inferredConclusions'],
    },
    implementations: [
      {
        executorId: 'agent-domain-extractor',
        executorType: 'agent',
        label: 'Agent Domain Extractor',
        description: 'Structured JSON extraction of domain entities, rules, and evidence citations.',
      },
    ],
    defaultExecutorId: 'agent-domain-extractor',
    qualityChecks: ['evidence-separated', 'schema-valid'],
    tags: ['domain', 'agent'],
    status: 'ACTIVE',
  },
  {
    capabilityId: 'skill.capability.extract',
    name: 'Atomic Capability Decomposition',
    description:
      'Decompose monolithic Skill instructions into reusable Capability contracts, Tool needs, and Knowledge boundaries.',
    domain: 'skill-research',
    inputSchema: {
      type: 'object',
      required: ['subjectId'],
    },
    outputSchema: {
      type: 'object',
      required: ['capabilities', 'toolDependencies', 'orchestrationCoupling'],
    },
    implementations: [
      {
        executorId: 'agent-capability-extractor',
        executorType: 'agent',
        label: 'Agent Capability Extractor',
        description: 'Separates semantic Capabilities from Skill instructions and Tool operations.',
      },
    ],
    defaultExecutorId: 'agent-capability-extractor',
    qualityChecks: ['capability-granularity-check', 'schema-valid'],
    tags: ['capability', 'decomposition'],
    status: 'ACTIVE',
  },
  {
    capabilityId: 'skill.quality.evaluate',
    name: 'Research Quality & Synthesis',
    description:
      'Synthesize structure, domain, and capability artifacts into a validated SkillQualityAssessment and ResearchReport.',
    domain: 'skill-evaluation',
    inputSchema: {
      type: 'object',
      required: ['subjectId'],
    },
    outputSchema: {
      type: 'object',
      required: ['overallReadiness', 'strengths', 'gaps', 'recommendations'],
    },
    implementations: [
      {
        executorId: 'agent-quality-evaluator',
        executorType: 'agent',
        label: 'Agent Quality Synthesizer',
        description: 'Produces structured assessment and evidence-backed improvement recommendations.',
      },
    ],
    defaultExecutorId: 'agent-quality-evaluator',
    qualityChecks: ['evidence-traceable', 'uncertainties-marked'],
    tags: ['quality', 'synthesis'],
    status: 'ACTIVE',
  },
  {
    capabilityId: 'skill.compare',
    name: 'Multi-Subject Comparative Analysis',
    description:
      'Normalize dimensions across multiple ResearchSubjects reusing existing validated Artifacts without redundant re-analysis.',
    domain: 'skill-comparison',
    inputSchema: {
      type: 'object',
      required: ['subjectIds'],
    },
    outputSchema: {
      type: 'object',
      required: ['dimensions', 'tradeoffs', 'reusedArtifactIds', 'recommendation'],
    },
    implementations: [
      {
        executorId: 'agent-skill-comparator',
        executorType: 'agent',
        label: 'Agent Comparative Analyzer',
        description: 'Cross-subject comparison reusing existing SkillStructureReport and CapabilityModel artifacts.',
      },
    ],
    defaultExecutorId: 'agent-skill-comparator',
    qualityChecks: ['dimensions-normalized', 'artifact-provenance-linked'],
    tags: ['compare', 'artifact-reuse'],
    status: 'ACTIVE',
  },
  {
    capabilityId: 'skill.package.create',
    name: 'Artifact-Driven Skill Package Reconstruction',
    description:
      'Synthesize a clean, modular SkillCreationPlan and SKILL.md package from validated Domain and Capability artifacts.',
    domain: 'skill-creation',
    inputSchema: {
      type: 'object',
      required: ['goal'],
    },
    outputSchema: {
      type: 'object',
      required: ['packageName', 'creationPlan', 'skillMarkdown', 'recommendedFiles'],
    },
    implementations: [
      {
        executorId: 'agent-skill-creator',
        executorType: 'agent',
        label: 'Agent Skill Architect',
        description: 'Constructs a modular SKILL.md package grounded in selected source Artifacts.',
      },
    ],
    defaultExecutorId: 'agent-skill-creator',
    qualityChecks: ['frontmatter-valid', 'non-coupling-rules-enforced'],
    tags: ['create', 'synthesis'],
    status: 'ACTIVE',
  },
  {
    capabilityId: 'skill.package.validate',
    name: 'Skill Package Static & Contract Validation',
    description:
      'Validate Skill package frontmatter, directory layout, untrusted script isolation, and instruction clarity.',
    domain: 'skill-evaluation',
    inputSchema: {
      type: 'object',
      required: ['skillMarkdown'],
    },
    outputSchema: {
      type: 'object',
      required: ['passed', 'checks', 'warnings'],
    },
    implementations: [
      {
        executorId: 'static-package-validator',
        executorType: 'function',
        label: 'Deterministic Package Validator',
        description: 'Runs strict YAML frontmatter, section structure, and security boundary rules.',
      },
    ],
    defaultExecutorId: 'static-package-validator',
    qualityChecks: ['frontmatter-schema', 'security-policy-boundary'],
    tags: ['validate', 'deterministic'],
    status: 'ACTIVE',
  },
];
