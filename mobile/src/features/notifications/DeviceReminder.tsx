import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import BellRing from 'lucide-react-native/icons/bell-ring';
import Droplet from 'lucide-react-native/icons/droplet';
import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import type { ReminderKind, ReminderSchedule } from '../../api/reminderDevice';
import { TimeWheel } from '../../components/TimeWheel';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { phoneRemindersAvailable } from './notificationsModule';
import { updateReminderSettings, useReminderSettings } from './useLocalReminders';
import { usePhonePermission } from './usePhonePermission';
import { useReminderDevice, useSetReminderSchedule, useSwitchReminders } from './useReminderDevice';
import { clockMinutes, toClock, waterSlots } from './waterPlan';

const WATER_EVERY = [60, 90, 120, 180];
const DAY_FROM = 5 * 60;
const DAY_TO = 23 * 60;
/** The wheel settles on several values in a row: save the last one. */
const SAVE_MS = 700;

type ChangeSchedule = (change: Partial<ReminderSchedule>) => void;

/** One reminder: a switch for this phone and, when on, the times (shared by the account). */
export function DeviceReminder({ kind }: { kind: ReminderKind }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useReminderDevice();
  const switches = useSwitchReminders();
  const schedule = useSetReminderSchedule();
  const { permission, ask } = usePhonePermission();
  if (!data) return null;

  const on = data.device[kind];
  const Icon = kind === 'water' ? Droplet : BellRing;
  const title = t(`reminders.${kind}.title`);
  return (
    <View style={styles.block}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: `${colors.brand}1f` }]}>
          <Icon color={on ? colors.brand : colors.muted} size={20} strokeWidth={1.9} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
          <Text style={[styles.hint, { color: colors.muted }]}>{t(`reminders.${kind}.hint`)}</Text>
        </View>
        <Switch
          accessibilityLabel={title}
          value={on}
          onValueChange={(next) => {
            switches.mutate({ [kind]: next });
            if (next && phoneRemindersAvailable) void ask();
          }}
          trackColor={{ false: colors.line, true: `${colors.brand}aa` }}
          thumbColor={on ? colors.brand : colors.muted}
        />
      </View>

      {on ? (
        <>
          {kind === 'water' ? (
            <WaterTimes schedule={data.schedule} onChange={schedule.mutate} />
          ) : (
            <DiaryTime at={data.schedule.diaryAt} onChange={schedule.mutate} />
          )}
          <Text style={[styles.hint, { color: colors.muted }]}>
            {phoneRemindersAvailable
              ? `${t('reminders.note.phone')} ${t('reminders.note.device')}`
              : t('notifications.push.unavailable')}
          </Text>
        </>
      ) : null}

      {/* Switched on, but the phone does not let the app notify yet. */}
      {on && phoneRemindersAvailable && permission !== null && permission !== 'granted' ? (
        <View style={[styles.denied, { borderColor: colors.line }]}>
          <Text style={[styles.hint, { color: colors.ink }]}>{t('notifications.push.denied')}</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => void (permission === 'denied' ? Linking.openSettings() : ask())}
          >
            <Text style={[styles.link, { color: colors.brand }]}>
              {t(permission === 'denied' ? 'notifications.push.openSettings' : 'notifications.push.enable')}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {switches.isError || schedule.isError ? (
        <Text accessibilityRole="alert" style={[styles.hint, { color: colors.danger }]}>
          {t('reminders.saveError')}
        </Text>
      ) : null}
    </View>
  );
}

/** The same reminder as a card of its own (diary page, settings). */
export function DeviceReminderCard({ kind }: { kind: ReminderKind }) {
  const { colors } = useTheme();
  const { data } = useReminderDevice();
  if (!data) return null;
  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <DeviceReminder kind={kind} />
    </View>
  );
}

