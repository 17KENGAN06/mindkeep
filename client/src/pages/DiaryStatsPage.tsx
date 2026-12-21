import { useTranslation } from 'react-i18next';
import { DiaryTabs } from '@/components/diary/DiaryTabs';
import { LoadEnergyChart } from '@/components/diary/LoadEnergyChart';
import { OverloadCard } from '@/components/diary/OverloadCard';
import { WeekSummaryCard } from '@/components/diary/WeekSummaryCard';
import { YearWeatherMap } from '@/components/diary/YearWeatherMap';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Loader } from '@/components/ui/Loader';
import { useDiaryInsights } from '@/features/diary/useDiary';
import { useAccountToday } from '@/features/time/useAccountToday';

/** Where the user is heading: load and energy, last week, and a year of inner weather. */
export function DiaryStatsPage() {
  const { t } = useTranslation();
  const { today } = useAccountToday();
  const { data, isLoading, isError } = useDiaryInsights();

  return (
    <div className="space-y-5">
      <DiaryTabs />
      <section>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{t('diary.stats.title')}</h1>
        <p className="mt-1 text-sm text-muted">{t('diary.stats.subtitle')}</p>
      </section>

      {isLoading ? <Loader /> : null}
      {isError ? <ErrorMessage message={t('diary.loadError')} /> : null}

      {data ? (
        <>
          {data.overload ? <OverloadCard overload={data.overload} today={data.today} /> : null}
          <div className="grid min-w-0 gap-5 lg:grid-cols-12 lg:items-start">
            <div className="min-w-0 lg:col-span-8">
              <LoadEnergyChart days={data.days} normMinutes={data.normMinutes} />
            </div>
            <div className="min-w-0 lg:col-span-4">
              <WeekSummaryCard last={data.weeks.last} previous={data.weeks.previous} days={data.days} />
            </div>
          </div>
        </>
      ) : null}

      <YearWeatherMap today={today} />
    </div>
  );
}
