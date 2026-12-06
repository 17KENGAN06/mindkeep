# Store screenshots for MindKeep 1.0.4

Cards = a headline on top + a real phone screenshot in an iPhone frame (`src/card.html`, texts in `src/cards.json`).
Render: `node docs/store-assets/render-cards.mjs en,ru` → `out/app-store-6.9/`, `out/app-store-6.3/`, `out/google-play/` (all gitignored).
Upload 6.9" (1320×2868) to App Store Connect (6.3" is optional, Apple scales from 6.9"), `google-play/` (1080×1920) to Play Console.

## How to take the raw shots (iPhone)

1. Install the **TestFlight build with the new design** (1.0.4).
2. Sign in with a **separate screenshot account**, not your own and not `demo@mindkeep.cloud` (the App Review account must stay Free). Profile name: **Alex** (EN) / **Алекс** (RU). Plan: Pro, so the scan button looks active.
3. Dark theme. App language EN for the `en` set, then RU for the `ru` set (Account → language).
4. Fill in the demo data below (or sign in to the account on mindkeep.cloud in Claude's browser and let Claude enter it).
5. Take a screenshot (side button + volume up) of each screen, scrolled to the top. The status bar does not matter: the card draws a clean 9:41 bar over it.
6. Put the files on the PC as `docs/store-assets/raw/en/01-home.png … 07-notes.png` and `raw/ru/…` (same names). AirDrop/iCloud/email "Actual size" all work; PNG or JPG renamed to .png is fine if it is the full-size original.

| # | File | Screen | What must be visible |
|---|------|--------|----------------------|
| 1 | `01-home.png` | Home | greeting, four rings partly filled, the Now list with 2–3 reviews and tasks |
| 2 | `02-tasks.png` | Sections → Tasks (today) | 6–7 tasks with times, 2–3 ticked |
| 3 | `03-reviews.png` | Sections → Review | 4–5 materials due (day 3 / 7 / 30), one category colour each |
| 4 | `04-habits.png` | Sections → Habits | 4–5 habits with a filled grid for the last weeks |
| 5 | `05-nutrition.png` | Sections → Nutrition (today) | calorie ring ~60 %, macros, 3 meals, water and steps |
| 6 | `06-budget.png` | Sections → Budget | EUR and USD balances, 5–6 recent operations |
| 7 | `07-notes.png` | Sections → Notes | 4–5 notes with titles and a preview line |

## Demo data — English

**Tasks (today):** Morning run — 30 min ✓ · Read 20 pages — 25 min ✓ · Prepare the client presentation — 90 min · Team call — 30 min ✓ · Spanish lesson — 45 min · Buy groceries — 20 min · Plan tomorrow — 10 min

**Review materials** (learned 3, 7 or 30 days ago so they are due today):
Spanish: irregular verbs (Languages) · Photosynthesis summary (Biology) · JavaScript closures (Programming) · Chapter 4: market structures (Economics) · Guitar chords G, C, D (Music)

**Habits** (tick most days of the last 3–4 weeks, leave a few gaps): Drink 2 L of water · 10 000 steps · Read before bed · No phone after 22:00 · Meditate 10 min

**Nutrition (today):** goal 2 200 kcal. Breakfast: oatmeal with berries 380 kcal · Lunch: chicken salad with quinoa 520 kcal · Snack: Greek yogurt 150 kcal · Water 1.5 L · Steps 7 400

**Budget:** accounts EUR 1 240 and USD 320. Operations: Salary +2 400 EUR · Groceries −64.20 EUR · Coffee −3.80 EUR · Gym membership −39 EUR · Freelance +320 USD · Books −18.50 EUR

**Notes:** Trip to Lisbon — flights, hotel, places to visit · Book list 2027 · Gift ideas for Mia · Recipe: lentil soup · Ideas for the side project

## Демо-данные — русский

**Задачи (сегодня):** Утренняя пробежка — 30 мин ✓ · Прочитать 20 страниц — 25 мин ✓ · Подготовить презентацию для клиента — 90 мин · Созвон с командой — 30 мин ✓ · Урок испанского — 45 мин · Купить продукты — 20 мин · Спланировать завтра — 10 мин

**Материалы для повторения** (изучены 3, 7 или 30 дней назад, чтобы были на сегодня):
Испанский: неправильные глаголы (Языки) · Конспект: фотосинтез (Биология) · Замыкания в JavaScript (Программирование) · Глава 4: рыночные структуры (Экономика) · Аккорды G, C, D (Музыка)

**Привычки** (отметить большинство дней за 3–4 недели, оставить пару пропусков): Выпить 2 л воды · 10 000 шагов · Чтение перед сном · Без телефона после 22:00 · Медитация 10 мин

**Питание (сегодня):** цель 2 200 ккал. Завтрак: овсянка с ягодами 380 ккал · Обед: салат с курицей и киноа 520 ккал · Перекус: греческий йогурт 150 ккал · Вода 1,5 л · Шаги 7 400

**Бюджет:** счета EUR 1 240 и USD 320. Операции: Зарплата +2 400 EUR · Продукты −64,20 EUR · Кофе −3,80 EUR · Спортзал −39 EUR · Фриланс +320 USD · Книги −18,50 EUR

**Заметки:** Поездка в Лиссабон — билеты, отель, что посмотреть · Список книг на 2027 · Идеи подарков для Маши · Рецепт: чечевичный суп · Идеи для своего проекта

## iPad 13" set (required since 1.0.7, the first build with iPad support)

App Store Connect refuses an iPad-capable build without iPad screenshots, and they must be real iPad screenshots (stretched iPhone shots get rejected under 2.3.3).

1. Install the 1.0.7 TestFlight build **on an iPad** (any iPad works: 13" iPad Pro/Air give 2064×2752, 12.9" gives 2048×2732; both are accepted; smaller iPads are scaled by the frame anyway). Portrait, dark theme, same screenshot account and demo data as above.
2. Take the same 7 screens. On a 13" iPad in portrait Home, Sections and Notes already use the tablet layout (centred column, 3-column tiles, notes grid).
3. Put them in `raw/en/ipad/01-home.png … 07-notes.png` and `raw/ru/ipad/…` (same names as the phone set).
4. Render: `node docs/store-assets/render-cards.mjs en,ru ipad` → `out/app-store-ipad-13/<LANG>/NN.png` (2064×2752). Upload them under **iPad 13"** in App Store Connect (Apple scales them for smaller iPads).

## Rules

- No real names, emails, card numbers or personal tasks on the screenshots.
- Headlines must describe what the app really does (Apple 2.3.7 / Play metadata policy): the photo scan is Pro-only, the card says so.
- Change texts in `src/cards.json`, never inside the PNGs.

## Event-style set (2026-12, no app screenshots)

8 illustrated cards in the style of the in-app event art (dark stage, light cone, glass objects, mirror floor, the mint figure), each showing one real feature. Code: `video/src/StoreCards.tsx` (headlines in `STORE_CARDS`, words inside the art in `ART_TEXT`; languages en, ru, uk).
Render from `video/`: `node scripts/render-store-cards.mjs [filter]` (filter e.g. `iphone-uk`, `play-ru-03`). Output, sorted for upload:

- `video/out/store-upload/app-store/<en-US|ru|uk>/iphone-6.9/01-08.png` (1320×2868) → App Store Connect, iPhone 6.9"
- `video/out/store-upload/app-store/<en-US|ru|uk>/iphone-6.3/01-08.png` (1206×2622) → App Store Connect, "iPhone with Dynamic Island (medium display)" tab, 6.1–6.3" (the 6.9" card scaled down)
- `video/out/store-upload/app-store/<en-US|ru|uk>/ipad-13/01-08.png` (2064×2752) → App Store Connect, iPad 13"
- `video/out/store-upload/google-play/<en-US|ru-RU|uk>/phone/01-08.png` (1080×1920) → Play Console, phone screenshots
- `video/out/store-upload/google-play/<en-US|ru-RU|uk>/tablet/01-08.png` (2560×1440, landscape, `StoreCardWide`) → Play Console, 7" and 10" tablet screenshots (same files for both)
- `video/out/store-upload/google-play/<en-US|ru-RU|uk>/feature-graphic.png` (1024×500) → Play Console, feature graphic (`FeatureGraphic` in the same file; render with filter `store-feature`)
