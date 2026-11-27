# MindKeep — App Store search optimisation (ASO), 2026-11-27

Plan for the App Store search fields of MindKeep (Apple ID 6821462960). Google Play and the website come later.

## What the App Store searches

Apple builds search only from three fields of each localization:
- **Name** (30 characters) — the strongest field.
- **Subtitle** (30 characters).
- **Keywords** (100 characters, comma separated).

The description and promotional text are not searched. Words from these three fields are combined into phrases, so a word should appear once per localization. Plurals and repeats only waste space.

Each storefront also searches several localizations, not just one. From Apple's localization table:

| Storefront | Localizations searched |
|---|---|
| United States | English (US) + Arabic, Chinese (Simpl./Trad.), French, Korean, Portuguese (Brazil), **Russian**, **Spanish (Mexico)**, Vietnamese |
| United Kingdom | English (UK) |
| Canada | English (Canada) + French (Canada) |
| Australia | English (Australia) + English (UK) |
| Ukraine | English (UK) + **Russian** + **Ukrainian** |
| Russia | Russian + English (UK) + Ukrainian |
| Finland / Poland | English (UK) + Finnish / Polish |
| Germany / France / Italy / Spain | own language + English (UK) |
| Mexico | Spanish (Mexico) + English (UK) |

## What is live now

- **Only one localization (English):**
  - Name: "MindKeep: Planner & Habits".
  - Subtitle: "Daily Tasks, Calories & Budget".
  - The Russian, Ukrainian and French pages show the English text.

  So the app uses about 160 of the characters it could use. The app itself speaks 9 languages, but the store page does not.
- **Search position:** MindKeep is not in the top 10 for any main term in the US (checked with the public iTunes Search API). Even for "mindkeep" it is #6, because other apps are also called MindKeep.
- **Ratings:** none, and the app never asks for a rating.
- **EU:** iOS is not available in EU countries yet ("Pricing and Availability" — see the release notes in memory). German, French (France), Italian, Polish, Finnish and Spanish (Spain) pages help only after the EU is switched on.

## Competition (top 10 results, US, number of ratings)

- **Too strong for a new app now.** These terms are held by apps with 50k–2M ratings:
  - "daily planner", "habit tracker", "to do list", "calorie counter", "budget tracker", "water tracker", "routine tracker".

  Keep these words for combinations, but don't expect to rank for the bare term soon.
- **Weak, so a real chance.** The top 10 has apps with 0–100 ratings, often just a keyword stuck to a brand:
  - "life organizer", "life planner" (after the top 3), "all in one planner", "spaced repetition", "study planner", "study reminder", "revision planner", "forgetting curve", "calm planner", "minimalist planner", "habit calendar", "personal organizer", "productivity planner", "remember what you learn".
- **Ukraine, Poland and Finland.** In Russian, Ukrainian, Polish and Finnish searches most leaders have English-only pages with 10–4,000 ratings. A real localized page there is a big advantage.

## Strategy

1. Keep the brand "MindKeep" first in the name.
2. In the English name and subtitle, cover "planner, habits, life organizer, habit tracker". The keyword field then carries the long tail: study, spaced repetition, routine, calorie, budget…
3. Add every language the app already speaks, with its own name, subtitle and keywords.
4. Optional, US only: use the extra localizations the US store also searches (Portuguese (Brazil), Korean, Vietnamese) for more English keywords. People in Brazil, Korea and Vietnam see the English page today anyway.
5. Ratings. Ranking for strong terms depends on ratings, so the app needs a native rating prompt (`expo-store-review`, at a good moment: e.g. after 5 ticked days). This is a code change and needs a new build; not part of this text change.

Name, subtitle and keywords change only with a **new app version** sent to review. Send them with the next build (1.0.5). Promotional text can be changed at any time.

## Paste-ready metadata

All fields are checked: name and subtitle ≤ 30 characters, keywords ≤ 100, no spaces after commas, and no keyword repeats a word from its own name or subtitle.

### English (U.S.) — primary
- Name: `MindKeep: Planner & Habits`
- Subtitle: `Life Organizer & Habit Tracker`
- Keywords: `daily,todo,to do,list,task,routine,schedule,spaced,repetition,study,review,calorie,budget,water,goal`

### English (U.K.) — new; searched in the UK, Australia, all of the EU, Ukraine and Mexico
- Name: `MindKeep: Habits & Day Planner`. App Store Connect refused the US name here; this variant adds "day planner" for the UK.
- Subtitle: `Life Organiser & Habit Tracker`
- Keywords: `daily,todo,to do,list,task,routine,spaced,repetition,study,revision,calorie,budget,water,note,goal`

