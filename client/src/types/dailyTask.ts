/** One line of the checklist inside a task. */
export type TaskStep = { id: string; text: string; done: boolean };

export type DailyTask = {
  id: string;
  title: string;
  minutes: number;
  date: string;
  completed: boolean;
  completedAt: string | null;
  note: string;
  splitCount: number;
  splitDone: number;
  important: boolean;
  /** Real time from the task timer, in seconds. */
  spentSeconds?: number;
  partSeconds?: number[];
  /** Free text inside the task; `note` is the short line under the title. */
  details?: string;
  steps?: TaskStep[];
  userId: string;
  createdAt: string;
  updatedAt: string;
};

export type DailyTaskView = 'month' | 'year';

export type DailyTaskDaySummary = {
  date: string;
  total: number;
  overdue: number;
  pending: number;
  completed: number;
  important: number;
  minutes: number;
  minutesDone: number;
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
    view: DailyTaskView;
    year: number;
    month: number | null;
    from: string;
    to: string;
  };
  totals: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    minutes: number;
    minutesDone: number;
  };
  days: DailyTaskDaySummary[];
  byMonth: DailyTaskMonthSummary[];
  tasks: DailyTask[];
};

export type DailyTaskDayResponse = {
  date: string;
  tasks: DailyTask[];
  totals: {
    total: number;
    completed: number;
    pending: number;
    minutes: number;
    minutesDone: number;
  };
};

export type DailyTaskPeriodParams = {
  view: DailyTaskView;
  year: number;
  month?: number;
};

