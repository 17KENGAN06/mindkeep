import type { AppModule } from '@/config/appModules';
import type { AiSetupApplyResult } from '@/types/aiSetup';

/** Sections whose first-visit hints this account has seen in this browser. */
const HINTS_KEY = 'mindkeep.hints.seen.';
/** Only accounts created since the hints exist: earlier ones got the full tour at sign-up. */
const HINTS_SINCE = Date.parse('2026-12-22T00:00:00Z');

/** One stop of the tour: a page and the element on it the hint points at. */
export type AiSetupTourSpot = {
  /** Section the stop belongs to; null for the last stops: reminders and "AI setup is always here". */
  module: AppModule | null;
  key: string;
  /** Page to open first (null = stay where the person is). */
  path: string | null;
  /** CSS selectors tried in order; the first one on screen is lit. [] = a centred card. */
  targets: string[];
} & SpotScreen;

type SpotScreen = {
  /** Only on phones, or only on wider screens: the page has no such part on the other one. */
  only?: 'phone' | 'wide';
  /** The text differs on phones: the key `phone` (hints: `<key>Phone`). */
  phoneText?: boolean;
  /** The part lives in the day view of the tasks: open today there. */
  day?: boolean;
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
const SECTION_SPOTS: Record<AppModule, Array<{ key: string; targets: string[]; path?: string } & SpotScreen>> = {
  tasks: [
    { key: 'board', targets: [tour('tasks-board'), '#tasks-phone-calendar'], phoneText: true },
    { key: 'views', targets: [tour('tasks-layout')], only: 'wide' },
    // The name of a task opens its window; an empty day lights the list.
    { key: 'open', targets: [tour('task-open'), tour('tasks-list')], day: true },
    // An empty day has no start button: the whole list is lit then.
    { key: 'play', targets: [tour('task-start'), tour('tasks-list')], day: true },
    { key: 'timer', targets: [tour('tasks-timer')], phoneText: true, day: true },
    { key: 'stats', targets: [tour('tasks-stats')], only: 'phone' },
    { key: 'ai', targets: [tour('tasks-ai')] },
    { key: 'clear', targets: [tour('tasks-clear')] },
  ],
  habits: [
    { key: 'add', targets: [tour('habits-add')] },
    { key: 'grid', targets: [tour('habits-grid')] },
    { key: 'stats', targets: [tour('habits-stats')] },
  ],
  nutrition: [
    { key: 'plan', targets: ['#nutrition-plan'] },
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

/** All reminders live in one card of the settings. */
const REMINDERS_SPOT: AiSetupTourSpot = {
  module: null,
  key: 'reminders',
  path: '/settings',
  targets: [tour('reminders')],
};

const CLOSING_SPOT: AiSetupTourSpot = {
  module: null,
  key: 'again',
  path: null,
  targets: [tour('ai-setup'), tour('tasks-ai'), tour('ai-setup-card')],
};

/** First-visit hints: three or four per section at most, only things that are on an empty page too. */
const HINT_SPOTS: Record<AppModule, string[]> = {
  tasks: ['board', 'views', 'timer', 'ai'],
  habits: ['add'],
  nutrition: ['plan', 'goals', 'add', 'water'],
  notes: ['weather', 'writing', 'stats'],
  review: ['add', 'tabs'],
  finance: ['add', 'budgets'],
};

export type AiSetupTourState = {
  /** Sections explained in this tour, in menu order. */
  steps: AppModule[];
  /** Index into tourSpots(tour). */
  index: number;
  /** What Approve saved (null when the tour was started from the menu). */
  created: AiSetupApplyResult['created'] | null;
  /** Short hints of one section, shown on its first visit (texts: `aiSetup.tour.hints`). */
  hints?: boolean;
};

export function tourSpots(
  { steps, hints }: Pick<AiSetupTourState, 'steps' | 'hints'>,
  phone: boolean,
): AiSetupTourSpot[] {
  const here = (spot: SpotScreen) => !spot.only || spot.only === (phone ? 'phone' : 'wide');
  if (hints) {
    return steps.flatMap((module) =>
      SECTION_SPOTS[module]
        .filter((spot) => here(spot) && HINT_SPOTS[module].includes(spot.key))
        .map((spot) => ({ ...spot, module, path: MODULE_PATH[module] })),
    );
  }
  return [
    ...steps.flatMap((module) => [
      { module, key: 'intro', path: MODULE_PATH[module], targets: [tour(MENU_ID[module])] },
      ...SECTION_SPOTS[module].filter(here).map((spot) => ({ ...spot, module, path: spot.path ?? MODULE_PATH[module] })),
    ]),
    // After AI setup there is one card only, without a trip to the settings.
    ...(steps.length > 0 ? [REMINDERS_SPOT] : []),
    CLOSING_SPOT,
  ];
}

function inMenuOrder(modules: AppModule[]): AppModule[] {
  return TOUR_MODULES.filter((module) => modules.includes(module));
}

function hintsSeen(userId: string): AppModule[] | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(HINTS_KEY + userId) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw.filter((item) => typeof item === 'string') as AppModule[]) : [];
  } catch {
    return null;
  }
}

export function markHintsSeen(userId: string, modules: AppModule[]) {
  try {
    const all = [...new Set([...(hintsSeen(userId) ?? []), ...modules])];
    window.localStorage.setItem(HINTS_KEY + userId, JSON.stringify(all));
  } catch {
    // Storage blocked: hintsSeen returns null there, so the hints never start.
  }
}

/** The section whose hints are due on this page: a new account opening it for the first time. */
export function hintsDue(
  user: { id: string; createdAt: string } | null,
  pathname: string,
  enabledModules: AppModule[],
): AppModule | null {
  if (!user || !(Date.parse(user.createdAt) >= HINTS_SINCE)) return null;
  const module = enabledModules.find((item) => MODULE_PATH[item] === pathname);
  if (!module) return null;
  const seen = hintsSeen(user.id);
  return seen && !seen.includes(module) ? module : null;
}

export function hintTour(module: AppModule): AiSetupTourState {
  return { steps: [module], index: 0, created: null, hints: true };
}

/** Hints belong to one page: leaving it closes them. */
export function hintsLeft(tour: AiSetupTourState | null, pathname: string): boolean {
  return Boolean(tour?.hints && MODULE_PATH[tour.steps[0]!] !== pathname);
}

/**
 * After Approve: one card with what was saved and where to find AI setup again. The sections
 * explain themselves on the first visit.
 */
export function tourAfterSetup(result: AiSetupApplyResult): AiSetupTourState {
  return { steps: [], index: 0, created: result.created };
}

/** The full tour of every switched-on section (from the menu or settings). */
export function fullTour(enabledModules: AppModule[]): AiSetupTourState {
  return { steps: inMenuOrder(enabledModules), index: 0, created: null };
}
