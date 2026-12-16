import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '@/i18n';

/* Browser speech recognition (Chrome, Edge, Safari). Not in TypeScript's DOM types. */
type SpeechResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: SpeechResultList }) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function speechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SPEECH_LOCALE: Record<AppLanguage, string> = {
  ru: 'ru-RU',
  uk: 'uk-UA',
  en: 'en-US',
  fi: 'fi-FI',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  it: 'it-IT',
  pl: 'pl-PL',
};

/**
 * Dictation into one text field at a time. `start(field, before, onText)` appends what is heard
 * to `before`; `listening` names the field being dictated into.
 */
export function useSpeechInput(language: AppLanguage, onDenied: () => void) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const [listening, setListening] = useState<string | null>(null);
  const supported = speechRecognition() !== null;

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  const abort = useCallback(() => {
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setListening(null);
  }, []);

  useEffect(() => () => recognitionRef.current?.abort(), []);

  const start = useCallback(
    (field: string, before: string, onText: (text: string) => void) => {
      const Ctor = speechRecognition();
      if (!Ctor) return;
      recognitionRef.current?.abort();
      const recognition = new Ctor();
      recognition.lang = SPEECH_LOCALE[language] ?? 'en-US';
      recognition.continuous = true;
      recognition.interimResults = false;
      const prefix = before.trim();
      let heard = '';
      recognition.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i]!;
          if (result.isFinal) heard = `${heard} ${result[0]?.transcript ?? ''}`.trim();
        }
        onText([prefix, heard].filter(Boolean).join(' '));
      };
      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') onDenied();
      };
      recognition.onend = () => {
        setListening((current) => (current === field ? null : current));
        if (recognitionRef.current === recognition) recognitionRef.current = null;
      };
      recognitionRef.current = recognition;
      try {
        recognition.start();
        setListening(field);
      } catch {
        setListening(null);
      }
    },
    [language, onDenied],
  );

  return { supported, listening, start, stop, abort };
}
