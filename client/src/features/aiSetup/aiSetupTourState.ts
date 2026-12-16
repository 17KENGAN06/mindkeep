import type { AiSetupApplyResult, AiSetupModule } from '@/types/aiSetup';

const TOURED_KEY = 'mindkeep.aiSetup.toured';

export type AiSetupTourState = {
  steps: AiSetupModule[];
  index: number;
  created: AiSetupApplyResult['created'];
};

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
 * The tour after Approve: one card per section that got data, explained the first time only.
 * Sections already explained before still count in the summary but get no step of their own.
 */
export function tourFor(result: AiSetupApplyResult, modules: AiSetupModule[]): AiSetupTourState {
  const seen = touredModules();
  const fresh = modules.filter((module) => !seen.includes(module));
  return { steps: fresh.length > 0 ? fresh : modules.slice(0, 1), index: 0, created: result.created };
}
