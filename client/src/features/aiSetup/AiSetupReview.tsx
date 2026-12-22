import { useTranslation } from 'react-i18next';
import {
  ArrowRightLeft,
  Lightbulb,
  ListChecks,
  NotebookPen,
  Repeat,
  Trash2,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { PlanAdviceList } from '@/components/diary/PlanAdviceList';
import type { AppLanguage } from '@/i18n';
import type {
  AiSetupDraft,
  AiSetupHabit,
  AiSetupModule,
  AiSetupNote,
  AiSetupNutrition,
  AiSetupTask,
} from '@/types/aiSetup';
import { formatDayMonth, weekdayShort } from '@/utils/date';
import {
  daysOf,
  habitToTask,
  isoWeekday,
  nutritionOutOfRange,
  planCalories,
  roundKg,
  type NutritionNumberKey,
  savedModules,
  taskOccurrences,
} from '@/features/aiSetup/aiSetupPlan';

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

const inputClass =
  'w-full rounded-lg border border-line bg-panel px-2.5 py-1.5 text-sm text-ink outline-none focus:border-brand-400';

function Group({
  Icon,
  title,
  count,
  children,
}: {
  Icon: LucideIcon;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon className="h-4 w-4 text-brand-500" aria-hidden />
        {title}
        {count !== undefined ? <span className="text-muted tabular-nums">· {count}</span> : null}
      </h3>
      {children}
    </section>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="shrink-0 rounded-full p-2 text-muted transition hover:bg-red-500/10 hover:text-red-500"
      onClick={onClick}
    >
      <Trash2 className="h-4 w-4" aria-hidden />
    </button>
  );
}

type AiSetupReviewProps = {
  draft: AiSetupDraft;
  language: AppLanguage;
  onChange: (draft: AiSetupDraft) => void;
  /** Switched-off sections the person agrees to turn on. */
  enable: AiSetupModule[];
  onEnableChange: (modules: AiSetupModule[]) => void;
};

export function AiSetupReview({ draft, language, onChange, enable, onEnableChange }: AiSetupReviewProps) {
  const { t } = useTranslation();
  const weekdayLabel = (day: number) => weekdayShort(2024, 1, day, language); // 2024-01-01 is a Monday.
  const days = daysOf(draft.from, draft.to);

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
  const habitAsTask = (index: number) =>
    onChange({
      ...draft,
      habits: draft.habits.filter((_, i) => i !== index),
      tasks: [...draft.tasks, habitToTask(draft.habits[index]!)],
    });
  const allHabitsAsTasks = () =>
    onChange({ ...draft, habits: [], tasks: [...draft.tasks, ...draft.habits.map(habitToTask)] });
  const nutrition = draft.nutrition;
  const weightChange = nutrition?.weightChangeKg ?? null;
  const weightKnown = nutrition?.currentWeightKg ?? draft.lastWeightKg ?? null;

  const totalTasks = draft.tasks.reduce((sum, task) => sum + taskOccurrences(task, draft.from, draft.to), 0);
  const inPlan = savedModules(draft);
  const offered = draft.modulesToEnable.filter((module) => inPlan.includes(module));

  return (
    <div className="space-y-6">
      {draft.habits.length > 0 ? (
        <Group Icon={Repeat} title={t('aiSetup.sections.habits.label')} count={draft.habits.length}>
          {draft.habitsSuggested ? (
            <div className="flex flex-wrap items-start gap-2 rounded-xl bg-brand-500/[0.07] p-3 text-xs text-ink ring-1 ring-brand-500/25">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
              <p className="min-w-0 flex-1 basis-56">{t('aiSetup.review.habitsSuggested')}</p>
              <button
                type="button"
                className="rounded-full bg-panel px-3 py-1 font-semibold text-ink ring-1 ring-line transition hover:ring-brand-400"
                onClick={allHabitsAsTasks}
              >
                {t('aiSetup.review.allAsTasks')}
              </button>
            </div>
          ) : (
            <p className="-mt-1 text-xs text-muted">{t('aiSetup.review.habitsHint')}</p>
          )}
          <ul className="space-y-2">
            {draft.habits.map((habit, index) => (
              <li
                key={index}
                className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-50/40 p-2 ring-1 ring-line sm:flex-nowrap"
              >
                <input
                  aria-label={t('aiSetup.review.name')}
                  className={`${inputClass} min-w-0 flex-1 basis-full sm:basis-0`}
                  value={habit.title}
                  maxLength={70}
                  onChange={(event) => setHabit(index, { title: event.target.value })}
                />
                <select
                  aria-label={t('aiSetup.review.howOften')}
                  className={`${inputClass} min-w-0 !w-auto flex-[1.4] !px-2 sm:flex-none`}
                  value={habit.timesPerWeek}
                  onChange={(event) => setHabit(index, { timesPerWeek: Number(event.target.value) })}
                >
                  {WEEKDAYS.map((count) => (
                    <option key={count} value={count}>
                      {count === 7 ? t('aiSetup.review.everyDay') : t('aiSetup.review.timesPerWeek', { count })}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  aria-label={t('aiSetup.review.time')}
                  className={`${inputClass} min-w-0 !w-auto flex-1 !px-2 sm:flex-none`}
                  value={habit.time ?? ''}
                  onChange={(event) => setHabit(index, { time: event.target.value || null })}
                />
                <button
                  type="button"
                  aria-label={t('aiSetup.review.asTask')}
                  title={t('aiSetup.review.asTask')}
                  className="shrink-0 rounded-full p-2 text-muted transition hover:bg-brand-500/10 hover:text-ink"
                  onClick={() => habitAsTask(index)}
                >
                  <ArrowRightLeft className="h-4 w-4" aria-hidden />
                </button>
                <RemoveButton
                  label={t('aiSetup.review.remove')}
                  onClick={() => onChange({ ...draft, habits: draft.habits.filter((_, i) => i !== index) })}
                />
              </li>
            ))}
          </ul>
        </Group>
      ) : null}

      {draft.tasks.length > 0 ? (
        <Group Icon={ListChecks} title={t('aiSetup.sections.tasks.label')} count={totalTasks}>
          <p className="-mt-1 text-xs text-muted">{t('aiSetup.review.tasksHint')}</p>
          <PlanAdviceList tasks={draft.tasks} onTasksChange={(tasks) => onChange({ ...draft, tasks })} />
          <ul className="space-y-2">
            {draft.tasks.map((task, index) => {
              const mode = task.dates.length > 0 ? 'dates' : task.everyDay ? 'daily' : 'weekdays';
              const count = taskOccurrences(task, draft.from, draft.to);
              return (
                <li key={index} className="space-y-2 rounded-xl bg-brand-50/40 p-2.5 ring-1 ring-line">
                  <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                    <input
                      aria-label={t('aiSetup.review.name')}
                      className={`${inputClass} min-w-0 flex-1 basis-full sm:basis-0`}
                      value={task.title}
                      maxLength={200}
                      onChange={(event) => setTask(index, { title: event.target.value })}
                    />
                    <label className="flex items-center gap-1 text-xs text-muted">
                      <input
                        type="number"
                        aria-label={t('aiSetup.review.minutes')}
                        min={1}
                        max={1440}
                        className={`${inputClass} !w-16 tabular-nums`}
                        value={task.minutes}
                        onChange={(event) =>
                          setTask(index, {
                            minutes: Math.min(1440, Math.max(1, Math.round(Number(event.target.value) || 1))),
                          })
                        }
                      />
                      {t('aiSetup.review.min')}
                    </label>
                    <RemoveButton
                      label={t('aiSetup.review.remove')}
                      onClick={() => onChange({ ...draft, tasks: draft.tasks.filter((_, i) => i !== index) })}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={t('aiSetup.review.when')}
                      className={`${inputClass} !w-auto`}
                      value={mode}
                      onChange={(event) => {
                        const next = event.target.value;
                        if (next === 'daily') setTask(index, { everyDay: true, weekdays: [], dates: [] });
                        if (next === 'weekdays') {
                          setTask(index, {
                            everyDay: false,
                            dates: [],
                            weekdays: task.weekdays.length > 0 ? task.weekdays : [isoWeekday(draft.from)],
                          });
                        }
                        if (next === 'dates') {
                          setTask(index, { everyDay: false, weekdays: [], dates: [draft.from] });
                        }
                      }}
                    >
                      <option value="daily">{t('aiSetup.review.everyDay')}</option>
                      <option value="weekdays">{t('aiSetup.review.onWeekdays')}</option>
                      <option value="dates">{t('aiSetup.review.onDates')}</option>
                    </select>

                    {mode === 'weekdays' ? (
                      <div className="flex flex-wrap gap-1" role="group" aria-label={t('aiSetup.review.onWeekdays')}>
                        {WEEKDAYS.map((day) => {
                          const on = task.weekdays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              aria-pressed={on}
                              className={`h-8 min-w-9 rounded-full px-2 text-xs font-semibold transition ${
                                on ? 'bg-brand-500 text-on-brand' : 'bg-panel text-muted ring-1 ring-line hover:ring-brand-400'
                              }`}
                              onClick={() =>
                                setTask(index, {
                                  weekdays: on
                                    ? task.weekdays.filter((item) => item !== day)
                                    : [...task.weekdays, day].sort(),
                                })
                              }
                            >
                              {weekdayLabel(day)}
                            </button>
                          );
                        })}
                      </div>
                    ) : null}

                    {mode === 'dates' ? (
                      <div className="flex flex-wrap items-center gap-1">
                        {task.dates.map((date) => (
                          <span
                            key={date}
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-panel pr-1 pl-2.5 text-xs font-medium text-ink ring-1 ring-line"
                          >
                            {formatDayMonth(date, language)}
                            <button
                              type="button"
                              aria-label={t('aiSetup.review.remove')}
                              className="rounded-full p-1 text-muted hover:text-red-500"
                              onClick={() => setTask(index, { dates: task.dates.filter((item) => item !== date) })}
                            >
                              <X className="h-3 w-3" aria-hidden />
                            </button>
                          </span>
                        ))}
                        <select
                          aria-label={t('aiSetup.review.addDate')}
                          className={`${inputClass} !w-auto !py-1 text-xs`}
                          value=""
                          onChange={(event) => {
                            const date = event.target.value;
                            if (date && !task.dates.includes(date)) {
                              setTask(index, { dates: [...task.dates, date].sort() });
                            }
                          }}
                        >
                          <option value="">+ {t('aiSetup.review.addDate')}</option>
                          {days
                            .filter((day) => !task.dates.includes(day))
                            .map((day) => (
                              <option key={day} value={day}>
                                {weekdayLabel(isoWeekday(day))}, {formatDayMonth(day, language)}
                              </option>
                            ))}
                        </select>
                      </div>
                    ) : null}

                    <span className="ml-auto text-xs text-muted tabular-nums">
                      {count === 0 ? t('aiSetup.review.noDays') : t('aiSetup.review.occurrences', { count })}
                    </span>
                  </div>
                  {task.time || task.note ? (
                    <p className="truncate text-xs text-muted">{[task.time, task.note].filter(Boolean).join(' · ')}</p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Group>
      ) : null}

      {draft.nutrition ? (
        <Group Icon={Utensils} title={t('aiSetup.sections.nutrition.label')}>
          <div className="rounded-xl bg-brand-50/40 p-3 ring-1 ring-line">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {(
                [
                  ['currentWeightKg', 0.1],
                  ['weightGoalKg', 0.1],
                  ['calorieGoal', 50],
                  ['stepsGoal', 500],
                  ['waterGoal', 1],
                ] as const
              ).map(([key, step]) => (
                <label key={key} className="block min-w-0 space-y-1">
                  <span className="block truncate text-xs text-muted">{t(`aiSetup.numbers.${key}`)}</span>
                  <input
                    type="number"
                    step={step}
                    className={`${inputClass} tabular-nums`}
                    value={draft.nutrition?.[key] ?? ''}
                    placeholder="—"
                    onChange={(event) => setNutrition(key, event.target.value)}
                  />
                </label>
              ))}
            </div>
            {weightChange !== null && nutrition?.weightGoalKg === null ? (
              <p className="mt-2 rounded-lg bg-brand-500/[0.07] px-2.5 py-1.5 text-xs text-ink">
                {t('aiSetup.review.weightChangeHint', {
                  change: `${weightChange > 0 ? '+' : '−'}${Math.abs(weightChange)}`,
                })}
              </p>
            ) : null}
            {weightChange !== null && nutrition?.weightGoalKg !== null && weightKnown !== null ? (
              <p className="mt-2 text-xs text-muted">
                {t('aiSetup.review.weightChangeDone', {
                  change: `${weightChange > 0 ? '+' : '−'}${Math.abs(weightChange)}`,
                  from: weightKnown,
                })}
              </p>
            ) : null}
            {nutrition && nutrition.calorieGoal === null ? (
              <p className="mt-2 text-xs text-muted">
                {nutrition.bodySex && nutrition.bodyAge && nutrition.bodyHeightCm && nutrition.bodyActivity
                  ? t('aiSetup.review.caloriesNeedWeight')
                  : t('aiSetup.review.caloriesHint')}
              </p>
            ) : null}
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className={`text-xs ${nutritionOutOfRange(draft.nutrition) ? 'text-red-500' : 'text-muted'}`}>
                {nutritionOutOfRange(draft.nutrition)
                  ? t('aiSetup.review.nutritionRange')
                  : t('aiSetup.review.nutritionHint')}
              </p>
              <RemoveButton
                label={t('aiSetup.review.remove')}
                onClick={() => onChange({ ...draft, nutrition: null })}
              />
            </div>
          </div>
        </Group>
      ) : null}

      {draft.notes.length > 0 ? (
        <Group Icon={NotebookPen} title={t('aiSetup.sections.notes.label')} count={draft.notes.length}>
          <ul className="space-y-2">
            {draft.notes.map((note, index) => (
              <li key={index} className="space-y-2 rounded-xl bg-brand-50/40 p-2.5 ring-1 ring-line">
                <div className="flex items-center gap-2">
                  <input
                    aria-label={t('aiSetup.review.name')}
                    className={`${inputClass} min-w-0 flex-1 font-medium`}
                    value={note.title}
                    maxLength={120}
                    onChange={(event) => setNote(index, { title: event.target.value })}
                  />
                  <RemoveButton
                    label={t('aiSetup.review.remove')}
                    onClick={() => onChange({ ...draft, notes: draft.notes.filter((_, i) => i !== index) })}
                  />
                </div>
                <textarea
                  aria-label={t('aiSetup.review.noteText')}
                  className={`${inputClass} min-h-20`}
                  value={note.content}
                  maxLength={4000}
                  onChange={(event) => setNote(index, { content: event.target.value })}
                />
              </li>
            ))}
          </ul>
        </Group>
      ) : null}

      {inPlan.length === 0 ? (
        <p className="rounded-2xl bg-brand-50/40 p-4 text-sm text-muted ring-1 ring-line">
          {t('aiSetup.review.empty')}
        </p>
      ) : null}

      {offered.length > 0 ? (
        <div className="space-y-2 rounded-2xl bg-brand-500/[0.07] p-4 ring-1 ring-brand-500/25">
          <p className="text-sm font-medium text-ink">{t('aiSetup.review.enableTitle')}</p>
          {offered.map((module) => (
            <label key={module} className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--app-brand-500)]"
                checked={enable.includes(module)}
                onChange={(event) =>
                  onEnableChange(
                    event.target.checked ? [...enable, module] : enable.filter((item) => item !== module),
                  )
                }
              />
              {t('aiSetup.review.enableModule', { section: t(`aiSetup.sections.${module}.label`) })}
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
