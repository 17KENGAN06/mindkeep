import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const TABS = [
  { to: '/review', key: 'today' },
  { to: '/calendar', key: 'calendar' },
  { to: '/materials', key: 'materials' },
  { to: '/categories', key: 'categories' },
] as const;

/** The review section in one place: four tabs instead of four sidebar entries. */
export function ReviewTabs({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('nav.repetition')} className={`-mx-1 overflow-x-auto px-1 ${className}`}>
      <div className="inline-flex gap-1 rounded-full bg-panel/80 p-1 ring-1 ring-line">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to !== '/materials'}
            className={({ isActive }) =>
              `min-h-10 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold no-underline transition ${
                isActive ? 'bg-brand-500 text-on-brand' : 'text-muted hover:text-ink'
              }`
            }
          >
            {t(`review.tabs.${tab.key}`)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
