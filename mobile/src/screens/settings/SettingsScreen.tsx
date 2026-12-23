import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SectionScrollView } from '../../components/SectionScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { AppIcon } from '../../components/AppIcon';
import { AppButton, ChoiceChip } from '../../components/ui';
import { TimezoneSuggestion } from '../../components/TimezoneSuggestion';
import { APP_MODULES, selectedModules, type AppModule } from '../../config/appModules';
import { mapAuthError } from '../../features/auth/mapAuthError';
import { useAuth } from '../../features/auth/useAuth';
import {
  useNutritionSettings,
  useUpdateNutritionSettings,
} from '../../features/nutrition/useNutrition';
import { ReminderSettingsCard } from '../../features/notifications/ReminderSettingsCard';
import { StepsAutoSetting } from '../../features/steps/StepsPanel';
import { useRefreshOnFocus } from '../../features/sync/useRefreshOnFocus';
import { userHasModule } from '../../config/appModules';
import { DeviceReminderCard, ReminderSoundCard } from '../../features/notifications/DeviceReminder';
import { useTheme } from '../../features/theme/useTheme';
import { fonts } from '../../config/fonts';
import { AiSetupCard } from '../../features/aiSetup/AiSetupCard';

export function SettingsScreen() {
  const { t } = useTranslation();
  useRefreshOnFocus('auth', 'nutrition');
  const { colors, theme, setTheme } = useTheme();
  const { user, updateWorkspace } = useAuth();
  const [modules, setModules] = useState<AppModule[]>(() => selectedModules(user));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const nutritionEnabled = modules.includes('nutrition');
  const nutritionSettings = useNutritionSettings(nutritionEnabled);
  const updateNutrition = useUpdateNutritionSettings();
  const [macros, setMacros] = useState<boolean | null>(null);
  const savedMacros = nutritionSettings.data?.settings.macrosEnabled ?? null;
  const macrosOn = macros ?? savedMacros ?? false;

  const toggle = (module: AppModule) => {
    setSaved(false);
    setModules((current) =>
      current.includes(module) ? current.filter((item) => item !== module) : [...current, module],
    );
  };

  const onSave = async () => {
    if (modules.length === 0) {
      setError(t('settings.needOne'));
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await updateWorkspace({ enabledModules: modules });
      if (nutritionEnabled && macros != null && macros !== savedMacros) {
        await updateNutrition.mutateAsync({ macrosEnabled: macros });
      }
      setSaved(true);
    } catch (caught) {
      setError(mapAuthError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['bottom']}>
      <SectionScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <Text style={[styles.lead, { color: colors.muted }]}>{t('settings.subtitle')}</Text>
        <AiSetupCard />
        <Text style={[styles.section, { color: colors.ink }]}>{t('settings.modulesTitle')}</Text>
        <Text style={[styles.hint, { color: colors.muted }]}>{t('settings.modulesHint')}</Text>
        {APP_MODULES.map((module) => {
          const on = modules.includes(module);
          return (
            <Pressable accessibilityRole="button"
              key={module}
              onPress={() => toggle(module)}
              style={[
                styles.card,
                { borderColor: on ? colors.brand : colors.line, backgroundColor: colors.panel },
              ]}
            >
              <View
                style={[
                  styles.check,
                  { borderColor: on ? colors.brand : colors.line, backgroundColor: on ? colors.brand : 'transparent' },
                ]}
              >
                {on ? <AppIcon name="checkmark" color={colors.onBrand} size={14} /> : null}
              </View>
              <View style={styles.copy}>
                <Text style={[styles.cardTitle, { color: colors.ink }]}>
                  {t(`onboarding.modules.${module}.title`)}
                </Text>
                <Text style={[styles.cardHint, { color: colors.muted }]}>
                  {t(`onboarding.modules.${module}.text`)}
                </Text>
              </View>
            </Pressable>
          );
        })}

        {nutritionEnabled ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: macrosOn }}
            onPress={() => {
              setSaved(false);
              setMacros(!macrosOn);
            }}
            style={[
              styles.card,
              { borderColor: macrosOn ? colors.brand : colors.line, backgroundColor: colors.panel },
            ]}
          >
            <View
              style={[
                styles.check,
                {
                  borderColor: macrosOn ? colors.brand : colors.line,
                  backgroundColor: macrosOn ? colors.brand : 'transparent',
                },
              ]}
            >
              {macrosOn ? <AppIcon name="checkmark" color={colors.onBrand} size={14} /> : null}
            </View>
            <View style={styles.copy}>
              <Text style={[styles.cardTitle, { color: colors.ink }]}>
                {t('settings.macrosTitle')}
              </Text>
              <Text style={[styles.cardHint, { color: colors.muted }]}>
                {t('settings.macrosHint')}
              </Text>
            </View>
          </Pressable>
        ) : null}

        {/* Per phone and instant (no Save): the switch asks for step access when turned on. */}
        {nutritionEnabled ? <StepsAutoSetting /> : null}

        <AppButton label={t('common.save')} loading={busy} onPress={() => void onSave()} />
        {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
        {saved ? <Text style={[styles.ok, { color: colors.brand }]}>{t('settings.saved')}</Text> : null}

        <Text style={[styles.section, { color: colors.ink }]}>{t('settings.appearanceTitle')}</Text>
        <Text style={[styles.hint, { color: colors.muted }]}>{t('common.theme')}</Text>
        <View style={styles.row}>
          {(
            [
              { mode: 'light' as const, label: t('common.themeLight'), icon: 'sunny-outline' as const },
              { mode: 'dark' as const, label: t('common.themeDark'), icon: 'moon-outline' as const },
            ]
          ).map((option) => {
            return (
              <ChoiceChip
                key={option.mode}
                icon={option.icon}
                label={option.label}
                selected={theme === option.mode}
                onPress={() => setTheme(option.mode)}
              />
            );
          })}
        </View>
        <Text style={[styles.hint, { color: colors.muted }]}>{t('common.language')}</Text>
        <LanguageSwitcher />
        <Text style={[styles.section, { color: colors.ink }]}>{t('notifications.push.settingsTitle')}</Text>
        <ReminderSettingsCard />
        {userHasModule(user, 'nutrition') ? <DeviceReminderCard kind="water" /> : null}
        {userHasModule(user, 'notes') ? <DeviceReminderCard kind="diary" /> : null}
        <ReminderSoundCard />
        <Text style={[styles.section, { color: colors.ink }]}>{t('common.timezone')}</Text>
        <Text style={[styles.hint, { color: colors.muted }]}>{t('common.timezoneHint')}</Text>
        <TimezoneSuggestion variant="settings" />
      </SectionScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  lead: { fontFamily: fonts.regular, fontSize: 15, marginBottom: 20 },
  section: { fontSize: 18, fontFamily: fonts.bold, marginTop: 20, marginBottom: 8 },
  hint: { fontFamily: fonts.regular, fontSize: 13, marginBottom: 12 },
  card: { borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, marginBottom: 10, padding: 14 },
  check: { alignItems: 'center', borderRadius: 6, borderWidth: 1, height: 22, justifyContent: 'center', marginTop: 2, width: 22 },
  copy: { flex: 1 },
  cardTitle: { fontSize: 16, fontFamily: fonts.bold },
  cardHint: { fontFamily: fonts.regular, fontSize: 13, marginTop: 4 },
  error: { marginTop: 10 },
  ok: { marginTop: 10, fontFamily: fonts.semibold },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
});
