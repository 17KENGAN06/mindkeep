import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ReviewTrail } from '@/components/reminders/ReviewTrail';
import { stepsFromReminders } from '@/components/reminders/reviewTrailSteps';
import { Badge } from '@/components/ui/Badge';
import type { AppLanguage } from '@/i18n';
import type { Material } from '@/types/material';
import { previewContent } from '@/utils/contentBlocks';
import { formatDate } from '@/utils/date';

type MaterialCardProps = {
  material: Material;
};

export function MaterialCard({ material }: MaterialCardProps) {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;

  return (
    <Link
      to={`/materials/${material.id}`}
      className="dash-card group flex h-full min-w-0 flex-col rounded-3xl bg-panel p-5 no-underline shadow-sm ring-1 ring-line transition hover:-translate-y-0.5 hover:ring-brand-400"
    >
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="min-w-0 truncate text-xs font-semibold text-muted">
          {material.category?.name ?? t('materials.fields.noCategory')}
        </span>
        {material.status === 'ARCHIVED' ? <Badge>{t('materials.status.ARCHIVED')}</Badge> : null}
      </div>
      <h2 className="mt-1.5 line-clamp-2 text-lg leading-snug font-semibold tracking-tight break-words text-ink">
        {material.title}
      </h2>
      {material.content?.trim() ? (
        <p className="mt-1.5 line-clamp-2 text-sm break-words text-muted">
          {previewContent(material.content).replaceAll('**', '').trim() ||
            t('materials.fields.codeBlock')}
        </p>
      ) : null}

      <div className="mt-auto flex items-end justify-between gap-3 pt-5">
        <div className="min-w-0 text-xs text-muted">
          <p>{t('materials.nextReview')}</p>
          <p className="mt-0.5 text-sm font-semibold text-ink">
            {material.nextReviewAt ? formatDate(material.nextReviewAt, language) : '—'}
          </p>
          <p className="mt-1">
            {t('materials.learnedAt')}: {formatDate(material.learnedAt, language)}
          </p>
        </div>
        <ReviewTrail steps={stepsFromReminders(material.reminders)} />
      </div>
    </Link>
  );
}
