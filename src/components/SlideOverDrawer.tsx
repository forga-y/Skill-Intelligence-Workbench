import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface SlideOverDrawerProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}

export function SlideOverDrawer({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  headerRight,
  children,
}: SlideOverDrawerProps) {
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/28 backdrop-blur-[2px] animate-backdrop"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative z-10 w-full max-w-2xl bg-white/97 backdrop-blur-xl border-l border-slate-900/[0.08] h-full flex flex-col shadow-2xl animate-drawer"
      >
        <div className="px-6 py-5 border-b border-slate-900/[0.07] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-xs font-mono text-slate-500 mb-1 truncate">{eyebrow}</p>
            )}
            <h2 className="font-display text-xl font-semibold text-slate-950 tracking-tight leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label={t.actions.close}
              className="p-2 text-slate-500 hover:text-slate-950 hover:bg-slate-900/[0.05] rounded-lg transition-fast"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
      </aside>
    </div>
  );
}
