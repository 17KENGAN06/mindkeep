/**
 * Diary insights, pure (no database): the personal load norm, the overload signal and the
 * week summaries. Inputs are day facts built from the diary and the day summaries.
 */

export type DayFact = {
  date: string;
  /** Minutes of task work done that day (split tasks count their done parts). */
  minutes: number;
  minutesPlanned: number;
  tasksDone: number;
  goalsDone: number;
  goalsTotal: number;
  mood: number | null;
  energy: number | null;
  load: number | null;
};

/** Days behind the norm (four weeks). */
export const NORM_WINDOW_DAYS = 28;
/** Fewer working days than this and there is no norm yet. */
export const NORM_MIN_DAYS = 5;
/** A day counts as heavy above this share of the norm… */
export const HEAVY_SHARE = 1.25;
/** …and never below this many minutes, so a light norm does not flag ordinary days. */
export const HEAVY_MIN_MINUTES = 120;
/** Heavy days in a row before the signal shows. */
export const OVERLOAD_STREAK = 3;
/** Energy this much below the usual level counts as a drop. */
export const ENERGY_DROP = 0.5;

function shiftKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

/** ISO weekday, 1 = Monday … 7 = Sunday. */
function isoWeekday(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  const day = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return day === 0 ? 7 : day;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function average(values: number[]): number | null {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function round1(value: number | null): number | null {
  return value === null ? null : Math.round(value * 10) / 10;
}

/** Usual minutes of work on a working day: the median of the four weeks before `date`. */
export function loadNorm(facts: Map<string, DayFact>, date: string): number | null {
  const worked: number[] = [];
  for (let i = 1; i <= NORM_WINDOW_DAYS; i += 1) {
    const fact = facts.get(shiftKey(date, -i));
    if (fact && fact.minutes > 0) worked.push(fact.minutes);
  }
  return worked.length >= NORM_MIN_DAYS ? Math.round(median(worked)) : null;
}

export function isHeavyDay(fact: DayFact | undefined, norm: number | null): boolean {
  if (!fact) return false;
  if ((fact.load ?? 0) >= 3) return true;
  return norm !== null && fact.minutes >= Math.max(HEAVY_MIN_MINUTES, norm * HEAVY_SHARE);
}

export type OverloadSignal = {
  /** 'tired': heavy days and the energy went down; 'heavy': heavy days, energy not marked. */
  kind: 'tired' | 'heavy';
  streak: number;
  from: string;
  to: string;
  minutes: number;
  tasksDone: number;
  normMinutes: number | null;
  /** How much above the norm the streak ran, in percent (null without a norm). */
  percentAbove: number | null;
  energyUsual: number | null;
  energyNow: number | null;
};

/**
 * Heavy days in a row ending today (or yesterday, while today is still light) and, when energy
 * is marked, energy below its usual level. Calm weeks return null.
 */
export function overloadSignal(facts: Map<string, DayFact>, date: string): OverloadSignal | null {
  const norm = loadNorm(facts, date);
  const end = isHeavyDay(facts.get(date), norm) ? date : shiftKey(date, -1);
  const streakDays: DayFact[] = [];
  for (let key = end; isHeavyDay(facts.get(key), norm); key = shiftKey(key, -1)) {
    streakDays.unshift(facts.get(key)!);
    if (streakDays.length > 60) break;
  }
  if (streakDays.length < OVERLOAD_STREAK) return null;

  const from = streakDays[0]!.date;
  const usual: number[] = [];
  for (let i = 1; i <= 14; i += 1) {
    const energy = facts.get(shiftKey(from, -i))?.energy;
    if (energy != null) usual.push(energy);
  }
  const recent = streakDays.map((day) => day.energy).filter((energy): energy is number => energy != null);
  const energyUsual = average(usual);
  const energyNow = average(recent.slice(-2));
  const lastEnergy = recent.at(-1);

  let kind: OverloadSignal['kind'];
  if (energyNow === null) kind = 'heavy';
  else if (
    (energyUsual !== null && energyNow <= energyUsual - ENERGY_DROP) ||
    (lastEnergy !== undefined && lastEnergy <= 2)
  )
    kind = 'tired';
  else return null; // Worked a lot but feels fine: no alarm.

  const minutes = streakDays.reduce((sum, day) => sum + day.minutes, 0);
  return {
    kind,
    streak: streakDays.length,
    from,
    to: streakDays.at(-1)!.date,
    minutes,
    tasksDone: streakDays.reduce((sum, day) => sum + day.tasksDone, 0),
    normMinutes: norm,
    percentAbove: norm ? Math.round(((minutes / streakDays.length) / norm - 1) * 100) : null,
    energyUsual: round1(energyUsual),
    energyNow: round1(energyNow),
  };
}

export type WeekStats = {
  from: string;
  to: string;
  goalsDone: number;
  goalsTotal: number;
  tasksDone: number;
  minutes: number;
  marked: number;
  moodAvg: number | null;
  energyAvg: number | null;
  /** Days per weather state, index 0 = storm … 4 = sunny. */
  moods: number[];
  /** The day with the largest share of goals closed. */
  bestDay: string | null;
};

export function weekStats(facts: Map<string, DayFact>, from: string): WeekStats {
  const days = Array.from({ length: 7 }, (_, i) => facts.get(shiftKey(from, i))).filter(
    (fact): fact is DayFact => Boolean(fact),
  );
  const moods = [0, 0, 0, 0, 0];
  days.forEach((day) => {
    if (day.mood) moods[day.mood - 1]! += 1;
  });
  let bestDay: DayFact | null = null;
  for (const day of days) {
    if (day.goalsTotal === 0 || day.goalsDone === 0) continue;
    const share = day.goalsDone / day.goalsTotal;
    const bestShare = bestDay ? bestDay.goalsDone / bestDay.goalsTotal : -1;
    if (share > bestShare || (share === bestShare && day.goalsDone > bestDay!.goalsDone)) bestDay = day;
  }
  return {
    from,
    to: shiftKey(from, 6),
    goalsDone: days.reduce((sum, day) => sum + day.goalsDone, 0),
    goalsTotal: days.reduce((sum, day) => sum + day.goalsTotal, 0),
    tasksDone: days.reduce((sum, day) => sum + day.tasksDone, 0),
    minutes: days.reduce((sum, day) => sum + day.minutes, 0),
    marked: days.filter((day) => day.mood !== null).length,
    moodAvg: round1(average(days.map((day) => day.mood).filter((v): v is number => v !== null))),
    energyAvg: round1(average(days.map((day) => day.energy).filter((v): v is number => v !== null))),
    moods,
    bestDay: bestDay?.date ?? null,
  };
}

/** Monday of the week before the one `date` is in. */
export function lastWeekStart(date: string): string {
  return shiftKey(date, -(isoWeekday(date) - 1) - 7);
}

/** Days the insights read: six weeks up to `date` (four for the norm, two weeks before them). */
export const INSIGHTS_SPAN_DAYS = 42;

export function insightsFrom(date: string): string {
  return shiftKey(date, -(INSIGHTS_SPAN_DAYS - 1));
}

export function buildInsights(facts: Map<string, DayFact>, date: string, marks: DiaryMark[] = []) {
  const lastWeek = lastWeekStart(date);
  const chart: DayFact[] = [];
  for (let i = NORM_WINDOW_DAYS - 1; i >= 0; i -= 1) {
    const key = shiftKey(date, -i);
    chart.push(
      facts.get(key) ?? {
        date: key,
        minutes: 0,
        minutesPlanned: 0,
        tasksDone: 0,
        goalsDone: 0,
        goalsTotal: 0,
        mood: null,
        energy: null,
        load: null,
      },
    );
  }
  const overload = overloadSignal(facts, date);
  const patterns = weekdayPatterns(marks);
  return {
    date,
    normMinutes: loadNorm(facts, date),
    days: chart,
    overload,
    patterns,
    todayHint: todayHint(facts, date, patterns, overload),
    weeks: {
      last: weekStats(facts, lastWeek),
      previous: weekStats(facts, shiftKey(lastWeek, -7)),
    },
    checkins: [...facts.values()].filter((fact) => fact.mood !== null).length,
  };
}

/* ---------- Patterns (phase 3): what the diary says about weekdays ---------- */

/** Days the patterns read (13 weeks). */
export const PATTERN_DAYS = 91;
/** Advice and hints only after this many check-ins, so a few random days do not count. */
export const PATTERN_MIN_CHECKINS = 14;
/** A weekday needs this many marked days before it says anything. */
export const PATTERN_MIN_SAMPLES = 3;
/** A weekday this much below the usual energy is a low-energy day. */
export const LOW_WEEKDAY_GAP = 0.6;
/** A weekday this much above the usual weather is a good day. */
export const GOOD_WEEKDAY_GAP = 0.4;

export type DiaryMark = { date: string; mood: number | null; energy: number | null };

export type WeekdayPattern = {
  /** 1 = Monday … 7 = Sunday. */
  weekday: number;
  energy: number | null;
  mood: number | null;
  samples: number;
};

export type DiaryPatterns = {
  checkins: number;
  /** True from PATTERN_MIN_CHECKINS on: only then are advice and hints shown. */
  ready: boolean;
  usualEnergy: number | null;
  usualMood: number | null;
  weekdays: WeekdayPattern[];
  /** Weekdays with clearly less energy than usual, the lowest first. */
  lowEnergyWeekdays: number[];
  /** The weekday with clearly the best weather, if there is one. */
  bestWeekday: number | null;
};

export function weekdayPatterns(marks: DiaryMark[]): DiaryPatterns {
  const marked = marks.filter((mark) => mark.mood !== null || mark.energy !== null);
  const energies = marked.map((mark) => mark.energy).filter((v): v is number => v !== null);
  const moods = marked.map((mark) => mark.mood).filter((v): v is number => v !== null);
  const usualEnergy = average(energies);
  const usualMood = average(moods);

  const weekdays: WeekdayPattern[] = Array.from({ length: 7 }, (_, i) => {
    const day = marked.filter((mark) => isoWeekday(mark.date) === i + 1);
    const dayEnergy = day.map((mark) => mark.energy).filter((v): v is number => v !== null);
    const dayMood = day.map((mark) => mark.mood).filter((v): v is number => v !== null);
    return {
      weekday: i + 1,
      energy: round1(average(dayEnergy)),
      mood: round1(average(dayMood)),
      samples: day.length,
    };
  });

  const lowEnergyWeekdays =
    usualEnergy === null
      ? []
      : weekdays
          .filter(
            (day) =>
              day.samples >= PATTERN_MIN_SAMPLES &&
              day.energy !== null &&
              day.energy <= usualEnergy - LOW_WEEKDAY_GAP,
          )
          .sort((a, b) => a.energy! - b.energy!)
          .map((day) => day.weekday);

  let bestWeekday: number | null = null;
  if (usualMood !== null) {
    const best = weekdays
      .filter((day) => day.samples >= PATTERN_MIN_SAMPLES && day.mood !== null)
      .sort((a, b) => b.mood! - a.mood!)[0];
    if (best && best.mood! >= usualMood + GOOD_WEEKDAY_GAP) bestWeekday = best.weekday;
  }

  const checkins = marked.length;
  return {
    checkins,
    ready: checkins >= PATTERN_MIN_CHECKINS,
    usualEnergy: round1(usualEnergy),
    usualMood: round1(usualMood),
    weekdays,
    lowEnergyWeekdays,
    bestWeekday,
  };
}

export type TodayHint =
  | { kind: 'afterHeavy'; minutes: number; normMinutes: number | null }
  | { kind: 'lowEnergyDay'; weekday: number; energy: number; usualEnergy: number }
  | { kind: 'goodDay'; weekday: number };

/**
 * One calm hint for today, from the diary only: after a heavy day, on a weekday that usually has
 * less energy, or on the usual best day. None while the overload card is shown or before the
 * diary has enough check-ins.
 */
export function todayHint(
  facts: Map<string, DayFact>,
  date: string,
  patterns: DiaryPatterns,
  overload: OverloadSignal | null,
): TodayHint | null {
  if (overload || !patterns.ready) return null;
  const norm = loadNorm(facts, date);
  const yesterday = facts.get(shiftKey(date, -1));
  if (isHeavyDay(yesterday, norm)) {
    return { kind: 'afterHeavy', minutes: yesterday!.minutes, normMinutes: norm };
  }
  const weekday = isoWeekday(date);
  if (patterns.lowEnergyWeekdays.includes(weekday)) {
    const day = patterns.weekdays[weekday - 1]!;
    return { kind: 'lowEnergyDay', weekday, energy: day.energy!, usualEnergy: patterns.usualEnergy! };
  }
  if (patterns.bestWeekday === weekday) return { kind: 'goodDay', weekday };
  return null;
}

export function patternsFrom(date: string): string {
  return shiftKey(date, -(PATTERN_DAYS - 1));
}
