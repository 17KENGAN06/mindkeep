import { Accessibility, Check, Flame, Sparkles } from 'lucide-react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, BRAND_DEEP, INK, font, rand } from './Dopamine';
import { STAND, type Pose } from './Figure';
import { Hero } from './HeroFigure';

// App Store in-app event media: card 1920×1080, details page 1080×1920. Apple lays the badge,
// name and short description over the lower part, so the art sits high and the bottom stays calm.
// MindKeep palette only: near-black greens, mint, light mint, ink. Glass objects in 3D, a soft
// light cone, a mirror floor, bokeh and grain. No text in the art.

export const EVENT_IDS = ['habit', 'water', 'access', 'newyear'] as const;
export type EventId = (typeof EVENT_IDS)[number];

export const MINT_LIGHT = '#d4ffeb';
export const MINT_WHITE = '#effff7';
export const MINT_DARK = '#2f8f65';
export const GREEN = { color: BRAND, light: MINT_WHITE, dark: MINT_DARK };
const FLOOR = 1000; // floor line inside the 1080 art box

export const CHEER: Pose = { ...STAND, head: -14, armBack: [-150, 10], armFront: [150, -10] };
export const POINT: Pose = { ...STAND, head: -10, armFront: [118, -6], armBack: [10, 12] };
export const WAVE: Pose = { ...STAND, head: -8, armFront: [150, 26], armBack: [8, 10] };

// ---- shared materials ----

export const glassPanel: React.CSSProperties = {
  background: 'linear-gradient(150deg, rgba(130,240,190,0.20) 0%, rgba(23,48,41,0.62) 38%, rgba(7,12,10,0.86) 100%)',
  border: '1.5px solid rgba(212,255,235,0.28)',
  boxShadow: [
    'inset 0 1.5px 0 rgba(239,255,247,0.45)',
    'inset 0 -30px 60px rgba(0,0,0,0.45)',
    '0 80px 140px -50px rgba(0,0,0,0.95)',
    `0 0 160px -40px ${BRAND}`,
  ].join(', '),
  backdropFilter: 'blur(18px)',
};

export const tileOn: React.CSSProperties = {
  background: `linear-gradient(160deg, ${MINT_WHITE} 0%, ${BRAND} 38%, ${BRAND_DEEP} 100%)`,
  boxShadow: `inset 0 2px 0 rgba(255,255,255,0.8), inset 0 -8px 14px rgba(47,143,101,0.55), 0 14px 30px -10px ${BRAND_DEEP}, 0 0 34px -12px ${BRAND}`,
};

export const tileOff: React.CSSProperties = {
  background: 'linear-gradient(160deg, rgba(130,240,190,0.08), rgba(130,240,190,0.02))',
  border: '1.5px dashed rgba(130,240,190,0.32)',
  boxShadow: 'inset 0 1px 0 rgba(239,255,247,0.08)',
};

export function Coin({ x, y, size, children }: { x: number; y: number; size: number; children: React.ReactNode }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: size / 2,
        display: 'grid',
        placeItems: 'center',
        background: `radial-gradient(circle at 32% 26%, rgba(239,255,247,0.35), rgba(23,48,41,0.85) 55%, rgba(7,12,10,0.95))`,
        border: '1.5px solid rgba(212,255,235,0.45)',
        boxShadow: `inset 0 2px 0 rgba(255,255,255,0.35), 0 30px 60px -20px #000, 0 0 70px -14px ${BRAND}`,
      }}
    >
      {children}
    </div>
  );
}

export function Character({ id, x, pose, scale = 0.5, facing = -1 }: { id: string; x: number; pose: Pose; scale?: number; facing?: 1 | -1 }) {
  return (
    <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <defs>
        <radialGradient id={`${id}-pool`}>
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.35} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={x} cy={FLOOR + 2} rx={150} ry={22} fill={`url(#${id}-pool)`} />
      <ellipse cx={x} cy={FLOOR + 2} rx={62} ry={9} fill="#000" opacity={0.6} />
      <g transform={`translate(${x} ${FLOOR}) scale(${scale}) translate(${-x} ${-FLOOR})`}>
        <Hero id={id} x={x} floor={FLOOR} pose={pose} facing={facing} mood="calm" glow={0.5} {...GREEN} />
      </g>
    </svg>
  );
}

