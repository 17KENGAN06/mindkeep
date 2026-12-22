import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { WeatherPicker } from '@/components/diary/WeatherPicker';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { useDiaryDay, useSaveDiaryDay } from '@/features/diary/useDiary';
import {
  clockInZone,
  dayIsFilled,
  readReminderMemory,
  useDiaryReminder,
  writeReminderMemory,
} from '@/features/diary/useDiaryReminder';
import { useAccountToday } from '@/features/time/useAccountToday';

const LATER_MS = 60 * 60_000;

/**
 * Evening diary reminder on every dashboard page: from the chosen time, while today's page is
 * empty, a small card asks how the day was and takes the answer in one tap.
 */
export function DiaryReminderHost() {
  const { user } = useAuth();
  const enabled = Boolean(user) && userHasModule(user, 'notes');
  const { data } = useDiaryReminder(enabled);
  const { today, timeZone } = useAccountToday();
  const [now, setNow] = useState(() => new Date());
  const time = enabled ? (data?.time ?? null) : null;

  useEffect(() => {
    if (!time) return undefined;
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [time]);

  if (!user || !time || clockInZone(now, timeZone) < time) return null;
  return <DiaryReminderPrompt key={today} userId={user.id} today={today} now={now.getTime()} />;
}

function DiaryReminderPrompt({
  userId,
  today,
  now,
}: {
  userId: string;
  today: string;
  now: number;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data } = useDiaryDay(today);
  const save = useSaveDiaryDay();
  const [memory, setMemory] = useState(() => readReminderMemory(userId, today));
  const [answered, setAnswered] = useState(false);

  const waiting = data !== undefined && !dayIsFilled(data.day);
  const hidden = now < memory.hiddenUntil;
  const popUp = waiting && !hidden && !memory.notified;

  const remember = (patch: Partial<typeof memory>) => {
    const next = { ...memory, ...patch };
    writeReminderMemory(userId, next);
    setMemory(next);
  };

  // MindKeep sits in another tab: one system pop-up a day, if the person allowed it.
  useEffect(() => {
    if (!popUp || document.visibilityState === 'visible') return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    // Another MindKeep tab may have sent it already.
    const saved = readReminderMemory(userId, today);
    if (saved.notified) return;
    writeReminderMemory(userId, { ...saved, notified: true });
    try {
      const notification = new Notification(t('diary.reminder.question'), {
        body: t('diary.reminder.body'),
        icon: '/favicon.png',
        tag: `mindkeep-diary-${today}`,
      });
      notification.onclick = () => {
        window.focus();
        notification.close();
        void navigate('/diary');
      };
    } catch {
      // Chrome on Android has no page notifications: the card still asks.
    }
  }, [popUp, userId, today, now, t, navigate]);

  // The diary page itself is where the answer goes.
  if (pathname === '/diary' || hidden || (!waiting && !answered)) return null;

  return (
    <aside
      aria-label={t('diary.reminder.title')}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 animate-[rise-in_320ms_ease-out] rounded-3xl bg-panel p-4 shadow-lg ring-1 ring-line sm:right-auto sm:left-5 sm:w-96 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0" aria-live="polite">
          <p className="text-base font-semibold text-ink">
            {t(answered ? 'diary.reminder.thanks' : 'diary.reminder.question')}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {t(answered ? 'diary.reminder.thanksHint' : 'diary.reminder.body')}
          </p>
        </div>
        <button
          type="button"
          aria-label={t(answered ? 'diary.reminder.close' : 'diary.reminder.notToday')}
          title={t(answered ? 'diary.reminder.close' : 'diary.reminder.notToday')}
          className="-mt-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-brand-500/10 hover:text-ink"
          onClick={() => {
            setAnswered(false);
            remember({ hiddenUntil: now + 24 * LATER_MS });
          }}
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      {answered ? null : (
        <div className="mt-3">
          <WeatherPicker
            compact
            date={today}
            value={null}
            onChange={(mood) => {
              setAnswered(true);
              save.mutate(
                { date: today, payload: { mood } },
                { onError: () => setAnswered(false) },
              );
            }}
          />
        </div>
      )}
      {save.isError ? (
        <p className="mt-2 text-xs text-red-500" role="alert">
          {t('diary.saveError')}
        </p>
      ) : null}
      <div className="mt-3 flex items-center justify-between gap-3">
        <Link
          to="/diary"
          onClick={() => setAnswered(false)}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-500 no-underline"
        >
          {t(answered ? 'diary.reminder.addWords' : 'diary.reminder.open')} →
        </Link>
        {answered ? null : (
          <button
            type="button"
            className="min-h-11 rounded-full px-3 text-sm font-medium text-muted transition hover:text-ink"
            onClick={() => remember({ hiddenUntil: now + LATER_MS })}
          >
            {t('diary.reminder.later')}
          </button>
        )}
      </div>
    </aside>
  );
}
