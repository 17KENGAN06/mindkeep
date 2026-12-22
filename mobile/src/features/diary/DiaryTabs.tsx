import { useTranslation } from 'react-i18next';
import { SectionTabs } from '../../components/SectionTabs';
import { TourTarget } from '../aiSetup/TourTarget';

const TABS = [
  { screen: 'Diary', key: 'days' },
  { screen: 'DiaryMonth', key: 'month' },
  { screen: 'DiaryStats', key: 'stats' },
  { screen: 'Notes', key: 'notes' },
] as const;

/** The diary section: days, the month of inner weather, the statistics, and the notes. */
export function DiaryTabs({ active }: { active: (typeof TABS)[number]['screen'] }) {
  const { t } = useTranslation();
  return (
    <TourTarget id="diary-tabs">
      <SectionTabs
        active={active}
        tabs={TABS.map(({ screen, key }) => ({ screen, label: t(`diary.tabs.${key}`) }))}
      />
    </TourTarget>
  );
}
