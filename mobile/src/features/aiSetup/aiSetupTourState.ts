import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppModule } from '../../config/appModules';
import type { MoreStackParamList } from '../../navigation/types';
import type { AiSetupApplyResult } from '../../types/aiSetup';

/** Same idea as the site's aiSetupTourState, with section screens instead of page URLs. */
const TOURED_KEY = 'mindkeep.aiSetup.toured';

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
  notes: 'Notes',
  nutrition: 'Fuel',
  habits: 'Rhythm',
  tasks: 'TasksHome',
  review: 'ReviewInbox',
  finance: 'Finance',
};

/** What to explain in each section, after its intro, top to bottom of the screen. */
const SECTION_SPOTS: Record<AppModule, Array<{ key: string; targets: string[] }>> = {
  notes: [
    { key: 'folders', targets: ['notes-folders'] },
    { key: 'thought', targets: ['notes-thought'] },
    { key: 'page', targets: ['notes-page'] },
    { key: 'search', targets: ['notes-search'] },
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
      { module, key: 'intro', screen: MODULE_SCREEN[module], targets: [] },
      ...SECTION_SPOTS[module].map((spot) => ({ ...spot, module, screen: MODULE_SCREEN[module] })),
    ]),
    CLOSING_SPOT,
  ];
}

function inMenuOrder(modules: AppModule[]): AppModule[] {
  return TOUR_MODULES.filter((module) => modules.includes(module));
}

/** Kept in memory after the first read, so the tour can be planned without waiting. */
let toured: AppModule[] = [];
void AsyncStorage.getItem(TOURED_KEY)
  .then((raw) => {
    const parsed = JSON.parse(raw ?? '[]') as unknown;
    if (Array.isArray(parsed)) {
      toured = [...new Set([...toured, ...(parsed.filter((item) => typeof item === 'string') as AppModule[])])];
    }
  })
  .catch(() => undefined);

export function markToured(modules: AppModule[]) {
  toured = [...new Set([...toured, ...modules])];
  void AsyncStorage.setItem(TOURED_KEY, JSON.stringify(toured)).catch(() => undefined);
}

/**
 * The tour after Approve: every switched-on section not explained yet, whether or not the plan
 * put data there. If all were, only the summary and the closing stop remain.
 */
export function tourAfterSetup(result: AiSetupApplyResult, enabledModules: AppModule[]): AiSetupTourState {
  return {
    steps: inMenuOrder(enabledModules.filter((module) => !toured.includes(module))),
    index: 0,
    created: result.created,
  };
}

/** The full tour of every switched-on section (Sections, Settings, Home card). */
export function fullTour(enabledModules: AppModule[]): AiSetupTourState {
  return { steps: inMenuOrder(enabledModules), index: 0, created: null };
}

/** Set by onboarding before it saves: the app opens with the tour, then AI setup (step 2 of 2). */
let welcomePending = false;
export function setWelcomePending(on: boolean) {
  welcomePending = on;
}
export function takeWelcomePending(): boolean {
  const value = welcomePending;
  welcomePending = false;
  return value;
}
