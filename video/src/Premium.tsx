import { interpolate } from 'remotion';
import { BRAND, BRAND_DEEP, clamp, rand } from './Dopamine';

// Premium set pieces for the nutrition reel: food with real materials, a sunlit kitchen, a park at
// sunrise, a calm bedroom, a studio for the finale. All SVG, layered for depth, gently animated.

export const CREAM = '#f6ecd9';
export const WARM = '#ffd9a6';
const WOOD_A = '#7a5236';
const WOOD_B = '#a47a52';
const SALMON_A = '#ff8f7a';
const SALMON_B = '#ffb39a';

/** Out-of-focus light circles drifting slowly. */
export function Bokeh({ id, t, n = 18, area, colors, size = [30, 110], opacity = 0.18 }: { id: string; t: number; n?: number; area: [number, number, number, number]; colors: string[]; size?: [number, number]; opacity?: number }) {
  const [x0, y0, w, h] = area;
  return (
    <g>
      <defs>
        {colors.map((c, i) => (
          <radialGradient key={i} id={`${id}-b${i}`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor={c} stopOpacity={1} />
            <stop offset="65%" stopColor={c} stopOpacity={0.5} />
            <stop offset="100%" stopColor={c} stopOpacity={0} />
          </radialGradient>
        ))}
      </defs>
      {Array.from({ length: n }, (_, k) => {
        const r = size[0] + rand(k * 5 + 1) * (size[1] - size[0]);
        const x = x0 + ((rand(k * 3 + 2) * w + t * (0.2 + rand(k) * 0.5)) % w);
        const y = y0 + rand(k * 7 + 4) * h + Math.sin(t / 40 + k) * 10;
        const o = opacity * (0.5 + 0.5 * Math.sin(t / 30 + k * 1.7));
        return <circle key={k} cx={x} cy={y} r={r} fill={`url(#${id}-b${k % colors.length})`} opacity={o} />;
      })}
    </g>
  );
}

/** A ceramic bowl; ingredients drop in one by one (`t` in frames, `at` = first drop). */
export function PokeBowl({ id, x, y, s = 1, t, at = 0, steam = true }: { id: string; x: number; y: number; s?: number; t: number; at?: number; steam?: boolean }) {
  const drop = (k: number) => {
    const p = interpolate(t, [at + k * 10 - 12, at + k * 10], [0, 1], { ...clamp, easing: (q) => q * q });
    const bounce = t > at + k * 10 && t < at + k * 10 + 8 ? Math.sin(((t - at - k * 10) / 8) * Math.PI) * 5 : 0;
    return { p, dy: -(1 - p) * 520 - bounce };
  };
  const rice = drop(0);
  const salmon = drop(1);
  const avo = drop(2);
  const veg = drop(3);
  const top = drop(4);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <defs>
        <radialGradient id={`${id}-bowl`} cx="0.45" cy="0.3" r="0.8">
          <stop offset="0%" stopColor="#3c4a46" />
          <stop offset="60%" stopColor="#1e2826" />
          <stop offset="100%" stopColor="#0f1514" />
        </radialGradient>
        <linearGradient id={`${id}-rim`} x1="0" x2="1">
          <stop offset="0%" stopColor="#5d6d69" />
          <stop offset="50%" stopColor="#c9d8d2" />
          <stop offset="100%" stopColor="#4a5753" />
        </linearGradient>
        <linearGradient id={`${id}-salmon`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor={SALMON_B} />
          <stop offset="100%" stopColor={SALMON_A} />
        </linearGradient>
        <linearGradient id={`${id}-avo`} x1="0" x2="1">
          <stop offset="0%" stopColor="#3f8a4f" />
          <stop offset="35%" stopColor="#9ed36a" />
          <stop offset="100%" stopColor="#e4f1a6" />
        </linearGradient>
        <radialGradient id={`${id}-rice`} cx="0.5" cy="0.4" r="0.6">
          <stop offset="0%" stopColor="#fffaf0" />
          <stop offset="100%" stopColor="#e9dfcc" />
        </radialGradient>
        <filter id={`${id}-soft`}>
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      {/* Shadow */}
      <ellipse cx={0} cy={92} rx={230} ry={36} fill="#000" opacity={0.55} filter={`url(#${id}-soft)`} />
      {/* Bowl body */}
      <path d="M-210,0 Q-200,110 0,118 Q200,110 210,0 Z" fill={`url(#${id}-bowl)`} />
      <path d="M-180,40 Q-120,96 0,100" stroke="#ffffff" strokeOpacity={0.12} strokeWidth={6} fill="none" />
      <ellipse cx={0} cy={0} rx={212} ry={58} fill="#161d1c" />
      {/* Rice */}
      <g opacity={rice.p} transform={`translate(0 ${rice.dy})`}>
        <ellipse cx={0} cy={4} rx={186} ry={46} fill={`url(#${id}-rice)`} />
        {Array.from({ length: 60 }, (_, k) => (
          <ellipse key={k} cx={-170 + rand(k + 3) * 340} cy={-20 + rand(k * 7 + 1) * 46} rx={6} ry={2.6} fill="#ffffff" opacity={0.7} transform={`rotate(${rand(k) * 180} ${-170 + rand(k + 3) * 340} ${-20 + rand(k * 7 + 1) * 46})`} />
        ))}
      </g>
      {/* Salmon slices */}
      <g opacity={salmon.p} transform={`translate(0 ${salmon.dy})`}>
        {[0, 1, 2, 3].map((k) => (
          <g key={k} transform={`translate(${-120 + k * 34} ${-6 + (k % 2) * 6}) rotate(${-18 + k * 6})`}>
            <path d="M-30,-14 Q0,-26 30,-14 Q34,6 0,14 Q-34,6 -30,-14 Z" fill={`url(#${id}-salmon)`} />
            {[-14, 0, 14].map((dx) => (
              <path key={dx} d={`M${dx - 6},-12 Q${dx},0 ${dx - 4},10`} stroke="#fff3ea" strokeOpacity={0.75} strokeWidth={2.4} fill="none" />
            ))}
          </g>
        ))}
      </g>
      {/* Avocado fan */}
      <g opacity={avo.p} transform={`translate(0 ${avo.dy})`}>
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k} transform={`translate(${60 + k * 18} ${-10 + k * 3}) rotate(${-30 + k * 12})`}>
            <path d="M-8,-30 Q20,-20 14,24 Q0,34 -12,22 Q-20,-8 -8,-30 Z" fill={`url(#${id}-avo)`} />
          </g>
        ))}
      </g>
      {/* Cucumber, edamame, radish */}
      <g opacity={veg.p} transform={`translate(0 ${veg.dy})`}>
        {[0, 1, 2].map((k) => (
          <g key={k} transform={`translate(${-60 + k * 28} ${26 + (k % 2) * 4})`}>
            <ellipse cx={0} cy={0} rx={16} ry={9} fill="#2f6b3a" />
            <ellipse cx={0} cy={0} rx={13} ry={7} fill="#cfe9b4" />
            <ellipse cx={0} cy={0} rx={5} ry={2.6} fill="#9fcf7f" />
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5].map((k) => (
          <ellipse key={k} cx={20 + k * 14} cy={28 + (k % 2) * 5} rx={7} ry={6} fill={k % 2 ? '#7cc95a' : '#92d66c'} />
        ))}
        {[0, 1].map((k) => (
          <g key={k} transform={`translate(${150 - k * 26} ${16 + k * 8})`}>
            <ellipse cx={0} cy={0} rx={13} ry={8} fill="#ffb3c2" />
            <ellipse cx={0} cy={0} rx={8} ry={4.6} fill="#fff1f4" />
          </g>
        ))}
      </g>
      {/* Sesame + herbs */}
      <g opacity={top.p} transform={`translate(0 ${top.dy})`}>
        {Array.from({ length: 26 }, (_, k) => (
          <ellipse key={k} cx={-150 + rand(k * 11) * 300} cy={-24 + rand(k * 13) * 50} rx={2.6} ry={1.4} fill={k % 3 ? CREAM : '#2a2622'} />
        ))}
        {[0, 1, 2].map((k) => (
          <path key={k} d={`M${-20 + k * 20},-34 q6,-10 14,-2 q-8,8 -14,2 z`} fill={BRAND} opacity={0.9} />
        ))}
      </g>
      {/* Rim */}
      <ellipse cx={0} cy={0} rx={212} ry={58} fill="none" stroke={`url(#${id}-rim)`} strokeWidth={6} />
      {/* Steam */}
      {steam
        ? [0, 1, 2].map((k) => {
            const ph = (t / 40 + k / 3) % 1;
            return (
              <path
                key={k}
                d={`M${-40 + k * 40},${-40 - ph * 200} q20,-30 0,-60 q-20,-30 0,-60`}
                stroke="#ffffff"
                strokeOpacity={0.18 * Math.sin(Math.PI * ph) * rice.p}
                strokeWidth={10}
                fill="none"
                strokeLinecap="round"
                filter={`url(#${id}-soft)`}
              />
            );
          })
        : null}
    </g>
  );
}

