import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppLanguage } from '@/i18n';
import type { AiSetupModule } from '@/types/aiSetup';
import type { BodyActivity } from '@/types/nutrition';
import { weekdayShort } from '@/utils/date';
import {
  AI_SETUP_GOAL_MAX,
  AI_SETUP_MAX_HABITS,
  TASK_MINUTES_OPTIONS,
  type AnswersState,
} from '@/features/aiSetup/aiSetupAnswers';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
const ACTIVITIES: BodyActivity[] = ['sedentary', 'light', 'moderate', 'high', 'athlete'];

const questionInputClass =
  'w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm text-ink outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200';

function Question({
  label,
  hint,
  htmlFor,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 space-y-1 ${className}`}>
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-ink">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[11px] leading-snug text-muted">{hint}</p> : null}
    </div>
  );
}

function DayToggles({
  value,
  onChange,
  language,
  label,
}: {
  value: number[];
  onChange: (days: number[]) => void;
  language: AppLanguage;
  label: string;
}) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={label}>
      {WEEKDAYS.map((day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            className={`h-9 min-w-10 rounded-full px-2 text-xs font-semibold transition ${
              on ? 'bg-brand-500 text-on-brand' : 'bg-panel text-muted ring-1 ring-line hover:ring-brand-400'
            }`}
            onClick={() => onChange(on ? value.filter((item) => item !== day) : [...value, day].sort())}
          >
            {weekdayShort(2024, 1, day, language)}
          </button>
        );
      })}
    </div>
  );
}

type AiSetupQuestionsProps = {
  module: AiSetupModule;
  answers: AnswersState;
  onChange: (answers: AnswersState) => void;
  language: AppLanguage;
  /** First day of the plan, the earliest deadline. */
  today: string;
};

/** Short, concrete questions for one section; the free text below them stays optional. */
export function AiSetupQuestions({ module, answers, onChange, language, today }: AiSetupQuestionsProps) {
  const { t } = useTranslation();
  const q = (key: string, options?: Record<string, unknown>) => t(`aiSetup.questions.${module}.${key}`, options);

  if (module === 'tasks') {
    const tasks = answers.tasks;
    const set = (change: Partial<AnswersState['tasks']>) =>
      onChange({ ...answers, tasks: { ...tasks, ...change } });
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <Question label={q('goal')} hint={q('goalHint')} htmlFor="ai-q-goal" className="sm:col-span-2">
          <textarea
            id="ai-q-goal"
            rows={4}
            className={`${questionInputClass} min-h-28 resize-y leading-relaxed`}
            value={tasks.goal}
            maxLength={AI_SETUP_GOAL_MAX}
            placeholder={q('goalPlaceholder')}
            onChange={(event) => set({ goal: event.target.value })}
          />
        </Question>
        <Question label={q('deadline')} htmlFor="ai-q-deadline">
          <input
            id="ai-q-deadline"
            type="date"
            min={today}
            className={questionInputClass}
            value={tasks.deadline}
            onChange={(event) => set({ deadline: event.target.value })}
          />
        </Question>
        <Question label={q('minutes')} htmlFor="ai-q-minutes">
          <select
            id="ai-q-minutes"
            className={questionInputClass}
            value={tasks.minutesPerDay}
            onChange={(event) => set({ minutesPerDay: event.target.value })}
          >
            <option value="">{q('minutesAny')}</option>
            {TASK_MINUTES_OPTIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes < 60
                  ? q('minutesValue', { count: minutes })
                  : q('hoursValue', { hours: minutes / 60 })}
              </option>
            ))}
          </select>
        </Question>
        <Question label={q('days')} hint={q('daysHint')} className="sm:col-span-2">
          <DayToggles
            value={tasks.days}
            onChange={(days) => set({ days })}
            language={language}
            label={q('days')}
          />
        </Question>
      </div>
    );
  }

  if (module === 'habits') {
    const rows = answers.habits;
    const setRows = (habits: AnswersState['habits']) => onChange({ ...answers, habits });
    const suggestions = t('aiSetup.questions.habits.suggestions', { returnObjects: true });
    const taken = new Set(rows.map((row) => row.title.trim().toLowerCase()));
    return (
      <div className="space-y-2">
        <p className="text-xs font-semibold text-ink">{q('list')}</p>
        {rows.length > 0 ? (
          <ul className="space-y-2">
            {rows.map((row, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <input
                  aria-label={q('name')}
                  className={`${questionInputClass} min-w-0 flex-1`}
                  value={row.title}
                  maxLength={70}
                  placeholder={q('namePlaceholder')}
                  onChange={(event) =>
                    setRows(rows.map((item, i) => (i === index ? { ...item, title: event.target.value } : item)))
                  }
                />
                <select
                  aria-label={q('often')}
                  className={`${questionInputClass} !w-auto`}
                  value={row.timesPerWeek}
                  onChange={(event) =>
                    setRows(
                      rows.map((item, i) =>
                        i === index ? { ...item, timesPerWeek: Number(event.target.value) } : item,
                      ),
                    )
                  }
                >
                  {WEEKDAYS.map((count) => (
                    <option key={count} value={count}>
                      {count === 7 ? t('aiSetup.review.everyDay') : t('aiSetup.review.timesPerWeek', { count })}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  aria-label={q('time')}
                  title={q('time')}
                  className={`${questionInputClass} !w-auto`}
                  value={row.time}
                  onChange={(event) =>
                    setRows(rows.map((item, i) => (i === index ? { ...item, time: event.target.value } : item)))
                  }
                />
                <button
                  type="button"
                  aria-label={t('aiSetup.review.remove')}
                  className="shrink-0 rounded-full p-2 text-muted transition hover:bg-red-500/10 hover:text-red-500"
                  onClick={() => setRows(rows.filter((_, i) => i !== index))}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap items-center gap-1.5">
          {rows.length < AI_SETUP_MAX_HABITS ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-full bg-brand-500/10 px-3 py-1.5 text-xs font-semibold text-brand-600 transition hover:bg-brand-500/20 dark:text-brand-300"
              onClick={() => setRows([...rows, { title: '', timesPerWeek: 7, time: '' }])}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden />
              {q('add')}
            </button>
          ) : null}
          {Array.isArray(suggestions)
            ? (suggestions as Array<{ title: string; times: number }>)
                .filter((item) => !taken.has(item.title.toLowerCase()))
                .map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    disabled={rows.length >= AI_SETUP_MAX_HABITS}
                    className="inline-flex items-center gap-1 rounded-full bg-panel px-2.5 py-1 text-xs text-ink ring-1 ring-line transition hover:ring-brand-400 disabled:opacity-50"
                    onClick={() => setRows([...rows, { title: item.title, timesPerWeek: item.times, time: '' }])}
                  >
                    <Plus className="h-3 w-3 text-brand-500" aria-hidden />
                    {item.title}
                  </button>
                ))
            : null}
        </div>
        <p className="text-[11px] leading-snug text-muted">{q('hint')}</p>
      </div>
    );
  }

  if (module === 'nutrition') {
    const body = answers.body;
    const set = (change: Partial<AnswersState['body']>) => onChange({ ...answers, body: { ...body, ...change } });
    return (
      <div className="space-y-2">
        <p className="text-xs font-semibold text-ink">{q('body')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-[auto_5.5rem_6rem_minmax(0,1fr)]">
          <div className="col-span-2 flex gap-1 sm:col-span-1" role="group" aria-label={t('calories.helper.sex')}>
            {(['female', 'male'] as const).map((sex) => (
              <button
                key={sex}
                type="button"
                aria-pressed={body.bodySex === sex}
                className={`h-10 flex-1 rounded-xl px-3 text-sm font-medium transition sm:flex-none ${
                  body.bodySex === sex
                    ? 'bg-brand-500 text-on-brand'
                    : 'bg-panel text-ink ring-1 ring-line hover:ring-brand-400'
                }`}
                onClick={() => set({ bodySex: body.bodySex === sex ? '' : sex })}
              >
                {sex === 'female' ? t('calories.helper.sexFemale') : t('calories.helper.sexMale')}
              </button>
            ))}
          </div>
          <input
            type="number"
            inputMode="numeric"
            min={10}
            max={120}
            aria-label={t('calories.helper.age')}
            placeholder={q('age')}
            className={`${questionInputClass} tabular-nums`}
            value={body.bodyAge}
            onChange={(event) => set({ bodyAge: event.target.value })}
          />
          <input
            type="number"
            inputMode="numeric"
            min={80}
            max={250}
            aria-label={t('calories.helper.height')}
            placeholder={q('height')}
            className={`${questionInputClass} tabular-nums`}
            value={body.bodyHeightCm}
            onChange={(event) => set({ bodyHeightCm: event.target.value })}
          />
          <select
            aria-label={t('calories.helper.activity')}
            className={`${questionInputClass} col-span-2 sm:col-span-1`}
            value={body.bodyActivity}
            onChange={(event) => set({ bodyActivity: event.target.value as BodyActivity | '' })}
          >
            <option value="">{t('calories.helper.activityPlaceholder')}</option>
            {ACTIVITIES.map((level) => (
              <option key={level} value={level}>
                {t(`calories.helper.activityLevels.${level}`)}
              </option>
            ))}
          </select>
        </div>
        <p className="text-[11px] leading-snug text-muted">{q('bodyHint')}</p>
      </div>
    );
  }

  const notes = answers.notes;
  const set = (change: Partial<AnswersState['notes']>) => onChange({ ...answers, notes: { ...notes, ...change } });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Question label={q('why')} htmlFor="ai-q-why">
        <textarea
          id="ai-q-why"
          className={`${questionInputClass} min-h-16`}
          value={notes.why}
          maxLength={600}
          placeholder={q('whyPlaceholder')}
          onChange={(event) => set({ why: event.target.value })}
        />
      </Question>
      <Question label={q('obstacles')} htmlFor="ai-q-obstacles">
        <textarea
          id="ai-q-obstacles"
          className={`${questionInputClass} min-h-16`}
          value={notes.obstacles}
          maxLength={600}
          placeholder={q('obstaclesPlaceholder')}
          onChange={(event) => set({ obstacles: event.target.value })}
        />
      </Question>
    </div>
  );
}
