import { useEffect, useState } from 'react';
import { ArrowRight, Play, X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { apiClient } from '../lib/apiClient';
import { trackEvent } from '../lib/telemetry';
import type { CapabilityDefinitionDTO, SubjectBundleDTO } from '../types/contracts';

export type LaunchIntent = 'research' | 'structure' | 'validate' | 'create';

interface NewTaskModalProps {
  open: boolean;
  onClose: () => void;
  subjects: SubjectBundleDTO[];
  capabilities: CapabilityDefinitionDTO[];
  initialIntent?: LaunchIntent;
  onTaskCreated: (taskId: string) => void;
  onOpenCreateSkill: () => void;
}

export function NewTaskModal({
  open,
  onClose,
  subjects,
  capabilities,
  initialIntent,
  onTaskCreated,
  onOpenCreateSkill,
}: NewTaskModalProps) {
  const { t } = useI18n();
  const [intent, setIntent] = useState<LaunchIntent>(initialIntent ?? 'research');
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.subject.id ?? '');
  const [structureExecutor, setStructureExecutor] = useState<string>(
    'static-structure-analyzer',
  );
  const [launching, setLaunching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open && initialIntent) {
      setIntent(initialIntent);
    }
  }, [open, initialIntent]);

  useEffect(() => {
    if (!subjectId && subjects[0]?.subject.id) {
      setSubjectId(subjects[0].subject.id);
    }
  }, [subjects, subjectId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const effectiveSubjectId = subjectId || subjects[0]?.subject.id || '';
  const structureCap = capabilities.find(
    (c) => c.capabilityId === 'skill.structure.analyze',
  );

  const intents: Array<{ id: LaunchIntent; title: string; desc: string }> = [
    {
      id: 'research',
      title: t.launcher.intentResearch,
      desc: t.launcher.intentResearchDesc,
    },
    {
      id: 'structure',
      title: t.launcher.intentStructure,
      desc: t.launcher.intentStructureDesc,
    },
    {
      id: 'validate',
      title: t.launcher.intentValidate,
      desc: t.launcher.intentValidateDesc,
    },
    {
      id: 'create',
      title: t.launcher.intentCreate,
      desc: t.launcher.intentCreateDesc,
    },
  ];

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (intent === 'create') {
      trackEvent('launcher.redirect_create', 'workflow', { intent });
      onClose();
      onOpenCreateSkill();
      return;
    }

    const target = subjects.find((s) => s.subject.id === effectiveSubjectId);
    if (!target) return;

    const workflowMap = {
      research: 'skill.research.full',
      structure: 'skill.structure.only',
      validate: 'skill.evaluate.package',
    } as const;
    const workflowId = workflowMap[intent];
    const titlePrefix = intents.find((i) => i.id === intent)?.title ?? workflowId;

    setLaunching(true);
    setErrorMsg(null);
    try {
      const { task } = await apiClient.createTask({
        title: `${titlePrefix}: ${target.subject.name}`,
        workflowId,
        subjectIds: [target.subject.id],
        input: {
          subjectId: target.subject.id,
          subjectVersionId: target.latestVersion?.versionId,
        },
        executorOverrides:
          intent === 'research' || intent === 'structure'
            ? { 'skill.structure.analyze': structureExecutor }
            : undefined,
      });
      trackEvent('launcher.task.created', 'workflow', {
        workflowId,
        subjectId: target.subject.id,
      });
      onClose();
      onTaskCreated(task.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to launch task');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] animate-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.launcher.title}
        className="relative z-10 bg-white/95 backdrop-blur-xl border border-slate-900/10 rounded-xl w-full max-w-xl overflow-hidden shadow-2xl animate-modal"
      >
        <div className="px-6 py-5 border-b border-slate-900/[0.07] flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-950 tracking-tight">
              {t.launcher.title}
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {t.launcher.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.actions.close}
            className="p-1.5 text-slate-400 hover:text-slate-950 hover:bg-slate-900/[0.05] rounded-lg transition-fast"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleLaunch} className="p-6 space-y-5">
          {errorMsg && (
            <div className="px-3.5 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-2.5">
              {t.launcher.intentLabel}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {intents.map((item) => {
                const active = intent === item.id;
                return (
                  <label
                    key={item.id}
                    className={`flex items-start gap-2.5 p-3.5 rounded-lg cursor-pointer transition-fast border ${
                      active
                        ? 'bg-[#2563EB]/[0.05] border-[#2563EB]/40'
                        : 'bg-slate-50/60 border-slate-900/[0.07] hover:border-slate-900/[0.14]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="launch-intent"
                      checked={active}
                      onChange={() => setIntent(item.id)}
                      className="mt-0.5 text-[#2563EB] focus:ring-[#2563EB] shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{item.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {item.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {intent === 'create' ? (
            <div className="px-4 py-3 bg-slate-50 border border-slate-900/[0.07] rounded-lg text-xs text-slate-600 leading-relaxed">
              {t.launcher.openCreateHint}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.launcher.subjectField}
                </label>
                <select
                  value={effectiveSubjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-900/[0.12] rounded-lg text-slate-900 focus:outline-none focus:border-[#2563EB]"
                >
                  {subjects.map((s) => (
                    <option key={s.subject.id} value={s.subject.id}>
                      {s.subject.name} ({s.latestVersion?.versionLabel})
                    </option>
                  ))}
                </select>
              </div>

              {(intent === 'research' || intent === 'structure') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {t.launcher.executorField}
                  </label>
                  <select
                    value={structureExecutor}
                    onChange={(e) => setStructureExecutor(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-900/[0.12] rounded-lg text-slate-900 focus:outline-none focus:border-[#2563EB]"
                  >
                    {(structureCap?.implementations ?? []).map((impl) => (
                      <option key={impl.executorId} value={impl.executorId}>
                        {impl.label} ({impl.executorType})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-900/[0.07]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-lg hover:bg-slate-50 transition-fast whitespace-nowrap"
            >
              {t.actions.cancel}
            </button>
            <button
              type="submit"
              disabled={launching || (intent !== 'create' && !effectiveSubjectId)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#0F172A] text-white rounded-lg hover:bg-[#1E293B] transition-fast whitespace-nowrap disabled:opacity-50"
            >
              {intent === 'create' ? (
                <ArrowRight className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{launching ? t.launcher.launching : t.actions.launchTask}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
