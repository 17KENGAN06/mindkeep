export type ClearSection = 'tasks' | 'tasksDone' | 'food' | 'menu' | 'finance' | 'diary';

export type ClearPeriod = {
  /** YYYY-MM-DD, both days included. */
  from: string;
  to: string;
};

export type ClearPreview = ClearPeriod & {
  tasks: number;
  tasksDone: number;
  meals: number;
  /** Days with water. */
  water: number;
  menu: boolean;
  finance: number;
  diary: number;
  habits: Array<{ id: string; title: string }>;
};

export type ClearPayload = ClearPeriod & { sections: ClearSection[]; habitIds: string[] };

/** A cleaning that can still be taken back. */
export type Cleanup = ClearPeriod & { id: string; createdAt: string; expiresAt: string };
