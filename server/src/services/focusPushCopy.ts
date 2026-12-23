import type { AppLocale } from '@/services/emailCopy.js';

export type FocusSignal = 'rest' | 'next' | 'back' | 'timeUp' | 'finished';

const titles: Record<AppLocale, Record<FocusSignal, string>> = {
  en: {
    rest: 'Part done. Time to rest',
    next: 'Part done. On to the next one',
    back: 'Rest is over. Shall we continue?',
    timeUp: 'Time is up',
    finished: 'Task done',
  },
  ru: {
    rest: 'Часть готова. Пора отдохнуть',
    next: 'Часть готова. Дальше следующая',
    back: 'Отдых закончился. Продолжим?',
    timeUp: 'Время вышло',
    finished: 'Задача готова',
  },
  uk: {
    rest: 'Частину завершено. Час відпочити',
    next: 'Частину завершено. Далі наступна',
    back: 'Відпочинок закінчився. Продовжимо?',
    timeUp: 'Час вийшов',
    finished: 'Завдання виконано',
  },
  pl: {
    rest: 'Część gotowa. Czas na przerwę',
    next: 'Część gotowa. Teraz następna',
    back: 'Koniec przerwy. Wracamy?',
    timeUp: 'Czas minął',
    finished: 'Zadanie gotowe',
  },
  de: {
    rest: 'Teil fertig. Zeit für eine Pause',
    next: 'Teil fertig. Weiter mit dem nächsten',
    back: 'Pause vorbei. Weiter geht’s?',
    timeUp: 'Die Zeit ist um',
    finished: 'Aufgabe erledigt',
  },
  fr: {
    rest: 'Partie terminée. C’est l’heure de la pause',
    next: 'Partie terminée. On passe à la suivante',
    back: 'La pause est finie. On continue ?',
    timeUp: 'Le temps est écoulé',
    finished: 'Tâche terminée',
  },
  it: {
    rest: 'Parte finita. È ora di una pausa',
    next: 'Parte finita. Si passa alla prossima',
    back: 'La pausa è finita. Continuiamo?',
    timeUp: 'Tempo scaduto',
    finished: 'Attività completata',
  },
  es: {
    rest: 'Parte terminada. Toca descansar',
    next: 'Parte terminada. Ahora la siguiente',
    back: 'Se acabó el descanso. ¿Seguimos?',
    timeUp: 'Se acabó el tiempo',
    finished: 'Tarea terminada',
  },
  fi: {
    rest: 'Osa valmis. Tauon aika',
    next: 'Osa valmis. Seuraava alkaa',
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
