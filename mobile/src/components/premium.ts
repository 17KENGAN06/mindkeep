import type { ViewStyle } from 'react-native';
import type { ThemeMode } from '../theme';

/**
 * Brand surfaces shared by the app's controls. Buttons and the "+" use a solid brand fill inside a thin ring in both
 * themes (same as the site); checkboxes and the PRO chip keep a mint hairline in the dark theme.
 */

/** Mint hairline (rest / pressed) and its brighter top edge. */
const EDGE = 'rgba(143, 230, 192, 0.42)';
const TOP_LIGHT = 'inset 0 1px 0 rgba(190, 250, 222, 0.22)';

/**
 * Primary button / submit: a thin brand ring on the button's own edge. The solid fill inside it is
 * <PrimaryFill />, a few points smaller, so the button is exactly as big as the plain ones next to
 * it (site: mk-primary). Dark theme: mint. Light theme: green.
 */
export function primarySurface(theme: ThemeMode, pressed: boolean): ViewStyle {
  return {
    backgroundColor: 'transparent',
    borderColor: theme === 'light' ? 'rgba(11, 122, 85, 0.45)' : 'rgba(143, 230, 192, 0.55)',
    borderWidth: 1,
    opacity: pressed ? 0.85 : 1,
  };
}

/** Label / icon colour on a primarySurface. */
export function onPrimary(_theme: ThemeMode, onBrand: string): string {
  return onBrand;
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

