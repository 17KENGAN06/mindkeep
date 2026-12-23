import type { LucideIcon } from 'lucide-react';

/** Icon, title, hint and a switch: the whole row is the button. */
export function SwitchRow({
  icon: Icon,
  title,
  hint,
  on,
  onToggle,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onToggle}
      className="flex min-h-11 w-full items-center gap-3 rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${
          on ? 'bg-brand-500/15 text-brand-500' : 'text-muted ring-1 ring-line'
        }`}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <span
        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
          on ? 'bg-brand-500' : 'bg-brand-500/15'
        }`}
        aria-hidden
      >
        <span
          className={`h-5 w-5 rounded-full transition-transform ${
            on ? 'translate-x-5 bg-panel' : 'bg-muted'
          }`}
        />
      </span>
    </button>
  );
}
