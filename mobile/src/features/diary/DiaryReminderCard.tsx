import { useEffect, useState } from 'react';
import { AppState, Linking, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import BellRing from 'lucide-react-native/icons/bell-ring';
import { TimeWheel } from '../../components/TimeWheel';
import { fonts } from '../../config/fonts';
import {
  getPermissionState,
  requestPermission,
  type PermissionState,
} from '../notifications/localReminders';
import { phoneRemindersAvailable } from '../notifications/notificationsModule';
import { rebuildReminders } from '../notifications/useLocalReminders';
import { useTheme } from '../theme/useTheme';
import { useDiaryReminder, useSetDiaryReminder } from './useDiaryReminder';

const DEFAULT_TIME = '21:00';
/** The wheel settles on several values in a row: save the last one. */
const SAVE_MS = 700;

/**
 * Evening reminder: one switch and any time on the wheel. The time belongs to the account (the
 * site uses it too); on the phone it is a real notification, so it needs the system's permission.
 */
export function DiaryReminderCard() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data } = useDiaryReminder();
  const save = useSetDiaryReminder();
  const [permission, setPermission] = useState<PermissionState | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const { mutate } = save;

  // Re-check when coming back from the system settings.
  useEffect(() => {
    const check = () => void getPermissionState().then(setPermission);
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!draft) return undefined;
    const timer = setTimeout(() => {
      mutate(draft);
      setDraft(null);
    }, SAVE_MS);
    return () => clearTimeout(timer);
  }, [draft, mutate]);

  if (!data) return null;
  const on = data.time !== null;
  const [hour = 21, minute = 0] = (draft ?? data.time ?? DEFAULT_TIME).split(':').map(Number);

  const askPermission = async () => {
    const state = await requestPermission(t('notifications.push.channel'));
    setPermission(state);
    if (state === 'granted') rebuildReminders();
  };

  const toggle = (next: boolean) => {
    setDraft(null);
    mutate(next ? DEFAULT_TIME : null);
    if (next && phoneRemindersAvailable) void askPermission();
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: `${colors.brand}1f` }]}>
          <BellRing color={on ? colors.brand : colors.muted} size={20} strokeWidth={1.9} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.ink }]}>{t('diary.reminder.title')}</Text>
          <Text style={[styles.hint, { color: colors.muted }]}>{t('diary.reminder.hint')}</Text>
        </View>
        <Switch
          accessibilityLabel={t('diary.reminder.title')}
          value={on}
          onValueChange={toggle}
          trackColor={{ false: colors.line, true: `${colors.brand}aa` }}
          thumbColor={on ? colors.brand : colors.muted}
        />
      </View>

      {on ? (
        <View style={styles.row}>
          <Text style={[styles.hint, styles.copy, { color: colors.muted }]}>
            {phoneRemindersAvailable ? t('diary.reminder.where') : t('notifications.push.unavailable')}
          </Text>
          <TimeWheel
            hour={hour}
            minute={minute}
            hourLabel={t('notifications.push.hours')}
            minuteLabel={t('notifications.push.minutes')}
            onChange={(h, m) => setDraft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)}
          />
        </View>
      ) : null}

      {/* The time is set (maybe on the site), but this phone may not notify yet. */}
      {on && phoneRemindersAvailable && permission !== null && permission !== 'granted' ? (
        <View style={[styles.denied, { borderColor: colors.line }]}>
          <Text style={[styles.hint, { color: colors.ink }]}>{t('notifications.push.denied')}</Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => void (permission === 'denied' ? Linking.openSettings() : askPermission())}
          >
            <Text style={[styles.link, { color: colors.brand }]}>
              {t(permission === 'denied' ? 'notifications.push.openSettings' : 'notifications.push.enable')}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {save.isError ? (
        <Text accessibilityRole="alert" style={[styles.hint, { color: colors.danger }]}>
          {t('diary.saveError')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, gap: 14, padding: 16 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  icon: { alignItems: 'center', borderRadius: 999, height: 42, justifyContent: 'center', width: 42 },
  copy: { flex: 1 },
  title: { fontFamily: fonts.semibold, fontSize: 15 },
  hint: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  denied: { borderRadius: 14, borderWidth: 1, gap: 6, padding: 12 },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
});
