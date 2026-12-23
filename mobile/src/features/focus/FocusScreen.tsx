import Check from 'lucide-react-native/icons/check';
import Volume2 from 'lucide-react-native/icons/volume-2';
import VolumeX from 'lucide-react-native/icons/volume-x';
import type { ReactNode } from 'react';
import { Animated, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import type { FocusAction, FocusReport, FocusTimer } from '../../api/focus';
import { AppIcon } from '../../components/AppIcon';
import { useLayout } from '../../components/layout';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { hoursLabel } from '../diary/format';
import { useTheme } from '../theme/useTheme';
import { FocusRing } from './FocusRing';
import { saveFocusSettings, useFocusSettings } from './focusSettings';
import { SilenceButton, useAppear, useBackCloses } from './focusUi';
import { clockLabel } from './useFocus';

function SoundButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { sound } = useFocusSettings();
  const Icon = sound ? Volume2 : VolumeX;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: sound }}
      accessibilityLabel={t('focus.sound')}
      onPress={() => saveFocusSettings({ sound: !sound })}
      style={styles.sound}
    >
      <Icon color={sound ? colors.brand : colors.muted} size={21} />
    </Pressable>
  );
}

function Shell({
  label,
  closeLabel,
  onClose,
  onSilence,
  children,
}: {
  label: string;
  closeLabel: string;
  onClose: () => void;
  /** Set while a signal rings. */
  onSilence?: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const appear = useAppear();
  useBackCloses(onClose);
  return (
    <Animated.View
      accessibilityViewIsModal
      accessibilityLabel={label}
      style={[styles.layer, { backgroundColor: colors.bg, opacity: appear, paddingTop: insets.top + 6 }]}
    >
      <View style={styles.header}>
        {onSilence ? <SilenceButton onPress={onSilence} /> : <SoundButton />}
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={6} style={styles.close}>
          <Text style={[styles.closeText, { color: colors.muted }]}>{closeLabel}</Text>
          <AppIcon name="chevron-down" color={colors.muted} size={17} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.column}>{children}</View>
      </ScrollView>
    </Animated.View>
  );
}

type ScreenProps = {
  focus: FocusTimer;
  left: number;
  alerting: boolean;
  onSilence?: () => void;
  busy: boolean;
  failed: boolean;
  /** The phone does not let MindKeep notify: no signal once the app is closed. */
  notifyOff: boolean;
  onAct: (action: FocusAction) => void;
  onClose: () => void;
};

