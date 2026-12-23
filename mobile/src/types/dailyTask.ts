export type DailyTask = {
  createdAt?: string;
  id: string;
  title: string;
  minutes: number;
  date: string;
  completed: boolean;
  completedAt?: string | null;
  note: string;
  splitCount?: number;
  splitDone?: number;
  important?: boolean;
  /** Real work by the timer, rests not counted. */
  spentSeconds?: number;
  partSeconds?: number[];
};

export type DailyTaskDayResponse = {
  date: string;
  tasks: DailyTask[];
  totals?: {
    total: number;
    completed: number;
    pending: number;
    minutes: number;
    minutesDone: number;
  };
};

export type DailyTaskDaySummary = {
  date: string;
  total: number;
  overdue: number;
  pending: number;
  completed: number;
  minutes: number;
  minutesDone: number;
  important?: number;
};

export type DailyTaskMonthSummary = {
  month: number;
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  minutes: number;
  minutesDone: number;
};

export type DailyTaskPeriodResponse = {
  period: {
    view: 'month' | 'year';
    year: number;
    month: number | null;
    from?: string;
    to?: string;
  };
  totals?: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    minutes: number;
    minutesDone: number;
  };
  days: DailyTaskDaySummary[];
  byMonth?: DailyTaskMonthSummary[];
  tasks: DailyTask[];
};

export type CreateDailyTaskPayload = {
  title: string;
  minutes: number;
  date: string;
  note?: string;
};

export type UpdateDailyTaskPayload = {
  /** Another day (YYYY-MM-DD): the task moves there. */
  date?: string;
  title?: string;
  minutes?: number;
  note?: string;
  completed?: boolean;
  important?: boolean;
  splitCount?: number;
  splitDone?: number;
  /** Forgets the time the timer has counted; the ticked parts stay. */
  clearTime?: true;
};
