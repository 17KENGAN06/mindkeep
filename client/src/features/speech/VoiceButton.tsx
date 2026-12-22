import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Mic, Square } from 'lucide-react';
import { VoiceBars } from '@/features/speech/VoiceBars';
import { useSpeechInput } from '@/features/speech/useSpeechInput';
import type { AppLanguage } from '@/i18n';

/**
 * Dictation for a text field: put it next to the field inside an element marked `data-voice-field`.
 * Words appear in the field while the person speaks. Renders nothing where the browser cannot listen.
 */
export function VoiceButton({
  getText,
  onText,
}: {
  getText: () => string;
  onText: (text: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const [denied, setDenied] = useState(false);
  const onDenied = useCallback(() => setDenied(true), []);
  const speech = useSpeechInput((i18n.resolvedLanguage ?? 'en') as AppLanguage, onDenied);
  if (!speech.supported) return null;
  const on = speech.listening !== null;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        aria-pressed={on}
        className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition ${
          on ? 'bg-red-500 text-white' : 'bg-brand-500/10 text-brand-500 hover:bg-brand-500/20'
        }`}
        onClick={(event) => {
          if (on) {
            speech.stop();
            return;
          }
          setDenied(false);
          const field = event.currentTarget
            .closest('[data-voice-field]')
            ?.querySelector<HTMLTextAreaElement>('textarea');
          speech.start('field', getText(), onText, field);
        }}
      >
        {on ? (
          <Square className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <Mic className="h-3.5 w-3.5" aria-hidden />
        )}
        {on ? t('aiSetup.stopVoice') : t('aiSetup.voice')}
      </button>
      {on ? (
        <p className="flex items-center gap-2 text-xs text-muted" role="status">
          {speech.ready ? <VoiceBars /> : null}
          {speech.ready ? t('aiSetup.listening') : t('aiSetup.micStarting')}
        </p>
      ) : null}
      {denied ? (
        <p className="text-xs text-red-500" role="alert">
          {t('aiSetup.errors.micDenied')}
        </p>
      ) : null}
    </div>
  );
}
