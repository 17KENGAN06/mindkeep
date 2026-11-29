# App Store in-app events (prepared 2026-11-29)

Four events for App Store Connect → MindKeep → Distribution → In-App Events.
Images: `video/out/app-events/` (made with Remotion, `video/src/Events.tsx`):
- event card: `<event>-card-1920x1080.png`
- event details page: `<event>-page-1080x1920.png`

Apple limits: event name 30, short description 50, long description 120 characters.
Apple puts the badge, name and short description over the lower part of the image, so the images keep the bottom calm and contain no text.

Common settings for all four:
- Event availability: all users (both people who have the app and people who don't).
- Purpose: "Appropriate for all users".
- Priority: Normal. Use High only for the event you want shown first.
- Deep link: leave empty; the event opens the app.
- Primary language: English. Add Russian as a localization. Other languages fall back to English.

Apple rejects an event that is only an ad. Each event below is something people do in the app during those dates. Start publishing up to 14 days before the start date. An event can last at most 31 days.

---

## 1. December Habit Challenge

- Reference name: `december-habit-challenge-2026`
- Badge: **Challenge**
- Start and end: **2026-12-01 → 2026-12-31**
- Publish from: today
- Images: `habit-card-1920x1080.png`, `habit-page-1080x1920.png`

| | English | Русский |
|---|---|---|
| Name | December Habit Challenge | Привычка на весь декабрь |
| Short description | Mark one habit every day in December | Отмечай одну привычку каждый день |
| Long description | Pick one habit and tick it in the 30-day grid every day of December. Watch the streak grow and end the year strong. | Выбери одну привычку и отмечай её в сетке каждый день декабря. Смотри, как растёт серия, и закончи год сильно. |

## 2. 7-Day Water Challenge

- Reference name: `water-challenge-dec-2026`
- Badge: **Challenge**
- Start and end: **2026-12-08 → 2026-12-14**
- Images: `water-card-1920x1080.png`, `water-page-1080x1920.png`

| | English | Русский |
|---|---|---|
| Name | 7-Day Water Challenge | 7 дней с водой |
| Short description | Reach your water goal every day for a week | Выполняй норму воды каждый день недели |
| Long description | Set a daily glass goal and fill it every day for 7 days. Small sips, a clearer head and an easy habit to keep. | Задай дневную норму стаканов и выполняй её 7 дней подряд. Маленькие глотки, ясная голова и лёгкая привычка. |

## 3. Easier for Everyone (version 1.0.5)

- Reference name: `accessibility-update-1-0-5`
- Badge: **Major Update**
- Start and end: **2026-11-30 → 2026-12-13**
- Images: `access-card-1920x1080.png`, `access-page-1080x1920.png`

| | English | Русский |
|---|---|---|
| Name | Easier for Everyone | Удобнее для всех |
| Short description | Reduce Motion, VoiceOver and larger text | Уменьшение движения, VoiceOver, крупный шрифт |
| Long description | MindKeep now follows Reduce Motion, reads tasks and habits clearly with VoiceOver and grows with larger text. | MindKeep учитывает уменьшение движения, понятно читает задачи и привычки в VoiceOver и растёт с крупным шрифтом. |

## 4. New Year, New Plan

- Reference name: `new-year-plan-2027`
- Badge: **Special Event**
- Start and end: **2026-12-28 → 2027-01-10**
- Publish from: 2026-12-14 (14 days before)
- Images: `newyear-card-1920x1080.png`, `newyear-page-1080x1920.png`

| | English | Русский |
|---|---|---|
| Name | New Year, New Plan | Новый год, новый план |
| Short description | Plan your first week of 2027 in minutes | Спланируй первую неделю 2027 года |
| Long description | Write down your goals, plan the first week of January and start 2027 with a clear list of what matters. | Запиши цели, распланируй первую неделю января и начни 2027 год с ясным списком главного. |

---

Up to 15 approved events can exist at once and 10 can be shown on the product page. Apple reviews each event like an app update, usually within 24 hours.
