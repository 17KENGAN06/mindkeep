import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PullRefreshControl } from '../components/PullRefreshControl';
import { SectionScrollView } from '../components/SectionScrollView';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { MonthGrid } from '../components/MonthGrid';
import { AppButton, Badge } from '../components/ui';
import { mapAuthError } from '../features/auth/mapAuthError';
import { useAuth } from '../features/auth/useAuth';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { AppTabParamList, MoreStackParamList } from '../navigation/types';
import { StepsCheck, StepsMonthGrid, canTrackSteps } from '../components/StepsTracker';
import { StepsAutoToggle, StepsProgress, stepsReachedByCount } from '../features/steps/StepsPanel';
import { DaySummary, type DaySummaryItem } from '../features/nutrition/DaySummary';
import { NutritionGoalsSheet, type GoalsPatch } from '../features/nutrition/NutritionGoalsSheet';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { WIDE_CONTENT_MAX_WIDTH, useLayout } from '../components/layout';
import { WaterGlasses } from '../components/WaterGlasses';
import { WeightTrendChart } from '../components/WeightTrendChart';
import { CalorieHelperModal } from '../features/nutrition/CalorieHelperModal';
import { FoodScanMeal } from '../features/nutrition/FoodScanMeal';
import { emptyMacroDraft, macroDraftFrom, parseMacroDraft, type MacroDraft } from '../features/nutrition/macros';
import { MealKindPicker } from '../features/nutrition/MealKindPicker';
import { NutritionSourcesCard } from '../features/nutrition/NutritionSources';
import { isMealKind, suggestMealKind, type MealKind } from '../features/nutrition/mealKinds';
import { hasAutomation } from '../features/billing/planLimit';
import { env } from '../config/env';
import { inAppPurchasesEnabled } from '../features/billing/purchases';
import {
  useCreateMeal,
  useDeleteMeal,
  useNutritionPeriod,
  useSetSteps,
  useSetWater,
  useSetWeight,
  useWaterGlasses,
  useUpdateMeal,
  useUpdateNutritionSettings,
} from '../features/nutrition/useNutrition';
import { DeviceReminder } from '../features/notifications/DeviceReminder';
import { useRefreshOnFocus } from '../features/sync/useRefreshOnFocus';
import { useTheme } from '../features/theme/useTheme';
import type { AppLanguage } from '../i18n';
import type { CalendarDaySummary } from '../types/calendar';
import type { Meal } from '../types/nutrition';
import { useAccountToday, useTodayRollover } from '../features/time/useAccountToday';
import { formatDate } from '../utils/date';
import { fonts } from '../config/fonts';
import { TourTarget, scrollSectionTo, useTourTarget } from '../features/aiSetup/TourTarget';

function firstOfMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

function dateInMonth(date: string, year: number, month: number): boolean {
  const [y, m] = date.split('-').map(Number);
  return y === year && m === month;
}

function formatKg(value: number): string {
  return (Math.round(value * 10) / 10).toFixed(1);
}

function parseKg(value: string): number | null {
  const parsed = Number(value.trim().replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < 20 || parsed > 400) return null;
  return Math.round(parsed * 10) / 10;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.min(100, Math.round(value));
}

