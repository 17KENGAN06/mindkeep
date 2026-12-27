import { AlignLeft, ListChecks } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { stepProgress } from '@/features/tasks/taskStepList';
import type { DailyTask } from '@/types/dailyTask';

/** Under a task's title: how many of its steps are done and whether it holds a text. */
export function TaskInside({ task, className = '' }: { task: DailyTask; className?: string }) {
  const { t } = useTranslation();
  const { total, done } = stepProgress(task);
  if (total === 0 && !task.details) return null;
  return (
    <span className={`flex items-center gap-2 text-xs text-muted tabular-nums ${className}`}>
      {total > 0 ? (
        <span
          className={`inline-flex items-center gap-1 ${done === total ? 'font-semibold text-brand-500' : ''}`}
          title={t('tasks.inside.steps')}
        >
          <ListChecks className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">{t('tasks.inside.steps')}</span>
          {done}/{total}
        </span>
      ) : null}
      {task.details ? (
        <span title={t('tasks.inside.text')}>
          <AlignLeft className="h-3.5 w-3.5" aria-hidden />
          <span className="sr-only">{t('tasks.inside.text')}</span>
        </span>
      ) : null}
    </span>
  );
}
