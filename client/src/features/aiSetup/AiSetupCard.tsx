import { useTranslation } from 'react-i18next';
import { Compass, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useAiSetup } from '@/features/aiSetup/aiSetupContext';

/** Entry point to AI setup and the full tour: in settings, and on the dashboard where the side menu is hidden. */
export function AiSetupCard({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { openAiSetup, startTour } = useAiSetup();

  return (
    <section
      data-tour-id="ai-setup-card"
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