function formatGrams(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function FuelScreen() {
  const { t, i18n } = useTranslation();
  useRefreshOnFocus('nutrition');
  const { colors } = useTheme();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { user } = useAuth();
  const navigation = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const pro = hasAutomation(user);
  // Quick add "Scan food" passes a fresh timestamp; FoodScanMeal opens once per value.
  const route = useRoute<RouteProp<MoreStackParamList, 'Fuel'>>();
  const openScanRequest = route.params?.openScan;
  // In-app purchases: straight to the plans. Otherwise plans live on Account; store builds
  // without in-app purchases have no purchase path (see config/env.ts).
  const onNeedPro = inAppPurchasesEnabled
    ? () => navigation.navigate('More', { screen: 'Plans', initial: false })
    : env.storeBuild
      ? undefined
      : () => navigation.navigate('More', { screen: 'Account', initial: false });
  const { today, year: todayYear, month: todayMonth } = useAccountToday();
  const [year, setYear] = useState(todayYear);
  const [month, setMonth] = useState(todayMonth);
  const [selectedDate, setSelectedDate] = useState(today);
  // At midnight, move along only if the user was still looking at the old "today".
  useTodayRollover(today, (previous, next) => {
    if (selectedDate !== previous) return;
    setSelectedDate(next);
    setYear(Number(next.slice(0, 4)));
    setMonth(Number(next.slice(5, 7)));
  });
  const [title, setTitle] = useState('');
  const [kcal, setKcal] = useState('');
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [goalsError, setGoalsError] = useState<string | null>(null);
  const [stepsMonthOpen, setStepsMonthOpen] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  // Meal form errors sit right above its button (formError renders at the very end of the screen).
  const [mealError, setMealError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [helperOpen, setHelperOpen] = useState(false);
  // "Sources" under the title jumps to the sources card at the end of the screen.
  // AI setup tour: cards it points at (they keep their own onLayout, so no wrapper).
  const macrosTarget = useTourTarget('nutrition-macros');
  const waterTarget = useTourTarget('nutrition-water');
  const stepsTarget = useTourTarget('nutrition-steps');
  const weightTarget = useTourTarget('nutrition-weight');
  const sourcesY = useRef(0);
  // Card positions for the day summary tiles (tap a tile → scroll to its card).
  const cardY = useRef<Record<string, number>>({});
  const scrollToCard = (key: string) => {
    const y =
      key === 'steps' && cardY.current.water !== undefined
        ? cardY.current.water + (cardY.current.stepsOffset ?? 0)
        : cardY.current[key];
    if (y !== undefined) scrollSectionTo(y);
  };
  const layout = useLayout();
  // Wide windows and tablets in landscape: full-width section, water and steps side by side.
  const roomy = layout.isWide || (layout.isTablet && layout.landscape);
  const [macroDraft, setMacroDraft] = useState<MacroDraft>(emptyMacroDraft);
  const [mealKind, setMealKind] = useState<MealKind | null>(() => (pro ? suggestMealKind() : null));

  const periodQuery = useNutritionPeriod(year, month);
  const updateSettings = useUpdateNutritionSettings();
  const createMeal = useCreateMeal();
  const updateMeal = useUpdateMeal();
  const deleteMeal = useDeleteMeal();
  const setWater = useSetWater();
  const setSteps = useSetSteps();
  const setWeight = useSetWeight();

  const loggedKg = periodQuery.data?.weight?.find((row) => row.date === selectedDate)?.kg ?? null;
  useEffect(() => {
    setWeightInput(loggedKg == null ? '' : formatKg(loggedKg));
  }, [loggedKg, selectedDate]);

  useEffect(() => {
    setEditingId(null);
    setTitle('');
    setKcal('');
    setMacroDraft(emptyMacroDraft);
    setFormError(null);
  }, [selectedDate]);

  const settings = periodQuery.data?.settings;
  const meals = periodQuery.data?.meals ?? [];
  const water = periodQuery.data?.water ?? [];
  const weight = periodQuery.data?.weight ?? [];
  const weightAvg = periodQuery.data?.weightAvg ?? null;
  const dayMeals = meals.filter((meal) => meal.date === selectedDate);
  const eaten = dayMeals.reduce((sum, meal) => sum + meal.calories, 0);
  const glasses = useWaterGlasses(
    selectedDate,
    water.find((row) => row.date === selectedDate)?.glasses ?? 0,
  );
  const dayWeight = weight.find((row) => row.date === selectedDate)?.kg ?? null;
  const weightGoal = settings?.weightGoal ?? null;
  const calorieGoal = settings?.calorieGoal ?? 2000;
  const waterGoal = settings?.waterGoal ?? 8;
  // Steps: any day up to today can be ticked, so a forgotten day can be filled in later.
  const stepsGoal = settings?.stepsGoal ?? 10000;
  const stepsDays = periodQuery.data?.steps ?? [];
  const stepsDoneDates = new Set(stepsDays.filter((row) => row.done).map((row) => row.date));
  const stepsDone = stepsDoneDates.has(selectedDate);
  const stepsRow = stepsDays.find((row) => row.date === selectedDate);
  const stepsByCount = stepsRow ? stepsReachedByCount(stepsRow, stepsGoal) : false;
  const stepsCountDates = new Set(
    stepsDays.filter((row) => stepsReachedByCount(row, stepsGoal)).map((row) => row.date),
  );
  const stepsLocked = !canTrackSteps(selectedDate, today);
  const daysInMonth = new Date(year, month, 0).getDate();
  const viewingCurrentMonth = today.startsWith(`${year}-${String(month).padStart(2, '0')}-`);
  const macrosEnabled = settings?.macrosEnabled ?? false;
  const dayMacros = dayMeals.reduce(
    (totals, meal) => ({
      protein: totals.protein + (meal.protein ?? 0),
      fat: totals.fat + (meal.fat ?? 0),
      carbs: totals.carbs + (meal.carbs ?? 0),
    }),
    { protein: 0, fat: 0, carbs: 0 },
  );
  const overeating = eaten > calorieGoal;
  const remaining = calorieGoal - eaten;
  const caloriePercent = clampPercent((eaten / Math.max(calorieGoal, 1)) * 100);
  const waterPercent = clampPercent((glasses / Math.max(waterGoal, 1)) * 100);
  const stepsTotal = (stepsRow?.deviceCount ?? 0) + (stepsRow?.extraSteps ?? 0);
  const formatCount = (value: number) => value.toLocaleString(language);
  const summaryItems: DaySummaryItem[] = [
    {
      key: 'calories',
      icon: 'flame-outline',
      label: t('fuel.caloriesTitle'),
      value: formatCount(eaten),
      sub: `/ ${formatCount(calorieGoal)} ${t('fuel.kcal')}`,
      percent: caloriePercent,
      over: overeating,
      onPress: () => scrollToCard('calories'),
    },
    {
      key: 'water',
      icon: 'water-outline',
      label: t('fuel.waterTitle'),
      value: String(glasses),
      sub: `/ ${waterGoal} ${t('fuel.glasses')}`,
      percent: waterPercent,
      done: glasses >= waterGoal,
      onPress: () => scrollToCard('water'),
    },
    {
      key: 'steps',
      icon: 'footsteps-outline',
      label: t('fuel.stepsTitle'),
      value: formatCount(stepsTotal),
      sub: `/ ${formatCount(stepsGoal)}`,
      percent: stepsDone ? 100 : clampPercent((stepsTotal / Math.max(stepsGoal, 1)) * 100),
      done: stepsDone,
      onPress: () => scrollToCard('steps'),
    },
    {
      key: 'weight',
      icon: 'scale-outline',
      label: t('fuel.weightTitle'),
      value: dayWeight == null ? '—' : formatKg(dayWeight),
      sub: weightGoal == null ? t('fuel.kg') : `${t('fuel.kg')} → ${formatKg(weightGoal)}`,
      percent: null,
      onPress: () => scrollToCard('weight'),
    },
  ];

  const calendarDays: CalendarDaySummary[] = useMemo(() => {
    const fromApi = periodQuery.data?.days;
    if (fromApi?.length) {
      return fromApi.map((day) => {
        const marked = day.mealCount > 0 || day.weightKg != null;
        return {
          date: day.date,
          total: day.mealCount > 0 ? day.mealCount : marked ? 1 : 0,
          overdue: day.overeating ? 1 : 0,
          pending: 0,
          completed: !day.overeating && marked ? Math.max(day.mealCount, 1) : 0,
          skipped: 0,
        };
      });
    }

    const mealsByDate = new Map<string, { count: number; calories: number }>();
    for (const meal of meals) {
      const bucket = mealsByDate.get(meal.date) ?? { count: 0, calories: 0 };
      bucket.count += 1;
      bucket.calories += meal.calories;
      mealsByDate.set(meal.date, bucket);
    }

    return [...mealsByDate.entries()].map(([date, bucket]) => ({
      date,
      total: bucket.count,
      overdue: bucket.calories > calorieGoal ? 1 : 0,
      pending: 0,
      completed: bucket.calories <= calorieGoal ? bucket.count : 0,
      skipped: 0,
    }));
  }, [calorieGoal, meals, periodQuery.data?.days]);

  const onMonthChange = (nextYear: number, nextMonth: number) => {
    setYear(nextYear);
    setMonth(nextMonth);
    if (dateInMonth(today, nextYear, nextMonth)) {
      setSelectedDate(today);
      return;
    }
    if (!dateInMonth(selectedDate, nextYear, nextMonth)) {
      setSelectedDate(firstOfMonth(nextYear, nextMonth));
    }
  };

  const onSaveGoals = async (patch: GoalsPatch) => {
    setGoalsError(null);
    try {
      await updateSettings.mutateAsync(patch);
      setGoalsOpen(false);
    } catch (caught) {
      setGoalsError(mapAuthError(caught, t));
    }
  };

  const openGoals = () => {
    setGoalsError(null);
    setGoalsOpen(true);
  };

  const onStepsChange = async (date: string, done: boolean) => {
    setFormError(null);
    try {
      await setSteps.mutateAsync({ date, done });
    } catch (caught) {
      setFormError(mapAuthError(caught, t));
    }
  };

  const onExtraStepsChange = async (date: string, extraSteps: number) => {
    setFormError(null);
    try {
      await setSteps.mutateAsync({ date, extraSteps });
    } catch (caught) {
      setFormError(mapAuthError(caught, t));
    }
  };

  const resetMealForm = () => {
    setEditingId(null);
    setTitle('');
    setKcal('');
    setMealKind(pro ? suggestMealKind() : null);
    setMacroDraft(emptyMacroDraft);
    setFormError(null);
    setMealError(null);
  };

  const onStartEditMeal = (meal: Meal) => {
    setEditingId(meal.id);
    setTitle(meal.title);
    setKcal(String(meal.calories));
    setMealKind(isMealKind(meal.kind) ? meal.kind : null);
    setMacroDraft(macroDraftFrom(meal));
    setFormError(null);
  };

  const onSaveMeal = async () => {
    setMealError(null);
    const calories = Number(kcal);
    if (!title.trim()) {
      setMealError(t('fuel.errors.title'));
      return;
    }
    if (!Number.isFinite(calories) || calories < 1) {
      setMealError(t('fuel.errors.calories'));
      return;
    }
    if (pro && !editingId && !mealKind) {
      setMealError(t('fuel.errors.kind'));
      return;
    }
    const macros = macrosEnabled
      ? parseMacroDraft(macroDraft)
      : { protein: null, fat: null, carbs: null };
    if (!macros) {
      setMealError(t('fuel.macros.invalid'));
      return;
    }
    try {
      if (editingId) {
        await updateMeal.mutateAsync({
          id: editingId,
          payload: {
            title: title.trim(),
            calories: Math.round(calories),
            ...(pro && mealKind ? { kind: mealKind } : {}),
            ...(macrosEnabled ? macros : {}),
          },
        });
      } else {
        await createMeal.mutateAsync({
          title: title.trim(),
          calories: Math.round(calories),
          date: selectedDate,
          ...(mealKind ? { kind: mealKind } : {}),
          ...(macros.protein == null ? {} : { protein: macros.protein }),
          ...(macros.fat == null ? {} : { fat: macros.fat }),
          ...(macros.carbs == null ? {} : { carbs: macros.carbs }),
        });
      }
      resetMealForm();
    } catch (caught) {
      setMealError(mapAuthError(caught, t));
    }
  };

  const onToggleMacros = async () => {
    setFormError(null);
    try {
      await updateSettings.mutateAsync({ macrosEnabled: !macrosEnabled });
    } catch (caught) {
      setFormError(mapAuthError(caught, t));
    }
  };

  const onApplyHelper = async (calories: number, targetWeightKg: number) => {
    setFormError(null);
    try {
      await updateSettings.mutateAsync({ calorieGoal: calories, weightGoal: targetWeightKg });
      setHelperOpen(false);
    } catch (caught) {
      setFormError(mapAuthError(caught, t));
    }
  };

  const onDeleteMeal = (meal: Meal) => {
    Alert.alert(t('fuel.deleteTitle'), t('fuel.deleteDescription', { title: meal.title }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          setBusyId(meal.id);
          setFormError(null);
          void deleteMeal
            .mutateAsync(meal.id)
            .then(() => {
              if (editingId === meal.id) resetMealForm();
            })
            .catch((caught) => setFormError(mapAuthError(caught, t)))
            .finally(() => setBusyId(null));
        },
      },
    ]);
  };

  const onSaveWeight = async () => {
    setFormError(null);
    const kg = parseKg(weightInput);
    if (kg == null) {
      setFormError(t('fuel.errors.weight'));
      return;
    }
    try {
      await setWeight.mutateAsync({ date: selectedDate, kg });
    } catch (caught) {
      setFormError(mapAuthError(caught, t));
    }
  };

  const onWaterChange = async (next: number) => {
    setFormError(null);
    try {
      await setWater.mutateAsync({ date: selectedDate, glasses: next });
    } catch (caught) {
      setFormError(mapAuthError(caught, t));
    }
  };

  if (periodQuery.isLoading && !periodQuery.data) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brand} size="large" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['left', 'right']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <SectionScrollView
          contentInsetAdjustmentBehavior="automatic"
          // Landscape: the section uses the full width (SectionScrollView applies the cap; a
          // centeredContent here was overridden by its default 760 column).
          maxContentWidth={roomy ? WIDE_CONTENT_MAX_WIDTH : undefined}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <PullRefreshControl
              busy={periodQuery.isRefetching && !periodQuery.isLoading}
              onRefresh={() => void periodQuery.refetch()}
              tintColor={colors.brand}
            />
          }
        >
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: colors.ink }]}>{t('fuel.title')}</Text>
            <Pressable
              accessibilityRole="link"
              hitSlop={8}
              onPress={() => scrollSectionTo(sourcesY.current)}
            >
              <Text style={[styles.sourcesLink, { color: colors.brand }]}>{t('fuel.sources.jump')}</Text>
            </Pressable>
          </View>

          {periodQuery.isError ? (
            <Text style={[styles.error, { color: colors.danger }]}>{t('auth.errors.generic')}</Text>
          ) : null}

          <TourTarget id="nutrition-calendar">
          <MonthGrid
            compact
            year={year}
            month={month}
            selectedDate={selectedDate}
            days={calendarDays}
            onMonthChange={onMonthChange}
            onSelectDate={setSelectedDate}
          />
          </TourTarget>

          <View style={styles.dayHead}>
            <Text style={[styles.dayTitle, { color: colors.ink }]}>
              {t('fuel.dayTitle', { date: formatDate(selectedDate, language) })}
            </Text>
            {overeating ? <Badge tone="danger" label={t('fuel.overeating')} /> : null}
            <TourTarget id="nutrition-goals">
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={openGoals}
              style={[styles.goalsButton, { borderColor: colors.line, backgroundColor: colors.panel }]}
            >
              <AppIcon name="create-outline" size={15} color={colors.brand} />
              <Text style={[styles.goalsButtonText, { color: colors.ink }]}>{t('fuel.goalsOpen')}</Text>
            </Pressable>
            </TourTarget>
          </View>

          <DaySummary items={summaryItems} wide={layout.isTablet} />

          <View
            onLayout={(event) => (cardY.current.calories = event.nativeEvent.layout.y)}
            style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}
          >
            <TourTarget id="nutrition-calories" style={styles.tourBlock}>
            <CardHeader icon="flame-outline" title={t('fuel.caloriesTitle')} />
            <View style={styles.stats}>
              <Stat label={t('fuel.statEaten')} value={`${eaten} ${t('fuel.kcal')}`} />
              <Stat label={t('fuel.statGoal')} value={`${calorieGoal} ${t('fuel.kcal')}`} />
              <Stat
                label={overeating ? t('fuel.statOver') : t('fuel.statLeft')}
                value={`${Math.abs(remaining)} ${t('fuel.kcal')}`}
              />
            </View>

            <View style={styles.progressRow}>
              <Text style={[styles.muted, { color: colors.muted }]}>{t('fuel.progress')}</Text>
              <Text
                style={[
                  styles.progressValue,
                  { color: colors.ink },
                  overeating && { color: colors.danger },
                ]}
              >
                {eaten} / {calorieGoal} {t('fuel.kcal')}
              </Text>
            </View>
            <View style={[styles.barTrack, { backgroundColor: colors.line }]}>
              <View
                style={[
                  styles.barFill,
                  { backgroundColor: overeating ? colors.danger : colors.brand, width: `${caloriePercent}%` },
                ]}
              />
            </View>
            </TourTarget>

            <View style={styles.macroHead} ref={macrosTarget} collapsable={false}>
              <Text style={[styles.sectionTitle, { color: colors.ink }]}>{t('fuel.macros.title')}</Text>
              <Pressable
                accessibilityRole="switch"
                accessibilityState={{ checked: macrosEnabled }}
                disabled={updateSettings.isPending}
                onPress={() => void onToggleMacros()}
                style={[
                  styles.macroSwitch,
                  { borderColor: macrosEnabled ? colors.brand : colors.line },
                  macrosEnabled && { backgroundColor: colors.brand },
                ]}
              >
                <Text
                  style={[
                    styles.macroSwitchText,
                    { color: macrosEnabled ? colors.onBrand : colors.muted },
                  ]}
                >
                  {macrosEnabled ? t('fuel.macros.on') : t('fuel.macros.off')}
                </Text>
              </Pressable>
            </View>
            {macrosEnabled ? (
              <View style={styles.stats}>
                <Stat
                  label={t('fuel.macros.protein')}
                  value={`${formatGrams(dayMacros.protein)} ${t('fuel.macros.grams')}`}
                />
                <Stat
                  label={t('fuel.macros.fat')}
                  value={`${formatGrams(dayMacros.fat)} ${t('fuel.macros.grams')}`}
                />
                <Stat
                  label={t('fuel.macros.carbs')}
                  value={`${formatGrams(dayMacros.carbs)} ${t('fuel.macros.grams')}`}
                />
              </View>
            ) : (
              <Text style={[styles.muted, { color: colors.muted }]}>{t('fuel.macros.offHint')}</Text>
            )}

            <TourTarget id="nutrition-add" style={styles.tourBlock}>
            <Text style={[styles.sectionTitle, { color: colors.ink }]}>
              {editingId ? t('fuel.editMeal') : t('fuel.addMeal')}
            </Text>
            {editingId ? null : (
              <FoodScanMeal
                date={selectedDate}
                canScan={pro}
                macrosEnabled={macrosEnabled}
                onNeedPro={onNeedPro}
                openRequest={openScanRequest}
              />
            )}
            </TourTarget>
            <MealKindPicker value={mealKind} pro={pro} onChange={setMealKind} onNeedPro={onNeedPro} />
            <Text style={[styles.label, { color: colors.muted }]}>{t('fuel.mealTitle')}</Text>
            <TextInput
              style={[
                styles.input,
                { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink },
              ]}
              value={title}
              onChangeText={setTitle}
              placeholder={t('fuel.mealPlaceholder')}
              placeholderTextColor={colors.muted}
            />
            <Text style={[styles.label, { color: colors.muted }]}>{t('fuel.mealCalories')}</Text>
            <TextInput
              keyboardType="number-pad"
              style={[
                styles.input,
                { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink },
              ]}
              value={kcal}
              onChangeText={setKcal}
            />
            {macrosEnabled
              ? (
                  [
                    { key: 'protein' as const, label: t('fuel.macros.protein') },
                    { key: 'fat' as const, label: t('fuel.macros.fat') },
                    { key: 'carbs' as const, label: t('fuel.macros.carbs') },
                  ] as const
                ).map((macro) => (
                  <View key={macro.key}>
                    <Text style={[styles.label, { color: colors.muted }]}>{macro.label}</Text>
                    <TextInput
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink },
                      ]}
                      value={macroDraft[macro.key]}
                      onChangeText={(next) =>
                        setMacroDraft((current) => ({ ...current, [macro.key]: next }))
                      }
                      placeholder={t('fuel.macros.gramsShort')}
                      placeholderTextColor={colors.muted}
                    />
                  </View>
                ))
              : null}
            {mealError ? <Text style={[styles.error, { color: colors.danger }]}>{mealError}</Text> : null}
            <AppButton
              label={editingId ? t('common.save') : t('fuel.saveMeal')}
              loading={createMeal.isPending || updateMeal.isPending}
              onPress={() => void onSaveMeal()}
            />
            {editingId ? (
              <AppButton variant="ghost" label={t('common.cancel')} onPress={resetMealForm} />
            ) : null}

            {dayMeals.length === 0 ? (
              <Text style={[styles.empty, { color: colors.muted }]}>{t('fuel.emptyMeals')}</Text>
            ) : (
              dayMeals.map((meal) => (
                <View
                  key={meal.id}
                  style={[
                    styles.mealRow,
                    editingId === meal.id && { borderColor: colors.brand, borderRadius: 12, borderWidth: 1, padding: 6 },
                  ]}
                >
                  <View style={styles.mealCopy}>
                    {isMealKind(meal.kind) ? (
                      <Text style={[styles.mealKind, { color: colors.brand }]}>{t(`fuel.kinds.${meal.kind}`)}</Text>
                    ) : null}
                    <Text style={[styles.mealTitle, { color: colors.ink }]} numberOfLines={1}>
                      {meal.title}
                    </Text>
                    {macrosEnabled &&
                    (meal.protein != null || meal.fat != null || meal.carbs != null) ? (
                      <Text style={[styles.mealMacros, { color: colors.muted }]}>
                        {[
                          meal.protein == null
                            ? null
                            : `${t('fuel.macros.proteinShort')} ${formatGrams(meal.protein)}`,
                          meal.fat == null
                            ? null
                            : `${t('fuel.macros.fatShort')} ${formatGrams(meal.fat)}`,
                          meal.carbs == null
                            ? null
                            : `${t('fuel.macros.carbsShort')} ${formatGrams(meal.carbs)}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}{' '}
                        {t('fuel.macros.grams')}
                      </Text>
                    ) : null}
                  </View>
                  <Text style={[styles.muted, { color: colors.muted }]}>
                    {meal.calories} {t('fuel.kcal')}
                  </Text>
                  <AppButton
                    variant="ghost"
                    label={t('common.edit')}
                    disabled={busyId === meal.id}
                    onPress={() => onStartEditMeal(meal)}
                  />
                  <AppButton
                    variant="ghost"
                    label={t('common.delete')}
                    disabled={busyId === meal.id || deleteMeal.isPending}
                    onPress={() => onDeleteMeal(meal)}
                  />
                </View>
              ))
            )}

          </View>

          <View
            onLayout={(event) => (cardY.current.water = event.nativeEvent.layout.y)}
            style={[styles.pair, roomy && styles.pairWide]}
          >
            <View
              style={[styles.card, roomy && styles.pairCard, { backgroundColor: colors.panel, borderColor: colors.line }]}
            >
              <View ref={waterTarget} collapsable={false} style={styles.waterCount}>
              <CardHeader icon="water-outline" title={t('fuel.waterTitle')} />
              <Text style={[styles.muted, { color: colors.muted }]}>{t('fuel.waterHint')}</Text>
              <View style={styles.progressRow}>
                <Text style={[styles.muted, { color: colors.muted }]}>{t('fuel.waterProgress')}</Text>
                <Text style={[styles.progressValue, { color: colors.ink }]}>
                  {glasses} / {waterGoal} {t('fuel.glasses')}
                </Text>
              </View>
              <View style={[styles.barTrack, { backgroundColor: colors.line }]}>
                <View style={[styles.barFill, { backgroundColor: colors.brand, width: `${waterPercent}%` }]} />
              </View>
              <WaterGlasses
                glasses={glasses}
                goal={waterGoal}
                // Not blocked while saving: taps show at once and are queued (useSetWater).
                onChange={(next) => void onWaterChange(next)}
              />
              </View>
              <View style={[styles.waterReminder, { borderTopColor: colors.line }]}>
                <DeviceReminder kind="water" />
              </View>
            </View>

            <View
              // y inside the pair (0 when side by side); scrollToCard adds the pair's own top.
              onLayout={(event) => (cardY.current.stepsOffset = event.nativeEvent.layout.y)}
              ref={stepsTarget}
              collapsable={false}
              style={[styles.card, roomy && styles.pairCard, { backgroundColor: colors.panel, borderColor: colors.line }]}
            >
              <CardHeader icon="footsteps-outline" title={t('fuel.stepsTitle')} />
              <StepsAutoToggle />
              {!stepsLocked ? (
                <StepsProgress
                  key={selectedDate}
                  goal={stepsGoal}
                  deviceCount={stepsRow?.deviceCount ?? null}
                  extraSteps={stepsRow?.extraSteps ?? 0}
                  disabled={setSteps.isPending}
                  onSetExtra={(extraSteps) => void onExtraStepsChange(selectedDate, extraSteps)}
                />
              ) : null}
              <StepsCheck
                done={stepsDone}
                goal={stepsGoal}
                disabled={setSteps.isPending || stepsLocked || stepsByCount}
                label={t('fuel.stepsCheck')}
                hint={stepsByCount ? t('fuel.stepsAutoMet') : t('fuel.stepsGoal')}
                onChange={(done) => void onStepsChange(selectedDate, done)}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: stepsMonthOpen }}
                onPress={() => setStepsMonthOpen((open) => !open)}
                style={[styles.monthToggle, { borderColor: colors.line }]}
              >
                <View style={styles.monthToggleCopy}>
                  <Text style={[styles.progressValue, { color: colors.ink }]}>
                    {t('fuel.stepsMarked', { count: stepsDoneDates.size })}
                  </Text>
                  <Text style={[styles.muted, { color: colors.muted }]}>
                    {viewingCurrentMonth
                      ? t('fuel.stepsDayOfMonth', { day: Number(today.slice(8, 10)), days: daysInMonth })
                      : t('fuel.stepsMonthLength', { days: daysInMonth })}
                  </Text>
                </View>
                <Text style={[styles.monthToggleLabel, { color: colors.brand }]}>
                  {stepsMonthOpen ? t('fuel.stepsMonthHide') : t('fuel.stepsMonthShow')}
                </Text>
                <AppIcon name={stepsMonthOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.brand} />
              </Pressable>
              {stepsMonthOpen ? (
                <StepsMonthGrid
                  year={year}
                  month={month}
                  today={today}
                  doneDates={stepsDoneDates}
                  lockedDates={stepsCountDates}
                  disabled={setSteps.isPending}
                  onToggle={(date, done) => void onStepsChange(date, done)}
                />
              ) : null}
            </View>
          </View>

          <View
            onLayout={(event) => (cardY.current.weight = event.nativeEvent.layout.y)}
            ref={weightTarget}
            collapsable={false}
            style={[styles.card, { backgroundColor: colors.panel, borderColor: colors.line }]}
          >
            <CardHeader icon="scale-outline" title={t('fuel.weightTitle')} />
            <Text style={[styles.muted, { color: colors.muted }]}>{t('fuel.weightGuide')}</Text>

            <View style={styles.stats}>
              <Stat
                label={t('fuel.weightToday')}
                value={dayWeight == null ? '—' : `${formatKg(dayWeight)} ${t('fuel.kg')}`}
              />
              <Stat
                label={t('fuel.statAvg')}
                value={weightAvg == null ? '—' : `${formatKg(weightAvg)} ${t('fuel.kg')}`}
              />
              <Stat
                label={t('fuel.statTarget')}
                value={weightGoal == null ? '—' : `${formatKg(weightGoal)} ${t('fuel.kg')}`}
              />
              <Stat
                label={
                  dayWeight == null || weightGoal == null
                    ? t('fuel.statLeft')
                    : Math.abs(dayWeight - weightGoal) < 0.05
                      ? t('fuel.statOnTarget')
                      : dayWeight > weightGoal
                        ? t('fuel.statToLose')
                        : t('fuel.statToGain')
                }
                value={
                  dayWeight == null || weightGoal == null
                    ? '—'
                    : `${formatKg(Math.abs(dayWeight - weightGoal))} ${t('fuel.kg')}`
                }
              />
            </View>

            <WeightTrendChart
              points={periodQuery.data?.weightTrend ?? weight}
              selectedDate={selectedDate}
              year={year}
              month={month}
              goalKg={weightGoal}
              onSelectDate={setSelectedDate}
            />

            <Text style={[styles.label, { color: colors.muted }]}>{t('fuel.weightToday')}</Text>
            <Text style={[styles.muted, { color: colors.muted }]}>{t('fuel.weightDecimalHint')}</Text>
            <TextInput
              keyboardType="decimal-pad"
              style={[
                styles.input,
                { backgroundColor: colors.bg, borderColor: colors.line, color: colors.ink },
              ]}
              value={weightInput}
              onChangeText={setWeightInput}
              placeholder="84.1"
              placeholderTextColor={colors.muted}
            />
            <AppButton
              label={t('fuel.saveWeight')}
              loading={setWeight.isPending}
              onPress={() => void onSaveWeight()}
            />
          </View>

          {formError ? <Text style={[styles.error, { color: colors.danger }]}>{formError}</Text> : null}

          <View onLayout={(event) => (sourcesY.current = event.nativeEvent.layout.y)}>
            <NutritionSourcesCard />
          </View>
        </SectionScrollView>
      </KeyboardAvoidingView>

      <NutritionGoalsSheet
        visible={goalsOpen}
        settings={settings}
        saving={updateSettings.isPending}
        error={goalsError}
        onClose={() => setGoalsOpen(false)}
        onSave={(patch) => void onSaveGoals(patch)}
        onOpenHelper={() => {
          setGoalsOpen(false);
          setHelperOpen(true);
        }}
      />

      <CalorieHelperModal
        visible={helperOpen}
        settings={settings}
        currentWeightKg={dayWeight}
        applying={updateSettings.isPending}
        onClose={() => setHelperOpen(false)}
        onApply={(calories, targetWeightKg) => void onApplyHelper(calories, targetWeightKg)}
      />
    </SafeAreaView>
  );
}

function CardHeader({ icon, title }: { icon: AppIconName; title: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.cardHeader}>
      <View style={[styles.cardIcon, { backgroundColor: `${colors.brand}1f` }]}>
        <AppIcon name={icon} size={17} color={colors.brand} />
      </View>
      <Text style={[styles.cardTitle, { color: colors.ink }]}>{title}</Text>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.bg, borderColor: colors.line }]}>
      <Text style={[styles.statLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.statValue, { color: colors.ink }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  centered: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  content: { gap: 12, padding: 20, paddingBottom: 40 },
  title: { fontSize: 24, fontFamily: fonts.display },
  titleRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' },
  sourcesLink: { fontSize: 13, fontFamily: fonts.bold },
  subtitle: { fontFamily: fonts.regular, fontSize: 14 },
  dayHead: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dayTitle: { flex: 1, fontSize: 18, fontFamily: fonts.bold },
  tourBlock: { gap: 10 },
  waterCount: { gap: 10 },
  waterReminder: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4, paddingTop: 14 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  cardTitle: { flex: 1, fontSize: 16, fontFamily: fonts.bold },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  cardIcon: { alignItems: 'center', borderRadius: 10, height: 30, justifyContent: 'center', width: 30 },
  goalsButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 12,
  },
  goalsButtonText: { fontFamily: fonts.semibold, fontSize: 13 },
  pair: { gap: 12 },
  pairWide: { alignItems: 'flex-start', flexDirection: 'row' },
  pairCard: { flex: 1 },
  monthToggle: {
    alignItems: 'center',
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingTop: 10,
  },
  monthToggleCopy: { flex: 1, gap: 2 },
  monthToggleLabel: { fontFamily: fonts.semibold, fontSize: 13 },
  sectionTitle: { fontSize: 15, fontFamily: fonts.bold, marginTop: 4 },
  label: { fontSize: 13, fontFamily: fonts.semibold },
  muted: { fontFamily: fonts.regular, fontSize: 13 },
  empty: { fontFamily: fonts.regular, fontSize: 14, paddingVertical: 8 },
  error: { fontFamily: fonts.regular, fontSize: 14 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: fonts.regular,
    fontSize: 16,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: {
    borderRadius: 14,
    borderWidth: 1,
    flexGrow: 1,
    flexBasis: '45%',
    minWidth: 120,
    padding: 10,
  },
  statLabel: { fontSize: 11, fontFamily: fonts.semibold, textTransform: 'uppercase' },
  statValue: { fontSize: 13, fontFamily: fonts.bold, marginTop: 4 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  progressValue: { fontSize: 13, fontFamily: fonts.bold },
  barTrack: { borderRadius: 999, height: 8, overflow: 'hidden' },
  divider: { height: 1, marginVertical: 6 },
  barFill: { borderRadius: 999, height: '100%' },
  mealRow: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mealCopy: { flex: 1, gap: 2, minWidth: 120 },
  mealTitle: { fontSize: 15, fontFamily: fonts.semibold },
  mealKind: { fontSize: 12, fontFamily: fonts.bold, textTransform: 'uppercase' },
  mealMacros: { fontFamily: fonts.regular, fontSize: 12 },
  macroHead: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    marginTop: 4,
  },
  macroSwitch: {
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 32,
    paddingHorizontal: 12,
  },
  macroSwitchText: { fontSize: 12, fontFamily: fonts.bold },
});