/** 3D stage for one object: perspective + a tilt. */
export function Tilt({ x, y, w, h, ry = -16, rx = 6, children }: { x: number; y: number; w: number; h: number; ry?: number; rx?: number; children: React.ReactNode }) {
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, perspective: 1900 }}>
      <div style={{ width: '100%', height: '100%', transform: `rotateY(${ry}deg) rotateX(${rx}deg)`, transformStyle: 'preserve-3d' }}>{children}</div>
    </div>
  );
}

// ---- art, in a 1080×1080 box, floor at y = 1000 ----

export function HabitArt() {
  const cell = 92;
  const gap = 18;
  const pad = 46;
  const done = 26;
  const gw = 7 * cell + 6 * gap + pad * 2;
  const gh = 5 * cell + 4 * gap + pad * 2;
  return (
    <>
      <Tilt x={80} y={170} w={gw} h={gh} ry={-18} rx={8}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 56 }} />
        {Array.from({ length: 31 }, (_, k) => {
          const on = k < done;
          const today = k === done;
          return (
            <div
              key={k}
              style={{
                position: 'absolute',
                left: pad + (k % 7) * (cell + gap),
                top: pad + Math.floor(k / 7) * (cell + gap),
                width: cell,
                height: cell,
                borderRadius: 28,
                boxSizing: 'border-box',
                transform: on ? 'translateZ(26px)' : today ? 'translateZ(12px)' : undefined,
                ...(on ? tileOn : tileOff),
                ...(today ? { border: `3px solid ${BRAND}`, boxShadow: `0 0 40px -6px ${BRAND}, inset 0 0 24px -6px ${BRAND}` } : null),
              }}
            >
              {on ? <div style={{ position: 'absolute', left: 14, top: 10, width: cell * 0.42, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.55)', filter: 'blur(2px)' }} /> : null}
            </div>
          );
        })}
      </Tilt>
      <Coin x={1000} y={130} size={160}>
        <Flame size={84} strokeWidth={1.5} color={MINT_LIGHT} style={{ filter: `drop-shadow(0 0 14px ${BRAND})` }} />
      </Coin>
      <Character id="ev-habit" x={1000} pose={CHEER} scale={0.5} />
    </>
  );
}

