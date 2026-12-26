import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { useI18n } from '../i18n/LanguageContext';
import type { CapabilityDefinitionDTO } from '../types/contracts';

interface CapabilitiesPageProps {
  capabilities: CapabilityDefinitionDTO[];
}

export function CapabilitiesPage({ capabilities }: CapabilitiesPageProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return capabilities;
    return capabilities.filter(
      (cap) =>
        cap.capabilityId.toLowerCase().includes(q) ||
        cap.name.toLowerCase().includes(q) ||
        cap.description.toLowerCase().includes(q) ||
        cap.domain.toLowerCase().includes(q),
    );
  }, [capabilities, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-7 animate-enter">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono tabular-nums text-slate-500">
              {filtered.length} / {capabilities.length}{' '}
              {locale === 'zh' ? '项语义能力契约' : 'semantic contracts'}
            </div>
            <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
              {t.nav.capabilities}
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed">
              {t.governance.capabilitiesDesc}
            </p>
          </div>

          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.governance.searchCapabilities}
              className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
            />
          </div>
        </header>

        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-900/[0.07] text-slate-500 font-medium">
                <tr>
                  <th className="py-3.5 px-6">Capability</th>
                  <th className="py-3.5 px-4">{t.governance.executorsLabel}</th>
                  <th className="py-3.5 px-6">{t.governance.checksLabel}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/[0.06]">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-12 text-center text-slate-500">
                      {t.subjects.noResults}
                    </td>
                  </tr>
                ) : (
                  paginated.map((cap) => (
                    <tr key={cap.capabilityId} className="align-top hover:bg-slate-50/60 transition-fast">
                      <td className="py-4 px-6 max-w-md">
                        <div className="font-mono font-semibold text-slate-950">
                          {cap.capabilityId}
                        </div>
                        <div className="text-slate-700 font-medium mt-0.5">{cap.name}</div>
                        <div className="text-slate-500 mt-1 leading-relaxed">
                          {cap.description}
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <ul className="space-y-1.5">
                          {cap.implementations.map((impl) => (
                            <li key={impl.executorId}>
                              <span className="font-medium text-slate-900">{impl.label}</span>{' '}
                              <span className="font-mono text-slate-400">
                                ({impl.executorType})
                              </span>
                              {impl.executorId === cap.defaultExecutorId && (
                                <span className="ml-1.5 text-[11px] font-mono text-[#2563EB]">
                                  default
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td className="py-4 px-6">
                        <ul className="space-y-1 font-mono text-slate-600">
                          {cap.qualityChecks.map((q) => (
                            <li key={q}>· {q}</li>
                          ))}
                        </ul>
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
    </div>
  );
}
