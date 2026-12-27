import { useMutation } from '@tanstack/react-query';
import { Lock, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/client';
import { dailyTasksApi } from '@/api/dailyTasks';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { TASK_STEP_TEXT_MAX } from '@/features/tasks/taskStepList';

function errorKey(error: unknown): string {
  switch (error instanceof ApiError ? error.code : null) {
    case 'TASK_STEPS_DAILY_LIMIT':
      return 'tasks.inside.ai.limit';
    case 'TASK_STEPS_EMPTY':
      return 'tasks.inside.ai.unclear';
    case 'TASK_STEPS_UNAVAILABLE':
      return 'aiSetup.errors.unavailable';
    case 'RATE_LIMITED':
      return 'aiSetup.errors.busy';
    case 'TIMEOUT':
      return 'aiSetup.errors.timeout';
    default:
      return 'tasks.inside.ai.failed';
  }
}

type TaskAiStepsProps = {
  title: string;
  minutes: number;
  /** How many more steps fit into the task. */
  room: number;
  onAdd: (steps: string[], tip: string) => void;
};

/** "Break it down with AI": suggests steps for this task; they join it only after a look. */
export function TaskAiSteps({ title, minutes, room, onAdd }: TaskAiStepsProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [wish, setWish] = useState('');
  const [draft, setDraft] = useState<{ steps: string[]; tip: string } | null>(null);
  const suggest = useMutation({
    mutationFn: () => dailyTasksApi.aiSteps({ title, minutes, text: wish.trim() }),
    onSuccess: ({ steps, details }) => setDraft({ steps, tip: details }),
  });

  if (room <= 0) return null;
  if (!open) {
    return (
      <Button type="button" variant="secondary" size="sm" className="!w-auto" onClick={() => setOpen(true)}>
        <Sparkles className="h-4 w-4 text-brand-500" aria-hidden />
        {t('tasks.inside.ai.open')}
      </Button>
    );
  }

  const close = () => {
    setOpen(false);
    setDraft(null);
    suggest.reset();
  };
  const ready = draft?.steps.map((step) => step.trim()).filter(Boolean) ?? [];

  return (
    <section className="space-y-3 rounded-2xl bg-brand-500/[0.07] p-3.5 ring-1 ring-brand-500/25">
      <p className="flex items-start gap-2 text-sm leading-relaxed text-ink">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-500" aria-hidden />
        {t(draft ? 'tasks.inside.ai.check' : 'tasks.inside.ai.hint')}
      </p>
      {draft ? (
        <>
          <ul className="space-y-1.5">
            {draft.steps.map((step, index) => (
              <li key={index} className="flex items-center gap-1">
                <input
                  value={step}
                  maxLength={TASK_STEP_TEXT_MAX}
                  aria-label={t('tasks.inside.stepName', { n: index + 1 })}
                  className="min-w-0 flex-1 rounded-xl bg-panel px-3 py-2 text-base text-ink ring-1 ring-line outline-none focus:ring-2 focus:ring-brand-400 sm:text-sm"
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      steps: draft.steps.map((item, at) => (at === index ? event.target.value : item)),
                    })
                  }
                />
                <button
                  type="button"
                  aria-label={`${t('tasks.inside.removeStep')}: ${step}`}
                  className="grid h-10 w-9 shrink-0 place-items-center rounded-lg text-muted transition hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  onClick={() =>
                    setDraft({ ...draft, steps: draft.steps.filter((_, at) => at !== index) })
                  }
                >
                  <X className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          {draft.tip ? <p className="text-sm leading-relaxed text-muted">{draft.tip}</p> : null}
        </>
      ) : (
        <>
          <textarea
            value={wish}
            maxLength={1000}
            rows={2}
            aria-label={t('tasks.inside.ai.hint')}
            placeholder={t('tasks.inside.ai.placeholder')}
            disabled={suggest.isPending}
            className="block w-full resize-none rounded-xl bg-panel px-3 py-2.5 text-base text-ink ring-1 ring-line outline-none placeholder:text-muted focus:ring-2 focus:ring-brand-400 sm:text-sm"
            onChange={(event) => setWish(event.target.value)}
          />
          <p className="flex items-start gap-1.5 text-xs text-muted">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {t('tasks.inside.ai.privacy')}
          </p>
        </>
      )}
      <ErrorMessage message={suggest.isError ? t(errorKey(suggest.error)) : undefined} />
      <div className="flex flex-wrap items-center gap-2">
        {draft ? (
          <Button
            type="button"
            size="sm"
            className="!w-auto"
            disabled={ready.length === 0}
            onClick={() => {
              onAdd(ready, draft.tip);
              close();
            }}
          >
            {t('tasks.inside.ai.add')}
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            className="!w-auto"
            isLoading={suggest.isPending}
            onClick={() => suggest.mutate()}
          >
            {t('tasks.inside.ai.build')}
          </Button>
        )}
        <Button type="button" size="sm" variant="ghost" className="!w-auto" onClick={close}>
          {t('common.cancel')}
        </Button>
      </div>
    </section>
  );
}
