import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DiaryReminderPrompt } from '@/components/reminders/DiaryReminderPrompt';
import { ReminderOffer, type OfferChoice } from '@/components/reminders/ReminderOffer';
import { WaterReminderPrompt } from '@/components/reminders/WaterReminderPrompt';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
import { clockInZone } from '@/features/diary/useDiaryReminder';
import { useFocusTimer } from '@/features/focus/focusContext';
import { prepareChimes } from '@/features/reminders/chime';
import {
  backOfferAnswered,
  hadDiaryReminder,
  offerAnswered,
  rememberOfferAnswer,
} from '@/features/reminders/localState';
import { useOfferMoment } from '@/features/reminders/offerMoment';
import { pushPossible } from '@/features/reminders/push';
import {
  syncPush,
  useReminderDevice,
  useSwitchReminders,
} from '@/features/reminders/useReminderDevice';
import { dueWaterSlot } from '@/features/reminders/waterSlots';
import { useAccountToday } from '@/features/time/useAccountToday';

/** A water reminder waits this long for the person to come back to the page. */
const WATER_WAITS_MINUTES = 45;

/** Water and diary reminders, and the question about them, on every signed-in page, for this browser's own switches. */
export function ReminderHost() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { today, timeZone } = useAccountToday();
  const [now, setNow] = useState(() => new Date());
  const withWater = Boolean(user) && userHasModule(user, 'nutrition');
  const withDiary = Boolean(user) && userHasModule(user, 'notes');
  const withTasks = Boolean(user) && userHasModule(user, 'tasks');
  const { data } = useReminderDevice(withWater || withDiary || withTasks);
  const { switchReminders } = useSwitchReminders();
  // Next to the task timer a question about water and the diary only confuses: it waits for another visit.
  const timerOn = Boolean(useFocusTimer()?.focus);
  const [timerUsed, setTimerUsed] = useState(false);
  if (timerOn && !timerUsed) setTimerUsed(true);
  const anyOn = Boolean(data?.device.water || data?.device.diary);
  const moment = useOfferMoment();

  useEffect(() => prepareChimes(), []);

  useEffect(() => {
    if (!anyOn) return undefined;
    const tick = () => setNow(new Date());
    const timer = window.setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [anyOn]);

  // Once per visit: the push address can change, or the server got its keys only later.
  const pushWanted = anyOn || Boolean(data?.device.focus || data?.device.back);
  const synced = useRef(false);
  useEffect(() => {
    if (!data || !pushWanted || synced.current) return;
    synced.current = true;
    void syncPush(queryClient, data);
  }, [data, pushWanted, queryClient]);

  // The reminder already worked in this browser when it was one switch for the account.
  const known = data?.device.known;
  const keepDiary =
    known === false && data?.elsewhere.diary === true && user !== null && hadDiaryReminder(user.id);
  const kept = useRef(false);
  useEffect(() => {
    if (!keepDiary || kept.current) return;
    kept.current = true;
    switchReminders({ diary: true });
  }, [keepDiary, switchReminders]);

  // A tapped system notification asks the open page to go there itself (public/sw.js).
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    const onMessage = (event: MessageEvent) => {
      const message = event.data as { type?: string; url?: string } | null;
      if (message?.type !== 'mindkeep-open' || !message.url?.startsWith('/')) return;
      event.ports[0]?.postMessage('ok');
      void navigate(message.url);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    navigator.serviceWorker.startMessages();
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [navigate]);

  if (!user || !data) return null;

  const clock = clockInZone(now, timeZone);
  const { schedule, device, elsewhere } = data;
  const slot =
    withWater && device.water ? dueWaterSlot(schedule, clock, WATER_WAITS_MINUTES) : null;

  // Asked after the first glass or diary entry here, or when it is on on another device.
  // Whoever answered about water and the diary before is only asked about the new reminder.
  const askBack = device.back === null && pushPossible(data.pushKey);
  const onElsewhere = (withWater && elsewhere.water) || (withDiary && elsewhere.diary);
  let offer: OfferChoice | null = null;
  if (device.known) {
    if (moment && askBack && anyOn && !backOfferAnswered(user.id)) offer = { back: true };
  } else if ((moment || onElsewhere) && !keepDiary && !offerAnswered(user.id)) {
    offer = {
      ...(withDiary ? { diary: elsewhere.diary || moment === 'diary' } : {}),
      ...(withWater ? { water: elsewhere.water || moment === 'water' } : {}),
      ...(askBack ? { back: true } : {}),
    };
  }

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+var(--focus-pill,0px))] z-50 flex flex-col gap-3 sm:right-auto sm:left-5 sm:w-96">
      {offer && !timerUsed ? (
        <ReminderOffer
          preset={offer}
          onAnswer={(choice) => {
            rememberOfferAnswer(user.id);
            switchReminders(choice);
          }}
        />
      ) : null}
      {slot ? (
        <WaterReminderPrompt
          key={`${today} ${slot}`}
          userId={user.id}
          today={today}
          slot={slot}
          pagePopUp={!device.push}
        />
      ) : null}
      {withDiary && device.diary && clock >= schedule.diaryAt ? (
        <DiaryReminderPrompt
          key={today}
          userId={user.id}
          today={today}
          now={now.getTime()}
          pagePopUp={!device.push}
        />
      ) : null}
    </div>
  );
}
