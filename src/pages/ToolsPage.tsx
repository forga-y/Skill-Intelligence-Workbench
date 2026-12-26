import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { SlideOverDrawer } from '../components/SlideOverDrawer';
import { useI18n } from '../i18n/LanguageContext';
import { trackEvent } from '../lib/telemetry';
import type { ToolWithAuditDTO } from '../types/contracts';
import { formatDurationMs, formatShortTime } from '../utils/formatters';

interface ToolsPageProps {
  tools: ToolWithAuditDTO[];
}

export function ToolsPage({ tools }: ToolsPageProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [inspectedTool, setInspectedTool] = useState<ToolWithAuditDTO | null>(null);

  const uniqueScopes = useMemo(
    () => Array.from(new Set(tools.map((tool) => tool.permissionScope))),
    [tools],
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tools.filter((tool) => {
      const matchScope =
        scopeFilter === 'ALL' ? true : tool.permissionScope === scopeFilter;
      const matchQuery =
        !q ||
        tool.toolId.toLowerCase().includes(q) ||
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q);
      return matchScope && matchQuery;
    });
  }, [tools, searchQuery, scopeFilter]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, scopeFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-7 animate-enter">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono tabular-nums text-slate-500">
              {filtered.length} / {tools.length}{' '}
              {locale === 'zh' ? '项受控工具契约' : 'governed tools'}
            </div>
            <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
              {t.nav.tools}
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed">
              {t.governance.toolsDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.governance.searchTools}
                className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
              />
            </div>

            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg text-slate-800 focus:outline-none focus:border-[#2563EB]"
            >
              <option value="ALL">
                {t.governance.allScopes} ({tools.length})
              </option>
              {uniqueScopes.map((scope) => (
                <option key={scope} value={scope}>
                  {scope}
                </option>
              ))}
            </select>
          </div>
        </header>

        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-900/[0.07] text-slate-500 font-medium">
                <tr>
                  <th className="py-3.5 px-6">Tool Contract</th>
                  <th className="py-3.5 px-4">{t.governance.scopeLabel}</th>
                  <th className="py-3.5 px-4">{t.governance.idempotentLabel}</th>
                  <th className="py-3.5 px-4">{t.governance.timeoutLabel}</th>
                  <th className="py-3.5 px-4 text-right">{t.governance.invocationsLabel}</th>
                  <th className="py-3.5 px-6 text-right" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.06]">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      {t.subjects.noResults}
                    </td>
                  </tr>
                ) : (
                  paginated.map((tool) => (
                    <tr
                      key={tool.toolId}
                      onClick={() => {
                        setInspectedTool(tool);
                        trackEvent('governance.tools.inspect', 'governance', {
                          toolId: tool.toolId,
                        });
                      }}
                      className="cursor-pointer hover:bg-slate-50/70 transition-fast"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-mono font-semibold text-slate-950">
                          {tool.toolId}
                        </div>
                        <div className="text-slate-500 mt-0.5 line-clamp-1">
                          {tool.description}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[#2563EB] whitespace-nowrap">
                        {tool.permissionScope}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-600">
                        {tool.idempotent ? 'Yes' : 'No'}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600">
                        {formatDurationMs(tool.timeoutMs)}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-950 font-medium">
                        {tool.invocationCount}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB]">
                          <span>{t.actions.inspect}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filtered.length > pageSize && (
            <PaginationBar
              page={safePage}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </div>
      </div>

      <SlideOverDrawer
        open={Boolean(inspectedTool)}
        onClose={() => setInspectedTool(null)}
        eyebrow={
          inspectedTool
            ? `${inspectedTool.category} · ${inspectedTool.permissionScope}`
            : undefined
        }
        title={inspectedTool?.name ?? ''}
        subtitle={inspectedTool?.description}
      >
        {inspectedTool && (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-900/[0.07] text-xs">
              <div>
                <dt className="text-slate-400">Tool ID</dt>
                <dd className="font-mono text-slate-900 mt-1">{inspectedTool.toolId}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Invocation Count</dt>
                <dd className="font-mono tabular-nums text-slate-900 mt-1">
                  {inspectedTool.invocationCount}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Last Invoked</dt>
                <dd className="font-mono text-slate-900 mt-1">
                  {inspectedTool.lastInvokedAt
                    ? formatShortTime(inspectedTool.lastInvokedAt)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Timeout Budget</dt>
                <dd className="font-mono tabular-nums text-slate-900 mt-1">
                  {formatDurationMs(inspectedTool.timeoutMs)}
                </dd>
              </div>
            </dl>

            <section>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Input JSON Schema
              </h3>
              <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-xs font-mono rounded-xl overflow-x-auto">
                {JSON.stringify(inspectedTool.inputSchema, null, 2)}
              </pre>
            </section>

            <section>
              <h3 className="text-xs font-semibold text-slate-500 mb-2">
                Output JSON Schema
              </h3>
              <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-xs font-mono rounded-xl overflow-x-auto">
                {JSON.stringify(inspectedTool.outputSchema, null, 2)}
              </pre>
            </section>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
}
