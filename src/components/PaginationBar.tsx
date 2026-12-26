import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  compact?: boolean;
}

export function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  compact = false,
}: PaginationBarProps) {
  const { locale } = useI18n();
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.06] bg-white/60 shrink-0 ${
        compact ? 'px-4 py-2.5' : 'px-5 py-3'
      }`}
    >
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span className="font-mono tabular-nums">
          {locale === 'zh'
            ? `第 ${startIdx}–${endIdx} 条 · 共 ${totalItems} 条`
            : `${startIdx}–${endIdx} of ${totalItems}`}
        </span>

        {onPageSizeChange && !compact && (
          <label className="inline-flex items-center gap-1.5">
            <span>{locale === 'zh' ? '每页' : 'Rows'}</span>
            <select
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="px-2 py-1 text-xs font-mono bg-white border border-slate-900/[0.1] rounded-md text-slate-700 focus:outline-none focus:border-[#2563EB]"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label={locale === 'zh' ? '上一页' : 'Previous page'}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-md hover:bg-slate-50 transition-fast disabled:opacity-40 disabled:pointer-events-none"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          {!compact && <span>{locale === 'zh' ? '上一页' : 'Prev'}</span>}
        </button>

        <span className="px-2 text-xs font-mono tabular-nums text-slate-600">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label={locale === 'zh' ? '下一页' : 'Next page'}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.1] rounded-md hover:bg-slate-50 transition-fast disabled:opacity-40 disabled:pointer-events-none"
        >
          {!compact && <span>{locale === 'zh' ? '下一页' : 'Next'}</span>}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
