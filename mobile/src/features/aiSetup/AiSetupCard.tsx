import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../components/AppIcon';
import { AppButton } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import { useAiSetup } from './aiSetupContext';
import { useTourTarget } from './TourTarget';

/**
 * Entry to AI setup and the tour (site: AiSetupCard): Home, Sections and Settings. `tourId` lets the
 * tour's last stop point at it.
 */
export function AiSetupCard({ tourId }: { tourId?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { openAiSetup, startTour } = useAiSetup();
  const target = useTourTarget(tourId ?? '');
  const ref = tourId ? target : undefined;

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
  text: { fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 20 },
  compact: { borderRadius: 24, borderWidth: 1, gap: 12, padding: 14 },
  compactHead: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  icon: { alignItems: 'center', borderRadius: 14, height: 40, justifyContent: 'center', width: 40 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  // Side by side when both labels fit, one under the other on narrow phones / long languages.
  action: { flexBasis: 150, flexGrow: 1 },
});
