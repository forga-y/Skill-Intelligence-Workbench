import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Box,
  Compass,
  CornerDownLeft,
  Cpu,
  FolderGit2,
  Hammer,
  Layers,
  ListChecks,
  Plus,
  Search,
  Workflow,
  Wrench,
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import type { NavSection } from '../layouts/AppSidebarLayout';
import type { ArtifactDTO, DomainDTO, SubjectBundleDTO } from '../types/contracts';

interface CommandItem {
  id: string;
  group: string;
  label: string;
  meta?: string;
  Icon: typeof Compass;
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  domains: DomainDTO[];
  subjects: SubjectBundleDTO[];
  artifacts: ArtifactDTO[];
  onNavigate: (section: NavSection) => void;
  onOpenDomain: (domainId: string) => void;
  onOpenSubject: (subjectId: string) => void;
  onOpenArtifact: (artifact: ArtifactDTO) => void;
  onOpenNewTask: () => void;
}

export function CommandPalette({
  open,
  onClose,
  domains,
  subjects,
  artifacts,
  onNavigate,
  onOpenDomain,
  onOpenSubject,
  onOpenArtifact,
  onOpenNewTask,
}: CommandPaletteProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const allItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      {
        id: 'action:new-task',
        group: t.palette.groupActions,
        label: t.actions.newTask,
        meta: t.launcher.subtitle,
        Icon: Plus,
        onSelect: () => {
          onClose();
          onOpenNewTask();
        },
      },
      {
        id: 'action:create-skill',
        group: t.palette.groupActions,
        label: t.createSkill.title,
        meta: t.createSkill.modeDraft,
        Icon: Hammer,
        onSelect: () => {
          onClose();
          onNavigate('create');
        },
      },
      {
        id: 'nav:domains',
        group: t.palette.groupNav,
        label: t.nav.domains,
        Icon: Compass,
        onSelect: () => {
          onClose();
          onNavigate('domains');
        },
      },
      {
        id: 'nav:subjects',
        group: t.palette.groupNav,
        label: t.nav.subjects,
        Icon: FolderGit2,
        onSelect: () => {
          onClose();
          onNavigate('subjects');
        },
      },
      {
        id: 'nav:archive',
        group: t.palette.groupNav,
        label: t.nav.archive,
        Icon: Box,
        onSelect: () => {
          onClose();
          onNavigate('archive');
        },
      },
      {
        id: 'nav:tasks',
        group: t.palette.groupNav,
        label: t.nav.tasks,
        Icon: ListChecks,
        onSelect: () => {
          onClose();
          onNavigate('tasks');
        },
      },
      {
        id: 'nav:workflows',
        group: t.palette.groupNav,
        label: t.nav.workflows,
        Icon: Workflow,
        onSelect: () => {
          onClose();
          onNavigate('workflows');
        },
      },
      {
        id: 'nav:capabilities',
        group: t.palette.groupNav,
        label: t.nav.capabilities,
        Icon: Cpu,
        onSelect: () => {
          onClose();
          onNavigate('capabilities');
        },
      },
      {
        id: 'nav:skills',
        group: t.palette.groupNav,
        label: t.nav.skills,
        Icon: Layers,
        onSelect: () => {
          onClose();
          onNavigate('skills');
        },
      },
      {
        id: 'nav:tools',
        group: t.palette.groupNav,
        label: t.nav.tools,
        Icon: Wrench,
        onSelect: () => {
          onClose();
          onNavigate('tools');
        },
      },
      {
        id: 'nav:telemetry',
        group: t.palette.groupNav,
        label: t.nav.telemetry,
        Icon: Activity,
        onSelect: () => {
          onClose();
          onNavigate('telemetry');
        },
      },
    ];

    for (const dom of domains) {
      items.push({
        id: `domain:${dom.id}`,
        group: t.palette.groupDomains,
        label: dom.name,
        meta: dom.slug,
        Icon: Compass,
        onSelect: () => {
          onClose();
          onOpenDomain(dom.id);
        },
      });
    }

    for (const bundle of subjects) {
      items.push({
        id: `subject:${bundle.subject.id}`,
        group: t.palette.groupSkills,
        label: bundle.subject.name,
        meta: bundle.latestVersion?.versionLabel,
        Icon: FolderGit2,
        onSelect: () => {
          onClose();
          onOpenSubject(bundle.subject.id);
        },
      });
    }

    for (const art of artifacts.slice(0, 12)) {
      items.push({
        id: `artifact:${art.id}`,
        group: t.palette.groupArtifacts,
        label: art.name,
        meta: `${art.type} · v${art.version}`,
        Icon: Box,
        onSelect: () => {
          onClose();
          onOpenArtifact(art);
        },
      });
    }

    return items;
  }, [
    artifacts,
    domains,
    onClose,
    onNavigate,
    onOpenArtifact,
    onOpenDomain,
    onOpenNewTask,
    onOpenSubject,
    subjects,
    t,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.meta?.toLowerCase().includes(q) ?? false) ||
        item.group.toLowerCase().includes(q),
    );
  }, [allItems, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, CommandItem[]>();
    for (const item of filtered) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0,
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered, onClose, open]);

  if (!open) return null;

  let runningIdx = 0;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[12vh] px-4">
      <div
        className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] animate-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.palette.triggerLabel}
        className="relative z-10 w-full max-w-xl bg-white/95 backdrop-blur-xl border border-slate-900/10 rounded-xl shadow-2xl overflow-hidden animate-modal"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-900/[0.07]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.palette.placeholder}
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-slate-400 border border-slate-200 rounded bg-slate-50">
            ESC
          </kbd>
        </div>

        <div className="max-h-[54vh] overflow-y-auto p-2 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {t.palette.noResults}
            </div>
          ) : (
            grouped.map(([groupName, groupItems]) => (
              <div key={groupName}>
                <div className="px-2.5 py-1.5 text-[11px] font-medium text-slate-400">
                  {groupName}
                </div>
                <div className="space-y-0.5">
                  {groupItems.map((item) => {
                    const currentIdx = runningIdx++;
                    const isActive = currentIdx === activeIndex;
                    const { Icon } = item;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(currentIdx)}
                        onClick={item.onSelect}
                        className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-fast ${
                          isActive
                            ? 'bg-slate-900/[0.05] text-slate-950'
                            : 'text-slate-700 hover:bg-slate-900/[0.03]'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-[#2563EB]' : 'text-slate-400'
                            }`}
                          />
                          <span className="text-sm font-medium truncate">
                            {item.label}
                          </span>
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          {item.meta && (
                            <span className="text-[11px] font-mono text-slate-400 truncate max-w-[160px] hidden sm:inline">
                              {item.meta}
                            </span>
                          )}
                          {isActive && (
                            <CornerDownLeft className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-900/[0.06] bg-slate-50/70 flex items-center gap-4 text-[11px] text-slate-400 font-mono">
          <span>↑↓ {t.palette.hintNavigate}</span>
          <span>↵ {t.palette.hintSelect}</span>
          <span>esc {t.palette.hintClose}</span>
        </div>
      </div>
    </div>
  );
}
