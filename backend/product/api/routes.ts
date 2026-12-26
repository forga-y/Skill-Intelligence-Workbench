/**
 * Presentation Layer HTTP Routes & SSE Streaming for Skill Intelligence.
 * Maps HTTP requests to Application Use Cases; contains zero business or orchestration logic.
 */

import { createHash, randomUUID } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ApplicationContainer } from '../../core/bootstrap/container.ts';
import { ArtifactLifecycleStatus } from '../../core/domain/artifact.ts';
import { listArtifactSchemas } from '../../core/domain/artifact-schemas.ts';
import { DomainError } from '../../core/domain/task.ts';
import type { SubjectFileEntry } from '../domain/subject.ts';

export function createApiRouter(container: ApplicationContainer): Router {
  const router = Router();

  // Health probe
  router.get('/health', (_req, res) => {
    const dbHealth = container.healthCheck();
    res.status(dbHealth.ok ? 200 : 503).json({
      status: dbHealth.ok ? 'ok' : 'degraded',
      dbReady: dbHealth.dbReady,
      skillsLoaded: container.skillRegistry.listAll().length,
      workflowsRegistered: container.workflowRunner.listDefinitions().length,
      timestamp: new Date().toISOString(),
    });
  });

  // Projects
  router.get('/projects', (_req, res) => {
    res.json({ projects: container.subjectRepository.listProjects() });
  });

  // Domains
  router.get('/domains', (_req, res) => {
    const domains = container.subjectRepository.listDomains();
    const subjects = container.subjectRepository.listSubjects();
    const artifacts = container.artifactRepository.listAll();
    const enriched = domains.map((domain) => {
      const domainSubjects = subjects.filter((s) => s.subject.domainId === domain.id);
      const subjectIds = new Set(domainSubjects.map((s) => s.subject.id));
      const domainArtifacts = artifacts.filter(
        (a) => a.subjectId && subjectIds.has(a.subjectId),
      );
      return {
        ...domain,
        subjectCount: domainSubjects.length,
        artifactCount: domainArtifacts.length,
      };
    });
    res.json({ domains: enriched });
  });

  router.post('/domains', (req, res) => {
    const body = req.body as {
      name?: string;
      description?: string;
      problemStatements?: string[];
    };
    const name = String(body.name ?? '').trim();
    if (!name || name.length > 120) {
      throw new DomainError('INVALID_INPUT', 'Domain name is required (max 120 chars)');
    }
    const now = new Date().toISOString();
    const id = `dom_${randomUUID().slice(0, 10)}`;
    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '') || id;
    const problemStatements = Array.isArray(body.problemStatements)
      ? body.problemStatements.map((p) => String(p).trim()).filter(Boolean)
      : [];

    const domain = {
      id,
      slug,
      name,
      description: String(body.description ?? '').trim() || `Domain workspace for ${name}`,
      problemStatements,
      createdAt: now,
      updatedAt: now,
    };
    container.subjectRepository.saveDomain(domain);
    res.status(201).json({ domain });
  });

  // Artifact Schemas
  router.get('/schemas', (_req, res) => {
    res.json({ schemas: listArtifactSchemas() });
  });

  // Subjects & Versions
  router.get('/subjects', (_req, res) => {
    const subjects = container.subjectRepository.listSubjects();
    const allArtifacts = container.artifactRepository.listAll();
    const enriched = subjects.map((item) => ({
      ...item,
      artifactCount: allArtifacts.filter((a) => a.subjectId === item.subject.id).length,
      availableArtifactTypes: Array.from(
        new Set(
          allArtifacts
            .filter((a) => a.subjectId === item.subject.id)
            .map((a) => a.type),
        ),
      ),
    }));
    res.json({ subjects: enriched });
  });

  router.patch('/subjects/:id/domain', (req, res) => {
    const existing = container.subjectRepository.findSubjectWithVersions(req.params.id);
    if (!existing) {
      throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${req.params.id}" not found`, 404);
    }
    const body = req.body as { domainId?: string | null };
    const nextDomainId = body.domainId ? String(body.domainId).trim() : null;
    if (nextDomainId && !container.subjectRepository.findDomainById(nextDomainId)) {
      throw new DomainError('DOMAIN_NOT_FOUND', `Domain "${nextDomainId}" not found`, 404);
    }
    container.subjectRepository.updateSubjectDomain(existing.subject.id, nextDomainId);
    res.json(container.subjectRepository.findSubjectWithVersions(existing.subject.id));
  });

  router.post('/subjects', (req, res) => {
    const body = req.body as {
      name?: string;
      description?: string;
      versionLabel?: string;
      sourceUrl?: string;
      tags?: string[];
      skillMarkdown?: string;
      files?: SubjectFileEntry[];
      subjectId?: string;
      domainId?: string | null;
    };

    const skillMarkdown = String(body.skillMarkdown ?? '').trim();
    if (!skillMarkdown || skillMarkdown.length > 250000) {
      throw new DomainError(
        'INVALID_INPUT',
        'skillMarkdown is required and must be within 250 KB',
      );
    }

    const now = new Date().toISOString();
    const checksum = createHash('sha256').update(skillMarkdown).digest('hex').slice(0, 16);
    const versionId = `ver_${randomUUID().slice(0, 10)}`;

    const files: SubjectFileEntry[] =
      Array.isArray(body.files) && body.files.length > 0
        ? body.files
        : [{ path: 'SKILL.md', kind: 'manifest', sizeBytes: skillMarkdown.length }];

    if (body.subjectId) {
      const existing = container.subjectRepository.findSubjectWithVersions(body.subjectId);
      if (!existing) {
        throw new DomainError('SUBJECT_NOT_FOUND', `Subject "${body.subjectId}" not found`, 404);
      }
      container.subjectRepository.saveVersion({
        versionId,
        subjectId: existing.subject.id,
        versionLabel: body.versionLabel?.trim() || `v${existing.versions.length + 1}.0.0`,
        sourceType: 'upload',
        sourceUrl: body.sourceUrl?.trim() || existing.latestVersion?.sourceUrl || 'manual://import',
        checksum,
        skillMarkdown,
        files,
        importedAt: now,
      });
      existing.subject.latestVersionId = versionId;
      existing.subject.updatedAt = now;
      container.subjectRepository.saveSubject(existing.subject);
      res.status(201).json(container.subjectRepository.findSubjectWithVersions(existing.subject.id));
      return;
    }

    const name = String(body.name ?? '').trim();
    if (!name) {
      throw new DomainError('INVALID_INPUT', 'Subject name is required');
    }

    const subjectId = `subj_${randomUUID().slice(0, 10)}`;
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');

    const requestedDomainId = body.domainId ? String(body.domainId).trim() : null;
    if (requestedDomainId && !container.subjectRepository.findDomainById(requestedDomainId)) {
      throw new DomainError('DOMAIN_NOT_FOUND', `Domain "${requestedDomainId}" not found`, 404);
    }

    container.subjectRepository.saveSubject({
      id: subjectId,
      projectId: 'proj_skill_lab',
      domainId: requestedDomainId,
      slug: slug || subjectId,
      name,
      subjectType: 'skill_package',
      description: String(body.description ?? 'Imported Skill package').trim(),
      tags: Array.isArray(body.tags) ? body.tags : ['imported'],
      latestVersionId: versionId,
      createdAt: now,
      updatedAt: now,
    });

    container.subjectRepository.saveVersion({
      versionId,
      subjectId,
      versionLabel: body.versionLabel?.trim() || 'v1.0.0',
      sourceType: 'upload',
      sourceUrl: body.sourceUrl?.trim() || 'manual://import',
      checksum,
      skillMarkdown,
      files,
      importedAt: now,
    });

    res.status(201).json(container.subjectRepository.findSubjectWithVersions(subjectId));
  });

  // Capabilities, Skills, Tools, Workflows & Telemetry
  router.get('/capabilities', (_req, res) => {
    res.json({ capabilities: container.capabilityRegistry.listDefinitions() });
  });

  router.get('/skills', (_req, res) => {
    res.json({ skills: container.skillRegistry.listAll() });
  });

  router.post('/skills/reload', (_req, res) => {
    container.skillRegistry.reloadFromDisk();
    res.json({ skills: container.skillRegistry.listAll() });
  });

  router.post('/skills', (req, res) => {
    const body = req.body as {
      skillId?: string;
      version?: string;
      domain?: string;
      description?: string;
      allowedTools?: string[];
      bodyMarkdown?: string;
    };
    if (!body.skillId?.trim() || !body.bodyMarkdown?.trim()) {
      throw new DomainError('INVALID_INPUT', 'skillId and bodyMarkdown are required');
    }
    if (body.bodyMarkdown.length > 250000) {
      throw new DomainError('INVALID_INPUT', 'bodyMarkdown exceeds maximum allowed size');
    }
    const saved = container.skillRegistry.registerOrUpdateSkill({
      skillId: body.skillId.trim(),
      version: body.version?.trim() || '1.0.0',
      domain: body.domain?.trim() || 'skill-research',
      description: body.description?.trim() || 'Registered Skill package',
      allowedTools: Array.isArray(body.allowedTools)
        ? body.allowedTools.map((t) => String(t).trim()).filter(Boolean)
        : [],
      bodyMarkdown: body.bodyMarkdown,
    });
    res.status(201).json({ skill: saved });
  });

  router.get('/tools', (_req, res) => {
    res.json({ tools: container.toolRegistry.listAll() });
  });

  router.get('/workflows', (_req, res) => {
    const runs = container.taskService.listTasks();
    const runCountByWf = runs.reduce<Record<string, number>>((acc, t) => {
      const key = `${t.workflowId}@${t.workflowVersion}`;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});
    const workflows = container.workflowRunner.listDefinitions().map((wf) => ({
      ...wf,
      runCount: runCountByWf[`${wf.workflowId}@${wf.version}`] ?? 0,
    }));
    res.json({ workflows });
  });

  router.get('/providers', (_req, res) => {
    res.json({ providers: container.agentRegistry.list() });
  });

  router.get('/telemetry', (_req, res) => {
    res.json(container.telemetryRepository.getObservabilitySnapshot());
  });

  router.post('/telemetry', (req, res) => {
    const body = req.body as {
      eventName?: string;
      category?: 'navigation' | 'workflow' | 'governance' | 'artifact';
      properties?: Record<string, unknown>;
    };
    const allowedCategories = new Set(['navigation', 'workflow', 'governance', 'artifact']);
    if (!body.eventName?.trim() || body.eventName.length > 120) {
      throw new DomainError('INVALID_INPUT', 'Valid eventName is required');
    }
    const category =
      body.category && allowedCategories.has(body.category) ? body.category : 'navigation';
    const record = container.telemetryRepository.track({
      eventName: body.eventName.trim(),
      category,
      properties:
        body.properties && typeof body.properties === 'object' ? body.properties : undefined,
    });
    res.status(201).json({ event: record });
  });

  // Tasks & Workflow Executions
  router.get('/tasks', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const tasks = container.taskService.listTasks({ status });
    res.json({ tasks });
  });

  router.post('/tasks', (req, res) => {
    const body = req.body as {
      title?: string;
      workflowId?: string;
      workflowVersion?: string;
      subjectIds?: string[];
      inputArtifactIds?: string[];
      input?: Record<string, unknown>;
      executorOverrides?: Record<string, string>;
      providerId?: string;
    };

    if (!body.workflowId) {
      throw new DomainError('INVALID_INPUT', 'workflowId is required');
    }

    const subjectIds = Array.isArray(body.subjectIds) ? body.subjectIds : [];
    const task = container.taskService.createAndEnqueueTask({
      projectId: 'proj_skill_lab',
      taskType: body.workflowId,
      title: body.title?.trim() || `Task (${body.workflowId})`,
      workflowId: body.workflowId,
      workflowVersion: body.workflowVersion ?? '1.0',
      subjectIds,
      inputArtifactIds: Array.isArray(body.inputArtifactIds) ? body.inputArtifactIds : [],
      input: {
        ...(body.input ?? {}),
        subjectId: subjectIds[0] ?? body.input?.subjectId,
        subjectIds,
      },
      executorOverrides: body.executorOverrides,
      providerId: body.providerId,
    });

    res.status(201).json({ task });
  });

  router.get('/tasks/:id', (req, res) => {
    const detail = container.taskService.getTaskDetail(req.params.id);
    res.json(detail);
  });

  router.post('/tasks/:id/decisions', async (req, res, next) => {
    try {
      const body = req.body as {
        nodeId?: string;
        decision?: 'APPROVE' | 'REJECT' | 'SUBMIT_INPUT';
        note?: string;
      };
      if (!body.nodeId || !body.decision) {
        throw new DomainError('INVALID_INPUT', 'nodeId and decision are required');
      }
      const detail = await container.taskService.submitDecision(
        req.params.id,
        body.nodeId,
        body.decision,
        { note: body.note },
      );
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/tasks/:id/steps/:stepId/retry', async (req, res, next) => {
    try {
      const detail = await container.taskService.retryStep(req.params.id, req.params.stepId);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/tasks/:id/steps/:stepId/skip', async (req, res, next) => {
    try {
      const detail = await container.taskService.skipStep(req.params.id, req.params.stepId);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  router.post('/tasks/:id/cancel', async (req, res, next) => {
    try {
      const detail = await container.taskService.cancelTask(req.params.id);
      res.json(detail);
    } catch (err) {
      next(err);
    }
  });

  // Artifacts
  router.get('/artifacts', (req, res) => {
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;
    const subjectId = typeof req.query.subjectId === 'string' ? req.query.subjectId : undefined;
    const artifacts = container.artifactRepository.listAll({ type, subjectId });
    res.json({ artifacts });
  });

  router.get('/artifacts/:id', (req, res) => {
    const artifact = container.artifactRepository.findById(req.params.id);
    if (!artifact) {
      throw new DomainError('ARTIFACT_NOT_FOUND', `Artifact "${req.params.id}" not found`, 404);
    }
    res.json({ artifact });
  });

  router.patch('/artifacts/:id/status', (req, res) => {
    const body = req.body as { status?: ArtifactLifecycleStatus };
    if (!body.status || !Object.values(ArtifactLifecycleStatus).includes(body.status)) {
      throw new DomainError('INVALID_INPUT', 'Valid ArtifactLifecycleStatus is required');
    }
    const existing = container.artifactRepository.findById(req.params.id);
    if (!existing) {
      throw new DomainError('ARTIFACT_NOT_FOUND', `Artifact "${req.params.id}" not found`, 404);
    }
    container.artifactRepository.updateLifecycleStatus(req.params.id, body.status);
    res.json({ artifact: container.artifactRepository.findById(req.params.id) });
  });

  router.get('/artifacts/:id/notes', (req, res) => {
    const existing = container.artifactRepository.findById(req.params.id);
    if (!existing) {
      throw new DomainError('ARTIFACT_NOT_FOUND', `Artifact "${req.params.id}" not found`, 404);
    }
    res.json({ notes: container.artifactRepository.listNotes(req.params.id) });
  });

  router.post('/artifacts/:id/notes', (req, res) => {
    const existing = container.artifactRepository.findById(req.params.id);
    if (!existing) {
      throw new DomainError('ARTIFACT_NOT_FOUND', `Artifact "${req.params.id}" not found`, 404);
    }
    const body = req.body as { author?: string; content?: string };
    const content = String(body.content ?? '').trim();
    if (!content || content.length > 4000) {
      throw new DomainError('INVALID_INPUT', 'Note content is required (max 4000 chars)');
    }
    const note = {
      noteId: `note_${randomUUID().slice(0, 10)}`,
      artifactId: req.params.id,
      author: String(body.author ?? '').trim() || 'Architect',
      content,
      createdAt: new Date().toISOString(),
    };
    container.artifactRepository.addNote(note);
    container.telemetryRepository.track({
      eventName: 'artifact.note.added',
      category: 'artifact',
      properties: { artifactId: req.params.id },
    });
    res.status(201).json({ note, notes: container.artifactRepository.listNotes(req.params.id) });
  });

  // Observability Event Stream (SSE)
  router.get('/events/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const taskIdFilter = typeof req.query.taskId === 'string' ? req.query.taskId : null;
    const unsubscribe = container.eventBus.subscribe((event) => {
      if (taskIdFilter && event.taskId !== taskIdFilter) {
        return;
      }
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    const keepAlive = setInterval(() => {
      res.write(': keepalive\n\n');
    }, 20000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  router.get('/events', (_req, res) => {
    res.json({ events: container.eventRepository.listRecent(40) });
  });

  // DomainError handler
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DomainError) {
      res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
      return;
    }
    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message } });
  });

  return router;
}
