import { useEffect, useState, type ReactNode } from 'react';
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { ChoiceChip } from '../../components/ui';
import { fonts } from '../../config/fonts';
import { userHasModule } from '../../config/appModules';
import { useAuth } from '../auth/useAuth';
import { isReduceMotion } from '../a11y/reduceMotion';
import { PlanAdviceList } from '../diary/PlanAdviceList';
import { useTheme } from '../theme/useTheme';
import type { AppLanguage } from '../../i18n';
import type {
  AiSetupDraft,
  AiSetupHabit,
  AiSetupModule,
  AiSetupNote,
  AiSetupNutrition,
  AiSetupTask,
} from '../../types/aiSetup';
import { weekdayLabels } from '../../utils/date';
import { AI_SETUP_MAX_HABITS } from './aiSetupAnswers';
import {
  daysOf,
  habitToTask,
  isoWeekday,
  nutritionOutOfRange,
  planCalories,
  roundKg,
  savedModules,
  taskOccurrences,
  taskRepeats,
  taskToHabit,
  type NutritionNumberKey,
} from './aiSetupPlan';
import { formatDayMonth } from './aiSetupDates';
import { ChipRow, ChipWrap, Field, Hint, IconButton, TimeField } from './aiSetupUi';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

const NUTRITION_FIELDS: Array<{ key: NutritionNumberKey; decimal: boolean }> = [
  { key: 'currentWeightKg', decimal: true },
  { key: 'weightGoalKg', decimal: true },
  { key: 'calorieGoal', decimal: false },
  { key: 'stepsGoal', decimal: false },
  { key: 'waterGoal', decimal: false },
];

function Group({
  icon,
  title,
  count,
  children,
}: {
  icon: AppIconName;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      <View style={styles.groupHead}>
        <AppIcon name={icon} size={18} color={colors.brand} />
        <Text style={[styles.groupTitle, { color: colors.ink }]}>
          {title}
          {count !== undefined ? <Text style={{ color: colors.muted }}> · {count}</Text> : null}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: `${colors.brand}0a`, borderColor: colors.line }]}>{children}</View>
  );
}

