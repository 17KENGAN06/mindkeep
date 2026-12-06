import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { getStepSourceStatus, openStepSettings, requestStepAccess, type StepSourceStatus } from './stepSource';
import { setStepAutoEnabled, useStepAutoEnabled } from './stepSync';

/** Upper bound the server accepts for steps added by hand in one day. */
export const MAX_EXTRA_STEPS = 200000;

const HEALTH_CONNECT_STORE = 'market://details?id=com.google.android.apps.healthdata';

/** The goal was reached by counted steps (phone + added), not only by the manual tick. */
export function stepsReachedByCount(
  row: { deviceCount?: number | null; extraSteps?: number },
  goal: number,
): boolean {
  return (row.deviceCount ?? 0) + (row.extraSteps ?? 0) >= goal;
}

type Notice = 'denied' | 'unavailable' | 'needsProvider' | null;

const PROMO_HIDDEN_KEY = 'mindkeep.steps.promoHidden';

/** Shared state for the automatic-counting switch: source check, access prompt, notices. */
function useStepAuto() {
  const { enabled, loaded } = useStepAutoEnabled();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [source, setSource] = useState<StepSourceStatus | null>(null);

  useEffect(() => {
    let alive = true;
    void getStepSourceStatus().then((status) => {
      if (alive) setSource(status);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = async (next: boolean) => {
    setNotice(null);
    if (!next) {
      await setStepAutoEnabled(false);
      return;
    }
    setBusy(true);
    try {
      const access = await requestStepAccess();
      if (access === 'granted') await setStepAutoEnabled(true);
      else setNotice(access);
    } finally {
      setBusy(false);
    }
  };

  return { enabled, loaded, busy, notice, source, toggle };
}

function StepAutoNotice({ notice }: { notice: Notice }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (!notice) return null;
  const text =
    notice === 'denied'
      ? t('fuel.stepsAutoDenied')
      : notice === 'needsProvider'
        ? t('fuel.stepsAutoNeedsHealthConnect')
        : t('fuel.stepsAutoUnavailable');
  return (
    <View style={styles.noticeRow}>
      <AppIcon name="information-circle-outline" size={16} color={colors.muted} />
      <View style={styles.noticeCopy}>
        <Text style={[styles.small, styles.noticeText, { color: colors.ink }]}>{text}</Text>
        {notice !== 'unavailable' ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => (notice === 'needsProvider' ? void Linking.openURL(HEALTH_CONNECT_STORE) : openStepSettings())}
          >
            <Text style={[styles.link, { color: colors.brand }]}>{t('fuel.stepsOpenSettings')}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function sourceHint(t: (key: string) => string): string {
  return Platform.OS === 'ios' ? t('fuel.stepsAutoHintIos') : t('fuel.stepsAutoHintAndroid');
}

/**
 * Automatic counting inside the steps card:
 * - off and not dismissed: a "New" card that says what it does, with Turn on / Not now;
 * - otherwise: one compact row with a switch.
 * Hidden on phones that cannot count steps (and in Expo Go on Android).
 */
export function StepsAutoToggle() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { enabled, loaded, busy, notice, source, toggle } = useStepAuto();
  const [promoHidden, setPromoHidden] = useState<boolean | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem(PROMO_HIDDEN_KEY)
      .then((value) => setPromoHidden(value === '1'))
      .catch(() => setPromoHidden(false));
  }, []);

  const hidePromo = () => {
    setPromoHidden(true);
    void AsyncStorage.setItem(PROMO_HIDDEN_KEY, '1').catch(() => undefined);
  };

  if (!loaded || source === null || promoHidden === null) return null;
  if (source === 'unavailable' && !enabled) return null;

  if (!enabled && !promoHidden) {
    return (
      <View style={[styles.promo, { backgroundColor: `${colors.brand}14`, borderColor: `${colors.brand}55` }]}>
        <View style={styles.promoHead}>
          <View style={[styles.promoIcon, { backgroundColor: colors.brand }]}>
            <AppIcon name="footsteps-outline" size={18} color={colors.onBrand} />
          </View>
          <View style={styles.promoCopy}>
            <View style={[styles.badge, { backgroundColor: `${colors.brand}26` }]}>
              <Text style={[styles.badgeText, { color: colors.brand }]}>{t('fuel.stepsNewBadge')}</Text>
            </View>
            <Text style={[styles.promoTitle, { color: colors.ink }]}>{t('fuel.stepsPromoTitle')}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('fuel.stepsPromoLater')} hitSlop={10} onPress={hidePromo}>
            <AppIcon name="close" size={18} color={colors.muted} />
          </Pressable>
        </View>
        <Text style={[styles.promoText, { color: colors.ink }]}>{t('fuel.stepsPromoText')}</Text>
        <Text style={[styles.small, { color: colors.muted }]}>
          {sourceHint(t)} {t('fuel.stepsPrivacy')}
        </Text>
        <View style={styles.promoActions}>
          <AppButton label={t('fuel.stepsPromoEnable')} loading={busy} onPress={() => void toggle(true)} />
          <AppButton variant="ghost" label={t('fuel.stepsPromoLater')} onPress={hidePromo} />
        </View>
        <StepAutoNotice notice={notice} />
      </View>
    );
  }

  return (
    <View style={styles.compact}>
      <View style={styles.autoRow}>
        <View style={[styles.dot, { backgroundColor: enabled ? colors.brand : colors.line }]} />
        <Text style={[styles.compactTitle, { color: colors.ink }]}>
          {enabled ? t('fuel.stepsAutoOn') : t('fuel.stepsAutoTitle')}
        </Text>
        <Switch
          accessibilityLabel={t('fuel.stepsAutoTitle')}
          disabled={busy}
          value={enabled}
          onValueChange={(next) => void toggle(next)}
          trackColor={{ false: colors.line, true: `${colors.brand}aa` }}
          thumbColor={enabled ? colors.brand : colors.muted}
        />
      </View>
      <StepAutoNotice notice={notice} />
    </View>
  );
}

/** Settings → sections, under Nutrition: the same switch with the full explanation. */
export function StepsAutoSetting() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { enabled, loaded, busy, notice, source, toggle } = useStepAuto();
  const unavailable = source === 'unavailable';
  return (
    <View style={[styles.setting, { backgroundColor: colors.panel, borderColor: enabled ? colors.brand : colors.line }]}>
      <View style={styles.autoRow}>
        <View style={[styles.promoIcon, { backgroundColor: `${colors.brand}1f` }]}>
          <AppIcon name="footsteps-outline" size={18} color={colors.brand} />
        </View>
        <View style={styles.autoCopy}>
          <Text style={[styles.autoTitle, { color: colors.ink }]}>{t('fuel.stepsAutoTitle')}</Text>
          <Text style={[styles.small, { color: colors.muted }]}>{t('fuel.stepsPromoText')}</Text>
        </View>
        <Switch
          accessibilityLabel={t('fuel.stepsAutoTitle')}
          disabled={!loaded || busy || (unavailable && !enabled)}
          value={enabled}
          onValueChange={(next) => void toggle(next)}
          trackColor={{ false: colors.line, true: `${colors.brand}aa` }}
          thumbColor={enabled ? colors.brand : colors.muted}
        />
      </View>
      <Text style={[styles.small, { color: colors.muted }]}>
        {sourceHint(t)} {t('fuel.stepsPrivacy')}
      </Text>
      <StepAutoNotice notice={notice ?? (unavailable ? 'unavailable' : null)} />
    </View>
  );
}
type StepsProgressProps = {
  goal: number;
  deviceCount: number | null;
  extraSteps: number;
  disabled?: boolean;
  /** Saves the new total of steps added by hand (absolute, not a delta). */
  onSetExtra: (extraSteps: number) => void;
};

/**
 * Day total = phone steps + steps added by hand; the goal is met once the total reaches it.
 * Adding steps (treadmill, phone left at home) adds to what is already there.
 */
export function StepsProgress({ goal, deviceCount, extraSteps, disabled = false, onSetExtra }: StepsProgressProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const format = (value: number) => value.toLocaleString(i18n.resolvedLanguage ?? 'en');
  const total = (deviceCount ?? 0) + extraSteps;
  const percent = Math.min(100, Math.round((total / Math.max(goal, 1)) * 100));
  const met = total >= goal;

  const onAdd = () => {
    const value = Math.round(Number(draft.replace(/\s/g, '')));
    if (!Number.isFinite(value) || value < 1 || extraSteps + value > MAX_EXTRA_STEPS) {
      setError(t('fuel.stepsAddError'));
      return;
    }
    setError(null);
    setDraft('');
    onSetExtra(extraSteps + value);
  };

  return (
    <View style={styles.progress}>
      <View style={styles.totalRow}>
        <View style={styles.totalLeft}>
          <AppIcon name="footsteps-outline" size={18} color={colors.brand} />
          <Text style={[styles.total, { color: colors.ink }]}>
            {format(total)} / {format(goal)}
          </Text>
        </View>
        <Text style={[styles.percent, { color: met ? colors.brand : colors.muted }]}>{percent}%</Text>
      </View>
      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: goal, now: Math.min(total, goal) }}
        style={[styles.bar, { backgroundColor: colors.line }]}
      >
        <View style={[styles.barFill, { backgroundColor: colors.brand, width: `${percent}%` }]} />
      </View>
      <Text style={[styles.small, { color: colors.muted }]}>
        {t('fuel.stepsBreakdown', { device: format(deviceCount ?? 0), extra: format(extraSteps) })}
      </Text>

      <Text style={[styles.label, { color: colors.muted }]}>{t('fuel.stepsAddLabel')}</Text>
      <View style={styles.addRow}>
        <TextInput
          keyboardType="number-pad"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={onAdd}
          returnKeyType="done"
          style={[styles.input, { backgroundColor: colors.bg, borderColor: error ? colors.danger : colors.line, color: colors.ink }]}
        />
        <AppButton label={t('fuel.stepsAdd')} icon="add" disabled={disabled || !draft.trim()} onPress={onAdd} />
      </View>
      {error ? <Text style={[styles.small, { color: colors.danger }]}>{error}</Text> : null}
      {extraSteps > 0 ? (
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => onSetExtra(0)}>
          <Text style={[styles.link, { color: colors.muted }]}>{t('fuel.stepsResetExtra')}</Text>
        </Pressable>
      ) : null}
      <Text style={[styles.small, { color: colors.muted }]}>{t('fuel.stepsSumHint')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  autoRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  autoCopy: { flex: 1, gap: 2, minWidth: 0 },
  autoTitle: { fontFamily: fonts.semibold, fontSize: 14 },
  promo: { borderRadius: 18, borderWidth: 1, gap: 10, padding: 14 },
  promoHead: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  promoIcon: { alignItems: 'center', borderRadius: 12, height: 36, justifyContent: 'center', width: 36 },
  promoCopy: { alignItems: 'flex-start', flex: 1, gap: 4 },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontFamily: fonts.bold, fontSize: 10, letterSpacing: 0.6, textTransform: 'uppercase' },
  promoTitle: { fontFamily: fonts.bold, fontSize: 16 },
  promoText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  promoActions: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  compact: { gap: 6 },
  dot: { borderRadius: 999, height: 8, width: 8 },
  compactTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 14 },
  setting: { borderRadius: 16, borderWidth: 1, gap: 8, padding: 14 },
  noticeRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 8 },
  noticeCopy: { flex: 1, gap: 4 },
  noticeText: { fontFamily: fonts.medium },
  small: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 17 },
  link: { fontFamily: fonts.semibold, fontSize: 13 },
  label: { fontFamily: fonts.semibold, fontSize: 13, marginTop: 4 },
  progress: { gap: 6 },
  totalRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  totalLeft: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  total: { fontFamily: fonts.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
  percent: { fontFamily: fonts.semibold, fontSize: 13 },
  bar: { borderRadius: 999, height: 8, overflow: 'hidden' },
  barFill: { borderRadius: 999, height: '100%' },
  addRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
