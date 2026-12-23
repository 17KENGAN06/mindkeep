import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { WeatherPicker } from '@/components/diary/WeatherPicker';
import { REMINDER_LATER, REMINDER_LINK, ReminderPanel } from '@/components/reminders/ReminderPanel';
import { useDiaryDay, useSaveDiaryDay } from '@/features/diary/useDiary';
import {
  dayIsFilled,
  readReminderMemory,
  writeReminderMemory,
} from '@/features/diary/useDiaryReminder';
import { playChime } from '@/features/reminders/chime';
import { showPageNotification } from '@/features/reminders/push';

const LATER_MS = 60 * 60_000;

type Props = {
  userId: string;
  today: string;
  now: number;
  /** The server does not reach this browser: a hidden tab shows the system pop-up itself. */
  pagePopUp: boolean;
};

/** While today's page is empty, asks how the day was and takes the answer in one tap. */
export function DiaryReminderPrompt({ userId, today, now, pagePopUp }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data } = useDiaryDay(today);
  const save = useSaveDiaryDay();
  const [memory, setMemory] = useState(() => readReminderMemory(userId, today));
  const [answered, setAnswered] = useState(false);

  const waiting = data !== undefined && !dayIsFilled(data.day);
  const hidden = now < memory.hiddenUntil;
  const onDiary = pathname === '/diary';
  const ring = waiting && !hidden && !memory.notified && !onDiary;

  const remember = (patch: Partial<typeof memory>) => {
    const next = { ...memory, ...patch };
    writeReminderMemory(userId, next);
    setMemory(next);
  };

  // One signal a day: a soft sound here, or a system pop-up when MindKeep sits in another tab.
  useEffect(() => {
    if (!ring) return;
    // Another MindKeep tab may have given it already.
    const saved = readReminderMemory(userId, today);
    if (saved.notified) return;
    if (document.visibilityState === 'visible') {
      playChime('diary');
    } else if (pagePopUp) {
      showPageNotification({
        title: t('diary.reminder.question'),
        body: t('diary.reminder.body'),
        tag: `mindkeep-diary-${today}`,
        onOpen: () => void navigate('/diary'),
      });
    }
    writeReminderMemory(userId, { ...saved, notified: true });
  }, [ring, pagePopUp, userId, today, t, navigate]);

  // The diary page itself is where the answer goes.
  if (onDiary || hidden || (!waiting && !answered)) return null;

  return (
    <ReminderPanel
      label={t('reminders.diary.title')}
      title={t(answered ? 'diary.reminder.thanks' : 'diary.reminder.question')}
      body={t(answered ? 'diary.reminder.thanksHint' : 'diary.reminder.body')}
      closeLabel={t(answered ? 'diary.reminder.close' : 'diary.reminder.notToday')}
      onClose={() => {
        setAnswered(false);
        remember({ hiddenUntil: now + 24 * LATER_MS, notified: true });
      }}
    >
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
        <Link to="/diary" onClick={() => setAnswered(false)} className={REMINDER_LINK}>
          {t(answered ? 'diary.reminder.addWords' : 'diary.reminder.open')} →
        </Link>
        {answered ? null : (
          <button
            type="button"
            className={REMINDER_LATER}
            onClick={() => remember({ hiddenUntil: now + LATER_MS, notified: true })}
          >
            {t('diary.reminder.later')}
          </button>
        )}
      </div>
    </ReminderPanel>
  );
}
