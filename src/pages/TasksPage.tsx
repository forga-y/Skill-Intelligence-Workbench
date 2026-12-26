import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  PauseCircle,
  RotateCcw,
  Search,
  SkipForward,
  X,
} from 'lucide-react';
import { AgentExecutionDrawer } from '../components/AgentExecutionDrawer';
import { PaginationBar } from '../components/PaginationBar';
import { StatusLabel } from '../components/StatusLabel';
import { useI18n } from '../i18n/LanguageContext';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../lib/telemetry';
import type {
  AgentExecutionDTO,
  ArtifactDTO,
  StepRunDTO,
  TaskDTO,
  TaskDetailDTO,
} from '../types/contracts';
import { formatDurationMs, formatShortTime } from '../utils/formatters';

interface TasksPageProps {
  tasks: TaskDTO[];
  selectedTaskId: string | null;
  taskDetail: TaskDetailDTO | null;
  loadingDetail: boolean;
  preferredViewMode?: 'stages' | 'trace';
  initialShowDetail?: boolean;
  onSelectTask: (taskId: string) => void;
  onRefresh: () => Promise<void>;
  onInspectArtifact: (artifact: ArtifactDTO) => void;
  onOpenSkill?: (skillId: string) => void;
  onOpenNewTask: () => void;
}

