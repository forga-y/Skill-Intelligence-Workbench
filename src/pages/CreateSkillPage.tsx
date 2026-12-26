import { useEffect, useState, type ReactNode } from 'react';
import { Box, Check, CheckCircle2, Compass, Copy, FileCode2, Hammer } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../lib/telemetry';
import type { ArtifactDTO, DomainDTO } from '../types/contracts';

interface CreateSkillPageProps {
  domains: DomainDTO[];
  artifacts: ArtifactDTO[];
  preselectedDomainId: string | null;
  preselectedArtifactId: string | null;
  onTaskCreated: (taskId: string) => void;
  onSkillRegistered: () => Promise<void>;
}

type AuthorMode = 'domain' | 'artifacts' | 'draft';

/**
 * Lightweight, safe React-JSX Markdown previewer (no dangerouslySetInnerHTML).
 */
function MarkdownPreview({ source }: { source: string }) {
  const lines = source.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul
        key={`${keyPrefix}-ul`}
        className="list-disc pl-5 space-y-1 text-sm text-slate-700 leading-relaxed"
      >
        {listItems.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>,
    );
    listItems = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flushList(`b-${idx}`);
      return;
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2));
      return;
    }
    flushList(`b-${idx}`);
    if (line.startsWith('### ')) {
      blocks.push(
        <h4
          key={idx}
          className="text-sm font-semibold text-slate-900 pt-2"
        >
          {line.slice(4)}
        </h4>,
      );
    } else if (line.startsWith('## ')) {
      blocks.push(
        <h3
          key={idx}
          className="font-display text-base font-semibold text-slate-950 pt-3 pb-1 border-b border-slate-900/[0.06]"
        >
          {line.slice(3)}
        </h3>,
      );
    } else if (line.startsWith('# ')) {
      blocks.push(
        <h2
          key={idx}
          className="font-display text-xl font-bold text-slate-950 tracking-tight"
        >
          {line.slice(2)}
        </h2>,
      );
    } else {
      blocks.push(
        <p key={idx} className="text-sm text-slate-700 leading-relaxed">
          {line}
        </p>,
      );
    }
  });
  flushList('end');

  return <div className="space-y-2.5">{blocks}</div>;
}

