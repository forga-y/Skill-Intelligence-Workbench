import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Plus,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { PaginationBar } from '../components/PaginationBar';
import { SlideOverDrawer } from '../components/SlideOverDrawer';
import { useI18n } from '../i18n/LanguageContext';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../lib/telemetry';
import type { LoadedSkillPackageDTO } from '../types/contracts';

interface SkillsPageProps {
  skills: LoadedSkillPackageDTO[];
  initialInspectSkillId?: string | null;
  onClearInitialInspectSkill?: () => void;
  onRefreshSkills: () => Promise<void>;
}

export function SkillsPage({
  skills,
  initialInspectSkillId,
  onClearInitialInspectSkill,
  onRefreshSkills,
}: SkillsPageProps) {
  const { locale, t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [inspectedSkill, setInspectedSkill] = useState<LoadedSkillPackageDTO | null>(
    null,
  );
  const [reloading, setReloading] = useState(false);
  const [showRegister, setShowRegister] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [skillId, setSkillId] = useState('');
  const [version, setVersion] = useState('1.0.0');
  const [domain, setDomain] = useState('skill-research');
  const [description, setDescription] = useState('');
  const [allowedToolsText, setAllowedToolsText] = useState(
    'repo.snapshot.read, markdown.ast.parse',
  );
  const [bodyMarkdown, setBodyMarkdown] = useState(`# Custom Research Skill

## 1. Objective
- Inspect package layout and contract boundaries.

## 2. Output Contract
- Emit structured findings separating facts from inferences.`);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!initialInspectSkillId || skills.length === 0) return;
    const match = skills.find(
      (s) => s.skillId === initialInspectSkillId || s.name === initialInspectSkillId,
    );
    if (match) {
      setInspectedSkill(match);
      onClearInitialInspectSkill?.();
    }
  }, [initialInspectSkillId, skills, onClearInitialInspectSkill]);

  useEffect(() => {
    if (!showRegister) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowRegister(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showRegister]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.skillId.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q),
    );
  }, [skills, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleReload = async () => {
    setReloading(true);
    setErrorMsg(null);
    try {
      await apiClient.reloadSkills();
      trackEvent('governance.skills.reload', 'governance');
      await onRefreshSkills();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reload failed');
    } finally {
      setReloading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const allowedTools = allowedToolsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const { skill } = await apiClient.registerSkill({
        skillId: skillId.trim(),
        version: version.trim() || '1.0.0',
        domain: domain.trim() || 'skill-research',
        description: description.trim() || 'Registered Skill package',
        allowedTools,
        bodyMarkdown,
      });
      trackEvent('governance.skills.register', 'governance', {
        skillId: skill.skillId,
      });
      await onRefreshSkills();
      setShowRegister(false);
      setSkillId('');
      setDescription('');
      setInspectedSkill(skill);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 py-6 lg:py-8 space-y-7 animate-enter">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="text-xs font-mono tabular-nums text-slate-500">
              {skills.length} {locale === 'zh' ? '个磁盘技能包' : 'disk packages'}
            </div>
            <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
              {t.nav.skills}
            </h1>
            <p className="text-[15px] text-slate-600 leading-relaxed">
              {t.governance.skillsDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.governance.searchSkills}
                className="w-full pl-9 pr-3 py-2 text-xs bg-white/85 border border-slate-900/[0.1] rounded-lg focus:outline-none focus:border-[#2563EB] focus:bg-white transition-fast"
              />
            </div>

            <button
              type="button"
              disabled={reloading}
              onClick={handleReload}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${reloading ? 'animate-spin' : ''}`} />
              <span>{t.actions.reloadDisk}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRegister(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-fast whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.actions.registerSkill}</span>
            </button>
          </div>
        </header>

        {errorMsg && (
          <div className="px-4 py-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl">
            {errorMsg}
          </div>
        )}

        {paginated.length === 0 ? (
          <div className="py-16 text-center rounded-2xl border border-dashed border-slate-900/[0.14] text-sm text-slate-500">
            {t.subjects.noResults}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginated.map((skill, idx) => (
              <button
                key={skill.skillId}
                type="button"
                onClick={() => {
                  setInspectedSkill(skill);
                  trackEvent('governance.skills.inspect', 'governance', {
                    skillId: skill.skillId,
                  });
                }}
                style={{ animationDelay: `${Math.min(idx * 35, 200)}ms` }}
                className="group text-left surface-card-interactive rounded-2xl p-5 flex flex-col justify-between gap-4 min-w-0 animate-enter"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                    <span className="truncate">
                      {skill.domain} · v{skill.version}
                    </span>
                    <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-slate-950 transition-fast shrink-0" />
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-950 truncate">
                    {skill.name}
                  </h2>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {skill.description}
                  </p>
                  {skill.hasUntrustedScripts && (
                    <p className="inline-flex items-center gap-1.5 text-xs text-amber-700 pt-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.governance.untrustedWarning}</span>
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-900/[0.06] flex items-center justify-between gap-3 text-[11px] font-mono text-slate-500 min-w-0">
                  <span className="truncate">{skill.sourcePath}</span>
                  <span className="shrink-0 tabular-nums">
                    {skill.resources.length} files
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}

        {filtered.length > pageSize && (
          <div className="surface-card rounded-xl overflow-hidden">
            <PaginationBar
              page={safePage}
              pageSize={pageSize}
              totalItems={filtered.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        )}
      </div>

      <SlideOverDrawer
        open={Boolean(inspectedSkill)}
        onClose={() => setInspectedSkill(null)}
        eyebrow={
          inspectedSkill
            ? `${inspectedSkill.domain} · v${inspectedSkill.version}`
            : undefined
        }
        title={inspectedSkill?.name ?? ''}
        subtitle={inspectedSkill?.description}
      >
        {inspectedSkill && (
          <div className="space-y-6">
            <dl className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-900/[0.07] text-xs">
              <div>
                <dt className="text-slate-400">Skill ID</dt>
                <dd className="font-mono text-slate-900 mt-1">{inspectedSkill.skillId}</dd>
              </div>
              <div>
                <dt className="text-slate-400">SHA-256</dt>
                <dd className="font-mono text-slate-900 mt-1">{inspectedSkill.checksum}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-400">Allowed Tools</dt>
                <dd className="font-mono text-[#2563EB] mt-1">
                  {inspectedSkill.allowedTools.length > 0
                    ? inspectedSkill.allowedTools.join(' · ')
                    : '—'}
                </dd>
              </div>
            </dl>

            <section>
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {t.governance.resourcesLabel}
              </h3>
              <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.08] rounded-xl">
                {inspectedSkill.resources.map((res) => (
                  <div
                    key={res.relativePath}
                    className="px-4 py-2.5 flex items-center justify-between text-xs font-mono"
                  >
                    <span className="text-slate-900">{res.relativePath}</span>
                    <span className="text-slate-500 tabular-nums">
                      {res.kind} · {res.sizeBytes} B
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">SKILL.md</h3>
              <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-xl overflow-x-auto leading-relaxed">
                {inspectedSkill.markdownContent}
              </pre>
            </section>
          </div>
        )}
      </SlideOverDrawer>

      {showRegister && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] animate-backdrop"
            onClick={() => setShowRegister(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 bg-white/95 backdrop-blur-xl border border-slate-900/10 rounded-xl w-full max-w-2xl overflow-hidden shadow-2xl animate-modal"
          >
            <div className="px-6 py-4 border-b border-slate-900/[0.07] flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-950">
                {t.governance.skillModalTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowRegister(false)}
                aria-label={t.actions.close}
                className="p-1.5 text-slate-400 hover:text-slate-950 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRegister} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.governance.skillIdField}
                  </label>
                  <input
                    required
                    type="text"
                    value={skillId}
                    onChange={(e) => setSkillId(e.target.value)}
                    placeholder="security-boundary-audit"
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.subjects.fieldVersion}
                  </label>
                  <input
                    type="text"
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.governance.skillDomainField}
                  </label>
                  <input
                    type="text"
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.subjects.fieldDescription}
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.governance.skillToolsField}
                </label>
                <input
                  type="text"
                  value={allowedToolsText}
                  onChange={(e) => setAllowedToolsText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.governance.skillBodyField}
                </label>
                <textarea
                  required
                  rows={7}
                  value={bodyMarkdown}
                  onChange={(e) => setBodyMarkdown(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRegister(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-900/[0.1] rounded-lg hover:bg-slate-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] disabled:opacity-50"
                >
                  {t.actions.registerSkill}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
