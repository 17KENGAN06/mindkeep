import { X } from 'lucide-react';
import type { ReactNode } from 'react';

export const REMINDER_LINK =
  'inline-flex min-h-11 items-center text-sm font-semibold text-brand-500 no-underline';
export const REMINDER_LATER =
  'min-h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-sm font-medium text-muted transition hover:text-ink';

/** The small card of every reminder; ReminderHost stacks them in the corner. */
export function ReminderPanel({
  label,
  title,
  body,
  closeLabel,
  onClose,
  children,
}: {
  label: string;
  title: string;
  body: string;
  closeLabel: string;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <aside
      aria-label={label}
      className="pointer-events-auto animate-[rise-in_320ms_ease-out] rounded-3xl bg-panel p-4 shadow-lg ring-1 ring-line sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0" aria-live="polite">
          <p className="text-base font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-sm text-muted">{body}</p>
        </div>
        <button
          type="button"
          aria-label={closeLabel}
          title={closeLabel}
          className="-mt-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-brand-500/10 hover:text-ink"
          onClick={onClose}
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      {children}
    </aside>
  );
}
