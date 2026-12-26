/**
 * Deterministic Function Executors for Skill Intelligence Capabilities.
 */

import type {
  CapabilityExecutor,
  ExecutorContext,
  ExecutorResult,
} from '../../../core/contracts/capability.ts';
import { DomainError } from '../../../core/domain/task.ts';
import type { SubjectFileEntry, SubjectVersion } from '../../domain/subject.ts';

interface ResolvedSubjectBundle {
  subject: {
    id: string;
    name: string;
    slug: string;
    description: string;
  };
  version: SubjectVersion;
}

function parseFrontmatter(markdown: string): {
  frontmatter: Record<string, string>;
  body: string;
  hasFrontmatter: boolean;
} {
  const match = markdown.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
  if (!match) {
    return { frontmatter: {}, body: markdown, hasFrontmatter: false };
  }
  const rawYaml = match[1];
  const body = match[2];
  const frontmatter: Record<string, string> = {};
  for (const line of rawYaml.split('\n')) {
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const key = line.slice(0, colonIdx).trim();
      const val = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (key) frontmatter[key] = val;
    }
  }
  return { frontmatter, body, hasFrontmatter: true };
}

function extractSections(body: string): Array<{ level: number; title: string; lineCount: number }> {
  const lines = body.split('\n');
  const sections: Array<{ level: number; title: string; lineCount: number }> = [];
  let current: { level: number; title: string; startLine: number } | null = null;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      if (current) {
        sections.push({
          level: current.level,
          title: current.title,
          lineCount: idx - current.startLine,
        });
      }
      current = { level: heading[1].length, title: heading[2].trim(), startLine: idx };
    }
  }
  if (current) {
    sections.push({
      level: current.level,
      title: current.title,
      lineCount: lines.length - current.startLine,
    });
  }
  return sections;
}

export class RepositoryInspectExecutor implements CapabilityExecutor {
  readonly executorId = 'static-repository-inspector';
  readonly capabilityId = 'repository.inspect';
  readonly executorType = 'function' as const;
  readonly label = 'Static Snapshot Parser';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const subjectId = String(input.subjectId ?? '');
    if (!subjectId) {
      throw new DomainError('MISSING_SUBJECT_ID', 'subjectId is required for repository.inspect');
    }

    context.logProgress('Resolving ResearchSubject snapshot', { subjectId });
    const bundle = (await context.resolveSubjectData(
      subjectId,
      input.subjectVersionId ? String(input.subjectVersionId) : null,
    )) as ResolvedSubjectBundle | null;

    if (!bundle) {
      throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${subjectId}" not found`, 404);
    }

    const { frontmatter, hasFrontmatter } = parseFrontmatter(bundle.version.skillMarkdown);
    context.recordToolUsage('repo.snapshot.read', {
      inputSummary: `subjectId=${subjectId}`,
      outputSummary: `${bundle.version.files.length} files (${bundle.version.versionLabel})`,
      durationMs: 6,
    });
    context.recordToolUsage('markdown.ast.parse', {
      inputSummary: `SKILL.md (${bundle.version.skillMarkdown.length} chars)`,
      outputSummary: `hasFrontmatter=${hasFrontmatter}`,
      durationMs: 7,
    });
    const filesByKind = bundle.version.files.reduce<Record<string, number>>((acc, file) => {
      acc[file.kind] = (acc[file.kind] ?? 0) + 1;
      return acc;
    }, {});

    return {
      artifactType: 'FileInventory',
      artifactTitle: `${bundle.subject.name} — File Inventory`,
      artifactSummary: `${bundle.version.files.length} files indexed from ${bundle.version.versionLabel} (${bundle.version.checksum})`,
      sourceType: 'FUNCTION',
      sourceRef: this.executorId,
      qualityPassed: hasFrontmatter && bundle.version.files.length > 0,
      output: {
        subjectId: bundle.subject.id,
        subjectName: bundle.subject.name,
        versionId: bundle.version.versionId,
        versionLabel: bundle.version.versionLabel,
        checksum: bundle.version.checksum,
        sourceUrl: bundle.version.sourceUrl,
        hasFrontmatter,
        frontmatter,
        totalFiles: bundle.version.files.length,
        filesByKind,
        files: bundle.version.files.map((f: SubjectFileEntry) => ({
          path: f.path,
          kind: f.kind,
          sizeBytes: f.sizeBytes,
        })),
      },
    };
  }
}

