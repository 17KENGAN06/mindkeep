import { Link } from 'react-router-dom';
import { useLocalePath } from '@/seo/useLocalePath';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui/Button';

type PlansCtaProps = {
  className?: string;
};

export function PlansCta({ className = '' }: PlansCtaProps) {
  const { t } = useTranslation();
  const { localize, basePath } = useLocalePath();
  if (basePath === '/plans') return null;

  return (
    <Link
      to={localize('/plans')}
      className={buttonClasses({ className: `shrink-0 !px-4 ${className}` })}
    >
      <span className="xl:hidden">{t('nav.plansShort')}</span>
      <span className="hidden xl:inline">{t('nav.plans')}</span>
    </Link>
  );
}
