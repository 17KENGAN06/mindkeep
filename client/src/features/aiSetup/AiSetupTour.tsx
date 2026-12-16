import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ListChecks, NotebookPen, Repeat, Sparkles, Utensils, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { markToured, type AiSetupTourState } from '@/features/aiSetup/aiSetupTourState';
import type { AiSetupModule } from '@/types/aiSetup';

/** Where each section lives and which sidebar items to light up for it. */
const TOUR_STEPS: Record<AiSetupModule, { path: string; targets: string[]; Icon: LucideIcon }> = {
  tasks: { path: '/tasks', targets: ['tasks', 'planning'], Icon: ListChecks },
  habits: { path: '/habits', targets: ['rhythm'], Icon: Repeat },
  nutrition: { path: '/nutrition', targets: ['nutrition'], Icon: Utensils },
  notes: { path: '/notes', targets: ['notes'], Icon: NotebookPen },
};

type AiSetupTourProps = {
  tour: AiSetupTourState;
  onChange: (tour: AiSetupTourState | null) => void;
};

export function AiSetupTour({ tour, onChange }: AiSetupTourProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const module = tour.steps[tour.index]!;
  const step = TOUR_STEPS[module];
  const last = tour.index >= tour.steps.length - 1;

  // Go to the section of the current step.
  useEffect(() => {
    if (!pathname.startsWith(step.path)) void navigate(step.path);
    // Only when the step changes; the person may browse inside the section meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module]);

  // Light up the section in the sidebar.
  useEffect(() => {
    const nodes = step.targets.flatMap((id) =>
      Array.from(document.querySelectorAll<HTMLElement>(`[data-tour-id="${id}"]`)),
    );
    nodes.forEach((node) => node.classList.add('ai-tour-target'));
    return () => nodes.forEach((node) => node.classList.remove('ai-tour-target'));
  }, [step, pathname]);

  const finish = () => {
    markToured(tour.steps);
    onChange(null);
  };

  const { created } = tour;
  const summary = [
    created.tasks > 0 ? t('aiSetup.tour.savedTasks', { count: created.tasks }) : null,
    created.habits > 0 ? t('aiSetup.tour.savedHabits', { count: created.habits }) : null,
    created.nutrition || created.weight ? t('aiSetup.tour.savedGoals') : null,
    created.notes > 0 ? t('aiSetup.tour.savedNotes', { count: created.notes }) : null,
  ].filter(Boolean);

  return (
    <div
      role="dialog"
      aria-labelledby="ai-tour-title"
      className="ai-tour-card fixed inset-x-4 bottom-4 z-[80] mx-auto max-w-md rounded-3xl bg-panel p-5 shadow-xl ring-1 ring-brand-400/50 sm:inset-x-auto sm:right-6 min-[1200px]:right-[calc(var(--dash-sidebar)+1.5rem)]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 dark:text-brand-300">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {t('aiSetup.tour.badge', { step: tour.index + 1, total: tour.steps.length })}
        </p>
        <button
          type="button"
          aria-label={t('aiSetup.tour.skip')}
          className="-mt-1 -mr-1 rounded-full p-1.5 text-muted transition hover:bg-brand-500/10 hover:text-ink"
          onClick={finish}
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>

      {tour.index === 0 && summary.length > 0 ? (
        <p className="mt-2 rounded-xl bg-brand-500/10 px-3 py-2 text-sm font-medium text-ink">
          ✓ {t('aiSetup.tour.saved')} {summary.join(' · ')}
        </p>
      ) : null}

      <h2 id="ai-tour-title" className="mt-3 flex items-center gap-2 text-base font-semibold text-ink">
        <step.Icon className="h-5 w-5 text-brand-500" aria-hidden />
        {t(`aiSetup.tour.${module}.title`)}
      </h2>
      <ul className="mt-2 space-y-1.5 text-sm text-muted">
        {(t(`aiSetup.tour.${module}.points`, { returnObjects: true }) as string[]).map((point) => (
          <li key={point} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden />
            <span>{point}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex gap-1" aria-hidden>
          {tour.steps.map((item, index) => (
            <span
              key={item}
              className={`h-1.5 rounded-full transition-all ${
                index === tour.index ? 'w-5 bg-brand-500' : 'w-1.5 bg-line'
              }`}
            />
          ))}
        </div>
        <div className="flex gap-2">
          {!last ? (
            <Button type="button" variant="ghost" size="sm" onClick={finish}>
              {t('aiSetup.tour.skip')}
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            onClick={() => (last ? finish() : onChange({ ...tour, index: tour.index + 1 }))}
          >
            {last ? t('aiSetup.tour.done') : t('aiSetup.tour.next')}
          </Button>
        </div>
      </div>
    </div>
  );
}
