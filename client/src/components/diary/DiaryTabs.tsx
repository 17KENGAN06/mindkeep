import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const TABS = [
  { to: '/diary', key: 'days', end: true },
  { to: '/diary/month', key: 'month', end: true },
  { to: '/diary/stats', key: 'stats', end: true },
  { to: '/notes', key: 'notes', end: false },
] as const;

/** The diary section: days, the month of inner weather, the statistics, and the notes (kept as they were). */
export function DiaryTabs({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <nav aria-label={t('nav.diary')} className={`-mx-1 overflow-x-auto px-1 ${className}`}>
      <div className="inline-flex gap-1 rounded-full bg-panel/80 p-1 ring-1 ring-line">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            data-tour-id={`diary-tab-${tab.key}`}
            className={({ isActive }) =>
              `min-h-10 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold no-underline transition ${
                isActive ? 'bg-brand-500 text-on-brand' : 'text-muted hover:text-ink'
              }`
            }
          >
            {t(`diary.tabs.${tab.key}`)}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
