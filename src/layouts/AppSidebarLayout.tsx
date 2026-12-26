import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  Box,
  ChevronDown,
  Compass,
  Cpu,
  FolderGit2,
  Hammer,
  Layers,
  ListChecks,
  Menu,
  Plus,
  Search,
  Workflow,
  Wrench,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

export type NavSection =
  | 'domains'
  | 'subjects'
  | 'archive'
  | 'create'
  | 'tasks'
  | 'workflows'
  | 'capabilities'
  | 'skills'
  | 'tools'
  | 'telemetry';

interface AppSidebarLayoutProps {
  section: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenNewTask: () => void;
  onOpenPalette: () => void;
  domainCount: number;
  pendingReviewCount: number;
  subjectCount: number;
  artifactCount: number;
  workflowCount: number;
  capabilityCount: number;
  skillCount: number;
  toolCount: number;
  children: ReactNode;
}

function BrandMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="var(--palette-mineral-900)" />
      <path
        d="M7.5 12L10.75 8.75L13.25 11.25L16.5 8"
        stroke="#60A5FA"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.5" cy="15.5" r="2" fill="#FFFFFF" />
      <path
        d="M7.5 15.5H12"
        stroke="#94A3B8"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AppSidebarLayout({
  section,
  onNavigate,
  onOpenNewTask,
  onOpenPalette,
  domainCount,
  pendingReviewCount,
  subjectCount,
  artifactCount,
  workflowCount,
  capabilityCount,
  skillCount,
  toolCount,
  children,
}: AppSidebarLayoutProps) {
  const { locale, setLocale, t } = useI18n();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const engineMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!engineMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (engineMenuRef.current && !engineMenuRef.current.contains(e.target as Node)) {
        setEngineMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setEngineMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [engineMenuOpen]);

  useEffect(() => {
    setEngineMenuOpen(false);
    setMobileNavOpen(false);
  }, [section]);

  const workspaceItems: Array<{
    id: NavSection;
    shortLabel: string;
    label: string;
    Icon: typeof Compass;
    count?: number;
  }> = [
    {
      id: 'domains',
      shortLabel: locale === 'zh' ? '领域' : 'Domains',
      label: t.nav.domains,
      Icon: Compass,
      count: domainCount,
    },
    {
      id: 'subjects',
      shortLabel: locale === 'zh' ? '技能分析' : 'Analysis',
      label: t.nav.subjects,
      Icon: FolderGit2,
      count: subjectCount,
    },
    {
      id: 'archive',
      shortLabel: locale === 'zh' ? '成果' : 'Artifacts',
      label: t.nav.archive,
      Icon: Box,
      count: artifactCount,
    },
    {
      id: 'create',
      shortLabel: locale === 'zh' ? '构建' : 'Author',
      label: t.nav.create,
      Icon: Hammer,
    },
    {
      id: 'tasks',
      shortLabel: locale === 'zh' ? '任务' : 'Tasks',
      label: t.nav.tasks,
      Icon: ListChecks,
      count: pendingReviewCount > 0 ? pendingReviewCount : undefined,
    },
  ];

  const engineItems: Array<{
    id: NavSection;
    label: string;
    hint: string;
    Icon: typeof Cpu;
    count?: number;
  }> = [
    {
      id: 'workflows',
      label: t.nav.workflows,
      hint: locale === 'zh' ? 'DAG 编排与节点依赖视图' : 'Versioned DAG orchestration',
      Icon: Workflow,
      count: workflowCount,
    },
    {
      id: 'capabilities',
      label: t.nav.capabilities,
      hint: locale === 'zh' ? '可复用原子能力分类目录' : 'Reusable capability taxonomy',
      Icon: Cpu,
      count: capabilityCount,
    },
    {
      id: 'skills',
      label: t.nav.skills,
      hint: locale === 'zh' ? '本地技能包与清单审查' : 'Installed SKILL.md registry',
      Icon: Layers,
      count: skillCount,
    },
    {
      id: 'tools',
      label: t.nav.tools,
      hint: locale === 'zh' ? '受控工具契约与调用边界' : 'Registered tool contracts',
      Icon: Wrench,
      count: toolCount,
    },
    {
      id: 'telemetry',
      label: t.nav.telemetry,
      hint: locale === 'zh' ? '执行追踪、耗时与审计事件' : 'Traces, latency & audit ledger',
      Icon: Activity,
    },
  ];

  const activeEngineItem = engineItems.find((item) => item.id === section);
  const isEngineActive = Boolean(activeEngineItem);

  const renderMobileGroup = (
    title: string,
    items: Array<{
      id: NavSection;
      label: string;
      Icon: typeof Compass;
      count?: number;
    }>,
  ) => (
    <div>
      <div className="px-3 mb-2 text-[11px] font-medium text-slate-400 tracking-wide">
        {title}
      </div>
      <div className="space-y-0.5">
        {items.map(({ id, label, Icon, count }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onNavigate(id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-fast whitespace-nowrap ${
                active
                  ? 'bg-slate-900/[0.06] text-[var(--ink)] font-semibold'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-slate-900/[0.04]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-[15px] h-[15px] shrink-0 ${
                    active ? 'text-[var(--accent)]' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{label}</span>
              </span>
              {typeof count === 'number' && (
                <span
                  className={`text-[11px] font-mono tabular-nums shrink-0 ${
                    id === 'tasks' ? 'text-amber-600 font-semibold' : 'text-slate-400'
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="h-screen w-full overflow-hidden atelier-canvas flex flex-col">
      {/* Bespoke architectural SVG line-art background + quiet archival paper grain */}
      <div className="atelier-illustration" aria-hidden="true" />
      <div className="atelier-grain" aria-hidden="true" />

      {/* Floating Frosted Top Navigation Bar — Single Line, Three Quiet Zones */}
      <header className="relative z-[var(--z-topbar)] shrink-0 px-3 sm:px-6 lg:px-8 pt-3 pb-1.5">
        <div className="floating-nav max-w-[var(--container-max)] mx-auto h-[var(--topbar-height)] px-3.5 sm:px-4 rounded-[var(--radius-nav)] flex items-center justify-between gap-3">
          {/* Zone 1: Brand */}
          <div className="flex items-center gap-2 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="md:hidden p-1.5 text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] rounded-lg transition-fast"
              aria-label={locale === 'zh' ? '打开导航菜单' : 'Open navigation'}
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('domains')}
              className="inline-flex items-center gap-2.5 font-display text-[14.5px] font-semibold tracking-[var(--tracking-tight)] text-[var(--ink)] whitespace-nowrap shrink-0 hover:opacity-75 transition-fast"
            >
              <BrandMark />
              <span className="hidden sm:inline">{t.brand}</span>
              <span className="sm:hidden">SkillLab</span>
            </button>
          </div>

          {/* Zone 2: Clean Core Links + Engine Governance Popover (no nested floating boxes) */}
          <nav
            aria-label={locale === 'zh' ? '主导航' : 'Primary navigation'}
            className="hidden md:flex items-center gap-1 min-w-0"
          >
            {workspaceItems.map(({ id, shortLabel, count }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-control)] text-[13px] whitespace-nowrap shrink-0 transition-fast ${
                    active
                      ? 'text-[var(--ink)] font-semibold bg-slate-900/[0.055]'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-slate-900/[0.035]'
                  }`}
                >
                  <span>{shortLabel}</span>
                  {id === 'tasks' && typeof count === 'number' && count > 0 && (
                    <span className="font-mono text-[10px] tabular-nums font-semibold text-amber-600 leading-none">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}

            <span
              aria-hidden="true"
              className="w-px h-3.5 bg-slate-900/[0.12] mx-1.5 shrink-0"
            />

            {/* Engine Governance Dropdown Trigger */}
            <div className="relative" ref={engineMenuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={engineMenuOpen}
                onClick={() => setEngineMenuOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[var(--radius-control)] text-[13px] whitespace-nowrap shrink-0 transition-fast ${
                  isEngineActive || engineMenuOpen
                    ? 'text-[var(--ink)] font-semibold bg-slate-900/[0.055]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-slate-900/[0.035]'
                }`}
              >
                {isEngineActive && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {activeEngineItem
                    ? locale === 'zh'
                      ? activeEngineItem.id === 'skills'
                        ? '技能库'
                        : activeEngineItem.label
                      : activeEngineItem.label
                    : locale === 'zh'
                      ? '引擎'
                      : 'Engine'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[var(--ink-muted)] transition-transform duration-200 ${
                    engineMenuOpen ? 'rotate-180 text-[var(--ink)]' : ''
                  }`}
                />
              </button>

              {engineMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 lg:left-1/2 lg:-translate-x-1/2 top-[calc(100%+10px)] w-[300px] rounded-2xl bg-white/96 backdrop-blur-2xl border border-[var(--line)] shadow-[var(--shadow-popover)] p-2 animate-modal z-[var(--z-popover)]"
                >
                  <div className="px-3 pt-1.5 pb-2 flex items-center justify-between border-b border-[var(--line-subtle)] mb-1">
                    <span className="text-[11px] font-medium text-[var(--ink-faint)] tracking-wide">
                      {t.groups.engine}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--ink-faint)] tabular-nums">
                      {engineItems.length} modules
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {engineItems.map(({ id, label, hint, Icon, count }) => {
                      const active = section === id;
                      return (
                        <button
                          key={id}
                          role="menuitem"
                          type="button"
                          onClick={() => {
                            onNavigate(id);
                            setEngineMenuOpen(false);
                          }}
                          className={`w-full text-left flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl transition-fast ${
                            active
                              ? 'bg-[var(--accent-soft)] text-[var(--ink)]'
                              : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 mt-0.5 shrink-0 ${
                                active ? 'text-[var(--accent)]' : 'text-[var(--ink-faint)]'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium leading-tight truncate text-[var(--ink)]">
                                {label}
                              </div>
                              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate">
                                {hint}
                              </div>
                            </div>
                          </div>
                          {typeof count === 'number' && (
                            <span
                              className={`text-[11px] font-mono tabular-nums shrink-0 ${
                                active
                                  ? 'text-[var(--accent)] font-semibold'
                                  : 'text-[var(--ink-faint)]'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </nav>

          {/* Zone 3: Calm Utility Controls + Single Primary Action */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenPalette}
              title={t.palette.triggerLabel}
              aria-label={t.palette.triggerLabel}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] rounded-[var(--radius-control)] transition-fast whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <kbd className="hidden sm:inline-flex items-center text-[11px] font-mono text-[var(--ink-muted)] leading-none">
                ⌘K
              </kbd>
            </button>

            <div
              className="hidden sm:inline-flex items-center gap-1 text-[11px] shrink-0 px-1"
              role="group"
              aria-label="Language"
            >
              <button
                type="button"
                onClick={() => setLocale('zh')}
                className={`px-1 py-0.5 rounded transition-fast whitespace-nowrap ${
                  locale === 'zh'
                    ? 'text-[var(--ink)] font-semibold'
                    : 'text-[var(--ink-faint)] hover:text-[var(--ink)]'
                }`}
              >
                中
              </button>
              <span className="text-slate-300 select-none" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-1 py-0.5 rounded transition-fast whitespace-nowrap ${
                  locale === 'en'
                    ? 'text-[var(--ink)] font-semibold'
                    : 'text-[var(--ink-faint)] hover:text-[var(--ink)]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenNewTask}
              className="inline-flex items-center gap-1.5 h-8 px-3 sm:px-3.5 text-xs font-medium bg-[var(--palette-mineral-900)] text-[var(--ink-inverse)] rounded-[var(--radius-control)] hover:bg-[var(--palette-mineral-800)] active:scale-[0.98] transition-fast whitespace-nowrap shrink-0 shadow-[var(--shadow-primary-btn)]"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{t.actions.newTask}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-[var(--z-overlay)] md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/30 backdrop-blur-[2px] animate-backdrop"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 bg-white/96 backdrop-blur-xl h-full flex flex-col border-r border-[var(--line)] shadow-2xl animate-enter">
            <div className="h-14 px-5 border-b border-[var(--line-subtle)] flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display text-sm font-semibold text-[var(--ink)]">
                <BrandMark />
                <span>{t.brand}</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label={t.actions.close}
                className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
              {renderMobileGroup(t.groups.workspace, workspaceItems)}
              {renderMobileGroup(t.groups.engine, engineItems)}
            </div>
            <div className="px-4 py-3.5 border-t border-[var(--line-subtle)] flex items-center justify-between gap-2 shrink-0">
              <span className="text-xs text-[var(--ink-muted)] truncate">
                {t.utility.workspaceName}
              </span>
              <div className="inline-flex items-center gap-1.5 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setLocale('zh')}
                  className={
                    locale === 'zh'
                      ? 'text-[var(--ink)] font-semibold'
                      : 'text-[var(--ink-faint)]'
                  }
                >
                  中文
                </button>
                <span className="text-slate-300">/</span>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={
                    locale === 'en'
                      ? 'text-[var(--ink)] font-semibold'
                      : 'text-[var(--ink-faint)]'
                  }
                >
                  EN
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Full-Width Scrollable Content Canvas */}
      <main className="relative z-[var(--z-content)] flex-1 min-h-0 overflow-hidden flex flex-col">
        {children}
      </main>
    </div>
  );
}
