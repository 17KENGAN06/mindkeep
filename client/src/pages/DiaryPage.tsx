import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DaySummaryCard } from '@/components/diary/DaySummaryCard';
import { ReminderCard } from '@/components/reminders/ReminderControl';
import { DiaryTabs } from '@/components/diary/DiaryTabs';
import { DiaryWriting } from '@/components/diary/DiaryWriting';
import { OverloadNotice } from '@/components/diary/OverloadNotice';
import { EnergyBars, LoadPicker, SleepStepper, TagPicker } from '@/components/diary/StateControls';
import { WeatherOrb, WeatherPicker } from '@/components/diary/WeatherPicker';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { Loader } from '@/components/ui/Loader';
import { useDiaryDay, useSaveDiaryDay } from '@/features/diary/useDiary';
import { weatherFor } from '@/features/diary/weather';
import { useAccountToday } from '@/features/time/useAccountToday';
import type { AppLanguage } from '@/i18n';
import type { DiaryDayPayload } from '@/types/diary';
import { formatDateLong, shiftDateKey, weekdayLong } from '@/utils/date';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** One diary page: the day's inner weather, what got done, and the day in the user's words. */
export function DiaryPage() {
  const { t, i18n } = useTranslation();
  const language = (i18n.resolvedLanguage ?? 'en') as AppLanguage;
  const { today } = useAccountToday();
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = searchParams.get('date');
  const date = asked && DATE_KEY.test(asked) && asked <= today ? asked : today;
  const isToday = date === today;

  const { data, isLoading, isError } = useDiaryDay(date);
  const save = useSaveDiaryDay();
  const day = data?.day ?? null;

  const goTo = (key: string) => {
    if (key >= today) setSearchParams({}, { replace: false });
    else setSearchParams({ date: key });
  };
  const mark = (payload: DiaryDayPayload) => save.mutate({ date, payload });
  const weather = weatherFor(day?.mood, date);

  return (
    <div className="space-y-5">
      <DiaryTabs />

      <section className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium capitalize text-muted">{weekdayLong(date, language)}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            {isToday ? t('diary.today') : formatDateLong(date, language)}
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => goTo(shiftDateKey(date, -1))}
            aria-label={t('diary.prevDay')}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Button>
          {!isToday ? (
            <Button variant="secondary" size="sm" onClick={() => goTo(today)}>
              {t('diary.toToday')}
            </Button>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => goTo(shiftDateKey(date, 1))}
            disabled={isToday}
            aria-label={t('diary.nextDay')}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      </section>

      {isLoading ? <Loader /> : null}
      {isError ? <ErrorMessage message={t('diary.loadError')} /> : null}

      {data ? (
        <div className="grid min-w-0 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 space-y-5 lg:col-span-8">
            <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-6">
              <div data-tour-id="diary-weather">
                <div className="flex items-center gap-4">
                  <WeatherOrb mood={day?.mood ?? null} date={date} />
                  <div className="min-w-0">
                    <p className="text-lg font-semibold text-ink">
                      {weather ? t(`diary.weather.${weather.label}`) : t('diary.weather.question')}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {weather ? t(`diary.weather.${weather.key}Line`) : t('diary.weather.hint')}
                    </p>
                  </div>
                </div>
                <div className="mt-5">
                  <WeatherPicker value={day?.mood ?? null} date={date} onChange={(mood) => mark({ mood })} />
                </div>
              </div>
              <div data-tour-id="diary-state">
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <EnergyBars
                    value={day?.energy ?? null}
                    mood={day?.mood ?? null}
                    onChange={(energy) => mark({ energy })}
                  />
                  <SleepStepper
                    value={day?.sleepHours ?? null}
                    onChange={(sleepHours) => mark({ sleepHours })}
                  />
                </div>
                <div className="mt-5">
                  <LoadPicker value={day?.load ?? null} onChange={(load) => mark({ load })} />
                </div>
                <div className="mt-5">
                  <TagPicker value={day?.tags ?? []} onChange={(tags) => mark({ tags })} />
                </div>
              </div>
              {save.isError && !save.isPending ? (
                <p className="mt-3 text-xs text-red-500" role="alert">
                  {t('diary.saveError')}
                </p>
              ) : null}
            </section>

            <div data-tour-id="diary-writing">
              <DiaryWriting
                key={date}
                date={date}
                initial={{
                  text: day?.text ?? '',
                  wins: day?.wins ?? '',
                  blockers: day?.blockers ?? '',
                  tomorrow: day?.tomorrow ?? '',
                }}
                onSave={(saveDate, payload) => save.mutateAsync({ date: saveDate, payload })}
                saving={save.isPending}
                failed={save.isError && !save.isPending}
              />
            </div>
          </div>
          <div className="min-w-0 space-y-5 lg:col-span-4">
            {isToday ? <OverloadNotice compact /> : null}
            <div data-tour-id="diary-summary">
              <DaySummaryCard summary={data.summary} />
            </div>
            {isToday ? <ReminderCard kinds={['diary']} /> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