### Russian — new; searched in the US, Ukraine and Russia
- Name: `MindKeep: ежедневник, привычки`
- Subtitle: `Планер дня и трекер задач`
- Keywords: `дела,список,органайзер,рутина,распорядок,повторение,учеба,калории,бюджет,расходы,вода,заметки,цели`

### Ukrainian — new; Ukraine and Russia
- Name: `MindKeep: планер і звички`
- Subtitle: `Щоденник, задачі та нотатки`
- Keywords: `трекер,планувальник,справи,список,органайзер,рутина,повторення,навчання,калорії,бюджет,витрати,вода`

### Spanish (Mexico) — new; Mexico and the US
- Name: `MindKeep: Agenda y Hábitos`
- Subtitle: `Planeador, pendientes y rutina`
- Keywords: `planner,diario,lista,tareas,tracker,organizador,estudio,repaso,calorías,agua,presupuesto,gastos`

### French — new; the US, France (after EU)
- Name: `MindKeep: Agenda & Habitudes`
- Subtitle: `Liste de tâches et planning`
- Keywords: `planner,planificateur,suivi,tracker,routine,todo,révision,mémoriser,calories,eau,dépenses,objectifs`

### German — new (after EU)
- Name: `MindKeep: Tagesplaner & To-do`
- Subtitle: `Gewohnheiten, Notizen, Budget`
- Keywords: `habit,tracker,planer,aufgaben,liste,routine,lernen,wiederholung,kalorien,wasser,ausgaben,organizer`

### Spanish (Spain) — new (after EU)
- Name: `MindKeep: Agenda y Hábitos`
- Subtitle: `Planificador, tareas y rutina`
- Keywords: `planner,lista,pendientes,tracker,organizador,estudio,repaso,calorías,agua,presupuesto,gastos,metas`

### Italian — new (after EU)
- Name: `MindKeep: Agenda e Abitudini`
- Subtitle: `Planner, attività e routine`
- Keywords: `diario,lista,cose da fare,todo,tracker,organizer,studio,ripasso,calorie,acqua,budget,spese,obiettivi`

### Polish — new (after EU)
- Name: `MindKeep: Planer i nawyki`
- Subtitle: `Lista zadań, cele i budżet`
- Keywords: `tracker,nawyk,terminarz,organizer,rutyna,todo,powtórki,nauka,kalorie,woda,wydatki,notatki,planner`

### Finnish — new (after EU)
- Name: `MindKeep: Päivyri ja tavat`
- Subtitle: `Tehtävät, rutiinit ja budjetti`
- Keywords: `suunnittelija,tehtävälista,habit,tracker,planner,todo,kertaus,opiskelu,kalorit,vesi,kulut,tavoitteet`

### Optional: extra English keywords for the US store

These pages stay in English, so the description can be the English one.

| Localization | Subtitle | Keywords |
|---|---|---|
| Portuguese (Brazil) | `Daily Planner & To Do List` | `weekly,monthly,checklist,reminder,streak,self care,wellness,productivity,focus,agenda,simple,minimal` |
| Korean | `Study Planner & Spaced Review` | `exam,revision,learning,memory,student,school,homework,lesson,course,language,vocabulary,retention` |
| Vietnamese | `Calorie, Water & Budget Log` | `diet,macro,protein,step,weight,fitness,health,hydration,spending,expense,money,finance,food,meal` |

Name for all three: `MindKeep: Planner & Habits`.

Risk: Apple reviewers rarely object to this, and it is widely used. But it is not "real" localization: Brazilian, Korean and Vietnamese users will see English. That is exactly what they see today.

## Still needed for each new localization

- A description (4000) and screenshots. Screenshots fall back to the primary ones if not uploaded.
- English and Russian descriptions exist in `docs/store-listing.md`. The other 7 languages need translations of the same text.

## Order of work

1. Next version (1.0.5):
   - update the English (US) fields;
   - add English (UK), Russian, Ukrainian, Spanish (Mexico) and French.

   These give results right away (US, UK, Australia, Ukraine, Mexico, Canada).
2. Same version: the optional Portuguese (Brazil), Korean and Vietnamese pages.
3. When the EU is switched on: German, Spanish (Spain), Italian, Polish, Finnish.
4. In the app: a native rating prompt.
5. After 2–4 weeks: check positions again, swap words that bring nothing.
