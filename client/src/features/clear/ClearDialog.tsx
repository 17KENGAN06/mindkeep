import { Eraser, LoaderCircle, Undo2, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import {
  clearPeriods,
  monthPeriod,
  validPeriod,
  weekPeriod,
  type ClearMode,
} from '@/features/clear/clearPeriods';
import {
  useCleanups,
  useClearPeriod,
  useClearPreview,
  useRestoreCleanup,
} from '@/features/clear/useClear';
import { useAccountToday } from '@/features/time/useAccountToday';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { AppLanguage } from '@/i18n';
import type { ClearPeriod, ClearSection } from '@/types/clear';
import { dateKeyInZone, formatDate, formatDayMonth, formatMonthTitle } from '@/utils/date';

const FIELD =
  'block min-h-11 w-full min-w-0 rounded-xl border border-line bg-panel px-3 text-base text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200 sm:text-sm';

type ClearDialogProps = {
  /** Ticked when it opens: the section it was opened from. */
  initialSections: ClearSection[];
  /** A day of the period to offer first. */
  initialDate: string;
  initialMode?: 'week' | 'month';
  onClose: () => void;
};

/** Clears a week, a month or any dates at once; it can be taken back for a few days. */
export function ClearDialog({
  initialSections,
  initialDate,
  initialMode = 'month',
  onClose,
}: ClearDialogProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { user } = useAuth();
  const { today, timeZone } = useAccountToday();
  const [mode, setMode] = useState<ClearMode>(initialMode);
  const [period, setPeriod] = useState<ClearPeriod>(() =>
    initialMode === 'week' ? weekPeriod(initialDate) : monthPeriod(initialDate),
  );
  const [picked, setPicked] = useState<ClearSection[]>(initialSections);
  const [habitIds, setHabitIds] = useState<string[]>([]);
  /** The cleaning just made: its result takes the place of the form. */
  const [done, setDone] = useState<{ id: string; until: string; period: ClearPeriod } | null>(null);
  const [restored, setRestored] = useState(false);

  const valid = validPeriod(period);
  const preview = useClearPreview(valid && !done ? period : null);
  const cleanups = useCleanups();
  const clear = useClearPeriod();
  const restore = useRestoreCleanup();
  const busy = clear.isPending || restore.isPending;

  useLockBodyScroll(true);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => dialogRef.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const day = (key: string) =>
    key.slice(0, 4) === today.slice(0, 4)
      ? formatDayMonth(key, language)
      : formatDate(`${key}T12:00:00Z`, language);
  const range = ({ from, to }: ClearPeriod) =>
    from === to
      ? day(from)
      : t('aiSetup.review.period', {
          from: from.slice(0, 4) === to.slice(0, 4) ? formatDayMonth(from, language) : day(from),
          to: day(to),
        });
  const optionLabel = (option: ClearPeriod) => {
    if (mode !== 'month') return range(option);
    const [year, month] = option.from.split('-').map(Number);
    const name = formatMonthTitle(year!, month!, language);
    return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
  };

  const changeMode = (next: ClearMode) => {
    if (next === mode) return;
    setMode(next);
    // Own dates start from what was chosen; back from them, the period around the first day.
    const start = period.from || today;
    if (next === 'week') setPeriod(weekPeriod(start));
    if (next === 'month') setPeriod(monthPeriod(start));
  };

  const data = preview.data;
  const rows: Array<{ id: ClearSection; count?: number; hint?: string; shown: boolean }> = data
    ? [
        { id: 'tasks', count: data.tasks, shown: data.tasks > 0 },
        { id: 'tasksDone', count: data.tasksDone, shown: data.tasksDone > 0 },
        {
          id: 'food',
          hint: t('clear.foodHint', { meals: data.meals, water: data.water }),
          shown: data.meals + data.water > 0,
        },
        { id: 'menu', hint: t('clear.menuHint'), shown: data.menu },
        { id: 'finance', count: data.finance, shown: data.finance > 0 },
        { id: 'diary', count: data.diary, shown: data.diary > 0 },
      ]
    : [];
  const shown = rows.filter((row) => row.shown);
  const habits = data && userHasModule(user, 'habits') ? data.habits : [];
  const sections = shown.map((row) => row.id).filter((id) => picked.includes(id));
  const chosenHabits = habitIds.filter((id) => habits.some((habit) => habit.id === id));
  const nothingPicked = sections.length + chosenHabits.length === 0;

  const toggle = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

  const onClear = () => {
    restore.reset();
    clear.mutate(
      { ...period, sections, habitIds: chosenHabits },
      {
        onSuccess: ({ id, expiresAt }) =>
          setDone({ id, until: dateKeyInZone(new Date(expiresAt), timeZone), period }),
      },
    );
  };

  const failed = clear.error ?? restore.error;
  const code = failed instanceof ApiError ? failed.code : null;
  const message = failed
    ? code === 'CLEANUP_EMPTY'
      ? t('clear.empty')
      : code === 'CLEANUP_NOT_FOUND'
        ? t('clear.gone')
        : mutationErrorMessage(failed, t)
    : undefined;

  const check = (key: string, on: boolean, onChange: () => void, label: ReactNode) => (
    <label
      key={key}
      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm text-ink ring-1 transition ${
        on ? 'bg-brand-500/10 ring-brand-500/60' : 'ring-line hover:ring-brand-400'
      }`}
    >
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0 accent-brand-500"
        checked={on}
        disabled={busy}
        onChange={onChange}
      />
      {label}
    </label>
  );

  let body: ReactNode;
  if (done) {
    body = (
      <div className="space-y-2 py-4" role="status">
        <p className="text-base font-semibold text-ink">
          {t(restored ? 'clear.restored' : 'clear.done', { range: range(done.period) })}
        </p>
        {restored ? null : (
          <p className="text-sm text-muted">{t('clear.doneHint', { date: day(done.until) })}</p>
        )}
      </div>
    );
  } else {
    body = (
      <div className="space-y-5">
        <div className="space-y-3">
          <div
            role="group"
            aria-label={t('clear.period')}
            className="grid grid-cols-3 rounded-full bg-brand-500/[0.07] p-1 ring-1 ring-line/50"
          >
            {(['week', 'month', 'custom'] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                disabled={busy}
                className={`min-h-10 rounded-full px-2 text-sm font-semibold transition ${
                  mode === option
                    ? 'bg-brand-500 text-on-brand shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
                onClick={() => changeMode(option)}
              >
                {t(option === 'custom' ? 'clear.custom' : `aiSetup.periods.${option}`)}
              </button>
            ))}
          </div>
          {mode === 'custom' ? (
            <div className="grid grid-cols-2 gap-3">
              {(['from', 'to'] as const).map((edge) => (
                <label key={edge} className="min-w-0 space-y-1.5 text-sm font-medium text-ink">
                  <span className="block">{t(`clear.${edge}`)}</span>
                  <input
                    type="date"
                    value={period[edge]}
                    disabled={busy}
                    className={FIELD}
                    onChange={(event) => setPeriod({ ...period, [edge]: event.target.value })}
                  />
                </label>
              ))}
            </div>
          ) : (
            <select
              aria-label={t('clear.period')}
              value={period.from}
              disabled={busy}
              className={FIELD}
              onChange={(event) =>
                setPeriod((mode === 'week' ? weekPeriod : monthPeriod)(event.target.value))
              }
            >
              {clearPeriods(mode, today, period).map((option) => (
                <option key={option.from} value={option.from}>
                  {optionLabel(option)}
                </option>
              ))}
            </select>
          )}
        </div>

        {!valid ? (
          <p className="text-sm text-red-500" role="alert">
            {t('clear.badPeriod')}
          </p>
        ) : preview.isError ? (
          <ErrorMessage message={t('auth.errors.generic')} />
        ) : !data ? (
          <LoaderCircle className="h-5 w-5 animate-spin text-brand-500" aria-hidden />
        ) : (
          <>
            {shown.length > 0 ? (
              <div className="space-y-2">
                {shown.map(({ id, count, hint }) =>
                  check(
                    id,
                    picked.includes(id),
                    () => setPicked(toggle(picked, id)),
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{t(`clear.sections.${id}`)}</span>
                        {hint ? (
                          <span className="mt-0.5 block text-xs text-muted">{hint}</span>
                        ) : null}
                      </span>
                      {count ? (
                        <span className="shrink-0 font-semibold tabular-nums">
                          {count.toLocaleString(language)}
                        </span>
                      ) : null}
                    </>,
                  ),
                )}
              </div>
            ) : (
              <p className="rounded-2xl px-4 py-3 text-sm text-muted ring-1 ring-line">
                {t('clear.empty')}
              </p>
            )}
            {habits.length > 0 ? (
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">{t('clear.habits')}</span>
                  {chosenHabits.length > 0 ? (
                    <span className="tabular-nums">{chosenHabits.length}</span>
                  ) : null}
                  <span className="text-muted transition group-open:rotate-180" aria-hidden>
                    ▾
                  </span>
                </summary>
                <p className="mb-2 text-xs text-muted">{t('clear.habitsHint')}</p>
                <div className="space-y-2">
                  {habits.map((habit) =>
                    check(
                      habit.id,
                      habitIds.includes(habit.id),
                      () => setHabitIds(toggle(habitIds, habit.id)),
                      <span className="min-w-0 flex-1 break-words">{habit.title}</span>,
                    ),
                  )}
                </div>
              </details>
            ) : null}
          </>
        )}

        {cleanups.data && cleanups.data.cleanups.length > 0 ? (
          <div className="space-y-2 border-t border-line/60 pt-4">
            <p className="text-sm font-semibold text-ink">{t('clear.earlier')}</p>
            {cleanups.data.cleanups.map((cleanup) => (
              <div key={cleanup.id} className="flex items-center gap-3 text-sm">
                <p className="min-w-0 flex-1 text-ink">
                  {range(cleanup)}
                  <span className="block text-xs text-muted">
                    {t('clear.until', {
                      date: day(dateKeyInZone(new Date(cleanup.expiresAt), timeZone)),
                    })}
                  </span>
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="!w-auto shrink-0"
                  disabled={busy}
                  isLoading={restore.isPending && restore.variables === cleanup.id}
                  onClick={() => {
                    clear.reset();
                    restore.mutate(cleanup.id);
                  }}
                >
                  <Undo2 className="h-4 w-4" aria-hidden />
                  {t('clear.restore')}
                </Button>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  return createPortal(
    <div
      className="mk-overlay fixed inset-0 z-[90] flex items-center justify-center bg-ink/40 p-3 overscroll-none sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-title"
        className="flex max-h-full w-full max-w-lg flex-col rounded-3xl bg-panel shadow-lg outline-none sm:max-h-[90dvh]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-4 pb-2 sm:px-6">
          <h2 id="clear-title" className="text-lg font-semibold text-ink">
            {t('clear.title')}
          </h2>
          <button
            type="button"
            aria-label={t('aiSetup.close')}
            title={t('aiSetup.close')}
            className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-muted transition hover:bg-brand-500/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-50"
            disabled={busy}
            onClick={onClose}
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-1 pb-5 sm:px-6">
          {body}
        </div>
        <div className="shrink-0 space-y-2 border-t border-line/60 px-5 py-3 sm:px-6">
          <ErrorMessage message={message} />
          {done ? (
            <div className="flex gap-2">
              {restored ? null : (
                <Button
                  type="button"
                  variant="secondary"
                  className="flex-1"
                  isLoading={restore.isPending}
                  onClick={() => restore.mutate(done.id, { onSuccess: () => setRestored(true) })}
                >
                  <Undo2 className="h-4 w-4" aria-hidden />
                  {t('clear.restore')}
                </Button>
              )}
              <Button type="button" className="flex-1" disabled={busy} onClick={onClose}>
                {t('clear.ok')}
              </Button>
            </div>
          ) : (
            <>
              <Button
                type="button"
                className="!w-full"
                isLoading={clear.isPending}
                disabled={!data || nothingPicked || restore.isPending}
                onClick={onClear}
              >
                <Eraser className="h-4 w-4" aria-hidden />
                {valid ? t('clear.submit', { range: range(period) }) : t('clear.title')}
              </Button>
              <p className="text-center text-xs text-muted">{t('clear.note')}</p>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
