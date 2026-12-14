import { BrandLockup } from '@/components/brand/BrandLockup';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { PlansCta } from '@/components/layout/PlansCta';
import { PublicDesktopNav, PublicMenu } from '@/components/layout/PublicPageMenu';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useLocalePath } from '@/seo/useLocalePath';

type PublicHeaderProps = {
  size?: 'sm' | 'md' | 'lg';
  brandClassName?: string;
  menuClassName?: string;
};

export function PublicHeader({
  size = 'md',
  brandClassName,
  menuClassName = 'xl:hidden',
}: PublicHeaderProps) {
  const { localize } = useLocalePath();
  return (
    <header className="relative z-50 flex items-center justify-between gap-2 sm:gap-3">
      <BrandLockup to={localize('/')} size={size} className={brandClassName ?? 'min-w-0 shrink'} />
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 md:gap-2">
        <PublicDesktopNav />
        <PlansCta />
        <ThemeToggle />
        {/* On phones the language comes from the browser; the picker lives in the menu so the logo fits. */}
        <div className="hidden sm:block">
          <LanguageSwitcher />
        </div>
        <PublicMenu className={menuClassName} />
      </div>
    </header>
  );
}
