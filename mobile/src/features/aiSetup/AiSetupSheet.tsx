import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { aiSetupApi } from '../../api/aiSetup';
import { ApiError } from '../../api/client';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { SheetModal } from '../../components/SheetModal';
import { AppButton, ChoiceChip } from '../../components/ui';
import { useLayout } from '../../components/layout';
import { userHasModule } from '../../config/appModules';
import { env } from '../../config/env';
import { fonts } from '../../config/fonts';
import type { AppLanguage } from '../../i18n';
import type {
  AiSetupApplyResult,
  AiSetupDraft,
  AiSetupModule,
  AiSetupNutritionNumbers,
  AiSetupPeriod,
} from '../../types/aiSetup';
import { useAuth } from '../auth/useAuth';
import { mapAuthError } from '../auth/mapAuthError';
import { planLimitMessage } from '../billing/planLimit';
import { inAppPurchasesEnabled } from '../billing/purchases';
import { useNutritionSettings } from '../nutrition/useNutrition';
import { useTheme } from '../theme/useTheme';
import { useAccountToday } from '../time/useAccountToday';
import {
  AI_SETUP_FIELD_MAX,
  AI_SETUP_TEXT_MAX,
  AI_SETUP_TEXT_MIN,
  EMPTY_ANSWERS,
  answersLength,
  answersPayload,
  bodyPayload,
  type AnswersState,
} from './aiSetupAnswers';
import { ensureAiSetupConsent } from './aiSetupConsent';
import { formatDayMonth } from './aiSetupDates';
import { planIsEmpty, savedModules } from './aiSetupPlan';
import { AiSetupQuestions } from './AiSetupQuestions';
import { AiSetupReview } from './AiSetupReview';
import { ChipWrap, Field, FieldLabel, Hint } from './aiSetupUi';

const SECTIONS: { module: AiSetupModule; icon: AppIconName }[] = [
  { module: 'tasks', icon: 'checkbox-outline' },
  { module: 'habits', icon: 'repeat-outline' },
  { module: 'nutrition', icon: 'restaurant-outline' },
  { module: 'notes', icon: 'document-text-outline' },
];

type Texts = Record<AiSetupModule, string>;
const EMPTY_TEXTS: Texts = { tasks: '', habits: '', nutrition: '', notes: '' };

type NumberField = 'currentWeightKg' | 'weightGoalKg' | 'calorieGoal' | 'stepsGoal' | 'waterGoal';
const NUMBER_FIELDS: { key: NumberField; min: number; max: number; decimal: boolean }[] = [
  { key: 'currentWeightKg', min: 20, max: 400, decimal: true },
  { key: 'weightGoalKg', min: 20, max: 400, decimal: true },
  { key: 'calorieGoal', min: 500, max: 10000, decimal: false },
  { key: 'stepsGoal', min: 1000, max: 100000, decimal: false },
  { key: 'waterGoal', min: 1, max: 20, decimal: false },
];
const EMPTY_NUMBERS: Record<NumberField, string> = {
  currentWeightKg: '',
  weightGoalKg: '',
  calorieGoal: '',
  stepsGoal: '',
  waterGoal: '',
};

export type AiSetupSheetProps = {
  visible: boolean;
  focus?: AiSetupModule;
  initialPeriod?: AiSetupPeriod;
  /** Right after onboarding: "step 2 of 2", Cancel reads "Skip". */
  welcome?: boolean;
  onClose: () => void;
  /** Approve saved the plan. */
  onSaved: (result: AiSetupApplyResult) => void;
};

function errorKey(error: unknown): string | null {
  const code = error instanceof ApiError ? error.code : null;
  switch (code) {
    case 'AI_SETUP_DAILY_LIMIT':
      // Store builds without in-app purchases may not point to a paid plan (see billing/planLimit).
      return env.storeBuild && !inAppPurchasesEnabled ? 'aiSetup.errors.dailyLimitStore' : 'aiSetup.errors.dailyLimit';
    case 'RATE_LIMITED':
      return 'aiSetup.errors.busy';
    case 'AI_SETUP_UNAVAILABLE':
      return 'aiSetup.errors.unavailable';
    case 'AI_SETUP_EMPTY':
      return 'aiSetup.errors.nothingFound';
    case 'TIMEOUT':
      return 'aiSetup.errors.timeout';
    case 'VALIDATION_ERROR':
      return 'aiSetup.errors.tooShort';
    case 'AI_SETUP_FAILED':
      return 'aiSetup.errors.failed';
    default:
      return null;
  }
}

function defaultModules(user: Parameters<typeof userHasModule>[0], focus?: AiSetupModule): AiSetupModule[] {
  const on = SECTIONS.map((section) => section.module).filter((module) => userHasModule(user, module));
  const picked: AiSetupModule[] = on.length > 0 ? on : ['tasks', 'habits'];
  return focus && !picked.includes(focus) ? [...picked, focus] : picked;
}

