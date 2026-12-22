import { useState } from 'react';
import { ActivityIndicator, LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { isReduceMotion } from '../a11y/reduceMotion';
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
  { module: 'notes', icon: 'journal-outline' },
];
const ALL_SECTIONS = SECTIONS.map((section) => section.module);

/** The first screen: ideas to tap and one field. The AI sorts it into sections by itself. */
const QUICK = -1;
/** Leaves room for the tapped ideas within the server's limit for one field. */
const QUICK_MAX = 2500;

/** The one question each section asks in the detailed way. */
const ASK_KEY: Record<AiSetupModule, string> = {
  tasks: 'aiSetup.ask.tasks',
  habits: 'aiSetup.questions.habits.list',
  nutrition: 'aiSetup.ask.nutrition',
  notes: 'aiSetup.questions.notes.why',
};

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
/** Asked first in the nutrition step; the other numbers are under "details". */
const MAIN_NUMBERS: NumberField[] = ['currentWeightKg', 'weightGoalKg'];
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
  // Opened from a section: only that one. "Back" leads to the list with the others.
  if (focus) return [focus];
  const on = ALL_SECTIONS.filter((module) => userHasModule(user, module));
  return on.length > 0 ? on : ['tasks', 'habits'];
}

/**
 * AI setup, same as the site's dialog. One screen is enough: tap ideas or write what you want, then
 * check the plan. "Answer by section" leads to the detailed way: the sections, then one question for
 * each. Nothing is saved before Approve.
 */
export function AiSetupSheet(props: AiSetupSheetProps) {
  // A fresh form every time it opens: the content is mounted only while visible.
  return props.visible ? <AiSetupContent {...props} /> : null;
}

