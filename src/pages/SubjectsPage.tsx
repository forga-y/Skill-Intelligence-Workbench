import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  FolderGit2,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { StatusLabel } from '../components/StatusLabel';
import { useI18n } from '../i18n/LanguageContext';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../lib/telemetry';
import type {
  ArtifactDTO,
  CapabilityDefinitionDTO,
  DomainDTO,
  SubjectBundleDTO,
} from '../types/contracts';

interface SubjectsPageProps {
  domains: DomainDTO[];
  subjects: SubjectBundleDTO[];
  artifacts: ArtifactDTO[];
  capabilities: CapabilityDefinitionDTO[];
  initialSubjectId?: string | null;
  onClearInitialSubject?: () => void;
  onSubjectImported: () => Promise<void>;
  onTaskCreated: (taskId: string) => void;
  onInspectArtifact: (artifact: ArtifactDTO) => void;
}

export function SubjectsPage({
  domains,
  subjects,
  artifacts,
  capabilities,
  initialSubjectId,
  onClearInitialSubject,
  onSubjectImported,
  onTaskCreated,
  onInspectArtifact,
}: SubjectsPageProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState<string>('ALL');
  const [copiedSource, setCopiedSource] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(
    initialSubjectId ?? null,
  );
  const [selectedVersionId, setSelectedVersionId] = useState<string>('');
  const [detailTab, setDetailTab] = useState<'overview' | 'files' | 'source'>('overview');
  const [structureExecutor, setStructureExecutor] = useState('static-structure-analyzer');
  const [launching, setLaunching] = useState(false);
  const [updatingDomain, setUpdatingDomain] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showImport, setShowImport] = useState(false);
  const [importTargetSubjectId, setImportTargetSubjectId] = useState<string | null>(null);
  const [importName, setImportName] = useState('');
  const [importDesc, setImportDesc] = useState('');
  const [importDomainId, setImportDomainId] = useState<string>('');
  const [importVersion, setImportVersion] = useState('v1.0.0');
  const [importMarkdown, setImportMarkdown] = useState(`---
name: custom-research-skill
description: Structured engineering review skill for API contract verification.
---

# API Contract Review Skill

## 1. Boundary Validation
- Verify input schemas and domain error mappings.
- Ensure external adapters never leak raw transport errors.`);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (initialSubjectId && subjects.some((s) => s.subject.id === initialSubjectId)) {
      setActiveSubjectId(initialSubjectId);
      setDetailTab('overview');
      onClearInitialSubject?.();
    }
  }, [initialSubjectId, subjects, onClearInitialSubject]);

  useEffect(() => {
    if (!showImport) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowImport(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showImport]);

  const unassignedCount = subjects.filter((s) => !s.subject.domainId).length;
  const q = searchQuery.trim().toLowerCase();
  const filtered = subjects.filter((s) => {
    const matchDomain =
      domainFilter === 'ALL'
        ? true
        : domainFilter === 'UNASSIGNED'
          ? !s.subject.domainId
          : s.subject.domainId === domainFilter;
    const matchQ =
      !q ||
      s.subject.name.toLowerCase().includes(q) ||
      s.subject.description.toLowerCase().includes(q);
    return matchDomain && matchQ;
  });

  useEffect(() => {
    setPage(1);
  }, [searchQuery, domainFilter]);

  const handleCopyMarkdown = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSource(true);
      window.setTimeout(() => setCopiedSource(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const selectedBundle = activeSubjectId
    ? subjects.find((s) => s.subject.id === activeSubjectId) ?? null
    : null;

  useEffect(() => {
    if (!selectedBundle) {
      setSelectedVersionId('');
      return;
    }
    const existsInSelected = selectedBundle.versions.some(
      (v) => v.versionId === selectedVersionId,
    );
    if (!existsInSelected) {
      setSelectedVersionId(
        selectedBundle.latestVersion?.versionId ??
          selectedBundle.versions[0]?.versionId ??
          '',
      );
    }
  }, [selectedBundle, selectedVersionId]);

  const activeVersion =
    selectedBundle?.versions.find((v) => v.versionId === selectedVersionId) ??
    selectedBundle?.latestVersion ??
    null;

  const linkedArtifacts = selectedBundle
    ? artifacts.filter((a) => a.subjectId === selectedBundle.subject.id)
    : [];

  const structureCap = capabilities.find(
    (c) => c.capabilityId === 'skill.structure.analyze',
  );

  const launchWorkflow = async (
    bundle: SubjectBundleDTO,
    workflowId:
      | 'skill.research.full'
      | 'skill.structure.only'
      | 'skill.evaluate.package',
  ) => {
    setLaunching(true);
    setErrorMsg(null);
    try {
      const labelMap = {
        'skill.research.full': t.actions.launchResearch,
        'skill.structure.only': t.actions.structureOnly,
        'skill.evaluate.package': t.actions.validatePackage,
      };
      const { task } = await apiClient.createTask({
        title: `${labelMap[workflowId]}: ${bundle.subject.name}`,
        workflowId,
        subjectIds: [bundle.subject.id],
        input: {
          subjectId: bundle.subject.id,
          subjectVersionId: activeVersion?.versionId ?? bundle.latestVersion?.versionId,
        },
        executorOverrides: {
          'skill.structure.analyze': structureExecutor,
        },
      });
      trackEvent('workflow.launched', 'workflow', {
        workflowId,
        subjectId: bundle.subject.id,
      });
      onTaskCreated(task.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Launch failed');
    } finally {
      setLaunching(false);
    }
  };

  const openNewVersionModal = (bundle: SubjectBundleDTO) => {
    setImportTargetSubjectId(bundle.subject.id);
    setImportName(bundle.subject.name);
    setImportDesc(bundle.subject.description);
    setImportVersion(`v${bundle.versions.length + 1}.0.0`);
    setImportMarkdown(activeVersion?.skillMarkdown ?? bundle.latestVersion?.skillMarkdown ?? '');
    setShowImport(true);
  };

  const openNewSubjectModal = () => {
    setImportTargetSubjectId(null);
    setImportName('');
    setImportDesc('');
    setImportDomainId('');
    setImportVersion('v1.0.0');
    setShowImport(true);
  };

  const handleAssignDomain = async (subjectId: string, nextDomainId: string) => {
    setUpdatingDomain(true);
    setErrorMsg(null);
    try {
      await apiClient.assignSubjectDomain(subjectId, nextDomainId || null);
      trackEvent('subject.domain.updated', 'governance', {
        subjectId,
        domainId: nextDomainId || null,
      });
      await onSubjectImported();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to assign domain');
    } finally {
      setUpdatingDomain(false);
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImporting(true);
    setErrorMsg(null);
    try {
      const created = await apiClient.importSubject({
        subjectId: importTargetSubjectId ?? undefined,
        name: importTargetSubjectId ? undefined : importName.trim(),
        description: importTargetSubjectId ? undefined : importDesc.trim(),
        domainId: importTargetSubjectId ? undefined : importDomainId || null,
        versionLabel: importVersion.trim(),
        skillMarkdown: importMarkdown,
      });
      trackEvent(
        importTargetSubjectId ? 'subject.version.uploaded' : 'subject.imported',
        'governance',
        { subjectId: created.subject.id },
      );
      await onSubjectImported();
      setShowImport(false);
      setImportTargetSubjectId(null);
      setImportName('');
      setImportDesc('');
      setImportDomainId('');
      setActiveSubjectId(created.subject.id);
      setSelectedVersionId(created.latestVersion?.versionId ?? '');
      setDetailTab('overview');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-7">
        {errorMsg && (
          <div className="px-4 py-3 text-xs text-red-700 bg-red-50/90 border border-red-200 rounded-xl animate-enter">
            {errorMsg}
          </div>
        )}

        {/* FOCUSED FULL-WIDTH MONOGRAPH VIEW */}
        {selectedBundle ? (
          <div key={selectedBundle.subject.id} className="space-y-7 animate-enter min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-900/[0.08]">
              <button
                type="button"
                onClick={() => setActiveSubjectId(null)}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-950 transition-fast whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.ui.backToSkills}</span>
              </button>

              <div className="flex items-center gap-2">
                <select
                  value={selectedBundle.subject.id}
                  onChange={(e) => {
                    setActiveSubjectId(e.target.value);
                    setDetailTab('overview');
                  }}
                  aria-label={t.subjects.listTitle}
                  className="text-xs bg-white border border-slate-900/[0.1] rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none focus:border-[#2563EB]"
                >
                  {subjects.map((s) => (
                    <option key={s.subject.id} value={s.subject.id}>
                      {s.subject.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2.5 min-w-0 max-w-3xl">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500">
                  <span>{activeVersion?.versionLabel ?? 'v1.0.0'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeVersion?.checksum}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {activeVersion?.files.length ?? 0} {t.subjects.filesLabel}
                  </span>
                </div>
                <h1 className="font-display text-3xl lg:text-[34px] font-bold tracking-tight text-slate-950 leading-[1.15]">
                  {selectedBundle.subject.name}
                </h1>
                <p className="text-[15px] text-slate-600 leading-relaxed max-w-2xl">
                  {selectedBundle.subject.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openNewVersionModal(selectedBundle)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t.actions.uploadNewVersion}</span>
                </button>
                <button
                  type="button"
                  disabled={launching}
                  onClick={() => launchWorkflow(selectedBundle, 'skill.structure.only')}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap disabled:opacity-50"
                >
                  {t.actions.structureOnly}
                </button>
                <button
                  type="button"
                  disabled={launching}
                  onClick={() => launchWorkflow(selectedBundle, 'skill.evaluate.package')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t.actions.validatePackage}</span>
                </button>
                <button
                  type="button"
                  disabled={launching}
                  onClick={() => launchWorkflow(selectedBundle, 'skill.research.full')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] active:scale-[0.98] transition-fast whitespace-nowrap disabled:opacity-50 shadow-[0_1px_2px_rgba(37,99,235,0.28)]"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{t.actions.launchResearch}</span>
                </button>
              </div>
            </header>

            {/* Clean Underline Context Bar + Inline Selectors */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-900/[0.08]">
              <nav className="flex items-center gap-6 -mb-px overflow-x-auto">
                {(
                  [
                    { id: 'overview', label: t.subjects.tabOverview },
                    { id: 'files', label: t.subjects.tabFiles },
                    { id: 'source', label: t.subjects.tabSource },
                  ] as const
                ).map((item) => {
                  const active = detailTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDetailTab(item.id)}
                      className={`pb-3 text-sm font-medium border-b-2 transition-fast whitespace-nowrap ${
                        active
                          ? 'border-[#2563EB] text-slate-950'
                          : 'border-transparent text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              <div className="flex flex-wrap items-center gap-3 pb-2.5 text-xs">
                <label className="flex items-center gap-2">
                  <span className="text-slate-500 whitespace-nowrap">
                    {t.subjects.domainLabel}:
                  </span>
                  <select
                    disabled={updatingDomain}
                    value={selectedBundle.subject.domainId ?? ''}
                    onChange={(e) =>
                      handleAssignDomain(selectedBundle.subject.id, e.target.value)
                    }
                    className="text-xs bg-white border border-slate-900/[0.1] rounded-md px-2.5 py-1 text-slate-800 max-w-[200px] focus:outline-none focus:border-[#2563EB] disabled:opacity-50"
                  >
                    <option value="">{t.subjects.unassignedDomain}</option>
                    {domains.map((dom) => (
                      <option key={dom.id} value={dom.id}>
                        {dom.name}
                      </option>
                    ))}
                  </select>
                </label>

                {selectedBundle.versions.length > 0 && (
                  <label className="flex items-center gap-2">
                    <span className="text-slate-500 whitespace-nowrap">
                      {t.subjects.selectVersionLabel}:
                    </span>
                    <select
                      value={activeVersion?.versionId ?? ''}
                      onChange={(e) => setSelectedVersionId(e.target.value)}
                      className="text-xs font-mono bg-white border border-slate-900/[0.1] rounded-md px-2.5 py-1 text-slate-800 focus:outline-none focus:border-[#2563EB]"
                    >
                      {selectedBundle.versions.map((ver) => (
                        <option key={ver.versionId} value={ver.versionId}>
                          {ver.versionLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="flex items-center gap-2">
                  <span className="text-slate-500 whitespace-nowrap">
                    {t.subjects.executorStrategy}:
                  </span>
                  <select
                    value={structureExecutor}
                    onChange={(e) => setStructureExecutor(e.target.value)}
                    className="text-xs bg-white border border-slate-900/[0.1] rounded-md px-2.5 py-1 text-slate-800 focus:outline-none focus:border-[#2563EB]"
                  >
                    {(structureCap?.implementations ?? []).map((impl) => (
                      <option key={impl.executorId} value={impl.executorId}>
                        {impl.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-8 animate-enter">
                <dl className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-6 border-b border-slate-900/[0.07] text-xs">
                  <div>
                    <dt className="text-slate-400 mb-1">{t.subjects.versionLabel}</dt>
                    <dd className="font-mono text-sm text-slate-900 font-medium">
                      {activeVersion?.versionLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 mb-1">{t.subjects.checksumLabel}</dt>
                    <dd className="font-mono text-sm text-slate-900">
                      {activeVersion?.checksum}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 mb-1">{t.subjects.sourceLabel}</dt>
                    <dd className="font-mono text-xs text-slate-700 truncate">
                      {activeVersion?.sourceUrl}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-400 mb-1">{t.subjects.tagsLabel}</dt>
                    <dd className="text-xs text-slate-700 truncate">
                      {selectedBundle.subject.tags.join(' · ') || '—'}
                    </dd>
                  </div>
                </dl>

                <section className="space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {t.subjects.linkedArtifactsTitle}{' '}
                    <span className="font-mono tabular-nums font-normal text-slate-400 ml-1">
                      {linkedArtifacts.length}
                    </span>
                  </h2>
                  {linkedArtifacts.length === 0 ? (
                    <div className="py-10 text-center rounded-xl border border-dashed border-slate-900/[0.14] text-sm text-slate-500">
                      {t.subjects.noArtifactsYet}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-900/[0.07]">
                      {linkedArtifacts.map((art) => (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => onInspectArtifact(art)}
                          className="w-full text-left py-4 px-2 -mx-2 rounded-lg hover:bg-white/80 transition-fast flex items-center justify-between gap-4 min-w-0"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-900 truncate">
                              {art.name}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 truncate">
                              <span className="font-mono text-[11px]">{art.type}</span>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono text-[11px] tabular-nums">
                                v{art.version}
                              </span>
                              <span aria-hidden="true"> · </span>
                              <span>{art.summary}</span>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <StatusLabel status={art.lifecycleStatus} />
                            <ArrowUpRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {detailTab === 'files' && (
              <div className="surface-card rounded-xl overflow-hidden animate-enter">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-900/[0.07] text-slate-500">
                      <th className="py-3 px-5 font-medium">Path</th>
                      <th className="py-3 px-4 font-medium">Kind</th>
                      <th className="py-3 px-5 font-medium text-right">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/[0.06] font-mono">
                    {(activeVersion?.files ?? []).map((f) => (
                      <tr key={f.path} className="hover:bg-slate-50/60 transition-fast">
                        <td className="py-3 px-5 text-slate-900">{f.path}</td>
                        <td className="py-3 px-4 text-slate-500">{f.kind}</td>
                        <td className="py-3 px-5 text-right tabular-nums text-slate-500">
                          {f.sizeBytes} B
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {detailTab === 'source' && (
              <div className="surface-card rounded-2xl overflow-hidden animate-enter">
                <div className="px-5 py-3 border-b border-slate-900/[0.06] bg-slate-50/70 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500">
                    SKILL.md · {activeVersion?.versionLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyMarkdown(activeVersion?.skillMarkdown ?? '')
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-md hover:bg-slate-50 transition-fast whitespace-nowrap"
                  >
                    {copiedSource ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-700">
                          {locale === 'zh' ? '已复制' : 'Copied'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>{locale === 'zh' ? '复制源码' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-6 text-[13px] font-mono text-slate-800 overflow-x-auto leading-7 whitespace-pre-wrap">
                  {activeVersion?.skillMarkdown}
                </pre>
              </div>
            )}
          </div>
        ) : (
          /* SHELF GALLERY / LIST VIEW */
          <div className="space-y-7 animate-enter">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="text-xs font-mono tabular-nums text-slate-500">
                  {subjects.length} {locale === 'zh' ? '个候选技能' : 'skills under study'}
                </div>
                <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
                  {t.subjects.listTitle}
                </h1>
                <p className="text-[15px] text-slate-600 leading-relaxed">
                  {locale === 'zh'
                    ? '可独立分析任意技能包，也可随时归属至特定领域。点击任意条目进入专注专著视图。'
                    : 'Analyze standalone Skill packages or bind them to a Domain. Open any entry to read its full monograph, files, and artifacts.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.subjects.searchPlaceholder}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
                  />
                </div>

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
                    onClick={() => setViewMode('list')}
                    aria-label={t.ui.viewList}
                    className={`p-1.5 rounded-md transition-fast ${
                      viewMode === 'list'
                        ? 'bg-white text-slate-950 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={openNewSubjectModal}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-fast whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.actions.importSkill}</span>
                </button>
              </div>
            </header>

            {/* Quiet Underline Domain Filter Strip */}
            <nav
              aria-label={t.subjects.domainLabel}
              className="flex items-center gap-6 border-b border-slate-900/[0.08] overflow-x-auto no-scrollbar"
            >
              {(
                [
                  {
                    id: 'ALL',
                    label: locale === 'zh' ? '全部技能' : 'All Skills',
                    count: subjects.length,
                  },
                  ...(unassignedCount > 0
                    ? [
                        {
                          id: 'UNASSIGNED',
                          label: t.subjects.unassignedDomain,
                          count: unassignedCount,
                        },
                      ]
                    : []),
                  ...domains.map((dom) => ({
                    id: dom.id,
                    label: dom.name,
                    count: subjects.filter((s) => s.subject.domainId === dom.id).length,
                  })),
                ] as Array<{ id: string; label: string; count: number }>
              ).map((item) => {
                const active = domainFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDomainFilter(item.id)}
                    className={`relative pb-3 text-[13px] font-medium whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 transition-fast ${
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
            </nav>

            {paginated.length === 0 ? (
              <div className="py-16 text-center rounded-2xl border border-dashed border-slate-900/[0.14] text-sm text-slate-500">
                {t.subjects.noResults}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {paginated.map((bundle, idx) => {
                  const domainObj = domains.find((d) => d.id === bundle.subject.domainId);
                  return (
                    <button
                      key={bundle.subject.id}
                      type="button"
                      onClick={() => {
                        setActiveSubjectId(bundle.subject.id);
                        setDetailTab('overview');
                        trackEvent('subject.selected', 'navigation', {
                          subjectId: bundle.subject.id,
                        });
                      }}
                      style={{ animationDelay: `${Math.min(idx * 40, 220)}ms` }}
                      className="group text-left surface-card-interactive rounded-2xl p-6 flex flex-col justify-between gap-6 min-h-[210px] min-w-0 animate-enter"
                    >
                      <div className="space-y-2.5 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <FolderGit2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                            <span className="font-mono text-[11px] text-slate-500 shrink-0">
                              {bundle.latestVersion?.versionLabel ?? 'v1.0.0'}
                            </span>
                          </div>
                          <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-slate-950 transition-fast shrink-0" />
                        </div>

                        <h2 className="font-display text-lg font-semibold text-slate-950 leading-snug tracking-tight truncate">
                          {bundle.subject.name}
                        </h2>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 break-words">
                          {bundle.subject.description}
                        </p>
                      </div>

                      <div className="pt-3.5 border-t border-slate-900/[0.06] flex items-center justify-between gap-3 text-xs text-slate-500 min-w-0">
                        <span className="truncate">
                          {domainObj ? domainObj.name : t.subjects.unassignedDomain}
                        </span>
                        <span className="font-mono tabular-nums shrink-0 text-[11px]">
                          {bundle.latestVersion?.files.length ?? 0}F ·{' '}
                          {bundle.artifactCount ?? 0}A
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="surface-card rounded-2xl overflow-hidden divide-y divide-slate-900/[0.07]">
                {paginated.map((bundle) => {
                  const domainObj = domains.find((d) => d.id === bundle.subject.domainId);
                  return (
                    <button
                      key={bundle.subject.id}
                      type="button"
                      onClick={() => {
                        setActiveSubjectId(bundle.subject.id);
                        setDetailTab('overview');
                      }}
                      className="w-full text-left px-6 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition-fast min-w-0"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-sm font-semibold text-slate-950 truncate">
                            {bundle.subject.name}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400 shrink-0">
                            {bundle.latestVersion?.versionLabel ?? 'v1.0.0'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {bundle.subject.description}
                        </p>
                      </div>

                      <div className="hidden sm:flex items-center gap-6 shrink-0 text-xs text-slate-500">
                        <span className="truncate max-w-[180px]">
                          {domainObj ? domainObj.name : t.subjects.unassignedDomain}
                        </span>
                        <span className="font-mono tabular-nums">
                          {bundle.latestVersion?.files.length ?? 0} {t.subjects.filesLabel}
                          {' · '}
                          {bundle.artifactCount ?? 0} {t.subjects.artifactsLabel}
                        </span>
                        <ArrowUpRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {filtered.length > pageSize && (
              <div className="surface-card rounded-xl overflow-hidden">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={filtered.length}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Import Subject or New Version Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] animate-backdrop"
            onClick={() => setShowImport(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 bg-white/95 backdrop-blur-xl border border-slate-900/10 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl animate-modal"
          >
            <div className="px-6 py-4 border-b border-slate-900/[0.07] flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-950">
                {importTargetSubjectId
                  ? `${t.subjects.newVersionModalTitle}: ${importName}`
                  : t.subjects.importModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                aria-label={t.actions.close}
                className="p-1.5 text-slate-400 hover:text-slate-950 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleImportSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.subjects.fieldName}
                  </label>
                  <input
                    required
                    disabled={Boolean(importTargetSubjectId)}
                    type="text"
                    value={importName}
                    onChange={(e) => setImportName(e.target.value)}
                    placeholder="api-contract-auditor"
                    className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB] disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.subjects.fieldVersion}
                  </label>
                  <input
                    type="text"
                    value={importVersion}
                    onChange={(e) => setImportVersion(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              {!importTargetSubjectId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.subjects.fieldDescription}
                    </label>
                    <input
                      type="text"
                      value={importDesc}
                      onChange={(e) => setImportDesc(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {t.subjects.domainLabel}
                    </label>
                    <select
                      value={importDomainId}
                      onChange={(e) => setImportDomainId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                    >
                      <option value="">{t.subjects.unassignedDomain}</option>
                      {domains.map((dom) => (
                        <option key={dom.id} value={dom.id}>
                          {dom.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.subjects.fieldMarkdown}
                </label>
                <textarea
                  required
                  rows={8}
                  value={importMarkdown}
                  onChange={(e) => setImportMarkdown(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowImport(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-900/[0.1] rounded-lg hover:bg-slate-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-50"
                >
                  {importing ? t.subjects.importing : t.actions.saveSnapshot}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
