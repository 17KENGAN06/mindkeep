import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppButton } from '../../components/ui';
import { userHasModule } from '../../config/appModules';
import { fonts } from '../../config/fonts';
import { useAuth } from '../auth/useAuth';
import { useFocusTimer } from '../focus/focusContext';
import { useTheme } from '../theme/useTheme';
import { requestPermission } from './localReminders';
import { phoneRemindersAvailable } from './notificationsModule';
import { rebuildReminders } from './useLocalReminders';
import { useReminderDevice, useSwitchReminders } from './useReminderDevice';

/** Asked once per phone when water or diary reminders are on on another device. */
export function ReminderOfferCard() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const withWater = userHasModule(user, 'nutrition');
  const withDiary = userHasModule(user, 'notes');
  const { data } = useReminderDevice(phoneRemindersAvailable && (withWater || withDiary));
  const switches = useSwitchReminders();
  // Next to the task timer this question only confuses: it waits for another visit.
  const timerOn = Boolean(useFocusTimer()?.focus);
  const [timerUsed, setTimerUsed] = useState(false);
  if (timerOn && !timerUsed) setTimerUsed(true);

  if (!phoneRemindersAvailable || !data || data.device.known || timerUsed) return null;
  const water = withWater && data.elsewhere.water;
  const diary = withDiary && data.elsewhere.diary;
  if (!water && !diary) return null;

  const accept = async () => {
    switches.mutate({ ...(water ? { water } : {}), ...(diary ? { diary } : {}) });
    if ((await requestPermission(t('notifications.push.channel'))) === 'granted') rebuildReminders();
  };
  return (
    <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <Text style={[styles.title, { color: colors.ink }]}>
        {t(`reminders.offer.${water && diary ? 'both' : water ? 'water' : 'diary'}`)}
      </Text>
      <Text style={[styles.body, { color: colors.muted }]}>{t('reminders.offer.body')}</Text>
      <View style={styles.buttons}>
        <View style={styles.button}>
          <AppButton label={t('reminders.offer.yes')} onPress={() => void accept()} />
        </View>
        <View style={styles.button}>
          <AppButton variant="ghost" label={t('reminders.offer.no')} onPress={() => switches.mutate({})} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, gap: 6, marginBottom: 14, padding: 16 },
  title: { fontFamily: fonts.semibold, fontSize: 16 },
  body: { fontFamily: fonts.regular, fontSize: 13.5, lineHeight: 19 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 8 },
  button: { flex: 1 },
});
