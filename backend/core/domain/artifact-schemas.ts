/**
 * Formal Artifact Schema Registry & Runtime Validator.
 * Ensures every intermediate and final research Artifact produced by Functions or Agents
 * strictly conforms to a declared structural contract before persistence.
 */

import { DomainError } from './task.ts';

export interface ArtifactSchemaProperty {
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  itemType?: string;
}

export interface ArtifactSchemaDefinition {
  artifactType: string;
  schemaVersion: string;
  title: string;
  titleZh: string;
  description: string;
  descriptionZh: string;
  requiredFields: string[];
  properties: Record<string, ArtifactSchemaProperty>;
}

export interface SchemaValidationResult {
  valid: boolean;
  schemaVersion: string;
  missingFields: string[];
  typeMismatches: string[];
}

export const ARTIFACT_SCHEMA_DEFINITIONS: ArtifactSchemaDefinition[] = [
  {
    artifactType: 'FileInventory',
    schemaVersion: '1.0',
    title: 'Source File Inventory Schema',
    titleZh: '源码文件清单契约',
    description: 'Deterministic index of package files, frontmatter presence, and kind breakdown.',
    descriptionZh: '确定性索引技能包文件分布、Frontmatter 声明及资源类型统计。',
    requiredFields: ['subjectId', 'subjectName', 'versionLabel', 'hasFrontmatter', 'totalFiles', 'filesByKind'],
    properties: {
      subjectId: { type: 'string', description: 'Unique research subject identifier' },
      subjectName: { type: 'string', description: 'Canonical subject name' },
      versionLabel: { type: 'string', description: 'Immutable snapshot version label' },
      hasFrontmatter: { type: 'boolean', description: 'Whether YAML frontmatter header is declared' },
      totalFiles: { type: 'number', description: 'Total indexed files in snapshot' },
      filesByKind: { type: 'object', description: 'File counts grouped by manifest/reference/script/asset/doc' },
    },
  },
  {
    artifactType: 'SkillStructureReport',
    schemaVersion: '1.0',
    title: 'Skill Structure & Boundary Schema',
    titleZh: '技能结构与边界分析契约',
    description: 'Observable markdown hierarchy, structural responsibilities, and script/security boundary findings.',
    descriptionZh: '显式区分客观事实与结构推断，记录章节职责与脚本安全边界检查结果。',
    requiredFields: ['facts', 'sections', 'securityFindings', 'uncertainties'],
    properties: {
      facts: { type: 'array', itemType: 'string', description: 'Directly observed structural facts' },
      inferredConclusions: { type: 'array', itemType: 'string', description: 'Inferred architectural notes' },
      sections: { type: 'array', itemType: 'object', description: 'Instruction sections and responsibilities' },
      securityFindings: { type: 'array', itemType: 'object', description: 'Untrusted script or boundary findings' },
      uncertainties: { type: 'array', itemType: 'string', description: 'Items requiring human verification' },
    },
  },
  {
    artifactType: 'SkillDomainModel',
    schemaVersion: '1.0',
    title: 'Skill Domain Model Schema',
    titleZh: '技能领域模型契约',
    description: 'Extracted domain concepts, bounded entities, invariants, and business decision rules.',
    descriptionZh: '提取技能背后的核心业务领域概念、核心实体、约束规则与事实推断隔离说明。',
    requiredFields: ['domainSummary', 'entities', 'rules', 'facts', 'inferredConclusions', 'uncertainties'],
    properties: {
      domainSummary: { type: 'string', description: 'Concise domain problem boundary summary' },
      entities: { type: 'array', itemType: 'object', description: 'Named domain concepts and roles' },
      rules: { type: 'array', itemType: 'string', description: 'Explicit constraints and invariants' },
      facts: { type: 'array', itemType: 'string', description: 'Observable domain facts from source' },
      inferredConclusions: { type: 'array', itemType: 'string', description: 'Inferred domain patterns' },
      uncertainties: { type: 'array', itemType: 'string', description: 'Ambiguities for domain review' },
    },
  },
  {
    artifactType: 'SkillCapabilityModel',
    schemaVersion: '1.0',
    title: 'Skill Capability Decomposition Schema',
    titleZh: '技能原子能力拆解契约',
    description: 'Decomposed reusable capabilities, tool dependencies, and orchestration coupling assessment.',
    descriptionZh: '拆解可复用的原子能力单元、外部工具依赖及与工作流引擎的耦合度评估。',
    requiredFields: ['capabilities', 'toolDependencies', 'orchestrationCoupling', 'facts', 'inferredConclusions'],
    properties: {
      capabilities: { type: 'array', itemType: 'object', description: 'Atomic capability units and executor hints' },
      toolDependencies: { type: 'array', itemType: 'string', description: 'Required operational tool IDs' },
      orchestrationCoupling: { type: 'string', description: 'Assessment of workflow state leakage' },
      facts: { type: 'array', itemType: 'string', description: 'Observed tool and instruction bindings' },
      inferredConclusions: { type: 'array', itemType: 'string', description: 'Reuse and modularity recommendations' },
    },
  },
  {
    artifactType: 'SkillQualityAssessment',
    schemaVersion: '1.0',
    title: 'Skill Quality Assessment Schema',
    titleZh: '技能质量综合评估契约',
    description: 'Evidence-backed architectural strengths, identified gaps, readiness verdict, and next actions.',
    descriptionZh: '汇总结构、领域与能力资产形成的就绪度判断、核心优势、风险缺口及改进建议。',
    requiredFields: ['overallReadiness', 'executiveSummary', 'strengths', 'gaps', 'recommendations'],
    properties: {
      overallReadiness: { type: 'string', description: 'Production readiness classification' },
      executiveSummary: { type: 'string', description: 'Concise overall evaluation summary' },
      strengths: { type: 'array', itemType: 'string', description: 'Verified architectural strengths' },
      gaps: { type: 'array', itemType: 'string', description: 'Missing boundaries or structural risks' },
      recommendations: { type: 'array', itemType: 'string', description: 'Actionable remediation steps' },
    },
  },
  {
    artifactType: 'SkillPackage',
    schemaVersion: '1.0',
    title: 'Synthesized Skill Package Schema',
    titleZh: '重构技能包产出契约',
    description: 'Synthesized portable SKILL.md package with creation plan, retained capabilities, and file layout.',
    descriptionZh: '生成可独立部署的 SKILL.md 产物，显式声明保留能力、剥离耦合项与推荐目录结构。',
    requiredFields: ['packageName', 'creationPlan', 'recommendedFiles', 'skillMarkdown'],
    properties: {
      packageName: { type: 'string', description: 'Target slug for the new Skill package' },
      creationPlan: { type: 'object', description: 'Objective, retained capabilities, and excluded coupling' },
      recommendedFiles: { type: 'array', itemType: 'string', description: 'Suggested references/ and scripts/ paths' },
      skillMarkdown: { type: 'string', description: 'Full SKILL.md markdown with YAML frontmatter' },
    },
  },
  {
    artifactType: 'SkillEvaluationReport',
    schemaVersion: '1.0',
    title: 'Static Package Validation Schema',
    titleZh: '静态合规校验报告契约',
    description: 'Deterministic compliance check ledger covering frontmatter, layering, and secret isolation.',
    descriptionZh: '针对 SKILL.md 规范、分层边界与密钥隔离的确定性门禁校验清单。',
    requiredFields: ['packageName', 'passed', 'checks'],
    properties: {
      packageName: { type: 'string', description: 'Validated package identifier' },
      passed: { type: 'boolean', description: 'Overall validation pass/fail state' },
      checks: { type: 'array', itemType: 'object', description: 'Individual rule verification outcomes' },
    },
  },
];

