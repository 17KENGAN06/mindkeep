# MindKeep 1.0.9: paid trial instead of the automatic free Plus (prepared 2026-12-07)

## What changed
- **No more automatic Plus for new accounts.** Migration `20261207120000_drop_auto_trial_default` drops the database default on `User.trialEndsAt`. Accounts whose 14 days are still running keep Plus until their date; nothing is shown about it any more (web banner, app banners and the "14 days of Plus free" label are gone). The API still returns `trialActive` / `trialEndsAt` for older app builds.
- **The bigger Free plan stays** (`FREE_LIMITS`).
- **Paid trial, yearly plans only, 7 days, new subscribers only, card or store account up front.**
  - Web (Stripe Checkout): `trial_period_days: 7` for yearly prices when the Stripe customer never had a subscription and there is no App Store / Play subscription on record. Missing card at trial end → subscription cancelled. `/api/billing/status` gains `trialEligible` + `trialDays` (additive).
  - App (App Store / Google Play via RevenueCat): the Plans screen reads the intro offer from the store (iOS: eligibility check; Android: the free phase Play offers this account) and shows the badge, "7 days free, then €39.99 / year", the "Start 7-day free trial" button and the renewal and cancel terms (Apple 3.1.2). No offer configured → the screen looks as before.
- Website texts in 9 languages: Plans and home pricing (badge, line, button, consent tick), Terms §4 and Refund policy §1 now describe the trial instead of "There is no trial". Registration no longer promises free Plus.
- Also in this app build: the step tracker and the other changes since 1.0.8.

## Manual setup (not done by code)
1. **Stripe** → Settings → Billing → Subscriptions and emails: turn on the reminder email before a trial ends (card network rules for trials). Prices stay the same.
2. **App Store Connect** → Subscriptions → group → `cloud.mindkeep.app.plus.yearly` and `cloud.mindkeep.app.pro.yearly` → Introductory Offers → Free, 1 week, all countries, no end date.
3. **Play Console** → Subscriptions → both yearly products → base plan `yearly` → Add offer `free-trial-7d`, eligibility "Never had any subscription", phase Free trial 7 days → Activate.
4. Turn on 2 and 3 **when 1.0.9 is approved**, so the trial terms are shown on the Plans screen (older builds would only show them in the store sheet).
5. Release order: server (applies the migration) → website upload → app 1.0.9.

## What's New 1.0.9 (App Store and Google Play)

### English
```
- Yearly Plus and Pro now start with 7 days free for new subscribers. Cancel before the free days end and nothing is charged.
- Steps: phone steps and added steps in one place, the goal ticks itself.
```
### Русский
```
- Годовые Plus и Pro теперь начинаются с 7 бесплатных дней для новых подписчиков. Отмените до конца бесплатных дней, и ничего не спишется.
- Шаги: шаги с телефона и добавленные вручную в одном месте, цель отмечается сама.
```
### Українська
```
- Річні Plus і Pro тепер починаються з 7 безкоштовних днів для нових передплатників. Скасуйте до кінця безкоштовних днів, і нічого не спишеться.
- Кроки: кроки з телефона й додані вручну в одному місці, ціль позначається сама.
```
### Español
```
- Plus y Pro anuales empiezan ahora con 7 días gratis para nuevos suscriptores. Si cancelas antes de que acaben, no se cobra nada.
- Pasos: los pasos del teléfono y los añadidos en un solo lugar; la meta se marca sola.
```
### Français
```
- Plus et Pro à l’année commencent maintenant par 7 jours gratuits pour les nouveaux abonnés. Résilie avant la fin et rien n’est débité.
- Pas : les pas du téléphone et ceux ajoutés au même endroit, l’objectif se coche tout seul.
```
### Deutsch
```
- Plus und Pro im Jahresabo starten für Neukunden jetzt mit 7 Tagen gratis. Kündigst du vorher, wird nichts abgebucht.
- Schritte: Handy-Schritte und hinzugefügte Schritte an einem Ort, das Ziel hakt sich selbst ab.
```
### Italiano
```
- Plus e Pro annuali ora iniziano con 7 giorni gratis per i nuovi abbonati. Se annulli prima della fine, non paghi nulla.
- Passi: i passi del telefono e quelli aggiunti in un unico posto, l’obiettivo si spunta da solo.
```
### Polski
```
- Roczne Plus i Pro zaczynają się teraz od 7 dni za darmo dla nowych subskrybentów. Anuluj przed końcem, a nic nie zostanie pobrane.
- Kroki: kroki z telefonu i dodane ręcznie w jednym miejscu, cel zaznacza się sam.
```
### Suomi
```
- Vuositilaukset Plus ja Pro alkavat nyt uusille tilaajille 7 ilmaisella päivällä. Peru ennen niiden loppua, niin mitään ei veloiteta.
- Askeleet: puhelimen askeleet ja lisätyt askeleet samassa paikassa, tavoite merkitään itsestään.
```

## Store descriptions
In the "MINDKEEP PLUS AND PRO" block (`docs/app-store-descriptions.md`, `docs/play-listing.md`), after "MindKeep is free to use.", add once the store offers are live:
- en: Yearly plans start with a 7-day free trial for new subscribers.
- ru: Годовые планы начинаются с 7 бесплатных дней для новых подписчиков.
- Other languages: translate the same sentence. The 1.0.6 line about "Plus free for 14 days" must not be used any more.
