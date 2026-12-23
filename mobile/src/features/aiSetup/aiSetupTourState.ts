import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppModule } from '../../config/appModules';
import type { MoreStackParamList } from '../../navigation/types';
import type { AiSetupApplyResult } from '../../types/aiSetup';

/** Same idea as the site's aiSetupTourState, with section screens instead of page URLs. */
/** Sections whose first-visit hints this account has seen on this phone. */
const HINTS_KEY = 'mindkeep.hints.seen.';
/** Only accounts created since the hints exist: earlier ones got the full tour at sign-up. */
const HINTS_SINCE = Date.parse('2026-12-22T00:00:00Z');

export type TourScreen = keyof MoreStackParamList;

/** One stop: a screen and the element on it the hint points at. */
export type AiSetupTourSpot = {
  /** Section of the stop; null for the closing "AI setup is always here" stop. */
  module: AppModule | null;
  key: string;
  /** Screen to open first. */
  screen: TourScreen;
  /** Registered TourTarget ids tried in order; [] = a centred card. */
  targets: string[];
};

/** Sections in the order of the site's side menu. */
export const TOUR_MODULES: AppModule[] = ['notes', 'nutrition', 'habits', 'tasks', 'review', 'finance'];

const MODULE_SCREEN: Record<AppModule, TourScreen> = {
  notes: 'Diary',
  nutrition: 'Fuel',
  habits: 'Rhythm',
  tasks: 'TasksHome',
  review: 'ReviewInbox',
  finance: 'Finance',
};

/** What to explain in each section, after its intro, top to bottom of the screen. */
const SECTION_SPOTS: Record<AppModule, Array<{ key: string; targets: string[]; screen?: TourScreen }>> = {
  // The diary's day page first, then its tabs, then the notes tab.
  notes: [
    { key: 'weather', targets: ['diary-weather'] },
    { key: 'state', targets: ['diary-state'] },
    { key: 'writing', targets: ['diary-writing'] },
    { key: 'summary', targets: ['diary-summary'] },
    { key: 'stats', targets: ['diary-tabs'] },
    { key: 'thought', targets: ['notes-thought'], screen: 'Notes' },
    { key: 'page', targets: ['notes-page'], screen: 'Notes' },
  ],
  nutrition: [
    { key: 'calendar', targets: ['nutrition-calendar'] },
    { key: 'goals', targets: ['nutrition-goals'] },
    { key: 'calories', targets: ['nutrition-calories'] },
    { key: 'macros', targets: ['nutrition-macros'] },
    { key: 'add', targets: ['nutrition-add'] },
    { key: 'water', targets: ['nutrition-water'] },
    { key: 'steps', targets: ['nutrition-steps'] },
    { key: 'weight', targets: ['nutrition-weight'] },
  ],
  habits: [
    { key: 'month', targets: ['habits-month'] },
    { key: 'add', targets: ['habits-add'] },
    { key: 'grid', targets: ['habits-grid'] },
  ],
  tasks: [
    { key: 'calendar', targets: ['tasks-calendar'] },
    { key: 'day', targets: ['tasks-day'] },
    { key: 'play', targets: ['task-start', 'tasks-day'] },
    { key: 'timer', targets: ['tasks-timer'] },
    { key: 'add', targets: ['tasks-add'] },
    { key: 'plan', targets: ['tasks-plan'] },
  ],
  review: [
    { key: 'add', targets: ['review-add'] },
    { key: 'tabs', targets: ['review-tabs'] },
    { key: 'list', targets: ['review-list'] },
  ],
  finance: [
    { key: 'period', targets: ['finance-period'] },
    { key: 'budgets', targets: ['finance-budgets'] },
    { key: 'add', targets: ['finance-add'] },
  ],
};

const CLOSING_SPOT: AiSetupTourSpot = { module: null, key: 'again', screen: 'MoreHome', targets: ['ai-setup'] };

/** First-visit hints: at most three per section, only things that are on an empty screen too. */
const HINT_SPOTS: Record<AppModule, string[]> = {
  tasks: ['calendar', 'timer', 'add'],
  habits: ['add'],
  nutrition: ['goals', 'add', 'water'],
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

export function tourSpots({ steps, hints }: Pick<AiSetupTourState, 'steps' | 'hints'>): AiSetupTourSpot[] {
  if (hints) {
    return steps.flatMap((module) =>
      SECTION_SPOTS[module]
        .filter((spot) => HINT_SPOTS[module].includes(spot.key))
        .map((spot) => ({ ...spot, module, screen: MODULE_SCREEN[module] })),
    );
  }
  return [
    ...steps.flatMap((module) => [
      { module, key: 'intro', screen: MODULE_SCREEN[module], targets: [] },
      ...SECTION_SPOTS[module].map((spot) => ({ ...spot, module, screen: spot.screen ?? MODULE_SCREEN[module] })),
    ]),
    CLOSING_SPOT,
  ];
}

function inMenuOrder(modules: AppModule[]): AppModule[] {
  return TOUR_MODULES.filter((module) => modules.includes(module));
}

/** Read once per account, then kept in memory. */
const seen = new Map<string, AppModule[]>();

export async function loadHintsSeen(userId: string): Promise<void> {
  if (seen.has(userId)) return;
  let stored: AppModule[] = [];
  try {
    const parsed = JSON.parse((await AsyncStorage.getItem(HINTS_KEY + userId)) ?? '[]') as unknown;
    if (Array.isArray(parsed)) stored = parsed.filter((item) => typeof item === 'string') as AppModule[];
  } catch {
    // Unreadable: treat as none seen.
  }
  seen.set(userId, [...new Set([...stored, ...(seen.get(userId) ?? [])])]);
}

export function markHintsSeen(userId: string, modules: AppModule[]) {
  const all = [...new Set([...(seen.get(userId) ?? []), ...modules])];
  seen.set(userId, all);
  void AsyncStorage.setItem(HINTS_KEY + userId, JSON.stringify(all)).catch(() => undefined);
}

/** The section whose hints are due on this screen: a new account opening it for the first time. */
export function hintsDue(
  user: { id: string; createdAt: string } | null | undefined,
  screen: string | undefined,
  enabledModules: AppModule[],
): AppModule | null {
  if (!user || !(Date.parse(user.createdAt) >= HINTS_SINCE)) return null;
  const module = enabledModules.find((item) => MODULE_SCREEN[item] === screen);
  if (!module) return null;
  const known = seen.get(user.id);
  return known && !known.includes(module) ? module : null;
}

export function hintTour(module: AppModule): AiSetupTourState {
  return { steps: [module], index: 0, created: null, hints: true };
}

/** Hints belong to one screen: leaving it closes them. */
export function hintsLeft(tour: AiSetupTourState | null, screen: string | undefined): boolean {
  return Boolean(tour?.hints && screen && MODULE_SCREEN[tour.steps[0]!] !== screen);
}

/**
 * After Approve: one card with what was saved and where to find AI setup again. The sections
 * explain themselves on the first visit.
 */
export function tourAfterSetup(result: AiSetupApplyResult): AiSetupTourState {
  return { steps: [], index: 0, created: result.created };
}

/** The full tour of every switched-on section (Sections, Settings). */
export function fullTour(enabledModules: AppModule[]): AiSetupTourState {
  return { steps: inMenuOrder(enabledModules), index: 0, created: null };
}