/** One task, one circle, at most two buttons at a time. */
export function FocusScreen({
  focus,
  left,
  alerting,
  onSilence,
  busy,
  failed,
  notifyOff,
  onAct,
  onClose,
}: ScreenProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width, height } = useLayout();
  const low = height < 700;
  const size = Math.round(Math.max(170, Math.min(304, width * 0.74, height * (low ? 0.32 : 0.42))));
  const resting = focus.phase === 'rest';
  const over = left <= 0;
  const step = { n: focus.part + 1, count: focus.parts };
  const lastPart = focus.part + 1 >= focus.parts;

  const caption = resting
    ? t(over ? 'focus.restOver' : 'focus.resting')
    : over
      ? t('focus.timeUp')
      : !focus.running
        ? t('focus.paused')
        : focus.parts > 1
          ? t('focus.part', step)
          : t('focus.working');
  const hint = resting
    ? t(over ? 'focus.restOverHint' : 'focus.restHint', step)
    : over
      ? t('focus.timeUpHint')
      : focus.parts > 1 && !lastPart
        ? focus.restSeconds > 0
          ? t('focus.workHintParts', { time: hoursLabel(focus.restSeconds / 60, t) })
          : t('focus.workHintNext')
        : t(focus.taskId ? 'focus.workHint' : 'focus.free.workHint');

  return (
    <Shell label={focus.title} closeLabel={t('focus.minimize')} onClose={onClose} onSilence={onSilence}>
      <Text accessibilityRole="header" numberOfLines={3} style={[styles.title, { color: colors.ink }]}>
        {focus.title}
      </Text>
      {focus.parts > 1 ? (
        <View style={styles.parts}>
          {Array.from({ length: focus.parts }, (_, index) => (
            <View
              key={index}
              style={[
                styles.part,
                {
                  backgroundColor:
                    index < focus.partsDone
                      ? colors.brand
                      : index === focus.part
                        ? `${colors.brand}66`
                        : `${colors.ink}1a`,
                },
              ]}
            />
          ))}
        </View>
      ) : null}

      <View style={low ? styles.ringLow : styles.ring}>
        <FocusRing
          size={size}
          share={focus.planSeconds > 0 ? left / focus.planSeconds : 0}
          resting={resting}
          still={over || !focus.running}
          alerting={alerting}
        >
          <Text
            accessibilityRole="timer"
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.1}
            style={[styles.clock, { color: colors.ink, fontSize: size * (left >= 3600 ? 0.18 : 0.23) }]}
          >
            {clockLabel(left)}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={1.3}
            style={[styles.caption, { color: colors.muted }]}
          >
            {caption}
          </Text>
        </FocusRing>
      </View>

      <Text style={[styles.hint, { color: colors.muted }]}>{hint}</Text>

      <View style={[styles.buttons, styles.twoButtons]}>
        {resting ? (
          <AppButton
            icon="play"
            label={t(over ? 'focus.nextPart' : 'focus.skipRest', step)}
            disabled={busy}
            onPress={() => onAct('next')}
          />
        ) : (
          <>
            {over ? null : (
              <AppButton
                icon={focus.running ? 'pause' : 'play'}
                label={t(focus.running ? 'focus.pause' : 'focus.resume')}
                disabled={busy}
                onPress={() => onAct(focus.running ? 'pause' : 'resume')}
              />
            )}
            <AppButton
              icon="checkmark"
              variant={over ? 'primary' : 'secondary'}
              label={t(
                !lastPart ? 'focus.partDone' : focus.taskId ? 'focus.taskDone' : 'focus.free.done',
              )}
              disabled={busy}
              onPress={() => onAct('done')}
            />
            {over ? (
              <AppButton
                icon="add"
                variant="secondary"
                label={t('focus.extend')}
                disabled={busy}
                onPress={() => onAct('extend')}
              />
            ) : null}
          </>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => onAct('stop')}
        style={({ pressed }) => [styles.stop, (pressed || busy) && styles.faded]}
      >
        <Text style={[styles.stopText, { color: colors.muted }]}>{t('focus.stop')}</Text>
      </Pressable>
      {failed ? (
        <Text accessibilityRole="alert" style={[styles.note, { color: colors.danger }]}>
          {t('focus.error')}
        </Text>
      ) : null}
      {notifyOff ? (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()}>
          <Text style={[styles.note, { color: colors.muted }]}>
            {t('focus.notifyOff')}{' '}
            <Text style={{ color: colors.brand, fontFamily: fonts.semibold }}>
              {t('notifications.push.openSettings')}
            </Text>
          </Text>
        </Pressable>
      ) : null}
    </Shell>
  );
}

