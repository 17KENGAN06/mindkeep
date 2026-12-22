import { useEffect, useState } from 'react';

/** Phones and touch tablets: a keyboard on the screen covers part of the page. */
const TOUCH = '(max-width: 639px), (pointer: coarse)';
/** The keyboard and the browser's own panning are over after this pause. */
const SETTLE_MS = 120;

type VisibleArea = { top: number; height: number };

/**
 * The part of the screen a phone really shows: without the browser bars and the keyboard.
 * Full-screen dialogs use it as their box, so their header and buttons never slide out of view.
 * Null with a mouse on wider screens or when the browser cannot tell.
 *
 * iOS pans the page to reveal a focused field. Following that pan step by step makes the dialog
 * swim under the finger, so the box holds still, and once the pan is over the page is put back;
 * only if the browser refuses does the box move, once.
 */
export function useVisibleArea(active: boolean): VisibleArea | null {
  const [area, setArea] = useState<VisibleArea | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return undefined;
    let timer = 0;
    let placing = 0;

    // Pinch zoom also shrinks the visual viewport; the dialog must not follow that.
    const applies = () => window.matchMedia(TOUCH).matches && viewport.scale <= 1.05;
    const place = (top: number) => {
      const next = { top: Math.round(top), height: Math.round(viewport.height) };
      setArea((now) => (now?.top === next.top && now.height === next.height ? now : next));
    };
    const settle = () => {
      if (!applies()) return;
      if (viewport.offsetTop > 1) window.scrollTo(0, 0);
      window.clearTimeout(placing);
      // Give the browser a moment to put the page back before looking where it is.
      placing = window.setTimeout(() => {
        if (applies()) place(viewport.offsetTop > 1 ? viewport.offsetTop : 0);
      }, 50);
    };
    const settleSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(settle, SETTLE_MS);
    };
    const onResize = () => {
      if (!applies()) setArea(null);
      else setArea((now) => ({ top: now?.top ?? 0, height: Math.round(viewport.height) }));
      settleSoon();
    };

    onResize();
    viewport.addEventListener('resize', onResize);
    viewport.addEventListener('scroll', settleSoon);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(placing);
      viewport.removeEventListener('resize', onResize);
      viewport.removeEventListener('scroll', settleSoon);
    };
  }, [active]);

  return active ? area : null;
}
