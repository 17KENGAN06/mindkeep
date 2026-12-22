import { useEffect, useState } from 'react';

/** Phones only: wider screens centre their dialogs and need no help. */
const PHONE = '(max-width: 639px)';

/**
 * The part of the screen a phone really shows: without the browser bars and the keyboard.
 * Full-screen dialogs use it as their box, so their header and buttons never slide out of view.
 * Null on wider screens or when the browser cannot tell.
 */
export function useVisibleArea(active: boolean): { top: number; height: number } | null {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return undefined;
    const update = () => {
      // Pinch zoom also shrinks the visual viewport; the dialog must not follow that.
      if (!window.matchMedia(PHONE).matches || viewport.scale > 1.05) setArea(null);
      else setArea({ top: viewport.offsetTop, height: viewport.height });
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [active]);

  return active ? area : null;
}
