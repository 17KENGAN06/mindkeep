import { Check, type LucideIcon } from 'lucide-react';

export type DaySummaryItem = {
  key: string;
  icon: LucideIcon;
  label: string;
  /** Main number, e.g. "1 240". */
  value: string;
  /** Goal or unit after the value, e.g. "/ 2 000 kcal". */
  sub: string;
  /** 0–100; null hides the bar (weight without a goal). */
  percent: number | null;
  done?: boolean;
  over?: boolean;
  /** Id of the card the tile scrolls to. */
  target: string;
};

/**
 * The selected day at a glance: calories, water, steps, weight. Each tile scrolls to its card.
 * Two columns on phones, four from the `sm` breakpoint.
 */
export function DaySummary({ items }: { items: DaySummaryItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
      {items.map((item) => {
        const Icon = item.done ? Check : item.icon;
        return (
          <a
            key={item.key}
            href={`#${item.target}`}
            onClick={(event) => {
              const card = document.getElementById(item.target);
              if (!card) return;
              event.preventDefault();
              card.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className={`group block min-w-0 rounded-2xl p-3 no-underline ring-1 transition touch-manipulation hover:-translate-y-0.5 hover:ring-brand-400 sm:p-4 ${
              item.done ? 'bg-brand-500/10 ring-brand-400/50' : 'bg-panel ring-line'
            }`}
          >
            <span className="flex items-center gap-2">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  item.over ? 'bg-red-500/10 text-red-500' : 'bg-brand-500/12 text-brand-500'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="truncate text-xs font-semibold text-muted">{item.label}</span>
            </span>
            <span
              className={`mt-2.5 block truncate text-xl font-semibold tabular-nums sm:text-2xl ${
                item.over ? 'text-red-500' : 'text-ink'
              }`}
            >
              {item.value}
            </span>
            <span className="block truncate text-xs text-muted">{item.sub}</span>
            {item.percent == null ? (
              <span className="mt-2.5 block h-1.5" aria-hidden />
            ) : (
              <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-line/60" aria-hidden>
                <span
                  className={`block h-full rounded-full ${item.over ? 'bg-red-500' : 'bg-brand-500'}`}
                  style={{ width: `${item.percent}%` }}
                />
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}
