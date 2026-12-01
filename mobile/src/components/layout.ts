import { useWindowDimensions, type ViewStyle } from 'react-native';

/**
 * Width breakpoints for iPad (and Android tablets). Everything is decided by the window width,
 * not the device: an iPad in Split View or Slide Over can be phone-narrow and then gets the
 * phone layout unchanged.
 */
export const TABLET_MIN_WIDTH = 700;
/** iPad in landscape (and the big 13" iPad in portrait): room for two columns side by side. */
export const WIDE_MIN_WIDTH = 1000;

/** Reading width of a single column on a tablet. */
export const CONTENT_MAX_WIDTH = 760;
/** Two columns side by side. */
export const WIDE_CONTENT_MAX_WIDTH = 1180;
/** Forms that only need a narrow column (sign in, onboarding, sheets). */
export const FORM_MAX_WIDTH = 520;

export type Layout = {
  width: number;
  height: number;
  /** Window is at least tablet width. */
  isTablet: boolean;
  /** Window is wide enough for two columns. */
  isWide: boolean;
  landscape: boolean;
};

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    isTablet: width >= TABLET_MIN_WIDTH,
    isWide: width >= WIDE_MIN_WIDTH,
    landscape: width > height,
  };
}

/**
 * Style for a scroll view's content container: centred and capped on tablets, untouched on
 * phones (returns undefined so phone styles stay exactly as they were).
 */
export function centeredContent(layout: Layout, maxWidth = CONTENT_MAX_WIDTH): ViewStyle | undefined {
  if (!layout.isTablet) return undefined;
  return { alignSelf: 'center', maxWidth, width: '100%' };
}
