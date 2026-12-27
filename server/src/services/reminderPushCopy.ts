import type { ComeBackDay } from '@/services/comeBack.js';
import type { AppLocale } from '@/services/emailCopy.js';

type Copy = { title: string; body: string };

/**
 * Texts of the notifications. They show on a locked screen, so nothing personal is in them.
 * Water and the diary have a few each: the same words every day stop being read.
 */
const water: Record<AppLocale, Copy[]> = {
  en: [
    { title: 'Time for some water', body: 'Drink a glass and mark it in one tap.' },
    { title: 'A glass of water?', body: 'A short break will do you good too.' },
    { title: 'Water break', body: 'A few sips, one tap, done.' },
    { title: 'Don’t forget to drink', body: 'One more glass towards today’s goal.' },
  ],
  ru: [
    { title: 'Пора попить воды', body: 'Выпей стакан и отметь его одним нажатием.' },
    { title: 'Стакан воды?', body: 'Заодно и небольшой перерыв.' },
    { title: 'Пауза на воду', body: 'Пара глотков, одно нажатие, готово.' },
    { title: 'Не забудь попить', body: 'Ещё один стакан к норме на сегодня.' },
  ],
  uk: [
    { title: 'Час попити води', body: 'Випий склянку й познач її одним натисканням.' },
    { title: 'Склянка води?', body: 'Заодно й невелика перерва.' },
    { title: 'Пауза на воду', body: 'Кілька ковтків, одне натискання, готово.' },
    { title: 'Не забудь попити', body: 'Ще одна склянка до норми на сьогодні.' },
  ],
  pl: [
    { title: 'Czas na wodę', body: 'Wypij szklankę i zaznacz ją jednym dotknięciem.' },
    { title: 'Szklanka wody?', body: 'Przy okazji krótka przerwa.' },
    { title: 'Przerwa na wodę', body: 'Kilka łyków, jedno dotknięcie, gotowe.' },
    { title: 'Pamiętaj o wodzie', body: 'Jeszcze jedna szklanka do dzisiejszego celu.' },
  ],
  de: [
    { title: 'Zeit für Wasser', body: 'Trink ein Glas und markiere es mit einem Tipp.' },
    { title: 'Ein Glas Wasser?', body: 'Eine kleine Pause tut auch gut.' },
    { title: 'Trinkpause', body: 'Ein paar Schlucke, ein Tipp, fertig.' },
    { title: 'Trinken nicht vergessen', body: 'Noch ein Glas für dein heutiges Ziel.' },
  ],
  fr: [
    { title: 'C’est l’heure de boire', body: 'Bois un verre d’eau et note-le d’un geste.' },
    { title: 'Un verre d’eau ?', body: 'Et une petite pause par la même occasion.' },
    { title: 'Pause eau', body: 'Quelques gorgées, un geste, c’est fait.' },
    { title: 'Pense à boire', body: 'Encore un verre vers l’objectif du jour.' },
  ],
  it: [
    { title: 'È ora di bere', body: 'Bevi un bicchiere d’acqua e segnalo con un tocco.' },
    { title: 'Un bicchiere d’acqua?', body: 'E intanto una piccola pausa.' },
    { title: 'Pausa acqua', body: 'Qualche sorso, un tocco, fatto.' },
    { title: 'Ricordati di bere', body: 'Un altro bicchiere verso l’obiettivo di oggi.' },
  ],
  es: [
    { title: 'Hora de beber agua', body: 'Bebe un vaso y márcalo con un toque.' },
    { title: '¿Un vaso de agua?', body: 'Y de paso, una pequeña pausa.' },
    { title: 'Pausa para el agua', body: 'Unos sorbos, un toque y listo.' },
    { title: 'No olvides beber', body: 'Un vaso más hacia el objetivo de hoy.' },
  ],
  fi: [
    { title: 'Aika juoda vettä', body: 'Juo lasillinen ja merkitse se yhdellä napautuksella.' },
    { title: 'Lasillinen vettä?', body: 'Samalla pieni tauko.' },
    { title: 'Vesitauko', body: 'Pari kulausta, yksi napautus, valmis.' },
    { title: 'Muista juoda', body: 'Vielä yksi lasillinen kohti päivän tavoitetta.' },
  ],
};

