import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, RefreshCw, Search } from 'lucide-react';
import { AgentExecutionDrawer } from '../components/AgentExecutionDrawer';
import { PaginationBar } from '../components/PaginationBar';
import { StatusLabel } from '../components/StatusLabel';
import { useI18n } from '../i18n/LanguageContext';
import { trackEvent } from '../lib/telemetry';
import type {
  AgentExecutionDTO,
  ObservabilitySnapshotDTO,
} from '../types/contracts';
import { formatDurationMs, formatShortTime } from '../utils/formatters';

interface TelemetryPageProps {
  snapshot: ObservabilitySnapshotDTO | null;
  onRefresh: () => Promise<void>;
  onOpenTask?: (taskId: string) => void;
  onOpenSkill?: (skillId: string) => void;
}

type ObsTab = 'agents' | 'tools' | 'skills' | 'telemetry';

export function TelemetryPage({
  snapshot,
  onRefresh,
  onOpenTask,
  onOpenSkill,
}: TelemetryPageProps) {
  const { locale, t } = useI18n();
  const [tab, setTab] = useState<ObsTab>('agents');
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [scopeFilter, setScopeFilter] = useState('ALL');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [inspectedExecution, setInspectedExecution] = useState<AgentExecutionDTO | null>(
    null,
  );

  useEffect(() => {
    setPage(1);
    setSearchQuery('');
    setStatusFilter('ALL');
    setScopeFilter('ALL');
  }, [tab]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, scopeFilter, pageSize]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const metrics = snapshot?.metrics;
  const agentExecutions = snapshot?.agentExecutions ?? [];
  const toolCalls = snapshot?.toolCalls ?? [];
  const skillUsage = snapshot?.skillUsage ?? [];
  const skillInvocations = snapshot?.skillInvocations ?? [];
  const recentTelemetry = snapshot?.recentTelemetry ?? [];

  const q = searchQuery.trim().toLowerCase();

  const filteredAgents = useMemo(() => {
    return agentExecutions.filter((ae) => {
      const matchStatus = statusFilter === 'ALL' ? true : ae.status === statusFilter;
      const matchQ =
        !q ||
        ae.executionId.toLowerCase().includes(q) ||
        ae.taskId.toLowerCase().includes(q) ||
        (ae.capabilityId ?? '').toLowerCase().includes(q) ||
        ae.model.toLowerCase().includes(q) ||
        ae.injectedSkills.some((s) => s.skillId.toLowerCase().includes(q));
      return matchStatus && matchQ;
    });
  }, [agentExecutions, statusFilter, q]);

  const uniqueScopes = useMemo(
    () => Array.from(new Set(toolCalls.map((tc) => tc.permissionScope))),
    [toolCalls],
  );

  const filteredTools = useMemo(() => {
    return toolCalls.filter((tc) => {
      const matchScope = scopeFilter === 'ALL' ? true : tc.permissionScope === scopeFilter;
      const matchQ =
        !q ||
        tc.toolId.toLowerCase().includes(q) ||
        tc.taskId.toLowerCase().includes(q) ||
        tc.inputSummary.toLowerCase().includes(q) ||
        tc.outputSummary.toLowerCase().includes(q);
      return matchScope && matchQ;
    });
  }, [toolCalls, scopeFilter, q]);

  const filteredSkillStats = useMemo(() => {
    if (!q) return skillUsage;
    return skillUsage.filter(
      (s) =>
        s.skillId.toLowerCase().includes(q) ||
        s.capabilities.some((c) => c.toLowerCase().includes(q)),
    );
  }, [skillUsage, q]);

  const filteredSkillInvocations = useMemo(() => {
    if (!q) return skillInvocations;
    return skillInvocations.filter(
      (s) =>
        s.skillId.toLowerCase().includes(q) ||
        s.taskId.toLowerCase().includes(q) ||
        (s.capabilityId ?? '').toLowerCase().includes(q),
    );
  }, [skillInvocations, q]);

  const sortedEventCounts = useMemo(() => {
    const list = [...(snapshot?.eventCountsByName ?? [])];
    list.sort((a, b) => b.count - a.count);
    return list;
  }, [snapshot?.eventCountsByName]);

  const maxEventCount = sortedEventCounts.length > 0 ? sortedEventCounts[0].count : 1;

  const activeListLength =
    tab === 'agents'
      ? filteredAgents.length
      : tab === 'tools'
        ? filteredTools.length
        : tab === 'skills'
          ? filteredSkillInvocations.length
          : recentTelemetry.length;

  const totalPages = Math.max(1, Math.ceil(activeListLength / pageSize));
  const safePage = Math.min(page, totalPages);

  const paginatedAgents = filteredAgents.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const paginatedTools = filteredTools.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const paginatedSkillInvocations = filteredSkillInvocations.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const paginatedTelemetry = recentTelemetry.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const statItems = [
    {
      label: t.governance.metricAgentRuns,
      value: metrics?.totalAgentExecutions ?? 0,
    },
    {
      label: t.governance.metricAvgAgentLatency,
      value: formatDurationMs(metrics?.avgAgentDurationMs ?? 0),
    },
    {
      label: t.governance.metricToolCalls,
      value: metrics?.totalToolInvocations ?? 0,
    },
    {
      label: t.governance.metricSkillInjections,
      value: metrics?.totalSkillInjections ?? 0,
    },
    {
      label: t.governance.metricTasks,
      value: `${metrics?.completedTasks ?? 0}/${metrics?.totalTasks ?? 0}`,
    },
    {
      label: t.governance.metricArtifacts,
      value: metrics?.totalArtifacts ?? 0,
    },
  ];

  const tabs: Array<{ id: ObsTab; label: string; count: number }> = [
    {
      id: 'agents',
      label: t.governance.tabAgentExecutions,
      count: agentExecutions.length,
    },
    { id: 'tools', label: t.governance.tabToolLedger, count: toolCalls.length },
    { id: 'skills', label: t.governance.tabSkillUsage, count: skillInvocations.length },
    {
      id: 'telemetry',
      label: t.governance.tabUiTelemetry,
      count: recentTelemetry.length,
    },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-7 animate-enter">
        {/* Editorial Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono tabular-nums text-slate-500">
              {agentExecutions.length}{' '}
              {locale === 'zh' ? '次执行' : 'runs'} · {toolCalls.length}{' '}
              {locale === 'zh' ? '次工具调用' : 'tool calls'} · {skillInvocations.length}{' '}
              {locale === 'zh' ? '次技能注入' : 'skill injections'}
            </div>
            <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
              {t.nav.telemetry}
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed">
              {locale === 'zh'
                ? '统一追踪智能体执行链路、工具权限调用、技能注入上下文与前端交互埋点。'
                : 'Inspect agent execution traces, governed tool invocations, injected skill contexts, and interface telemetry.'}
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white/85 border border-slate-900/[0.1] rounded-xl hover:bg-white transition-fast whitespace-nowrap disabled:opacity-50 shrink-0 self-start md:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{t.actions.refreshMetrics}</span>
          </button>
        </header>

        {/* 6-Column Metric Ledger */}
        <section className="surface-card rounded-2xl grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-slate-900/[0.06] overflow-hidden">
          {statItems.map((item) => (
            <div key={item.label} className="px-5 py-4">
              <p className="text-[11px] font-medium text-slate-500 truncate">{item.label}</p>
              <p className="font-display text-2xl font-bold tracking-tight text-slate-950 mt-1 tabular-nums">
                {item.value}
              </p>
            </div>
          ))}
        </section>

        {/* Underline Tab Strip */}
        <div className="border-b border-slate-900/[0.08] flex items-center gap-6 overflow-x-auto">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  trackEvent(`observability.tab.${item.id}`, 'navigation');
                }}
                className={`relative pb-3 text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-2 shrink-0 transition-fast ${
                  active ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-[#2563EB]' : 'text-slate-400'
                  }`}
                >
                  {item.count}
                </span>
                {active && (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#2563EB] rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Agent Executions Trace Ledger */}
        {tab === 'agents' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative w-72 max-w-full">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.governance.searchAgentRuns}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg text-slate-900 focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg text-slate-800 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="ALL">{t.archive.allStatuses}</option>
                  <option value="RUNNING">{t.status.RUNNING}</option>
                  <option value="COMPLETED">{t.status.COMPLETED}</option>
                  <option value="FAILED">{t.status.FAILED}</option>
                </select>
              </div>

              <span className="text-xs font-mono tabular-nums text-slate-500">
                {filteredAgents.length} / {agentExecutions.length}
              </span>
            </div>

            <div className="surface-card rounded-2xl overflow-hidden">
              {filteredAgents.length === 0 ? (
                <div className="py-16 px-6 text-center text-xs text-slate-500">
                  {t.governance.noAgentExecutions}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50/70 border-b border-slate-900/[0.07] text-slate-500 font-medium">
                      <tr>
                        <th className="py-3.5 px-6">Execution / Capability</th>
                        <th className="py-3.5 px-4">Provider · Model</th>
                        <th className="py-3.5 px-4">/skills Injected</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Latency</th>
                        <th className="py-3.5 px-4 text-right">Started</th>
                        <th className="py-3.5 px-6 text-right" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/[0.06]">
                      {paginatedAgents.map((ae) => (
                        <tr
                          key={ae.executionId}
                          onClick={() => {
                            setInspectedExecution(ae);
                            trackEvent('observability.agent.inspect', 'governance', {
                              executionId: ae.executionId,
                            });
                          }}
                          className="cursor-pointer hover:bg-slate-50/70 transition-fast"
                        >
                          <td className="py-3.5 px-6">
                            <div className="font-mono font-semibold text-slate-950">
                              {ae.executionId}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 mt-0.5 flex flex-wrap items-center gap-1">
                              <span>{ae.capabilityId ?? ae.executorId} ·</span>
                              {onOpenTask ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenTask(ae.taskId);
                                  }}
                                  className="text-[#2563EB] hover:underline"
                                >
                                  {ae.taskId}
                                </button>
                              ) : (
                                <span>{ae.taskId}</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                            {ae.providerId} · {ae.model}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600">
                            {ae.injectedSkills.length > 0
                              ? ae.injectedSkills
                                  .map((s) => `${s.skillId}@${s.version}`)
                                  .join(', ')
                              : '—'}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusLabel status={ae.status} />
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                            {formatDurationMs(ae.durationMs)}
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-500 whitespace-nowrap">
                            {formatShortTime(ae.startedAt)}
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB]">
                              <span>{t.actions.inspect}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <PaginationBar
                page={safePage}
                pageSize={pageSize}
                totalItems={filteredAgents.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          </div>
        )}

        {/* Tab 2: Tool Call Ledger */}
        {tab === 'tools' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative w-72 max-w-full">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.governance.searchToolCalls}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg text-slate-900 focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
                  />
                </div>

                <select
                  value={scopeFilter}
                  onChange={(e) => setScopeFilter(e.target.value)}
                  className="px-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg text-slate-800 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="ALL">{t.governance.allScopes}</option>
                  {uniqueScopes.map((sc) => (
                    <option key={sc} value={sc}>
                      {sc}
                    </option>
                  ))}
                </select>
              </div>

              <span className="text-xs font-mono tabular-nums text-slate-500">
                {filteredTools.length} / {toolCalls.length}
              </span>
            </div>

            <div className="surface-card rounded-2xl overflow-hidden">
              {filteredTools.length === 0 ? (
                <div className="py-16 px-6 text-center text-xs text-slate-500">
                  {t.governance.noToolCalls}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50/70 border-b border-slate-900/[0.07] text-slate-500 font-medium">
                      <tr>
                        <th className="py-3.5 px-6">Tool ID</th>
                        <th className="py-3.5 px-4">{t.governance.scopeLabel}</th>
                        <th className="py-3.5 px-4">Task · Step</th>
                        <th className="py-3.5 px-4">Input / Output Summary</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Duration</th>
                        <th className="py-3.5 px-6 text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/[0.06]">
                      {paginatedTools.map((tc) => (
                        <tr key={tc.callId} className="hover:bg-slate-50/70 transition-fast">
                          <td className="py-3.5 px-6 font-mono font-semibold text-slate-950 whitespace-nowrap">
                            {tc.toolId}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[#2563EB] whitespace-nowrap">
                            {tc.permissionScope}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                            {onOpenTask ? (
                              <button
                                type="button"
                                onClick={() => onOpenTask(tc.taskId)}
                                className="text-[#2563EB] hover:underline"
                              >
                                {tc.taskId}
                              </button>
                            ) : (
                              <div>{tc.taskId}</div>
                            )}
                            <div className="text-[11px] text-slate-400">{tc.stepRunId}</div>
                          </td>
                          <td className="py-3.5 px-4 max-w-md">
                            <div className="font-mono text-slate-700 truncate">
                              {tc.inputSummary}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                              → {tc.outputSummary}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <StatusLabel status={tc.status} />
                          </td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                            {formatDurationMs(tc.durationMs)}
                          </td>
                          <td className="py-3.5 px-6 font-mono tabular-nums text-right text-slate-500 whitespace-nowrap">
                            {formatShortTime(tc.invokedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <PaginationBar
                page={safePage}
                pageSize={pageSize}
                totalItems={filteredTools.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          </div>
        )}

        {/* Tab 3: Skill Runtime Usage — Summary Shelf + Full-Width Injection Ledger */}
        {tab === 'skills' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-72 max-w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.governance.searchSkillUsage}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg text-slate-900 focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
                />
              </div>

              <span className="text-xs font-mono tabular-nums text-slate-500">
                {filteredSkillStats.length} / {skillUsage.length} /skills
              </span>
            </div>

            {/* Skill Usage Gallery */}
            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-slate-500">
                {t.governance.tabSkillUsage}
              </h2>
              {filteredSkillStats.length === 0 ? (
                <div className="surface-card rounded-2xl px-6 py-10 text-center text-xs text-slate-500">
                  {t.governance.noSkillInvocations}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredSkillStats.map((sk) => (
                    <div
                      key={sk.skillId}
                      className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          {onOpenSkill ? (
                            <button
                              type="button"
                              onClick={() => onOpenSkill(sk.skillId)}
                              className="font-mono text-[13px] font-semibold text-[#2563EB] hover:underline text-left truncate"
                            >
                              {sk.skillId}
                            </button>
                          ) : (
                            <span className="font-mono text-[13px] font-semibold text-slate-950 truncate">
                              {sk.skillId}
                            </span>
                          )}
                          <span className="font-display text-xl font-bold text-slate-950 tabular-nums shrink-0 leading-none">
                            {sk.injectionCount}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 truncate">
                          v{sk.version} · {sk.checksum}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-900/[0.06] flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className="text-slate-500 truncate">
                          {sk.capabilities.length > 0
                            ? sk.capabilities.join(' · ')
                            : t.governance.injectionCountLabel}
                        </span>
                        <span className="text-slate-400 tabular-nums shrink-0">
                          {sk.lastInvokedAt ? formatShortTime(sk.lastInvokedAt) : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Recent Skill Injections Ledger */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-500">
                  {t.governance.recentSkillInjectionsLabel}
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {filteredSkillInvocations.length}
                </span>
              </div>
              <div className="surface-card rounded-2xl overflow-hidden">
                {paginatedSkillInvocations.length === 0 ? (
                  <p className="px-6 py-12 text-center text-xs text-slate-500">
                    {t.governance.noSkillInvocations}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-900/[0.06]">
                    {paginatedSkillInvocations.map((inv) => (
                      <div
                        key={inv.invocationId}
                        className="px-6 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/70 transition-fast"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 font-mono">
                            {onOpenSkill ? (
                              <button
                                type="button"
                                onClick={() => onOpenSkill(inv.skillId)}
                                className="font-semibold text-[#2563EB] hover:underline"
                              >
                                {inv.skillId}
                              </button>
                            ) : (
                              <span className="font-semibold text-slate-950">
                                {inv.skillId}
                              </span>
                            )}
                            <span className="text-slate-400">
                              v{inv.version} · {inv.checksum}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate flex flex-wrap items-center gap-1">
                            <span>{inv.capabilityId ?? 'agent-context'} ·</span>
                            {onOpenTask ? (
                              <button
                                type="button"
                                onClick={() => onOpenTask(inv.taskId)}
                                className="text-[#2563EB] hover:underline"
                              >
                                {inv.taskId}
                              </button>
                            ) : (
                              <span>{inv.taskId}</span>
                            )}
                            <span>· {inv.stepRunId}</span>
                          </div>
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                          {formatShortTime(inv.invokedAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={filteredSkillInvocations.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </div>
            </section>
          </div>
        )}

        {/* Tab 4: Client Interaction Telemetry — Distribution Bars + Event Stream */}
        {tab === 'telemetry' && (
          <div className="space-y-6">
            <section className="surface-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xs font-semibold text-slate-500">
                  {t.governance.eventBreakdownLabel}
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {sortedEventCounts.length}
                </span>
              </div>

              {sortedEventCounts.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">{t.tasks.noEvents}</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-3">
                  {sortedEventCounts.map((row) => {
                    const widthPct = Math.max(4, Math.round((row.count / maxEventCount) * 100));
                    return (
                      <div key={row.eventName} className="space-y-1.5 min-w-0">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-mono text-slate-800 truncate">
                            {row.eventName}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 shrink-0">
                            {row.count}
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-900/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#2563EB]/75 transition-all duration-300"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-500">
                  {t.governance.recentEventsLabel}
                </h2>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {recentTelemetry.length}
                </span>
              </div>

              <div className="surface-card rounded-2xl overflow-hidden">
                {paginatedTelemetry.length === 0 ? (
                  <p className="px-6 py-12 text-center text-xs text-slate-500">
                    {t.tasks.noEvents}
                  </p>
                ) : (
                  <div className="divide-y divide-slate-900/[0.06]">
                    {paginatedTelemetry.map((evt) => (
                      <div
                        key={evt.id}
                        className="px-6 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-slate-50/70 transition-fast"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-medium text-slate-950">
                              {evt.eventName}
                            </span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {evt.category}
                            </span>
                          </div>
                          {Object.keys(evt.properties ?? {}).length > 0 && (
                            <p className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                              {JSON.stringify(evt.properties)}
                            </p>
                          )}
                        </div>
                        <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                          {formatShortTime(evt.occurredAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={recentTelemetry.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </div>
            </section>
          </div>
        )}
      </div>

      <AgentExecutionDrawer
        execution={inspectedExecution}
        linkedToolCalls={
          inspectedExecution
            ? toolCalls.filter(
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
