import { Check, GripVertical, ListChecks, Plus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { growToFit } from '@/features/tasks/growToFit';
import {
  moveStep,
  newStep,
  stepProgress,
  TASK_STEP_TEXT_MAX,
  TASK_STEPS_MAX,
} from '@/features/tasks/taskStepList';
import type { TaskStep } from '@/types/dailyTask';

const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s+/, '').trim())
    .filter(Boolean);

/** The checklist inside a task: tick, rewrite, drag by the handle, add with Enter. */
export function TaskSteps({
  steps,
  onChange,
}: {
  steps: TaskStep[];
  onChange: (steps: TaskStep[]) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const { total, done } = stepProgress({ steps });
  const full = total >= TASK_STEPS_MAX;

  const add = (added: string[]) => {
    if (added.length > 0) onChange([...steps, ...added.map(newStep)].slice(0, TASK_STEPS_MAX));
    setText('');
  };
  const patch = (id: string, change: Partial<TaskStep>) =>
    onChange(steps.map((step) => (step.id === id ? { ...step, ...change } : step)));
  const remove = (id: string) => onChange(steps.filter((step) => step.id !== id));

  /** The row whose middle the pointer has passed takes the dragged step's place. */
  const dragTo = (id: string, y: number) => {
    const rows = [...(listRef.current?.children ?? [])];
    const from = steps.findIndex((step) => step.id === id);
    const middle = (index: number) => {
      const box = rows[index]!.getBoundingClientRect();
      return box.top + box.height / 2;
    };
    let to = from;
    while (to + 1 < rows.length && y > middle(to + 1)) to += 1;
    while (to > 0 && y < middle(to - 1)) to -= 1;
    if (to !== from) onChange(moveStep(steps, from, to));
  };

  return (
    <section aria-labelledby="task-steps-title">
      <div className="flex items-center justify-between gap-3">
        <h3 id="task-steps-title" className="inline-flex items-center gap-2 text-sm font-medium text-ink">
          <ListChecks className="h-4 w-4 text-brand-500" aria-hidden />
          {t('tasks.inside.steps')}
        </h3>
        {total > 0 ? (
          <span className="text-xs font-semibold text-muted tabular-nums">
            {done}/{total}
          </span>
        ) : null}
      </div>
      {total > 0 ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]" aria-hidden>
          <div
            className="h-full rounded-full bg-brand-500 transition-[width] duration-300 ease-out"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      ) : (
        <p className="mt-1 text-sm text-muted">{t('tasks.inside.stepsHint')}</p>
      )}

      <ul ref={listRef} className="mt-2">
        {steps.map((step, index) => (
          <li
            key={step.id}
            className={`flex items-center gap-1 rounded-xl transition-colors ${
              dragId === step.id ? 'bg-brand-500/10' : 'hover:bg-brand-500/[0.04]'
            }`}
          >
            <button
              type="button"
              role="checkbox"
              aria-checked={step.done}
              aria-label={step.text}
              className="group/check grid h-11 w-9 shrink-0 place-items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              onClick={() => patch(step.id, { done: !step.done })}
            >
              <span
                className={`grid h-5 w-5 place-items-center rounded-md border transition ${
                  step.done
                    ? 'border-brand-500 bg-brand-500 text-on-brand'
                    : 'border-muted/45 text-transparent group-hover/check:border-brand-400'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden />
              </span>
            </button>
            <textarea
              ref={(field) => growToFit(field)}
              value={step.text}
              rows={1}
              maxLength={TASK_STEP_TEXT_MAX}
              aria-label={t('tasks.inside.stepName', { n: index + 1 })}
              className={`min-w-0 flex-1 resize-none rounded-lg bg-transparent px-1.5 py-2 text-base leading-snug outline-none [field-sizing:content] focus:bg-panel focus:ring-2 focus:ring-brand-400 sm:text-sm ${
                step.done ? 'text-muted line-through decoration-brand-500/60' : 'text-ink'
              }`}
              onChange={(event) => patch(step.id, { text: event.target.value.replace(/\n/g, ' ') })}
              onBlur={() => {
                if (!step.text.trim()) remove(step.id);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  document.getElementById('task-step-new')?.focus();
                }
              }}
            />
            <button
              type="button"
              aria-label={`${t('tasks.inside.removeStep')}: ${step.text}`}
              title={t('tasks.inside.removeStep')}
              className="grid h-11 w-8 shrink-0 place-items-center rounded-lg text-muted transition hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              onClick={() => remove(step.id)}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
            {total > 1 ? (
              <button
                type="button"
                aria-label={`${t('tasks.inside.moveStep')}: ${step.text}`}
                title={t('tasks.inside.moveStep')}
                className="grid h-11 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-muted/70 transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  setDragId(step.id);
                }}
                onPointerMove={(event) => {
                  if (dragId === step.id) dragTo(step.id, event.clientY);
                }}
                onLostPointerCapture={() => setDragId(null)}
                onKeyDown={(event) => {
                  const by = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
                  if (!by) return;
                  event.preventDefault();
                  onChange(moveStep(steps, index, index + by));
                }}
              >
                <GripVertical className="h-4 w-4" aria-hidden />
              </button>
            ) : null}
          </li>
        ))}
      </ul>

      {full ? (
        <p className="mt-1 text-xs text-muted">{t('tasks.inside.stepsFull', { count: TASK_STEPS_MAX })}</p>
      ) : (
        <form
          className="mt-1 flex items-center gap-1 rounded-xl ring-1 ring-line transition focus-within:ring-brand-400"
          onSubmit={(event) => {
            event.preventDefault();
            add(lines(text));
          }}
        >
          <span className="grid h-11 w-9 shrink-0 place-items-center" aria-hidden>
            <Plus className="h-4 w-4 text-brand-500" />
          </span>
          <input
            id="task-step-new"
            value={text}
            maxLength={TASK_STEP_TEXT_MAX}
            placeholder={t('tasks.inside.addStep')}
            aria-label={t('tasks.inside.addStep')}
            autoComplete="off"
            enterKeyHint="enter"
            className="min-w-0 flex-1 bg-transparent px-1.5 py-2 text-base text-ink outline-none placeholder:text-muted sm:text-sm"
            onChange={(event) => setText(event.target.value)}
            // Typed but not confirmed: closing the task must not lose it.
            onBlur={() => add(lines(text))}
            onPaste={(event) => {
              const pasted = lines(event.clipboardData.getData('text'));
              if (pasted.length < 2) return;
              event.preventDefault();
              add([...lines(text), ...pasted]);
            }}
          />
        </form>
      )}
    </section>
  );
}