const diary: Record<AppLocale, Copy[]> = {
  en: [
    { title: 'How was your day?', body: 'Mark it in one tap or write a few words.' },
    { title: 'A minute for yourself', body: 'What will you remember from today?' },
    { title: 'What’s the weather inside?', body: 'One tap and the day is saved.' },
  ],
  ru: [
    { title: 'Как прошёл день?', body: 'Отметь одним нажатием или напиши пару слов.' },
    { title: 'Минутка для себя', body: 'Что запомнится из сегодняшнего дня?' },
    { title: 'Какая погода внутри?', body: 'Одно нажатие, и день сохранён.' },
  ],
  uk: [
    { title: 'Як минув день?', body: 'Познач одним натисканням або напиши кілька слів.' },
    { title: 'Хвилинка для себе', body: 'Що запам’ятається із сьогоднішнього дня?' },
    { title: 'Яка погода всередині?', body: 'Одне натискання, і день збережено.' },
  ],
  pl: [
    { title: 'Jak minął dzień?', body: 'Zaznacz jednym dotknięciem albo napisz kilka słów.' },
    { title: 'Minuta dla siebie', body: 'Co zapamiętasz z dzisiejszego dnia?' },
    { title: 'Jaka pogoda w środku?', body: 'Jedno dotknięcie i dzień zapisany.' },
  ],
  de: [
    { title: 'Wie war dein Tag?', body: 'Mit einem Tipp markieren oder ein paar Worte schreiben.' },
    { title: 'Eine Minute für dich', body: 'Was bleibt dir von heute in Erinnerung?' },
    { title: 'Wie ist das Wetter in dir?', body: 'Ein Tipp, und der Tag ist gespeichert.' },
  ],
  fr: [
    {
      title: 'Comment s’est passée ta journée ?',
      body: 'Note-la d’un geste ou écris quelques mots.',
    },
    { title: 'Une minute pour toi', body: 'Que retiendras-tu d’aujourd’hui ?' },
    { title: 'Quelle météo intérieure ?', body: 'Un geste, et ta journée est enregistrée.' },
  ],
  it: [
    { title: 'Com’è andata la giornata?', body: 'Segnala con un tocco o scrivi due parole.' },
    { title: 'Un minuto per te', body: 'Che cosa ricorderai di oggi?' },
    { title: 'Che tempo fa dentro di te?', body: 'Un tocco e la giornata è salvata.' },
  ],
  es: [
    { title: '¿Qué tal el día?', body: 'Márcalo con un toque o escribe unas palabras.' },
    { title: 'Un minuto para ti', body: '¿Qué recordarás de hoy?' },
    { title: '¿Qué tiempo hace por dentro?', body: 'Un toque y el día queda guardado.' },
  ],
  fi: [
    {
      title: 'Millainen päivä oli?',
      body: 'Merkitse yhdellä napautuksella tai kirjoita pari sanaa.',
    },
    { title: 'Hetki itsellesi', body: 'Mitä muistat tästä päivästä?' },
    { title: 'Millainen sää on sisälläsi?', body: 'Yksi napautus, ja päivä on tallessa.' },
  ],
};

