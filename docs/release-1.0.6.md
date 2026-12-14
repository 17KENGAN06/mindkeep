# MindKeep 1.0.6: free Plus trial, bigger Free, simpler reviews (prepared 2026-11-29)

> **Superseded on 2026-12-07:** the automatic 14-day Plus is no longer given to new accounts. See docs/release-1.0.9.md. Do not reuse the 14-day texts below.


## What changed
- **Plus free for 14 days** for every account, without a card. New accounts get it at signup; every existing account got 14 days on the day the server update went live (migration `20261129120000_add_trial_ends_at`). After that the account stays on Free with all its data. The photo scan (Gemini) stays Pro only.
- **Much bigger Free plan:** tasks 300 per month (was 45), habits 7 (3), notes 100 (20), materials 100 (20), review categories 10 (3), budget operations 150 per month (25), budget categories 15 (5), meals 30 days (7), weight 90 days (30), devices 3 (2).
- **Reviews are simpler:** one "Add material" button, one list "To review now" (overdue first), short rows for upcoming with "Show all", a "How it works" card for new people. On the website the four sidebar entries are now one "Review" entry with tabs.
- **Quick thought in the app:** at the top of Notes and in the + menu, like on the website.

## Release order
1. Server to Railway (applies the migration; limits and the trial work at once, also in older app builds).
2. Website: `VITE_API_URL=https://api.mindkeep.cloud npm run build -w client`, copy `client/public/.htaccess` into `client/dist/`, upload `client/dist` to Hostinger.
3. App 1.0.6 (build 14): EAS build → TestFlight / internal testing → stores.

## What's New (App Store and Google Play)

### English
```
- Plus is free for 14 days, no card needed
- A much bigger Free plan: 300 tasks a month, 7 habits, 100 notes and more
- Reviews are simpler: one list of what to review now
- Save a quick thought from Notes or the + button
```

### Русский
```
- Plus бесплатно на 14 дней, без карты
- Free стал намного больше: 300 задач в месяц, 7 привычек, 100 заметок и не только
- Повторения стали проще: один список того, что повторить сейчас
- Быстрая мысль прямо из заметок или кнопки +
```

### Українська
```
- Plus безкоштовно на 14 днів, без картки
- Free став набагато більшим: 300 задач на місяць, 7 звичок, 100 нотаток і не тільки
- Повторення простіші: один список того, що повторити зараз
- Швидка думка просто з нотаток або кнопки +
```

### Español
```
- Plus gratis durante 14 días, sin tarjeta
- Un plan Free mucho más grande: 300 tareas al mes, 7 hábitos, 100 notas y más
- Repasos más simples: una lista de lo que toca repasar ahora
- Guarda una idea rápida desde Notas o el botón +
```

### Français
```
- Plus gratuit pendant 14 jours, sans carte
- Un plan Free bien plus grand : 300 tâches par mois, 7 habitudes, 100 notes et plus
- Des révisions plus simples : une seule liste de ce qu'il faut réviser maintenant
- Notez une pensée rapide depuis Notes ou le bouton +
```

### Deutsch
```
- Plus 14 Tage kostenlos, ohne Karte
- Viel mehr in Free: 300 Aufgaben im Monat, 7 Gewohnheiten, 100 Notizen und mehr
- Einfachere Wiederholungen: eine Liste mit allem, was jetzt dran ist
- Schnelle Gedanken direkt aus Notizen oder über +
```

### Italiano
```
- Plus gratis per 14 giorni, senza carta
- Un piano Free molto più ampio: 300 attività al mese, 7 abitudini, 100 note e altro
- Ripassi più semplici: un'unica lista di cosa ripassare ora
- Salva un pensiero veloce da Note o dal pulsante +
```

### Polski
```
- Plus za darmo przez 14 dni, bez karty
- Dużo większy plan Free: 300 zadań miesięcznie, 7 nawyków, 100 notatek i więcej
- Prostsze powtórki: jedna lista tego, co powtórzyć teraz
- Szybka myśl prosto z Notatek lub przycisku +
```

### Suomi
```
- Plus ilmaiseksi 14 päivää, ilman korttia
- Paljon isompi Free: 300 tehtävää kuussa, 7 tapaa, 100 muistiinpanoa ja enemmän
- Kertaus on yksinkertaisempaa: yksi lista siitä, mitä kerrata nyt
- Nopea ajatus suoraan Muistiinpanoista tai +-painikkeesta
```

## Store descriptions
Add this line to the "MINDKEEP PLUS AND PRO" block, after "MindKeep is free to use." (App Store 11 locales in `docs/app-store-descriptions.md`, Google Play 10 in `docs/play-listing.md`):

- en: Every new account gets Plus free for 14 days, no card needed.
- ru: Каждый новый аккаунт получает Plus бесплатно на 14 дней, без карты.
- uk: Кожен новий акаунт отримує Plus безкоштовно на 14 днів, без картки.
- es: Cada cuenta nueva recibe Plus gratis durante 14 días, sin tarjeta.
- fr: Chaque nouveau compte reçoit Plus gratuitement pendant 14 jours, sans carte.
- de: Jedes neue Konto bekommt Plus 14 Tage kostenlos, ohne Karte.
- it: Ogni nuovo account riceve Plus gratis per 14 giorni, senza carta.
- pl: Każde nowe konto dostaje Plus za darmo na 14 dni, bez karty.
- fi: Jokainen uusi tili saa Plusin ilmaiseksi 14 päiväksi, ilman korttia.

Apple 3.1.2: the free trial here is not a store introductory offer (no subscription starts, nothing renews), so no extra auto-renew wording is needed for it.
