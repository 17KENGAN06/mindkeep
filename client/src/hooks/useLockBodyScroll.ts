import { useEffect } from 'react';
import { useVisibleArea } from '@/hooks/useVisibleArea';

/** Stops the page behind a modal from scrolling, including on iOS Safari. */
export function useLockBodyScroll(locked: boolean) {
  const area = useVisibleArea(locked);
  const top = area?.top ?? 0;
  const height = area?.height ?? 0;

  // `.mk-overlay` keeps its dialog between these two edges, above the on-screen keyboard.
  useEffect(() => {
    if (!height) return;
    const { style } = document.documentElement;
    style.setProperty('--covered-top', `${top}px`);
    style.setProperty('--covered-bottom', `${Math.max(0, window.innerHeight - top - height)}px`);
    const field = document.activeElement;
    if (field instanceof HTMLElement && field.closest('.mk-overlay')) {
      field.scrollIntoView({ block: 'nearest' });
    }
    return () => {
      style.removeProperty('--covered-top');
      style.removeProperty('--covered-bottom');
    };
  }, [top, height]);

  useEffect(() => {
    if (!locked) return;

    const { body, documentElement } = document;
    const scrollY = window.scrollY;
    const previous = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      htmlOverflow: documentElement.style.overflow,
    };

    body.style.overflow = 'hidden';
    documentElement.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.width = '100%';

    return () => {
      body.style.overflow = previous.overflow;
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      documentElement.style.overflow = previous.htmlOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [locked]);
}