const back: Record<AppLocale, Record<ComeBackDay, Copy>> = {
  en: {
    1: { title: 'Plan today?', body: 'Two minutes, and the day is in order.' },
    3: { title: 'Your plan is waiting', body: 'Start with one small thing.' },
    7: { title: 'A fresh week?', body: 'Pick one thing for today. That is enough.' },
    14: { title: 'Pick up where you left off', body: 'Everything is still in its place.' },
    30: {
      title: 'A clean start?',
      body: 'Come back whenever you like. We won’t remind you again.',
    },
  },
  ru: {
    1: { title: 'Спланируем день?', body: 'Две минуты, и всё по местам.' },
    3: { title: 'Твой план ждёт', body: 'Начни с одного маленького дела.' },
    7: { title: 'Начнём новую неделю?', body: 'Выбери одно дело на сегодня. Этого хватит.' },
    14: { title: 'Продолжим с того же места?', body: 'Все записи на месте.' },
    30: { title: 'Начнём с чистого листа?', body: 'Заходи, когда захочешь. Больше не напоминаем.' },
  },
  uk: {
    1: { title: 'Сплануємо день?', body: 'Дві хвилини, і все на своїх місцях.' },
    3: { title: 'Твій план чекає', body: 'Почни з однієї маленької справи.' },
    7: { title: 'Почнемо новий тиждень?', body: 'Обери одну справу на сьогодні. Цього досить.' },
    14: { title: 'Продовжимо з того ж місця?', body: 'Усі записи на місці.' },
    30: { title: 'Почнемо з чистого аркуша?', body: 'Заходь, коли захочеш. Більше не нагадуємо.' },
  },
  pl: {
    1: { title: 'Zaplanujemy dzień?', body: 'Dwie minuty i wszystko na swoim miejscu.' },
    3: { title: 'Twój plan czeka', body: 'Zacznij od jednej małej rzeczy.' },
    7: { title: 'Zaczynamy nowy tydzień?', body: 'Wybierz jedną rzecz na dziś. To wystarczy.' },
    14: { title: 'Wracamy do planu?', body: 'Wszystkie zapiski są na miejscu.' },
    30: { title: 'Zaczynamy od nowa?', body: 'Wróć, kiedy chcesz. Więcej nie przypominamy.' },
  },
  de: {
    1: { title: 'Den Tag planen?', body: 'Zwei Minuten, und alles hat seinen Platz.' },
    3: { title: 'Dein Plan wartet', body: 'Fang mit einer kleinen Sache an.' },
    7: {
      title: 'Neue Woche, neuer Anfang?',
      body: 'Such dir eine Sache für heute aus. Das reicht.',
    },
    14: { title: 'Dort weitermachen?', body: 'Alles ist noch an seinem Platz.' },
    30: {
      title: 'Ganz neu anfangen?',
      body: 'Komm zurück, wann du magst. Wir erinnern nicht mehr.',
    },
  },
  fr: {
    1: { title: 'On planifie la journée ?', body: 'Deux minutes, et tout est en ordre.' },
    3: { title: 'Ton plan t’attend', body: 'Commence par une petite chose.' },
    7: { title: 'Une nouvelle semaine ?', body: 'Choisis une chose pour aujourd’hui. Ça suffit.' },
    14: { title: 'On reprend où tu en étais ?', body: 'Tout est encore à sa place.' },
    30: { title: 'On repart à zéro ?', body: 'Reviens quand tu veux. C’est notre dernier rappel.' },
  },
  it: {
    1: { title: 'Pianifichiamo la giornata?', body: 'Due minuti e tutto è al suo posto.' },
    3: { title: 'Il tuo piano ti aspetta', body: 'Comincia da una piccola cosa.' },
    7: { title: 'Una nuova settimana?', body: 'Scegli una cosa per oggi. Basta così.' },
    14: { title: 'Riprendiamo da dove eri?', body: 'È ancora tutto al suo posto.' },
    30: { title: 'Ripartiamo da zero?', body: 'Torna quando vuoi. Non te lo ricorderemo più.' },
  },
  es: {
    1: { title: '¿Planeamos el día?', body: 'Dos minutos y todo en su sitio.' },
    3: { title: 'Tu plan te espera', body: 'Empieza por una cosa pequeña.' },
    7: { title: '¿Empezamos nueva semana?', body: 'Elige una cosa para hoy. Con eso basta.' },
    14: { title: '¿Seguimos donde lo dejaste?', body: 'Todo sigue en su sitio.' },
    30: { title: '¿Empezamos de cero?', body: 'Vuelve cuando quieras. No te avisaremos más.' },
  },
  fi: {
    1: { title: 'Suunnitellaanko päivä?', body: 'Kaksi minuuttia, ja kaikki on järjestyksessä.' },
    3: { title: 'Suunnitelmasi odottaa', body: 'Aloita yhdestä pienestä asiasta.' },
    7: { title: 'Uusi viikko, uusi alku?', body: 'Valitse yksi asia tälle päivälle. Se riittää.' },
    14: { title: 'Jatketaanko siitä mihin jäit?', body: 'Kaikki on yhä tallessa.' },
    30: { title: 'Aloitetaanko alusta?', body: 'Palaa milloin haluat. Emme muistuta enää.' },
  },
};

/** The text for the moment `key` ("YYYY-MM-DD HH:MM"): another one the next time. */
export function reminderPushCopy(kind: 'water' | 'diary', locale: AppLocale, key: string): Copy {
  const day = Math.round(Date.parse(`${key.slice(0, 10)}T12:00:00.000Z`) / 86_400_000) || 0;
  const texts = (kind === 'water' ? water : diary)[locale];
  const turn = kind === 'water' ? day + (Number(key.slice(11, 13)) || 0) : day;
  return texts[turn % texts.length]!;
}

export function comeBackCopy(day: ComeBackDay, locale: AppLocale): Copy {
  return back[locale][day];
}
