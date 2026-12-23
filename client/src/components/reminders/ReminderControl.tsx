import { BellRing, Droplet, Timer, Volume2, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReminderKind, ReminderSchedule } from '@/api/reminderDevice';
import { Select } from '@/components/ui/Select';
import { playChime } from '@/features/reminders/chime';
import { setFocusSignalsWanted, setSoundOn, soundIsOn } from '@/features/reminders/localState';
import { notificationAccess } from '@/features/reminders/push';
import {
  useReminderDevice,
  useSetReminderSchedule,
  useSwitchReminders,
} from '@/features/reminders/useReminderDevice';
import { waterSlots } from '@/features/reminders/waterSlots';

const DIARY_TIMES = ['19:00', '20:00', '21:00', '22:00', '23:00'];
const WATER_EVERY = [60, 90, 120, 180];
const HOURS = Array.from({ length: 18 }, (_, index) => `${String(index + 6).padStart(2, '0')}:00`);
const ICONS: Record<ReminderKind, LucideIcon> = { water: Droplet, diary: BellRing, focus: Timer };

function withValue(options: string[], value: string): string[] {
  return options.includes(value) ? options : [...options, value].sort();
}

function SwitchRow({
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

function Chips<T extends string | number>({
  label,
  options,
  value,
  text,
  onPick,
}: {
  label: string;
  options: T[];
  value: T;
  text: (option: T) => string;
  onPick: (option: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fit,minmax(3.25rem,1fr))] gap-1.5"
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === value}
          onClick={() => onPick(option)}
          className={`min-h-10 rounded-xl text-sm font-semibold tabular-nums transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
            option === value
              ? 'bg-brand-500 text-on-brand'
              : 'text-muted ring-1 ring-line hover:text-ink hover:ring-brand-400'
          }`}
        >
          {text(option)}
        </button>
      ))}
    </div>
  );
}

function WaterTimes({
  schedule,
  onChange,
}: {
  schedule: ReminderSchedule;
  onChange: (change: Partial<ReminderSchedule>) => void;
}) {
  const { t, i18n } = useTranslation();
  const hours = new Intl.NumberFormat(i18n.resolvedLanguage);
  const { waterFrom, waterTo, waterEvery } = schedule;
  const from = withValue(HOURS, waterFrom).filter((hour) => hour < waterTo);
  const to = withValue(HOURS, waterTo).filter((hour) => hour > waterFrom);
  const options = (values: string[]) => values.map((value) => ({ value, label: value }));
  return (
    <div className="space-y-3">
      <Chips
        label={t('reminders.water.every')}
        options={WATER_EVERY.includes(waterEvery) ? WATER_EVERY : [...WATER_EVERY, waterEvery]}
        value={waterEvery}
        text={(minutes) => t('reminders.water.hours', { value: hours.format(minutes / 60) })}
        onPick={(next) => onChange({ waterEvery: next })}
      />
      <div className="grid grid-cols-2 gap-2">
        <Select
          variant="menu"
          label={t('reminders.water.from')}
          value={waterFrom}
          options={options(from)}
          onChange={(event) => onChange({ waterFrom: event.target.value })}
        />
        <Select
          variant="menu"
          label={t('reminders.water.to')}
          value={waterTo}
          options={options(to)}
          onChange={(event) => onChange({ waterTo: event.target.value })}
        />
      </div>
      <p className="text-xs leading-relaxed text-muted tabular-nums">
        {waterSlots(schedule).join(' · ')}
      </p>
    </div>
  );
}

/** One reminder: a switch for this device and, when on, the times (shared by the account). */
export function ReminderControl({ kind, note = true }: { kind: ReminderKind; note?: boolean }) {
  const { t } = useTranslation();
  const { data } = useReminderDevice();
  const { switchReminders, isError: switchFailed } = useSwitchReminders();
  const schedule = useSetReminderSchedule();
  if (!data) return null;

  const on = data.device[kind];
  return (
    <div>
      <SwitchRow
        icon={ICONS[kind]}
        title={t(`reminders.${kind}.title`)}
        hint={t(`reminders.${kind}.hint`)}
        on={on}
        onToggle={() => {
          if (!on) playChime(kind === 'focus' ? 'workEnd' : kind);
          if (kind === 'focus') setFocusSignalsWanted(!on);
          switchReminders({ [kind]: !on });
        }}
      />
      {on && (kind !== 'focus' || note) ? (
        <div className="mt-3 space-y-2.5">
          {kind === 'water' ? (
            <WaterTimes schedule={data.schedule} onChange={(change) => schedule.mutate(change)} />
          ) : kind === 'diary' ? (
            <Chips
              label={t('diary.reminder.time')}
              options={withValue(DIARY_TIMES, data.schedule.diaryAt)}
              value={data.schedule.diaryAt}
              text={(time) => time}
              onPick={(diaryAt) => schedule.mutate({ diaryAt })}
            />
          ) : null}
          {note ? <DeliveryNote /> : null}
        </div>
      ) : null}
      {switchFailed || schedule.isError ? (
        <p className="mt-2 text-xs text-red-500" role="alert">
          {t('reminders.saveError')}
        </p>
      ) : null}
    </div>
  );
}

/** Says honestly when a reminder can reach this browser. */
function DeliveryNote() {
  const { t } = useTranslation();
  const { data } = useReminderDevice();
  const access = notificationAccess();
  const key = access === 'denied' ? 'blocked' : data?.device.push ? 'always' : 'openTab';
  return (
    <p className="text-xs leading-relaxed text-muted">
      {t(`reminders.note.${key}`)} {t('reminders.note.device')}
    </p>
  );
}

function SoundSwitch() {
  const { t } = useTranslation();
  const [on, setOn] = useState(soundIsOn);
  return (
    <SwitchRow
      icon={Volume2}
      title={t('reminders.sound.title')}
      hint={t('reminders.sound.hint')}
      on={on}
      onToggle={() => {
        setSoundOn(!on);
        setOn(!on);
        if (!on) playChime('water');
      }}
    />
  );
}

/** Reminders as a card of their own: one kind on its page, all of them in Settings. */
export function ReminderCard({
  kinds,
  titled = false,
}: {
  kinds: ReminderKind[];
  titled?: boolean;
}) {
  const { t } = useTranslation();
  const { data } = useReminderDevice(kinds.length > 0);
  if (!data || kinds.length === 0) return null;
  const anyOn = kinds.some((kind) => data.device[kind]);
  return (
    <section className="dash-card space-y-4 rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      {titled ? (
        <h2 className="text-base font-semibold text-ink">{t('reminders.settingsTitle')}</h2>
      ) : null}
      {kinds.map((kind) => (
        <ReminderControl key={kind} kind={kind} note={!titled} />
      ))}
      {titled && anyOn ? (
        <>
          <SoundSwitch />
          <DeliveryNote />
        </>
      ) : null}
    </section>
  );
}
