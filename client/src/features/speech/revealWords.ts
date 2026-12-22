/** A batch of new words is written out within this time, so the text never falls behind speech. */
const BATCH_MS = 420;
const WORD_MS_MAX = 90;
const WORD_MS_MIN = 25;

/**
 * What to show next on the way from `shown` to `target`: words already on screen are corrected at
 * once, and one more word is added.
 */
export function nextShown(shown: string, target: string): string {
  const words = target.split(' ').filter(Boolean);
  const count = shown.split(' ').filter(Boolean).length;
  return words.slice(0, count + 1).join(' ');
}

/**
 * Browsers hand over recognised speech in batches of several words. This writes them out one by one,
 * like the dictation of a phone keyboard.
 */
export function createReveal(write: (text: string) => void) {
  let shown = '';
  let target = '';
  let timer: number | undefined;

  const step = () => {
    timer = undefined;
    if (shown === target) return;
    shown = nextShown(shown, target);
    write(shown);
    const left = target.split(' ').length - shown.split(' ').length;
    if (left <= 0) return;
    timer = window.setTimeout(step, Math.min(WORD_MS_MAX, Math.max(WORD_MS_MIN, BATCH_MS / left)));
  };

  return {
    /** Everything heard so far. */
    push(text: string) {
      target = text;
      // While words are being written out, the running timer picks the new text up.
      if (timer === undefined) step();
    },
    /** Shows the rest at once. */
    finish() {
      window.clearTimeout(timer);
      timer = undefined;
      if (shown !== target) {
        shown = target;
        write(shown);
      }
    },
    cancel() {
      window.clearTimeout(timer);
      timer = undefined;
      target = shown;
    },
  };
}
