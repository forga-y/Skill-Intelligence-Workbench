import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  FolderGit2,
  Hammer,
  Link2,
  Play,
  Plus,
  Search,
  X,
} from 'lucide-react';
import domainCloudArt from '../assets/images/domain_cloud_security_1797878069978.jpg';
import domainFrontendArt from '../assets/images/domain_frontend_arch_1797878067763.jpg';
import domainLlmArt from '../assets/images/domain_llm_agents_1797878068378.jpg';
import { PaginationBar } from '../components/PaginationBar';
import { StatusLabel } from '../components/StatusLabel';
import { useI18n } from '../i18n/LanguageContext';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../lib/telemetry';
import type { ArtifactDTO, DomainDTO, SubjectBundleDTO } from '../types/contracts';

const DOMAIN_ARTWORKS = [
  {
    src: domainFrontendArt,
    alt: 'Abstract frosted glass planes with soft cobalt daylight caustics',
    fallback: 'var(--domain-fallback-frontend)',
    numColor: 'text-[#2563EB]',
  },
  {
    src: domainLlmArt,
    alt: 'Smoked glass prisms and brushed aluminum rods refracting soft indigo beams',
    fallback: 'var(--domain-fallback-llm)',
    numColor: 'text-[#4F46E5]',
  },
  {
    src: domainCloudArt,
    alt: 'Interlocking mist-teal glass monoliths on pale limestone in soft studio light',
    fallback: 'var(--domain-fallback-cloud)',
    numColor: 'text-[#0F766E]',
  },
];

function resolveDomainArtwork(dom: DomainDTO, index: number) {
  const key = `${dom.slug} ${dom.name}`.toLowerCase();
  if (/frontend|design|ui|ux|interface|css|layout/.test(key)) {
    return DOMAIN_ARTWORKS[0];
  }
  if (/llm|agent|sdk|gemini|model|prompt|structured/.test(key)) {
    return DOMAIN_ARTWORKS[1];
  }
  if (/cloud|security|persist|governance|firebase|sql|database|auth/.test(key)) {
    return DOMAIN_ARTWORKS[2];
  }
  return DOMAIN_ARTWORKS[index % DOMAIN_ARTWORKS.length];
}

interface DomainsPageProps {
  domains: DomainDTO[];
  subjects: SubjectBundleDTO[];
  artifacts: ArtifactDTO[];
  initialDomainId?: string | null;
  onClearInitialDomain?: () => void;
  onDomainsChanged: () => Promise<void>;
  onOpenSubject: (subjectId: string) => void;
  onInspectArtifact: (artifact: ArtifactDTO) => void;
  onCreateSkillForDomain: (domainId: string) => void;
  onTaskCreated: (taskId: string) => void;
}

