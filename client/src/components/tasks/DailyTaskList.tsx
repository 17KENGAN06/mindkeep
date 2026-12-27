import { useState } from 'react';
import { Check, Flag, Pencil, Split, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DailyTask } from '@/types/dailyTask';
import { TaskInside } from '@/components/tasks/TaskInside';
import { FocusButton, TaskTime } from '@/components/focus/FocusTaskParts';
import { begunShare } from '@/features/focus/begunShare';
import { buttonClasses } from '@/components/ui/Button';

const SPLIT_CHOICES = [2, 3, 4, 5, 6, 7, 8] as const;

type TaskListProps = {
  tasks: DailyTask[];
  onToggle: (task: DailyTask) => void;
  onImportant: (task: DailyTask) => void;
  onDelete: (id: string) => void;
  /** Opens the task: name, time, steps and text. */
  onEdit?: (task: DailyTask) => void;
  onSplit: (task: DailyTask, splitCount: number) => void;
  onSetPart: (task: DailyTask, splitDone: number) => void;
  busyId?: string | null;
  /** A task opened from the bell / notifications: outlined for a few seconds. */
  highlightId?: string | null;
};

function splitOf(task: DailyTask) {
  const count = Math.max(1, task.splitCount ?? 1);
  const done = Math.min(count, Math.max(0, task.splitDone ?? 0));
  return { count, done, split: count > 1 };
}

export function sortDailyTasks(tasks: DailyTask[]) {
  return [...tasks].sort((left, right) => {
    // Ticking a task must not move it from under the cursor, so completion plays no part.
    // Tasks added together (list import, copy day) share createdAt; the id keeps their order.
    if (Boolean(left.important) !== Boolean(right.important)) return left.important ? -1 : 1;
    return left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id);
  });
}

function TaskTitle({ task, onOpen }: { task: DailyTask; onOpen?: () => void }) {
  const { t } = useTranslation();
  const { title, completed, note } = task;
  const Tag = onOpen ? 'button' : 'div';
  return (
    <Tag
      {...(onOpen ? { type: 'button' as const, 'data-tour-id': 'task-open', title: t('tasks.inside.open'), onClick: onOpen } : {})}
      className="block w-full min-w-0 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      <span
        className={`block break-words text-[0.9375rem] leading-snug font-medium [overflow-wrap:anywhere] sm:text-base ${
          completed ? 'text-emerald-400 line-through' : 'text-ink'
        }`}
      >
        {title}
      </span>
      {note ? <span className="mt-0.5 block break-words text-xs leading-relaxed text-muted">{note}</span> : null}
      <TaskInside task={task} className="mt-1" />
    </Tag>
  );
}

