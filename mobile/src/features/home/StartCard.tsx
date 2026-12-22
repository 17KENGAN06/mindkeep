import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { CardSheen } from '../../components/CardSheen';
import { AppButton } from '../../components/ui';
import { selectedModules, userHasModule, type AppModule } from '../../config/appModules';
import { fonts } from '../../config/fonts';
import { useAiSetup } from '../aiSetup/aiSetupContext';
import { mapAuthError } from '../auth/mapAuthError';
import { useAuth } from '../auth/useAuth';
import { useCreateTask } from '../tasks/useDailyTasks';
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

/**
 * Home while nothing is planned (site: StartCard): one question, two ways to begin — a plan from AI
 * or the first task by hand. `withSections` adds the switched-on sections, for a brand-new account
 * that sees nothing else on Home yet.
 */
export function StartCard({
  today,
  withSections,
  onOpen,
}: {
  today: string;
  withSections: boolean;
  onOpen: (screen: SectionScreen) => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { openAiSetup } = useAiSetup();
  const createTask = useCreateTask();
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const enabled = selectedModules(user);
  const withTasks = userHasModule(user, 'tasks');

  const onAdd = async () => {
    const value = title.trim();
    if (!value || createTask.isPending) return;
    setError(null);
    try {
      await createTask.mutateAsync({ title: value, minutes: 30, date: today });
      setTitle('');
    } catch (caught) {
      setError(mapAuthError(caught, t));
    }
  };

  return (
    <View style={styles.root}>
      <View style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}>
        <CardSheen radius={28} />
        <View style={styles.copy}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {t('dashboard.start.title')}
          </Text>
          <Text style={[styles.text, { color: colors.muted }]}>{t('dashboard.start.hint')}</Text>
        </View>

        <View style={[styles.way, { backgroundColor: `${colors.brand}17`, borderColor: `${colors.brand}66` }]}>
          <View style={styles.wayHead}>
            <View style={[styles.icon, { backgroundColor: colors.brand }]}>
              <AppIcon name="sparkles-outline" size={20} color={colors.onBrand} />
            </View>
            <Text style={[styles.wayTitle, { color: colors.ink }]}>{t('dashboard.start.aiTitle')}</Text>
          </View>
          <Text style={[styles.text, { color: colors.muted }]}>{t('dashboard.start.aiText')}</Text>
          <AppButton
            icon="sparkles-outline"
            label={t('aiSetup.card.month')}
            onPress={() => openAiSetup({ period: 'month' })}
          />
        </View>

        <View style={[styles.way, { backgroundColor: `${colors.ink}08`, borderColor: colors.line }]}>
          <View style={styles.wayHead}>
            <View style={[styles.icon, { backgroundColor: `${colors.brand}1f` }]}>
              <AppIcon name={withTasks ? 'checkbox-outline' : 'repeat-outline'} size={20} color={colors.brand} />
            </View>
            <Text style={[styles.wayTitle, { color: colors.ink }]}>
              {t(withTasks ? 'dashboard.start.taskTitle' : 'dashboard.start.habitTitle')}
            </Text>
          </View>
          <Text style={[styles.text, { color: colors.muted }]}>
            {t(withTasks ? 'dashboard.start.taskText' : 'dashboard.start.habitText')}
          </Text>
          {withTasks ? (
            <View style={[styles.field, { backgroundColor: colors.panel, borderColor: colors.line }]}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                maxLength={200}
                placeholder={t('dashboard.start.taskPlaceholder')}
                placeholderTextColor={colors.muted}
                accessibilityLabel={t('dashboard.start.taskTitle')}
                returnKeyType="done"
                onSubmitEditing={() => void onAdd()}
                style={[styles.input, { color: colors.ink }]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('tasks.save')}
                disabled={!title.trim() || createTask.isPending}
                onPress={() => void onAdd()}
                style={({ pressed }) => [
                  styles.add,
                  { backgroundColor: colors.brand, opacity: !title.trim() ? 0.4 : pressed ? 0.8 : 1 },
                ]}
              >
                {createTask.isPending ? (
                  <ActivityIndicator color={colors.onBrand} />
                ) : (
                  <AppIcon name="add" size={22} color={colors.onBrand} />
                )}
              </Pressable>
            </View>
          ) : (
            <AppButton
              variant="secondary"
              trailingIcon="chevron-forward"
              label={t('aiSetup.tour.sections.habits')}
              onPress={() => onOpen('Rhythm')}
            />
          )}
          {error ? <Text style={[styles.text, { color: colors.danger }]}>{error}</Text> : null}
        </View>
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
  copy: { gap: 4 },
  title: { fontFamily: fonts.display, fontSize: 23, letterSpacing: -0.4, lineHeight: 28 },
  text: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  way: { borderRadius: 20, borderWidth: 1, gap: 12, padding: 14 },
  wayHead: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  wayTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 16.5, lineHeight: 21 },
  icon: { alignItems: 'center', borderRadius: 14, height: 40, justifyContent: 'center', width: 40 },
  field: { alignItems: 'center', borderRadius: 999, borderWidth: 1, flexDirection: 'row', padding: 4 },
  input: { flex: 1, fontFamily: fonts.regular, fontSize: 15, minHeight: 44, paddingHorizontal: 14, paddingVertical: 8 },
  add: { alignItems: 'center', borderRadius: 999, height: 44, justifyContent: 'center', width: 44 },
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
