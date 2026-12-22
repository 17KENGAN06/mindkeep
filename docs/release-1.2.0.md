# MindKeep 1.2.0 (prepared 2026-12-22)

Release builds: iOS build 30, Android versionCode 28 (older 1.2.0 builds are superseded).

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
- Tasks and habits no longer mix: a habit appears only when you want to build one.
- An easier start for new accounts and a tidier Home on tablets.

### Русский
- Дневник: отметьте состояние дня одним нажатием, запишите пару строк и смотрите месяц и свою энергию.
- Вечернее напоминание заполнить дневник, если захотите.
- AI-настройка на одном экране: выберите идеи или напишите своё, проверьте план и одобрите.
- Повторения в новом дизайне с путём 3 · 7 · 30.
- Задачи и привычки больше не путаются: привычка появляется, только если вы хотите её выработать.
- Более простой старт для новых аккаунтов и аккуратная главная на планшетах.

### Українська
- Щоденник: позначте стан дня одним дотиком, запишіть кілька рядків і дивіться місяць та свою енергію.
- Вечірнє нагадування заповнити щоденник, якщо захочете.
- AI-налаштування на одному екрані: оберіть ідеї або напишіть своє, перевірте план і схваліть.
- Повторення в новому дизайні зі шляхом 3 · 7 · 30.
- Завдання і звички більше не плутаються: звичка з’являється, лише якщо ви хочете її виробити.
- Простіший старт для нових акаунтів і охайна головна на планшетах.

### Español
- Diario: marca cómo fue tu día con un toque, escribe unas líneas y mira el mes y tu energía.
- Un recordatorio por la noche para rellenar el diario, si lo quieres.
- La configuración con IA cabe en una pantalla: elige ideas o escribe las tuyas, revisa el plan y apruébalo.
- Repasos con nuevo diseño y el camino 3 · 7 · 30.
- Tareas y hábitos ya no se mezclan: un hábito aparece solo si quieres crearlo.
- Un comienzo más fácil y un inicio más ordenado en tabletas.

### Français
- Journal : notez l’état de votre journée en un geste, écrivez quelques lignes et suivez le mois et votre énergie.
- Un rappel le soir pour le journal, si vous le souhaitez.
- Configuration par IA sur un seul écran : choisissez des idées ou écrivez les vôtres, puis approuvez le plan.
- Révisions : nouveau design avec le parcours 3 · 7 · 30.
- Tâches et habitudes ne se mélangent plus : une habitude n’apparaît que si vous le voulez.
- Un démarrage plus simple et un accueil plus net sur tablette.

### Deutsch
- Tagebuch: Halte mit einem Tippen fest, wie dein Tag war, schreib ein paar Zeilen und sieh Monat und Energie.
- Abends eine Erinnerung ans Tagebuch, wenn du möchtest.
- Die KI-Einrichtung passt auf einen Bildschirm: Ideen wählen oder selbst schreiben, Plan prüfen, bestätigen.
- Wiederholungen im neuen Design: 3 · 7 · 30.
- Aufgaben und Gewohnheiten sind klar getrennt: Eine Gewohnheit entsteht nur, wenn du es willst.
- Leichterer Start und ein aufgeräumter Startbildschirm auf Tablets.

### Italiano
- Diario: segna com’è andata la giornata con un tocco, scrivi due righe e guarda il mese e la tua energia.
- Un promemoria serale per compilare il diario, se lo vuoi.
- La configurazione con l’IA sta in una schermata: scegli idee o scrivi le tue, controlla il piano e approva.
- Ripassi con un nuovo design e il percorso 3 · 7 · 30.
- Attività e abitudini non si mescolano più: un’abitudine appare solo se la vuoi.
- Un inizio più semplice e una Home più ordinata sui tablet.

### Polski
- Dziennik: zaznacz stan dnia jednym dotknięciem, napisz kilka zdań i zobacz miesiąc oraz swoją energię.
- Wieczorne przypomnienie o dzienniku, jeśli chcesz.
- Konfiguracja AI na jednym ekranie: wybierz pomysły lub napisz własne, sprawdź plan i zatwierdź.
- Powtórki w nowym wyglądzie ze ścieżką 3 · 7 · 30.
- Zadania i nawyki już się nie mieszają: nawyk pojawia się tylko, gdy chcesz go wyrobić.
- Łatwiejszy start i czytelniejszy ekran główny na tabletach.

### Suomi
- Päiväkirja: merkitse päivän olotila yhdellä napautuksella, kirjoita muutama rivi ja seuraa kuukautta ja energiaasi.
- Iltamuistutus päiväkirjan täyttämisestä, jos haluat.
- Tekoälysuunnitelma yhdellä näytöllä: valitse ideoita tai kirjoita omasi, tarkista ja hyväksy.
- Kertaus uudessa asussa: polku 3 · 7 · 30.
- Tehtävät ja tavat eivät enää sekoitu: tapa syntyy vain, kun haluat sen.
- Helpompi alku ja siistimpi aloitusnäkymä tableteilla.

## Google Play (all languages in one paste)

