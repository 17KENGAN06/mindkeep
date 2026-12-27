import { useTranslation } from 'react-i18next';
import {
  ArrowRightLeft,
  ChevronDown,
  ListChecks,
  NotebookPen,
  Repeat,
  Trash2,
  Utensils,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { userHasModule } from '@/config/appModules';
import { useAuth } from '@/features/auth/useAuth';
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
import { AI_SETUP_MAX_HABITS } from '@/features/aiSetup/aiSetupAnswers';
import {
  cleanSteps,
  daysOf,
  habitToTask,
  isoWeekday,
  nutritionOutOfRange,
  planCalories,
  roundKg,
  type NutritionNumberKey,
  savedModules,
  taskRepeats,
  taskToHabit,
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

/** One habit or task: a short line to read; its fields open on tap. */
function PlanRow({
  title,
  summary,
  detail,
  invalid,
  open,
  onToggle,
  removeLabel,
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
  removeLabel: string;
  onRemove: () => void;
  /** A quiet link under the row, seen without opening it. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className={`rounded-xl bg-brand-50/40 ring-1 ${open ? 'ring-brand-500/40' : 'ring-line'}`}>
      <div className="flex items-center gap-1 pr-1.5">
        <button
          type="button"
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-xl py-2.5 pl-3 text-left"
          onClick={onToggle}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold break-words text-ink">{title}</span>
            <span className={`block text-xs ${invalid ? 'text-red-500' : 'text-muted'}`}>{summary}</span>
            {detail ? <span className="block truncate text-xs text-muted">{detail}</span> : null}
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-muted transition ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </button>
        <RemoveButton label={removeLabel} onClick={onRemove} />
      </div>
      {action ? <div className="-mt-1 px-1.5 pb-1.5">{action}</div> : null}
      {open ? <div className="space-y-2 px-2.5 pb-2.5">{children}</div> : null}
    </li>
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
  const { user } = useAuth();
  const weekdayLabel = (day: number) => weekdayShort(2024, 1, day, language); // 2024-01-01 is a Monday.
  const days = daysOf(draft.from, draft.to);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const toggleRow = (row: string) => setOpenRow((now) => (now === row ? null : row));
  const taskSummary = (task: AiSetupTask) => {
    let when = t('aiSetup.review.everyDay');
    if (task.dates.length > 0) {
      const shown = task.dates.slice(0, 3).map((date) => formatDayMonth(date, language));
      when = shown.join(', ') + (task.dates.length > 3 ? ` +${task.dates.length - 3}` : '');
    } else if (!task.everyDay) {
      when = task.weekdays.map(weekdayLabel).join(', ');
    }
    const steps = cleanSteps(task.steps).length;
    return [
      when,
      task.time,
      `${task.minutes} ${t('aiSetup.review.min')}`,
      steps > 0 ? t('aiSetup.review.stepsCount', { count: steps }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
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
    setOpenRow(null);
    onChange({
      ...draft,
      habits: draft.habits.filter((_, i) => i !== index),
      tasks: [...draft.tasks, habitToTask(draft.habits[index]!)],
    });
  };
  const taskAsHabit = (index: number) => {
    setOpenRow(null);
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
    setOpenRow(null);
    onChange({ ...draft, habits: draft.habits.filter((_, i) => i !== index) });
  };
  const removeTask = (index: number) => {
    setOpenRow(null);
    onChange({ ...draft, tasks: draft.tasks.filter((_, i) => i !== index) });
  };
  const nutrition = draft.nutrition;
  const weightChange = nutrition?.weightChangeKg ?? null;
  const weightKnown = nutrition?.currentWeightKg ?? draft.lastWeightKg ?? null;

  const inPlan = savedModules(draft);
  const offered = draft.modulesToEnable.filter((module) => inPlan.includes(module));

  return (
    <div className="space-y-6">
      {draft.habits.length > 0 ? (
        <Group Icon={Repeat} title={t('aiSetup.sections.habits.label')} count={draft.habits.length}>
          <p className="-mt-1 text-xs text-muted">{t('aiSetup.review.habitsHint')}</p>
          <ul className="space-y-2">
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
                removeLabel={t('aiSetup.review.remove')}
                onRemove={() => removeHabit(index)}
              >
                <input
                  aria-label={t('aiSetup.review.name')}
                  className={inputClass}
                  value={habit.title}
                  maxLength={70}
                  onChange={(event) => setHabit(index, { title: event.target.value })}
                />
                <div className="flex gap-2">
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
                </div>
                <button
                  type="button"
                  className="inline-flex min-h-9 items-center gap-2 rounded-full px-2 text-xs font-semibold text-muted transition hover:text-ink"
                  onClick={() => habitAsTask(index)}
                >
                  <ArrowRightLeft className="h-4 w-4" aria-hidden />
                  {t('aiSetup.review.asTask')}
                </button>
              </PlanRow>
            ))}
          </ul>
        </Group>
      ) : null}

      {draft.tasks.length > 0 ? (
        <Group Icon={ListChecks} title={t('aiSetup.sections.tasks.label')} count={draft.tasks.length}>
          <p className="-mt-1 text-xs text-muted">{t('aiSetup.review.tasksHint')}</p>
          <PlanAdviceList tasks={draft.tasks} onTasksChange={(tasks) => onChange({ ...draft, tasks })} />
          <ul className="space-y-2">
            {draft.tasks.map((task, index) => {
              const mode = task.dates.length > 0 ? 'dates' : task.everyDay ? 'daily' : 'weekdays';
              const count = taskOccurrences(task, draft.from, draft.to);
              return (
                <PlanRow
                  key={index}
                  title={task.title.trim() || t('aiSetup.review.name')}
                  summary={count === 0 ? t('aiSetup.review.noDays') : taskSummary(task)}
                  detail={task.note}
                  invalid={count === 0 || !task.title.trim()}
                  open={openRow === `task-${index}`}
                  onToggle={() => toggleRow(`task-${index}`)}
                  removeLabel={t('aiSetup.review.remove')}
                  onRemove={() => removeTask(index)}
                  action={
                    taskRepeats(task) && task.title.trim() && draft.habits.length < AI_SETUP_MAX_HABITS ? (
                      <button
                        type="button"
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-2 text-xs font-semibold text-brand-500 transition hover:bg-brand-500/10"
                        onClick={() => taskAsHabit(index)}
                      >
                        <Repeat className="h-3.5 w-3.5" aria-hidden />
                        {t('aiSetup.review.asHabit')}
                      </button>
                    ) : null
                  }
                >
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={t('aiSetup.review.name')}
                      className={`${inputClass} min-w-0 flex-1`}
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
                  <label className="block space-y-1">
                    <span className="block text-xs text-muted">{t('aiSetup.review.steps')}</span>
                    <textarea
                      className={`${inputClass} resize-y leading-relaxed`}
                      rows={Math.min(8, Math.max(2, task.steps?.length ?? 0))}
                      value={(task.steps ?? []).join('\n')}
                      onChange={(event) => setTask(index, { steps: event.target.value.split('\n') })}
                    />
                  </label>
                </PlanRow>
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