/** Soft sound of the water and diary notifications, for this phone. */
export function ReminderSoundCard() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useReminderDevice();
  const settings = useReminderSettings();
  if (!settings || !(data?.device.water || data?.device.diary)) return null;
  return (
    <View style={[styles.card, styles.row, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <View style={styles.copy}>
        <Text style={[styles.title, { color: colors.ink }]}>{t('reminders.sound.title')}</Text>
        <Text style={[styles.hint, { color: colors.muted }]}>{t('reminders.sound.hint')}</Text>
      </View>
      <Switch
        accessibilityLabel={t('reminders.sound.title')}
        value={settings.chime}
        onValueChange={(chime) => void updateReminderSettings({ chime })}
        trackColor={{ false: colors.line, true: `${colors.brand}aa` }}
        thumbColor={settings.chime ? colors.brand : colors.muted}
      />
    </View>
  );
}

function DiaryTime({ at, onChange }: { at: string; onChange: ChangeSchedule }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => {
    if (!draft) return undefined;
    const timer = setTimeout(() => {
      onChange({ diaryAt: draft });
      setDraft(null);
    }, SAVE_MS);
    return () => clearTimeout(timer);
  }, [draft, onChange]);
  const [hour = 21, minute = 0] = (draft ?? at).split(':').map(Number);
  return (
    <View style={styles.row}>
      <Text style={[styles.label, styles.copy, { color: colors.ink }]}>{t('diary.reminder.time')}</Text>
      <TimeWheel
        hour={hour}
        minute={minute}
        hourLabel={t('notifications.push.hours')}
        minuteLabel={t('notifications.push.minutes')}
        onChange={(h, m) => setDraft(toClock(h * 60 + m))}
      />
    </View>
  );
}

function WaterTimes({ schedule, onChange }: { schedule: ReminderSchedule; onChange: ChangeSchedule }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { waterFrom, waterTo, waterEvery } = schedule;
  const from = clockMinutes(waterFrom);
  const to = clockMinutes(waterTo);
  const hours = (minutes: number) => {
    const value = String(minutes / 60);
    return i18n.resolvedLanguage === 'en' ? value : value.replace('.', ',');
  };
  const options = WATER_EVERY.includes(waterEvery) ? WATER_EVERY : [...WATER_EVERY, waterEvery];
  return (
    <View style={styles.times}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('reminders.water.every')} style={styles.chips}>
        {options.map((option) => {
          const selected = option === waterEvery;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onChange({ waterEvery: option })}
              style={[
                styles.chip,
                selected
                  ? { backgroundColor: colors.brand, borderColor: colors.brand }
                  : { borderColor: colors.line },
              ]}
            >
              <Text
                maxFontSizeMultiplier={1.3}
                style={[styles.chipText, { color: selected ? colors.onBrand : colors.muted }]}
              >
                {t('reminders.water.hours', { value: hours(option) })}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <HourRow
        label={t('reminders.water.from')}
        value={from}
        min={DAY_FROM}
        max={to - 60}
        onChange={(next) => onChange({ waterFrom: toClock(next) })}
      />
      <HourRow
        label={t('reminders.water.to')}
        value={to}
        min={from + 60}
        max={DAY_TO}
        onChange={(next) => onChange({ waterTo: toClock(next) })}
      />
      <Text style={[styles.slots, { color: colors.muted }]}>{waterSlots(schedule).join(' · ')}</Text>
    </View>
  );
}

/** A time moved by whole hours. */
function HourRow({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  const button = (step: number) => {
    const next = value + step;
    const disabled = step < 0 ? next < min : next > max;
    const Icon = step < 0 ? Minus : Plus;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${toClock(disabled ? value : next)}`}
        disabled={disabled}
        hitSlop={4}
        onPress={() => onChange(next)}
        style={[styles.step, { borderColor: colors.line, opacity: disabled ? 0.35 : 1 }]}
      >
        <Icon color={colors.ink} size={18} />
      </Pressable>
    );
  };
  return (
    <View style={styles.row}>
      <Text style={[styles.label, styles.copy, { color: colors.ink }]}>{label}</Text>
      {button(-60)}
      <Text maxFontSizeMultiplier={1.3} style={[styles.clock, { color: colors.ink }]}>
        {toClock(value)}
      </Text>
      {button(60)}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, marginBottom: 10, padding: 16 },
  block: { gap: 14 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  icon: { alignItems: 'center', borderRadius: 999, height: 42, justifyContent: 'center', width: 42 },
  copy: { flex: 1 },
  title: { fontFamily: fonts.semibold, fontSize: 15 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fonts.medium, fontSize: 14 },
  times: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexBasis: 60,
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 6,
  },
  chipText: { fontFamily: fonts.semibold, fontSize: 14 },
  step: { alignItems: 'center', borderRadius: 999, borderWidth: 1, height: 40, justifyContent: 'center', width: 40 },
  clock: { fontFamily: fonts.display, fontSize: 17, fontVariant: ['tabular-nums'], minWidth: 56, textAlign: 'center' },
  slots: { fontFamily: fonts.regular, fontSize: 12.5, fontVariant: ['tabular-nums'], lineHeight: 18 },
  denied: { borderRadius: 14, borderWidth: 1, gap: 6, padding: 12 },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
});
