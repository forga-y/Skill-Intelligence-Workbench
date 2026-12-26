/**
 * Skill Intelligence Product Tool Definitions.
 */

import type { ToolDefinition } from '../../core/tools/tool-registry.ts';

export const PRODUCT_TOOLS: ToolDefinition[] = [
  {
    toolId: 'repo.snapshot.read',
    name: 'Subject Snapshot Reader',
    category: 'repository',
    description: 'Reads immutable ResearchSubject version snapshots, checksums, and file metadata.',
    permissionScope: 'READ_ONLY',
    idempotent: true,
    timeoutMs: 2000,
    inputSchema: { type: 'object', required: ['subjectId'] },
    outputSchema: { type: 'object', required: ['versionId', 'checksum', 'files'] },
  },
  {
    toolId: 'markdown.ast.parse',
    name: 'Skill Markdown Frontmatter & Section Parser',
    category: 'parser',
    description: 'Deterministically parses YAML frontmatter and heading hierarchy without code execution.',
    permissionScope: 'SANDBOXED_PARSE',
    idempotent: true,
    timeoutMs: 1500,
    inputSchema: { type: 'object', required: ['skillMarkdown'] },
    outputSchema: { type: 'object', required: ['frontmatter', 'sections'] },
  },
  {
    toolId: 'security.boundary.scan',
    name: 'Untrusted Resource & Secret Scanner',
    category: 'security',
    description: 'Detects untrusted scripts in scripts/ directories and scans for embedded API key patterns.',
    permissionScope: 'SANDBOXED_PARSE',
    idempotent: true,
    timeoutMs: 1500,
    inputSchema: { type: 'object', required: ['files', 'skillMarkdown'] },
    outputSchema: { type: 'object', required: ['findings'] },
  },
  {
    toolId: 'artifact.store.read',
    name: 'Artifact Provenance Resolver',
    category: 'storage',
    description: 'Retrieves validated Artifact payloads by ID or Subject lineage for cross-task reuse.',
    permissionScope: 'READ_ONLY',
    idempotent: true,
    timeoutMs: 2000,
    inputSchema: { type: 'object', required: ['artifactId'] },
    outputSchema: { type: 'object', required: ['artifact'] },
  },
  {
    toolId: 'schema.json.validate',
    name: 'Artifact & Package Contract Validator',
    category: 'parser',
    description: 'Verifies package structure, orchestration decoupling invariants, and schema compatibility.',
    permissionScope: 'SANDBOXED_PARSE',
    idempotent: true,
    timeoutMs: 1500,
    inputSchema: { type: 'object', required: ['skillMarkdown'] },
    outputSchema: { type: 'object', required: ['passed', 'checks'] },
  },
  {
    toolId: 'gemini.structured.invoke',
    name: 'Gemini Interactions Structured Call',
    category: 'ai-runtime',
    description: 'Invokes Gemini Interactions API via AgentProvider with enforced JSON response_format.',
    permissionScope: 'EXTERNAL_MODEL_API',
    idempotent: false,
    timeoutMs: 45000,
    inputSchema: { type: 'object', required: ['systemInstruction', 'prompt', 'outputSchema'] },
    outputSchema: { type: 'object', required: ['structuredOutput'] },
  },
];
