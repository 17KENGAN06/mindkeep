import { loadFont as loadSyne } from '@remotion/google-fonts/Syne';
import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { interpolate } from 'remotion';
import { BRAND, clamp, outCubic } from './Dopamine';

export const { fontFamily: display } = loadSyne('normal', { weights: ['500', '700'], subsets: ['latin'] });
export const { fontFamily: monoUI } = loadMono('normal', { weights: ['400', '700'], subsets: ['latin'] });

/** Midnight glass palette for on-screen UI. */
export const UI = {
  glass: 'linear-gradient(180deg, rgba(28,38,54,0.62) 0%, rgba(10,14,22,0.72) 100%)',
  border: 'rgba(170,200,235,0.16)',
  text: '#eef2f7',
  muted: '#8a97a8',
  accent: BRAND,
};

/** In/out animation helper: slide + blur in, fade out (times in 30 fps units). */
export function useReveal(f: number, from: number, to: number) {
  const p = interpolate(f, [from, from + 14], [0, 1], { ...clamp, easing: outCubic });
  const out = interpolate(f, [to - 10, to], [1, 0], clamp);
  return { opacity: p * out, transform: `translateY(${(1 - p) * 18}px) scale(${0.97 + 0.03 * p})`, filter: `blur(${(1 - p) * 8}px)` };
}

/** Frosted midnight card. */
export function Glass({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div
      style={{
        background: UI.glass,
        border: `1px solid ${UI.border}`,
        borderRadius: 26,
        boxShadow: '0 20px 60px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.08)',
        backdropFilter: 'blur(14px)',
        padding: '26px 30px',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function Kicker({ children, color = UI.accent }: { children: React.ReactNode; color?: string }) {
  return (
    <div style={{ fontFamily: monoUI, fontWeight: 700, fontSize: 18, letterSpacing: '0.32em', color, textTransform: 'uppercase' }}>{children}</div>
  );
}

/** Thin progress bar. */
export function Bar({ value, color = UI.accent }: { value: number; color?: string }) {
  return (
    <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
      <div style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, height: '100%', borderRadius: 3, background: color, boxShadow: `0 0 12px ${color}` }} />
    </div>
  );
}