export function WaterArt() {
  // A heavy glass of mint water inside the week ring: five of seven days lit.
  const cx = 470;
  const cy = 560;
  const top = 300;
  const bottom = 900;
  const wTop = 340;
  const wBot = 258;
  const level = 0.7;
  const lvlY = bottom - (bottom - top) * level;
  const halfAt = (y: number) => (wTop + (wBot - wTop) * ((y - top) / (bottom - top))) / 2;
  const glass = `M${cx - wTop / 2},${top} L${cx + wTop / 2},${top} L${cx + wBot / 2},${bottom} Q${cx},${bottom + 22} ${cx - wBot / 2},${bottom} Z`;
  const R = 380;
  const seg = (k: number) => {
    const a0 = -Math.PI / 2 + (k / 7) * Math.PI * 2 + 0.07;
    const a1 = -Math.PI / 2 + ((k + 1) / 7) * Math.PI * 2 - 0.07;
    return `M${cx + Math.cos(a0) * R},${cy + Math.sin(a0) * R} A${R},${R} 0 0 1 ${cx + Math.cos(a1) * R},${cy + Math.sin(a1) * R}`;
  };
  return (
    <>
      <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <linearGradient id="wt-liquid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={MINT_LIGHT} stopOpacity={0.95} />
            <stop offset="35%" stopColor={BRAND} stopOpacity={0.9} />
            <stop offset="100%" stopColor={MINT_DARK} stopOpacity={0.95} />
          </linearGradient>
          <linearGradient id="wt-wall" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={MINT_WHITE} stopOpacity={0.32} />
            <stop offset="18%" stopColor={MINT_WHITE} stopOpacity={0.06} />
            <stop offset="80%" stopColor={MINT_WHITE} stopOpacity={0.04} />
            <stop offset="100%" stopColor={MINT_WHITE} stopOpacity={0.24} />
          </linearGradient>
          <radialGradient id="wt-halo">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.4} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </radialGradient>
          <filter id="wt-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <filter id="wt-soft">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <clipPath id="wt-clip">
            <path d={glass} />
          </clipPath>
        </defs>
        <circle cx={cx} cy={cy} r={R + 80} fill="url(#wt-halo)" />
        {Array.from({ length: 7 }, (_, k) => (
          <g key={k}>
            {k < 5 ? <path d={seg(k)} stroke={BRAND} strokeWidth={30} strokeLinecap="round" fill="none" filter="url(#wt-blur)" opacity={0.7} /> : null}
            <path d={seg(k)} stroke={k < 5 ? 'url(#wt-liquid)' : 'rgba(130,240,190,0.12)'} strokeWidth={18} strokeLinecap="round" fill="none" />
          </g>
        ))}
        <ellipse cx={cx} cy={bottom + 16} rx={200} ry={24} fill="#000" opacity={0.6} />
        <g clipPath="url(#wt-clip)">
          <rect x={cx - 300} y={lvlY} width={600} height={bottom - lvlY + 40} fill="url(#wt-liquid)" />
          <ellipse cx={cx} cy={lvlY} rx={halfAt(lvlY)} ry={16} fill={MINT_WHITE} opacity={0.75} />
          <rect x={cx - 60} y={lvlY + 30} width={60} height={bottom - lvlY - 60} fill={MINT_WHITE} opacity={0.18} filter="url(#wt-blur)" />
          {Array.from({ length: 20 }, (_, k) => (
            <circle key={k} cx={cx - 100 + rand(k * 5 + 3) * 200} cy={lvlY + 40 + rand(k * 11 + 1) * (bottom - lvlY - 70)} r={3 + rand(k + 4) * 8} fill={MINT_WHITE} fillOpacity={0.12} stroke={MINT_WHITE} strokeWidth={1.6} strokeOpacity={0.6} />
          ))}
        </g>
        <path d={glass} fill="url(#wt-wall)" stroke={MINT_WHITE} strokeOpacity={0.55} strokeWidth={4} strokeLinejoin="round" />
        <ellipse cx={cx} cy={top} rx={wTop / 2} ry={18} fill="none" stroke={MINT_WHITE} strokeOpacity={0.6} strokeWidth={4} />
        <path d={`M${cx - wTop / 2 + 34},${top + 40} L${cx - wBot / 2 + 26},${bottom - 50}`} stroke="#fff" strokeWidth={12} strokeLinecap="round" opacity={0.35} filter="url(#wt-soft)" />
        <path d={`M${cx + wTop / 2 - 30},${top + 60} L${cx + wBot / 2 - 26},${top + 220}`} stroke="#fff" strokeWidth={6} strokeLinecap="round" opacity={0.25} filter="url(#wt-soft)" />
      </svg>
      <Character id="ev-water" x={930} pose={POINT} scale={0.48} />
    </>
  );
}

function AccessArt() {
  const pw = 340;
  const ph = pw * 2.1;
  return (
    <>
      <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <radialGradient id="ac-halo">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.42} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </radialGradient>
        </defs>
        <circle cx={440} cy={520} r={460} fill="url(#ac-halo)" />
        {[290, 370, 450].map((r, k) => (
          <circle key={r} cx={440} cy={520} r={r} fill="none" stroke={MINT_LIGHT} strokeOpacity={0.22 - k * 0.06} strokeWidth={1.5} />
        ))}
        <ellipse cx={440} cy={FLOOR - 70} rx={190} ry={22} fill="#000" opacity={0.6} />
      </svg>
      <Tilt x={440 - pw / 2} y={170} w={pw} h={ph} ry={-20} rx={6}>
        <div style={{ position: 'absolute', inset: 0, borderRadius: pw * 0.17, background: 'linear-gradient(145deg, #3a4a44, #0d1412 40%, #1b2522)', padding: 12, boxSizing: 'border-box', boxShadow: `inset 0 1.5px 0 rgba(239,255,247,0.4), 0 70px 120px -40px #000, 0 0 120px -30px ${BRAND}` }}>
          <div style={{ width: '100%', height: '100%', borderRadius: pw * 0.13, overflow: 'hidden', background: '#0b0d0e', position: 'relative' }}>
            <Img src={staticFile('appstore/04-habits.webp')} style={{ display: 'block', width: '100%' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0) 35%)' }} />
          </div>
        </div>
      </Tilt>
      {/* glass lens with large type */}
      <div style={{ position: 'absolute', left: 560, top: 290, width: 260, height: 260, borderRadius: 130, ...glassPanel, border: `6px solid ${BRAND}`, boxShadow: `inset 0 2px 0 rgba(255,255,255,0.5), 0 0 80px -10px ${BRAND}, 0 50px 90px -30px #000`, display: 'grid', placeItems: 'center' }}>
        <div style={{ fontFamily: font, fontWeight: 200, fontSize: 150, lineHeight: 1, color: INK, letterSpacing: '-0.02em' }}>
          A<span style={{ fontSize: 96, color: BRAND }}>a</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 760, top: 520, width: 30, height: 140, borderRadius: 15, background: `linear-gradient(90deg, ${BRAND_DEEP}, ${BRAND} 50%, ${MINT_DARK})`, transform: 'rotate(-45deg)', transformOrigin: 'top center', boxShadow: `0 0 30px -6px ${BRAND}` }} />
      <Coin x={200} y={250} size={170}>
        <Accessibility size={92} strokeWidth={1.5} color={MINT_LIGHT} style={{ filter: `drop-shadow(0 0 14px ${BRAND})` }} />
      </Coin>
      <Character id="ev-access" x={930} pose={WAVE} scale={0.48} />
    </>
  );
}

