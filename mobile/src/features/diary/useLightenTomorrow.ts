import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { dailyTasksApi } from '../../api/dailyTasks';
import type { DailyTask } from '../../types/dailyTask';
import { shiftDateKey } from '../../utils/date';

/** A light day: this share of the usual work, and never planned below an hour. */
const LIGHT_SHARE = 0.6;
const LIGHT_MIN_MINUTES = 60;
/** Without a norm yet, a light day is about three hours. */
const LIGHT_DEFAULT_MINUTES = 180;

export type LightenPlan = {
  tomorrow: string;
  target: string;
  move: DailyTask[];
  minutes: number;
  leftMinutes: number;
};

/** Which of tomorrow's open tasks to move: never important ones, the longest first. */
export function pickTasksToMove(tasks: DailyTask[], normMinutes: number | null) {
  const open = tasks.filter((task) => !task.completed);
  const goal = normMinutes ? Math.max(LIGHT_MIN_MINUTES, Math.round(normMinutes * LIGHT_SHARE)) : LIGHT_DEFAULT_MINUTES;
  let left = open.reduce((sum, task) => sum + task.minutes, 0);
  const move: DailyTask[] = [];
  const movable = open.filter((task) => !task.important).sort((a, b) => b.minutes - a.minutes);
  for (const task of movable) {
    if (left <= goal) break;
    move.push(task);
    left -= task.minutes;
  }
  return { move, leftMinutes: left };
}

/**
 * "Make tomorrow light": looks at tomorrow's tasks, proposes moving some to the day after, and
 * moves them only when the user confirms. Uses the ordinary task update (date change), so plan
 * limits and notifications follow the same rules as a drag on the task board.
 */
export function useLightenTomorrow(today: string, normMinutes: number | null) {
  const queryClient = useQueryClient();
  const [plan, setPlan] = useState<LightenPlan | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'nothing' | 'moving' | 'done' | 'error'>('idle');

  const prepare = async () => {
    setState('loading');
    try {
      const tomorrow = shiftDateKey(today, 1);
      const { tasks } = await dailyTasksApi.getDay(tomorrow);
      const { move, leftMinutes } = pickTasksToMove(tasks, normMinutes);
      if (move.length === 0) {
        setState('nothing');
        return;
      }
      setPlan({
        tomorrow,
        target: shiftDateKey(today, 2),
        move,
        minutes: move.reduce((sum, task) => sum + task.minutes, 0),
        leftMinutes,
      });
      setState('idle');
    } catch {
      setState('error');
    }
  };

  const apply = async () => {
    if (!plan) return;
    setState('moving');
    try {
      for (const task of plan.move) {
        await dailyTasksApi.update(task.id, { date: plan.target });
      }
      setPlan(null);
      setState('done');
    } catch {
      setState('error');
    } finally {
      void queryClient.invalidateQueries({ queryKey: ['daily-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['diary'] });
    }
  };

  return { plan, state, prepare, apply, cancel: () => setPlan(null) };
}
