import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

type PagerProps = {
  /** From 0. */
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
};

const BUTTON =
  'inline-flex h-10 w-10 items-center justify-center rounded-full text-ink ring-1 ring-line transition hover:bg-brand-500/10 disabled:opacity-40 disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400';

/** "11–20 of 134" with arrows under a long admin list; hidden while everything fits on one page. */
export function Pager({ page, pageSize, total, onChange }: PagerProps) {
  const { t } = useTranslation();
  if (total <= pageSize) return null;
  const from = page * pageSize + 1;
  const to = Math.min(total, from + pageSize - 1);
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-xs text-muted tabular-nums" aria-live="polite">
        {t('admin.pager.range', { from, to, total })}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className={BUTTON}
          aria-label={t('admin.pager.prev')}
          disabled={page === 0}
          onClick={() => onChange(page - 1)}
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <button
          type="button"
          className={BUTTON}
          aria-label={t('admin.pager.next')}
          disabled={to >= total}
          onClick={() => onChange(page + 1)}
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