/** How long it really took, next to the plan. */
export function FocusReportScreen({
  report,
  onSilence,
  onClose,
}: {
  report: FocusReport;
  onSilence?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const spent = Math.max(1, Math.round(report.spentSeconds / 60));
  const difference = report.minutes - spent;
  const partMinutes = report.partSeconds.map((seconds) =>
    seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0,
  );
  const planned = report.minutes / Math.max(1, report.partSeconds.length);
  const scale = Math.max(planned, ...partMinutes, 1);
  const tile = (label: string, minutes: number, strong: boolean) => (
    <View
      style={[
        styles.tile,
        strong
          ? { backgroundColor: `${colors.brand}1a`, borderColor: `${colors.brand}66` }
          : { backgroundColor: colors.panel, borderColor: colors.line },
      ]}
    >
      <Text style={[styles.tileLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.tileValue, { color: strong ? colors.brand : colors.ink }]}>
        {hoursLabel(minutes, t)}
      </Text>
    </View>
  );
  return (
    <Shell
      label={t('focus.report.title')}
      closeLabel={t('focus.report.close')}
      onClose={onClose}
      onSilence={onSilence}
    >
      <View style={[styles.done, { backgroundColor: colors.brand }]}>
        <Check color={colors.onBrand} size={36} />
      </View>
      <Text accessibilityRole="header" style={[styles.reportTitle, { color: colors.ink }]}>
        {t(report.taskId ? 'focus.report.title' : 'focus.timeUp')}
      </Text>
      <Text numberOfLines={3} style={[styles.reportTask, { color: colors.muted }]}>
        {report.title}
      </Text>
      <View style={styles.tiles}>
        {tile(t('focus.report.plan'), report.minutes, false)}
        {tile(t('focus.report.real'), spent, true)}
      </View>
      <Text style={[styles.hint, { color: colors.muted }]}>
        {difference === 0
          ? t('focus.report.exact')
          : t(difference > 0 ? 'focus.report.faster' : 'focus.report.longer', {
              time: hoursLabel(Math.abs(difference), t),
            })}
      </Text>
      {partMinutes.length > 1 ? (
        <View style={styles.bars}>
          {partMinutes.map((minutes, index) => (
            <View key={index} style={styles.barRow}>
              <Text style={[styles.barIndex, { color: colors.muted }]}>{index + 1}</Text>
              <View style={[styles.barTrack, { backgroundColor: `${colors.ink}14` }]}>
                <View
                  style={[
                    styles.barFill,
                    { backgroundColor: colors.brand, width: `${(minutes / scale) * 100}%` },
                  ]}
                />
              </View>
              <Text style={[styles.barTime, { color: colors.ink }]}>{hoursLabel(minutes, t)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.buttons}>
        <AppButton label={t('focus.report.ok')} onPress={onClose} />
      </View>
    </Shell>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, elevation: 45, zIndex: 45 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: 14,
  },
  sound: { alignItems: 'center', height: 44, justifyContent: 'center', width: 44 },
  close: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 10,
  },
  closeText: { fontFamily: fonts.medium, fontSize: 14 },
  body: { alignItems: 'center', flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20 },
  column: { alignItems: 'center', maxWidth: 440, width: '100%' },
  title: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 28, textAlign: 'center' },
  parts: { flexDirection: 'row', gap: 6, marginTop: 12, maxWidth: 240, width: '100%' },
  part: { borderRadius: 999, flex: 1, height: 6 },
  ring: { marginVertical: 24 },
  ringLow: { marginVertical: 14 },
  clock: { fontFamily: fonts.bold, fontVariant: ['tabular-nums'], textAlign: 'center' },
  caption: { fontFamily: fonts.medium, fontSize: 14, marginTop: 4, textAlign: 'center' },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 340,
    minHeight: 42,
    textAlign: 'center',
  },
  buttons: { alignSelf: 'center', gap: 10, marginTop: 14, maxWidth: 340, width: '100%' },
  // Room for two even when there is one: the circle does not jump between work and rest.
  twoButtons: { minHeight: 110 },
  stop: { alignItems: 'center', justifyContent: 'center', marginTop: 6, minHeight: 44, paddingHorizontal: 20 },
  stopText: { fontFamily: fonts.medium, fontSize: 14 },
  faded: { opacity: 0.5 },
  note: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 6,
    maxWidth: 340,
    textAlign: 'center',
  },
  done: { alignItems: 'center', borderRadius: 40, height: 80, justifyContent: 'center', width: 80 },
  reportTitle: { fontFamily: fonts.bold, fontSize: 24, marginTop: 20, textAlign: 'center' },
  reportTask: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, marginTop: 6, textAlign: 'center' },
  tiles: { flexDirection: 'row', gap: 12, marginVertical: 20, maxWidth: 360, width: '100%' },
  tile: { alignItems: 'center', borderRadius: 22, borderWidth: 1, flex: 1, gap: 4, padding: 16 },
  tileLabel: { fontFamily: fonts.regular, fontSize: 12.5 },
  tileValue: { fontFamily: fonts.bold, fontSize: 20, textAlign: 'center' },
  bars: { gap: 10, marginBottom: 12, maxWidth: 360, width: '100%' },
  barRow: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  barIndex: { fontFamily: fonts.regular, fontSize: 13, width: 18 },
  barTrack: { borderRadius: 999, flex: 1, height: 8, overflow: 'hidden' },
  barFill: { borderRadius: 999, height: 8 },
  barTime: { fontFamily: fonts.medium, fontSize: 13, minWidth: 72, textAlign: 'right' },
});
