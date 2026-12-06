import { ChevronDown, Mail } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';

type EmailAuthSectionProps = {
  /** Start open (e.g. Google is not configured, or maintenance where only the admin signs in). */
  defaultOpen?: boolean;
  children: ReactNode;
};

/**
 * Sign-in and sign-up lead with Google; the email form sits behind "Continue with email"
 * and opens on request (same as the app's EmailAuthToggle).
 */
export function EmailAuthSection({ defaultOpen = false, children }: EmailAuthSectionProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(defaultOpen);
  const [openedByUser, setOpenedByUser] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openedByUser) return;
    // Put the cursor in the first field once the form is open.
    formRef.current?.querySelector<HTMLInputElement>('input:not([tabindex="-1"])')?.focus();
  }, [openedByUser]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs tracking-[0.14em] text-muted uppercase">{t('auth.or')}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      {open ? (
        <motion.div
          ref={formRef}
          initial={reduceMotion || !openedByUser ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      ) : (
        <Button
          type="button"
          variant="ghost"
          className="sm:w-full"
          aria-expanded={false}
          onClick={() => {
            setOpen(true);
            setOpenedByUser(true);
          }}
        >
          <Mail className="h-4 w-4 shrink-0" aria-hidden />
          <span>{t('auth.continueWithEmail')}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-60" aria-hidden />
        </Button>
      )}
    </div>
  );
}
