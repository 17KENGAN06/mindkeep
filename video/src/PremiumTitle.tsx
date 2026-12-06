import { loadFont } from '@remotion/google-fonts/SpaceMono';
import { interpolate } from 'remotion';
import { BRAND, clamp, outCubic } from './Dopamine';

const { fontFamily: mono } = loadFont('normal', { weights: ['400', '700'], subsets: ['latin'] });

/**
 * Premium headline: thin rule + small tracked kicker, then wide-tracked mono lines that
 * reveal letter by letter (blur -> sharp). The last line can be the mint accent.
 * `f` and the times are in the scene's 30 fps units.
 */
export function PremiumTitle({
  f,
  from,
  to,
  kicker,
  lines,
  accent = true,
  top = 170,
}: {
  f: number;
  from: number;
  to: number;
  kicker?: string;
  lines: string[];
  accent?: boolean;
  top?: number;
}) {
  const out = interpolate(f, [to - 10, to], [1, 0], clamp);
  const rule = interpolate(f, [from, from + 14], [0, 1], { ...clamp, easing: outCubic });
  let n = 0;
  return (
    <div style={{ position: 'absolute', top, width: '100%', textAlign: 'center', fontFamily: mono, opacity: out }}>
      <div style={{ width: 120 * rule, height: 1, margin: '0 auto 18px', background: `linear-gradient(90deg, transparent, ${BRAND}, transparent)` }} />
      {kicker ? (
        <div
          style={{
            fontSize: 22,
            letterSpacing: '0.6em',
            paddingLeft: '0.6em',
            color: '#8d918f',
            marginBottom: 20,
            opacity: interpolate(f, [from + 4, from + 16], [0, 1], clamp),
          }}
        >
          {kicker}
        </div>
      ) : null}
      {lines.map((line, row) => {
        const isAccent = accent && row === lines.length - 1 && lines.length > 1;
        return (
          <div key={line} style={{ fontSize: 52, lineHeight: 1.35, letterSpacing: '0.24em', paddingLeft: '0.24em', whiteSpace: 'pre' }}>
            {line.split('').map((ch, i) => {
              const start = from + 8 + n * 0.9;
              n += 1;
              const p = interpolate(f, [start, start + 10], [0, 1], { ...clamp, easing: outCubic });
              return (
                <span
                  key={i}
                  style={{
                    display: 'inline-block',
                    opacity: p,
                    filter: `blur(${(1 - p) * 6}px)`,
                    transform: `translateY(${(1 - p) * 10}px)`,
                    color: isAccent ? BRAND : '#f1f2ef',
                    textShadow: isAccent ? `0 0 18px ${BRAND}66` : '0 0 18px rgba(255,255,255,0.12)',
                  }}
                >
                  {ch === ' ' ? ' ' : ch}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
