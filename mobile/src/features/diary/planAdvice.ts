import type { AiSetupTask } from '../../types/aiSetup';
import type { DiaryPatterns } from '../../types/diary';

/** A day planned this much above the usual day (and never under two hours) is too full. */
const FULL_SHARE = 1.25;
const FULL_MIN_MINUTES = 120;
/** At most this many low-energy weekdays get advice, so the plan is not buried in tips. */
const MAX_LOW_DAYS = 2;

export type PlanMove = { index: number; title: string; from: number; to: number };

export type PlanAdvice =
  | { id: string; kind: 'lowEnergy'; weekday: number; energy: number; usualEnergy: number; moves: PlanMove[] }
  | { id: string; kind: 'fullDay'; weekday: number; minutes: number; normMinutes: number; moves: PlanMove[] };

/** Minutes the weekly rules put on each weekday (index 0 = Monday); tasks on dates are left out. */
export function weekdayMinutes(tasks: AiSetupTask[]): number[] {
  const load = [0, 0, 0, 0, 0, 0, 0];
  for (const task of tasks) {
    if (task.dates.length > 0) continue;
    for (let day = 1; day <= 7; day += 1) {
      if (task.everyDay || task.weekdays.includes(day)) load[day - 1]! += task.minutes;
    }
  }
  return load;
}

/** Tasks on weekly rules that include this weekday (every-day and dated tasks stay as they are). */
function movableOn(tasks: AiSetupTask[], weekday: number) {
  return tasks
    .map((task, index) => ({ task, index }))
    .filter(({ task }) => task.dates.length === 0 && !task.everyDay && task.weekdays.includes(weekday));
}

/** Days ordered by distance from `weekday`: the next day first, then the day before, and so on. */
function nearest(weekday: number): number[] {
  const order: number[] = [];
  for (let step = 1; step <= 3; step += 1) {
    order.push(((weekday - 1 + step) % 7) + 1, ((weekday - 1 - step + 7) % 7) + 1);
  }
  return order;
}

/**
 * Calm, optional changes to an AI plan, from the user's own diary: move tasks off weekdays that
 * usually have less energy, and off a day planned well above the usual day. Nothing is applied
 * here; the planner shows each one with "Apply" and "Keep as is". Empty before the diary has
 * enough check-ins.
 */
export function buildPlanAdvice(
  tasks: AiSetupTask[],
  patterns: DiaryPatterns | undefined,
  normMinutes: number | null,
): PlanAdvice[] {
  if (!patterns?.ready) return [];
  const low = new Set(patterns.lowEnergyWeekdays);
  const advice: PlanAdvice[] = [];

  for (const weekday of patterns.lowEnergyWeekdays.slice(0, MAX_LOW_DAYS)) {
    const load = weekdayMinutes(tasks);
    const moves: PlanMove[] = [];
    for (const { task, index } of movableOn(tasks, weekday)) {
      const options = nearest(weekday).filter((day) => !low.has(day) && !task.weekdays.includes(day));
      // The least busy of the nearby days, so moved tasks do not pile up on one day.
      const to = [...options].sort((a, b) => load[a - 1]! - load[b - 1]!)[0];
      if (!to) continue;
      load[to - 1]! += task.minutes;
      moves.push({ index, title: task.title, from: weekday, to });
    }
    const day = patterns.weekdays[weekday - 1];
    if (moves.length > 0 && day?.energy != null && patterns.usualEnergy != null) {
      advice.push({
        id: `low-${weekday}`,
        kind: 'lowEnergy',
        weekday,
        energy: day.energy,
        usualEnergy: patterns.usualEnergy,
        moves,
      });
    }
  }

  if (normMinutes) {
    const load = weekdayMinutes(tasks);
    const limit = Math.max(FULL_MIN_MINUTES, normMinutes * FULL_SHARE);
    const fullest = load
      .map((minutes, i) => ({ weekday: i + 1, minutes }))
      .filter((day) => day.minutes > limit && !advice.some((item) => item.weekday === day.weekday))
      .sort((a, b) => b.minutes - a.minutes)[0];
    if (fullest) {
      const moves: PlanMove[] = [];
      let left = fullest.minutes;
      const candidates = movableOn(tasks, fullest.weekday).sort((a, b) => b.task.minutes - a.task.minutes);
      for (const { task, index } of candidates) {
        if (left <= normMinutes) break;
        const to = [1, 2, 3, 4, 5, 6, 7]
          .filter((day) => day !== fullest.weekday && !low.has(day) && !task.weekdays.includes(day))
          .sort((a, b) => load[a - 1]! - load[b - 1]!)[0];
        if (!to || load[to - 1]! + task.minutes > limit) continue;
        load[to - 1]! += task.minutes;
        left -= task.minutes;
        moves.push({ index, title: task.title, from: fullest.weekday, to });
      }
      if (moves.length > 0) {
        advice.push({
          id: `full-${fullest.weekday}`,
          kind: 'fullDay',
          weekday: fullest.weekday,
          minutes: fullest.minutes,
          normMinutes,
          moves,
        });
      }
    }
  }
  return advice;
}

/** The plan's tasks with the advice's moves made. */
export function applyPlanAdvice(tasks: AiSetupTask[], advice: PlanAdvice): AiSetupTask[] {
  return tasks.map((task, index) => {
    const move = advice.moves.find((item) => item.index === index);
    if (!move || !task.weekdays.includes(move.from)) return task;
    const weekdays = [...new Set(task.weekdays.map((day) => (day === move.from ? move.to : day)))].sort();
    return { ...task, weekdays };
  });
}
