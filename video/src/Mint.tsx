import { BRAND } from './Dopamine';

/** Shared colours: the pale mint character with a soft green glow (as on the brand sheet). */
export const MINT = { color: '#cdeadc', light: '#f3fcf7', dark: '#8db4a3', outline: '#557a6a' } as const;
export const GREY = { color: '#d9dcdb', light: '#f4f5f4', dark: '#8f9493', outline: '#4a4f4e' } as const;

/** Soft green halo around whatever it wraps (the mint character). */
export function MintGlow({ power = 1, children }: { power?: number; children: React.ReactNode }) {
  return (
    <g style={{ filter: `drop-shadow(0 0 ${5 * power}px #bdeed6) drop-shadow(0 0 ${16 * power}px ${BRAND}55)` }}>{children}</g>
  );
}