export class StaticStructureAnalyzeExecutor implements CapabilityExecutor {
  readonly executorId = 'static-structure-analyzer';
  readonly capabilityId = 'skill.structure.analyze';
  readonly executorType = 'function' as const;
  readonly label = 'Static Rule Analyzer';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    const subjectId = String(input.subjectId ?? '');
    const bundle = (await context.resolveSubjectData(subjectId)) as ResolvedSubjectBundle | null;
    if (!bundle) {
      throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${subjectId}" not found`, 404);
    }

    context.logProgress('Analyzing markdown structure and security boundaries', { subjectId });
    const { frontmatter, body, hasFrontmatter } = parseFrontmatter(bundle.version.skillMarkdown);
    const sections = extractSections(body);
    const scriptFiles = bundle.version.files.filter((f) => f.kind === 'script');
    const referenceFiles = bundle.version.files.filter((f) => f.kind === 'reference');

    context.recordToolUsage('repo.snapshot.read', {
      inputSummary: `subjectId=${subjectId}`,
      outputSummary: `manifest + ${referenceFiles.length} references`,
      durationMs: 5,
    });
    context.recordToolUsage('markdown.ast.parse', {
      inputSummary: `Parse sections & frontmatter`,
      outputSummary: `${sections.length} sections extracted`,
      durationMs: 7,
    });
    context.recordToolUsage('security.boundary.scan', {
      inputSummary: `Scan ${bundle.version.files.length} files & markdown body`,
      outputSummary: `${scriptFiles.length} script file(s) flagged`,
      durationMs: 6,
    });

    const securityFindings: Array<{ severity: 'info' | 'warning'; rule: string; detail: string }> =
      [];

    if (scriptFiles.length > 0) {
      securityFindings.push({
        severity: 'warning',
        rule: 'untrusted-script-isolation',
        detail: `Package contains ${scriptFiles.length} script file(s) (${scriptFiles.map((s) => s.path).join(', ')}). Must remain isolated and never auto-executed.`,
      });
    }
    if (/api[_-]?key|secret|token/i.test(body)) {
      securityFindings.push({
        severity: 'info',
        rule: 'credential-guidance-detected',
        detail: 'Skill references credential/secret handling; verify secrets remain server-side.',
      });
    }

    const totalLines = bundle.version.skillMarkdown.split('\n').length;

    return {
      artifactType: 'SkillStructureReport',
      artifactTitle: `${bundle.subject.name} — Structure Report`,
      artifactSummary: `${sections.length} instruction sections, ${referenceFiles.length} references, ${scriptFiles.length} scripts (${totalLines} lines).`,
      sourceType: 'FUNCTION',
      sourceRef: this.executorId,
      qualityPassed: hasFrontmatter && sections.length >= 2,
      output: {
        subjectId: bundle.subject.id,
        versionId: bundle.version.versionId,
        facts: [
          `Frontmatter present: ${hasFrontmatter}`,
          `Declared skill name: ${frontmatter.name ?? 'undeclared'}`,
          `Total markdown lines: ${totalLines}`,
          `Top-level and nested sections: ${sections.length}`,
          `Reference files: ${referenceFiles.length}, Script files: ${scriptFiles.length}`,
        ],
        sections,
        resourceCategories: {
          manifests: bundle.version.files.filter((f) => f.kind === 'manifest').map((f) => f.path),
          references: referenceFiles.map((f) => f.path),
          scripts: scriptFiles.map((f) => f.path),
          assets: bundle.version.files.filter((f) => f.kind === 'asset').map((f) => f.path),
        },
        securityFindings,
        uncertainties:
          sections.length < 2
            ? ['Few markdown headings detected; semantic responsibilities may be implicit.']
            : [],
      },
    };
  }
}

export class PackageValidateExecutor implements CapabilityExecutor {
  readonly executorId = 'static-package-validator';
  readonly capabilityId = 'skill.package.validate';
  readonly executorType = 'function' as const;
  readonly label = 'Deterministic Package Validator';