export function DailyTaskList({
  tasks,
  onToggle,
  onImportant,
  onDelete,
  onEdit,
  onSplit,
  onSetPart,
  busyId,
  highlightId,
}: TaskListProps) {
  const { t } = useTranslation();
  const [pickingId, setPickingId] = useState<string | null>(null);
  const ordered = sortDailyTasks(tasks);

  if (ordered.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-brand-50/40 px-4 py-10 text-center">
        <p className="text-sm font-medium text-ink">{t('tasks.emptyDay')}</p>
        <p className="mt-1 text-sm text-muted">{t('tasks.emptyDayHint')}</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {ordered.map((task) => {
        const parts = splitOf(task);
        const picking = pickingId === task.id;
        const busy = busyId === task.id;
        const important = Boolean(task.important);

        return (
          <li
            key={task.id}
            id={`task-${task.id}`}
            className={`flex scroll-mt-24 flex-col gap-3 rounded-2xl p-3 transition duration-150 sm:p-4 ${
              highlightId === task.id
                ? 'bg-brand-50 ring-2 ring-brand-400 shadow-[0_0_28px_color-mix(in_srgb,var(--color-brand-400)_35%,transparent)]'
                : task.completed
                ? 'bg-emerald-500/10 ring-emerald-500/30'
                : important
                  ? 'bg-brand-500/[0.06] ring-brand-500/35'
                  : 'bg-panel ring-line'
            } ${highlightId === task.id ? '' : 'ring-1'}`}
          >
            <div className="flex items-start gap-2 sm:items-center sm:gap-3">
              <button
                type="button"
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  task.completed
                    ? 'border-emerald-400 bg-emerald-500 text-on-brand'
                    : 'border-line bg-panel text-muted hover:border-brand-400 hover:text-brand-500'
                }`}
                aria-pressed={task.completed}
                aria-label={task.completed ? t('tasks.markIncomplete') : t('tasks.markComplete')}
                disabled={busy}
                onClick={() => onToggle(task)}
              >
                <Check className="h-5 w-5" aria-hidden />
              </button>

              <div className="min-w-0 flex-1">
                <TaskTitle task={task} onOpen={onEdit ? () => onEdit(task) : undefined} />
                <div className="mt-2 flex items-center gap-1 sm:hidden">
                  <p
                    className={`mr-auto text-sm font-semibold tabular-nums ${
                      task.completed ? 'text-emerald-400' : 'text-brand-500'
                    }`}
                  >
                    <TaskTime task={task} />
                  </p>
                  <button
                    type="button"
                    aria-pressed={important}
                    aria-label={important ? t('tasks.unmarkImportant') : t('tasks.markImportant')}
                    title={t('tasks.importantHint')}
                    disabled={busy}
                    onClick={() => onImportant(task)}
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                      important
                        ? 'bg-brand-500 text-on-brand ring-1 ring-brand-500'
                        : 'text-muted ring-1 ring-line hover:bg-brand-500/10 hover:text-brand-500 hover:ring-brand-500/40'
                    }`}
                  >
                    <Flag className={`h-4 w-4 ${important ? 'fill-current' : ''}`} aria-hidden />
                  </button>
                  {onEdit ? (
                    <button
                      type="button"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-brand-50 hover:text-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                      aria-label={t('tasks.edit')}
                      title={t('tasks.edit')}
                      disabled={busy}
                      onClick={() => onEdit(task)}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-brand-50 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                    aria-label={t('common.delete')}
                    disabled={busy}
                    onClick={() => onDelete(task.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p
                className={`hidden min-w-[6.5rem] shrink-0 text-right text-sm font-semibold leading-none whitespace-nowrap tabular-nums sm:block sm:w-[7.25rem] ${
                  task.completed ? 'text-emerald-400' : 'text-brand-500'
                }`}
              >
                <TaskTime task={task} />
              </p>

              <div className="hidden shrink-0 items-center gap-1 sm:flex">
                <button
                  type="button"
                  aria-pressed={important}
                  aria-label={important ? t('tasks.unmarkImportant') : t('tasks.markImportant')}
                  title={t('tasks.importantHint')}
                  disabled={busy}
                  onClick={() => onImportant(task)}
                  className={`inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-2.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                    important
                      ? 'bg-brand-500 text-on-brand ring-1 ring-brand-500'
                      : 'text-muted ring-1 ring-line hover:bg-brand-500/10 hover:text-brand-500 hover:ring-brand-500/40'
                  }`}
                >
                  <Flag className={`h-4 w-4 shrink-0 ${important ? 'fill-current' : ''}`} aria-hidden />
                  <span className="text-xs font-bold tracking-wide whitespace-nowrap">
                    {t('tasks.important')}
                  </span>
                </button>
                {onEdit ? (
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted transition hover:bg-brand-50 hover:text-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                    aria-label={t('tasks.edit')}
                    title={t('tasks.edit')}
                    disabled={busy}
                    onClick={() => onEdit(task)}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                ) : null}
                <button
                  type="button"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted transition hover:bg-brand-50 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  aria-label={t('common.delete')}
                  disabled={busy}
                  onClick={() => onDelete(task.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {parts.split ? (
              <div className="flex min-w-0 flex-wrap items-center gap-2 pl-0 sm:pl-14">
                <FocusButton task={task} disabled={busy} />
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  {Array.from({ length: parts.count }, (_, index) => {
                    const step = index + 1;
                    const filled = step <= parts.done;
                    const begun = begunShare(task, index);
                    return (
                      <button
                        key={step}
                        type="button"
                        disabled={busy}
                        aria-label={t('tasks.splitPart', { n: step, count: parts.count })}
                        onClick={() => onSetPart(task, parts.done === step ? step - 1 : step)}
                        className={`relative inline-flex h-9 min-w-9 items-center justify-center overflow-hidden rounded-xl px-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                          filled
                            ? 'bg-brand-500 text-on-brand shadow-sm'
                            : 'bg-line/50 text-muted hover:bg-brand-100 hover:text-ink'
                        }`}
                      >
                        {begun ? (
                          <span className="absolute inset-y-0 left-0 bg-brand-500/35" style={{ width: `${begun * 100}%` }} aria-hidden />
                        ) : null}
                        <span className="relative">{step}</span>
                      </button>
                    );
                  })}
                  <span className="ml-1 text-sm font-semibold text-brand-500">
                    {t('tasks.splitProgress', { done: parts.done, count: parts.count })}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  className="text-xs font-medium text-muted transition hover:text-ink"
                  onClick={() => onSplit(task, 1)}
                >
                  {t('tasks.unsplit')}
                </button>
              </div>
            ) : picking ? (
              <div className="flex min-w-0 flex-wrap items-center gap-2 pl-0 sm:pl-14">
                <p className="text-xs font-medium text-muted">{t('tasks.splitHint')}</p>
                {SPLIT_CHOICES.map((count) => (
                  <button
                    key={count}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setPickingId(null);
                      onSplit(task, count);
                    }}
                    className="inline-flex h-9 min-w-9 items-center justify-center rounded-xl bg-brand-50 text-sm font-semibold text-ink ring-1 ring-line transition hover:bg-brand-500 hover:text-on-brand"
                  >
                    {count}
                  </button>
                ))}
                <button
                  type="button"
                  className="text-xs font-medium text-muted hover:text-ink"
                  onClick={() => setPickingId(null)}
                >
                  {t('common.cancel')}
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-14">
                <FocusButton task={task} disabled={busy} />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPickingId(task.id)}
                  className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'gap-1.5' })}
                >
                  <Split className="h-3.5 w-3.5" aria-hidden />
                  {t('tasks.split')}
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
