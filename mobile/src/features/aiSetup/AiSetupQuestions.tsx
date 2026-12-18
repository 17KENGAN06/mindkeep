import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChoiceChip } from '../../components/ui';
import { DatePickerField } from '../../components/DatePickerField';
import { AppIcon } from '../../components/AppIcon';
import { fonts } from '../../config/fonts';
import { useTheme } from '../theme/useTheme';
import type { AppLanguage } from '../../i18n';
import type { AiSetupModule } from '../../types/aiSetup';
import type { BodyActivity } from '../../types/nutrition';
import {
  AI_SETUP_GOAL_MAX,
  AI_SETUP_MAX_HABITS,
  TASK_MINUTES_OPTIONS,
  type AnswersState,
} from './aiSetupAnswers';
import { ChipRow, ChipWrap, DayToggles, Field, FieldLabel, Hint, IconButton, TimeField } from './aiSetupUi';

const ACTIVITY_LEVELS: BodyActivity[] = ['sedentary', 'light', 'moderate', 'high', 'athlete'];
const TIMES_PER_WEEK = [1, 2, 3, 4, 5, 6, 7];

type AiSetupQuestionsProps = {
  module: AiSetupModule;
  answers: AnswersState;
  onChange: (answers: AnswersState) => void;
  language: AppLanguage;
  today: string;
};

