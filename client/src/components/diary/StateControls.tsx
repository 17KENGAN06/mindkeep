import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Moon, Plus, X } from 'lucide-react';
import {
  DIARY_TAG_MAX_LENGTH,
  DIARY_TAGS_MAX,
} from '@/features/diary/limits';
import { LOAD_KEYS, LOAD_LEVELS, PRESET_TAGS, isPresetTag, moodColor, moodSoft } from '@/features/diary/weather';

/** Energy as a five-bar battery, tinted with the day's weather colour. */
export function EnergyBars({
  value,
  mood,
  onChange,
}: {
  value: number | null;
  mood: number | null;
  onChange: (energy: number) => void;
}) {
  const { t } = useTranslation();
  const tint = mood ?? 4;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium text-ink">{t('diary.energy.label')}</span>
        <span className="text-xs text-muted tabular-nums">
          {value ? t('diary.energy.value', { value }) : t('diary.notMarked')}
        </span>
      </div>
      <div role="radiogroup" aria-label={t('diary.energy.label')} className="mt-2 flex gap-1.5">
        {[1, 2, 3, 4, 5].map((level) => {
          const filled = value !== null && level <= value;
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={value === level}
              aria-label={t('diary.energy.value', { value: level })}
              onClick={() => onChange(level)}
              className="h-7 flex-1 rounded-lg ring-1 ring-line transition-[background-color,transform] duration-200 hover:scale-y-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              style={{ backgroundColor: filled ? moodColor(tint) : moodSoft(tint, 6) }}
            />
          );
        })}
      </div>
    </div>
  );
}

/** How heavy the day felt: light, normal, a lot, too much. */
export function LoadPicker({ value, onChange }: { value: number | null; onChange: (load: number) => void }) {
  const { t } = useTranslation();
  return (
    <div>
      <span className="text-sm font-medium text-ink">{t('diary.load.label')}</span>
      <div role="radiogroup" aria-label={t('diary.load.label')} className="mt-2 grid grid-cols-4 gap-1 rounded-full bg-ink/[0.04] p-1">
        {LOAD_LEVELS.map((level) => {
          const active = value === level;
          return (
            <button
              key={level}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(level)}
              className={`min-h-9 truncate rounded-full px-2 text-xs font-semibold transition ${
                active
                  ? level === 4
                    ? 'bg-expense-soft text-expense'
                    : 'bg-brand-500 text-on-brand'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t(`diary.load.${LOAD_KEYS[level]}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Hours of sleep in half-hour steps. */
export function SleepStepper({ value, onChange }: { value: number | null; onChange: (hours: number | null) => void }) {
  const { t, i18n } = useTranslation();
  const step = (delta: number) => {
    const base = value ?? 7.5;
    const next = Math.min(24, Math.max(0, Math.round((base + (value === null ? 0 : delta)) * 2) / 2));
    onChange(next);
  };
  const stepButton =
    'inline-flex h-9 w-9 items-center justify-center rounded-full text-muted ring-1 ring-line transition hover:text-ink hover:ring-brand-400';
  return (
    <div>
      <span className="text-sm font-medium text-ink">{t('diary.sleep.label')}</span>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" className={stepButton} onClick={() => step(-0.5)} aria-label={t('diary.sleep.less')}>
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        <span className="inline-flex min-w-24 items-center justify-center gap-1.5 text-sm font-semibold text-ink tabular-nums">
          <Moon className="h-4 w-4 text-muted" aria-hidden />
          {value === null ? '—' : t('diary.sleep.hours', { value: value.toLocaleString(i18n.resolvedLanguage) })}
        </span>
        <button type="button" className={stepButton} onClick={() => step(0.5)} aria-label={t('diary.sleep.more')}>
          <Plus className="h-4 w-4" aria-hidden />
        </button>
        {value !== null ? (
          <button type="button" className="ml-1 text-xs text-muted hover:text-ink" onClick={() => onChange(null)}>
            {t('diary.clear')}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** "What affected the day": preset tags plus the user's own. */
export function TagPicker({ value, onChange }: { value: string[]; onChange: (tags: string[]) => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState('');
  const custom = value.filter((tag) => !isPresetTag(tag));
  const full = value.length >= DIARY_TAGS_MAX;

  const toggle = (tag: string) => {
    if (value.includes(tag)) onChange(value.filter((item) => item !== tag));
    else if (!full) onChange([...value, tag]);
  };

  const addCustom = (event: FormEvent) => {
    event.preventDefault();
    const tag = draft.trim().slice(0, DIARY_TAG_MAX_LENGTH);
    setDraft('');
    if (!tag || full || value.some((item) => item.toLocaleLowerCase() === tag.toLocaleLowerCase())) return;
    onChange([...value, tag]);
  };

  const chip = (active: boolean) =>
    `inline-flex min-h-8 items-center gap-1 rounded-full px-3 text-xs font-medium ring-1 transition ${
      active ? 'bg-brand-500/15 text-brand-500 ring-brand-500/40' : 'text-muted ring-line hover:text-ink'
    }`;

  return (
    <div>
      <span className="text-sm font-medium text-ink">{t('diary.tags.label')}</span>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {PRESET_TAGS.map((tag) => (
          <button key={tag} type="button" aria-pressed={value.includes(tag)} onClick={() => toggle(tag)} className={chip(value.includes(tag))}>
            {t(`diary.tags.${tag}`)}
          </button>
        ))}
        {custom.map((tag) => (
          <button key={tag} type="button" onClick={() => toggle(tag)} className={chip(true)} aria-label={t('diary.tags.remove', { tag })}>
            {tag}
            <X className="h-3 w-3" aria-hidden />
          </button>
        ))}
        <form onSubmit={addCustom} className="inline-flex">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={DIARY_TAG_MAX_LENGTH}
            disabled={full}
            placeholder={t('diary.tags.addPlaceholder')}
            aria-label={t('diary.tags.add')}
            className="min-h-8 w-32 rounded-full bg-transparent px-3 text-xs text-ink ring-1 ring-line outline-none placeholder:text-muted focus:ring-brand-400 disabled:opacity-50"
          />
        </form>
      </div>
    </div>
  );
}
