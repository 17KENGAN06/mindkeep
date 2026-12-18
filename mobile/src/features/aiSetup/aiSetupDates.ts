import type { AppLanguage } from '../../i18n';

const LOCALES: Record<AppLanguage, string> = {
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

/** "16 Dec" for a YYYY-MM-DD key (calendar date, no time zone shift). */
export function formatDayMonth(dateKey: string, language: AppLanguage): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;
  return new Intl.DateTimeFormat(LOCALES[language] ?? 'en-GB', { day: 'numeric', month: 'short' }).format(
    new Date(year, month - 1, day),
  );
}
