import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NotebookPen } from 'lucide-react';
import { DIARY_MAX_SHORT, DIARY_MAX_TEXT } from '@/features/diary/limits';
import { VoiceButton } from '@/features/speech/VoiceButton';
import type { DiaryDayPayload } from '@/types/diary';

type Fields = { text: string; wins: string; blockers: string; tomorrow: string };
type FieldKey = keyof Fields;

const PROMPTS: { key: Exclude<FieldKey, 'text'>; max: number }[] = [
  { key: 'wins', max: DIARY_MAX_SHORT },
  { key: 'blockers', max: DIARY_MAX_SHORT },
  { key: 'tomorrow', max: DIARY_MAX_SHORT },
];

const AUTOSAVE_MS = 1200;

/**
 * The day in the user's own words. Saves by itself a moment after typing stops and when a field
 * loses focus; the parent remounts it per day (key = date), so drafts never leak between days.
 */
export function DiaryWriting({
  date,
  initial,
  onSave,
  saving,
  failed,
}: {
  date: string;
  initial: Fields;
  onSave: (date: string, payload: DiaryDayPayload) => Promise<unknown>;
  saving: boolean;
  failed: boolean;
}) {
  const { t } = useTranslation();
  const [fields, setFields] = useState<Fields>(initial);
  const saved = useRef<Fields>(initial);
  const timer = useRef<number | undefined>(undefined);
  const [dirty, setDirty] = useState(false);

  const flush = (current: Fields) => {
    window.clearTimeout(timer.current);
    const changed: DiaryDayPayload = {};
    (Object.keys(current) as FieldKey[]).forEach((key) => {
      if (current[key] !== saved.current[key]) changed[key] = current[key];
    });
    if (Object.keys(changed).length === 0) {
      setDirty(false);
      return;
    }
    const before = saved.current;
    saved.current = { ...saved.current, ...changed };
    void onSave(date, changed)
      .then(() => setDirty(false))
      .catch(() => {
        // Not saved: keep the text and try again on the next change or blur.
        saved.current = before;
      });
  };

  const latest = useRef(fields);
  useEffect(() => {
    latest.current = fields;
  });
  // Save what is left when leaving the day or the page.
  useEffect(() => () => flush(latest.current), []); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (key: FieldKey, value: string) => {
    // From the latest text, not this render's: dictation keeps calling after the field has changed.
    const next = { ...latest.current, [key]: value };
    latest.current = next;
    setFields(next);
    setDirty(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => flush(next), AUTOSAVE_MS);
  };

  const status = failed
    ? t('diary.writing.failed')
    : saving || dirty
      ? t('diary.writing.saving')
      : t('diary.writing.saved');

  const area =
    'w-full resize-y rounded-2xl border border-line bg-transparent px-4 py-3 text-sm leading-relaxed text-ink outline-none transition placeholder:text-muted/70 focus:border-brand-400 focus:ring-2 focus:ring-brand-200/40';

  return (
    <section className="dash-card rounded-3xl bg-panel p-4 shadow-sm ring-1 ring-line sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="dash-title">
          <NotebookPen className="h-5 w-5 shrink-0 text-brand-500" aria-hidden />
          {t('diary.writing.title')}
        </h2>
        <span className={`text-xs ${failed ? 'text-red-500' : 'text-muted'}`} role="status" aria-live="polite">
          {status}
        </span>
      </div>
      <div data-voice-field>
      <textarea
        value={fields.text}
        maxLength={DIARY_MAX_TEXT}
        onChange={(event) => change('text', event.target.value)}
        onBlur={() => flush(fields)}
        placeholder={t('diary.writing.placeholder')}
        aria-label={t('diary.writing.title')}
        className={`${area} mt-4 min-h-40`}
      />
      <VoiceButton getText={() => latest.current.text} onText={(text) => change('text', text)} />
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {PROMPTS.map(({ key, max }) => (
          <label key={key} className="block min-w-0">
            <span className="text-xs font-medium text-muted">{t(`diary.writing.${key}`)}</span>
            <textarea
              value={fields[key]}
              maxLength={max}
              onChange={(event) => change(key, event.target.value)}
              onBlur={() => flush(fields)}
              placeholder={t(`diary.writing.${key}Placeholder`)}
              className={`${area} mt-1.5 min-h-24`}
            />
          </label>
        ))}
      </div>
    </section>
  );
}
