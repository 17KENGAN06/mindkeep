import { Droplet } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { REMINDER_LATER, ReminderPanel } from '@/components/reminders/ReminderPanel';
import { Button } from '@/components/ui/Button';
import { useNutritionPeriod, useSetWater } from '@/features/nutrition/useNutrition';
import { playChime } from '@/features/reminders/chime';
import { readWaterMemory, writeWaterMemory } from '@/features/reminders/localState';
import { showPageNotification } from '@/features/reminders/push';

/** A glass logged this recently makes the reminder pointless (same as on the server). */
const QUIET_MS = 30 * 60_000;
const THANKS_MS = 4000;

type Props = {
  userId: string;
  today: string;
  slot: string;
  /** The server does not reach this browser: a hidden tab shows the system pop-up itself. */
  pagePopUp: boolean;
};

/** Mounted once per reminder time (key = slot). */
export function WaterReminderPrompt({ userId, today, slot, pagePopUp }: Props) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data } = useNutritionPeriod(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  const setWater = useSetWater();
  const key = `${today} ${slot}`;
  const [closed, setClosed] = useState(() => {
    const memory = readWaterMemory(userId);
    return memory.slot === key || Date.now() - memory.loggedAt < QUIET_MS;
  });
  const [drunk, setDrunk] = useState<number | null>(null);

  const glasses = data?.water.find((row) => row.date === today)?.glasses ?? 0;
  const goal = data?.settings.waterGoal ?? 8;
  const waiting = !closed && drunk === null && data !== undefined && glasses < goal;

  useEffect(() => {
    if (!waiting) return;
    // Another MindKeep tab may have asked already.
    if (readWaterMemory(userId).slot === key) return;
    if (document.visibilityState === 'visible') {
      playChime('water');
    } else if (pagePopUp) {
      showPageNotification({
        title: t('reminders.water.question'),
        body: t('reminders.water.body', { glasses, goal }),
        tag: `mindkeep-water-${today}`,
        onOpen: () => void navigate('/nutrition#nutrition-water'),
      });
    }
    writeWaterMemory(userId, { slot: key });
    // Once per reminder time: later changes of the numbers must not ring again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting, key]);

  useEffect(() => {
    if (drunk === null) return undefined;
    const timer = window.setTimeout(() => setClosed(true), THANKS_MS);
    return () => window.clearTimeout(timer);
  }, [drunk]);

  if (closed || (!waiting && drunk === null)) return null;

  return (
    <ReminderPanel
      label={t('reminders.water.title')}
      title={t(drunk === null ? 'reminders.water.question' : 'reminders.water.thanks')}
      body={t(drunk !== null && drunk >= goal ? 'reminders.water.goal' : 'reminders.water.body', {
        glasses: drunk ?? glasses,
        goal,
      })}
      closeLabel={t('diary.reminder.close')}
      onClose={() => setClosed(true)}
    >
      {drunk === null ? (
        <div className="mt-3 flex items-center justify-between gap-3">
          <Button
            type="button"
            onClick={() => {
              setDrunk(glasses + 1);
              setWater.mutate(
                { date: today, glasses: glasses + 1 },
                { onError: () => setDrunk(null) },
              );
            }}
          >
            <Droplet className="h-4 w-4" aria-hidden />
            {t('reminders.water.drink')}
          </Button>
          <button type="button" className={REMINDER_LATER} onClick={() => setClosed(true)}>
            {t('reminders.water.skip')}
          </button>
        </div>
      ) : null}
      {setWater.isError ? (
        <p className="mt-2 text-xs text-red-500" role="alert">
          {t('reminders.saveError')}
        </p>
      ) : null}
    </ReminderPanel>
  );
}
