# MindKeep 1.2.0 (prepared 2026-12-22)

## Before the store builds
1. Look at the app on a real phone (diary, AI setup, reviews, first run with a new account).
2. Upload the site first: the privacy policy now covers the diary, AI setup text and voice input.
3. App Store Connect → App Privacy and Play → Data safety: the answers stay the same types (Health info, Other user content), now including the diary. See `store-listing.md`.
4. EAS `production` raises the iOS build number and the Android versionCode by itself. Play upload is manual (no Google service key in EAS).
5. After the Android build, compare supported devices with 1.0.9 (versionCode 21): 1.1.0 lost about 1000 models.

## What's New (App Store)

### English
- Diary: mark how your day felt in one tap, write a few lines and see the month and your energy over time.
- An evening reminder to fill in the diary, if you want one.
- AI setup is now one screen: pick ideas or write your own, check the plan, approve.
- Reviews have a new look with the 3 · 7 · 30 path.
- An easier start for new accounts.

### Русский
- Дневник: отметьте состояние дня одним нажатием, запишите пару строк и смотрите месяц и свою энергию.
- Вечернее напоминание заполнить дневник, если захотите.
- AI-настройка на одном экране: выберите идеи или напишите своё, проверьте план и одобрите.
- Повторения в новом дизайне с путём 3 · 7 · 30.
- Более простой старт для новых аккаунтов.

### Українська
- Щоденник: позначте стан дня одним дотиком, запишіть кілька рядків і дивіться місяць та свою енергію.
- Вечірнє нагадування заповнити щоденник, якщо захочете.
- AI-налаштування на одному екрані: оберіть ідеї або напишіть своє, перевірте план і схваліть.
- Повторення в новому дизайні зі шляхом 3 · 7 · 30.
- Простіший старт для нових акаунтів.

### Español
- Diario: marca cómo fue tu día con un toque, escribe unas líneas y mira el mes y tu energía.
- Un recordatorio por la noche para rellenar el diario, si lo quieres.
- La configuración con IA cabe en una pantalla: elige ideas o escribe las tuyas, revisa el plan y apruébalo.
- Repasos con nuevo diseño y el camino 3 · 7 · 30.
- Un comienzo más fácil para cuentas nuevas.

### Français
- Journal : notez l’état de votre journée en un geste, écrivez quelques lignes et suivez le mois et votre énergie.
- Un rappel le soir pour remplir le journal, si vous le souhaitez.
- La configuration par IA tient sur un écran : choisissez des idées ou écrivez les vôtres, vérifiez le plan, approuvez.
- Révisions : nouveau design avec le parcours 3 · 7 · 30.
- Un démarrage plus simple pour les nouveaux comptes.

### Deutsch
- Tagebuch: Halte mit einem Tippen fest, wie dein Tag war, schreib ein paar Zeilen und sieh Monat und Energie.
- Abends eine Erinnerung ans Tagebuch, wenn du möchtest.
- Die KI-Einrichtung passt auf einen Bildschirm: Ideen wählen oder selbst schreiben, Plan prüfen, bestätigen.
- Wiederholungen im neuen Design mit dem Weg 3 · 7 · 30.
- Ein leichterer Start für neue Konten.

### Italiano
- Diario: segna com’è andata la giornata con un tocco, scrivi due righe e guarda il mese e la tua energia.
- Un promemoria serale per compilare il diario, se lo vuoi.
- La configurazione con l’IA sta in una schermata: scegli idee o scrivi le tue, controlla il piano e approva.
- Ripassi con un nuovo design e il percorso 3 · 7 · 30.
- Un inizio più semplice per i nuovi account.

### Polski
- Dziennik: zaznacz stan dnia jednym dotknięciem, napisz kilka zdań i zobacz miesiąc oraz swoją energię.
- Wieczorne przypomnienie o dzienniku, jeśli chcesz.
- Konfiguracja AI na jednym ekranie: wybierz pomysły lub napisz własne, sprawdź plan i zatwierdź.
- Powtórki w nowym wyglądzie ze ścieżką 3 · 7 · 30.
- Łatwiejszy start dla nowych kont.

### Suomi
- Päiväkirja: merkitse päivän olotila yhdellä napautuksella, kirjoita muutama rivi ja seuraa kuukautta ja energiaasi.
- Iltamuistutus päiväkirjan täyttämisestä, jos haluat.
- Tekoälysuunnitelma yhdellä näytöllä: valitse ideoita tai kirjoita omasi, tarkista ja hyväksy.
- Kertaus uudessa asussa: polku 3 · 7 · 30.
- Helpompi alku uusille tileille.

