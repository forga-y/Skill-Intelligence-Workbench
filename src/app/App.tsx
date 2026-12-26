import { useCallback, useEffect, useRef, useState } from 'react';
import { ArtifactMonographDrawer } from '../components/ArtifactMonographDrawer';
import { CommandPalette } from '../components/CommandPalette';
import { NewTaskModal, type LaunchIntent } from '../components/NewTaskModal';
import { AppSidebarLayout, type NavSection } from '../layouts/AppSidebarLayout';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../lib/telemetry';
import { ArtifactsPage } from '../pages/ArtifactsPage';
import { CapabilitiesPage } from '../pages/CapabilitiesPage';
import { CreateSkillPage } from '../pages/CreateSkillPage';
import { DomainsPage } from '../pages/DomainsPage';
import { SkillsPage } from '../pages/SkillsPage';
import { SubjectsPage } from '../pages/SubjectsPage';
import { TasksPage } from '../pages/TasksPage';
import { TelemetryPage } from '../pages/TelemetryPage';
import { ToolsPage } from '../pages/ToolsPage';
import { WorkflowsPage } from '../pages/WorkflowsPage';
import type {
  ArtifactDTO,
  ArtifactSchemaDTO,
  CapabilityDefinitionDTO,
  DomainDTO,
  LoadedSkillPackageDTO,
  ObservabilitySnapshotDTO,
  SubjectBundleDTO,
  TaskDTO,
  TaskDetailDTO,
  ToolWithAuditDTO,
  WorkflowDefinitionDTO,
} from '../types/contracts';

const VALID_SECTIONS: NavSection[] = [
  'domains',
  'subjects',
  'archive',
  'create',
  'tasks',
  'workflows',
  'capabilities',
  'skills',
  'tools',
  'telemetry',
];

function parseHashRoute(): { section: NavSection; taskId: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const candidate = pathPart as NavSection;
  const section = VALID_SECTIONS.includes(candidate) ? candidate : 'domains';
  const params = new URLSearchParams(queryPart ?? '');
  const taskId = params.get('taskId');
  return { section, taskId };
}

