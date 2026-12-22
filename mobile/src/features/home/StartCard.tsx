import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { CardSheen } from '../../components/CardSheen';
import { AppButton } from '../../components/ui';
import { selectedModules, type AppModule } from '../../config/appModules';
import { fonts } from '../../config/fonts';
import { useAiSetup } from '../aiSetup/aiSetupContext';
import { useAuth } from '../auth/useAuth';
import { useTheme } from '../theme/useTheme';

type SectionScreen = 'TasksHome' | 'Diary' | 'Rhythm' | 'Fuel' | 'ReviewInbox' | 'Finance';

const SECTIONS: { module: AppModule; screen: SectionScreen; icon: AppIconName }[] = [
  { module: 'tasks', screen: 'TasksHome', icon: 'checkbox-outline' },
  { module: 'notes', screen: 'Diary', icon: 'journal-outline' },
  { module: 'habits', screen: 'Rhythm', icon: 'repeat-outline' },
  { module: 'nutrition', screen: 'Fuel', icon: 'restaurant-outline' },
  { module: 'review', screen: 'ReviewInbox', icon: 'school-outline' },
  { module: 'finance', screen: 'Finance', icon: 'wallet-outline' },
];

/** How many of the AI window's ideas are shown on the card. */
const IDEAS = 4;

/**
 * Home while nothing is planned (site: StartCard): one way to begin, a plan from AI. Tapping an idea
 * opens the AI window with it picked. `withSections` adds the switched-on sections, for a brand-new
 * account that sees nothing else on Home yet.
 */
export function StartCard({
  withSections,
  onOpen,
}: {
  withSections: boolean;
  onOpen: (screen: SectionScreen) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { openAiSetup } = useAiSetup();
  const enabled = selectedModules(user);
  const allIdeas = t('aiSetup.quick.ideas', { returnObjects: true });
  const ideas = Array.isArray(allIdeas) ? (allIdeas as string[]).slice(0, IDEAS) : [];

  return (
    <View style={styles.root}>
      <View style={[styles.card, { backgroundColor: colors.panel, borderColor: `${colors.brand}66` }]}>
        <CardSheen radius={28} />
        <View style={styles.head}>
          <View style={[styles.icon, { backgroundColor: colors.brand }]}>
            <AppIcon name="sparkles-outline" size={20} color={colors.onBrand} />
          </View>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {t('dashboard.start.aiTitle')}
          </Text>
        </View>
        <Text style={[styles.text, { color: colors.muted }]}>{t('dashboard.start.aiText')}</Text>

        <View style={styles.ideas}>
          {ideas.map((idea) => (
            <Pressable
              key={idea}
              accessibilityRole="button"
              onPress={() => openAiSetup({ period: 'month', ideas: [idea] })}
              style={({ pressed }) => [
                styles.idea,
                { backgroundColor: `${colors.brand}14`, borderColor: pressed ? colors.brand : `${colors.brand}33` },
              ]}
            >
              <AppIcon name="add" size={16} color={colors.brand} />
              <Text style={[styles.ideaText, { color: colors.ink }]}>{idea}</Text>
            </Pressable>
          ))}
        </View>
        <AppButton
          size="large"
          icon="sparkles-outline"
          label={t('dashboard.start.aiButton')}
          onPress={() => openAiSetup({ period: 'month' })}
        />
      </View>

      {withSections ? (
        <View style={styles.sections}>
          <Text style={[styles.sectionsTitle, { color: colors.muted }]}>{t('dashboard.start.sections')}</Text>
          {SECTIONS.filter(({ module }) => enabled.includes(module)).map(({ module, screen, icon }) => (
            <Pressable
              key={module}
              accessibilityRole="button"
              onPress={() => onOpen(screen)}
              style={({ pressed }) => [
                styles.section,
                { backgroundColor: colors.panel, borderColor: pressed ? `${colors.brand}80` : colors.line },
              ]}
            >
              <View style={[styles.icon, { backgroundColor: `${colors.brand}1f` }]}>
                <AppIcon name={icon} size={20} color={colors.brand} />
              </View>
              <View style={styles.sectionCopy}>
                <Text style={[styles.sectionName, { color: colors.ink }]}>
                  {t(`aiSetup.tour.sections.${module}`)}
                </Text>
                <Text style={[styles.sectionText, { color: colors.muted }]}>{t(`onboarding.short.${module}`)}</Text>
              </View>
              <AppIcon name="chevron-forward" size={16} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 20, marginBottom: 14 },
  card: { borderRadius: 28, borderWidth: 1, gap: 14, overflow: 'hidden', padding: 18 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 23, letterSpacing: -0.4, lineHeight: 28 },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  icon: { alignItems: 'center', borderRadius: 14, height: 40, justifyContent: 'center', width: 40 },
  // Two in a row on a phone, all four in one row on a tablet.
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: 150,
    flexDirection: 'row',
    flexGrow: 1,
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ideaText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 17 },
  sections: { gap: 9 },
  sectionsTitle: { fontFamily: fonts.medium, fontSize: 13.5, paddingHorizontal: 4 },
  section: {
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  sectionCopy: { flex: 1, gap: 2 },
  sectionName: { fontFamily: fonts.semibold, fontSize: 15 },
  sectionText: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17 },
});
