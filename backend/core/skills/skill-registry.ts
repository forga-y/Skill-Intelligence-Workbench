/**
 * Core Skill Loader & Registry.
 * Discovers portable Skill packages from /skills/ on disk, parses SKILL.md
 * frontmatter, enumerates references/scripts/assets, and enforces untrusted input boundaries.
 */

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface SkillResourceFile {
  relativePath: string;
  kind: 'manifest' | 'reference' | 'script' | 'asset';
  sizeBytes: number;
}

export interface LoadedSkillPackage {
  skillId: string;
  name: string;
  version: string;
  domain: string;
  description: string;
  allowedTools: string[];
  checksum: string;
  markdownContent: string;
  resources: SkillResourceFile[];
  hasUntrustedScripts: boolean;
  sourcePath: string;
  loadedAt: string;
}

export class FileSystemSkillRegistry {
  private readonly skills = new Map<string, LoadedSkillPackage>();
  private readonly rootDir: string;

  constructor(rootDir?: string) {
    this.rootDir = path.resolve(rootDir ?? path.resolve(process.cwd(), 'skills'));
    this.reloadFromDisk();
  }

  reloadFromDisk(): void {
    this.skills.clear();
    if (!fs.existsSync(this.rootDir)) {
      fs.mkdirSync(this.rootDir, { recursive: true });
      return;
    }

    const entries = fs.readdirSync(this.rootDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const skillDir = path.resolve(this.rootDir, entry.name);
      if (!skillDir.startsWith(this.rootDir + path.sep)) continue;
      const manifestPath = path.resolve(skillDir, 'SKILL.md');
      if (!manifestPath.startsWith(skillDir + path.sep)) continue;
      if (!fs.existsSync(manifestPath)) continue;

      const loaded = this.parseSkillDirectory(entry.name, skillDir, manifestPath);
      this.skills.set(loaded.skillId, loaded);
    }
  }

  listAll(): LoadedSkillPackage[] {
    return Array.from(this.skills.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  get(skillId: string): LoadedSkillPackage | null {
    return this.skills.get(skillId) ?? null;
  }

  registerOrUpdateSkill(params: {
    skillId: string;
    version: string;
    domain: string;
    description: string;
    allowedTools: string[];
    bodyMarkdown: string;
  }): LoadedSkillPackage {
    const safeSlug = params.skillId
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    if (!safeSlug || safeSlug.includes('..')) {
      throw new Error('Invalid skill identifier');
    }

    const skillDir = path.resolve(this.rootDir, safeSlug);
    if (!skillDir.startsWith(this.rootDir + path.sep)) {
      throw new Error('Skill path escapes configured root directory');
    }
    fs.mkdirSync(skillDir, { recursive: true });

    const toolsYaml =
      params.allowedTools.length > 0
        ? `allowed_tools:\n${params.allowedTools.map((t) => `  - ${t}`).join('\n')}`
        : 'allowed_tools: []';

    const fullContent = `---
name: ${safeSlug}
version: ${params.version || '1.0.0'}
domain: ${params.domain || 'general'}
description: ${params.description}
${toolsYaml}
---

${params.bodyMarkdown.trim()}
`;

    const manifestPath = path.resolve(skillDir, 'SKILL.md');
    if (!manifestPath.startsWith(skillDir + path.sep)) {
      throw new Error('Skill manifest path escapes skill directory');
    }
    fs.writeFileSync(manifestPath, fullContent, 'utf-8');
    const loaded = this.parseSkillDirectory(safeSlug, skillDir, manifestPath);
    this.skills.set(loaded.skillId, loaded);
    return loaded;
  }

  private parseSkillDirectory(
    dirName: string,
    skillDir: string,
    manifestPath: string,
  ): LoadedSkillPackage {
    const markdownContent = fs.readFileSync(manifestPath, 'utf-8');
    const checksum = createHash('sha256').update(markdownContent).digest('hex').slice(0, 16);
    const meta = parseYamlFrontmatter(markdownContent);

    const resources: SkillResourceFile[] = [
      {
        relativePath: 'SKILL.md',
        kind: 'manifest',
        sizeBytes: Buffer.byteLength(markdownContent, 'utf-8'),
      },
    ];

    for (const sub of [
      { folder: 'references', kind: 'reference' as const },
      { folder: 'scripts', kind: 'script' as const },
      { folder: 'assets', kind: 'asset' as const },
    ]) {
      const subDir = path.join(skillDir, sub.folder);
      if (fs.existsSync(subDir)) {
        for (const fileName of fs.readdirSync(subDir)) {
          const full = path.join(subDir, fileName);
          if (fs.statSync(full).isFile()) {
            resources.push({
              relativePath: `${sub.folder}/${fileName}`,
              kind: sub.kind,
              sizeBytes: fs.statSync(full).size,
            });
          }
        }
      }
    }

    return {
      skillId: meta.name || dirName,
      name: meta.name || dirName,
      version: meta.version || '1.0.0',
      domain: meta.domain || 'skill-research',
      description: meta.description || 'Portable Skill package',
      allowedTools: meta.allowedTools,
      checksum,
      markdownContent,
      resources,
      hasUntrustedScripts: resources.some((r) => r.kind === 'script'),
      sourcePath: `skills/${dirName}/SKILL.md`,
      loadedAt: new Date().toISOString(),
    };
  }
}

function parseYamlFrontmatter(content: string): {
  name?: string;
  version?: string;
  domain?: string;
  description?: string;
  allowedTools: string[];
} {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n/);
  if (!match) return { allowedTools: [] };

  const lines = match[1].split('\n');
  const result: Record<string, string> = {};
  const allowedTools: string[] = [];
  let inToolsList = false;

  for (const line of lines) {
    if (/^\s*-\s+/.test(line) && inToolsList) {
      allowedTools.push(line.replace(/^\s*-\s+/, '').trim());
      continue;
    }
    inToolsList = false;
    const colonIdx = line.indexOf(':');
    if (colonIdx > 0) {
      const key = line.slice(0, colonIdx).trim();
      const val = line.slice(colonIdx + 1).trim().replace(/^["']|["']$/g, '');
      if (key === 'allowed_tools') {
        inToolsList = true;
      } else if (key) {
        result[key] = val;
      }
    }
  }

  return {
    name: result.name,
    version: result.version,
    domain: result.domain,
    description: result.description,
    allowedTools,
  };
}
