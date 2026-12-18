import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { useAiSetup } from './aiSetupContext';
import { useTourTarget } from './TourTarget';

const STEPS: Array<{ key: 'describe' | 'check' | 'tour'; icon: AppIconName }> = [
  { key: 'describe', icon: 'create-outline' },
  { key: 'check', icon: 'clipboard-outline' },
  { key: 'tour', icon: 'compass-outline' },
];

/**
 * Entry to AI setup and the tour (site: AiSetupCard). `hero` is the big version on Home while the
 * account is still empty; the compact one sits in Sections and Settings. `tourId` lets the tour's
 * last stop point at it.
 */
export function AiSetupCard({ hero = false, tourId }: { hero?: boolean; tourId?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { openAiSetup, startTour } = useAiSetup();
  const target = useTourTarget(tourId ?? '');
  const ref = tourId ? target : undefined;

  if (hero) {
    return (
      <View
        ref={ref}
        collapsable={false}
        style={[styles.hero, { backgroundColor: `${colors.brand}17`, borderColor: `${colors.brand}66` }]}
      >
        <View style={[styles.badge, { backgroundColor: colors.brand }]}>
          <AppIcon name="sparkles-outline" size={13} color={colors.onBrand} />
          <Text style={[styles.badgeText, { color: colors.onBrand }]}>{t('aiSetup.badge')}</Text>
        </View>
        <Text style={[styles.heroTitle, { color: colors.ink }]}>{t('aiSetup.card.heroTitle')}</Text>
        <Text style={[styles.text, { color: colors.muted }]}>{t('aiSetup.card.heroText')}</Text>
        <View style={styles.steps}>
          {STEPS.map(({ key, icon }, index) => (
            <View key={key} style={[styles.step, { backgroundColor: `${colors.panel}b3`, borderColor: colors.line }]}>
              <View style={[styles.stepIcon, { backgroundColor: `${colors.brand}26` }]}>
                <AppIcon name={icon} size={14} color={colors.brand} />
              </View>
              <Text style={[styles.stepText, { color: colors.ink }]} numberOfLines={1}>
                <Text style={{ color: colors.muted }}>{index + 1}. </Text>
                {t(`aiSetup.card.steps.${key}`)}
              </Text>
            </View>
          ))}
        </View>
        <AppButton
          icon="sparkles-outline"
          size="large"
          label={t('aiSetup.card.month')}
          onPress={() => openAiSetup({ period: 'month' })}
        />
        <AppButton variant="secondary" label={t('aiSetup.card.week')} onPress={() => openAiSetup({ period: 'week' })} />
      </View>
    );
  }

  return (
    <View
      ref={ref}
      collapsable={false}
      style={[styles.compact, { backgroundColor: `${colors.brand}12`, borderColor: `${colors.brand}4d` }]}
    >
      <View style={styles.compactHead}>
        <View style={[styles.icon, { backgroundColor: colors.brand }]}>
          <AppIcon name="sparkles-outline" size={20} color={colors.onBrand} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: colors.ink }]}>{t('aiSetup.card.title')}</Text>
          <Text style={[styles.text, { color: colors.muted }]}>{t('aiSetup.card.text')}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <View style={styles.action}>
          <AppButton size="small" variant="secondary" icon="compass-outline" label={t('aiSetup.tour.start')} onPress={startTour} />
        </View>
        <View style={styles.action}>
          <AppButton size="small" icon="sparkles-outline" label={t('aiSetup.open')} onPress={() => openAiSetup()} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { borderRadius: 28, borderWidth: 1, gap: 12, padding: 18 },
  badge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { fontFamily: fonts.semibold, fontSize: 12.5 },
  heroTitle: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 29 },
  text: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 20 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  step: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingLeft: 6,
    paddingRight: 12,
    paddingVertical: 6,
  },
  stepIcon: { alignItems: 'center', borderRadius: 999, height: 26, justifyContent: 'center', width: 26 },
  stepText: { fontFamily: fonts.medium, fontSize: 13.5 },
  compact: { borderRadius: 24, borderWidth: 1, gap: 12, padding: 14 },
  compactHead: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  icon: { alignItems: 'center', borderRadius: 14, height: 40, justifyContent: 'center', width: 40 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  // Side by side when both labels fit, one under the other on narrow phones / long languages.
  action: { flexBasis: 150, flexGrow: 1 },
});