const SCHEMA_BY_TYPE = new Map<string, ArtifactSchemaDefinition>(
  ARTIFACT_SCHEMA_DEFINITIONS.map((def) => [def.artifactType, def]),
);

export function getArtifactSchema(artifactType: string): ArtifactSchemaDefinition | null {
  return SCHEMA_BY_TYPE.get(artifactType) ?? null;
}

export function listArtifactSchemas(): ArtifactSchemaDefinition[] {
  return ARTIFACT_SCHEMA_DEFINITIONS;
}

export function validateArtifactContent(
  artifactType: string,
  content: Record<string, unknown>,
): SchemaValidationResult {
  const schema = getArtifactSchema(artifactType);
  if (!schema) {
    return {
      valid: true,
      schemaVersion: '1.0',
      missingFields: [],
      typeMismatches: [],
    };
  }

  const missingFields: string[] = [];
  const typeMismatches: string[] = [];

  for (const field of schema.requiredFields) {
    const val = content[field];
    if (val === undefined || val === null) {
      missingFields.push(field);
      continue;
    }
    const prop = schema.properties[field];
    if (!prop) continue;
    if (prop.type === 'array' && !Array.isArray(val)) {
      typeMismatches.push(`${field}: expected array`);
    } else if (prop.type === 'object' && (typeof val !== 'object' || Array.isArray(val))) {
      typeMismatches.push(`${field}: expected object`);
    } else if (
      (prop.type === 'string' || prop.type === 'number' || prop.type === 'boolean') &&
      typeof val !== prop.type
    ) {
      typeMismatches.push(`${field}: expected ${prop.type}`);
    }
  }

  return {
    valid: missingFields.length === 0 && typeMismatches.length === 0,
    schemaVersion: schema.schemaVersion,
    missingFields,
    typeMismatches,
  };
}

export function assertValidArtifactContent(
  artifactType: string,
  content: Record<string, unknown>,
): SchemaValidationResult {
  const result = validateArtifactContent(artifactType, content);
  if (!result.valid) {
    const reasons = [
      result.missingFields.length > 0
        ? `missing required fields [${result.missingFields.join(', ')}]`
        : '',
      result.typeMismatches.length > 0
        ? `type mismatches [${result.typeMismatches.join(', ')}]`
        : '',
    ]
      .filter(Boolean)
      .join('; ');
    throw new DomainError(
      'ARTIFACT_SCHEMA_VIOLATION',
      `Artifact "${artifactType}" violated schema contract v${result.schemaVersion}: ${reasons}`,
      422,
    );
  }
  return result;
}
