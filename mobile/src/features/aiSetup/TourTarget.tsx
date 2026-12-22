import { NavigationContext } from '@react-navigation/native';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { Platform, View, type LayoutChangeEvent, type ScrollView, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Elements the AI setup tour can point at. A screen wraps a block in <TourTarget id="…">; the tour
 * looks the id up here, measures it on screen and, when it is scrolled away, asks the scroll view
 * it lives in to bring it into view. Wrapping changes nothing else about the block.
 */
export type TourScroll = {
  /** Scrolls a view into view, keeping `bottomRoom` free under it (for the hint). */
  reveal: (view: View, bottomRoom?: number) => void;
  /** Puts a place in the content (its y) right under the header. */
  scrollTo: (contentY: number, gap?: number) => void;
  /** Top of the part of the scroll view that is really visible (below the header), on screen. */
  measureTop: (done: (y: number | null) => void) => void;
};

type Entry = { view: View; isFocused: () => boolean; scroll: () => TourScroll | undefined };

/**
 * Several mounted screens can hold the same element (the section tabs), so every id keeps a list:
 * only the one on the open screen counts, and a closing screen takes away only its own.
 */
const targets = new Map<string, Entry[]>();

function addTarget(id: string, entry: Entry): () => void {
  targets.set(id, [...(targets.get(id) ?? []), entry]);
  return () => {
    const rest = (targets.get(id) ?? []).filter((item) => item !== entry);
    if (rest.length > 0) targets.set(id, rest);
    else targets.delete(id);
  };
}

export function findTourTarget(ids: string[]): Entry | null {
  for (const id of ids) {
    const entry = targets.get(id)?.findLast((item) => item.isFocused());
    if (entry) return entry;
  }
  return null;
}

/**
 * Scroll views of mounted screens. A target registered from the screen component itself (useTourTarget)
 * sits outside its scroll view's context, so it uses the scroll view of the focused screen.
 */
type ScrollEntry = { scroll: TourScroll; isFocused: () => boolean };
const scrollViews: ScrollEntry[] = [];

function focusedScroll(): TourScroll | undefined {
  return scrollViews.findLast((entry) => entry.isFocused())?.scroll;
}

/** Scrolls the open section so that `contentY` (a position inside its content) is right under the header. */
export function scrollSectionTo(contentY: number): void {
  focusedScroll()?.scrollTo(contentY);
}

/** Provided by scroll views with tour targets. */
export const TourScrollContext = createContext<TourScroll | undefined>(undefined);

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
  const target = useTourTarget(id);
  return (
    <View ref={target} collapsable={false} style={style} onLayout={onLayout}>
      {children}
    </View>
  );
}

/**
 * Marks an existing view as a tour target without wrapping it (keeps its own onLayout and style).
 * Give the view `ref={useTourTarget('id')}` and `collapsable={false}`.
 */
export function useTourTarget(id: string): (view: View | null) => void {
  const scroll = useContext(TourScrollContext);
  const navigation = useContext(NavigationContext);
  const latest = useRef({ scroll, navigation });
  latest.current = { scroll, navigation };
  const removeRef = useRef<(() => void) | null>(null);
  return useCallback(
    (view: View | null) => {
      removeRef.current?.();
      removeRef.current = view
        ? addTarget(id, {
            view,
            isFocused: () => latest.current.navigation?.isFocused() ?? true,
            scroll: () => latest.current.scroll ?? focusedScroll(),
          })
        : null;
    },
    [id],
  );
}

/** Gap between the header and a revealed element (room for the lit frame), and space kept below it. */
const REVEAL_GAP = 12;
const REVEAL_BOTTOM = 260;
/** Longer than the system's scroll animation. */
const SCROLL_MS = 600;

type ScrollParts = {
  /** The scroll view itself (its place on screen). */
  frame: View;
  /** Its content container (where the target sits inside the content). */
  content: View;
};