```
<en-US>
- Diary: mark how your day felt in one tap, write a few lines and see the month and your energy over time.
- An evening reminder to fill in the diary, if you want one.
- AI setup is now one screen: pick ideas or write your own, check the plan, approve.
- Reviews have a new look with the 3 · 7 · 30 path.
- Tasks and habits no longer mix: a habit appears only when you want to build one.
- An easier start for new accounts and a tidier Home on tablets.
</en-US>
<ru-RU>
- Дневник: отметьте состояние дня одним нажатием, запишите пару строк и смотрите месяц и свою энергию.
- Вечернее напоминание заполнить дневник, если захотите.
- AI-настройка на одном экране: выберите идеи или напишите своё, проверьте план и одобрите.
- Повторения в новом дизайне с путём 3 · 7 · 30.
- Задачи и привычки больше не путаются: привычка появляется, только если вы хотите её выработать.
- Более простой старт для новых аккаунтов и аккуратная главная на планшетах.
</ru-RU>
<uk>
- Щоденник: позначте стан дня одним дотиком, запишіть кілька рядків і дивіться місяць та свою енергію.
- Вечірнє нагадування заповнити щоденник, якщо захочете.
- AI-налаштування на одному екрані: оберіть ідеї або напишіть своє, перевірте план і схваліть.
- Повторення в новому дизайні зі шляхом 3 · 7 · 30.
- Завдання і звички більше не плутаються: звичка з’являється, лише якщо ви хочете її виробити.
- Простіший старт для нових акаунтів і охайна головна на планшетах.
</uk>
<es-ES>
- Diario: marca cómo fue tu día con un toque, escribe unas líneas y mira el mes y tu energía.
- Un recordatorio por la noche para rellenar el diario, si lo quieres.
- La configuración con IA cabe en una pantalla: elige ideas o escribe las tuyas, revisa el plan y apruébalo.
- Repasos con nuevo diseño y el camino 3 · 7 · 30.
- Tareas y hábitos ya no se mezclan: un hábito aparece solo si quieres crearlo.
- Un comienzo más fácil y un inicio más ordenado en tabletas.
</es-ES>
<fr-FR>
- Journal : notez l’état de votre journée en un geste, écrivez quelques lignes et suivez le mois et votre énergie.
- Un rappel le soir pour le journal, si vous le souhaitez.
- Configuration par IA sur un seul écran : choisissez des idées ou écrivez les vôtres, puis approuvez le plan.
- Révisions : nouveau design avec le parcours 3 · 7 · 30.
- Tâches et habitudes ne se mélangent plus : une habitude n’apparaît que si vous le voulez.
- Un démarrage plus simple et un accueil plus net sur tablette.
</fr-FR>
<de-DE>
- Tagebuch: Halte mit einem Tippen fest, wie dein Tag war, schreib ein paar Zeilen und sieh Monat und Energie.
- Abends eine Erinnerung ans Tagebuch, wenn du möchtest.
- Die KI-Einrichtung passt auf einen Bildschirm: Ideen wählen oder selbst schreiben, Plan prüfen, bestätigen.
- Wiederholungen im neuen Design: 3 · 7 · 30.
- Aufgaben und Gewohnheiten sind klar getrennt: Eine Gewohnheit entsteht nur, wenn du es willst.
- Leichterer Start und ein aufgeräumter Startbildschirm auf Tablets.
</de-DE>
<it-IT>
- Diario: segna com’è andata la giornata con un tocco, scrivi due righe e guarda il mese e la tua energia.
- Un promemoria serale per compilare il diario, se lo vuoi.
- La configurazione con l’IA sta in una schermata: scegli idee o scrivi le tue, controlla il piano e approva.
- Ripassi con un nuovo design e il percorso 3 · 7 · 30.
- Attività e abitudini non si mescolano più: un’abitudine appare solo se la vuoi.
- Un inizio più semplice e una Home più ordinata sui tablet.
</it-IT>
<pl-PL>
- Dziennik: zaznacz stan dnia jednym dotknięciem, napisz kilka zdań i zobacz miesiąc oraz swoją energię.
- Wieczorne przypomnienie o dzienniku, jeśli chcesz.
- Konfiguracja AI na jednym ekranie: wybierz pomysły lub napisz własne, sprawdź plan i zatwierdź.
- Powtórki w nowym wyglądzie ze ścieżką 3 · 7 · 30.
- Zadania i nawyki już się nie mieszają: nawyk pojawia się tylko, gdy chcesz go wyrobić.
- Łatwiejszy start i czytelniejszy ekran główny na tabletach.
</pl-PL>
<fi-FI>
- Päiväkirja: merkitse päivän olotila yhdellä napautuksella, kirjoita muutama rivi ja seuraa kuukautta ja energiaasi.
- Iltamuistutus päiväkirjan täyttämisestä, jos haluat.
- Tekoälysuunnitelma yhdellä näytöllä: valitse ideoita tai kirjoita omasi, tarkista ja hyväksy.
- Kertaus uudessa asussa: polku 3 · 7 · 30.
- Tehtävät ja tavat eivät enää sekoitu: tapa syntyy vain, kun haluat sen.
- Helpompi alku ja siistimpi aloitusnäkymä tableteilla.
</fi-FI>
```
