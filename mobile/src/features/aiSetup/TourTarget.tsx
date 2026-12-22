import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Elements the AI setup tour can point at. A screen wraps a block in <TourTarget id="…">; the tour
 * looks the id up here, measures it on screen and, when it is scrolled away, asks the scroll view
 * it lives in to bring it into view. Wrapping changes nothing else about the block.
 */
/** Scrolls a view into view, keeping `bottomRoom` free under it (for the hint). */
export type Reveal = (view: View, bottomRoom?: number) => void;

type Entry = { view: View; reveal: Reveal };

const targets = new Map<string, Entry>();

/**
 * Scroll views of mounted screens. A target registered from the screen component itself (useTourTarget)
 * sits outside its scroll view's context, so it is revealed by the scroll view of the focused screen.
 */
type ScrollEntry = { reveal: Reveal; isFocused: () => boolean };
const scrollViews: ScrollEntry[] = [];

export function registerTourScroll(entry: ScrollEntry): () => void {
  scrollViews.push(entry);
  return () => {
    const at = scrollViews.indexOf(entry);
    if (at >= 0) scrollViews.splice(at, 1);
  };
}

function focusedReveal(): Reveal | undefined {
  for (let i = scrollViews.length - 1; i >= 0; i -= 1) {
    if (scrollViews[i]!.isFocused()) return scrollViews[i]!.reveal;
  }
  return undefined;
}

export function findTourTarget(ids: string[]): Entry | null {
  for (const id of ids) {
    const entry = targets.get(id);
    if (entry) return entry;
  }
  return null;
}

/** Provided by SectionScrollView (and other scroll views with tour targets): scroll a child into view. */
export const TourScrollContext = createContext<Reveal | undefined>(undefined);

export function TourTarget({
  id,
  style,
  onLayout,
  children,
}: {
  id: string;
  style?: StyleProp<ViewStyle>;
  onLayout?: (event: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const ref = useRef<View | null>(null);
  const reveal = useContext(TourScrollContext);
  useEffect(() => {
    const view = ref.current;
    if (!view) return undefined;
    const entry: Entry = { view, reveal: (node, room) => (reveal ?? focusedReveal())?.(node, room) };
    targets.set(id, entry);
    return () => {
      if (targets.get(id) === entry) targets.delete(id);
    };
  }, [id, reveal]);
  return (
    <View ref={ref} collapsable={false} style={style} onLayout={onLayout}>
      {children}
    </View>
  );
}

/**
 * Marks an existing view as a tour target without wrapping it (keeps its own onLayout and style).
 * Give the view `ref={useTourTarget('id')}` and `collapsable={false}`.
 */
export function useTourTarget(id: string): (view: View | null) => void {
  const reveal = useContext(TourScrollContext);
  const revealRef = useRef(reveal);
  revealRef.current = reveal;
  const entryRef = useRef<Entry | null>(null);
  return useCallback(
    (view: View | null) => {
      if (entryRef.current && targets.get(id) === entryRef.current) targets.delete(id);
      entryRef.current = null;
      if (!view) return;
      const entry: Entry = { view, reveal: (node, room) => (revealRef.current ?? focusedReveal())?.(node, room) };
      entryRef.current = entry;
      targets.set(id, entry);
    },
    [id],
  );
}

/** Gap between the header and a revealed element (room for the lit frame), and space kept below it. */
const REVEAL_GAP = 12;
const REVEAL_BOTTOM = 260;

type RevealScroll = {
  scrollTo: (options: { y: number; animated: boolean }) => void;
  /** The scroll view itself (its place on screen). */
  frame: View | null;
  /** Its content container (where the target sits inside the content). */
  content: View | null;
  /** Where the header ends, from the top of the scroll view. */
  headerBottom: number;
  /** Scroll position of the very top: 0, or minus the header on iOS (content rests under it). */
  minOffset: number;
};

/**
 * Builds the reveal function for a scroll view: scrolls so the element sits under the header, with
 * room under it for the hint. The current scroll position is worked out from the element's place in
 * the content and on screen. iOS rests at a negative offset under its transparent header: going back
 * only to 0 would leave the first elements (section tabs) behind the header.
 */
export function makeReveal(getScroll: () => RevealScroll | null): Reveal {
  return (view, bottomRoom = REVEAL_BOTTOM) => {
    const scroll = getScroll();
    if (!scroll?.frame || !scroll.content) return;
    const { content, minOffset } = scroll;
    const revealTop = scroll.headerBottom + REVEAL_GAP;
    scroll.frame.measureInWindow((_sx, scrollY, _sw, scrollHeight) => {
      view.measureInWindow((_x, y, _w, height) => {
        const top = y - scrollY;
        const fits = top >= revealTop && top + height <= scrollHeight - bottomRoom;
        if (fits) return;
        view.measureLayout(
          content,
          (_cx, contentY) => {
            const offsetNow = contentY - top;
            // Already at the very top and the element is high up: nothing further to scroll.
            if (top < revealTop && offsetNow <= minOffset + 1) return;
            scroll.scrollTo({ y: Math.max(contentY - revealTop, minOffset), animated: true });
          },
          () => undefined,
        );
      });
    });
  };
}
