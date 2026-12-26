import { useEffect, useState } from 'react';
import { ArrowUpRight, LayoutGrid, Search, Table2 } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { StatusLabel } from '../components/StatusLabel';
import { useI18n } from '../i18n/LanguageContext';
import type { ArtifactDTO, ArtifactSchemaDTO } from '../types/contracts';
import { formatShortTime } from '../utils/formatters';

interface ArtifactsPageProps {
  artifacts: ArtifactDTO[];
  schemas: ArtifactSchemaDTO[];
  onOpenArtifact: (artifact: ArtifactDTO) => void;
}

const SCHEMA_ACCENTS: Record<string, { bar: string; text: string }> = {
  FileInventory: { bar: 'bg-slate-400', text: 'text-slate-600' },
  SkillStructureReport: { bar: 'bg-[#2563EB]', text: 'text-[#2563EB]' },
  CapabilityMap: { bar: 'bg-indigo-500', text: 'text-indigo-600' },
  ValidationReport: { bar: 'bg-emerald-500', text: 'text-emerald-700' },
  SkillPackage: { bar: 'bg-teal-600', text: 'text-teal-700' },
  ComparisonMatrix: { bar: 'bg-amber-500', text: 'text-amber-700' },
};

export function ArtifactsPage({
  artifacts,
  schemas,
  onOpenArtifact,
}: ArtifactsPageProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  const uniqueStatuses = Array.from(new Set(artifacts.map((a) => a.lifecycleStatus)));

  const schemaCounts = new Map<string, number>();
  for (const a of artifacts) {
    schemaCounts.set(a.type, (schemaCounts.get(a.type) ?? 0) + 1);
  }

  const q = searchQuery.trim().toLowerCase();
  const filtered = artifacts.filter((a) => {
    const matchType = typeFilter === 'ALL' ? true : a.type === typeFilter;
    const matchStatus =
      statusFilter === 'ALL' ? true : a.lifecycleStatus === statusFilter;
    const matchQuery =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q) ||
      a.type.toLowerCase().includes(q);
    return matchType && matchStatus && matchQuery;
  });

  useEffect(() => {
    setPage(1);
  }, [searchQuery, typeFilter, statusFilter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-7 animate-enter">
        {/* Editorial Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono tabular-nums text-slate-500">
              {artifacts.length} {locale === 'zh' ? '份成果' : 'artifacts'}
              <span aria-hidden="true"> · </span>
              {schemas.length} {locale === 'zh' ? '项数据契约' : 'enforced schemas'}
            </div>
            <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
              {t.nav.archive}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.archive.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg text-slate-800 focus:outline-none focus:border-[#2563EB]"
            >
              <option value="ALL">{t.archive.allStatuses}</option>
              {uniqueStatuses.map((st) => (
                <option key={st} value={st}>
                  {t.status[st] ?? st}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-0.5 bg-slate-900/[0.05] rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label={t.ui.viewGrid}
                className={`p-1.5 rounded-md transition-fast ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-950 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label={t.ui.viewTable}
                className={`p-1.5 rounded-md transition-fast ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-950 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Interactive Underline Schema Contract Filter Bar */}
        <nav
          aria-label={t.ui.schemaStripTitle}
          className="flex items-center gap-6 border-b border-slate-900/[0.08] overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            onClick={() => setTypeFilter('ALL')}
            className={`relative pb-3 text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition-fast ${
              typeFilter === 'ALL'
                ? 'text-slate-950'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <span>{t.ui.allSchemas}</span>
            <span
              className={`font-mono tabular-nums text-[11px] ${
                typeFilter === 'ALL' ? 'text-[#2563EB]' : 'text-slate-400'
              }`}
            >
              {artifacts.length}
            </span>
            {typeFilter === 'ALL' && (
              <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#2563EB] rounded-full" />
            )}
          </button>
          {schemas.map((schema) => {
            const count = schemaCounts.get(schema.artifactType) ?? 0;
            const active = typeFilter === schema.artifactType;
            return (
              <button
                key={schema.artifactType}
                type="button"
                onClick={() => setTypeFilter(schema.artifactType)}
                className={`relative pb-3 text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition-fast ${
                  active ? 'text-slate-950' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <span>{locale === 'zh' ? schema.titleZh : schema.title}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-[#2563EB]' : 'text-slate-400'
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

        {filtered.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-dashed border-slate-900/[0.14] text-sm text-slate-500">
            {t.archive.empty}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {paginated.map((art, idx) => {
                const schemaStyle =
                  SCHEMA_ACCENTS[art.type] ?? { bar: 'bg-slate-400', text: 'text-slate-500' };
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => onOpenArtifact(art)}
                    style={{ animationDelay: `${Math.min(idx * 35, 210)}ms` }}
                    className="group relative overflow-hidden text-left surface-card-interactive rounded-2xl p-5 flex flex-col justify-between gap-5 min-h-[196px] min-w-0 animate-enter"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute top-0 left-0 right-0 h-[2px] ${schemaStyle.bar} opacity-65 group-hover:opacity-100 transition-fast`}
                    />
                    <div className="space-y-2 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                        <span className={`truncate font-medium ${schemaStyle.text}`}>
                          {art.type}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-slate-950 transition-fast shrink-0" />
                      </div>
                      <h2 className="text-[15px] font-semibold text-slate-950 leading-snug line-clamp-2 break-words">
                        {art.name}
                      </h2>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed break-words">
                        {art.summary}
                      </p>
                    </div>

                    <div className="pt-3.5 border-t border-slate-900/[0.06] flex items-center justify-between gap-2 text-xs">
                      <StatusLabel status={art.lifecycleStatus} />
                      <span className="font-mono tabular-nums text-[11px] text-slate-400">
                        v{art.version} · {formatShortTime(art.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {filtered.length > pageSize && (
              <div className="surface-card rounded-xl overflow-hidden">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={filtered.length}
                  onPageChange={setPage}
                  onPageSizeChange={(next) => {
                    setPageSize(next);
                    setPage(1);
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          <div className="surface-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50/70 border-b border-slate-900/[0.07] text-xs font-medium text-slate-500">
                  <tr>
                    <th className="py-3 px-5">{t.archive.colName}</th>
                    <th className="py-3 px-4">{t.archive.colType}</th>
                    <th className="py-3 px-4">{t.archive.colVersion}</th>
                    <th className="py-3 px-4">{t.archive.colSource}</th>
                    <th className="py-3 px-4">{t.archive.colStatus}</th>
                    <th className="py-3 px-4 text-right">{t.archive.colCreated}</th>
                    <th className="py-3 px-5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/[0.06] text-xs">
                  {paginated.map((art) => (
                    <tr
                      key={art.id}
                      onClick={() => onOpenArtifact(art)}
                      className="cursor-pointer hover:bg-slate-50/70 transition-fast"
                    >
                      <td className="py-3.5 px-5 max-w-xs">
                        <div className="font-medium text-slate-900 truncate">{art.name}</div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {art.summary}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                        {art.type}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        v{art.version}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {art.capabilityId ?? art.sourceRef}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusLabel status={art.lifecycleStatus} />
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-500 whitespace-nowrap">
                        {formatShortTime(art.createdAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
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

            <PaginationBar
              page={safePage}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
