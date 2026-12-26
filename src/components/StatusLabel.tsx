import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  PauseCircle,
  SkipForward,
  XCircle,
} from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import type { StepStatus, TaskStatus } from '../types/contracts';

type AnyStatus = TaskStatus | StepStatus | string;

const STATUS_STYLE: Record<
  string,
  { textClass: string; Icon: typeof CheckCircle2; spin?: boolean }
> = {
  COMPLETED: { textClass: 'text-emerald-700', Icon: CheckCircle2 },
  VALIDATED: { textClass: 'text-emerald-700', Icon: CheckCircle2 },
  PUBLISHED: { textClass: 'text-[#2563EB]', Icon: CheckCircle2 },
  RUNNING: { textClass: 'text-[#2563EB]', Icon: Loader2, spin: true },
  QUEUED: { textClass: 'text-slate-500', Icon: Clock },
  PENDING: { textClass: 'text-slate-400', Icon: Clock },
  WAITING_APPROVAL: { textClass: 'text-amber-700', Icon: PauseCircle },
  WAITING_INPUT: { textClass: 'text-amber-700', Icon: PauseCircle },
  FAILED: { textClass: 'text-red-600', Icon: AlertCircle },
  SKIPPED: { textClass: 'text-slate-400', Icon: SkipForward },
  CANCELLED: { textClass: 'text-slate-400', Icon: XCircle },
  DRAFT: { textClass: 'text-slate-500', Icon: Clock },
  SUPERSEDED: { textClass: 'text-slate-400', Icon: SkipForward },
};

export function StatusLabel({ status }: { status: AnyStatus }) {
  const { t } = useI18n();
  const cfg = STATUS_STYLE[status] ?? {
    textClass: 'text-slate-500',
    Icon: Clock,
  };
  const { Icon } = cfg;
  const label = t.status[status] ?? status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${cfg.textClass}`}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${cfg.spin ? 'animate-spin' : ''}`} />
      <span>{label}</span>
    </span>
  );
}
