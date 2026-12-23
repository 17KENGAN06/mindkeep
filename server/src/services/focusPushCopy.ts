import type { AppLocale } from '@/services/emailCopy.js';

export type FocusSignal = 'rest' | 'back' | 'timeUp' | 'finished';

const titles: Record<AppLocale, Record<FocusSignal, string>> = {
  en: {
    rest: 'Part done. Rest for 5 minutes',
    back: 'Rest is over. Shall we continue?',
    timeUp: 'Time is up',
    finished: 'Task done',
  },
  ru: {
    rest: 'Часть готова. Отдохни 5 минут',
    back: 'Отдых закончился. Продолжим?',
    timeUp: 'Время вышло',
    finished: 'Задача готова',
  },
  uk: {
    rest: 'Частину завершено. Відпочинь 5 хвилин',
    back: 'Відпочинок закінчився. Продовжимо?',
    timeUp: 'Час вийшов',
    finished: 'Завдання виконано',
  },
  pl: {
    rest: 'Część gotowa. Odpocznij 5 minut',
    back: 'Koniec przerwy. Wracamy?',
    timeUp: 'Czas minął',
    finished: 'Zadanie gotowe',
  },
  de: {
    rest: 'Teil fertig. 5 Minuten Pause',
    back: 'Pause vorbei. Weiter geht’s?',
    timeUp: 'Die Zeit ist um',
    finished: 'Aufgabe erledigt',
  },
  fr: {
    rest: 'Partie terminée. 5 minutes de pause',
    back: 'La pause est finie. On continue ?',
    timeUp: 'Le temps est écoulé',
    finished: 'Tâche terminée',
  },
  it: {
    rest: 'Parte finita. Riposa 5 minuti',
    back: 'La pausa è finita. Continuiamo?',
    timeUp: 'Tempo scaduto',
    finished: 'Attività completata',
  },
  es: {
    rest: 'Parte terminada. Descansa 5 minutos',
    back: 'Se acabó el descanso. ¿Seguimos?',
    timeUp: 'Se acabó el tiempo',
    finished: 'Tarea terminada',
  },
  fi: {
    rest: 'Osa valmis. Lepää 5 minuuttia',
    back: 'Tauko on ohi. Jatketaanko?',
    timeUp: 'Aika on täynnä',
    finished: 'Tehtävä valmis',
  },
};

export function focusPushCopy(
  kind: FocusSignal,
  locale: AppLocale,
  task: string,
): { title: string; body: string } {
  return { title: titles[locale][kind], body: task };
}