export function TasksPage({
  tasks,
  selectedTaskId,
  taskDetail,
  loadingDetail,
  preferredViewMode,
  initialShowDetail = false,
  onSelectTask,
  onRefresh,
  onInspectArtifact,
  onOpenSkill,
  onOpenNewTask,
}: TasksPageProps) {
  const { locale, t } = useI18n();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedId, setCopiedId] = useState(false);
  const [showDetail, setShowDetail] = useState<boolean>(initialShowDetail);
  const [viewMode, setViewMode] = useState<'stages' | 'trace'>(preferredViewMode ?? 'stages');
  const [decisionNote, setDecisionNote] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [inspectedExecution, setInspectedExecution] = useState<AgentExecutionDTO | null>(
    null,
  );
  const [page, setPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    if (preferredViewMode) {
      setViewMode(preferredViewMode);
    }
  }, [preferredViewMode]);

  useEffect(() => {
    if (initialShowDetail && selectedTaskId) {
      setShowDetail(true);
    }
  }, [initialShowDetail, selectedTaskId]);

  const q = searchQuery.trim().toLowerCase();
  const filteredTasks = tasks.filter((item) => {
    const matchStatus = statusFilter === 'ALL' ? true : item.status === statusFilter;
    const matchQuery =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      item.workflowId.toLowerCase().includes(q);
    return matchStatus && matchQuery;
  });

  const statusCounts = new Map<string, number>();
  for (const item of tasks) {
    statusCounts.set(item.status, (statusCounts.get(item.status) ?? 0) + 1);
  }

  const pendingTasks = tasks.filter(
    (item) => item.status === 'WAITING_APPROVAL' || item.status === 'WAITING_INPUT',
  );

  useEffect(() => {
    setPage(1);
  }, [statusFilter, searchQuery]);

  const handleCopyTaskId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredTasks.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTasks = filteredTasks.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const activeRun = taskDetail?.activeRun ?? null;
  const waitingStep = activeRun?.steps.find(
    (s) => s.status === 'WAITING_APPROVAL' || s.status === 'WAITING_INPUT',
  );

  const handleOpenTask = (taskId: string, nextView: 'stages' | 'trace' = 'stages') => {
    onSelectTask(taskId);
    setViewMode(nextView);
    setShowDetail(true);
  };

  const handleDecision = async (
    taskId: string,
    nodeId: string,
    decision: 'APPROVE' | 'REJECT',
  ) => {
    setBusyAction(`${nodeId}:${decision}`);
    setActionError(null);
    try {
      await apiClient.submitDecision(
        taskId,
        nodeId,
        decision,
        decisionNote.trim() || undefined,
      );
      trackEvent(`workflow.decision.${decision.toLowerCase()}`, 'workflow', {
        taskId,
        nodeId,
      });
      setDecisionNote('');
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Decision submission failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRetryStep = async (taskId: string, stepId: string) => {
    setBusyAction(`retry:${stepId}`);
    setActionError(null);
    try {
      await apiClient.retryStep(taskId, stepId);
      trackEvent('workflow.step.retry', 'workflow', { taskId, stepId });
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Retry failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSkipStep = async (taskId: string, stepId: string) => {
    setBusyAction(`skip:${stepId}`);
    setActionError(null);
    try {
      await apiClient.skipStep(taskId, stepId);
      trackEvent('workflow.step.skip', 'workflow', { taskId, stepId });
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Skip failed');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelTask = async (taskId: string) => {
    setBusyAction('cancel');
    setActionError(null);
    try {
      await apiClient.cancelTask(taskId);
      trackEvent('workflow.task.cancel', 'workflow', { taskId });
      await onRefresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Cancellation failed');
    } finally {
      setBusyAction(null);
    }
  };

  const filterButtons: Array<{ key: string; label: string }> = [
    { key: 'ALL', label: t.tasks.filterAll },
    { key: 'WAITING_APPROVAL', label: t.tasks.filterReview },
    { key: 'RUNNING', label: t.tasks.filterRunning },
    { key: 'COMPLETED', label: t.tasks.filterCompleted },
    { key: 'FAILED', label: t.tasks.filterFailed },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-7">
        {/* FULL-WIDTH TASK EXECUTION & TRACE VIEW */}
        {showDetail ? (
          <div className="space-y-7 animate-enter min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-900/[0.08]">
              <button
                type="button"
                onClick={() => setShowDetail(false)}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-950 transition-fast whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.ui.backToTasks}</span>
              </button>

              <div className="flex items-center gap-2.5">
                {taskDetail &&
                  (taskDetail.task.status === 'RUNNING' ||
                    taskDetail.task.status === 'WAITING_APPROVAL' ||
                    taskDetail.task.status === 'QUEUED') && (
                    <button
                      type="button"
                      disabled={busyAction === 'cancel'}
                      onClick={() => handleCancelTask(taskDetail.task.id)}
                      className="px-3 py-1.5 text-xs font-medium text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-fast whitespace-nowrap disabled:opacity-50"
                    >
                      {t.actions.cancelTask}
                    </button>
                  )}
              </div>
            </div>

            {loadingDetail && !taskDetail ? (
              <div className="space-y-4 py-8">
                <div className="h-8 w-1/2 bg-slate-200/70 rounded animate-pulse" />
                <div className="h-4 w-2/3 bg-slate-200/60 rounded animate-pulse" />
                <div className="h-48 w-full bg-slate-200/50 rounded-xl animate-pulse" />
              </div>
            ) : !taskDetail ? (
              <div className="py-16 text-center text-sm text-slate-500">
                {t.tasks.selectPrompt}
              </div>
            ) : (
              <>
                <header className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-slate-950">
                      {taskDetail.task.title}
                    </h1>
                    <StatusLabel status={taskDetail.task.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500">
                    <span>
                      {taskDetail.task.workflowId}@{taskDetail.task.workflowVersion}
                    </span>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyTaskId(taskDetail.task.id)}
                      className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-fast"
                      title={locale === 'zh' ? '复制任务 ID' : 'Copy task ID'}
                    >
                      <span>{taskDetail.task.id}</span>
                      {copiedId ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3 opacity-60" />
                      )}
                    </button>
                    <span aria-hidden="true">·</span>
                    <span>{formatShortTime(taskDetail.task.updatedAt)}</span>
                  </div>
                </header>

                {actionError && (
                  <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                    {actionError}
                  </div>
                )}

                {taskDetail.task.errorSummary && (
                  <div className="px-4 py-3 bg-red-50/80 border border-red-200 rounded-xl text-xs text-red-800">
                    {taskDetail.task.errorSummary}
                  </div>
                )}

                {/* Horizontal Stage Progress Stepper */}
                {activeRun && activeRun.steps.length > 0 && (
                  <div className="surface-card rounded-xl p-5 overflow-x-auto">
                    <div className="flex items-start gap-2 min-w-max">
                      {activeRun.steps.map((step, idx) => {
                        const isDone =
                          step.status === 'COMPLETED' || step.status === 'SKIPPED';
                        const isFailed = step.status === 'FAILED';
                        const isWait =
                          step.status === 'WAITING_APPROVAL' ||
                          step.status === 'WAITING_INPUT';
                        const isRunning = step.status === 'RUNNING';
                        return (
                          <div key={step.stepRunId} className="flex items-center gap-2">
                            <div className="flex items-center gap-2.5 pr-2">
                              <span
                                className={`w-6 h-6 rounded-full text-[11px] font-mono tabular-nums flex items-center justify-center shrink-0 font-semibold ${
                                  isDone
                                    ? 'bg-emerald-600 text-white'
                                    : isFailed
                                      ? 'bg-red-600 text-white'
                                      : isWait
                                        ? 'bg-amber-500 text-white'
                                        : isRunning
                                          ? 'bg-[#2563EB] text-white'
                                          : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <div>
                                <div className="text-xs font-medium text-slate-900 whitespace-nowrap">
                                  {step.stageTitle}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-slate-400">
                                  {formatDurationMs(step.durationMs)}
                                </div>
                              </div>
                            </div>
                            {idx < activeRun.steps.length - 1 && (
                              <div
                                className={`w-8 h-[2px] rounded-full shrink-0 ${
                                  isDone ? 'bg-emerald-500/70' : 'bg-slate-200'
                                }`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {waitingStep && (
                  <div className="rounded-xl p-5 bg-amber-50/90 border border-amber-200 space-y-3.5">
                    <div>
                      <p className="text-sm font-semibold text-amber-950">
                        {t.tasks.humanDecisionTitle}: {waitingStep.stageTitle}
                      </p>
                      <p className="text-xs text-amber-900/80 mt-0.5">
                        {t.tasks.humanDecisionDesc}
                      </p>
                    </div>

                    {taskDetail.artifacts.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-medium text-amber-900">
                          {t.tasks.upstreamArtifacts}:
                        </span>
                        {taskDetail.artifacts.map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => onInspectArtifact(art)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-amber-300 text-slate-900 rounded-md hover:border-[#2563EB] transition-fast"
                          >
                            <span>{art.type}</span>
                            <ArrowUpRight className="w-3 h-3 text-slate-500" />
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <input
                        type="text"
                        value={decisionNote}
                        onChange={(e) => setDecisionNote(e.target.value)}
                        placeholder={t.tasks.reviewNotePlaceholder}
                        className="flex-1 px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg text-slate-900 focus:outline-none focus:border-[#2563EB]"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            handleDecision(
                              taskDetail.task.id,
                              waitingStep.nodeId,
                              'APPROVE',
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-fast whitespace-nowrap disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{t.actions.approveAndContinue}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            handleDecision(
                              taskDetail.task.id,
                              waitingStep.nodeId,
                              'REJECT',
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-fast whitespace-nowrap disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{t.actions.reject}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Underline View Tabs */}
                <nav className="flex items-center gap-6 border-b border-slate-900/[0.08]">
                  <button
                    type="button"
                    onClick={() => setViewMode('stages')}
                    className={`pb-3 text-sm font-medium border-b-2 -mb-px transition-fast whitespace-nowrap ${
                      viewMode === 'stages'
                        ? 'border-[#2563EB] text-slate-950'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {t.tasks.viewStages}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setViewMode('trace');
                      trackEvent('tasks.trace.view', 'workflow', {
                        taskId: taskDetail.task.id,
                      });
                    }}
                    className={`pb-3 text-sm font-medium border-b-2 -mb-px transition-fast whitespace-nowrap ${
                      viewMode === 'trace'
                        ? 'border-[#2563EB] text-slate-950'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {t.tasks.viewTrace}
                  </button>
                </nav>

                {viewMode === 'stages' && activeRun && (
                  <div className="space-y-8 animate-enter">
                    <div className="surface-card rounded-xl overflow-hidden divide-y divide-slate-900/[0.07]">
                      {activeRun.steps.map((step, index) => {
                        const producedArtifact = taskDetail.artifacts.find(
                          (a) => a.id === step.outputArtifactId,
                        );
                        return (
                          <StageRow
                            key={step.stepRunId}
                            index={index + 1}
                            step={step}
                            artifact={producedArtifact ?? null}
                            busy={busyAction !== null}
                            onRetry={() =>
                              handleRetryStep(taskDetail.task.id, step.stepRunId)
                            }
                            onSkip={() =>
                              handleSkipStep(taskDetail.task.id, step.stepRunId)
                            }
                            onInspectArtifact={onInspectArtifact}
                          />
                        );
                      })}
                    </div>

                    {taskDetail.artifacts.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {t.tasks.outputsTitle}{' '}
                          <span className="font-mono tabular-nums font-normal text-slate-400 ml-1">
                            {taskDetail.artifacts.length}
                          </span>
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                          {taskDetail.artifacts.map((art) => (
                            <button
                              key={art.id}
                              type="button"
                              onClick={() => onInspectArtifact(art)}
                              className="text-left surface-card-interactive rounded-xl p-4 flex items-start justify-between gap-3 min-w-0"
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  {art.name}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 mt-1">
                                  {art.type} · v{art.version}
                                </div>
                              </div>
                              <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                )}

                {viewMode === 'trace' && (
                  <div className="space-y-8 animate-enter">
                    {activeRun && (
                      <section className="space-y-3">
                        <h3 className="text-sm font-semibold text-slate-900">
                          {t.tasks.traceWaterfallTitle}
                        </h3>
                        <div className="surface-card rounded-xl overflow-hidden divide-y divide-slate-900/[0.07]">
                          {activeRun.steps.map((s, idx) => {
                            const stepSkills = (taskDetail.skillInvocations ?? []).filter(
                              (sk) => sk.stepRunId === s.stepRunId,
                            );
                            const stepTools = (taskDetail.toolCalls ?? []).filter(
                              (tc) => tc.stepRunId === s.stepRunId,
                            );
                            const stepAgent = (taskDetail.agentExecutions ?? []).find(
                              (ae) =>
                                ae.stepRunId === s.stepRunId ||
                                (s.agentExecutionId &&
                                  ae.executionId === s.agentExecutionId),
                            );
                            const totalRunMs = Math.max(
                              activeRun.steps.reduce(
                                (sum, item) => sum + (item.durationMs ?? 0),
                                0,
                              ),
                              1,
                            );
                            const barWidthPct = s.durationMs
                              ? Math.max(4, Math.round((s.durationMs / totalRunMs) * 100))
                              : 0;

                            return (
                              <div key={s.stepRunId} className="p-5 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                                    <span className="text-xs font-mono tabular-nums text-slate-400">
                                      {String(idx + 1).padStart(2, '0')}
                                    </span>
                                    <span className="text-sm font-semibold text-slate-900">
                                      {s.stageTitle}
                                    </span>
                                    <span className="text-[11px] font-mono text-slate-500">
                                      {s.nodeType} · {s.executorId ?? s.capabilityId ?? 'human-gate'}
                                    </span>
                                    <StatusLabel status={s.status} />
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <div className="hidden sm:block w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${
                                          s.status === 'FAILED'
                                            ? 'bg-red-500'
                                            : 'bg-[#2563EB]'
                                        }`}
                                        style={{ width: `${barWidthPct}%` }}
                                      />
                                    </div>
                                    <span className="text-xs font-mono tabular-nums text-slate-600 w-16 text-right">
                                      {formatDurationMs(s.durationMs)}
                                    </span>
                                  </div>
                                </div>

                                {(stepSkills.length > 0 ||
                                  stepTools.length > 0 ||
                                  stepAgent) && (
                                  <div className="pl-6 space-y-1.5 border-t border-slate-900/[0.05] pt-2.5">
                                    {stepSkills.map((sk) => (
                                      <div
                                        key={sk.invocationId}
                                        className="flex flex-wrap items-center justify-between gap-2 text-xs py-1"
                                      >
                                        <div className="flex flex-wrap items-center gap-2 font-mono min-w-0">
                                          <span className="text-slate-400">
                                            {t.tasks.spanSkillLoaded}:
                                          </span>
                                          {onOpenSkill ? (
                                            <button
                                              type="button"
                                              onClick={() => onOpenSkill(sk.skillId)}
                                              className="text-[#2563EB] hover:underline font-medium"
                                            >
                                              {sk.skillId}
                                            </button>
                                          ) : (
                                            <span className="text-slate-900 font-medium">
                                              {sk.skillId}
                                            </span>
                                          )}
                                          <span className="text-slate-500">
                                            v{sk.version} · {sk.checksum}
                                          </span>
                                        </div>
                                        <span className="font-mono tabular-nums text-[11px] text-slate-400">
                                          {formatShortTime(sk.invokedAt)}
                                        </span>
                                      </div>
                                    ))}

                                    {stepTools.map((tc) => (
                                      <div
                                        key={tc.callId}
                                        className="flex flex-wrap items-center justify-between gap-2 text-xs py-1"
                                      >
                                        <div className="flex flex-wrap items-center gap-2 font-mono min-w-0">
                                          <span className="text-slate-400">
                                            {t.tasks.spanToolCall}:
                                          </span>
                                          <span className="text-slate-900 font-medium">
                                            {tc.toolId}
                                          </span>
                                          <span className="text-[#2563EB] text-[11px]">
                                            {tc.permissionScope}
                                          </span>
                                          <span className="text-slate-500 truncate max-w-md">
                                            — {tc.outputSummary}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-2.5 shrink-0">
                                          <StatusLabel status={tc.status} />
                                          <span className="font-mono tabular-nums text-[11px] text-slate-500">
                                            {formatDurationMs(tc.durationMs)}
                                          </span>
                                        </div>
                                      </div>
                                    ))}

                                    {stepAgent && (
                                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs py-1">
                                        <div className="flex flex-wrap items-center gap-2 font-mono min-w-0">
                                          <span className="text-slate-400">
                                            {t.tasks.spanAgentExec}:
                                          </span>
                                          <span className="text-slate-900 font-medium">
                                            {stepAgent.providerId}:{stepAgent.model}
                                          </span>
                                          <span className="text-slate-500">
                                            ({stepAgent.executionId})
                                          </span>
                                          <StatusLabel status={stepAgent.status} />
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => {
                                            setInspectedExecution(stepAgent);
                                            trackEvent(
                                              'tasks.agent_trace.inspect',
                                              'workflow',
                                              { executionId: stepAgent.executionId },
                                            );
                                          }}
                                          className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap"
                                        >
                                          <span>{t.tasks.inspectTrace}</span>
                                          <ArrowUpRight className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    <section className="space-y-3">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {t.tasks.traceEventsTitle}
                      </h3>
                      {taskDetail.events.length === 0 ? (
                        <p className="text-xs text-slate-500">{t.tasks.noEvents}</p>
                      ) : (
                        <div className="surface-card rounded-xl overflow-hidden divide-y divide-slate-900/[0.06]">
                          {taskDetail.events.map((evt) => (
                            <div
                              key={evt.eventId}
                              className="px-5 py-3 text-xs flex items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <span className="font-mono font-medium text-slate-900">
                                  {evt.eventType}
                                </span>
                                <p className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                                  {JSON.stringify(evt.payload)}
                                </p>
                              </div>
                              <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                                {formatShortTime(evt.occurredAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          /* FULL-WIDTH RUN TIMELINE & APPROVAL QUEUE */
          <div className="space-y-7 animate-enter">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="space-y-2">
                <div className="text-xs font-mono tabular-nums text-slate-500">
                  {tasks.length} {locale === 'zh' ? '条运行记录' : 'total runs'}
                </div>
                <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
                  {t.tasks.queueTitle}
                </h1>
              </div>

              <div className="relative w-full md:w-64 shrink-0">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={locale === 'zh' ? '搜索任务标题、流程或 ID…' : 'Search title, workflow, or ID…'}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
                />
              </div>
            </header>

            <nav
              aria-label={t.tasks.queueTitle}
              className="flex items-center gap-6 border-b border-slate-900/[0.08] overflow-x-auto no-scrollbar"
            >
              {filterButtons.map((btn) => {
                const active = statusFilter === btn.key;
                const count =
                  btn.key === 'ALL' ? tasks.length : statusCounts.get(btn.key) ?? 0;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setStatusFilter(btn.key)}
                    className={`relative pb-3 text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition-fast ${
                      active ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <span>{btn.label}</span>
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        btn.key === 'WAITING_APPROVAL' && count > 0
                          ? 'text-amber-600 font-semibold'
                          : active
                            ? 'text-[#2563EB]'
                            : 'text-slate-400'
                      }`}
                    >
                      {count}
                    </span>
                    {active && (
                      <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#2563EB] rounded-full" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Elevated Human Review Attention Strip */}
            {pendingTasks.length > 0 && statusFilter === 'ALL' && (
              <div className="rounded-2xl p-5 bg-amber-50/90 border border-amber-200 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <PauseCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-amber-950 tabular-nums">
                      {pendingTasks.length} {t.ui.pendingApprovalBanner}
                    </div>
                    <div className="text-xs text-amber-900/75 truncate">
                      {pendingTasks[0].title}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenTask(pendingTasks[0].id, 'stages')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-amber-950 text-white rounded-lg hover:bg-amber-900 transition-fast whitespace-nowrap shrink-0"
                >
                  <span>{t.ui.openReview}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Full-Width Hairline Timeline Feed */}
            <div className="surface-card rounded-2xl overflow-hidden">
              {filteredTasks.length === 0 ? (
                <div className="p-14 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {t.tasks.emptyTitle}
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                    {t.tasks.emptyBody}
                  </p>
                  <button
                    type="button"
                    onClick={onOpenNewTask}
                    className="mt-2 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-fast"
                  >
                    {t.actions.newTask}
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-900/[0.06]">
                  {paginatedTasks.map((task) => {
                    const isSelected = task.id === selectedTaskId;
                    return (
                      <div
                        key={task.id}
                        onClick={() => handleOpenTask(task.id, 'stages')}
                        className={`group px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/75 transition-fast ${
                          isSelected ? 'bg-[#2563EB]/[0.025]' : ''
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="text-sm font-semibold text-slate-950 truncate">
                              {task.title}
                            </span>
                            <StatusLabel status={task.status} />
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500">
                            <span>{task.workflowId}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatShortTime(task.updatedAt)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-400">{task.id}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenTask(task.id, 'trace');
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-[#2563EB] hover:bg-slate-900/[0.04] rounded-md transition-fast whitespace-nowrap"
                          >
                            {t.tasks.viewTrace}
                          </button>
                          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-slate-900 transition-fast" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredTasks.length > pageSize && (
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={filteredTasks.length}
                  onPageChange={setPage}
                />
              )}
            </div>
          </div>
        )}
      </div>

      <AgentExecutionDrawer
        execution={inspectedExecution}
        linkedToolCalls={
          inspectedExecution
            ? (taskDetail?.toolCalls ?? []).filter(
                (tc) =>
                  tc.stepRunId === inspectedExecution.stepRunId ||
                  tc.agentExecutionId === inspectedExecution.executionId,
              )
            : []
        }
        onClose={() => setInspectedExecution(null)}
      />
    </div>
  );
}

function StageRow({
  index,
  step,
  artifact,
  busy,
  onRetry,
  onSkip,
  onInspectArtifact,
}: {
  index: number;
  step: StepRunDTO;
  artifact: ArtifactDTO | null;
  busy: boolean;
  onRetry: () => void;
  onSkip: () => void;
  onInspectArtifact: (a: ArtifactDTO) => void;
}) {
  const { t } = useI18n();

  return (
    <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-fast">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-mono tabular-nums text-slate-400 w-5">
            {String(index).padStart(2, '0')}
          </span>
          <h3 className="text-sm font-medium text-slate-900">{step.stageTitle}</h3>
          <StatusLabel status={step.status} />
        </div>

        <div className="mt-1 pl-7 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-mono text-[11px]">{step.nodeType}</span>
          {step.durationMs !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {formatDurationMs(step.durationMs)}
              </span>
            </>
          )}
          {artifact && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-700 truncate">{artifact.type}</span>
            </>
          )}
        </div>

        {step.errorMessage && (
          <p className="mt-2 ml-7 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {step.errorMessage}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
        {artifact && (
          <button
            type="button"
            onClick={() => onInspectArtifact(artifact)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap shrink-0"
          >
            <span>{t.actions.inspect}</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
          </button>
        )}

        {step.status === 'FAILED' && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-fast whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.actions.retry}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onSkip}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>{t.actions.skip}</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
