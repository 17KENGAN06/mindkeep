import type { AiSetupApplyResult, AiSetupModule } from '@/types/aiSetup';

const TOURED_KEY = 'mindkeep.aiSetup.toured';

/** One stop of the tour: a section page and the element on it the hint points at. */
export type AiSetupTourSpot = {
  /** Section the stop belongs to; null for the closing "AI setup is always here" stop. */
  module: AiSetupModule | null;
  key: string;
  /** Page to open first (null = stay where the person is). */
  path: string | null;
  /** CSS selectors tried in order; the first one on screen is highlighted. */
  targets: string[];
};

const tour = (id: string) => `[data-tour-id="${id}"]`;

/** What to point at in each section, in order. */
export const TOUR_SPOTS: Record<AiSetupModule, Omit<AiSetupTourSpot, 'module'>[]> = {
  tasks: [
    { key: 'day', path: '/tasks', targets: [tour('tasks-board'), tour('tasks-day')] },
    { key: 'views', path: '/tasks', targets: [tour('tasks-layout')] },
  ],
  habits: [
    { key: 'grid', path: '/habits', targets: [tour('habits-grid'), tour('habits-add')] },
    { key: 'add', path: '/habits', targets: [tour('habits-add')] },
  ],
  nutrition: [
    { key: 'calories', path: '/nutrition', targets: ['#nutrition-calories'] },
    { key: 'water', path: '/nutrition', targets: ['#nutrition-water', '#nutrition-steps'] },
    { key: 'weight', path: '/nutrition', targets: ['#nutrition-weight'] },
  ],
  notes: [
    { key: 'list', path: '/notes', targets: [tour('notes-filters')] },
    { key: 'add', path: '/notes', targets: [tour('notes-actions')] },
  ],
};

const CLOSING_SPOT: AiSetupTourSpot = {
  module: null,
  key: 'again',
  path: null,
  targets: [tour('ai-setup'), tour('tasks-ai'), tour('ai-setup-card')],
};

export type AiSetupTourState = {
  /** Sections explained in this tour. */
  steps: AiSetupModule[];
  /** Index into tourSpots(steps). */
  index: number;
  created: AiSetupApplyResult['created'];
};

export function tourSpots(modules: AiSetupModule[]): AiSetupTourSpot[] {
  return [
    ...modules.flatMap((module) => TOUR_SPOTS[module].map((spot) => ({ ...spot, module }))),
    CLOSING_SPOT,
  ];
}

function touredModules(): AiSetupModule[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(TOURED_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw.filter((item) => typeof item === 'string') as AiSetupModule[]) : [];
  } catch {
    return [];
  }
}

export function markToured(modules: AiSetupModule[]) {
  try {
    const all = [...new Set([...touredModules(), ...modules])];
    window.localStorage.setItem(TOURED_KEY, JSON.stringify(all));
  } catch {
    // Private mode: the tour may show again, nothing else breaks.
  }
}

/**
 * The tour after Approve: stops for each section that got data, explained the first time only.
 * Sections already explained before still count in the summary but get no stops of their own.
 */
export function tourFor(result: AiSetupApplyResult, modules: AiSetupModule[]): AiSetupTourState {
  const seen = touredModules();
  const fresh = modules.filter((module) => !seen.includes(module));
  return { steps: fresh.length > 0 ? fresh : modules.slice(0, 1), index: 0, created: result.created };
}