function NewYearArt() {
  const burst = (cx: number, cy: number, r: number, color: string, seed: number, n = 22) =>
    Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2 + rand(seed) * 0.4;
      const r0 = r * 0.3;
      const r1 = r * (0.78 + rand(seed + k) * 0.28);
      return (
        <g key={`${seed}-${k}`}>
          <line x1={cx + Math.cos(a) * r0} y1={cy + Math.sin(a) * r0} x2={cx + Math.cos(a) * r1} y2={cy + Math.sin(a) * r1} stroke={color} strokeWidth={3.5} strokeLinecap="round" />
          <circle cx={cx + Math.cos(a) * (r1 + 14)} cy={cy + Math.sin(a) * (r1 + 14)} r={3.5} fill={color} />
        </g>
      );
    });
  const bursts = (
    <>
      {burst(200, 200, 150, BRAND, 3)}
      {burst(860, 140, 120, MINT_WHITE, 7)}
      {burst(960, 470, 86, BRAND, 11, 16)}
      {burst(90, 560, 70, MINT_LIGHT, 17, 14)}
    </>
  );
  const rows = [true, true, true, false];
  return (
    <>
      <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <filter id="ny-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
        </defs>
        <g filter="url(#ny-glow)" opacity={0.85}>
          {bursts}
        </g>
        <g opacity={0.95}>{bursts}</g>
        <ellipse cx={470} cy={FLOOR - 40} rx={260} ry={26} fill="#000" opacity={0.6} />
      </svg>
      <Tilt x={210} y={320} w={540} h={600} ry={-16} rx={7}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 56, overflow: 'hidden', fontFamily: font }}>
          <div style={{ height: 116, background: `linear-gradient(160deg, ${MINT_WHITE}, ${BRAND} 45%, ${BRAND_DEEP})`, boxShadow: 'inset 0 -6px 12px rgba(47,143,101,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 64 }}>
            {[0, 1].map((k) => (
              <span key={k} style={{ width: 24, height: 24, borderRadius: 12, background: '#07110d', boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.6)' }} />
            ))}
          </div>
          <div style={{ padding: '50px 52px', display: 'flex', flexDirection: 'column', gap: 38 }}>
            {rows.map((on, k) => (
              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
                <span style={{ display: 'grid', placeItems: 'center', width: 62, height: 62, borderRadius: 31, boxSizing: 'border-box', ...(on ? tileOn : tileOff), ...(on ? null : { borderStyle: 'solid' }) }}>
                  {on ? <Check size={38} strokeWidth={3.2} color="#07110d" /> : null}
                </span>
                <span style={{ height: 20, borderRadius: 10, width: [320, 250, 290, 210][k], background: on ? 'linear-gradient(90deg, rgba(243,241,236,0.85), rgba(243,241,236,0.55))' : 'rgba(243,241,236,0.16)' }} />
              </div>
            ))}
          </div>
        </div>
      </Tilt>
      <Coin x={720} y={300} size={150}>
        <Sparkles size={74} strokeWidth={1.5} color={MINT_LIGHT} style={{ filter: `drop-shadow(0 0 14px ${BRAND})` }} />
      </Coin>
      <Character id="ev-ny" x={930} pose={CHEER} scale={0.48} />
    </>
  );
}

const ART: Record<EventId, () => React.ReactElement> = { habit: HabitArt, water: WaterArt, access: AccessArt, newyear: NewYearArt };

// ---- stage ----

export function Bokeh({ W, H, front }: { W: number; H: number; front: boolean }) {
  const n = front ? 6 : 16;
  return (
    <>
      {Array.from({ length: n }, (_, k) => {
        const s = front ? 120 + rand(k * 13 + 5) * 220 : 30 + rand(k * 3 + 2) * 140;
        const x = front ? (rand(k * 7 + 1) < 0.5 ? rand(k * 9) * W * 0.25 : W * 0.75 + rand(k * 9) * W * 0.25) : rand(k * 5 + 1) * W;
        const y = rand(k * 11 + 3) * H * (front ? 0.6 : 0.75);
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: x - s / 2,
              top: y - s / 2,
              width: s,
              height: s,
              borderRadius: s / 2,
              background: `radial-gradient(circle, ${k % 3 === 0 ? MINT_LIGHT : BRAND} 0%, transparent 70%)`,
              opacity: front ? 0.1 + rand(k + 2) * 0.08 : 0.08 + rand(k + 4) * 0.14,
              filter: `blur(${front ? 30 : 8 + rand(k) * 14}px)`,
            }}
          />
        );
      })}
    </>
  );
}