/**
 * AI setup, same as the site's dialog: pick the period and sections, answer short questions,
 * add anything in your own words, then review and edit the plan. Nothing is saved before Approve.
 */
export function AiSetupSheet(props: AiSetupSheetProps) {
  // A fresh form every time it opens: the content is mounted only while visible.
  return props.visible ? <AiSetupContent {...props} /> : null;
}

function AiSetupContent({ visible, focus, initialPeriod, welcome = false, onClose, onSaved }: AiSetupSheetProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { colors } = useTheme();
  const layout = useLayout();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { today } = useAccountToday();

  const [period, setPeriod] = useState<AiSetupPeriod>(initialPeriod ?? 'week');
  const [modules, setModules] = useState<AiSetupModule[]>(() => defaultModules(user, focus));
  const [texts, setTexts] = useState<Texts>(EMPTY_TEXTS);
  const [numbers, setNumbers] = useState<Record<NumberField, string>>(EMPTY_NUMBERS);
  const [answers, setAnswers] = useState<AnswersState>(EMPTY_ANSWERS);
  const [bodyFilled, setBodyFilled] = useState(false);
  const [draft, setDraft] = useState<AiSetupDraft | null>(null);
  const [enable, setEnable] = useState<AiSetupModule[]>([]);
  const [building, setBuilding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The body profile saved for the calorie calculator fills the nutrition questions once.
  const settings = useNutritionSettings(modules.includes('nutrition'));
  if (!bodyFilled && settings.data) {
    setBodyFilled(true);
    const saved = settings.data.settings;
    setAnswers((current) => ({
      ...current,
      body: {
        bodySex: current.body.bodySex || saved.bodySex || '',
        bodyAge: current.body.bodyAge || (saved.bodyAge ? String(saved.bodyAge) : ''),
        bodyHeightCm: current.body.bodyHeightCm || (saved.bodyHeightCm ? String(saved.bodyHeightCm) : ''),
        bodyActivity: current.body.bodyActivity || saved.bodyActivity || '',
      },
    }));
  }

  const pickedTextLength =
    modules.reduce((sum, module) => sum + texts[module].trim().length, 0) + answersLength(answers, modules);
  const typedNumbers: AiSetupNutritionNumbers = {};
  if (modules.includes('nutrition')) {
    for (const field of NUMBER_FIELDS) {
      const value = Number(numbers[field.key].replace(',', '.'));
      if (numbers[field.key].trim() && Number.isFinite(value) && value >= field.min && value <= field.max) {
        typedNumbers[field.key] = value;
      }
    }
  }
  // Only goal numbers count as "something to plan"; the body profile alone is not a plan.
  const hasNumbers = Object.keys(typedNumbers).length > 0;
  if (modules.includes('nutrition')) {
    for (const [key, value] of Object.entries(bodyPayload(answers))) {
      if (value !== null) Object.assign(typedNumbers, { [key]: value });
    }
  }
  const sendNumbers = Object.keys(typedNumbers).length > 0;
  const canBuild =
    modules.length > 0 && (pickedTextLength >= AI_SETUP_TEXT_MIN || hasNumbers) && pickedTextLength <= AI_SETUP_TEXT_MAX;

  const toggleModule = (module: AiSetupModule) =>
    setModules((current) =>
      current.includes(module)
        ? current.filter((item) => item !== module)
        : SECTIONS.map((section) => section.module).filter((item) => item === module || current.includes(item)),
    );
  const setText = (module: AiSetupModule, value: string) =>
    setTexts((current) => ({ ...current, [module]: value.slice(0, AI_SETUP_FIELD_MAX) }));
  const addExample = (module: AiSetupModule, example: string) => {
    const current = texts[module].trim();
    setText(module, current ? `${current.replace(/[.!?]?$/, '.')} ${example}` : example);
  };

  const onBuild = async () => {
    if (!canBuild) {
      setError(pickedTextLength > AI_SETUP_TEXT_MAX ? t('aiSetup.errors.tooLong', { max: AI_SETUP_TEXT_MAX }) : t('aiSetup.errors.tooShort'));
      return;
    }
    // Apple 5.1.2(i): ask before the first text goes to the third-party AI.
    if (!(await ensureAiSetupConsent(t))) return;
    setError(null);
    setBuilding(true);
    try {
      const result = await aiSetupApi.preview({
        period,
        modules,
        texts: modules.reduce<Texts>((all, module) => ({ ...all, [module]: texts[module].trim() }), {
          ...EMPTY_TEXTS,
        }),
        nutrition: sendNumbers ? typedNumbers : undefined,
        answers: answersPayload(answers, modules),
      });
      setDraft(result);
      setEnable(result.modulesToEnable);
    } catch (buildError) {
      const key = errorKey(buildError);
      setError(key ? t(key) : (planLimitMessage(buildError, t) ?? mapAuthError(buildError, t)));
    } finally {
      setBuilding(false);
    }
  };

  const onApprove = async () => {
    if (!draft || planIsEmpty(draft)) return;
    setError(null);
    setSaving(true);
    try {
      const modulesInPlan = savedModules(draft);
      const result = await aiSetupApi.apply({
        period: draft.period,
        habits: draft.habits.map((habit) => ({ ...habit, title: habit.title.trim() })),
        tasks: draft.tasks.map((task) => ({ ...task, title: task.title.trim() })),
        nutrition: draft.nutrition,
        notes: draft.notes.map((note) => ({ title: note.title.trim(), content: note.content.trim() })),
        enableModules: enable.filter((module) => modulesInPlan.includes(module)),
      });
      // Tasks, habits, nutrition, notes, usage counters and the account's modules all changed.
      await queryClient.invalidateQueries();
      onSaved(result);
    } catch (saveError) {
      const key = errorKey(saveError);
      setError(
        key && key !== 'aiSetup.errors.tooShort'
          ? t(key)
          : (planLimitMessage(saveError, t) ?? mapAuthError(saveError, t)),
      );
    } finally {
      setSaving(false);
    }
  };

  const busy = building || saving;
  const title = draft
    ? `${t('aiSetup.review.title')} · ${t('aiSetup.review.period', {
        from: formatDayMonth(draft.from, language),
        to: formatDayMonth(draft.to, language),
      })}`
    : welcome
      ? t('aiSetup.welcome.title')
      : period === 'week'
        ? t('aiSetup.titleWeek')
        : t('aiSetup.titleMonth');

  const errorLine = error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null;
  const footer = draft ? (
    <>
    {errorLine}
    <View style={styles.footerRow}>
      <View style={styles.flex}>
        <AppButton variant="secondary" label={t('aiSetup.review.edit')} disabled={busy} onPress={() => setDraft(null)} />
      </View>
      <View style={styles.flex}>
        <AppButton
          icon="checkmark"
          label={t('aiSetup.review.approve')}
          loading={saving}
          disabled={planIsEmpty(draft)}
          onPress={() => void onApprove()}
        />
      </View>
    </View>
    </>
  ) : building ? null : (
    <>
      {errorLine}
      <Text style={[styles.counter, { color: pickedTextLength > AI_SETUP_TEXT_MAX ? colors.danger : colors.muted }]}>
        {t('aiSetup.counter', { count: pickedTextLength, max: AI_SETUP_TEXT_MAX })}
      </Text>
      <View style={styles.footerRow}>
        <View style={styles.flex}>
          <AppButton
            variant="secondary"
            label={welcome ? t('aiSetup.welcome.skip') : t('common.cancel')}
            onPress={onClose}
          />
        </View>
        <View style={styles.flex}>
          <AppButton icon="sparkles-outline" label={t('aiSetup.build')} disabled={!canBuild} onPress={() => void onBuild()} />
        </View>
      </View>
    </>
  );

  return (
    <SheetModal
      visible={visible}
      title={title}
      bodyKey={draft ? 'review' : building ? 'building' : 'questions'}
      onClose={busy ? () => undefined : onClose}
      footer={footer}
    >
      <View style={styles.badges}>
        <View style={[styles.badge, { backgroundColor: colors.brand }]}>
          <AppIcon name="sparkles-outline" size={13} color={colors.onBrand} />
          <Text style={[styles.badgeText, { color: colors.onBrand }]}>{t('aiSetup.badge')}</Text>
        </View>
        {welcome && !draft ? (
          <Text style={[styles.step, { color: colors.brand }]}>{t('aiSetup.welcome.step')}</Text>
        ) : null}
      </View>
      <Hint>{draft ? t('aiSetup.review.hint') : welcome ? t('aiSetup.welcome.hint') : t('aiSetup.hint')}</Hint>

      {draft ? (
        <AiSetupReview
          draft={draft}
          language={language}
          onChange={setDraft}
          enable={enable}
          onEnableChange={setEnable}
          wide={layout.isTablet}
        />
      ) : building ? (
        <View style={styles.building}>
          <ActivityIndicator color={colors.brand} size="large" />
          <Text style={[styles.buildingTitle, { color: colors.ink }]}>{t('aiSetup.building')}</Text>
          <Hint>{t('aiSetup.buildingHint')}</Hint>
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.block}>
            <View style={[styles.segment, { backgroundColor: `${colors.panel}e6`, borderColor: colors.line }]}>
              {(['week', 'month'] as const).map((option) => (
                <View key={option} style={styles.flex}>
                  <ChoiceChip
                    fill
                    label={t(`aiSetup.periods.${option}`)}
                    selected={period === option}
                    onPress={() => setPeriod(option)}
                  />
                </View>
              ))}
            </View>
            <Hint>{t(`aiSetup.periodHint.${period}`)}</Hint>
          </View>

          <View style={styles.block}>
            <FieldLabel label={t('aiSetup.pickSections')} />
            <ChipWrap>
              {SECTIONS.map(({ module, icon }) => {
                const off = !userHasModule(user, module);
                const label = t(`aiSetup.sections.${module}.label`);
                return (
                  <ChoiceChip
                    key={module}
                    icon={icon}
                    label={off ? `${label} · ${t('aiSetup.sectionOff')}` : label}
                    selected={modules.includes(module)}
                    onPress={() => toggleModule(module)}
                  />
                );
              })}
            </ChipWrap>
            {modules.length === 0 ? <Hint tone="danger">{t('aiSetup.pickOne')}</Hint> : null}
          </View>

          {SECTIONS.filter(({ module }) => modules.includes(module)).map(({ module, icon }) => {
            const examples = t(`aiSetup.sections.${module}.examples`, { returnObjects: true });
            return (
              <View
                key={module}
                style={[styles.section, { backgroundColor: `${colors.panel}e6`, borderColor: colors.line }]}
              >
                <View style={styles.sectionHead}>
                  <View style={[styles.sectionIcon, { backgroundColor: `${colors.brand}1f` }]}>
                    <AppIcon name={icon} size={18} color={colors.brand} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                      {t(`aiSetup.sections.${module}.label`)}
                    </Text>
                    <Hint>{t(`aiSetup.sections.${module}.help`)}</Hint>
                  </View>
                </View>

                <AiSetupQuestions
                  module={module}
                  answers={answers}
                  onChange={setAnswers}
                  language={language}
                  today={today}
                />

                {module === 'nutrition' ? (
                  <View style={styles.block}>
                    <FieldLabel label={t('aiSetup.questions.nutrition.goals')} />
                    <View style={styles.numbers}>
                      {NUMBER_FIELDS.map((field) => (
                        <View key={field.key} style={layout.isTablet ? styles.numberWide : styles.numberHalf}>
                          <Hint>{t(`aiSetup.numbers.${field.key}`)}</Hint>
                          <Field
                            keyboardType={field.decimal ? 'decimal-pad' : 'number-pad'}
                            value={numbers[field.key]}
                            placeholder="—"
                            onChangeText={(value) => setNumbers((current) => ({ ...current, [field.key]: value }))}
                          />
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                <View style={styles.block}>
                  <FieldLabel label={t('aiSetup.moreText')} />
                  <Field
                    multiline
                    value={texts[module]}
                    maxLength={AI_SETUP_FIELD_MAX}
                    onChangeText={(value) => setText(module, value)}
                    placeholder={t(`aiSetup.sections.${module}.placeholder`)}
                  />
                  {Array.isArray(examples) ? (
                    <ChipWrap>
                      {(examples as string[]).map((example) => (
                        <ChoiceChip
                          key={example}
                          icon="add"
                          label={example}
                          selected={false}
                          onPress={() => addExample(module, example)}
                        />
                      ))}
                    </ChipWrap>
                  ) : null}
                </View>
              </View>
            );
          })}

          <View style={styles.privacy}>
            <AppIcon name="lock-closed-outline" size={14} color={colors.muted} />
            <View style={styles.flex}>
              <Hint>{t('aiSetup.privacy')}</Hint>
            </View>
          </View>
        </View>
      )}

    </SheetModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  badges: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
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
  step: { fontFamily: fonts.bold, fontSize: 12.5, letterSpacing: 0.6, textTransform: 'uppercase' },
  form: { gap: 18 },
  block: { gap: 8 },
  segment: { borderRadius: 999, borderWidth: 1, flexDirection: 'row', gap: 6, padding: 4 },
  section: { borderRadius: 22, borderWidth: 1, gap: 14, padding: 14 },
  sectionHead: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 },
  sectionIcon: { alignItems: 'center', borderRadius: 12, height: 36, justifyContent: 'center', width: 36 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 17 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numberHalf: { flexBasis: '46%', flexGrow: 1, gap: 4 },
  numberWide: { flexBasis: '18%', flexGrow: 1, gap: 4 },
  privacy: { alignItems: 'flex-start', flexDirection: 'row', gap: 6 },
  building: { alignItems: 'center', gap: 10, paddingVertical: 60 },
  buildingTitle: { fontFamily: fonts.semibold, fontSize: 17 },
  counter: { fontFamily: fonts.medium, fontSize: 12.5, fontVariant: ['tabular-nums'], textAlign: 'right' },
  footerRow: { flexDirection: 'row', gap: 10, paddingBottom: 4 },
  error: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
});
