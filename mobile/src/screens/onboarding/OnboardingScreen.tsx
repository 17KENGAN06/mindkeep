import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '../../components/BrandMark';
import { AppButton } from '../../components/ui';
import { APP_MODULES, type AppModule } from '../../config/appModules';
import { mapAuthError } from '../../features/auth/mapAuthError';
import { useAuth } from '../../features/auth/useAuth';
import { useTheme } from '../../features/theme/useTheme';
import { fonts } from '../../config/fonts';
import { useLayout } from '../../components/layout';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { getStepSourceStatus, requestStepAccess } from '../../features/steps/stepSource';
import { setStepAutoEnabled } from '../../features/steps/stepSync';
import { isReduceMotion } from '../../features/a11y/reduceMotion';

/** Tablets: the list keeps a readable column in the middle of the screen. */
const TABLET_COLUMN = 600;

const MODULE_ICONS: Record<AppModule, AppIconName> = {
  tasks: 'checkbox-outline',
  review: 'school-outline',
  notes: 'document-text-outline',
  habits: 'repeat-outline',
  finance: 'wallet-outline',
  nutrition: 'restaurant-outline',
};

/** One screen, same as the website: tick the sections you want, then start. Tasks are ticked to begin with. */
export function OnboardingScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const layout = useLayout();
  const { completeOnboarding, logout } = useAuth();
  const [picked, setPicked] = useState<AppModule[]>(['tasks']);
  const [macros, setMacros] = useState(false);
  // Automatic step counting is offered only where this phone can count steps.
  const [stepsAuto, setStepsAuto] = useState(false);
  const [stepsAvailable, setStepsAvailable] = useState(false);
  useEffect(() => {
    void getStepSourceStatus().then((status) => setStepsAvailable(status === 'available'));
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nutrition = picked.includes('nutrition');

  // The list can be longer than the screen. Until its end has been on screen, the main button leads
  // down instead of finishing, so nobody misses the sections and options below. Ticking Nutrition
  // brings its own options (macros, steps) into view.
  const scroller = useRef<ScrollView>(null);
  const [scrollY, setScrollY] = useState(0);
  const [viewHeight, setViewHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [seenAll, setSeenAll] = useState(false);
  const revealOptions = useRef(false);
  const measured = viewHeight > 0 && contentHeight > 0;
  const moreBelow = measured && contentHeight - viewHeight - scrollY > 40;
  if (measured && !moreBelow && !seenAll) setSeenAll(true);
  const mustLook = moreBelow && !seenAll;
  const scrollToEnd = () => scroller.current?.scrollToEnd({ animated: !isReduceMotion() });
  const allPicked = picked.length === APP_MODULES.length;

  const toggle = (module: AppModule) => {
    setError(null);
    if (module === 'nutrition' && picked.includes(module)) {
      setMacros(false);
      setStepsAuto(false);
    }
    if (module === 'nutrition') revealOptions.current = !picked.includes(module);
    setPicked((current) =>
      current.includes(module)
        ? current.filter((item) => item !== module)
        : APP_MODULES.filter((item) => item === module || current.includes(item)),
    );
  };

  const onFinish = async () => {
    if (picked.length === 0) {
      setError(t('onboarding.needOne'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // The system prompt shows here, right after the user chose it — not later out of the blue.
      if (stepsAuto && nutrition) {
        const access = await requestStepAccess();
        if (access === 'granted') await setStepAutoEnabled(true);
      }
      await completeOnboarding(picked, nutrition ? macros : undefined);
    } catch (caught) {
      setError(mapAuthError(caught, t));
    } finally {
      setBusy(false);
    }
  };

  const option = (checked: boolean, onPress: () => void, title: string, text: string) => (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onPress}
      style={[styles.sub, { borderColor: checked ? colors.brand : colors.line }]}
    >
      <View
        style={[
          styles.subCheck,
          { borderColor: checked ? colors.brand : colors.line, backgroundColor: checked ? colors.brand : 'transparent' },
        ]}
      >
        {checked ? <AppIcon name="checkmark" size={14} color={colors.onBrand} /> : null}
      </View>
      <View style={styles.subCopy}>
        <Text style={[styles.subTitle, { color: colors.ink }]}>{title}</Text>
        <Text style={[styles.subText, { color: colors.muted }]}>{text}</Text>
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView
      style={[
        styles.root,
        { backgroundColor: colors.bg },
        layout.isTablet && { paddingHorizontal: Math.max(24, (layout.width - TABLET_COLUMN) / 2) },
      ]}
    >
      <View style={styles.top}>
        <BrandMark size={36} />
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => void logout()}>
          <Text style={[styles.logout, { color: colors.muted }]}>{t('common.logout')}</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scroller}
        style={styles.scroll}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onScroll={(event) => setScrollY(event.nativeEvent.contentOffset.y)}
        onLayout={(event) => setViewHeight(event.nativeEvent.layout.height)}
        onContentSizeChange={(_width, height) => {
          setContentHeight(height);
          if (!revealOptions.current) return;
          revealOptions.current = false;
          scrollToEnd();
        }}
      >
        <Text style={[styles.eyebrow, { color: colors.brand }]}>{t('onboarding.eyebrow')}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {t('onboarding.introTitle')}
        </Text>
        <Text style={[styles.text, { color: colors.muted }]}>{t('onboarding.pickBody')}</Text>

        <View style={styles.list}>
          {APP_MODULES.map((module) => {
            const on = picked.includes(module);
            return (
              <Pressable
                key={module}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${t(`onboarding.modules.${module}.title`)}, ${t(`onboarding.short.${module}`)}`}
                onPress={() => toggle(module)}
                style={({ pressed }) => [
                  styles.tile,
                  {
                    backgroundColor: on ? `${colors.brand}14` : colors.panel,
                    borderColor: on ? colors.brand : colors.line,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <View style={[styles.icon, { backgroundColor: on ? colors.brand : `${colors.brand}1f` }]}>
                  <AppIcon name={MODULE_ICONS[module]} size={22} color={on ? colors.onBrand : colors.brand} />
                </View>
                <View style={styles.tileCopy}>
                  <Text style={[styles.tileTitle, { color: colors.ink }]}>
                    {t(`onboarding.modules.${module}.title`)}
                  </Text>
                  <Text style={[styles.tileText, { color: colors.muted }]}>{t(`onboarding.short.${module}`)}</Text>
                </View>
                <View
                  style={[
                    styles.check,
                    { borderColor: on ? colors.brand : colors.line, backgroundColor: on ? colors.brand : 'transparent' },
                  ]}
                >
                  {on ? <AppIcon name="checkmark" size={15} color={colors.onBrand} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        {nutrition ? (
          <View style={[styles.subs, { borderColor: `${colors.brand}66`, backgroundColor: `${colors.brand}0d` }]}>
            <Text style={[styles.subsTitle, { color: colors.ink }]}>{t('onboarding.nutritionOptions')}</Text>
            {option(
              macros,
              () => setMacros((value) => !value),
              t('onboarding.nutritionMacros.title'),
              t('onboarding.nutritionMacros.text'),
            )}
            {stepsAvailable
              ? option(
                  stepsAuto,
                  () => setStepsAuto((value) => !value),
                  t('onboarding.nutritionSteps.title'),
                  t('onboarding.nutritionSteps.text'),
                )
              : null}
          </View>
        ) : null}

        {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.line }]}>
        {mustLook ? (
          <View style={styles.look}>
            <AppIcon name="eye-outline" size={18} color={colors.brand} />
            <Text style={[styles.lookText, { color: colors.ink }]}>{t('onboarding.lookBelow')}</Text>
          </View>
        ) : null}
        <AppButton
          size="large"
          label={mustLook ? t('onboarding.showRest') : t('onboarding.start', { count: picked.length })}
          trailingIcon={mustLook ? 'arrow-down' : 'arrow-forward'}
          loading={busy}
          disabled={!mustLook && picked.length === 0}
          onPress={() => (mustLook ? scrollToEnd() : void onFinish())}
        />
        {allPicked ? null : (
          <AppButton
            variant="link"
            label={t('onboarding.selectAll')}
            onPress={() => {
              setError(null);
              revealOptions.current = !nutrition;
              setPicked([...APP_MODULES]);
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 20, paddingTop: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logout: { fontSize: 14, fontFamily: fonts.semibold },
  scroll: { flex: 1 },
  body: { paddingTop: 16, paddingBottom: 28 },
  eyebrow: { fontSize: 12, fontFamily: fonts.bold, letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { fontSize: 28, fontFamily: fonts.display, marginTop: 10 },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, marginTop: 6, marginBottom: 16 },
  list: { gap: 8 },
  tile: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1.5,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  pressed: { transform: [{ scale: 0.985 }] },
  icon: { alignItems: 'center', borderRadius: 13, height: 40, justifyContent: 'center', width: 40 },
  tileCopy: { flex: 1 },
  tileTitle: { fontSize: 15.5, fontFamily: fonts.bold },
  tileText: { fontSize: 13, fontFamily: fonts.regular, lineHeight: 18, marginTop: 2 },
  check: { alignItems: 'center', borderRadius: 99, borderWidth: 1.5, height: 26, justifyContent: 'center', width: 26 },
  subs: { borderRadius: 18, borderWidth: 1, gap: 8, marginTop: 8, padding: 10 },
  subsTitle: { fontFamily: fonts.semibold, fontSize: 13.5, paddingHorizontal: 4, paddingTop: 2 },
  sub: { borderRadius: 14, borderWidth: 1, flexDirection: 'row', gap: 12, padding: 12 },
  subCheck: { alignItems: 'center', borderRadius: 6, borderWidth: 1, height: 20, justifyContent: 'center', marginTop: 2, width: 20 },
  subCopy: { flex: 1 },
  subTitle: { fontSize: 15, fontFamily: fonts.bold },
  subText: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, marginTop: 4 },
  look: { alignItems: 'center', flexDirection: 'row', gap: 10, paddingBottom: 10, paddingHorizontal: 4 },
  lookText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },
  error: { marginTop: 14, fontFamily: fonts.regular, fontSize: 14 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, gap: 4, paddingBottom: 8, paddingTop: 12 },
});