export function EventMedia({ event, portrait }: { event: EventId; portrait: boolean }) {
  const W = portrait ? 1080 : 1920;
  const H = portrait ? 1920 : 1080;
  const Art = ART[event];
  // Card: art right of centre (Apple's title sits bottom-left). Details page: art in the top part.
  const scale = portrait ? 0.98 : 0.86;
  const left = portrait ? (W - 1080 * scale) / 2 : W * 0.57 - 540 * scale;
  const floorY = portrait ? 1340 : 860;
  const top = floorY - FLOOR * scale;
  const focusX = left + 520 * scale;
  return (
    <AbsoluteFill style={{ background: '#050706', fontFamily: font, overflow: 'hidden' }}>
      {/* base light */}
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 60% 55% at ${(focusX / W) * 100}% ${((floorY - 300) / H) * 100}%, #1d3a31 0%, #0e1a16 45%, #050706 100%)` }} />
      {/* light cone from above */}
      <div style={{ position: 'absolute', left: focusX - 520, top: -200, width: 1040, height: floorY + 200, background: `linear-gradient(180deg, rgba(212,255,235,0.16) 0%, rgba(130,240,190,0.05) 60%, rgba(130,240,190,0) 100%)`, clipPath: 'polygon(40% 0, 60% 0, 100% 100%, 0 100%)', filter: 'blur(40px)' }} />
      <Bokeh W={W} H={H} front={false} />
      {/* floor */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: floorY, bottom: 0, background: 'linear-gradient(180deg, #08100d 0%, #050706 70%)' }} />
      <div style={{ position: 'absolute', left: focusX - 700, width: 1400, top: floorY - 1, height: 2, background: `linear-gradient(90deg, transparent, ${BRAND}66, transparent)` }} />
      <div style={{ position: 'absolute', left: focusX - 600, width: 1200, top: floorY - 60, height: 160, borderRadius: '50%', background: `radial-gradient(ellipse, ${BRAND}22, transparent 70%)` }} />
      {/* art with a mirror reflection on the floor */}
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: 1080,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          WebkitBoxReflect: `below ${-(1080 - FLOOR) * 2}px linear-gradient(transparent 62%, rgba(255,255,255,0.16))`,
        } as React.CSSProperties}
      >
        <Art />
      </div>
      <Bokeh W={W} H={H} front />
      {/* grain + vignette */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.22 }}>
        <filter id="ev-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 0" />
        </filter>
        <rect width={W} height={H} filter="url(#ev-grain)" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 85% 80% at 55% 45%, transparent 55%, rgba(0,0,0,0.65) 100%)' }} />
      {/* calm the bottom for Apple's title overlay */}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H * 0.3, background: 'linear-gradient(180deg, rgba(5,7,6,0) 0%, rgba(5,7,6,0.8) 100%)' }} />
    </AbsoluteFill>
  );
}
