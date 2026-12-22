import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import BatteryLow from 'lucide-react-native/icons/battery-low';
import Flame from 'lucide-react-native/icons/flame';
import Leaf from 'lucide-react-native/icons/leaf';
import { AppIcon } from '../../components/AppIcon';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import type { DiaryOverload, DiaryTodayHint } from '../../types/diary';
import { formatDayMonth, weekdayLong } from '../../utils/date';
import { useTheme } from '../theme/useTheme';
import { DiaryCard } from './DiaryCard';
import { hoursLabel } from './format';
import { useDiaryInsights } from './useDiary';
import { useLightenTomorrow } from './useLightenTomorrow';

/**
 * The gentle overload signal: what was done in the heavy days, how energy moved, and an offer to
 * make tomorrow light (moves tasks only after a confirmation).
 */
export function OverloadCard({ overload, today }: { overload: DiaryOverload; today: string }) {
  const { t, i18n } = useTranslation();
  const { colors, theme } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { plan, state, prepare, apply, cancel } = useLightenTomorrow(today, overload.normMinutes);
  const tired = overload.kind === 'tired';
  const Icon = tired ? BatteryLow : Flame;

  const facts = [
    t('diary.overload.done', {
      days: overload.streak,
      tasks: overload.tasksDone,
      time: hoursLabel(overload.minutes, t),
    }),
    overload.percentAbove !== null && overload.percentAbove > 0
      ? t('diary.overload.above', { percent: overload.percentAbove })
      : null,
    tired && overload.energyUsual !== null && overload.energyNow !== null
      ? t('diary.overload.energy', {
          from: overload.energyUsual.toLocaleString(language),
          to: overload.energyNow.toLocaleString(language),
        })
      : null,
  ].filter((fact): fact is string => fact !== null);

  // The plan is ready: ask before anything moves.
  useEffect(() => {
    if (!plan) return;
    Alert.alert(
      t('diary.overload.confirmTitle'),
      t('diary.overload.confirmText', {
        count: plan.move.length,
        time: hoursLabel(plan.minutes, t),
        tasks: plan.move.map((task) => task.title).join(', '),
        date: formatDayMonth(plan.target, language),
        left: hoursLabel(plan.leftMinutes, t),
      }),
      [
        { text: t('common.cancel'), style: 'cancel', onPress: cancel },
        { text: t('diary.overload.confirm'), onPress: () => void apply() },
      ],
      { cancelable: true, onDismiss: cancel, userInterfaceStyle: theme },
    );
    // Once per plan: the other values only word the question.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan]);

  return (
    <DiaryCard>
      <View style={styles.top}>
        <View style={[styles.icon, { backgroundColor: `${colors.brand}1f` }]}>
          <Icon color={colors.brand} size={21} strokeWidth={1.9} />
        </View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.ink }]}>
            {t(tired ? 'diary.overload.titleTired' : 'diary.overload.titleHeavy')}
          </Text>
          <Text style={[styles.small, { color: colors.muted }]}>
            {formatDayMonth(overload.from, language)} – {formatDayMonth(overload.to, language)}
          </Text>
        </View>
      </View>
      <View style={styles.facts}>
        {facts.map((fact) => (
          <Text key={fact} style={[styles.text, { color: colors.ink }]}>
            {fact}
          </Text>
        ))}
        <Text style={[styles.text, styles.advice, { color: colors.muted }]}>
          {t(tired ? 'diary.overload.adviceTired' : 'diary.overload.adviceHeavy')}
        </Text>
      </View>
      {state === 'done' ? (
        <View style={styles.done}>
          <AppIcon name="checkmark" color={colors.brand} size={18} />
          <Text style={[styles.title, { color: colors.brand }]}>{t('diary.overload.lightened')}</Text>
        </View>
      ) : (
        <AppButton
          size="small"
          variant="secondary"
          label={t('diary.overload.lightenTomorrow')}
          loading={state === 'loading' || state === 'moving'}
          onPress={() => void prepare()}
        />
      )}
      {state === 'nothing' ? (
        <Text style={[styles.small, { color: colors.muted }]}>{t('diary.overload.alreadyLight')}</Text>
      ) : null}
      {state === 'error' ? (
        <Text accessibilityRole="alert" style={[styles.small, { color: colors.danger }]}>
          {t('diary.overload.lightenError')}
        </Text>
      ) : null}
    </DiaryCard>
  );
}