/** One habit or task: a short line to read; its fields open on tap. */
function PlanRow({
  title,
  summary,
  detail,
  invalid,
  open,
  onToggle,
  onRemove,
  action,
  children,
}: {
  title: string;
  summary: string;
  detail?: string;
  invalid: boolean;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
  /** A quiet link under the row, seen without opening it. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.planRow,
        { backgroundColor: `${colors.brand}0a`, borderColor: open ? `${colors.brand}66` : colors.line },
      ]}
    >
      <View style={styles.planHead}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={onToggle}
          style={styles.planMain}
        >
          <View style={styles.flex}>
            <Text style={[styles.planTitle, { color: colors.ink }]}>{title}</Text>
            <Text style={[styles.planSummary, { color: invalid ? colors.danger : colors.muted }]}>{summary}</Text>
            {detail ? (
              <Text style={[styles.planSummary, { color: colors.muted }]} numberOfLines={1}>
                {detail}
              </Text>
            ) : null}
          </View>
          <View style={open && styles.turned}>
            <AppIcon name="chevron-down" size={18} color={colors.muted} />
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('aiSetup.review.remove')}: ${title}`}
          onPress={onRemove}
          style={({ pressed }) => [styles.planRemove, pressed && { opacity: 0.5 }]}
        >
          <AppIcon name="trash-outline" size={17} color={colors.muted} />
        </Pressable>
      </View>
      {action ? <View style={styles.planAction}>{action}</View> : null}
      {open ? <View style={styles.planBody}>{children}</View> : null}
    </View>
  );
}

/** Number field kept as text while typing, so "82," or an empty box do not jump. */
function NumberBox({
  label,
  value,
  decimal,
  onChange,
}: {
  label: string;
  value: number | null | undefined;
  decimal: boolean;
  onChange: (raw: string) => void;
}) {
  const shown = value === null || value === undefined ? '' : String(value);
  const [text, setText] = useState(shown);
  // Follow outside changes (computed calories, derived target) unless the typed text means the same.
  useEffect(() => {
    const parsed = text.trim() === '' ? null : Number(text.replace(',', '.'));
    if (parsed !== (value ?? null)) setText(shown);
    // Only when the value changes from outside; the text is read, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <View style={styles.numberBox}>
      <Hint>{label}</Hint>
      <Field
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        value={text}
        placeholder="—"
        onChangeText={(next) => {
          setText(next);
          onChange(next);
        }}
      />
    </View>
  );
}

type AiSetupReviewProps = {
  draft: AiSetupDraft;
  language: AppLanguage;
  onChange: (draft: AiSetupDraft) => void;
  /** Switched-off sections the person agrees to turn on. */
  enable: AiSetupModule[];
  onEnableChange: (modules: AiSetupModule[]) => void;
  /** Tablets: nutrition fields in one row. */
  wide: boolean;
};

/** The plan before Approve: everything editable, nothing saved yet (site: AiSetupReview). */
export function AiSetupReview({ draft, language, onChange, enable, onEnableChange, wide }: AiSetupReviewProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const weekdayNames = weekdayLabels(language);
  const weekdayLabel = (day: number) => weekdayNames[day - 1] ?? String(day);
  const days = daysOf(draft.from, draft.to);
  const [datePickerFor, setDatePickerFor] = useState<number | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const showRow = (row: string | null) => {
    if (!isReduceMotion()) {
      LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
    }
    setDatePickerFor(null);
    setOpenRow(row);
  };
  const toggleRow = (row: string) => showRow(openRow === row ? null : row);
  const taskSummary = (task: AiSetupTask) => {
    let when = t('aiSetup.review.everyDay');
    if (task.dates.length > 0) {
      const shown = task.dates.slice(0, 3).map((date) => formatDayMonth(date, language));
      when = shown.join(', ') + (task.dates.length > 3 ? ` +${task.dates.length - 3}` : '');
    } else if (!task.everyDay) {
      when = task.weekdays.map(weekdayLabel).join(', ');
    }
    return [when, task.time, `${task.minutes} ${t('aiSetup.review.min')}`].filter(Boolean).join(' · ');
  };

  const setHabit = (index: number, change: Partial<AiSetupHabit>) =>
    onChange({ ...draft, habits: draft.habits.map((item, i) => (i === index ? { ...item, ...change } : item)) });
  const setTask = (index: number, change: Partial<AiSetupTask>) =>
    onChange({ ...draft, tasks: draft.tasks.map((item, i) => (i === index ? { ...item, ...change } : item)) });
  const setNote = (index: number, change: Partial<AiSetupNote>) =>
    onChange({ ...draft, notes: draft.notes.map((item, i) => (i === index ? { ...item, ...change } : item)) });
  const setNutrition = (key: NutritionNumberKey, raw: string) => {
    const parsed = raw.trim() === '' ? null : Number(raw.replace(',', '.'));
    const value = parsed !== null && Number.isFinite(parsed) ? parsed : null;
    const base: AiSetupNutrition = {
      calorieGoal: null,
      waterGoal: null,
      stepsGoal: null,
      weightGoalKg: null,
      currentWeightKg: null,
      weightChangeKg: null,
      bodySex: null,
      bodyAge: null,
      bodyHeightCm: null,
      bodyActivity: null,
      ...draft.nutrition,
    };
    const next = { ...base, [key]: value };
    // "Lose 5 kg": the target follows the weight typed now, until the target is edited by hand.
    const change = base.weightChangeKg;
    if (key === 'currentWeightKg' && change !== null && change !== undefined) {
      const derived = (weight: number | null) => (weight === null ? null : roundKg(weight + change));
      if (base.weightGoalKg === null || base.weightGoalKg === derived(base.currentWeightKg)) {
        next.weightGoalKg = derived(value);
      }
    }
    // Calories follow weight and target while they are the computed value (never a typed one).
    if (key !== 'calorieGoal' && (base.calorieGoal === null || base.calorieGoal === planCalories(base))) {
      next.calorieGoal = planCalories(next) ?? base.calorieGoal;
    }
    onChange({ ...draft, nutrition: next });
  };
  const habitAsTask = (index: number) => {
    showRow(null);
    onChange({
      ...draft,
      habits: draft.habits.filter((_, i) => i !== index),
      tasks: [...draft.tasks, habitToTask(draft.habits[index]!)],
    });
  };
  const taskAsHabit = (index: number) => {
    showRow(null);
    // Asking for a habit is also asking for the Habits section.
    const needsSection = !userHasModule(user, 'habits');
    onChange({
      ...draft,
      habits: [...draft.habits, taskToHabit(draft.tasks[index]!)],
      tasks: draft.tasks.filter((_, i) => i !== index),
      modulesToEnable:
        needsSection && !draft.modulesToEnable.includes('habits')
          ? [...draft.modulesToEnable, 'habits']
          : draft.modulesToEnable,
    });
    if (needsSection && !enable.includes('habits')) onEnableChange([...enable, 'habits']);
  };
  const removeHabit = (index: number) => {
    showRow(null);
    onChange({ ...draft, habits: draft.habits.filter((_, i) => i !== index) });
  };
  const removeTask = (index: number) => {
    showRow(null);
    onChange({ ...draft, tasks: draft.tasks.filter((_, i) => i !== index) });
  };
  const nutrition = draft.nutrition;
  const weightChange = nutrition?.weightChangeKg ?? null;
  const weightKnown = nutrition?.currentWeightKg ?? draft.lastWeightKg ?? null;
  const changeText =
    weightChange === null ? '' : `${weightChange > 0 ? '+' : '−'}${Math.abs(weightChange)}`;

  const inPlan = savedModules(draft);
  const offered = draft.modulesToEnable.filter((module) => inPlan.includes(module));
  const outOfRange = nutritionOutOfRange(draft.nutrition);

  return (
    <View style={styles.root}>
      {draft.habits.length > 0 ? (
        <Group icon="repeat-outline" title={t('aiSetup.sections.habits.label')} count={draft.habits.length}>
          <Hint>{t('aiSetup.review.habitsHint')}</Hint>
          {draft.habits.map((habit, index) => (
            <PlanRow
              key={index}
              title={habit.title.trim() || t('aiSetup.review.name')}
              summary={[
                habit.timesPerWeek === 7
                  ? t('aiSetup.review.everyDay')
                  : t('aiSetup.review.timesPerWeek', { count: habit.timesPerWeek }),
                habit.time,
              ]
                .filter(Boolean)
                .join(' · ')}
              invalid={!habit.title.trim()}
              open={openRow === `habit-${index}`}
              onToggle={() => toggleRow(`habit-${index}`)}
              onRemove={() => removeHabit(index)}
            >
              <View style={styles.row}>
                <Field
                  style={styles.flex}
                  value={habit.title}
                  maxLength={70}
                  accessibilityLabel={t('aiSetup.review.name')}
                  onChangeText={(title) => setHabit(index, { title })}
                />
                <TimeField
                  value={habit.time ?? ''}
                  label={t('aiSetup.review.time')}
                  onChange={(time) => setHabit(index, { time: time || null })}
                />
              </View>
              <ChipRow>
                {WEEKDAYS.map((count) => (
                  <ChoiceChip
                    key={count}
                    label={count === 7 ? t('aiSetup.review.everyDay') : t('aiSetup.review.timesPerWeek', { count })}
                    selected={habit.timesPerWeek === count}
                    onPress={() => setHabit(index, { timesPerWeek: count })}
                  />
                ))}
              </ChipRow>
              <Pressable
                accessibilityRole="button"
                onPress={() => habitAsTask(index)}
                style={({ pressed }) => [styles.textAction, pressed && { opacity: 0.6 }]}
              >
                <AppIcon name="swap-horizontal-outline" size={16} color={colors.brand} />
                <Text style={[styles.textActionLabel, { color: colors.brand }]}>{t('aiSetup.review.asTask')}</Text>
              </Pressable>
            </PlanRow>
          ))}
        </Group>
      ) : null}

      {draft.tasks.length > 0 ? (
        <Group icon="checkbox-outline" title={t('aiSetup.sections.tasks.label')} count={draft.tasks.length}>
          <Hint>{t('aiSetup.review.tasksHint')}</Hint>
          <PlanAdviceList tasks={draft.tasks} onTasksChange={(tasks) => onChange({ ...draft, tasks })} />
          {draft.tasks.map((task, index) => {
            const mode = task.dates.length > 0 ? 'dates' : task.everyDay ? 'daily' : 'weekdays';
            const count = taskOccurrences(task, draft.from, draft.to);
            const freeDays = days.filter((day) => !task.dates.includes(day));
            return (
              <PlanRow
                key={index}
                title={task.title.trim() || t('aiSetup.review.name')}
                summary={count === 0 ? t('aiSetup.review.noDays') : taskSummary(task)}
                detail={task.note}
                invalid={count === 0 || !task.title.trim()}
                open={openRow === `task-${index}`}
                onToggle={() => toggleRow(`task-${index}`)}
                onRemove={() => removeTask(index)}
                action={
                  taskRepeats(task) && task.title.trim() && draft.habits.length < AI_SETUP_MAX_HABITS ? (
                    <Pressable
                      accessibilityRole="button"
                      hitSlop={6}
                      onPress={() => taskAsHabit(index)}
                      style={({ pressed }) => [styles.textAction, pressed && { opacity: 0.6 }]}
                    >
                      <AppIcon name="repeat-outline" size={16} color={colors.brand} />
                      <Text style={[styles.textActionLabel, { color: colors.brand }]}>
                        {t('aiSetup.review.asHabit')}
                      </Text>
                    </Pressable>
                  ) : null
                }
              >
                <Field
                  value={task.title}
                  maxLength={200}
                  accessibilityLabel={t('aiSetup.review.name')}
                  onChangeText={(title) => setTask(index, { title })}
                />
                <View style={styles.row}>
                  <View style={styles.minutes}>
                    <Field
                      keyboardType="number-pad"
                      accessibilityLabel={t('aiSetup.review.minutes')}
                      value={String(task.minutes)}
                      onChangeText={(raw) =>
                        setTask(index, {
                          minutes: Math.min(1440, Math.max(1, Math.round(Number(raw.replace(/\D/g, '')) || 1))),
                        })
                      }
                    />
                  </View>
                  <Text style={[styles.unit, { color: colors.muted }]}>{t('aiSetup.review.min')}</Text>
                  <Text style={[styles.count, { color: colors.muted }]}>
                    {count === 0 ? t('aiSetup.review.noDays') : t('aiSetup.review.occurrences', { count })}
                  </Text>
                </View>
                <ChipRow>
                  <ChoiceChip
                    label={t('aiSetup.review.everyDay')}
                    selected={mode === 'daily'}
                    onPress={() => setTask(index, { everyDay: true, weekdays: [], dates: [] })}
                  />
                  <ChoiceChip
                    label={t('aiSetup.review.onWeekdays')}
                    selected={mode === 'weekdays'}
                    onPress={() =>
                      setTask(index, {
                        everyDay: false,
                        dates: [],
                        weekdays: task.weekdays.length > 0 ? task.weekdays : [isoWeekday(draft.from)],
                      })
                    }
                  />
                  <ChoiceChip
                    label={t('aiSetup.review.onDates')}
                    selected={mode === 'dates'}
                    onPress={() => setTask(index, { everyDay: false, weekdays: [], dates: [draft.from] })}
                  />
                </ChipRow>

                {mode === 'weekdays' ? (
                  <ChipWrap>
                    {WEEKDAYS.map((day) => {
                      const on = task.weekdays.includes(day);
                      return (
                        <ChoiceChip
                          key={day}
                          label={weekdayLabel(day)}
                          selected={on}
                          onPress={() =>
                            setTask(index, {
                              weekdays: on ? task.weekdays.filter((item) => item !== day) : [...task.weekdays, day].sort(),
                            })
                          }
                        />
                      );
                    })}
                  </ChipWrap>
                ) : null}

                {mode === 'dates' ? (
                  <View style={styles.dates}>
                    <ChipWrap>
                      {task.dates.map((date) => (
                        <ChoiceChip
                          key={date}
                          icon="close"
                          label={formatDayMonth(date, language)}
                          selected
                          onPress={() => setTask(index, { dates: task.dates.filter((item) => item !== date) })}
                        />
                      ))}
                      {freeDays.length > 0 ? (
                        <ChoiceChip
                          icon="add"
                          label={t('aiSetup.review.addDate')}
                          selected={datePickerFor === index}
                          onPress={() => setDatePickerFor(datePickerFor === index ? null : index)}
                        />
                      ) : null}
                    </ChipWrap>
                    {datePickerFor === index ? (
                      <ChipRow>
                        {freeDays.map((day) => (
                          <ChoiceChip
                            key={day}
                            label={`${weekdayLabel(isoWeekday(day))}, ${formatDayMonth(day, language)}`}
                            selected={false}
                            onPress={() => setTask(index, { dates: [...task.dates, day].sort() })}
                          />
                        ))}
                      </ChipRow>
                    ) : null}
                  </View>
                ) : null}

              </PlanRow>
            );
          })}
        </Group>
      ) : null}

      {nutrition ? (
        <Group icon="restaurant-outline" title={t('aiSetup.sections.nutrition.label')}>
          <Card>
            <View style={styles.numbers}>
              {NUTRITION_FIELDS.map(({ key, decimal }) => (
                <View key={key} style={wide ? styles.numberWide : styles.numberHalf}>
                  <NumberBox
                    label={t(`aiSetup.numbers.${key}`)}
                    value={nutrition[key]}
                    decimal={decimal}
                    onChange={(raw) => setNutrition(key, raw)}
                  />
                </View>
              ))}
            </View>
            {weightChange !== null && nutrition.weightGoalKg === null ? (
              <Text style={[styles.note, { color: colors.ink, backgroundColor: `${colors.brand}12` }]}>
                {t('aiSetup.review.weightChangeHint', { change: changeText })}
              </Text>
            ) : null}
            {weightChange !== null && nutrition.weightGoalKg !== null && weightKnown !== null ? (
              <Hint>{t('aiSetup.review.weightChangeDone', { change: changeText, from: weightKnown })}</Hint>
            ) : null}
            {nutrition.calorieGoal === null ? (
              <Hint>
                {nutrition.bodySex && nutrition.bodyAge && nutrition.bodyHeightCm && nutrition.bodyActivity
                  ? t('aiSetup.review.caloriesNeedWeight')
                  : t('aiSetup.review.caloriesHint')}
              </Hint>
            ) : null}
            <View style={styles.actions}>
              <View style={styles.flex}>
                <Hint tone={outOfRange ? 'danger' : undefined}>
                  {outOfRange ? t('aiSetup.review.nutritionRange') : t('aiSetup.review.nutritionHint')}
                </Hint>
              </View>
              <IconButton
                icon="trash-outline"
                tone="danger"
                label={t('aiSetup.review.remove')}
                onPress={() => onChange({ ...draft, nutrition: null })}
              />
            </View>
          </Card>
        </Group>
      ) : null}

      {draft.notes.length > 0 ? (
        <Group icon="journal-outline" title={t('aiSetup.sections.notes.label')} count={draft.notes.length}>
          {draft.notes.map((note, index) => (
            <Card key={index}>
              <View style={styles.row}>
                <Field
                  style={styles.flex}
                  value={note.title}
                  maxLength={120}
                  accessibilityLabel={t('aiSetup.review.name')}
                  onChangeText={(title) => setNote(index, { title })}
                />
                <IconButton
                  icon="trash-outline"
                  tone="danger"
                  label={t('aiSetup.review.remove')}
                  onPress={() => onChange({ ...draft, notes: draft.notes.filter((_, i) => i !== index) })}
                />
              </View>
              <Field
                multiline
                value={note.content}
                maxLength={4000}
                accessibilityLabel={t('aiSetup.review.noteText')}
                onChangeText={(content) => setNote(index, { content })}
              />
            </Card>
          ))}
        </Group>
      ) : null}

      {inPlan.length === 0 ? (
        <Card>
          <Hint>{t('aiSetup.review.empty')}</Hint>
        </Card>
      ) : null}

      {offered.length > 0 ? (
        <View style={[styles.enable, { backgroundColor: `${colors.brand}12`, borderColor: `${colors.brand}40` }]}>
          <Text style={[styles.enableTitle, { color: colors.ink }]}>{t('aiSetup.review.enableTitle')}</Text>
          {offered.map((module) => {
            const on = enable.includes(module);
            return (
              <Pressable
                key={module}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => onEnableChange(on ? enable.filter((item) => item !== module) : [...enable, module])}
                style={styles.check}
              >
                <View
                  style={[
                    styles.box,
                    { borderColor: on ? colors.brand : colors.line, backgroundColor: on ? colors.brand : 'transparent' },
                  ]}
                >
                  {on ? <AppIcon name="checkmark" size={14} color={colors.onBrand} /> : null}
                </View>
                <Text style={[styles.checkText, { color: colors.ink }]}>
                  {t('aiSetup.review.enableModule', { section: t(`aiSetup.sections.${module}.label`) })}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 22 },
  group: { gap: 10 },
  groupHead: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  groupTitle: { fontFamily: fonts.bold, fontSize: 16 },
  card: { borderRadius: 18, borderWidth: 1, gap: 10, padding: 12 },
  planRow: { borderRadius: 16, borderWidth: 1 },
  planHead: { alignItems: 'center', flexDirection: 'row' },
  planMain: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 56,
    paddingLeft: 13,
    paddingVertical: 9,
  },
  planTitle: { fontFamily: fonts.semibold, fontSize: 14.5, lineHeight: 19 },
  planSummary: { fontFamily: fonts.regular, fontSize: 12.5, lineHeight: 17 },
  planRemove: { alignItems: 'center', height: 46, justifyContent: 'center', width: 46 },
  planAction: { alignItems: 'flex-start', marginTop: -4, paddingBottom: 6, paddingHorizontal: 12 },
  planBody: { gap: 10, paddingBottom: 12, paddingHorizontal: 12 },
  turned: { transform: [{ rotate: '180deg' }] },
  row: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  actions: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  textAction: { alignItems: 'center', flexDirection: 'row', gap: 6, minHeight: 38 },
  textActionLabel: { fontFamily: fonts.semibold, fontSize: 14 },
  minutes: { width: 76 },
  unit: { fontFamily: fonts.medium, fontSize: 14 },
  count: { flex: 1, fontFamily: fonts.medium, fontSize: 13, textAlign: 'right' },
  dates: { gap: 8 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  numberHalf: { flexBasis: '46%', flexGrow: 1 },
  numberWide: { flexBasis: '18%', flexGrow: 1 },
  numberBox: { gap: 4 },
  note: { borderRadius: 12, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, padding: 10 },
  enable: { borderRadius: 18, borderWidth: 1, gap: 10, padding: 14 },
  enableTitle: { fontFamily: fonts.semibold, fontSize: 14.5 },
  check: { alignItems: 'center', flexDirection: 'row', gap: 10, minHeight: 36 },
  box: { alignItems: 'center', borderRadius: 7, borderWidth: 1.5, height: 22, justifyContent: 'center', width: 22 },
  checkText: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5 },
});
