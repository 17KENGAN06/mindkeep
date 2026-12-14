# MindKeep — free trial plan (prepared 2026-11-28, to implement in the next session)

> **Status 2026-12-07:** implemented in code (Stripe yearly trial, Plans screen intro offer, texts). Store offers still to be turned on by hand, see docs/release-1.0.9.md.


## Recommendation

- **Trial length: 7 days free.**
  - Long enough to try every section over one full week of planning (tasks, habits, the first day-3 review, food, budget).
  - Short enough that the person still remembers the app when the trial ends.
  - 7 days is also the most common trial for productivity and habit apps. Longer trials (14 or 30 days) usually convert worse here, because the free plan already lets people use the app indefinitely.
- **Which plans: the yearly plans only, Plus yearly and Pro yearly.** Monthly plans stay without a trial.
  - This steers people to the yearly price, which is about 33% cheaper for them and better for retention.
  - It keeps the offer simple: «7 days free, then €39.99 / €69.99 a year».
  - Optional later test: a 3-day trial on monthly.
- **Who gets it: new subscribers only.** Each store allows one introductory offer per person per subscription group (Apple) or per app (Google), and the stores enforce this themselves.
- **Same on the web (Stripe), with a card required.** A trial without a card converts much worse and invites abuse.

Prices for reference, from App Store Connect and Play, FI tier:

| Plan | Monthly | Yearly | Yearly after trial |
|---|---|---|---|
| Plus | €4.99 | €39.99 | 7 days free → €39.99 |
| Pro | €7.99 | €69.99 | 7 days free → €69.99 |

## What already works (checked in code)

- **Server, App Store / Play (RevenueCat):**
  - `server/src/services/revenuecat.service.ts` picks the active subscription by `expires_date` and the grace period.
  - During a trial, RevenueCat reports an active subscription whose `expires_date` is the trial end, so the user gets Plus/Pro without code changes.
  - Cancelling during the trial sets `willRenew=false`, and access ends at `expires_date`.
- **Server, web (Stripe):** `server/src/services/billing.service.ts` already counts the status `trialing` as an active plan (`PRO_STATUSES`).
- **Database:** no migration is needed. `StoreSubscription` (`expiresAt`, `willRenew`) and the Stripe fields cover trials.

## Store setup (done in the consoles, no code)

### App Store Connect
1. MindKeep → **Subscriptions** → group (22572826) → **Plus yearly** (`cloud.mindkeep.app.plus.yearly`) → **Subscription Prices** → **Introductory Offers** → «+»:
   - countries: all;
   - start: today, end: none;
   - type: **Free**, duration: **1 week**.
2. Repeat for **Pro yearly** (`cloud.mindkeep.app.pro.yearly`).
3. Introductory offers go live immediately for released subscriptions. No new app version is needed for the offer itself. The app version is needed only for the trial wording on the Plans screen (see «Code changes»).

### Google Play Console
1. Monetize → Products → **Subscriptions** → `cloud.mindkeep.app.plus.yearly` → base plan `yearly` → **Add offer**:
   - offer ID `free-trial-7d`;
   - eligibility: **New customer acquisition → Never had any subscription**;
   - phase: **Free trial, 7 days**;
   - tag: `trial`;
   - then **Activate**.
2. Repeat for `cloud.mindkeep.app.pro.yearly`.

### RevenueCat
- No new products are needed. RevenueCat reads the intro offers from the stores.
- Check that the offering `default` packages still point at the yearly products, and on Play at `…:yearly` with offers enabled. RevenueCat picks the best eligible offer by default.

### Stripe (web)
- Code change: add `trial_period_days: 7` to `subscription_data` for **yearly prices only**, in `server/src/services/billing.service.ts`, checkout around line 381.
- Only for customers who never had a subscription: check `user.stripeSubscriptionId` / past subscriptions before adding the trial.
- Use `payment_method_collection: 'always'` (the default for subscription mode).
- The webhook already handles `customer.subscription.created/updated` with `status: trialing`.

## Code changes (next session)

| Where | Change |
|---|---|
| `mobile/src/features/billing/purchases.ts` | Read `product.introPrice` for each package. On iOS, call `Purchases.checkTrialOrIntroductoryPriceEligibility([...productIds])`. On Android, the free phase comes in `subscriptionOptions` / `defaultOption.freePhase`. Return `{ trialDays, eligible }` with each offer. |
| `mobile/src/screens/PlansScreen.tsx` | On the yearly cards, show a badge «7 days free» and the line «Free for 7 days, then €39.99 / year. Cancel anytime in Settings». Show it only when `eligible`. Button text «Start free trial» instead of «Subscribe». |
| `client/src/pages/PlansPage.tsx` | Same badge and line for yearly. Button «Start 7-day free trial». |
| `server/src/services/billing.service.ts` | `trial_period_days: 7` for yearly prices and first-time customers (see Stripe). |
| `server/src/services/billing.service.ts` (optional) | Event `customer.subscription.trial_will_end`, 3 days before. Stripe can email the customer itself (Settings → Billing → Customer emails), so no code is required. |
| i18n | New strings in **9 locales in both apps**: `iap.trialBadge` («7 days free»), `iap.trialLine` («Free for {{days}} days, then {{price}} / year»), `iap.startTrial` («Start free trial»), `iap.trialTerms` (auto-renew text). Web: `plans.trial*` in 9 locales. |
| Store texts | Add one line to the «MINDKEEP PLUS AND PRO» block of the App Store and Play descriptions (11 + 10 languages, `docs/app-store-descriptions.md`, `docs/play-listing.md`): «Yearly plans start with a 7-day free trial for new subscribers.» |

Apple Guideline 3.1.2 requires that the Plans screen clearly shows the trial length, the price after the trial, that it renews automatically, and how to cancel. The existing restore and terms block stays.

## Testing

- **iOS:** Sandbox tester in TestFlight. Sandbox «1 week» lasts **3 minutes**, so trial → paid → renewal can be seen quickly. Check that the server gives Plus/Pro during the trial and keeps it after renewal, and that cancelling during the trial removes it at the end.
- **Android:** a license tester in the internal track. Play test trials are also shortened (minutes).
- **Web:** Stripe test mode locally (`localhost`) with test card 4242…; a trial subscription shows `trialing`.
- Release: a new app build (1.0.6) only for the Plans screen texts. The trial itself works from the moment the offers are active in the stores.

## What to measure (2–4 weeks after launch)

- Trial starts and the share of trial → paid. Benchmark for productivity apps is about 30–50% on yearly with a card up front. Check RevenueCat → Charts → «Trial conversion» and Stripe.
- The yearly / monthly split before and after.
- Refunds and cancellations on day 6–7.

## Order of work (next session)

1. Turn on the offers in App Store Connect and Play Console, about 10 minutes in the browser.
2. Code: `purchases.ts` + `PlansScreen.tsx` + web `PlansPage.tsx` + Stripe `trial_period_days` + i18n (9×2 locales).
3. Test in sandbox (iOS, Android, Stripe test).
4. Build 1.0.6 → TestFlight / internal → stores. Update the store descriptions with the trial line.