/** Short questions per section (same as the site's AiSetupQuestions), filled before the free text. */
export function AiSetupQuestions({ module, answers, onChange, language, today }: AiSetupQuestionsProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const q = (key: string, options?: Record<string, unknown>) => t(`aiSetup.questions.${module}.${key}`, options);
  const minutesLabel = (minutes: number) =>
    minutes >= 60 && minutes % 60 === 0
      ? t('aiSetup.questions.tasks.hoursValue', { hours: minutes / 60 })
      : minutes > 60
        ? t('aiSetup.questions.tasks.hoursValue', { hours: (minutes / 60).toLocaleString(language) })
        : t('aiSetup.questions.tasks.minutesValue', { count: minutes });

  if (module === 'tasks') {
    const tasks = answers.tasks;
    const set = (change: Partial<AnswersState['tasks']>) => onChange({ ...answers, tasks: { ...tasks, ...change } });
    return (
      <View style={styles.group}>
        <FieldLabel label={q('goal')} hint={q('goalHint')} />
        <Field
          multiline
          value={tasks.goal}
          maxLength={AI_SETUP_GOAL_MAX}
          onChangeText={(goal) => set({ goal })}
          placeholder={q('goalPlaceholder')}
        />

        <FieldLabel label={q('deadline')} />
        <View style={styles.row}>
          <View style={styles.flex}>
            <DatePickerField
              title={q('deadline')}
              value={tasks.deadline}
              onChange={(deadline) => set({ deadline: deadline < today ? today : deadline })}
            />
          </View>
          {tasks.deadline ? (
            <IconButton icon="close" label={t('aiSetup.review.remove')} onPress={() => set({ deadline: '' })} />
          ) : null}
        </View>

        <FieldLabel label={q('minutes')} />
        <ChipRow>
          <ChoiceChip
            label={q('minutesAny')}
            selected={!tasks.minutesPerDay}
            onPress={() => set({ minutesPerDay: '' })}
          />
          {TASK_MINUTES_OPTIONS.map((minutes) => (
            <ChoiceChip
              key={minutes}
              label={minutesLabel(minutes)}
              selected={tasks.minutesPerDay === String(minutes)}
              onPress={() => set({ minutesPerDay: String(minutes) })}
            />
          ))}
        </ChipRow>

        <FieldLabel label={q('days')} hint={q('daysHint')} />
        <DayToggles value={tasks.days} onChange={(days) => set({ days })} language={language} />
      </View>
    );
  }

  if (module === 'habits') {
    const rows = answers.habits;
    const setRows = (habits: AnswersState['habits']) => onChange({ ...answers, habits });
    const setRow = (index: number, change: Partial<AnswersState['habits'][number]>) =>
      setRows(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));
    const suggestions = t('aiSetup.questions.habits.suggestions', { returnObjects: true });
    const taken = new Set(rows.map((row) => row.title.trim().toLowerCase()));
    const full = rows.length >= AI_SETUP_MAX_HABITS;
    return (
      <View style={styles.group}>
        <FieldLabel label={q('list')} />
        {rows.map((row, index) => (
          <View key={index} style={[styles.card, { borderColor: colors.line, backgroundColor: `${colors.brand}0a` }]}>
            <View style={styles.row}>
              <Field
                style={styles.flex}
                value={row.title}
                maxLength={70}
                onChangeText={(title) => setRow(index, { title })}
                placeholder={q('namePlaceholder')}
                accessibilityLabel={q('name')}
              />
              <TimeField value={row.time} onChange={(time) => setRow(index, { time })} label={q('time')} />
              <IconButton
                icon="trash-outline"
                tone="danger"
                label={t('aiSetup.review.remove')}
                onPress={() => setRows(rows.filter((_, i) => i !== index))}
              />
            </View>
            <ChipRow>
              {TIMES_PER_WEEK.map((count) => (
                <ChoiceChip
                  key={count}
                  label={count === 7 ? t('aiSetup.review.everyDay') : t('aiSetup.review.timesPerWeek', { count })}
                  selected={row.timesPerWeek === count}
                  onPress={() => setRow(index, { timesPerWeek: count })}
                />
              ))}
            </ChipRow>
          </View>
        ))}
        <ChipWrap>
          {!full ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setRows([...rows, { title: '', timesPerWeek: 7, time: '' }])}
              style={({ pressed }) => [styles.addChip, { backgroundColor: `${colors.brand}${pressed ? '33' : '1f'}` }]}
            >
              <AppIcon name="add" size={16} color={colors.brand} />
              <Text style={[styles.addText, { color: colors.brand }]}>{q('add')}</Text>
            </Pressable>
          ) : null}
          {Array.isArray(suggestions)
            ? (suggestions as Array<{ title: string; times: number }>)
                .filter((item) => !taken.has(item.title.toLowerCase()))
                .map((item) => (
                  <ChoiceChip
                    key={item.title}
                    icon="add"
                    label={item.title}
                    selected={false}
                    disabled={full}
                    onPress={() => setRows([...rows, { title: item.title, timesPerWeek: item.times, time: '' }])}
                  />
                ))
            : null}
        </ChipWrap>
        <Hint>{q('hint')}</Hint>
      </View>
    );
  }

  if (module === 'nutrition') {
    const body = answers.body;
    const set = (change: Partial<AnswersState['body']>) => onChange({ ...answers, body: { ...body, ...change } });
    return (
      <View style={styles.group}>
        <FieldLabel label={q('body')} />
        <View style={styles.row}>
          {(['female', 'male'] as const).map((sex) => (
            <View key={sex} style={styles.flex}>
              <ChoiceChip
                fill
                label={sex === 'female' ? t('fuel.helper.sexFemale') : t('fuel.helper.sexMale')}
                selected={body.bodySex === sex}
                onPress={() => set({ bodySex: body.bodySex === sex ? '' : sex })}
              />
            </View>
          ))}
        </View>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Hint>{q('age')}</Hint>
            <Field
              keyboardType="number-pad"
              value={body.bodyAge}
              maxLength={3}
              onChangeText={(bodyAge) => set({ bodyAge: bodyAge.replace(/\D/g, '') })}
              placeholder="30"
              accessibilityLabel={t('fuel.helper.age')}
            />
          </View>
          <View style={styles.flex}>
            <Hint>{q('height')}</Hint>
            <Field
              keyboardType="number-pad"
              value={body.bodyHeightCm}
              maxLength={3}
              onChangeText={(bodyHeightCm) => set({ bodyHeightCm: bodyHeightCm.replace(/\D/g, '') })}
              placeholder="170"
              accessibilityLabel={t('fuel.helper.height')}
            />
          </View>
        </View>
        <Hint>{t('fuel.helper.activity')}</Hint>
        <ChipWrap>
          {ACTIVITY_LEVELS.map((level) => (
            <ChoiceChip
              key={level}
              label={t(`fuel.helper.activityLevels.${level}`)}
              selected={body.bodyActivity === level}
              onPress={() => set({ bodyActivity: body.bodyActivity === level ? '' : level })}
            />
          ))}
        </ChipWrap>
        <Hint>{q('bodyHint')}</Hint>
      </View>
    );
  }

  const notes = answers.notes;
  const set = (change: Partial<AnswersState['notes']>) => onChange({ ...answers, notes: { ...notes, ...change } });
  return (
    <View style={styles.group}>
      <FieldLabel label={q('why')} />
      <Field
        multiline
        style={styles.shortArea}
        value={notes.why}
        maxLength={600}
        onChangeText={(why) => set({ why })}
        placeholder={q('whyPlaceholder')}
      />
      <FieldLabel label={q('obstacles')} />
      <Field
        multiline
        style={styles.shortArea}
        value={notes.obstacles}
        maxLength={600}
        onChangeText={(obstacles) => set({ obstacles })}
        placeholder={q('obstaclesPlaceholder')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  flex: { flex: 1, gap: 4 },
  card: { borderRadius: 18, borderWidth: 1, gap: 10, padding: 10 },
  shortArea: { minHeight: 80 },
  addChip: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 4,
    minHeight: 38,
    paddingHorizontal: 14,
  },
  addText: { fontFamily: fonts.semibold, fontSize: 14 },
});
