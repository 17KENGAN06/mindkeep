import type { ViewStyle } from 'react-native';
import type { ThemeMode } from '../theme';

/**
 * "Quiet premium" brand surfaces for the dark theme (docs/design/quiet-premium-mockup.html, H+):
 * the main actions are dark with a mint hairline that is brighter along the top edge, instead of a
 * flat mint slab. The light theme keeps the solid brand fill (dark green with white text), which
 * already reads well on white. Plain RN styles (New Architecture boxShadow / backgroundImage), so
 * the same code draws on iOS, iPadOS and Android.
 */

/** Ivory label colour on dark brand surfaces. */
export const IVORY = '#eef3f0';

/** Mint hairline (rest / pressed) and its brighter top edge. */
const EDGE = 'rgba(143, 230, 192, 0.42)';
const EDGE_PRESSED = 'rgba(143, 230, 192, 0.8)';
const TOP_LIGHT = 'inset 0 1px 0 rgba(190, 250, 222, 0.22)';

/** Primary button / submit: dark fill, faint mint glow from the top, mint hairline. */
export function primarySurface(theme: ThemeMode, brand: string, pressed: boolean): ViewStyle {
  if (theme === 'light') return { backgroundColor: pressed ? `${brand}d9` : brand };
  return {
    backgroundColor: pressed ? '#16211c' : '#111915',
    experimental_backgroundImage: pressed
      ? 'radial-gradient(120% 90% at 50% 0%, rgba(143, 230, 192, 0.16) 0%, transparent 70%), linear-gradient(180deg, #18241f 0%, #111a16 100%)'
      : 'radial-gradient(120% 90% at 50% 0%, rgba(143, 230, 192, 0.1) 0%, transparent 70%), linear-gradient(180deg, #151f1a 0%, #0e1512 100%)',
    borderColor: pressed ? EDGE_PRESSED : EDGE,
    borderWidth: 1,
    boxShadow: `${TOP_LIGHT}, 0 1px 0 rgba(0, 0, 0, 0.4)`,
  };
}

/** Label / icon colour on a primarySurface. */
export function onPrimary(theme: ThemeMode, onBrand: string): string {
  return theme === 'light' ? onBrand : IVORY;
}

/**
 * The "+" in the tab bar: dark disc, mint ring, then a ring of the bar colour and a faint outer
 * mint ring, so it sits in the bar like a set stone.
 */
export function addSurface(theme: ThemeMode, brand: string, bar: string, pressed: boolean): ViewStyle {
  if (theme === 'light') return { backgroundColor: pressed ? `${brand}d9` : brand };
  return {
    backgroundColor: '#111915',
    experimental_backgroundImage: pressed
      ? 'radial-gradient(100% 100% at 50% 0%, rgba(143, 230, 192, 0.22) 0%, transparent 75%)'
      : 'radial-gradient(100% 100% at 50% 0%, rgba(143, 230, 192, 0.12) 0%, transparent 75%)',
    borderColor: pressed ? brand : 'rgba(143, 230, 192, 0.7)',
    borderWidth: 1.5,
    boxShadow: `${TOP_LIGHT}, 0 0 0 5px ${bar}, 0 0 0 6px rgba(143, 230, 192, 0.18)`,
  };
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

