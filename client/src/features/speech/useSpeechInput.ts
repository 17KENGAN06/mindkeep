import { useCallback, useEffect, useRef, useState } from 'react';
import { joinSpeech } from '@/features/speech/joinSpeech';
import { createReveal } from '@/features/speech/revealWords';
import type { AppLanguage } from '@/i18n';

/* Browser speech recognition (Chrome, Edge, Safari). Not in TypeScript's DOM types. */
type SpeechResultList = ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { resultIndex: number; results: SpeechResultList }) => void) | null;
  onaudiostart: (() => void) | null;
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

/** Only one field on the page listens at a time. */
let stopOther: (() => void) | null = null;

/**
 * Dictation into one text field at a time. `start(field, before, onText, element)` adds what is heard
 * to `before` word by word, while the person is still speaking; `listening` names the field being
 * dictated into, `ready` turns true once the microphone really records. Typing in `element` ends the dictation, so it never overwrites an edit.
 */
export function useSpeechInput(language: AppLanguage, onDenied: () => void) {
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const releaseRef = useRef<(() => void) | null>(null);
  const [listening, setListening] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const supported = speechRecognition() !== null;

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
  }, []);

  /** Ends at once; nothing heard later reaches the field. */
  const release = useCallback(() => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    releaseRef.current?.();
    releaseRef.current = null;
    if (!recognition) return;
    recognition.onaudiostart = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognition.abort();
  }, []);

  const abort = useCallback(() => {
    release();
    setListening(null);
  }, [release]);

  useEffect(() => release, [release]);

  const start = useCallback(
    (
      field: string,
      before: string,
      onText: (text: string) => void,
      element?: HTMLTextAreaElement | null,
    ) => {
      const Ctor = speechRecognition();
      if (!Ctor) return;
      stopOther?.();
      release();
      const recognition = new Ctor();
      recognition.lang = SPEECH_LOCALE[language] ?? 'en-US';
      recognition.continuous = true;
      recognition.interimResults = true;
      const prefix = before.trimEnd();
      const glue = /\n$/.test(before) ? '\n' : ' ';
      const cumulative = /android/i.test(navigator.userAgent);
      const limit = element && element.maxLength > 0 ? element.maxLength : Infinity;
      const reveal = createReveal((heard) => {
        onText((prefix ? prefix + glue + heard : heard).slice(0, limit));
        // Keep the newest words in sight once the field shows them.
        if (element) window.setTimeout(() => (element.scrollTop = element.scrollHeight), 0);
      });
      recognition.onaudiostart = () => setReady(true);
      recognition.onresult = (event) => {
        // Every result again each time: the phrase being spoken changes until it is final.
        const heard = joinSpeech(
          Array.from(event.results, (result) => result[0]?.transcript ?? ''),
          cumulative,
        );
        if (!heard) return;
        setReady(true);
        reveal.push(heard);
      };
      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') onDenied();
      };
      recognition.onend = () => {
        reveal.finish();
        setListening((current) => (current === field ? null : current));
        if (recognitionRef.current === recognition) release();
      };
      recognitionRef.current = recognition;
      stopOther = abort;
      element?.addEventListener('input', abort);
      releaseRef.current = () => {
        reveal.cancel();
        element?.removeEventListener('input', abort);
        if (stopOther === abort) stopOther = null;
      };
      setReady(false);
      try {
        recognition.start();
        setListening(field);
      } catch {
        abort();
      }
    },
    [abort, language, onDenied, release],
  );

  return { supported, listening, ready, start, stop, abort };
}