export function CreateSkillPage({
  domains,
  artifacts,
  preselectedDomainId,
  preselectedArtifactId,
  onTaskCreated,
  onSkillRegistered,
}: CreateSkillPageProps) {
  const { locale, t } = useI18n();
  const [mode, setMode] = useState<AuthorMode>(() => {
    if (preselectedArtifactId) return 'artifacts';
    return 'domain';
  });

  const [selectedDomainId, setSelectedDomainId] = useState<string>(
    preselectedDomainId ?? domains[0]?.id ?? '',
  );
  const [selectedArtifactIds, setSelectedArtifactIds] = useState<string[]>(
    preselectedArtifactId ? [preselectedArtifactId] : [],
  );
  const [targetName, setTargetName] = useState('custom-domain-skill');
  const [goal, setGoal] = useState(
    'Design a clean, portable SKILL.md package enforcing strict contracts and reusable operational guidance.',
  );

  const [draftDescription, setDraftDescription] = useState(
    'Portable custom skill authored in Skill Intelligence workbench.',
  );
  const [draftTools, setDraftTools] = useState('view_file, grep');
  const [draftMarkdown, setDraftMarkdown] = useState(`# Custom Domain Skill

## 1. Purpose & Scope
- Define explicit rules and decision invariants.

## 2. Verification Rules
- Enforce schema validation before persistence.
- Keep workflow orchestration outside declarative Skill files.`);

  const [launching, setLaunching] = useState(false);
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const draftLines = draftMarkdown.split('\n').length;
  const draftHeadings = draftMarkdown
    .split('\n')
    .filter((l) => /^#{1,3}\s+/.test(l.trim())).length;

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draftMarkdown);
      setCopiedDraft(true);
      window.setTimeout(() => setCopiedDraft(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  useEffect(() => {
    if (preselectedDomainId) {
      setSelectedDomainId(preselectedDomainId);
      if (!preselectedArtifactId) {
        setMode('domain');
      }
    }
  }, [preselectedDomainId, preselectedArtifactId]);

  useEffect(() => {
    if (preselectedArtifactId) {
      setMode('artifacts');
      setSelectedArtifactIds((prev) =>
        prev.includes(preselectedArtifactId) ? prev : [...prev, preselectedArtifactId],
      );
    }
  }, [preselectedArtifactId]);

  const activeDomain = domains.find((d) => d.id === selectedDomainId) ?? null;

  const toggleArtifact = (id: string) => {
    setSelectedArtifactIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleLaunchSynthesis = async (e: React.FormEvent) => {
    e.preventDefault();
    setLaunching(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const artifactIdsToUse = mode === 'artifacts' ? selectedArtifactIds : [];
      const { task } = await apiClient.createTask({
        title: `Create Skill: ${targetName.trim()}`,
        workflowId: 'skill.create.from_artifacts',
        subjectIds: [],
        inputArtifactIds: artifactIdsToUse,
        input: {
          targetName: targetName.trim(),
          goal: goal.trim(),
          domainName: activeDomain?.name ?? '',
          domainProblems: activeDomain?.problemStatements ?? [],
          inputArtifactIds: artifactIdsToUse,
        },
      });
      trackEvent('create_skill.workflow.launched', 'workflow', {
        mode,
        domainId: activeDomain?.id ?? null,
        artifactCount: artifactIdsToUse.length,
      });
      onTaskCreated(task.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Creation workflow launch failed');
    } finally {
      setLaunching(false);
    }
  };

  const handleSaveDirectSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    setLaunching(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const slug = targetName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      if (!slug) {
        throw new Error('Valid Skill slug is required');
      }
      await apiClient.registerSkill({
        skillId: slug,
        version: '1.0.0',
        domain: activeDomain?.slug || 'general',
        description: draftDescription.trim(),
        allowedTools: draftTools
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        bodyMarkdown: draftMarkdown,
      });
      trackEvent('create_skill.direct_saved', 'governance', { skillId: slug });
      await onSkillRegistered();
      setSuccessMsg(`${t.createSkill.draftSuccessMsg} (${slug})`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Skill');
    } finally {
      setLaunching(false);
    }
  };

  const modeCards: Array<{
    id: AuthorMode;
    title: string;
    desc: string;
    Icon: typeof Compass;
  }> = [
    {
      id: 'domain',
      title: t.createSkill.modeDomain,
      desc:
        locale === 'zh'
          ? '围绕领域核心问题让智能体合成规范包'
          : 'Synthesize a clean package directly from a Domain problem set',
      Icon: Compass,
    },
    {
      id: 'artifacts',
      title: t.createSkill.modeArtifacts,
      desc:
        locale === 'zh'
          ? '勾选已核验研究成果作为约束输入'
          : 'Ground generation in validated research artifacts',
      Icon: Box,
    },
    {
      id: 'draft',
      title: t.createSkill.modeDraft,
      desc:
        locale === 'zh'
          ? '左编右览实时撰写并直接写入 /skills'
          : 'Split-view editor with live preview saved straight to /skills',
      Icon: FileCode2,
    },
  ];

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div
        className={`mx-auto px-6 lg:px-10 py-8 lg:py-10 space-y-7 animate-enter ${
          mode === 'draft' ? 'max-w-7xl' : 'max-w-4xl'
        }`}
      >
        <header className="space-y-2">
          <h1 className="font-display text-3xl lg:text-[36px] font-bold tracking-tight text-slate-950 leading-[1.12]">
            {t.createSkill.title}
          </h1>
          <p className="text-[15px] text-slate-600 leading-relaxed max-w-2xl">
            {t.createSkill.subtitle}
          </p>
        </header>

        {/* 3 Mode Selection Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {modeCards.map(({ id, title, desc, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setMode(id);
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`text-left rounded-xl p-4 transition-fast border ${
                  active
                    ? 'bg-white border-[#2563EB]/50 shadow-[0_2px_12px_-2px_rgba(37,99,235,0.16)]'
                    : 'bg-white/70 border-slate-900/[0.08] hover:bg-white hover:border-slate-900/[0.15]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-2.5 ${
                    active ? 'text-[#2563EB]' : 'text-slate-400'
                  }`}
                />
                <div className="text-sm font-semibold text-slate-950">{title}</div>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{desc}</p>
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="px-4 py-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="px-4 py-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* GENUINE SPLIT VIEW: Editor | Live Markdown Preview */}
        {mode === 'draft' ? (
          <form onSubmit={handleSaveDirectSkill} className="space-y-5 animate-enter">
            <div className="surface-card rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.createSkill.targetName}
                </label>
                <input
                  required
                  type="text"
                  value={targetName}
                  onChange={(e) => setTargetName(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.createSkill.domainField}
                </label>
                <select
                  value={selectedDomainId}
                  onChange={(e) => setSelectedDomainId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="">{t.createSkill.noDomainOption}</option>
                  {domains.map((dom) => (
                    <option key={dom.id} value={dom.id}>
                      {dom.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.subjects.fieldDescription}
                </label>
                <input
                  required
                  type="text"
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.governance.skillToolsField}
                </label>
                <input
                  type="text"
                  value={draftTools}
                  onChange={(e) => setDraftTools(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              <div className="surface-card rounded-2xl overflow-hidden flex flex-col min-h-[440px]">
                <div className="px-5 py-3 border-b border-slate-900/[0.06] bg-slate-50/70 flex items-center justify-between gap-3">
                  <span className="text-xs font-mono text-slate-500">
                    {t.ui.markdownEditor}
                  </span>
                  <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-400">
                    <span>
                      {draftLines} {locale === 'zh' ? '行' : 'ln'} · {draftHeadings}{' '}
                      {locale === 'zh' ? '节' : 'sec'} · {draftMarkdown.length}{' '}
                      {locale === 'zh' ? '字符' : 'ch'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyDraft()}
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-[#2563EB] transition-fast"
                    >
                      {copiedDraft ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedDraft
                          ? locale === 'zh'
                            ? '已复制'
                            : 'Copied'
                          : locale === 'zh'
                            ? '复制'
                            : 'Copy'}
                      </span>
                    </button>
                  </div>
                </div>
                <textarea
                  required
                  value={draftMarkdown}
                  onChange={(e) => setDraftMarkdown(e.target.value)}
                  className="flex-1 w-full p-5 text-[13px] font-mono text-slate-900 leading-7 resize-none focus:outline-none bg-white"
                />
              </div>

              <div className="surface-card rounded-2xl overflow-hidden flex flex-col min-h-[440px]">
                <div className="px-5 py-3 border-b border-slate-900/[0.06] bg-slate-50/70 flex items-center justify-between gap-3 text-xs font-mono text-slate-500">
                  <span>{t.ui.livePreview}</span>
                  <span className="text-[11px] tabular-nums text-slate-400">
                    SKILL.md
                  </span>
                </div>
                <div className="flex-1 p-6 bg-white/85 overflow-y-auto">
                  <MarkdownPreview source={draftMarkdown} />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={launching}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] active:scale-[0.98] transition-fast whitespace-nowrap disabled:opacity-50"
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>{t.actions.saveToSkillLibrary}</span>
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={handleLaunchSynthesis}
            className="surface-card rounded-2xl p-6 lg:p-8 space-y-6 animate-enter"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.createSkill.targetName}
                </label>
                <input
                  required
                  type="text"
                  value={targetName}
                  onChange={(e) => setTargetName(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.createSkill.domainField}
                </label>
                <select
                  value={selectedDomainId}
                  onChange={(e) => setSelectedDomainId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="">{t.createSkill.noDomainOption}</option>
                  {domains.map((dom) => (
                    <option key={dom.id} value={dom.id}>
                      {dom.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeDomain && activeDomain.problemStatements.length > 0 && (
              <div className="pt-4 border-t border-slate-900/[0.06] space-y-2">
                <div className="text-xs font-medium text-slate-500">
                  {t.domains.problemsTitle} — {activeDomain.name}
                </div>
                <ul className="space-y-1 text-xs text-slate-700 leading-relaxed">
                  {activeDomain.problemStatements.map((prob, i) => (
                    <li key={i}>
                      <span className="font-mono text-slate-300 mr-2">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      {prob}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.createSkill.objective}
              </label>
              <textarea
                required
                rows={4}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                className="w-full px-3 py-2.5 text-xs border border-slate-900/[0.12] rounded-lg focus:outline-none focus:border-[#2563EB] leading-relaxed"
              />
            </div>

            {mode === 'artifacts' && (
              <div className="space-y-2.5">
                <span className="block text-xs font-medium text-slate-700">
                  {t.createSkill.sourceArtifacts}{' '}
                  <span className="font-mono tabular-nums text-slate-400">
                    ({selectedArtifactIds.length})
                  </span>
                </span>
                {artifacts.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">{t.createSkill.noArtifactsHint}</p>
                ) : (
                  <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.08] rounded-xl max-h-64 overflow-y-auto">
                    {artifacts.map((art) => {
                      const checked = selectedArtifactIds.includes(art.id);
                      return (
                        <label
                          key={art.id}
                          className={`flex items-center justify-between gap-3 px-4 py-3 cursor-pointer transition-fast ${
                            checked ? 'bg-[#2563EB]/[0.04]' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleArtifact(art.id)}
                              className="w-4 h-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
                            />
                            <span className="text-xs font-medium text-slate-900 truncate">
                              {art.name}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 shrink-0">
                            {art.type} · v{art.version}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.07]">
              <span className="text-xs text-slate-500">{t.createSkill.authorHint}</span>
              <button
                type="submit"
                disabled={launching}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-[#1D4ED8] active:scale-[0.98] transition-fast whitespace-nowrap disabled:opacity-50"
              >
                <Hammer className="w-3.5 h-3.5" />
                <span>{t.actions.startCreation}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
