import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { REMINDER_ICONS } from '@/components/reminders/reminderIcons';
import { REMINDER_LATER, ReminderPanel } from '@/components/reminders/ReminderPanel';
import { SwitchRow } from '@/components/reminders/SwitchRow';
import { Button } from '@/components/ui/Button';

export type OfferKind = 'diary' | 'water' | 'back';
export type OfferChoice = Partial<Record<OfferKind, boolean>>;

/** Asked once per browser: everything MindKeep can remind of, with what fits already switched on. */
export function ReminderOffer({
  preset,
  onAnswer,
}: {
  /** The rows to show and how they stand at first. */
  preset: OfferChoice;
  onAnswer: (choice: OfferChoice) => void;
}) {
  const { t } = useTranslation();
  const [choice, setChoice] = useState(preset);
  const kinds = (['diary', 'water', 'back'] as const).filter((kind) => choice[kind] !== undefined);
  const none = Object.fromEntries(kinds.map((kind) => [kind, false])) as OfferChoice;
  return (
    <ReminderPanel
      label={t('reminders.offer.title')}
      title={t('reminders.offer.title')}
      body={t('reminders.offer.body')}
      closeLabel={t('reminders.offer.no')}
      onClose={() => onAnswer(none)}
    >
      <div className="mt-3 space-y-2">
        {kinds.map((kind) => (
          <SwitchRow
            key={kind}
            icon={REMINDER_ICONS[kind]}
            title={t(`reminders.${kind}.title`)}
            hint={t(`reminders.${kind}.hint`)}
            on={Boolean(choice[kind])}
            onToggle={() => setChoice((current) => ({ ...current, [kind]: !current[kind] }))}
          />
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <Button
          type="button"
          disabled={!kinds.some((kind) => choice[kind])}
          onClick={() => onAnswer(choice)}
        >
          {t('reminders.offer.yes')}
        </Button>
        <button type="button" className={REMINDER_LATER} onClick={() => onAnswer(none)}>
          {t('reminders.offer.no')}
        </button>
      </div>
    </ReminderPanel>
  );
}