export function DomainsPage({
  domains,
  subjects,
  artifacts,
  initialDomainId,
  onClearInitialDomain,
  onDomainsChanged,
  onOpenSubject,
  onInspectArtifact,
  onCreateSkillForDomain,
  onTaskCreated,
}: DomainsPageProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 9;
  const [activeDomainId, setActiveDomainId] = useState<string | null>(
    initialDomainId ?? null,
  );

  const [bindSubjectId, setBindSubjectId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showNewDomain, setShowNewDomain] = useState(false);
  const [newDomainName, setNewDomainName] = useState('');
  const [newDomainDesc, setNewDomainDesc] = useState('');
  const [newDomainProblems, setNewDomainProblems] = useState('');
  const [creatingDomain, setCreatingDomain] = useState(false);
  const [failedArtworkIds, setFailedArtworkIds] = useState<Record<string, boolean>>({});

  const [showImportSkill, setShowImportSkill] = useState(false);
  const [importName, setImportName] = useState('');
  const [importDesc, setImportDesc] = useState('');
  const [importMarkdown, setImportMarkdown] = useState(`---
name: domain-candidate-skill
description: Candidate Skill imported for domain evaluation.
---

# Candidate Skill

## 1. Core Responsibilities
- Define clear constraints and verifiable outputs.`);

  useEffect(() => {
    if (initialDomainId && domains.some((d) => d.id === initialDomainId)) {
      setActiveDomainId(initialDomainId);
      onClearInitialDomain?.();
    }
  }, [initialDomainId, domains, onClearInitialDomain]);

  useEffect(() => {
    if (!showNewDomain && !showImportSkill) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNewDomain(false);
        setShowImportSkill(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showNewDomain, showImportSkill]);

  const q = searchQuery.trim().toLowerCase();
  const filteredDomains = domains.filter(
    (d) =>
      !q ||
      d.name.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      d.problemStatements.some((p) => p.toLowerCase().includes(q)),
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredDomains.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedDomains = filteredDomains.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const selectedDomain = activeDomainId
    ? domains.find((d) => d.id === activeDomainId) ?? null
    : null;

  const domainSubjects = selectedDomain
    ? subjects.filter((s) => s.subject.domainId === selectedDomain.id)
    : [];
  const domainSubjectIds = new Set(domainSubjects.map((s) => s.subject.id));
  const domainArtifacts = artifacts.filter(
    (a) => a.subjectId && domainSubjectIds.has(a.subjectId),
  );
  const selectedDomainIndex = selectedDomain
    ? Math.max(0, domains.findIndex((d) => d.id === selectedDomain.id))
    : 0;
  const selectedDomainArtwork = selectedDomain
    ? resolveDomainArtwork(selectedDomain, selectedDomainIndex)
    : null;

  const unassignedSubjects = subjects.filter((s) => !s.subject.domainId);
  const assignableSubjects = selectedDomain
    ? subjects.filter((s) => s.subject.domainId !== selectedDomain.id)
    : [];

  useEffect(() => {
    if (!assignableSubjects.some((s) => s.subject.id === bindSubjectId)) {
      setBindSubjectId(assignableSubjects[0]?.subject.id ?? '');
    }
  }, [selectedDomain?.id, subjects.length, bindSubjectId]);

  const handleQuickAssignDomain = async (subjectId: string, domainId: string) => {
    if (!domainId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiClient.assignSubjectDomain(subjectId, domainId);
      trackEvent('domain.skill.assigned', 'governance', { domainId, subjectId });
      await onDomainsChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to assign skill');
    } finally {
      setBusy(false);
    }
  };

  const handleBindSkill = async () => {
    if (!selectedDomain || !bindSubjectId) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await apiClient.assignSubjectDomain(bindSubjectId, selectedDomain.id);
      trackEvent('domain.skill.assigned', 'governance', {
        domainId: selectedDomain.id,
        subjectId: bindSubjectId,
      });
      await onDomainsChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to assign skill');
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyzeSkill = async (bundle: SubjectBundleDTO) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const { task } = await apiClient.createTask({
        title: `${t.actions.launchResearch}: ${bundle.subject.name}`,
        workflowId: 'skill.research.full',
        subjectIds: [bundle.subject.id],
        input: {
          subjectId: bundle.subject.id,
          subjectVersionId: bundle.latestVersion?.versionId,
        },
      });
      trackEvent('domain.skill.research_launched', 'workflow', {
        domainId: selectedDomain?.id,
        subjectId: bundle.subject.id,
      });
      onTaskCreated(task.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to launch research');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingDomain(true);
    setErrorMsg(null);
    try {
      const problems = newDomainProblems
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const { domain } = await apiClient.createDomain({
        name: newDomainName.trim(),
        description: newDomainDesc.trim(),
        problemStatements: problems,
      });
      trackEvent('domain.created', 'governance', { domainId: domain.id });
      await onDomainsChanged();
      setShowNewDomain(false);
      setNewDomainName('');
      setNewDomainDesc('');
      setNewDomainProblems('');
      setActiveDomainId(domain.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create domain');
    } finally {
      setCreatingDomain(false);
    }
  };

  const handleImportSkillIntoDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomain) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const created = await apiClient.importSubject({
        name: importName.trim(),
        description: importDesc.trim(),
        versionLabel: 'v1.0.0',
        skillMarkdown: importMarkdown,
        domainId: selectedDomain.id,
      });
      trackEvent('domain.skill.imported', 'governance', {
        domainId: selectedDomain.id,
        subjectId: created.subject.id,
      });
      await onDomainsChanged();
      setShowImportSkill(false);
      setImportName('');
      setImportDesc('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import skill');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-8">
        {errorMsg && (
          <div className="px-4 py-3 text-xs text-red-700 bg-red-50/90 border border-red-200 rounded-xl animate-enter">
            {errorMsg}
          </div>
        )}

        {/* FOCUSED DRILL-DOWN CANVAS (No permanent left-right split!) */}
        {selectedDomain ? (
          <div key={selectedDomain.id} className="space-y-8 animate-enter min-w-0">
            {/* Breadcrumb & Quick Domain Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-900/[0.08]">
              <button
                type="button"
                onClick={() => setActiveDomainId(null)}
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-950 transition-fast whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.ui.backToDomains}</span>
              </button>

              <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
                {domains.map((dom) => {
                  const active = dom.id === selectedDomain.id;
                  return (
                    <button
                      key={dom.id}
                      type="button"
                      onClick={() => {
                        setActiveDomainId(dom.id);
                        trackEvent('domain.selected', 'navigation', { domainId: dom.id });
                      }}
                      className={`px-3 py-1.5 text-xs rounded-lg transition-fast whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-slate-900 text-white font-medium'
                          : 'text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.05]'
                      }`}
                    >
                      {dom.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Domain Editorial Hero with Panoramic Artwork Banner */}
            <header className="surface-card rounded-3xl overflow-hidden">
              {selectedDomainArtwork && (
                <div
                  className="relative h-36 sm:h-44 lg:h-48 w-full overflow-hidden border-b border-slate-900/[0.06]"
                  style={{ background: selectedDomainArtwork.fallback }}
                >
                  {!failedArtworkIds[selectedDomain.id] && (
                    <img
                      src={selectedDomainArtwork.src}
                      alt={selectedDomainArtwork.alt}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedArtworkIds((prev) => ({
                          ...prev,
                          [selectedDomain.id]: true,
                        }))
                      }
                      className="w-full h-full object-cover object-center"
                    />
                  )}
                  <div
                    className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/30 to-transparent"
                    aria-hidden="true"
                  />
                </div>
              )}

              <div className="px-6 sm:px-8 pb-6 sm:pb-8 pt-2 -mt-6 relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="space-y-2.5 min-w-0 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500">
                    <span>{selectedDomain.slug}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {domainSubjects.length} {t.domains.skillsCountLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {domainArtifacts.length} {t.domains.artifactsCountLabel}
                    </span>
                  </div>
                  <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
                    {selectedDomain.name}
                  </h1>
                  <p className="text-[15px] text-slate-600 leading-relaxed max-w-2xl">
                    {selectedDomain.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowImportSkill(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-xl hover:bg-slate-50 hover:border-slate-900/[0.18] transition-fast whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t.actions.importSkill}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreateSkillForDomain(selectedDomain.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#2563EB] text-white rounded-xl hover:bg-[#1D4ED8] active:scale-[0.98] transition-fast whitespace-nowrap shadow-[0_2px_10px_-2px_rgba(37,99,235,0.4)]"
                  >
                    <Hammer className="w-3.5 h-3.5" />
                    <span>{t.actions.createSkillForDomain}</span>
                  </button>
                </div>
              </div>
            </header>

            {/* Unboxed Core Problems Section */}
            {selectedDomain.problemStatements.length > 0 && (
              <section className="pt-6 border-t border-slate-900/[0.08] space-y-4">
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.domains.problemsTitle}
                </h2>
                <ol className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-4">
                  {selectedDomain.problemStatements.map((prob, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-3.5 pb-4 border-b border-slate-900/[0.06] min-w-0"
                    >
                      <span className="font-mono text-xs tabular-nums text-[#2563EB] font-medium pt-0.5 shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-sm text-slate-700 leading-relaxed break-words min-w-0">
                        {prob}
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* Associated Skills Grid (Single Elevation, Zero Box Soup) */}
            <section className="pt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  {t.domains.skillsTitle}{' '}
                  <span className="font-mono tabular-nums font-normal text-slate-400 ml-1">
                    {domainSubjects.length}
                  </span>
                </h2>

                {assignableSubjects.length > 0 && (
                  <div className="flex items-center gap-2 min-w-0">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <select
                      value={bindSubjectId}
                      onChange={(e) => setBindSubjectId(e.target.value)}
                      className="text-xs bg-white border border-slate-900/[0.1] rounded-lg px-2.5 py-1.5 text-slate-800 max-w-[200px] focus:outline-none focus:border-[#2563EB]"
                    >
                      {assignableSubjects.map((s) => (
                        <option key={s.subject.id} value={s.subject.id}>
                          {s.subject.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !bindSubjectId}
                      onClick={handleBindSkill}
                      className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap disabled:opacity-50"
                    >
                      {t.domains.bindButton}
                    </button>
                  </div>
                )}
              </div>

              {domainSubjects.length === 0 ? (
                <div className="py-10 px-6 text-center rounded-xl border border-dashed border-slate-900/[0.14] text-sm text-slate-500">
                  {t.domains.noSkillsInDomain}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {domainSubjects.map((bundle) => (
                    <article
                      key={bundle.subject.id}
                      className="surface-card-interactive rounded-xl p-5 flex flex-col justify-between gap-4 min-w-0"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <FolderGit2 className="w-4 h-4 text-[#2563EB] shrink-0" />
                            <h3 className="text-[15px] font-semibold text-slate-950 truncate">
                              {bundle.subject.name}
                            </h3>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                            {bundle.latestVersion?.versionLabel ?? 'v1.0.0'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 break-words">
                          {bundle.subject.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-900/[0.06]">
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          {bundle.latestVersion?.files.length ?? 0} {t.subjects.filesLabel}{' '}
                          <span aria-hidden="true">·</span> {bundle.artifactCount ?? 0}{' '}
                          {t.subjects.artifactsLabel}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onOpenSubject(bundle.subject.id)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-900/[0.05] rounded-lg transition-fast whitespace-nowrap"
                          >
                            {t.domains.openInAnalysis}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleAnalyzeSkill(bundle)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-fast whitespace-nowrap disabled:opacity-50"
                          >
                            <Play className="w-3 h-3" />
                            <span>{t.actions.analyzeSkill}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Hairline Artifact Ledger */}
            <section className="pt-6 border-t border-slate-900/[0.08] space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                {t.domains.artifactsTitle}{' '}
                <span className="font-mono tabular-nums font-normal text-slate-400 ml-1">
                  {domainArtifacts.length}
                </span>
              </h2>

              {domainArtifacts.length === 0 ? (
                <p className="py-6 text-sm text-slate-500">
                  {t.domains.noArtifactsInDomain}
                </p>
              ) : (
                <div className="divide-y divide-slate-900/[0.07]">
                  {domainArtifacts.slice(0, 12).map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => onInspectArtifact(art)}
                      className="w-full text-left py-3.5 px-2 -mx-2 rounded-lg hover:bg-white/80 transition-fast flex items-center justify-between gap-4 min-w-0"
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
        ) : (
          /* EDITORIAL MONOGRAPH GALLERY (Default Landing View) */
          <div className="space-y-6 animate-enter min-w-0">
            <header className="pt-1 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="space-y-2 min-w-0 max-w-2xl">
                <div className="text-[12px] font-mono tabular-nums text-[var(--ink-muted)] tracking-[var(--tracking-meta)]">
                  {domains.length}
                  {locale === 'zh' ? '个领域' : ' domains'}
                  <span className="mx-2 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  {subjects.length}
                  {locale === 'zh' ? '项技能' : ' skills'}
                  <span className="mx-2 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  {artifacts.length}
                  {locale === 'zh' ? '份验证成果' : ' validated artifacts'}
                </div>
                <h1 className="font-display text-3xl sm:text-[36px] font-semibold tracking-[var(--tracking-display)] text-[var(--ink)] leading-[var(--leading-display)]">
                  {t.domains.listTitle}
                </h1>
                <p className="text-[14.5px] text-[var(--ink-secondary)] leading-[var(--leading-body)]">
                  {locale === 'zh'
                    ? '按真实业务与技术问题组织候选技能，先选择目标领域，再深入分析、归类与构建 SKILL.md。'
                    : 'Organize candidate Skills around concrete problem scenarios. Open a domain atlas to evaluate, associate, and author SKILL.md packages.'}
                </p>
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full lg:w-auto lg:shrink-0">
                <div className="relative flex-1 sm:flex-initial sm:w-64 min-w-0">
                  <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.domains.searchPlaceholder}
                    className="control-input w-full h-9 pl-9 pr-3 text-xs rounded-[var(--radius-control)]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewDomain(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium bg-[var(--surface)] text-[var(--ink)] border border-[var(--line-strong)] rounded-[var(--radius-control)] hover:bg-[var(--palette-mineral-50)] hover:border-slate-900/[0.24] active:scale-[0.98] transition-fast whitespace-nowrap shrink-0 shadow-[var(--shadow-control)]"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--ink-secondary)]" />
                  <span>{t.actions.newDomain}</span>
                </button>
              </div>
            </header>

            {paginatedDomains.length === 0 ? (
              <div className="py-16 text-center rounded-[var(--radius-card)] border border-dashed border-[var(--line-strong)] bg-white/50 text-sm text-[var(--ink-muted)]">
                {t.domains.emptyList}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[var(--grid-gap-gallery)]">
                  {paginatedDomains.map((dom, idx) => {
                    const domSubjects = subjects.filter(
                      (s) => s.subject.domainId === dom.id,
                    );
                    const domSubIds = new Set(domSubjects.map((s) => s.subject.id));
                    const domArtCount = artifacts.filter(
                      (a) => a.subjectId && domSubIds.has(a.subjectId),
                    ).length;
                    const artwork = resolveDomainArtwork(dom, idx);

                    return (
                      <button
                        key={dom.id}
                        type="button"
                        onClick={() => {
                          setActiveDomainId(dom.id);
                          trackEvent('domain.selected', 'navigation', { domainId: dom.id });
                        }}
                        style={{
                          animationDelay: `${Math.min(idx * 50, 260)}ms`,
                        }}
                        className="group text-left surface-card-interactive rounded-[var(--radius-card)] p-2.5 flex flex-col justify-between min-w-0 animate-enter"
                      >
                        <div className="w-full min-w-0">
                          {/* Inset Matte Gallery Print Frame (no harsh top stripe) */}
                          <div
                            className="relative aspect-[16/9] w-full rounded-[var(--radius-media)] overflow-hidden ring-1 ring-inset ring-black/[0.06]"
                            style={{ background: artwork.fallback }}
                          >
                            {!failedArtworkIds[dom.id] && (
                              <img
                                src={artwork.src}
                                alt={artwork.alt}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedArtworkIds((prev) => ({
                                    ...prev,
                                    [dom.id]: true,
                                  }))
                                }
                                className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.035] motion-reduce:transform-none"
                              />
                            )}
                          </div>

                          <div className="px-2.5 pt-4 pb-3 space-y-2.5 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`font-mono text-[11px] tabular-nums font-medium tracking-[var(--tracking-meta)] ${artwork.numColor}`}
                              >
                                {String((safePage - 1) * pageSize + idx + 1).padStart(2, '0')}
                              </span>
                              <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[var(--ink)] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-fast shrink-0" />
                            </div>

                            <div className="space-y-1.5 min-w-0">
                              <h2 className="font-display text-[18px] font-semibold text-[var(--ink)] leading-[var(--leading-title)] tracking-[var(--tracking-heading)] break-words">
                                {dom.name}
                              </h2>
                              <p className="text-[13px] text-[var(--ink-secondary)] leading-[var(--leading-compact)] line-clamp-2 break-words">
                                {dom.description}
                              </p>
                            </div>

                            {dom.problemStatements[0] && (
                              <p className="text-[12px] text-[var(--ink-muted)] leading-[1.45] line-clamp-2 pt-0.5">
                                {dom.problemStatements[0]}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mx-2.5 pt-3 pb-1.5 border-t border-[var(--line-subtle)] flex items-center justify-between gap-2 text-[12px] text-[var(--ink-muted)]">
                          <span className="font-mono tabular-nums">
                            {domSubjects.length}
                            {locale === 'zh' ? '个技能' : ` ${t.domains.skillsCountLabel}`}
                            <span className="mx-1.5 text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            {domArtCount}
                            {locale === 'zh' ? '份成果' : ` ${t.domains.artifactsCountLabel}`}
                          </span>
                          <span className="font-medium text-[var(--ink-secondary)] group-hover:text-[var(--accent)] transition-fast whitespace-nowrap">
                            {locale === 'zh' ? '进入领域' : 'Open'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Balanced Full-Width Horizontal New Domain Invitation Bar */}
                <button
                  type="button"
                  onClick={() => setShowNewDomain(true)}
                  className="group w-full text-left rounded-[var(--radius-card)] px-5 py-3.5 border border-dashed border-[var(--line-strong)] hover:border-[#2563EB]/45 bg-white/45 hover:bg-white/85 backdrop-blur-sm transition-fast flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-8 h-8 rounded-[var(--radius-control)] bg-slate-900/[0.045] group-hover:bg-[var(--accent-soft)] flex items-center justify-center transition-fast shrink-0">
                      <Plus className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--accent)] transition-fast" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-[14px] font-semibold text-[var(--ink)] transition-fast">
                        {t.actions.newDomain}
                      </div>
                      <p className="text-xs text-[var(--ink-muted)] truncate">
                        {t.ui.newDomainCardHint}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-secondary)] group-hover:text-[var(--accent)] transition-fast whitespace-nowrap shrink-0">
                    <span>{locale === 'zh' ? '创建新领域' : 'Create atlas'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-fast" />
                  </span>
                </button>
              </div>
            )}

            {filteredDomains.length > pageSize && (
              <div className="surface-card rounded-xl overflow-hidden">
                <PaginationBar
                  page={safePage}
                  pageSize={pageSize}
                  totalItems={filteredDomains.length}
                  onPageChange={setPage}
                />
              </div>
            )}

            {/* Unassigned Standalone Skills Triage Shelf */}
            {unassignedSubjects.length > 0 && (
              <section className="pt-8 border-t border-slate-900/[0.08] space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-slate-950">
                      {locale === 'zh' ? '待归类的独立技能' : 'Unassigned Standalone Skills'}
                      <span className="font-mono text-xs tabular-nums font-normal text-slate-400 ml-2">
                        {unassignedSubjects.length}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {locale === 'zh'
                        ? '这些技能已独立导入分析，可直接归属至某个领域以便集中治理。'
                        : 'Imported outside a domain context. Associate them with a domain anytime.'}
                    </p>
                  </div>
                </div>

                <div className="surface-card rounded-2xl divide-y divide-slate-900/[0.06] overflow-hidden">
                  {unassignedSubjects.map((bundle) => (
                    <div
                      key={bundle.subject.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-fast"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenSubject(bundle.subject.id)}
                        className="text-left min-w-0 flex-1 group"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FolderGit2 className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#2563EB] shrink-0 transition-fast" />
                          <span className="text-sm font-semibold text-slate-950 group-hover:text-[#2563EB] truncate transition-fast">
                            {bundle.subject.name}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400 shrink-0">
                            {bundle.latestVersion?.versionLabel ?? 'v1.0.0'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 truncate pl-[22px]">
                          {bundle.subject.description}
                        </p>
                      </button>

                      {domains.length > 0 && (
                        <select
                          disabled={busy}
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) {
                              void handleQuickAssignDomain(bundle.subject.id, e.target.value);
                            }
                          }}
                          className="text-xs bg-white border border-slate-900/[0.1] rounded-lg px-3 py-1.5 text-slate-700 focus:outline-none focus:border-[#2563EB] shrink-0 disabled:opacity-50"
                        >
                          <option value="">
                            {locale === 'zh' ? '归类至领域…' : 'Assign to domain…'}
                          </option>
                          {domains.map((dom) => (
                            <option key={dom.id} value={dom.id}>
                              {dom.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>

      {/* Create Domain Modal */}
      {showNewDomain && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] animate-backdrop"
            onClick={() => setShowNewDomain(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 bg-white/95 backdrop-blur-xl border border-slate-900/10 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl animate-modal"
          >
            <div className="px-6 py-4 border-b border-slate-900/[0.07] flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-950">
                {t.domains.modalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowNewDomain(false)}
                aria-label={t.actions.close}
                className="p-1.5 text-slate-400 hover:text-slate-950 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateDomain} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.domains.fieldName}
                </label>
                <input
                  required
                  type="text"
                  value={newDomainName}
                  onChange={(e) => setNewDomainName(e.target.value)}
                  placeholder="API Security & Contract Governance"
                  className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.domains.fieldDesc}
                </label>
                <input
                  type="text"
                  value={newDomainDesc}
                  onChange={(e) => setNewDomainDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.domains.fieldProblems}
                </label>
                <p className="text-[11px] text-slate-500 mb-1.5">
                  {t.domains.fieldProblemsHint}
                </p>
                <textarea
                  rows={4}
                  value={newDomainProblems}
                  onChange={(e) => setNewDomainProblems(e.target.value)}
                  placeholder="Validate request payloads cleanly&#10;Enforce auth middleware before DB mutations"
                  className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewDomain(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-900/[0.1] rounded-lg hover:bg-slate-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creatingDomain}
                  className="px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-50"
                >
                  {creatingDomain ? t.domains.creating : t.actions.newDomain}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Skill Directly Into Selected Domain */}
      {showImportSkill && selectedDomain && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] animate-backdrop"
            onClick={() => setShowImportSkill(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 bg-white/95 backdrop-blur-xl border border-slate-900/10 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl animate-modal"
          >
            <div className="px-6 py-4 border-b border-slate-900/[0.07] flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-950">
                  {t.subjects.importModalTitle}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{selectedDomain.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportSkill(false)}
                aria-label={t.actions.close}
                className="p-1.5 text-slate-400 hover:text-slate-950 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleImportSkillIntoDomain} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.subjects.fieldName}
                  </label>
                  <input
                    required
                    type="text"
                    value={importName}
                    onChange={(e) => setImportName(e.target.value)}
                    placeholder="api-boundary-guard"
                    className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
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
              </div>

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
                  onClick={() => setShowImportSkill(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-900/[0.1] rounded-lg hover:bg-slate-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-50"
                >
                  {busy ? t.subjects.importing : t.actions.saveSnapshot}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