## Google Play (all languages in one paste)

```
<en-US>
- Diary: mark how your day felt in one tap, write a few lines and see the month and your energy over time.
- An evening reminder to fill in the diary, if you want one.
- AI setup is now one screen: pick ideas or write your own, check the plan, approve.
- Reviews have a new look with the 3 · 7 · 30 path.
- An easier start for new accounts.
</en-US>
<ru-RU>
- Дневник: отметьте состояние дня одним нажатием, запишите пару строк и смотрите месяц и свою энергию.
- Вечернее напоминание заполнить дневник, если захотите.
- AI-настройка на одном экране: выберите идеи или напишите своё, проверьте план и одобрите.
- Повторения в новом дизайне с путём 3 · 7 · 30.
- Более простой старт для новых аккаунтов.
</ru-RU>
<uk>
- Щоденник: позначте стан дня одним дотиком, запишіть кілька рядків і дивіться місяць та свою енергію.
- Вечірнє нагадування заповнити щоденник, якщо захочете.
- AI-налаштування на одному екрані: оберіть ідеї або напишіть своє, перевірте план і схваліть.
- Повторення в новому дизайні зі шляхом 3 · 7 · 30.
- Простіший старт для нових акаунтів.
</uk>
<es-ES>
- Diario: marca cómo fue tu día con un toque, escribe unas líneas y mira el mes y tu energía.
- Un recordatorio por la noche para rellenar el diario, si lo quieres.
- La configuración con IA cabe en una pantalla: elige ideas o escribe las tuyas, revisa el plan y apruébalo.
- Repasos con nuevo diseño y el camino 3 · 7 · 30.
- Un comienzo más fácil para cuentas nuevas.
</es-ES>
<fr-FR>
- Journal : notez l’état de votre journée en un geste, écrivez quelques lignes et suivez le mois et votre énergie.
- Un rappel le soir pour remplir le journal, si vous le souhaitez.
- La configuration par IA tient sur un écran : choisissez des idées ou écrivez les vôtres, vérifiez le plan, approuvez.
- Révisions : nouveau design avec le parcours 3 · 7 · 30.
- Un démarrage plus simple pour les nouveaux comptes.
</fr-FR>
<de-DE>
- Tagebuch: Halte mit einem Tippen fest, wie dein Tag war, schreib ein paar Zeilen und sieh Monat und Energie.
- Abends eine Erinnerung ans Tagebuch, wenn du möchtest.
- Die KI-Einrichtung passt auf einen Bildschirm: Ideen wählen oder selbst schreiben, Plan prüfen, bestätigen.
- Wiederholungen im neuen Design mit dem Weg 3 · 7 · 30.
- Ein leichterer Start für neue Konten.
</de-DE>
<it-IT>
- Diario: segna com’è andata la giornata con un tocco, scrivi due righe e guarda il mese e la tua energia.
- Un promemoria serale per compilare il diario, se lo vuoi.
- La configurazione con l’IA sta in una schermata: scegli idee o scrivi le tue, controlla il piano e approva.
- Ripassi con un nuovo design e il percorso 3 · 7 · 30.
- Un inizio più semplice per i nuovi account.
</it-IT>
<pl-PL>
- Dziennik: zaznacz stan dnia jednym dotknięciem, napisz kilka zdań i zobacz miesiąc oraz swoją energię.
- Wieczorne przypomnienie o dzienniku, jeśli chcesz.
- Konfiguracja AI na jednym ekranie: wybierz pomysły lub napisz własne, sprawdź plan i zatwierdź.
- Powtórki w nowym wyglądzie ze ścieżką 3 · 7 · 30.
- Łatwiejszy start dla nowych kont.
</pl-PL>
<fi-FI>
- Päiväkirja: merkitse päivän olotila yhdellä napautuksella, kirjoita muutama rivi ja seuraa kuukautta ja energiaasi.
- Iltamuistutus päiväkirjan täyttämisestä, jos haluat.
- Tekoälysuunnitelma yhdellä näytöllä: valitse ideoita tai kirjoita omasi, tarkista ja hyväksy.
- Kertaus uudessa asussa: polku 3 · 7 · 30.
- Helpompi alku uusille tileille.
</fi-FI>
```
