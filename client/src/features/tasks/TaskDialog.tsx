import { Repeat, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { UpdateDailyTaskPayload } from '@/api/dailyTasks';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Input } from '@/components/ui/Input';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { TaskAiSteps } from '@/features/tasks/TaskAiSteps';
import { growToFit } from '@/features/tasks/growToFit';
import { TaskSteps } from '@/features/tasks/TaskSteps';
import { newStep, savedSteps, TASK_DETAILS_MAX, TASK_STEPS_MAX } from '@/features/tasks/taskStepList';
import { useTaskToHabit, useUpdateDailyTask } from '@/features/tasks/useDailyTasks';
import { useLockBodyScroll } from '@/hooks/useLockBodyScroll';
import type { DailyTask } from '@/types/dailyTask';

/** Changes are saved this long after the last one. */
const SAVE_AFTER_MS = 700;

type TaskDialogProps = {
  /** The task being looked at; null keeps the dialog closed. */
  task: DailyTask | null;
  onClose: () => void;
};

/** One task opened over the list: name, time, steps and text. Everything saves by itself. */
export function TaskDialog({ task, onClose }: TaskDialogProps) {
  return task ? <OpenTask key={task.id} task={task} onClose={onClose} /> : null;
}

function OpenTask({ task, onClose }: { task: DailyTask; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { mutateAsync: update } = useUpdateDailyTask();
  const toHabit = useTaskToHabit();
  const [title, setTitle] = useState(task.title);
  const [minutes, setMinutes] = useState(String(task.minutes));
  const [steps, setSteps] = useState(task.steps ?? []);
  // The short line some tasks got from the AI opens here too, and moves into the text once edited.
  const [details, setDetails] = useState(task.details || task.note);
  const [habitOpen, setHabitOpen] = useState(false);
  const [timesPerWeek, setTimesPerWeek] = useState(7);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const waiting = useRef<UpdateDailyTaskPayload>({});
  const timer = useRef(0);
  const last = useRef<Promise<boolean>>(Promise.resolve(true));

  /** Sends what is waiting; false when it could not be saved (it then waits for the next try). */
  const flush = useCallback((): Promise<boolean> => {
    window.clearTimeout(timer.current);
    const payload = waiting.current;
    if (Object.keys(payload).length === 0) return last.current;
    waiting.current = {};
    setStatus('saving');
    last.current = update({ id: task.id, payload }).then(
      () => {
        setError(null);
        setStatus('saved');
        return true;
      },
      (saveError: unknown) => {
        waiting.current = { ...payload, ...waiting.current };
        setStatus('idle');
        setError(mutationErrorMessage(saveError, t));
        return false;
      },
    );
    return last.current;
  }, [t, task.id, update]);

  const change = (payload: UpdateDailyTaskPayload) => {
    waiting.current = { ...waiting.current, ...payload };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush(), SAVE_AFTER_MS);
  };

  // Leaving the page or the tab must not lose the last words.
  const flushRef = useRef(flush);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);
  useEffect(() => {
    // Esc works at once; no field is focused, so a phone does not open its keyboard.
    dialogRef.current?.focus({ preventScroll: true });
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flushRef.current();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      void flushRef.current();
    };
  }, []);

  const changeSteps = (next: typeof steps) => {
    setSteps(next);
    change({ steps: savedSteps(next) });
  };
  const changeDetails = (next: string) => {
    const text = next.slice(0, TASK_DETAILS_MAX);
    setDetails(text);
    change({ details: text, ...(task.note && !task.details ? { note: '' } : {}) });
  };

  const titleError = title.trim() ? null : t('tasks.errors.title');
  const mins = Math.round(Number(minutes));
  const minutesError =
    Number.isFinite(mins) && mins >= 1 && mins <= 24 * 60 ? null : t('tasks.errors.minutes');

  const finish = async () => {
    if (titleError || minutesError) return;
    setClosing(true);
    const saved = await flush();
    setClosing(false);
    if (saved) onClose();
  };
  /** The cross and Esc: saves too, but never holds the person when saving fails. */
  const dismiss = () => {
    if (error) waiting.current = {};
    onClose();
  };

  const makeHabit = () => {
    setError(null);
    flush()
      .then((saved) => (saved ? toHabit.mutateAsync({ id: task.id, timesPerWeek }) : null))
      .then((moved) => {
        if (!moved) return;
        onClose();
        // Show where it went.
        void navigate('/habits');
      })
      .catch((habitError: unknown) => setError(mutationErrorMessage(habitError, t)));
  };

  const busy = closing || toHabit.isPending;
  useLockBodyScroll(true);

  return createPortal(
    <div
      className="mk-overlay fixed inset-0 z-[90] flex items-end justify-center bg-ink/40 px-3 overscroll-none sm:items-center sm:px-4"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !titleError && !minutesError) void finish();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-dialog-title"
        className="flex h-full w-full max-w-xl flex-col rounded-3xl bg-panel shadow-lg outline-none sm:h-auto"
        onKeyDown={(event) => {
          if (event.key === 'Escape') dismiss();
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-4 pb-2 sm:px-6">
          <h2 id="task-dialog-title" className="text-lg font-semibold text-ink">
            {t('tasks.inside.title')}
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted" role="status">
              {status === 'saving'
                ? t('tasks.inside.saving')
                : status === 'saved'
                  ? t('tasks.inside.saved')
                  : null}
            </span>
            <button
              type="button"
              aria-label={t('aiSetup.close')}
              title={t('aiSetup.close')}
              className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-muted transition hover:bg-brand-500/10 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              onClick={dismiss}
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 pt-1 pb-5 sm:px-6">
          <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
            <Input
              id="task-title"
              label={t('tasks.taskTitle')}
              value={title}
              maxLength={200}
              error={titleError ?? undefined}
              autoComplete="off"
              onChange={(event) => {
                setTitle(event.target.value);
                if (event.target.value.trim()) change({ title: event.target.value.trim() });
              }}
            />
            <Input
              id="task-minutes"
              label={t('tasks.inside.minutes')}
              type="number"
              min="1"
              max="1440"
              inputMode="numeric"
              value={minutes}
              error={minutesError ?? undefined}
              onChange={(event) => {
                setMinutes(event.target.value);
                const next = Math.round(Number(event.target.value));
                if (next >= 1 && next <= 24 * 60) change({ minutes: next });
              }}
            />
          </div>

          <TaskSteps steps={steps} onChange={changeSteps} />

          <TaskAiSteps
            title={title.trim() || task.title}
            minutes={minutesError ? task.minutes : mins}
            room={TASK_STEPS_MAX - steps.length}
            onAdd={(added, tip) => {
              changeSteps([...steps, ...added.map(newStep)].slice(0, TASK_STEPS_MAX));
              if (tip) changeDetails([details.trim(), tip].filter(Boolean).join('\n\n'));
            }}
          />

          <label className="block space-y-1.5" htmlFor="task-details">
            <span className="text-sm font-medium text-ink">{t('tasks.inside.text')}</span>
            <textarea
              ref={(field) => growToFit(field)}
              id="task-details"
              value={details}
              maxLength={TASK_DETAILS_MAX}
              placeholder={t('tasks.inside.textPlaceholder')}
              className="block max-h-96 min-h-28 w-full resize-y rounded-xl border border-line bg-panel px-3 py-2.5 text-base leading-relaxed text-ink outline-none transition [field-sizing:content] placeholder:text-muted focus:border-brand-400 focus:ring-2 focus:ring-brand-200 sm:text-sm"
              onChange={(event) => changeDetails(event.target.value)}
            />
          </label>

          {habitOpen ? (
            <div className="space-y-3 rounded-2xl bg-brand-500/[0.07] p-3.5 ring-1 ring-brand-500/25">
              <p className="text-sm leading-relaxed text-ink">{t('tasks.toHabit.text')}</p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={t('aiSetup.review.howOften')}
                  className="min-h-9 rounded-full border border-line bg-panel px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  value={timesPerWeek}
                  disabled={busy}
                  onChange={(event) => setTimesPerWeek(Number(event.target.value))}
                >
                  {[7, 6, 5, 4, 3, 2, 1].map((count) => (
                    <option key={count} value={count}>
                      {count === 7
                        ? t('aiSetup.review.everyDay')
                        : t('aiSetup.review.timesPerWeek', { count })}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="!w-auto"
                  disabled={busy}
                  isLoading={toHabit.isPending}
                  onClick={makeHabit}
                >
                  {t('tasks.toHabit.confirm')}
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-9 items-center gap-2 rounded-full px-2 text-sm font-semibold text-brand-500 transition hover:bg-brand-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              disabled={busy}
              onClick={() => setHabitOpen(true)}
            >
              <Repeat className="h-4 w-4" aria-hidden />
              {t('tasks.toHabit.action')}
            </button>
          )}
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-line/60 px-5 py-3 sm:px-6">
          <ErrorMessage message={error ?? undefined} />
          <Button
            type="button"
            className="sm:self-end"
            disabled={busy || Boolean(titleError ?? minutesError)}
            isLoading={closing}
            onClick={() => void finish()}
          >
            {t('tasks.inside.done')}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
