import type { AppModule } from '@/config/appModules';
import type { AiSetupApplyResult } from '@/types/aiSetup';

const TOURED_KEY = 'mindkeep.aiSetup.toured';

/** One stop of the tour: a page and the element on it the hint points at. */
export type AiSetupTourSpot = {
  /** Section the stop belongs to; null for the closing "AI setup is always here" stop. */
  module: AppModule | null;
  key: string;
  /** Page to open first (null = stay where the person is). */
  path: string | null;
  /** CSS selectors tried in order; the first one on screen is lit. [] = a centred card. */
  targets: string[];
};

const tour = (id: string) => `[data-tour-id="${id}"]`;

/** Sections in the order of the side menu. */
export const TOUR_MODULES: AppModule[] = ['notes', 'nutrition', 'habits', 'tasks', 'review', 'finance'];

const MODULE_PATH: Record<AppModule, string> = {
  notes: '/diary',
  nutrition: '/nutrition',
  habits: '/habits',
  tasks: '/tasks',
  review: '/review',
  finance: '/finance',
};

/** Side menu item of each section: the intro card points at it. */
const MENU_ID: Record<AppModule, string> = {
  notes: 'notes',
  nutrition: 'nutrition',
  habits: 'rhythm',
  tasks: 'planning',
  review: 'review',
  finance: 'finance',
};

/** What to explain in each section, after its intro, in page order. */
const SECTION_SPOTS: Record<AppModule, Array<{ key: string; targets: string[]; path?: string }>> = {
  tasks: [
    { key: 'board', targets: [tour('tasks-board'), tour('tasks-day')] },
    { key: 'views', targets: [tour('tasks-layout')] },
    { key: 'stats', targets: [tour('tasks-stats')] },
    { key: 'ai', targets: [tour('tasks-ai')] },
  ],
  habits: [
    { key: 'add', targets: [tour('habits-add')] },
    { key: 'grid', targets: [tour('habits-grid')] },
    { key: 'stats', targets: [tour('habits-stats')] },
  ],
  nutrition: [
    { key: 'calendar', targets: [tour('nutrition-calendar')] },
    { key: 'goals', targets: [tour('nutrition-goals')] },
    { key: 'calories', targets: ['#nutrition-calories'] },
    { key: 'macros', targets: [tour('nutrition-macros')] },
    { key: 'add', targets: [tour('nutrition-add')] },
    { key: 'water', targets: ['#nutrition-water'] },
    { key: 'steps', targets: ['#nutrition-steps'] },
    { key: 'weight', targets: ['#nutrition-weight'] },
  ],
  // The notes section is the diary now: the day page first, then statistics, then the notes tab.
  notes: [
    { key: 'weather', targets: [tour('diary-weather')] },
    { key: 'state', targets: [tour('diary-state')] },
    { key: 'writing', targets: [tour('diary-writing')] },
    { key: 'summary', targets: [tour('diary-summary')] },
    { key: 'stats', targets: [tour('diary-tab-stats')] },
    { key: 'page', path: '/notes', targets: [tour('notes-new-page'), tour('notes-actions')] },
    { key: 'thought', path: '/notes', targets: [tour('notes-new-thought'), tour('notes-actions')] },
  ],
  review: [
    { key: 'add', targets: [tour('review-add')] },
    { key: 'list', targets: [tour('review-list')] },
    { key: 'tabs', targets: [tour('review-tabs')] },
  ],
  finance: [
    { key: 'period', targets: [tour('finance-period')] },
    { key: 'add', targets: [tour('finance-add')] },
    { key: 'budgets', targets: [tour('finance-budgets')] },
  ],
};

const CLOSING_SPOT: AiSetupTourSpot = {
  module: null,
  key: 'again',
  path: null,
  targets: [tour('ai-setup'), tour('tasks-ai'), tour('ai-setup-card')],
};

export type AiSetupTourState = {
  /** Sections explained in this tour, in menu order. */
  steps: AppModule[];
  /** Index into tourSpots(steps). */
  index: number;
  /** What Approve saved (null when the tour was started from the menu). */
  created: AiSetupApplyResult['created'] | null;
  /** "welcome": a brand-new account; AI setup opens when the tour ends or is closed. */
  then?: 'welcome';
};

export function tourSpots(modules: AppModule[]): AiSetupTourSpot[] {
  return [
    ...modules.flatMap((module) => [
      { module, key: 'intro', path: MODULE_PATH[module], targets: [tour(MENU_ID[module])] },
      ...SECTION_SPOTS[module].map((spot) => ({ ...spot, module, path: spot.path ?? MODULE_PATH[module] })),
    ]),
    CLOSING_SPOT,
  ];
}

function inMenuOrder(modules: AppModule[]): AppModule[] {
  return TOUR_MODULES.filter((module) => modules.includes(module));
}

function touredModules(): AppModule[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(TOURED_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw.filter((item) => typeof item === 'string') as AppModule[]) : [];
  } catch {
    return [];
  }
}

export function markToured(modules: AppModule[]) {
  try {
    const all = [...new Set([...touredModules(), ...modules])];
    window.localStorage.setItem(TOURED_KEY, JSON.stringify(all));
  } catch {
    // Private mode: the tour may show again, nothing else breaks.
  }
}

/**
 * The tour after Approve: every section switched on for the account that was not explained yet,
 * whether or not the plan put data there. Already explained sections are skipped; if all were,
 * only the summary and the closing stop remain.
 */
export function tourAfterSetup(
  result: AiSetupApplyResult,
  enabledModules: AppModule[],
): AiSetupTourState {
  const seen = touredModules();
  return {
    steps: inMenuOrder(enabledModules.filter((module) => !seen.includes(module))),
    index: 0,
    created: result.created,
  };
}

/** The full tour of every switched-on section (from the menu or settings). */
export function fullTour(enabledModules: AppModule[]): AiSetupTourState {
  return { steps: inMenuOrder(enabledModules), index: 0, created: null };
}