/** A glossy burger with layers and sesame. */
export function Burger({ id, x, y, s = 1, rot = 0 }: { id: string; x: number; y: number; s?: number; rot?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <defs>
        <linearGradient id={`${id}-bun`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#f2b868" />
          <stop offset="60%" stopColor="#d48b3f" />
          <stop offset="100%" stopColor="#a8622a" />
        </linearGradient>
        <linearGradient id={`${id}-patty`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#6a3b26" />
          <stop offset="100%" stopColor="#3a1f14" />
        </linearGradient>
      </defs>
      <path d="M-62,-6 Q-62,-58 0,-60 Q62,-58 62,-6 Z" fill={`url(#${id}-bun)`} />
      <path d="M-40,-46 Q-10,-58 24,-50" stroke="#fff3d6" strokeOpacity={0.5} strokeWidth={6} fill="none" strokeLinecap="round" />
      {[[-28, -40], [-4, -48], [20, -40], [-14, -28], [34, -26], [6, -32]].map(([sx, sy], k) => (
        <ellipse key={k} cx={sx} cy={sy} rx={4.6} ry={2.6} fill="#fff6dc" transform={`rotate(${k * 30} ${sx} ${sy})`} />
      ))}
      <path d="M-68,-4 Q-48,10 -26,-2 Q-4,12 18,-2 Q40,10 68,-4 L68,6 L-68,6 Z" fill="#6cc24a" />
      <path d="M-64,4 L64,4 L58,14 L-58,14 Z" fill="#ff7a5e" opacity={0.9} />
      <rect x={-64} y={12} width={128} height={22} rx={10} fill={`url(#${id}-patty)`} />
      <path d="M-66,30 L66,30 L60,40 Q0,52 -60,40 Z" fill="#ffd25e" />
      <path d="M-60,40 L60,40 Q60,60 0,62 Q-60,60 -60,40 Z" fill={`url(#${id}-bun)`} />
    </g>
  );
}

/** A sunlit kitchen: window with a garden, rays, shelves, pendant lamps, marble counter. */
export function KitchenSet({ id, t, counterY = 1180 }: { id: string; t: number; counterY?: number }) {
  const sway = Math.sin(t / 30) * 6;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-wall`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#1d2523" />
          <stop offset="100%" stopColor="#121816" />
        </linearGradient>
        <linearGradient id={`${id}-sky`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#bfe9d2" />
          <stop offset="55%" stopColor="#f4ecd2" />
          <stop offset="100%" stopColor="#ffd9a6" />
        </linearGradient>
        <linearGradient id={`${id}-ray`} x1="1" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={WARM} stopOpacity={0.5} />
          <stop offset="100%" stopColor={WARM} stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}-wood`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={WOOD_B} />
          <stop offset="100%" stopColor={WOOD_A} />
        </linearGradient>
        <linearGradient id={`${id}-marble`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#f3efe8" />
          <stop offset="50%" stopColor="#ded8cd" />
          <stop offset="100%" stopColor="#c9c2b6" />
        </linearGradient>
        <linearGradient id={`${id}-front`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#24433a" />
          <stop offset="100%" stopColor="#0f1d19" />
        </linearGradient>
        <radialGradient id={`${id}-lamp`} cx="0.5" cy="0" r="0.9">
          <stop offset="0%" stopColor={WARM} stopOpacity={0.55} />
          <stop offset="100%" stopColor={WARM} stopOpacity={0} />
        </radialGradient>
        <filter id={`${id}-blur`}>
          <feGaussianBlur stdDeviation="20" />
        </filter>
        <filter id={`${id}-blur2`}>
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <clipPath id={`${id}-win`}>
          <rect x={540} y={260} width={460} height={680} rx={10} />
        </clipPath>
      </defs>
      <rect x={-200} y={-200} width={1480} height={2400} fill={`url(#${id}-wall)`} />
      {/* Backsplash tiles */}
      <g opacity={0.5}>
        {Array.from({ length: 9 }, (_, r) =>
          Array.from({ length: 12 }, (_, c) => (
            <rect key={`${r}-${c}`} x={-40 + c * 96 + (r % 2) * 48} y={counterY - 360 + r * 40} width={92} height={36} rx={4} fill="#22302c" stroke="#2c3b36" strokeWidth={1.5} />
          )),
        )}
      </g>
      {/* Window with a garden */}
      <g clipPath={`url(#${id}-win)`}>
        <rect x={540} y={260} width={460} height={680} fill={`url(#${id}-sky)`} />
        <g filter={`url(#${id}-blur2)`}>
          {Array.from({ length: 8 }, (_, k) => (
            <ellipse key={k} cx={540 + k * 70 + Math.sin(t / 50 + k) * 6} cy={760 + rand(k) * 80} rx={90} ry={110} fill={k % 2 ? '#4f9a6c' : '#6db582'} opacity={0.85} />
          ))}
          <ellipse cx={820} cy={420} rx={90} ry={90} fill="#fff6dc" opacity={0.85} />
        </g>
      </g>
      <rect x={540} y={260} width={460} height={680} rx={10} fill="none" stroke="#2b3532" strokeWidth={18} />
      <line x1={770} x2={770} y1={260} y2={940} stroke="#2b3532" strokeWidth={12} />
      <line x1={540} x2={1000} y1={590} y2={590} stroke="#2b3532" strokeWidth={10} />
      <rect x={520} y={936} width={500} height={18} rx={6} fill="#3a4642" />
      {/* Plants on the sill */}
      {[600, 940].map((px, k) => (
        <g key={px} transform={`translate(${px} 936)`}>
          <path d="M-26,0 L26,0 L20,-46 L-20,-46 Z" fill={k ? '#c9a27a' : '#e9e2d6'} />
          {[-40, -15, 10, 35].map((a, i) => (
            <ellipse key={i} cx={Math.sin(((a + sway) * Math.PI) / 180) * 40} cy={-70 - i * 6} rx={14} ry={40} fill={i % 2 ? '#3f8a55' : '#5fae73'} transform={`rotate(${a + sway} 0 -46)`} />
          ))}
        </g>
      ))}
      {/* Sun rays and dust */}
      <polygon points={`540,280 1000,260 ${700 + sway * 4},1500 ${-120 + sway * 4},1500`} fill={`url(#${id}-ray)`} filter={`url(#${id}-blur)`} />
      {Array.from({ length: 50 }, (_, k) => {
        const yy = 360 + ((rand(k) * 1000 + t * (0.5 + rand(k + 4))) % 1000);
        const xx = 260 + rand(k * 3) * 640 - (yy - 360) * 0.35;
        return <circle key={k} cx={xx} cy={yy} r={1 + rand(k * 7) * 2.2} fill="#fff3d6" opacity={0.45 * Math.abs(Math.sin(t / 14 + k))} />;
      })}
      {/* Open shelf with jars */}
      <rect x={40} y={520} width={420} height={14} rx={4} fill={`url(#${id}-wood)`} />
      {[
        { x: 80, h: 70, c: '#e9dfc8' },
        { x: 150, h: 90, c: '#cfe6d8' },
        { x: 230, h: 60, c: '#f3c9a8' },
        { x: 300, h: 80, c: '#e9dfc8' },
        { x: 380, h: 64, c: '#bfe0c9' },
      ].map((j, k) => (
        <g key={k}>
          <rect x={j.x - 24} y={520 - j.h} width={48} height={j.h} rx={10} fill="#ffffff" opacity={0.1} stroke="#ffffff" strokeOpacity={0.25} strokeWidth={2} />
          <rect x={j.x - 20} y={520 - j.h * 0.6} width={40} height={j.h * 0.6 - 4} rx={8} fill={j.c} opacity={0.7} />
          <rect x={j.x - 18} y={520 - j.h - 8} width={36} height={10} rx={3} fill={`url(#${id}-wood)`} />
        </g>
      ))}
      {/* Pendant lamps */}
      {[200, 420].map((lx, k) => (
        <g key={lx} transform={`rotate(${Math.sin(t / 40 + k) * 1.2} ${lx} 0)`}>
          <line x1={lx} x2={lx} y1={-20} y2={180} stroke="#2c3432" strokeWidth={3} />
          <path d={`M${lx - 44},230 Q${lx},150 ${lx + 44},230 Z`} fill="#c9a27a" />
          <ellipse cx={lx} cy={230} rx={44} ry={8} fill="#fff3d6" />
          <ellipse cx={lx} cy={360} rx={180} ry={190} fill={`url(#${id}-lamp)`} opacity={0.6} />
        </g>
      ))}
      {/* Counter: marble top, dark-green fronts */}
      <rect x={-60} y={counterY} width={1200} height={46} rx={10} fill={`url(#${id}-marble)`} />
      {Array.from({ length: 6 }, (_, k) => (
        <path key={k} d={`M${k * 200 - 40},${counterY + 8} q60,10 120,2 t120,8`} stroke="#b8b0a3" strokeOpacity={0.45} strokeWidth={2} fill="none" />
      ))}
      <rect x={-60} y={counterY} width={1200} height={3} fill="#ffffff" opacity={0.6} />
      <rect x={-60} y={counterY + 46} width={1200} height={800} fill={`url(#${id}-front)`} />
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <rect x={-40 + k * 230} y={counterY + 70} width={210} height={300} rx={8} fill="none" stroke="#2f5247" strokeWidth={3} />
          <rect x={60 + k * 230} y={counterY + 90} width={10} height={60} rx={5} fill="#c9a27a" />
        </g>
      ))}
    </g>
  );
}