function hintText(
  hint: DiaryTodayHint,
  t: (key: string, options?: Record<string, unknown>) => string,
  language: AppLanguage,
): string {
  if (hint.kind === 'afterHeavy') {
    return hint.normMinutes
      ? t('diary.hint.afterHeavyNorm', {
          time: hoursLabel(hint.minutes, t),
          norm: hoursLabel(hint.normMinutes, t),
        })
      : t('diary.hint.afterHeavy', { time: hoursLabel(hint.minutes, t) });
  }
  // The name stands inside a sentence here, so it keeps its own case rules.
  const day = weekdayInSentence(hint.weekday, language);
  if (hint.kind === 'lowEnergyDay') {
    return t('diary.hint.lowEnergyDay', {
      day,
      energy: hint.energy.toLocaleString(language),
      usual: hint.usualEnergy.toLocaleString(language),
    });
  }
  return t('diary.hint.goodDay', { day });
}

/** "monday" in languages that write weekdays small, "Monday" / "Montag" where they are names. */
function weekdayInSentence(weekday: number, language: AppLanguage): string {
  const name = weekdayLong(`2024-01-0${weekday}`, language);
  return language === 'en' || language === 'de' ? name : name.charAt(0).toLocaleLowerCase(language) + name.slice(1);
}

const HINT_KEY = 'mk_diary_hint_closed';

/**
 * The overload card when there is a signal; otherwise, with `hint`, one calm line for today from
 * the diary (it can be closed for the day). Nothing at all on ordinary days.
 */
export function OverloadNotice({ hint = false, onWhy }: { hint?: boolean; onWhy?: () => void }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { data } = useDiaryInsights();
  // undefined = still reading: the line waits rather than flashing up and away.
  const [closedOn, setClosedOn] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    void AsyncStorage.getItem(HINT_KEY)
      .then(setClosedOn)
      .catch(() => setClosedOn(null));
  }, []);

  if (data?.overload) return <OverloadCard overload={data.overload} today={data.today} />;
  if (!hint || !data?.todayHint || closedOn === undefined || closedOn === data.today) return null;

  return (
    <View style={[styles.hint, { backgroundColor: colors.panel, borderColor: colors.line }]}>
      <View style={[styles.icon, { backgroundColor: `${colors.brand}1f` }]}>
        <Leaf color={colors.brand} size={19} strokeWidth={1.9} />
      </View>
      <View style={styles.copy}>
        <Text style={[styles.eyebrow, { color: colors.brand }]}>{t('diary.hint.title')}</Text>
        <Text style={[styles.text, { color: colors.ink }]}>{hintText(data.todayHint, t, language)}</Text>
        {onWhy ? (
          <Pressable accessibilityRole="link" hitSlop={8} onPress={onWhy}>
            <Text style={[styles.why, { color: colors.muted }]}>{t('diary.hint.why')}</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('diary.hint.close')}
        hitSlop={12}
        onPress={() => {
          setClosedOn(data.today);
          void AsyncStorage.setItem(HINT_KEY, data.today).catch(() => undefined);
        }}
      >
        <AppIcon name="close" color={colors.muted} size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  icon: { alignItems: 'center', borderRadius: 999, height: 42, justifyContent: 'center', width: 42 },
  copy: { flex: 1, gap: 3 },
  title: { fontFamily: fonts.semibold, fontSize: 15.5 },
  small: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17 },
  facts: { gap: 3 },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  advice: { marginTop: 5 },
  done: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  hint: {
    alignItems: 'flex-start',
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
  },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 0.4, textTransform: 'uppercase' },
  why: { fontFamily: fonts.semibold, fontSize: 12.5, marginTop: 4 },
});
