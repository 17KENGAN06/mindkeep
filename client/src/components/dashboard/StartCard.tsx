import { Link, useNavigate } from 'react-router-dom';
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
import { Button } from '@/components/ui/Button';
import { selectedModules, type AppModule } from '@/config/appModules';
import { AI_TOPICS, MENU_PATH } from '@/features/aiSetup/aiSetupTopics';
import { useAiSetup } from '@/features/aiSetup/aiSetupContext';
import { useAuth } from '@/features/auth/useAuth';

const SECTIONS: { module: AppModule; to: string; Icon: LucideIcon }[] = [
  { module: 'tasks', to: '/tasks', Icon: ListChecks },
  { module: 'notes', to: '/diary', Icon: NotebookPen },
  { module: 'habits', to: '/habits', Icon: Repeat },
  { module: 'nutrition', to: '/nutrition', Icon: Utensils },
  { module: 'review', to: '/review', Icon: GraduationCap },
  { module: 'finance', to: '/finance', Icon: Wallet },
];

/** How many of the AI window's topics are shown on the card. */
const TOPICS = 4;

/**
 * The dashboard while nothing is planned: one way to begin, a plan from AI. Clicking a topic opens
 * the AI window with its example. `withSections` adds the switched-on sections, for a brand-new
 * account that sees nothing else on the page yet.
 */
export function StartCard({ withSections }: { withSections: boolean }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { openAiSetup } = useAiSetup();
  const enabled = selectedModules(user);
  const navigate = useNavigate();
  const topics = AI_TOPICS.filter(({ id }) => id !== 'menu' || enabled.includes('nutrition')).slice(0, TOPICS);

  return (
    <div className="space-y-6">
      <section className="dash-card rounded-3xl bg-panel p-5 shadow-sm ring-1 ring-brand-400/40 sm:p-7">
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500 text-on-brand">
            <Sparkles className="h-5 w-5" aria-hidden />
          </span>
          <h2 className="min-w-0 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {t('dashboard.start.aiTitle')}
          </h2>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">{t('dashboard.start.aiText')}</p>

        <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {topics.map(({ id, Icon }) => (
            <button
              key={id}
              type="button"
              className="flex min-h-12 min-w-0 items-center gap-2 rounded-2xl bg-brand-500/[0.08] px-3 py-2 text-left text-[0.8125rem] leading-tight font-medium text-ink ring-1 ring-brand-400/25 transition hover:ring-brand-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-sm"
              onClick={() =>
                id === 'menu' ? void navigate(MENU_PATH) : openAiSetup({ period: 'month', topic: id })
              }
            >
              <Icon className="h-4 w-4 shrink-0 text-brand-500" aria-hidden />
              {t(`aiSetup.quick.topics.${id}.label`)}
            </button>
          ))}
        </div>
        <Button type="button" className="mt-5 w-full px-7 sm:!w-auto" onClick={() => openAiSetup({ period: 'month' })}>
          <Sparkles className="h-4 w-4" aria-hidden />
          {t('dashboard.start.aiButton')}
        </Button>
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
