import { useTranslation } from 'react-i18next';
import { ClipboardCheck, PenLine, Sparkles, Compass } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAiSetup } from '@/features/aiSetup/aiSetupContext';

/**
 * Entry point to AI setup on the dashboard and in settings. `hero` is the big version shown while
 * the account is still empty (no tasks, no habits), so new people find it first.
 */
export function AiSetupCard({ className = '', hero = false }: { className?: string; hero?: boolean }) {
  const { t } = useTranslation();
  const { openAiSetup, startTour } = useAiSetup();

  if (hero) {
    const steps = [
      { Icon: PenLine, key: 'describe' },
      { Icon: ClipboardCheck, key: 'check' },
      { Icon: Compass, key: 'tour' },
    ] as const;
    return (
      <section
        data-tour-id="ai-setup-card"
        className={`relative overflow-hidden rounded-3xl bg-brand-500/[0.09] p-5 ring-1 ring-brand-400/40 sm:p-7 ${className}`}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-brand-500/20 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-3xl">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-2.5 py-1 text-xs font-semibold text-on-brand">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {t('aiSetup.badge')}
            </p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {t('aiSetup.card.heroTitle')}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted sm:text-base">{t('aiSetup.card.heroText')}</p>
            <ol className="mt-4 flex flex-wrap gap-2">
              {steps.map(({ Icon, key }, index) => (
                <li key={key} className="flex items-center gap-2 whitespace-nowrap rounded-2xl bg-panel/70 py-2 pr-4 pl-2 text-sm text-ink ring-1 ring-line">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-500/15 text-brand-500">
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="text-muted tabular-nums">{index + 1}. </span>
                    {t(`aiSetup.card.steps.${key}`)}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
            <Button type="button" className="!w-auto px-6 py-3 text-base" onClick={() => openAiSetup({ period: 'month' })}>
              <Sparkles className="h-4 w-4" aria-hidden />
              {t('aiSetup.card.month')}
            </Button>
            <Button type="button" variant="secondary" className="!w-auto px-6" onClick={() => openAiSetup({ period: 'week' })}>
              {t('aiSetup.card.week')}
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className={`flex flex-col gap-3 rounded-3xl bg-brand-500/[0.07] p-4 ring-1 ring-brand-400/30 sm:flex-row sm:items-center sm:justify-between sm:p-5 ${className}`}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-500 text-on-brand">
          <Sparkles className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{t('aiSetup.card.title')}</h2>
          <p className="mt-0.5 text-sm text-muted">{t('aiSetup.card.text')}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        <Button type="button" variant="secondary" className="!w-auto px-4" onClick={startTour}>
          <Compass className="h-4 w-4" aria-hidden />
          {t('aiSetup.tour.start')}
        </Button>
        <Button type="button" className="!w-auto px-5" onClick={() => openAiSetup()}>
          <Sparkles className="h-4 w-4" aria-hidden />
          {t('aiSetup.open')}
        </Button>
      </div>
    </section>
  );
}
