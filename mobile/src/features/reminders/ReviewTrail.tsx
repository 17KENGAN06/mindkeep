import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import { formatDate } from '../../utils/date';
import { useTheme } from '../theme/useTheme';
import type { TrailStep } from './reviewTrailSteps';

const isBehind = (step?: TrailStep) => step?.state === 'done' || step?.state === 'passed';

type ReviewTrailProps = {
  steps: TrailStep[];
  /** `sm` fits in a list row; `lg` adds the interval, or the date and status when known. */
  size?: 'sm' | 'lg';
};

/** The path of one material: day 3, day 7, day 30 (site: ReviewTrail). */
export function ReviewTrail({ steps, size = 'sm' }: ReviewTrailProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const at = steps.findIndex((step) => step.state === 'current' || step.state === 'overdue');
  const label = t('review.step', { current: at < 0 ? steps.length : at + 1, total: steps.length });
  const large = size === 'lg';

  const look = (step: TrailStep) => {
    switch (step.state) {
      case 'done':
        return { fill: colors.brand, edge: colors.brand, ink: colors.onBrand };
      case 'passed':
        return { fill: `${colors.brand}4d`, edge: 'transparent', ink: colors.ink };
      case 'current':
        return { fill: `${colors.brand}26`, edge: colors.brand, ink: colors.brand };
      case 'overdue':
        return { fill: `${colors.danger}1a`, edge: `${colors.danger}b3`, ink: colors.danger };
      default:
        return { fill: colors.panel, edge: colors.line, ink: colors.muted };
    }
  };
  const node = (step: TrailStep) => {
    const { fill, edge, ink } = look(step);
    const strong = step.state === 'current' || step.state === 'overdue';
    return (
      <View
        style={[
          large ? styles.nodeLarge : styles.node,
          { backgroundColor: fill, borderColor: edge, borderWidth: strong ? (large ? 2 : 1.5) : 1 },
        ]}
      >
        {step.state === 'done' ? (
          <AppIcon name="checkmark" size={large ? 20 : 12} color={ink} />
        ) : step.state === 'skipped' ? (
          <AppIcon name="remove" size={large ? 20 : 12} color={ink} />
        ) : (
          <Text style={[large ? styles.daysLarge : styles.days, { color: ink }]} allowFontScaling={false}>
            {step.days}
          </Text>
        )}
      </View>
    );
  };

  if (!large) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.small}>
        {steps.map((step, index) => (
          <View key={step.days} style={styles.small}>
            {index > 0 ? (
              <View
                style={[styles.link, { backgroundColor: isBehind(steps[index - 1]) ? colors.brand : colors.line }]}
              />
            ) : null}
            {node(step)}
          </View>
        ))}
      </View>
    );
  }

  const half = (visible: boolean, behind: boolean) => (
    <View
      style={[
        styles.half,
        { backgroundColor: visible ? (behind ? colors.brand : colors.line) : 'transparent' },
      ]}
    />
  );
  return (
    <View accessibilityLabel={label} style={styles.large}>
      {steps.map((step, index) => (
        <View key={step.days} style={styles.column}>
          <View style={styles.track}>
            {half(index > 0, isBehind(steps[index - 1]))}
            {node(step)}
            {half(index < steps.length - 1, isBehind(step))}
          </View>
          <Text style={[styles.when, { color: index === at ? colors.ink : colors.muted }]}>
            {step.date ? formatDate(step.date, language) : t(`materials.intervals.${step.interval}`)}
          </Text>
          {step.status ? (
            <Text style={[styles.status, { color: step.state === 'overdue' ? colors.danger : colors.muted }]}>
              {t(`materials.reminderStatus.${step.status}`)}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  small: { alignItems: 'center', flexDirection: 'row' },
  link: { height: 1.5, width: 9 },
  node: { alignItems: 'center', borderRadius: 999, height: 24, justifyContent: 'center', width: 24 },
  days: { fontFamily: fonts.semibold, fontSize: 10.5, includeFontPadding: false },
  large: { alignSelf: 'stretch', flexDirection: 'row' },
  column: { alignItems: 'center', flex: 1, minWidth: 0 },
  track: { alignItems: 'center', alignSelf: 'stretch', flexDirection: 'row', gap: 7 },
  half: { borderRadius: 1, flex: 1, height: 2 },
  nodeLarge: { alignItems: 'center', borderRadius: 999, height: 46, justifyContent: 'center', width: 46 },
  daysLarge: { fontFamily: fonts.semibold, fontSize: 15, includeFontPadding: false },
  when: { fontFamily: fonts.semibold, fontSize: 12, marginTop: 8, paddingHorizontal: 3, textAlign: 'center' },
  status: { fontFamily: fonts.regular, fontSize: 11.5, marginTop: 2, paddingHorizontal: 3, textAlign: 'center' },
});