/** A park at sunrise with depth: sky, sun, hills, three tree layers, path, leaves, birds. */
export function ParkSet({ id, t, s }: { id: string; t: number; s: number }) {
  const trees = (speed: number, y: number, a: string, b: string, h: number, seed: number, n = 9, gap = 300) => (
    <g>
      {Array.from({ length: n }, (_, k) => {
        const x = ((k * gap - s * speed) % (n * gap) + n * gap) % (n * gap) - 260;
        const th = h * (0.75 + rand(k + seed) * 0.5);
        const w = 110 + rand(k * 3 + seed) * 50;
        return (
          <g key={k}>
            <rect x={x + 56} y={y - th * 0.36} width={16} height={th * 0.36} rx={6} fill={b} />
            <ellipse cx={x + 64} cy={y - th * 0.55} rx={w} ry={th * 0.42} fill={b} />
            <ellipse cx={x + 44} cy={y - th * 0.62} rx={w * 0.7} ry={th * 0.3} fill={a} opacity={0.9} />
          </g>
        );
      })}
    </g>
  );
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#102522" />
          <stop offset="45%" stopColor="#2f6b58" />
          <stop offset="78%" stopColor="#f4dcb4" />
          <stop offset="100%" stopColor="#ffc99a" />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#fff4dc" stopOpacity={1} />
          <stop offset="40%" stopColor={WARM} stopOpacity={0.7} />
          <stop offset="100%" stopColor={WARM} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-path`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#3a4a44" />
          <stop offset="100%" stopColor="#1a2522" />
        </linearGradient>
        <linearGradient id={`${id}-grass`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#2f6b4a" />
          <stop offset="100%" stopColor="#10241b" />
        </linearGradient>
        <filter id={`${id}-b1`}>
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id={`${id}-b2`}>
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <filter id={`${id}-b3`}>
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <rect x={-200} y={-200} width={1480} height={2400} fill={`url(#${id}-sky)`} />
      {/* Sun with rays */}
      <circle cx={760} cy={1040} r={360} fill={`url(#${id}-sun)`} />
      <circle cx={760} cy={1040} r={78} fill="#fff6e2" />
      {Array.from({ length: 12 }, (_, k) => {
        const a = (k / 12) * Math.PI * 2 + t / 200;
        return <line key={k} x1={760} y1={1040} x2={760 + Math.cos(a) * 900} y2={1040 + Math.sin(a) * 900} stroke={WARM} strokeOpacity={0.06} strokeWidth={40} />;
      })}
      {/* Soft clouds */}
      <g filter={`url(#${id}-b3)`} opacity={0.5}>
        {[0, 1, 2].map((k) => (
          <ellipse key={k} cx={((k * 420 + t * 0.8) % 1500) - 200} cy={620 + k * 90} rx={200} ry={40} fill="#ffe9cc" />
        ))}
      </g>
      {/* Birds */}
      {[0, 1, 2].map((k) => {
        const bx = ((t * (3 + k) + k * 300) % 1400) - 200;
        const by = 760 - k * 40 + Math.sin(t / 6 + k) * 6;
        const flap = Math.sin(t / 2 + k) * 8;
        return <path key={k} d={`M${bx - 16},${by} q8,${-flap} 16,0 q8,${-flap} 16,0`} stroke="#1b3a31" strokeWidth={3} fill="none" />;
      })}
      {/* Hills */}
      <path d="M-100,1200 Q200,1080 520,1150 T1180,1110 L1180,1300 L-100,1300 Z" fill="#2c5a4a" opacity={0.85} filter={`url(#${id}-b2)`} />
      <g filter={`url(#${id}-b1)`}>{trees(0.15, 1200, '#3f7a62', '#2a5546', 300, 1)}</g>
      <rect x={-200} y={1060} width={1480} height={200} fill="#fff1dc" opacity={0.12} filter={`url(#${id}-b3)`} />
      <g filter={`url(#${id}-b2)`}>{trees(0.35, 1330, '#4f9a6c', '#1f4a3a', 440, 7)}</g>
      {/* Lamp posts */}
      {Array.from({ length: 4 }, (_, k) => {
        const x = ((k * 420 - s * 0.6) % 1680 + 1680) % 1680 - 200;
        return (
          <g key={k}>
            <rect x={x} y={1170} width={8} height={260} fill="#1a2522" />
            <circle cx={x + 4} cy={1166} r={14} fill="#fff1d6" />
            <circle cx={x + 4} cy={1166} r={50} fill={WARM} opacity={0.18} filter={`url(#${id}-b2)`} />
          </g>
        );
      })}
      {/* Grass and path */}
      <rect x={-200} y={1430} width={1480} height={600} fill={`url(#${id}-grass)`} />
      <path d="M-200,1440 L1280,1440 L1280,1520 L-200,1520 Z" fill={`url(#${id}-path)`} />
      <rect x={-200} y={1438} width={1480} height={3} fill="#fff1d6" opacity={0.35} />
      {Array.from({ length: 9 }, (_, k) => {
        const x = ((k * 170 - s) % 1530 + 1530) % 1530 - 170;
        return <rect key={k} x={x} y={1474} width={80} height={4} rx={2} fill="#ffffff" opacity={0.12} />;
      })}
      {/* Falling leaves */}
      {Array.from({ length: 14 }, (_, k) => {
        const lx = ((rand(k) * 1300 - s * (0.8 + rand(k + 2))) % 1300 + 1300) % 1300 - 100;
        const ly = (rand(k * 5) * 1400 + t * (1 + rand(k * 3))) % 1500;
        return <ellipse key={k} cx={lx} cy={ly + 300} rx={8} ry={4} fill={k % 3 ? '#9ed36a' : WARM} opacity={0.6} transform={`rotate(${t * 4 + k * 40} ${lx} ${ly + 300})`} />;
      })}
    </g>
  );
}

