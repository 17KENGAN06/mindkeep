import { BellRing } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDiaryReminder, useSetDiaryReminder } from '@/features/diary/useDiaryReminder';

const TIMES = ['19:00', '20:00', '21:00', '22:00', '23:00'];
const DEFAULT_TIME = '21:00';

/** Evening reminder: one switch and a time to tap. Saves at once. */
export function DiaryReminderControl() {
  const { t } = useTranslation();
  const { data } = useDiaryReminder();
  const save = useSetDiaryReminder();
  if (!data) return null;

  const { time } = data;
  const on = time !== null;
  const times = time && !TIMES.includes(time) ? [...TIMES, time].sort() : TIMES;

  const toggle = () => {
    save.mutate(on ? null : DEFAULT_TIME);
    // Lets the reminder pop up while MindKeep sits in another tab. Saying no is fine.
    if (!on && 'Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  };

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={toggle}
        className="flex min-h-11 w-full items-center gap-3 rounded-2xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
      >
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${
            on ? 'bg-brand-500/15 text-brand-500' : 'text-muted ring-1 ring-line'
          }`}
        >
          <BellRing className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{t('diary.reminder.title')}</span>
          <span className="block text-xs text-muted">{t('diary.reminder.hint')}</span>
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

      {on ? (
        <>
          <div
            role="radiogroup"
            aria-label={t('diary.reminder.time')}
            className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] gap-1.5"
          >
            {times.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={option === time}
                onClick={() => save.mutate(option)}
                className={`min-h-10 rounded-xl text-sm font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  option === time
                    ? 'bg-brand-500 text-on-brand'
                    : 'text-muted ring-1 ring-line hover:text-ink hover:ring-brand-400'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <p className="mt-2.5 text-xs text-muted">{t('diary.reminder.where')}</p>
        </>
      ) : null}
      {save.isError ? (
        <p className="mt-2 text-xs text-red-500" role="alert">
          {t('diary.saveError')}
        </p>
      ) : null}
    </section>
  );
}