function writeHashRoute(section: NavSection, taskId: string | null) {
  const qs = section === 'tasks' && taskId ? `?taskId=${encodeURIComponent(taskId)}` : '';
  const target = `#/${section}${qs}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

export default function App() {
  const initialRoute = parseHashRoute();
  const [section, setSection] = useState<NavSection>(initialRoute.section);
  const [domains, setDomains] = useState<DomainDTO[]>([]);
  const [schemas, setSchemas] = useState<ArtifactSchemaDTO[]>([]);
  const [subjects, setSubjects] = useState<SubjectBundleDTO[]>([]);
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [artifacts, setArtifacts] = useState<ArtifactDTO[]>([]);
  const [capabilities, setCapabilities] = useState<CapabilityDefinitionDTO[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowDefinitionDTO[]>([]);
  const [skills, setSkills] = useState<LoadedSkillPackageDTO[]>([]);
  const [tools, setTools] = useState<ToolWithAuditDTO[]>([]);
  const [telemetry, setTelemetry] = useState<ObservabilitySnapshotDTO | null>(null);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialRoute.taskId);
  const [taskDetail, setTaskDetail] = useState<TaskDetailDTO | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [preferredTaskView, setPreferredTaskView] = useState<'stages' | 'trace'>('stages');
  const [autoOpenTaskDetail, setAutoOpenTaskDetail] = useState(Boolean(initialRoute.taskId));

  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [launcherIntent, setLauncherIntent] = useState<LaunchIntent>('research');
  const [inspectedArtifact, setInspectedArtifact] = useState<ArtifactDTO | null>(null);
  const [preselectedArtifactId, setPreselectedArtifactId] = useState<string | null>(null);
  const [preselectedDomainId, setPreselectedDomainId] = useState<string | null>(null);
  const [focusedDomainId, setFocusedDomainId] = useState<string | null>(null);
  const [focusedSubjectId, setFocusedSubjectId] = useState<string | null>(null);
  const [inspectSkillId, setInspectSkillId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [domRes, schemaRes, subjRes, taskRes, artRes, capRes, wfRes, skillRes, toolRes, telRes] =
      await Promise.all([
        apiClient.listDomains(),
        apiClient.listSchemas(),
        apiClient.listSubjects(),
        apiClient.listTasks(),
        apiClient.listArtifacts(),
        apiClient.listCapabilities(),
        apiClient.listWorkflows(),
        apiClient.listSkills(),
        apiClient.listTools(),
        apiClient.getTelemetry(),
      ]);

    setDomains(domRes.domains);
    setSchemas(schemaRes.schemas);
    setSubjects(subjRes.subjects);
    setTasks(taskRes.tasks);
    setArtifacts(artRes.artifacts);
    setCapabilities(capRes.capabilities);
    setWorkflows(wfRes.workflows);
    setSkills(skillRes.skills);
    setTools(toolRes.tools);
    setTelemetry(telRes);

    setSelectedTaskId((prev) => {
      if (prev && taskRes.tasks.some((item) => item.id === prev)) {
        return prev;
      }
      return taskRes.tasks[0]?.id ?? null;
    });
  }, []);

  const loadTaskDetail = useCallback(async (taskId: string) => {
    setLoadingDetail(true);
    try {
      const detail = await apiClient.getTaskDetail(taskId);
      setTaskDetail(detail);
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const refreshSkills = useCallback(async () => {
    const { skills: nextSkills } = await apiClient.listSkills();
    setSkills(nextSkills);
  }, []);

  const refreshTelemetry = useCallback(async () => {
    const [telRes, toolRes, wfRes] = await Promise.all([
      apiClient.getTelemetry(),
      apiClient.listTools(),
      apiClient.listWorkflows(),
    ]);
    setTelemetry(telRes);
    setTools(toolRes.tools);
    setWorkflows(wfRes.workflows);
  }, []);

  useEffect(() => {
    void loadAll();
    trackEvent('app.session.open', 'navigation');
  }, [loadAll]);

  // Global Cmd/Ctrl + K Command Palette hotkey
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  useEffect(() => {
    writeHashRoute(section, selectedTaskId);
  }, [section, selectedTaskId]);

  useEffect(() => {
    const handleHashChange = () => {
      const next = parseHashRoute();
      setSection(next.section);
      if (next.taskId) {
        setSelectedTaskId(next.taskId);
        setAutoOpenTaskDetail(true);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  useEffect(() => {
    if (!selectedTaskId) {
      setTaskDetail(null);
      return;
    }
    void loadTaskDetail(selectedTaskId);
  }, [selectedTaskId, loadTaskDetail]);

  const pendingFlushRef = useRef<number | null>(null);
  const dirtySlicesRef = useRef({
    tasks: false,
    artifacts: false,
    observability: false,
    activeDetail: false,
  });

  useEffect(() => {
    const unsubscribe = apiClient.subscribeEvents((event) => {
      const dirty = dirtySlicesRef.current;
      dirty.tasks = true;
      if (selectedTaskId && event.taskId === selectedTaskId) {
        dirty.activeDetail = true;
      }
      if (event.eventType.startsWith('artifact.')) {
        dirty.artifacts = true;
        dirty.observability = true;
      }
      if (
        event.eventType.startsWith('agent.') ||
        event.eventType.startsWith('tool.') ||
        event.eventType.startsWith('skill.') ||
        event.eventType.startsWith('workflow.')
      ) {
        dirty.observability = true;
      }

      if (pendingFlushRef.current !== null) return;
      pendingFlushRef.current = window.setTimeout(() => {
        pendingFlushRef.current = null;
        const snapshot = { ...dirtySlicesRef.current };
        dirtySlicesRef.current = {
          tasks: false,
          artifacts: false,
          observability: false,
          activeDetail: false,
        };

        if (snapshot.tasks) {
          void apiClient.listTasks().then(({ tasks: nextTasks }) => setTasks(nextTasks));
        }
        if (snapshot.activeDetail && selectedTaskId) {
          void loadTaskDetail(selectedTaskId);
        }
        if (snapshot.artifacts) {
          void Promise.all([
            apiClient.listArtifacts(),
            apiClient.listDomains(),
            apiClient.listSubjects(),
          ]).then(([artRes, domRes, subjRes]) => {
            setArtifacts(artRes.artifacts);
            setDomains(domRes.domains);
            setSubjects(subjRes.subjects);
          });
        }
        if (snapshot.observability) {
          void refreshTelemetry();
        }
      }, 220);
    });

    return () => {
      if (pendingFlushRef.current !== null) {
        window.clearTimeout(pendingFlushRef.current);
        pendingFlushRef.current = null;
      }
      unsubscribe();
    };
  }, [loadTaskDetail, refreshTelemetry, selectedTaskId]);

  const handleNavigate = (next: NavSection) => {
    setSection(next);
    if (next === 'tasks') {
      setAutoOpenTaskDetail(false);
    }
    trackEvent(`nav.section.${next}`, 'navigation', { section: next });
    if (next === 'telemetry' || next === 'workflows' || next === 'tools') {
      void refreshTelemetry();
    } else if (next === 'skills') {
      void refreshSkills();
    }
  };

  const handleTaskCreated = (taskId: string) => {
    setPreferredTaskView('stages');
    setSelectedTaskId(taskId);
    setAutoOpenTaskDetail(true);
    setSection('tasks');
    void loadAll();
    void loadTaskDetail(taskId);
  };

  const handleOpenTaskTrace = (taskId: string) => {
    setPreferredTaskView('trace');
    setSelectedTaskId(taskId);
    setAutoOpenTaskDetail(true);
    setSection('tasks');
    trackEvent('crossnav.open_task_trace', 'navigation', { taskId });
  };

  const handleOpenSkill = (skillId: string) => {
    setInspectSkillId(skillId);
    setSection('skills');
    void refreshSkills();
    trackEvent('crossnav.open_skill', 'navigation', { skillId });
  };

  const handleLaunchWorkflow = (workflowId: string) => {
    if (workflowId === 'skill.create.from_artifacts') {
      setSection('create');
      return;
    }
    const intentMap: Record<string, LaunchIntent> = {
      'skill.research.full': 'research',
      'skill.structure.only': 'structure',
      'skill.evaluate.package': 'validate',
    };
    setLauncherIntent(intentMap[workflowId] ?? 'research');
    setNewTaskOpen(true);
  };

  const handlePublishArtifact = async (artifactId: string) => {
    const { artifact } = await apiClient.updateArtifactStatus(artifactId, 'PUBLISHED');
    trackEvent('artifact.published', 'artifact', { artifactId });
    setInspectedArtifact(artifact);
    await loadAll();
  };

  const handleEvaluateArtifact = async (artifact: ArtifactDTO) => {
    const { task } = await apiClient.createTask({
      title: `Validate: ${artifact.name}`,
      workflowId: 'skill.evaluate.package',
      subjectIds: artifact.subjectId ? [artifact.subjectId] : [],
      inputArtifactIds: [artifact.id],
      input: {
        artifactId: artifact.id,
        subjectId: artifact.subjectId,
      },
    });
    trackEvent('artifact.validate.launched', 'artifact', { artifactId: artifact.id });
    setInspectedArtifact(null);
    handleTaskCreated(task.id);
  };

  const pendingReviewCount = tasks.filter(
    (t) => t.status === 'WAITING_APPROVAL' || t.status === 'WAITING_INPUT',
  ).length;

  return (
    <AppSidebarLayout
      section={section}
      onNavigate={handleNavigate}
      onOpenNewTask={() => {
        setLauncherIntent('research');
        setNewTaskOpen(true);
      }}
      onOpenPalette={() => setPaletteOpen(true)}
      domainCount={domains.length}
      pendingReviewCount={pendingReviewCount}
      subjectCount={subjects.length}
      artifactCount={artifacts.length}
      workflowCount={workflows.length}
      capabilityCount={capabilities.length}
      skillCount={skills.length}
      toolCount={tools.length}
    >
      {section === 'domains' && (
        <DomainsPage
          domains={domains}
          subjects={subjects}
          artifacts={artifacts}
          initialDomainId={focusedDomainId}
          onClearInitialDomain={() => setFocusedDomainId(null)}
          onDomainsChanged={loadAll}
          onOpenSubject={(subjectId) => {
            setFocusedSubjectId(subjectId);
            setSection('subjects');
            trackEvent('domain.open_subject', 'navigation', { subjectId });
          }}
          onInspectArtifact={(art) => {
            setInspectedArtifact(art);
            trackEvent('artifact.inspected', 'artifact', {
              artifactId: art.id,
              type: art.type,
            });
          }}
          onCreateSkillForDomain={(domainId) => {
            setPreselectedDomainId(domainId);
            setPreselectedArtifactId(null);
            setSection('create');
            trackEvent('domain.create_skill', 'navigation', { domainId });
          }}
          onTaskCreated={handleTaskCreated}
        />
      )}

      {section === 'subjects' && (
        <SubjectsPage
          domains={domains}
          subjects={subjects}
          artifacts={artifacts}
          capabilities={capabilities}
          initialSubjectId={focusedSubjectId}
          onClearInitialSubject={() => setFocusedSubjectId(null)}
          onSubjectImported={loadAll}
          onTaskCreated={handleTaskCreated}
          onInspectArtifact={(art) => {
            setInspectedArtifact(art);
            trackEvent('artifact.inspected', 'artifact', {
              artifactId: art.id,
              type: art.type,
            });
          }}
        />
      )}

      {section === 'archive' && (
        <ArtifactsPage
          artifacts={artifacts}
          schemas={schemas}
          onOpenArtifact={(art) => {
            setInspectedArtifact(art);
            trackEvent('artifact.inspected', 'artifact', {
              artifactId: art.id,
              type: art.type,
            });
          }}
        />
      )}

      {section === 'create' && (
        <CreateSkillPage
          domains={domains}
          artifacts={artifacts}
          preselectedDomainId={preselectedDomainId}
          preselectedArtifactId={preselectedArtifactId}
          onTaskCreated={handleTaskCreated}
          onSkillRegistered={refreshSkills}
        />
      )}

      {section === 'tasks' && (
        <TasksPage
          tasks={tasks}
          selectedTaskId={selectedTaskId}
          taskDetail={taskDetail}
          loadingDetail={loadingDetail}
          preferredViewMode={preferredTaskView}
          initialShowDetail={autoOpenTaskDetail}
          onSelectTask={(id) => {
            setSelectedTaskId(id);
            trackEvent('tasks.select', 'workflow', { taskId: id });
          }}
          onRefresh={async () => {
            await loadAll();
            if (selectedTaskId) {
              await loadTaskDetail(selectedTaskId);
            }
          }}
          onInspectArtifact={(art) => {
            setInspectedArtifact(art);
            trackEvent('artifact.inspected', 'artifact', {
              artifactId: art.id,
              type: art.type,
            });
          }}
          onOpenSkill={handleOpenSkill}
          onOpenNewTask={() => {
            setLauncherIntent('research');
            setNewTaskOpen(true);
          }}
        />
      )}

      {section === 'workflows' && (
        <WorkflowsPage
          workflows={workflows.filter((wf) => wf.workflowId !== 'skill.compare.multi')}
          onLaunchWorkflow={handleLaunchWorkflow}
        />
      )}

      {section === 'capabilities' && <CapabilitiesPage capabilities={capabilities} />}

      {section === 'skills' && (
        <SkillsPage
          skills={skills}
          initialInspectSkillId={inspectSkillId}
          onClearInitialInspectSkill={() => setInspectSkillId(null)}
          onRefreshSkills={refreshSkills}
        />
      )}

      {section === 'tools' && <ToolsPage tools={tools} />}

      {section === 'telemetry' && (
        <TelemetryPage
          snapshot={telemetry}
          onRefresh={refreshTelemetry}
          onOpenTask={handleOpenTaskTrace}
          onOpenSkill={handleOpenSkill}
        />
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        domains={domains}
        subjects={subjects}
        artifacts={artifacts}
        onNavigate={handleNavigate}
        onOpenDomain={(domainId) => {
          setFocusedDomainId(domainId);
          setSection('domains');
        }}
        onOpenSubject={(subjectId) => {
          setFocusedSubjectId(subjectId);
          setSection('subjects');
        }}
        onOpenArtifact={(art) => setInspectedArtifact(art)}
        onOpenNewTask={() => {
          setLauncherIntent('research');
          setNewTaskOpen(true);
        }}
      />

      <NewTaskModal
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        subjects={subjects}
        capabilities={capabilities}
        initialIntent={launcherIntent}
        onTaskCreated={handleTaskCreated}
        onOpenCreateSkill={() => {
          setSection('create');
        }}
      />

      <ArtifactMonographDrawer
        artifact={inspectedArtifact}
        schemas={schemas}
        onClose={() => setInspectedArtifact(null)}
        onPublish={handlePublishArtifact}
        onCreateFromArtifact={(art) => {
          setPreselectedArtifactId(art.id);
          setSection('create');
          trackEvent('artifact.reuse.synthesis', 'artifact', { artifactId: art.id });
        }}
        onEvaluateArtifact={handleEvaluateArtifact}
      />
    </AppSidebarLayout>
  );
}
