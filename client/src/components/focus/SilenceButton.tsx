import { BellOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui/Button';

/** Stops the ringing. Any click or key does the same; the button says how. */
export function SilenceButton({
  onClick,
  className = '',
}: {
  onClick: () => void;
  className?: string;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className={buttonClasses({ size: 'sm', className: `whitespace-nowrap ${className}` })}
    >
      <BellOff className="h-4 w-4" aria-hidden />
      {t('focus.silence')}
    </button>
  );
}