/** Foreground bushes in the park, out of focus. */
export function ParkFront({ id, s }: { id: string; s: number }) {
  return (
    <g style={{ filter: 'blur(12px)' }}>
      {Array.from({ length: 7 }, (_, k) => {
        const x = ((k * 360 - s * 1.6) % 2520 + 2520) % 2520 - 300;
        return <ellipse key={`${id}${k}`} cx={x} cy={1880} rx={220} ry={160} fill={k % 2 ? '#0b1a14' : '#10261c'} />;
      })}
    </g>
  );
}

/** A calm bedroom corner: window with sheer curtains, plant, rug, art. */
export function RoomSet({ id, t, floor = 1400 }: { id: string; t: number; floor?: number }) {
  const sway = Math.sin(t / 26) * 10;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-wall`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#23302c" />
          <stop offset="100%" stopColor="#141c19" />
        </linearGradient>
        <linearGradient id={`${id}-light`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#fff1d6" />
          <stop offset="100%" stopColor="#ffd9a6" />
        </linearGradient>
        <linearGradient id={`${id}-floor`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#6b4a33" />
          <stop offset="100%" stopColor="#3a281c" />
        </linearGradient>
        <linearGradient id={`${id}-beam`} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#fff1d6" stopOpacity={0.45} />
          <stop offset="100%" stopColor="#fff1d6" stopOpacity={0} />
        </linearGradient>
        <filter id={`${id}-blur`}>
          <feGaussianBlur stdDeviation="22" />
        </filter>
      </defs>
      <rect x={-200} y={-200} width={1480} height={2400} fill={`url(#${id}-wall)`} />
      {/* Window */}
      <rect x={640} y={300} width={360} height={760} rx={8} fill={`url(#${id}-light)`} opacity={0.9} />
      <line x1={820} x2={820} y1={300} y2={1060} stroke="#2b3532" strokeWidth={10} />
      <rect x={640} y={300} width={360} height={760} rx={8} fill="none" stroke="#2b3532" strokeWidth={16} />
      {/* Sheer curtains moving */}
      <path d={`M620,280 Q${660 + sway},680 ${640 - sway},1080 L700,1080 Q${720 + sway},680 690,280 Z`} fill="#ffffff" opacity={0.25} />
      <path d={`M1020,280 Q${980 - sway},680 ${1000 + sway},1080 L950,1080 Q${930 - sway},680 960,280 Z`} fill="#ffffff" opacity={0.25} />
      <polygon points={`640,320 1000,300 ${700 + sway * 3},${floor + 40} ${-120 + sway * 3},${floor + 40}`} fill={`url(#${id}-beam)`} filter={`url(#${id}-blur)`} />
      {/* Framed art */}
      <rect x={120} y={420} width={260} height={320} rx={6} fill="#e9e2d6" />
      <rect x={140} y={440} width={220} height={280} fill="#2f6b58" />
      <circle cx={250} cy={560} r={60} fill={WARM} opacity={0.9} />
      <path d="M140,720 Q220,620 300,680 T360,640 L360,720 Z" fill="#1f4a3d" />
      {/* Plant */}
      <g transform={`translate(160 ${floor})`}>
        <path d="M-50,0 L50,0 L40,-110 L-40,-110 Z" fill="#e9e2d6" />
        {[-50, -25, 0, 25, 50].map((a, i) => (
          <ellipse key={i} cx={0} cy={-230} rx={26} ry={120} fill={i % 2 ? '#3f8a55' : '#5fae73'} transform={`rotate(${a + Math.sin(t / 24 + i) * 3} 0 -110)`} />
        ))}
      </g>
      {/* Floor and rug */}
      <rect x={-200} y={floor} width={1480} height={800} fill={`url(#${id}-floor)`} />
      {Array.from({ length: 8 }, (_, k) => (
        <rect key={k} x={-200} y={floor + 40 + k * 70} width={1480} height={2} fill="#000" opacity={0.18} />
      ))}
      <ellipse cx={540} cy={floor + 90} rx={420} ry={80} fill="#e9e2d6" opacity={0.18} />
      <ellipse cx={540} cy={floor + 90} rx={380} ry={64} fill="none" stroke={BRAND} strokeOpacity={0.25} strokeWidth={4} />
    </g>
  );
}

