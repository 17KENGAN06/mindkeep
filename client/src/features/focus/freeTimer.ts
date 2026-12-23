const KEY = 'mk_free_timer';
export const FREE_MIN = 1;
export const FREE_MAX = 600;
const FREE_MAX_PARTS = 30;
/** A task allows no more. */
const TASK_MAX_PARTS = 8;

/** Minutes of work between two rests, roughly: the parts of one timer are equally long. */
export const STRETCHES = [20, 30] as const;
export type Stretch = (typeof STRETCHES)[number];

type Saved = { minutes: number; breaks: boolean; stretch: Stretch };
const DEFAULTS: Saved = { minutes: 30, breaks: true, stretch: 30 };

export type PartsOption = { stretch: Stretch; parts: number };

/** Ways to divide the time, e.g. 60 min = 3 × 20 or 2 × 30. Where both come out equal, one is left. */
export function partsOptions(minutes: number, forTask = false): PartsOption[] {
  const max = forTask ? TASK_MAX_PARTS : FREE_MAX_PARTS;
  const options = STRETCHES.map((stretch) => ({
    stretch,
    parts: Math.min(max, Math.max(2, Math.round(minutes / stretch))),
  }));
  return options.filter(
    (option, index) => !options.slice(index + 1).some((other) => other.parts === option.parts),
  );
}

/** The option closest to the way the person worked last time. */
export function preferredOption(options: PartsOption[], stretch: Stretch): PartsOption {
  return options.find((option) => option.stretch === stretch) ?? options[options.length - 1]!;
}

/** What was chosen last time in this browser. */
export function readFreeTimer(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    const minutes = Number(saved?.minutes);
    if (Number.isInteger(minutes) && minutes >= FREE_MIN && minutes <= FREE_MAX) {
      return {
        minutes,
        breaks: saved?.breaks !== false,
        stretch: STRETCHES.find((value) => value === saved?.stretch) ?? DEFAULTS.stretch,
      };
    }
  } catch {
    // Private mode or damaged data: the default.
  }
  return DEFAULTS;
}

export function saveFreeTimer(change: Partial<Saved>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readFreeTimer(), ...change }));
  } catch {
    // Not remembered in private mode.
  }
}
