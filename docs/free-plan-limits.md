# MindKeep — more generous Free plan (prepared 2026-11-28, to implement next session)

Goal: at this early stage, usage matters more than sales. Free should be enough to really live in the app every day. Plus and Pro stay for heavy users: no caps, full history, photo scan.

## Current Free limits

Source: `server/src/config/entitlements.ts`, `FREE_LIMITS`.

| Feature | Free now | In practice |
|---|---|---|
| Tasks | **45 per month** | ~1.5 tasks a day: runs out in the first week for anyone who plans their day |
| Habits | 3 | |
| Notes | 20 | |
| Review materials (active) | 20 | |
| Review categories | 3 | |
| Budget operations | 25 per month | under 1 a day |
| Budget categories | 5 | |
| Meal history | today + 7 days | |
| Weight chart | 30 days | |
| Signed-in devices | 2 | web + one phone; a second phone or tablet logs you out |
| Photo scan (food / receipt) | Pro only | costs money per scan (Gemini) |

Plus has no caps and full history. Pro is Plus plus the photo scan.

## Proposed Free limits

| Feature | Now | **Proposed** | Why |
|---|---|---|---|
| Tasks | 45 / month | **300 / month** (~10 a day) | Covers real daily planning. Only extreme users hit it. |
| Habits | 3 | **7** | A full routine: water, steps, reading, sport, sleep… |
| Notes | 20 | **100** | Notes are cheap. A small cap feels petty. |
| Review materials (active) | 20 | **100** | A semester of topics. |
| Review categories | 3 | **10** | One per subject. |
| Budget operations | 25 / month | **150 / month** (~5 a day) | Real everyday spending. |
| Budget categories | 5 | **15** | Standard category set plus a few custom ones. |
| Meal history | 7 days | **30 days** | A month of food diary. |
| Weight chart | 30 days | **90 days** | A visible trend. |
| Devices | 2 | **3** | Web + iPhone/Android + tablet. |
| Photo scan | Pro | **Pro** (unchanged) | Costs money per scan. |

Cost to the server is tiny. These are text rows in Postgres, and the only paid AI feature (scan) stays Pro.

What then sells Plus and Pro:
- no caps at all and full history (meals, weight);
- Pro: photo scan;
- the 7-day free trial on yearly plans (see `docs/free-trial-plan.md`).

Existing subscribers lose nothing.

Alternative if you want to be even more generous: **unlimited tasks on Free** and caps only on history and scan. The proposal above keeps a cap so the plan table still shows a difference.

## Where the numbers live

The counters and progress bars in the app are fine. They come from the server (`/api/billing` usage with `limit`, `PlanRemain`, `planLimit.ts` in both apps) and update automatically. **Only the texts contain hard-coded numbers.**

### Server
- `server/src/config/entitlements.ts` → `FREE_LIMITS`. This is the only enforcement point; the services read it.
- `server/src/entitlements.test.ts`: check tests that assume old numbers. Do not run DB tests (see memory); run only the pure ones.

### Web (`client/src/i18n/locales/*.json`, 9 locales)
- `home.pricing.freeCaps.study`, `.life`, `.body` (home page pricing)
- `plans.free.includes.1` (Plans page)
- `billing.limits.*` (9 keys: materials, reviewCategories, habits, notes, tasks, financeOperations, financeCategories, meals, sessions)
- `billing.mealsHint`
- `landing.pages.<slug>.plan` for all 7 feature pages (spaced-repetition, calorie-tracker, budget-tracker, daily-planner, habit-tracker, to-do-list, study-planner)
- `landing.pages.habit-tracker.description` («Free for up to 3 habits») and `landing.pages.to-do-list.description` («Free for 45 tasks a month»). These are SEO descriptions in the prerendered HTML, so the site needs a rebuild and upload to Hostinger.

### Mobile (`mobile/src/i18n/locales/*.json`, 9 locales)
- `billing.limits.*` (9 keys)
- `billing.store.limits.*` (9 keys, store builds)
- `billing.mealsHint`
- `home.pricing.freeCaps.*` (if shown in the app)

### Better: put the numbers in once
Change the texts to placeholders, for example `"Free includes {{limit}} tasks per month."`, and fill them:
- in the app, from the usage data the server already sends (`limit`);
- on static pages (home, plans, landings), from one shared constant per app (`client/src/config/planLimits.ts`, `mobile/src/config/planLimits.ts`) that mirrors `FREE_LIMITS`.

Next time a limit changes, only the server constant and the two client constants change, not 9×2 locale files. Old app builds keep their old texts until updated, but the server enforces the new limit anyway, so users only get more, never less.

### Store pages
App Store and Play descriptions only say «no caps» for Plus and give no Free numbers, so nothing to change. Optionally add «Free plan: up to 300 tasks a month, 7 habits, 100 notes» as a selling point in the 11 + 10 store descriptions.

## Order of work (next session)

1. Agree on the final numbers (table above or the «unlimited tasks» variant).
2. Change `FREE_LIMITS` on the server and deploy to Railway. The new limits apply to everyone immediately, including old app builds.
3. Texts: switch to `{{limit}}` placeholders and update the 9×2 locales. Rebuild the site and upload to Hostinger. Ship the app texts in the same 1.0.6 build as the free trial.
4. Optional: store descriptions and a «more free» line in What's New / an Instagram post.