  async execute(
    input: Record<string, unknown>,
    context: ExecutorContext,
  ): Promise<ExecutorResult> {
    let skillMarkdown = typeof input.skillMarkdown === 'string' ? input.skillMarkdown : '';
    let packageName = typeof input.packageName === 'string' ? input.packageName : 'Skill Package';

    if (!skillMarkdown && input.subjectId) {
      const bundle = (await context.resolveSubjectData(
        String(input.subjectId),
      )) as ResolvedSubjectBundle | null;
      if (bundle) {
        skillMarkdown = bundle.version.skillMarkdown;
        packageName = bundle.subject.name;
      }
    }

    if (!skillMarkdown && Array.isArray(input.inputArtifactIds) && input.inputArtifactIds.length > 0) {
      const art = context.resolveArtifact(String(input.inputArtifactIds[0]));
      const content = art?.content as Record<string, unknown> | undefined;
      if (content && typeof content.skillMarkdown === 'string') {
        skillMarkdown = content.skillMarkdown;
        packageName = String(content.packageName ?? art?.name ?? packageName);
      }
    }

    if (!skillMarkdown) {
      throw new DomainError(
        'MISSING_SKILL_MARKDOWN',
        'No skillMarkdown content found on Subject or input Artifact for validation.',
      );
    }

    context.logProgress('Running deterministic contract checks', { packageName });

    const { frontmatter, body, hasFrontmatter } = parseFrontmatter(skillMarkdown);
    const sections = extractSections(body);
    context.recordToolUsage('schema.json.validate', {
      inputSummary: `package=${packageName}`,
      outputSummary: `frontmatter=${hasFrontmatter}, sections=${sections.length}`,
      durationMs: 5,
    });
    context.recordToolUsage('security.boundary.scan', {
      inputSummary: `secret & coupling scan (${skillMarkdown.length} chars)`,
      outputSummary: 'Deterministic security scan complete',
      durationMs: 6,
    });

    const checks = [
      {
        id: 'frontmatter-present',
        label: 'YAML Frontmatter Present',
        passed: hasFrontmatter,
        detail: hasFrontmatter ? 'Valid YAML frontmatter delimiter found.' : 'Missing --- YAML frontmatter block.',
      },
      {
        id: 'frontmatter-name-description',
        label: 'Required Name & Description Fields',
        passed: Boolean(frontmatter.name && frontmatter.description),
        detail:
          frontmatter.name && frontmatter.description
            ? `Declared name="${frontmatter.name}" with description.`
            : 'Frontmatter must declare both name and description.',
      },
      {
        id: 'section-hierarchy',
        label: 'Structured Markdown Sections',
        passed: sections.length >= 2,
        detail: `Detected ${sections.length} structured heading sections.`,
      },
      {
        id: 'workflow-decoupling-check',
        label: 'No Hardcoded Orchestration State Coupling',
        passed: !/workflow_run_id|step_run_id|task_status/i.test(body),
        detail: /workflow_run_id|step_run_id|task_status/i.test(body)
          ? 'Detected references to internal Workflow/Task state fields inside SKILL.md.'
          : 'Skill instructions remain decoupled from internal workflow state.',
      },
      {
        id: 'secret-leak-check',
        label: 'No Embedded Credentials',
        passed: !/(AIza[0-9A-Za-z-_]{35}|sk-[0-9A-Za-z]{20,})/.test(skillMarkdown),
        detail: 'Scanned markdown body for embedded API keys or tokens.',
      },
    ];

    const passed = checks.every((c) => c.passed);
    const warnings = checks.filter((c) => !c.passed).map((c) => c.detail);

    return {
      artifactType: 'SkillEvaluationReport',
      artifactTitle: `${packageName} — Validation Report`,
      artifactSummary: `${checks.filter((c) => c.passed).length}/${checks.length} deterministic checks passed.`,
      sourceType: 'FUNCTION',
      sourceRef: this.executorId,
      qualityPassed: passed,
      output: {
        packageName,
        passed,
        checksTotal: checks.length,
        checksPassed: checks.filter((c) => c.passed).length,
        checks,
        warnings,
        sectionsCount: sections.length,
      },
    };
  }
}
