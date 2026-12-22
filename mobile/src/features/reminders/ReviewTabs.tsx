import { useTranslation } from 'react-i18next';
import { SectionTabs } from '../../components/SectionTabs';

const TABS = [
  { screen: 'ReviewInbox', key: 'today' },
  { screen: 'ReviewCalendar', key: 'calendar' },
  { screen: 'Materials', key: 'materials' },
  { screen: 'Categories', key: 'categories' },
] as const;

/** The review section in one place (site: ReviewTabs). */
export function ReviewTabs({ active }: { active: (typeof TABS)[number]['screen'] }) {
  const { t } = useTranslation();
  return (
    <SectionTabs
      active={active}
      tabs={TABS.map(({ screen, key }) => ({ screen, label: t(`review.tabs.${key}`) }))}
    />
  );
}