function AiSetupContent({ visible, focus, initialPeriod, onClose, onSaved }: AiSetupSheetProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en').slice(0, 2) as AppLanguage;
  const { colors } = useTheme();
  const layout = useLayout();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { today } = useAccountToday();

  const [period, setPeriod] = useState<AiSetupPeriod>(initialPeriod ?? 'week');
  const [modules, setModules] = useState<AiSetupModule[]>(() => defaultModules(user, focus));
  /** QUICK, or the detailed way: 0 = sections, then 1..modules.length = one section each. */
  const [step, setStep] = useState(QUICK);
  const [ideas, setIdeas] = useState<string[]>([]);
  const [quickText, setQuickText] = useState('');
  const [details, setDetails] = useState(false);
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
  const settings = useNutritionSettings(step !== QUICK);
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

  const quick = step === QUICK;
  const wish = [...ideas, quickText.trim()]
    .filter(Boolean)
    .map((part) => part.replace(/[.!?]?$/, '.'))
    .join(' ');
  // The quick way lets the AI use every section; switched-off ones are offered in the review.
  // Without Habits, routines come back as tasks instead.
  const sections = quick
    ? ALL_SECTIONS.filter((module) => module !== 'habits' || userHasModule(user, module))
    : modules;
  const pickedTextLength = quick
    ? wish.length
    : modules.reduce((sum, module) => sum + texts[module].trim().length, 0) + answersLength(answers, modules);
  const typedNumbers: AiSetupNutritionNumbers = {};
  if (!quick && modules.includes('nutrition')) {
    for (const field of NUMBER_FIELDS) {
      const value = Number(numbers[field.key].replace(',', '.'));
      if (numbers[field.key].trim() && Number.isFinite(value) && value >= field.min && value <= field.max) {
        typedNumbers[field.key] = value;
      }
    }
  }
  // Only goal numbers count as "something to plan"; the body profile alone is not a plan.
  const hasNumbers = Object.keys(typedNumbers).length > 0;
  // Only in the detailed way, where the person sees these fields. The quick way leaves the saved
  // profile out of the request to the AI: the server fills calories from it after the AI's answer.
  if (!quick && modules.includes('nutrition')) {
    for (const [key, value] of Object.entries(bodyPayload(answers))) {
      if (value !== null) Object.assign(typedNumbers, { [key]: value });
    }
  }
  const sendNumbers = Object.keys(typedNumbers).length > 0;
  const canBuild =
    sections.length > 0 && (pickedTextLength >= AI_SETUP_TEXT_MIN || hasNumbers) && pickedTextLength <= AI_SETUP_TEXT_MAX;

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
        modules: sections,
        texts: quick
          ? { ...EMPTY_TEXTS, tasks: wish }
          : modules.reduce<Texts>((all, module) => ({ ...all, [module]: texts[module].trim() }), {
              ...EMPTY_TEXTS,
            }),
        nutrition: sendNumbers ? typedNumbers : undefined,
        answers: quick ? {} : answersPayload(answers, modules),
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
  const steps = SECTIONS.filter(({ module }) => modules.includes(module));
  const current = step > 0 ? steps[step - 1] : undefined;
  const lastStep = step > 0 && step >= steps.length;
  const stepEmpty = current
    ? !texts[current.module].trim() &&
      Object.keys(answersPayload(answers, [current.module]) ?? {}).length === 0 &&
      (current.module !== 'nutrition' || !hasNumbers)
    : false;
  const title = draft
    ? `${t('aiSetup.review.title')} · ${t('aiSetup.review.period', {
        from: formatDayMonth(draft.from, language),
        to: formatDayMonth(draft.to, language),
      })}`
    : current
      ? t(ASK_KEY[current.module])
      : t(quick ? 'aiSetup.quick.title' : 'aiSetup.pickSections');

  const goTo = (next: number) => {
    setError(null);
    setDetails(false);
    setStep(next);
  };
  const openDetailed = () => {
    // Keep what was already said.
    if (wish && !texts.tasks) setText('tasks', wish);
    goTo(focus ? 1 : 0);
  };

  const errorLine = error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null;
  const footer = draft ? (
    <>
      {errorLine}
      <View style={styles.footerRow}>
        <AppButton variant="secondary" label={t('aiSetup.review.edit')} disabled={busy} onPress={() => setDraft(null)} />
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
      <View style={styles.footerRow}>
        {quick ? null : (
          <AppButton
            variant="secondary"
            icon="chevron-back"
            label={t('aiSetup.tour.back')}
            onPress={() => goTo(step - 1)}
          />
        )}
        <View style={styles.flex}>
          {quick || lastStep ? (
            <AppButton
              icon="sparkles-outline"
              label={t('aiSetup.build')}
              disabled={quick && !wish}
              onPress={() => void onBuild()}
            />
          ) : (
            <AppButton
              variant={stepEmpty ? 'secondary' : 'primary'}
              label={t(stepEmpty ? 'aiSetup.tour.skip' : 'aiSetup.tour.next')}
              disabled={modules.length === 0}
              onPress={() => goTo(step + 1)}
            />
          )}
        </View>
      </View>
    </>
  );

  const quickIdeas = t('aiSetup.quick.ideas', { returnObjects: true });
  const examples = t('aiSetup.sections.tasks.examples', { returnObjects: true });

  const periodSwitch = (
    <View style={[styles.segment, { backgroundColor: `${colors.panel}e6`, borderColor: colors.line }]}>
      {(['week', 'month'] as const).map((option) => (
        <Pressable
          key={option}
          accessibilityRole="button"
          accessibilityState={{ selected: period === option }}
          onPress={() => setPeriod(option)}
          style={[styles.segmentItem, period === option && { backgroundColor: colors.brand }]}
        >
          <Text style={[styles.segmentText, { color: period === option ? colors.onBrand : colors.muted }]}>
            {t(`aiSetup.periods.${option}`)}
          </Text>
        </Pressable>
      ))}
    </View>
  );

  const numberFields = (fields: typeof NUMBER_FIELDS) => (
    <View style={styles.numbers}>
      {fields.map((field) => (
        <View key={field.key} style={styles.numberHalf}>
          <Hint>{t(`aiSetup.numbers.${field.key}`)}</Hint>
          <Field
            keyboardType={field.decimal ? 'decimal-pad' : 'number-pad'}
            accessibilityLabel={t(`aiSetup.numbers.${field.key}`)}
            value={numbers[field.key]}
            placeholder="—"
            onChangeText={(value) => setNumbers((all) => ({ ...all, [field.key]: value }))}
          />
        </View>
      ))}
    </View>
  );

  const textField = (module: AiSetupModule) => (
    <Field
      multiline
      accessibilityLabel={module === 'tasks' ? title : t('aiSetup.moreText')}
      value={texts[module]}
      maxLength={AI_SETUP_FIELD_MAX}
      onChangeText={(value) => setText(module, value)}
      placeholder={t(`aiSetup.sections.${module}.placeholder`)}
    />
  );

  return (
    <SheetModal
      visible={visible}
      title={title}
      bodyKey={draft ? 'review' : building ? 'building' : `step-${step}`}
      onClose={busy ? () => undefined : onClose}
      footer={footer}
    >
      {!draft && !building && !quick ? (
        <View
          accessible
          accessibilityLabel={t('aiSetup.step', { current: step + 1, total: steps.length + 1 })}
          style={styles.progress}
        >
          {[null, ...steps].map((item, index) => (
            <View
              key={item?.module ?? 'start'}
              style={[styles.progressBar, { backgroundColor: index <= step ? colors.brand : `${colors.brand}26` }]}
            />
          ))}
        </View>
      ) : null}
      {building ? null : current && !draft ? (
        <View style={styles.sectionName}>
          <AppIcon name={current.icon} size={15} color={colors.brand} />
          <Text style={[styles.sectionNameText, { color: colors.brand }]}>
            {t(`aiSetup.sections.${current.module}.label`)}
          </Text>
        </View>
      ) : (
        <Hint>{t(draft ? 'aiSetup.review.hint' : quick ? 'aiSetup.quick.hint' : 'aiSetup.shortHint')}</Hint>
      )}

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
      ) : quick ? (
        <View style={styles.form}>
          {/* On top, so the keyboard never covers it. */}
          <Field
            multiline
            accessibilityLabel={title}
            value={quickText}
            maxLength={QUICK_MAX}
            onChangeText={setQuickText}
            placeholder={t('aiSetup.quick.placeholder')}
          />
          <View style={styles.ideas}>
            {(Array.isArray(quickIdeas) ? (quickIdeas as string[]) : []).map((idea) => {
              const on = ideas.includes(idea);
              return (
                <Pressable
                  key={idea}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() =>
                    setIdeas((all) => (all.includes(idea) ? all.filter((item) => item !== idea) : [...all, idea]))
                  }
                  style={({ pressed }) => [
                    styles.idea,
                    layout.isTablet && styles.ideaWide,
                    on
                      ? { backgroundColor: colors.brand, borderColor: colors.brand }
                      : { backgroundColor: colors.panel, borderColor: colors.line },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <AppIcon name={on ? 'checkmark' : 'add'} size={16} color={on ? colors.onBrand : colors.brand} />
                  <Text style={[styles.ideaText, { color: on ? colors.onBrand : colors.ink }]}>{idea}</Text>
                </Pressable>
              );
            })}
          </View>
          {periodSwitch}
          <Pressable
            accessibilityRole="button"
            onPress={openDetailed}
            style={({ pressed }) => [styles.detailed, pressed && { opacity: 0.6 }]}
          >
            <Text style={[styles.detailedText, { color: colors.muted }]}>{t('aiSetup.quick.detailed')}</Text>
            <AppIcon name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>
        </View>
      ) : current ? (
        <View style={styles.form}>
          {current.module === 'tasks' ? textField('tasks') : null}
          {current.module === 'nutrition'
            ? numberFields(NUMBER_FIELDS.filter((field) => MAIN_NUMBERS.includes(field.key)))
            : null}
          <AiSetupQuestions
            module={current.module}
            part="main"
            answers={answers}
            onChange={setAnswers}
            language={language}
            today={today}
          />
          {current.module === 'tasks' && Array.isArray(examples) ? (
            <ChipWrap>
              {(examples as string[]).map((example) => (
                <ChoiceChip
                  key={example}
                  icon="add"
                  label={example}
                  selected={false}
                  onPress={() => addExample('tasks', example)}
                />
              ))}
            </ChipWrap>
          ) : null}

          <View style={[styles.details, { borderColor: colors.line }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: details }}
              onPress={() => {
                if (!isReduceMotion()) {
                  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
                }
                setDetails((open) => !open);
              }}
              style={styles.detailsHead}
            >
              <Text style={[styles.detailsTitle, { color: colors.ink }]}>{t('aiSetup.details')}</Text>
              <View style={details && styles.turned}>
                <AppIcon name="chevron-down" size={18} color={colors.muted} />
              </View>
            </Pressable>
            {details ? (
              <View style={styles.detailsBody}>
                {current.module === 'nutrition'
                  ? numberFields(NUMBER_FIELDS.filter((field) => !MAIN_NUMBERS.includes(field.key)))
                  : null}
                <AiSetupQuestions
                  module={current.module}
                  part="more"
                  answers={answers}
                  onChange={setAnswers}
                  language={language}
                  today={today}
                />
                {current.module === 'tasks' ? null : (
                  <View style={styles.block}>
                    <FieldLabel label={t('aiSetup.moreText')} />
                    {textField(current.module)}
                  </View>
                )}
              </View>
            ) : null}
          </View>

          {lastStep ? (
            <View style={styles.privacy}>
              <AppIcon name="lock-closed-outline" size={14} color={colors.muted} />
              <View style={styles.flex}>
                <Hint>{t('aiSetup.privacy')}</Hint>
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.ideas}>
            {SECTIONS.map(({ module, icon }) => {
              const on = modules.includes(module);
              return (
                <Pressable
                  key={module}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  onPress={() => toggleModule(module)}
                  style={({ pressed }) => [
                    styles.idea,
                    styles.sectionTile,
                    on
                      ? { backgroundColor: `${colors.brand}17`, borderColor: colors.brand }
                      : { backgroundColor: colors.panel, borderColor: colors.line },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <AppIcon name={icon} size={20} color={on ? colors.brand : colors.muted} />
                  <View style={styles.flex}>
                    <Text style={[styles.sectionTileText, { color: colors.ink }]}>
                      {t(`aiSetup.sections.${module}.label`)}
                    </Text>
                    {userHasModule(user, module) ? null : <Hint>{t('aiSetup.sectionOff')}</Hint>}
                  </View>
                </Pressable>
              );
            })}
          </View>
          {periodSwitch}
          {modules.length === 0 ? <Hint tone="danger">{t('aiSetup.pickOne')}</Hint> : null}
        </View>
      )}
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  progress: { flexDirection: 'row', gap: 6 },
  progressBar: { borderRadius: 2, flex: 1, height: 4 },
  sectionName: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  sectionNameText: { fontFamily: fonts.semibold, fontSize: 13 },
  form: { gap: 16 },
  block: { gap: 8 },
  segment: { borderRadius: 999, borderWidth: 1, flexDirection: 'row', gap: 4, padding: 4 },
  segmentItem: { alignItems: 'center', borderRadius: 999, flex: 1, justifyContent: 'center', minHeight: 42 },
  segmentText: { fontFamily: fonts.semibold, fontSize: 14.5 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Two in a row on a phone, whatever the length of the text; three on a tablet.
  idea: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: '47%',
    flexDirection: 'row',
    flexGrow: 1,
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  ideaWide: { flexBasis: '31%' },
  ideaText: { flex: 1, fontFamily: fonts.medium, fontSize: 13.5, lineHeight: 17 },
  sectionTile: { borderWidth: 1.5, minHeight: 60 },
  sectionTileText: { fontFamily: fonts.semibold, fontSize: 14.5 },
  detailed: {
    alignItems: 'center',
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  detailedText: { fontFamily: fonts.medium, fontSize: 14 },
  details: { borderRadius: 18, borderWidth: 1 },
  detailsHead: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    minHeight: 50,
    paddingHorizontal: 14,
  },
  detailsTitle: { flex: 1, fontFamily: fonts.medium, fontSize: 14.5 },
  detailsBody: { gap: 16, paddingBottom: 14, paddingHorizontal: 14 },
  turned: { transform: [{ rotate: '180deg' }] },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numberHalf: { flexBasis: '46%', flexGrow: 1, gap: 4, justifyContent: 'flex-end' },
  privacy: { alignItems: 'flex-start', flexDirection: 'row', gap: 6 },
  building: { alignItems: 'center', gap: 10, paddingVertical: 60 },
  buildingTitle: { fontFamily: fonts.semibold, fontSize: 17 },
  footerRow: { flexDirection: 'row', gap: 10, paddingBottom: 4 },
  error: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
});