/** Floating ingredients for the finale. */
export function FloatingFood({ id, t }: { id: string; t: number }) {
  const items = [
    { x: 140, y: 820, k: 'lemon' },
    { x: 940, y: 760, k: 'avo' },
    { x: 220, y: 1500, k: 'berry' },
    { x: 880, y: 1460, k: 'leaf' },
    { x: 540, y: 1580, k: 'lemon' },
    { x: 980, y: 1120, k: 'berry' },
    { x: 90, y: 1160, k: 'leaf' },
  ];
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-lemon`} cx="0.4" cy="0.35" r="0.7">
          <stop offset="0%" stopColor="#fff6c2" />
          <stop offset="100%" stopColor="#f3c94a" />
        </radialGradient>
        <linearGradient id={`${id}-avo`} x1="0" x2="1">
          <stop offset="0%" stopColor="#3f8a4f" />
          <stop offset="40%" stopColor="#9ed36a" />
          <stop offset="100%" stopColor="#e4f1a6" />
        </linearGradient>
      </defs>
      {items.map((it, i) => {
        const y = it.y + Math.sin(t / 22 + i) * 18;
        const r = Math.sin(t / 30 + i) * 20 + i * 30;
        return (
          <g key={i} transform={`translate(${it.x} ${y}) rotate(${r})`} opacity={0.9} style={{ filter: i % 2 ? 'blur(2px)' : undefined }}>
            {it.k === 'lemon' ? (
              <g>
                <circle r={46} fill={`url(#${id}-lemon)`} />
                <circle r={36} fill="#fff6d6" />
                {Array.from({ length: 8 }, (_, k) => (
                  <path key={k} d={`M0,0 L${Math.cos((k / 8) * Math.PI * 2) * 32},${Math.sin((k / 8) * Math.PI * 2) * 32}`} stroke="#f3d56a" strokeWidth={3} />
                ))}
              </g>
            ) : it.k === 'avo' ? (
              <g>
                <path d="M0,-60 Q46,-20 40,30 Q20,64 0,64 Q-20,64 -40,30 Q-46,-20 0,-60 Z" fill="#2f5a2a" />
                <path d="M0,-50 Q38,-16 32,28 Q16,54 0,54 Q-16,54 -32,28 Q-38,-16 0,-50 Z" fill={`url(#${id}-avo)`} />
                <circle cx={0} cy={20} r={18} fill="#7a4a2a" />
              </g>
            ) : it.k === 'berry' ? (
              <g>
                {[0, 1, 2].map((k) => (
                  <circle key={k} cx={(k - 1) * 22} cy={(k % 2) * 14} r={16} fill={k % 2 ? '#ff7f8f' : '#ff9aa6'} />
                ))}
                <circle cx={-26} cy={-6} r={4} fill="#ffffff" opacity={0.6} />
              </g>
            ) : (
              <path d="M0,-50 Q36,-10 0,50 Q-36,-10 0,-50 Z" fill={BRAND_DEEP} />
            )}
          </g>
        );
      })}
    </g>
  );
}

/** A soft moving light leak over the whole frame. */
export function LightLeak({ t, color = WARM, opacity = 0.16 }: { t: number; color?: string; opacity?: number }) {
  const x = 30 + 40 * Math.sin(t / 90);
  const y = 20 + 30 * Math.cos(t / 110);
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        mixBlendMode: 'screen',
        opacity,
        background: `radial-gradient(ellipse 60% 45% at ${x}% ${y}%, ${color} 0%, transparent 70%), radial-gradient(ellipse 50% 40% at ${100 - x}% ${100 - y}%, ${BRAND} 0%, transparent 70%)`,
      }}
    />
  );
}