/** Where to scroll so that `contentY` ends up under the header. */
export function sectionOffset({
  contentY,
  gap,
  headerBottom,
  minOffset,
  contentHeight,
  frameHeight,
}: {
  contentY: number;
  gap: number;
  /** Where the header ends, from the top of the scroll view. */
  headerBottom: number;
  /** Scroll position of the very top: 0, or minus the header on iOS (content rests under it). */
  minOffset: number;
  contentHeight: number;
  frameHeight: number;
}): number {
  const wanted = contentY - headerBottom - gap;
  // 0 and further down: the scroll view itself stops at the end of the content.
  if (wanted >= 0) return wanted;
  // Above 0 (iOS, under the header) nothing stops it, so a short page must stay at its top.
  return Math.max(Math.min(wanted, contentHeight - frameHeight), minOffset);
}

/**
 * Tour scrolling for a scroll view. Spread `props` on the ScrollView and provide `scroll` in
 * TourScrollContext.
 *
 * iOS rests at a negative position (minus the header) under its transparent header, but React
 * Native's scrollTo cuts everything below 0 because it does not know the system's inset. The first
 * elements (section tabs) then stay behind the header. `scrollToOverflowEnabled` lifts that limit;
 * it is on only for the scroll itself, so nothing else (keyboard, end of page) changes.
 */
export function useTourScroll(
  scrollRef: RefObject<ScrollView | null>,
  headerBottom: number,
): { scroll: TourScroll; props: { scrollToOverflowEnabled?: boolean } } {
  const [pending, setPending] = useState<{ y: number } | null>(null);
  useEffect(() => {
    if (!pending) return undefined;
    scrollRef.current?.scrollTo({ y: pending.y, animated: true });
    const timer = setTimeout(() => setPending(null), SCROLL_MS);
    return () => clearTimeout(timer);
  }, [pending, scrollRef]);

  const scroll = useMemo<TourScroll>(() => {
    const parts = (): ScrollParts | null => {
      const node = scrollRef.current;
      if (!node) return null;
      const frame = node.getNativeScrollRef() as unknown as View | null;
      // Present at runtime (React Native's ScrollView), missing from its TypeScript types.
      const content = (node as unknown as { getInnerViewRef?: () => View | null }).getInnerViewRef?.();
      return frame && content ? { frame, content } : null;
    };
    const minOffset = Platform.OS === 'ios' ? -headerBottom : 0;
    const scrollTo = (contentY: number, gap = REVEAL_GAP) => {
      const view = parts();
      if (!view) return;
      view.frame.measureInWindow((_fx, _fy, _fw, frameHeight) => {
        view.content.measureInWindow((_cx, _cy, _cw, contentHeight) => {
          const y = sectionOffset({ contentY, gap, headerBottom, minOffset, contentHeight, frameHeight });
          if (Platform.OS === 'ios' && y < 0) setPending({ y });
          else scrollRef.current?.scrollTo({ y: Math.max(y, 0), animated: true });
        });
      });
    };
    return {
      scrollTo,
      reveal: (target, bottomRoom = REVEAL_BOTTOM) => {
        const view = parts();
        if (!view) return;
        view.frame.measureInWindow((_fx, frameY, _fw, frameHeight) => {
          target.measureInWindow((_x, y, _w, height) => {
            const top = y - frameY;
            if (top >= headerBottom && top + height <= frameHeight - bottomRoom) return;
            target.measureLayout(
              view.content,
              (_cx, contentY) => scrollTo(contentY),
              () => undefined,
            );
          });
        });
      },
      measureTop: (done) => {
        const view = parts();
        if (view) view.frame.measureInWindow((_x, y) => done(y + headerBottom));
        else done(null);
      },
    };
  }, [headerBottom, scrollRef]);

  const navigation = useContext(NavigationContext);
  useEffect(() => {
    const entry: ScrollEntry = { scroll, isFocused: () => navigation?.isFocused() ?? false };
    scrollViews.push(entry);
    return () => {
      const at = scrollViews.indexOf(entry);
      if (at >= 0) scrollViews.splice(at, 1);
    };
  }, [navigation, scroll]);

  return { scroll, props: pending ? { scrollToOverflowEnabled: true } : {} };
}
