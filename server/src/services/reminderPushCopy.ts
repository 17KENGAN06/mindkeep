import type { AppLocale } from '@/services/emailCopy.js';

type Copy = { title: string; body: string };

const water: Record<AppLocale, Copy> = {
  en: { title: 'Time for some water', body: 'Drink a glass and mark it in one tap.' },
  ru: { title: 'Пора попить воды', body: 'Выпей стакан и отметь его одним нажатием.' },
  uk: { title: 'Час попити води', body: 'Випий склянку й познач її одним натисканням.' },
  pl: { title: 'Czas na wodę', body: 'Wypij szklankę i zaznacz ją jednym dotknięciem.' },
  de: { title: 'Zeit für Wasser', body: 'Trink ein Glas und markiere es mit einem Tipp.' },
  fr: { title: 'C’est l’heure de boire', body: 'Bois un verre d’eau et note-le d’un geste.' },
  it: { title: 'È ora di bere', body: 'Bevi un bicchiere d’acqua e segnalo con un tocco.' },
  es: { title: 'Hora de beber agua', body: 'Bebe un vaso y márcalo con un toque.' },
  fi: { title: 'Aika juoda vettä', body: 'Juo lasillinen ja merkitse se yhdellä napautuksella.' },
};

const diary: Record<AppLocale, Copy> = {
  en: { title: 'How was your day?', body: 'Mark it in one tap or write a few words.' },
  ru: { title: 'Как прошёл день?', body: 'Отметь одним нажатием или напиши пару слов.' },
  uk: { title: 'Як минув день?', body: 'Познач одним натисканням або напиши кілька слів.' },
  pl: { title: 'Jak minął dzień?', body: 'Zaznacz jednym dotknięciem albo napisz kilka słów.' },
  de: {
    title: 'Wie war dein Tag?',
    body: 'Mit einem Tipp markieren oder ein paar Worte schreiben.',
  },
  fr: {
    title: 'Comment s’est passée ta journée ?',
    body: 'Note-la d’un geste ou écris quelques mots.',
  },
  it: { title: 'Com’è andata la giornata?', body: 'Segnala con un tocco o scrivi due parole.' },
  es: { title: '¿Qué tal el día?', body: 'Márcalo con un toque o escribe unas palabras.' },
  fi: {
    title: 'Millainen päivä oli?',
    body: 'Merkitse yhdellä napautuksella tai kirjoita pari sanaa.',
  },
};

export function reminderPushCopy(kind: 'water' | 'diary', locale: AppLocale): Copy {
  return (kind === 'water' ? water : diary)[locale];
}
