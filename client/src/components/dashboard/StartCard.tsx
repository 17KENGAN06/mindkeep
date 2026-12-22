import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ChevronRight,
  GraduationCap,
  ListChecks,
  NotebookPen,
  Repeat,
  Sparkles,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Button, buttonClasses } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { selectedModules, userHasModule, type AppModule } from '@/config/appModules';
import { useAiSetup } from '@/features/aiSetup/aiSetupContext';
import { useAuth } from '@/features/auth/useAuth';
import { mutationErrorMessage } from '@/features/billing/planLimit';
import { useCreateDailyTask } from '@/features/tasks/useDailyTasks';

const SECTIONS: { module: AppModule; to: string; Icon: LucideIcon }[] = [
  { module: 'tasks', to: '/tasks', Icon: ListChecks },
  { module: 'notes', to: '/diary', Icon: NotebookPen },
  { module: 'habits', to: '/habits', Icon: Repeat },
  { module: 'nutrition', to: '/nutrition', Icon: Utensils },
  { module: 'review', to: '/review', Icon: GraduationCap },
  { module: 'finance', to: '/finance', Icon: Wallet },
];

/**
 * The dashboard while nothing is planned: one question, two ways to begin (a plan from AI or the
 * first task by hand). `withSections` adds the switched-on sections, for a brand-new account
 * that sees nothing else on the page yet.
 */
export function StartCard({ today, withSections }: { today: string; withSections: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { openAiSetup } = useAiSetup();
  const createTask = useCreateDailyTask();
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const enabled = selectedModules(user);
  const withTasks = userHasModule(user, 'tasks');

  const onAdd = async (event: FormEvent) => {
    event.preventDefault();
    const value = title.trim();
    if (!value) return;
    setError(null);
    try {
      await createTask.mutateAsync({ title: value, minutes: 30, date: today });
      setTitle('');
    } catch (caught) {
      setError(mutationErrorMessage(caught, t));
    }
  };

  return (
    <div className="space-y-6">
      <section className="dash-card rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-line sm:p-7">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">{t('dashboard.start.title')}</h2>
        <p className="mt-1.5 text-sm text-muted sm:text-base">{t('dashboard.start.hint')}</p>

        <div className="mt-5 grid gap-3 sm:gap-4 lg:grid-cols-2">
          <div className="flex flex-col items-start rounded-2xl bg-brand-500/[0.09] p-5 ring-1 ring-brand-400/40">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500 text-on-brand">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <h3 className="mt-4 text-lg font-semibold text-ink">{t('dashboard.start.aiTitle')}</h3>
            <p className="mt-1 mb-5 text-sm leading-relaxed text-muted">{t('dashboard.start.aiText')}</p>
            <Button type="button" className="mt-auto !w-auto px-6" onClick={() => openAiSetup({ period: 'month' })}>
              <Sparkles className="h-4 w-4" aria-hidden />
              {t('aiSetup.card.month')}
            </Button>
          </div>

          <div className="flex flex-col items-start rounded-2xl bg-ink/[0.03] p-5 ring-1 ring-line">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-500/12 text-brand-500">
              {withTasks ? <ListChecks className="h-5 w-5" aria-hidden /> : <Repeat className="h-5 w-5" aria-hidden />}
            </span>
            <h3 className="mt-4 text-lg font-semibold text-ink">
              {t(withTasks ? 'dashboard.start.taskTitle' : 'dashboard.start.habitTitle')}
            </h3>
            <p className="mt-1 mb-5 text-sm leading-relaxed text-muted">
              {t(withTasks ? 'dashboard.start.taskText' : 'dashboard.start.habitText')}
            </p>
            {withTasks ? (
              <form className="mt-auto flex w-full flex-wrap gap-2" onSubmit={(event) => void onAdd(event)}>
                <input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t('dashboard.start.taskPlaceholder')}
                  aria-label={t('dashboard.start.taskTitle')}
                  disabled={createTask.isPending}
                  className="min-h-11 min-w-0 flex-1 basis-48 rounded-full bg-panel px-4 text-sm text-ink outline-none ring-1 ring-line transition placeholder:text-muted focus:ring-2 focus:ring-brand-400"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  className="!w-auto px-6"
                  isLoading={createTask.isPending}
                  disabled={!title.trim()}
                >
                  {t('tasks.saveTask')}
                </Button>
              </form>
            ) : (
              <Link to="/habits" className={buttonClasses({ variant: 'secondary', className: 'mt-auto !w-auto px-6' })}>
                {t('aiSetup.tour.sections.habits')}
                <ChevronRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
            <ErrorMessage message={error ?? undefined} />
          </div>
        </div>
      </section>

      {withSections ? (
        <section>
          <h2 className="px-1 text-sm font-medium text-muted">{t('dashboard.start.sections')}</h2>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
            {SECTIONS.filter(({ module }) => enabled.includes(module)).map(({ module, to, Icon }) => (
              <li key={module}>
                <Link
                  to={to}
                  className="group flex h-full items-center gap-3 rounded-2xl bg-panel px-4 py-3 no-underline ring-1 ring-line transition hover:ring-brand-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/12 text-brand-500">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{t(`aiSetup.tour.sections.${module}`)}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{t(`onboarding.short.${module}`)}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted transition group-hover:text-brand-500" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
