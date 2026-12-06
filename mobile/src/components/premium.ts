import type { ViewStyle } from 'react-native';
import type { ThemeMode } from '../theme';

/**
 * Brand surfaces shared by the app's controls. Buttons and the "+" use a solid brand fill with a thin outer ring in both
 * themes (same as the site); checkboxes and the PRO chip keep a mint hairline in the dark theme.
 */

/** Mint hairline (rest / pressed) and its brighter top edge. */
const EDGE = 'rgba(143, 230, 192, 0.42)';
const TOP_LIGHT = 'inset 0 1px 0 rgba(190, 250, 222, 0.22)';

/**
 * Primary button / submit: solid brand fill and a thin brand ring a few points outside the edge,
 * the same as the site's primary Button (mk-primary). Dark theme: mint. Light theme: green.
 */
export function primarySurface(theme: ThemeMode, brand: string, pressed: boolean): ViewStyle {
  return {
    backgroundColor: pressed ? `${brand}d9` : brand,
    outlineColor: theme === 'light' ? 'rgba(11, 122, 85, 0.45)' : 'rgba(143, 230, 192, 0.55)',
    outlineOffset: 3,
    outlineStyle: 'solid',
    outlineWidth: 1,
    // The ring is drawn outside the button, so it must not be clipped.
    overflow: 'visible',
  };
}

/** Label / icon colour on a primarySurface. */
export function onPrimary(_theme: ThemeMode, onBrand: string): string {
  return onBrand;
}

/**
 * The "+" in the tab bar: the main action, so the same fill and ring as a primary button,
 * ring included.
 */
export function addSurface(theme: ThemeMode, brand: string, _bar: string, pressed: boolean): ViewStyle {
  return { ...primarySurface(theme, brand, pressed), outlineColor: theme === 'light' ? `${brand}55` : `${brand}66` };
}

/** Ticked checkbox: mint ring with a faint mint tint (dark); solid brand on light. */
export function checkedFill(theme: ThemeMode, brand: string): string {
  return theme === 'light' ? brand : 'rgba(143, 230, 192, 0.14)';
}

/** Tick colour inside a checked box. */
export function checkedInk(theme: ThemeMode, brand: string, onBrand: string): string {
  return theme === 'light' ? onBrand : brand;
}

/** Outline chip (PRO): mint hairline with the brighter top edge, mint text. */
export function outlineChip(theme: ThemeMode, brand: string): ViewStyle {
  return {
    backgroundColor: `${brand}14`,
    borderColor: theme === 'light' ? `${brand}8c` : EDGE,
    borderWidth: 1,
    boxShadow: theme === 'light' ? undefined : TOP_LIGHT,
  };
}

