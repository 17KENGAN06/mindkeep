import { Check, Headphones, House, Lightbulb, Pizza, ShoppingCart, Ticket, type LucideIcon } from 'lucide-react';
import { AbsoluteFill, Html5Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { A_X, B_X, BRAND, BRAND_DEEP, BrandLogo, CENTER, FLOOR, Finish, INK, LOGO_Y, Reflection, Sfx, clamp, font, outCubic, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';

// Third reel: told almost without words, so it works in any language. Same two people, a new set
// (a night window over the city, a tear-off calendar). Cold open: A's phone spits out an endless
// receipt. Rewind. Both get paid and buy the same nice things; A's vanish, B's land in a list.
// Day 30: same total, two faces. B shows A the phone. Next month A ticks his coffee too.
export const MONEY_FRAMES = 600; // 20 s at 30 fps

const A_TINT = '#ffe6bd';
const ALARM = '#ff9aa6';
const TOTAL = '€1,940';
const SFX_LEVEL = 0.7;

// ---- Story clock (s). Video: cold open at day 30 (v 0-44), rewind (44-74), then s = v - 54.
const REWIND_AT = 44;
const REWIND_END = 74;
const STORY_OFFSET = 54;
function storyFrame(v: number) {
  if (v < REWIND_AT) return 268 + v * 0.6;
  if (v < REWIND_END) return interpolate(v, [REWIND_AT, REWIND_END], [268 + REWIND_AT * 0.6, 20], { ...clamp, easing: smooth });
  return v - STORY_OFFSET;
}

const PAY = 30;
const SHOP: { at: number; icon: LucideIcon; amount: number }[] = [
  { at: 80, icon: House, amount: 900 },
  { at: 115, icon: ShoppingCart, amount: 420 },
  { at: 150, icon: Pizza, amount: 126 },
  { at: 185, icon: Headphones, amount: 299 },
  { at: 220, icon: Ticket, amount: 195 },
];
// 900 + 420 + 126 + 299 + 195 = 1,940: the receipt above each head adds up to the total.
const money = (n: number) => '€' + n.toLocaleString('en-US');
const B_LAG = 6;
const NOTE = 14; // B taps it into the phone this long after buying
const DAY30 = 262;
const RECEIPT = 270;
const A_ASK = 300;
const SIGH = 312;
const B_CHECK = 298;
const SHOW = 330; // B turns the phone to A
const IDEA = 346; // A gets it
const MONTH2 = 368; // next month: payday again
// Month two, fast: this time A also sends every purchase into a list. Then day 30 again,
// the same moment as the cold open, but now both just see the total with a tick.
const M2_RUN = 384;
const M2_END = 436;
const SHOP2 = SHOP.map((p, i) => ({ ...p, at: 388 + i * 10 }));
const M2_LAG = 4;
const NOTE2 = 8;
const DAY30_2 = 444;
const CALM = 452;
const RELIEF = 462;

// ---- Phonk cut: "HEADPHONK" by Walen (Free To Use licence, credit the artist in the post).
// 129.7 BPM, a kick at 34.252 s; the cut starts there. Key moments of the reel are moved onto
// the nearest beats by a gentle time warp, so they land on the music.
const TRACK = { src: 'music/headphonk.mp3', start: 34.252, bpm: 129.7 };
const BEAT = (60 / TRACK.bpm) * 30; // frames per beat
// Design frames (the normal cut's video frames) of the moments that should hit a beat.
const ANCHORS = [0, 44, 74, 84, 134, 169, 204, 239, 274, 316, 354, 384, 400, 422, 438, 498, 506, 540];
const WARP = (() => {
  const real: number[] = [];
  let prev = -1;
  for (const a of ANCHORS) {
    let k = Math.round(a / BEAT);
    if (k <= prev) k = prev + 1;
    prev = k;
    real.push(k * BEAT);
  }
  return { real: [...real, 600], design: [...ANCHORS, 600] };
})();
/** Real video frame -> design frame, and back. */
const warp = (f: number) => interpolate(f, WARP.real, WARP.design, { extrapolateLeft: 'clamp', extrapolateRight: 'extend' });
const unwarp = (f: number) => interpolate(f, WARP.design, WARP.real, { extrapolateLeft: 'clamp', extrapolateRight: 'extend' });

// ---- Camera keys on the video clock.
// Framed for Instagram's UI (see IG_SAFE): wide shots leave the right button column and the
// bottom caption clear, close-ups sit high enough that the receipts stay under the header.
const WIDE = { x: 540, y: 980, z: 1.2 };
const CAM = [
  { at: 0, x: A_X + 90, y: 1000, z: 1.62 },
  { at: 40, x: A_X + 90, y: 990, z: 1.68 },
  { at: 70, ...WIDE },
  { at: 130, ...WIDE },
  { at: 300, x: 540, y: 970, z: 1.24 },
  { at: 318, x: A_X + 110, y: 900, z: 1.4 },
  { at: 346, x: A_X + 120, y: 900, z: 1.42 },
  { at: 362, x: B_X - 110, y: 900, z: 1.4 },
  { at: 378, x: B_X - 110, y: 900, z: 1.4 },
  { at: 394, ...WIDE },
  { at: 490, ...WIDE },
  { at: 506, x: 540, y: 975, z: 1.24 },
  { at: 538, x: 540, y: 975, z: 1.25 },
  { at: 558, ...WIDE },
  { at: 600, x: 540, y: 980, z: 1.21 },
];
function camera(v: number) {
  let i = 0;
  while (i < CAM.length - 2 && v >= CAM[i + 1]!.at) i += 1;
  const a = CAM[i]!;
  const b = CAM[i + 1]!;
  const t = smooth(Math.max(0, Math.min(1, (v - a.at) / (b.at - a.at))));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
}

/** Calendar page now, the page flying off (if any) and how far it has flown. */
function calendar(s: number) {
  const run = (from: number, to: number) => {
    const days = interpolate(s, [from, to], [0, 29], clamp);
    const frac = days - Math.floor(days);
    const day = Math.min(30, Math.floor(days) + 1);
    return { day, prev: Math.max(1, day - 1), tear: s < to && frac < 0.6 ? frac / 0.6 : null };
  };
  if (s >= M2_RUN) return run(M2_RUN, M2_END);
  if (s >= MONTH2) {
    const t = (s - MONTH2) / 14;
    return { day: 1, prev: 30, tear: t < 1 ? t : null };
  }
  if (s < 60) return { day: 1, prev: 1, tear: null };
  return run(60, 250);
}

/** 0 at night, 1 at noon: the window flickers through the days while a month runs. */
function daylightAt(s: number) {
  const cycle = (from: number, to: number) => (s > from && s < to ? 0.5 - 0.5 * Math.cos(interpolate(s, [from, to], [0, 29]) * Math.PI * 2) : 0);
  return Math.max(cycle(60, 250), cycle(M2_RUN, M2_END));
}

const WIN = { x: 110, y: 390, w: 860, h: 800 };
const BUILDINGS = Array.from({ length: 14 }, (_, i) => ({ x: WIN.x + i * 64 - 10, w: 58 + rand(i + 1) * 30, h: 200 + rand(i + 9) * 320 }));

/** The set: night window over the city (days flicker by during the month), tear-off calendar, glossy floor. */
function Scene({ frame, children }: { frame: number; children: React.ReactNode }) {
  const daylight = daylightAt(frame);
  const cal = calendar(frame);
  const page = (n: number) => (
    <text x={CENTER} y={684} textAnchor="middle" fontFamily={font} fontSize={80} fontWeight={300} fill="#141616">
      {n}
    </text>
  );
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0a1416" />
          <stop offset="100%" stopColor="#13211f" />
        </linearGradient>
        <linearGradient id="dusk" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#24413d" />
          <stop offset="100%" stopColor="#5a5a44" />
        </linearGradient>
        <linearGradient id="fade" x1="0" x2="0" y1={FLOOR} y2={FLOOR + 260} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff" stopOpacity={0.3} />
          <stop offset="100%" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <mask id="reflect">
          <rect x={0} y={FLOOR} width={1080} height={500} fill="url(#fade)" />
        </mask>
        <filter id="reflect-blur">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <clipPath id="window">
          <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx={6} />
        </clipPath>
      </defs>
      <rect x={-600} y={-600} width={2280} height={3120} fill="#0e1010" />
      <g clipPath="url(#window)">
        <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill="url(#sky)" />
        <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill="url(#dusk)" opacity={0.55 * daylight} />
        {Array.from({ length: 40 }, (_, i) => (
          <circle
            key={i}
            cx={WIN.x + rand(i * 5 + 1) * WIN.w}
            cy={WIN.y + rand(i * 7 + 2) * 380}
            r={1 + rand(i + 3) * 1.4}
            fill="#ffffff"
            opacity={(0.25 + 0.5 * Math.abs(Math.sin(frame / 20 + i))) * (1 - daylight)}
          />
        ))}
        {BUILDINGS.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={WIN.y + WIN.h - b.h} width={b.w} height={b.h} fill={i % 2 ? '#121617' : '#161b1b'} />
            {Array.from({ length: Math.floor(b.h / 34) * 2 }, (_, k) => {
              if (rand(i * 31 + k + 1) < 0.55) return null;
              const on = rand(i * 13 + k + Math.floor(frame / 40)) > 0.15 ? 1 : 0.2;
              return (
                <rect
                  key={k}
                  x={b.x + 10 + (k % 2) * (b.w / 2 - 4)}
                  y={WIN.y + WIN.h - b.h + 16 + Math.floor(k / 2) * 34}
                  width={12}
                  height={14}
                  rx={2}
                  fill={b.x > CENTER ? '#bff5dc' : A_TINT}
                  opacity={0.55 * on * (1 - 0.6 * daylight)}
                />
              );
            })}
          </g>
        ))}
        <path d={`M${WIN.x},${WIN.y + 300} L${WIN.x + 300},${WIN.y} L${WIN.x + 380},${WIN.y} L${WIN.x},${WIN.y + 380} Z`} fill="#ffffff" opacity={0.03} />
      </g>
      <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx={6} fill="none" stroke="#1c2021" strokeWidth={16} />
      <line x1={CENTER} x2={CENTER} y1={WIN.y} y2={WIN.y + WIN.h} stroke="#1c2021" strokeWidth={12} />
      <line x1={WIN.x} x2={WIN.x + WIN.w} y1={WIN.y + 420} y2={WIN.y + 420} stroke="#1c2021" strokeWidth={10} />
      <rect x={WIN.x - 20} y={WIN.y + WIN.h} width={WIN.w + 40} height={14} rx={4} fill="#202425" />
      {/* Tear-off calendar on the centre mullion */}
      <rect x={CENTER - 70} y={560} width={140} height={150} rx={10} fill="#f3f1ec" />
      <rect x={CENTER - 70} y={560} width={140} height={34} rx={10} fill={BRAND_DEEP} />
      <rect x={CENTER - 70} y={580} width={140} height={14} fill={BRAND_DEEP} />
      {page(cal.day)}
      {cal.tear !== null ? (
        <g opacity={1 - cal.tear} transform={`translate(${cal.tear * 120} ${cal.tear * 260}) rotate(${cal.tear * 50} ${CENTER} 600)`}>
          <rect x={CENTER - 70} y={594} width={140} height={116} rx={6} fill="#e7e4dc" />
          {page(cal.prev)}
        </g>
      ) : null}
      <rect x={-600} y={FLOOR} width={2280} height={1200} fill="#090a0a" />
      <rect x={-600} y={FLOOR - 1} width={2280} height={2} fill="#ffffff" opacity={0.07} />
      <ellipse cx={A_X} cy={FLOOR + 30} rx={280} ry={44} fill={A_TINT} opacity={0.07} style={{ filter: 'blur(16px)' }} />
      <ellipse cx={B_X} cy={FLOOR + 30} rx={280} ry={44} fill={BRAND} opacity={0.09} style={{ filter: 'blur(16px)' }} />
      <ellipse cx={A_X} cy={FLOOR + 3} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(4px)' }} />
      <ellipse cx={B_X} cy={FLOOR + 3} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(4px)' }} />
      {children}
    </svg>
  );
}

function Coin({ x, y, r = 13, opacity = 1 }: { x: number; y: number; r?: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <ellipse cx={x} cy={y} rx={r} ry={r * 0.92} fill="#c99a3e" />
      <ellipse cx={x - 1} cy={y - 1.5} rx={r * 0.82} ry={r * 0.74} fill="#f3d38a" />
      <ellipse cx={x - r * 0.3} cy={y - r * 0.35} rx={r * 0.28} ry={r * 0.18} fill="#fff6dc" opacity={0.8} />
    </g>
  );
}

/** Payday: coins rain down on a figure. */
function CoinRain({ x, s, from }: { x: number; s: number; from: number }) {
  return (
    <>
      {Array.from({ length: 12 }, (_, i) => {
        const t = s - from - i * 2;
        if (t < 0 || t > 30) return null;
        const p = interpolate(t, [0, 22], [0, 1], { ...clamp, easing: (q) => q * q });
        const cx = x + (rand(i + from) - 0.5) * 220;
        return <Coin key={i} x={cx} y={360 + p * 420} r={12 + rand(i * 3 + from) * 5} opacity={interpolate(t, [0, 3, 22, 30], [0, 1, 1, 0])} />;
      })}
    </>
  );
}

/** Small rounded pill above a head. */
function Chip({ x, y, t, life, color, children }: { x: number; y: number; t: number; life: number; color: string; children: React.ReactNode }) {
  if (t < 0 || t > life) return null;
  const inP = interpolate(t, [0, 10], [0, 1], { ...clamp, easing: outCubic });
  const out = interpolate(t, [life - 10, life], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: x - 200, top: y - 26 * (1 - inP), width: 400, display: 'flex', justifyContent: 'center', opacity: inP * out, transform: `scale(${0.85 + 0.15 * inP})`, fontFamily: font }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '12px 22px',
          borderRadius: 22,
          background: 'rgba(22,26,25,0.92)',
          border: `1px solid ${color}66`,
          boxShadow: `0 18px 40px -12px rgba(0,0,0,0.8), 0 0 30px -6px ${color}77`,
          whiteSpace: 'nowrap',
          fontSize: 34,
          fontWeight: 300,
          color,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function TickBadge({ size = 22 }: { size?: number }) {
  return (
    <span style={{ display: 'grid', placeItems: 'center', width: size, height: size, borderRadius: size / 2, background: BRAND }}>
      <Check size={size * 0.68} strokeWidth={3} color="#07110d" />
    </span>
  );
}

// Mini receipt above a head: one row per purchase, then the total.
const CARD_W = 214;
const CARD_TOP = 420;
const ROW_H = 38;
const rowSpot = (cx: number, i: number) => ({ x: cx - CARD_W / 2 + 14 + 18, y: CARD_TOP + 12 + i * ROW_H + ROW_H / 2 });

/** Rows with `icon: null` are the ones you cannot remember: a "?" instead of what it was. */
function Ledger({ cx, rows, total, ok, opacity, glow }: { cx: number; rows: { icon: LucideIcon | null; amount: number; pop: number }[]; total: number; ok: boolean; opacity: number; glow: number }) {
  if (opacity <= 0.01) return null;
  const color = ok ? BRAND : ALARM;
  const strong = glow > 0.3;
  return (
    <div
      style={{
        position: 'absolute',
        left: cx - CARD_W / 2,
        top: CARD_TOP - 8 * glow,
        width: CARD_W,
        boxSizing: 'border-box',
        padding: '12px 14px',
        borderRadius: 18,
        background: 'rgba(18,22,21,0.9)',
        border: '1px solid ' + color + (strong ? '99' : '44'),
        boxShadow: '0 18px 40px -14px rgba(0,0,0,0.8), 0 0 ' + (16 + 30 * glow) + 'px -4px ' + color + (strong ? '88' : '33'),
        fontFamily: font,
        opacity,
      }}
    >
      {rows.map((row, i) => {
        const Icon = row.icon;
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', height: ROW_H * Math.min(1, row.pop * 2), overflow: 'hidden', opacity: Math.min(1, row.pop * 1.5), transform: 'translateX(' + (1 - row.pop) * -14 + 'px)' }}>
            <div style={{ width: 36, display: 'grid', placeItems: 'center' }}>
              {Icon ? <Icon size={26} strokeWidth={1.8} color={BRAND} /> : <span style={{ fontSize: 28, fontWeight: 300, color: ALARM }}>?</span>}
            </div>
            <span style={{ flex: 1, textAlign: 'right', fontSize: 26, fontWeight: 300, color: Icon ? INK : '#c9b9bb' }}>{money(row.amount)}</span>
          </div>
        );
      })}
      <div style={{ display: total > 0 ? 'block' : 'none', opacity: Math.min(1, total * 1.5), transform: 'scale(' + (0.9 + 0.1 * total) + ')', transformOrigin: 'right center' }}>
        <div style={{ height: 1, margin: '6px 0 8px', background: 'rgba(255,255,255,0.18)' }} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 10, fontSize: 32, fontWeight: 300, color }}>
          {TOTAL}
          {ok ? <TickBadge size={26} /> : <span>?!</span>}
        </div>
      </div>
    </div>
  );
}

/** Cold open: the total, big and in any language. */
function HookNumber({ v }: { v: number }) {
  if (v > REWIND_AT + 2) return null;
  const inP = interpolate(v, [0, 6], [0.4, 1], { ...clamp, easing: outCubic });
  const shake = v < 14 ? Math.sin(v * 2.4) * 7 * (1 - v / 14) : 0;
  const out = interpolate(v, [REWIND_AT - 6, REWIND_AT + 2], [1, 0], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        top: 250,
        width: '100%',
        textAlign: 'center',
        fontFamily: font,
        fontSize: 150,
        lineHeight: 1,
        fontWeight: 300,
        color: ALARM,
        textShadow: '0 0 50px rgba(255,122,138,0.45)',
        opacity: out,
        transform: `translateX(${shake}px) scale(${1.3 - 0.3 * inP})`,
      }}
    >
      {TOTAL}
      <span style={{ fontWeight: 200 }}> ?!</span>
    </div>
  );
}

/** Tape rewind: tracking lines and ◀◀. */
function Rewind({ v }: { v: number }) {
  if (v < REWIND_AT || v >= REWIND_END + 6) return null;
  const a = interpolate(v, [REWIND_AT, REWIND_AT + 4, REWIND_END - 2, REWIND_END + 6], [0, 1, 1, 0], clamp);
  return (
    <AbsoluteFill style={{ opacity: a, pointerEvents: 'none' }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: (v * 53 + i * 640) % 1920, height: 18 + i * 10, background: 'rgba(255,255,255,0.08)', filter: 'blur(3px)' }} />
      ))}
      <div style={{ position: 'absolute', top: 300, width: '100%', textAlign: 'center', fontFamily: font, fontSize: 150, fontWeight: 200, color: INK, letterSpacing: '-0.1em', textShadow: '0 2px 30px rgba(0,0,0,0.6)' }}>◀◀</div>
    </AbsoluteFill>
  );
}

// Where Instagram draws its own UI over a reel (1080×1920): the header on top, name/caption/audio
// at the bottom, the like/comment/share/save column on the right. Nothing important goes there.
export const IG_SAFE = { top: 210, bottom: 1480, right: 950, rightFrom: 1050 };

/** Debug overlay of the Instagram UI zones (MoneyGuides composition only). */
export function SafeZones() {
  const zone = { position: 'absolute', background: 'rgba(255,60,90,0.28)', outline: '2px dashed rgba(255,90,120,0.9)' } as const;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={{ ...zone, left: 0, right: 0, top: 0, height: IG_SAFE.top }} />
      <div style={{ ...zone, left: 0, right: 0, top: IG_SAFE.bottom, bottom: 0 }} />
      <div style={{ ...zone, left: IG_SAFE.right, right: 0, top: IG_SAFE.rightFrom, height: IG_SAFE.bottom - IG_SAFE.rightFrom }} />
    </AbsoluteFill>
  );
}

/**
 * `music`: our soundtrack. Without it a calm pad stays under the effects (the clean cut).
 * `pad: false` drops that too: effects only, for putting any song under it in Instagram.
 */
export function Money({ music = true, pad = true, guides = false, beat = false }: { music?: boolean; pad?: boolean; guides?: boolean; beat?: boolean }) {
  // In the phonk cut the whole reel runs on the track's beat (see WARP).
  const real = useCurrentFrame();
  const v = beat ? warp(real) : real;
  const s = storyFrame(v);
  const { fps } = useVideoConfig();

  const during = (from: number, to: number, ease = 8) =>
    interpolate(s, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) * interpolate(s, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });
  const breathe = Math.sin(s / 14) * 1.2;
  const buys = SHOP.map((p) => p.at);
  const hop = (lag: number, lag2: number) =>
    Math.max(
      0,
      ...[...buys.map((at) => at + lag), ...SHOP2.map((p) => p.at + lag2)].map((at) => {
        const t = s - at - 2;
        return t >= 0 && t < 14 ? Math.sin((t / 14) * Math.PI) : 0;
      }),
    );
  const happy = (pose: Pose, h: number): Pose => ({ ...pose, head: pose.head - 14 * h, armBack: [pose.armBack[0] - 50 * h, pose.armBack[1] - 30 * h] });
  const cheerAt = (at: number) => {
    const t = s - at;
    return t < 0 || t > 30 ? 0 : spring({ frame: t, fps, config: { damping: 12 } }) * interpolate(t, [20, 30], [1, 0], clamp);
  };
  const payCheer = Math.max(cheerAt(PAY + 6), cheerAt(MONTH2 + 6));

  const phonePose: Pose = { ...STAND, lean: 12, head: 20, armBack: [58, 70], armFront: [50, 78] };
  const notePose: Pose = { ...phonePose, head: 26, armBack: [44, 84], armFront: [38, 90 + 6 * Math.sin(s * 1.4)] };
  const cheerPose: Pose = { ...STAND, armBack: [-148, 12], armFront: [148, -12], head: -12 };
  const shopping = (lag: number) => Math.max(during(74 + lag, 240 + lag), during(M2_RUN - 2, DAY30_2 + 16));

  // ---- A
  const hopA = hop(0, 0);
  const surprise: Pose = { ...STAND, lean: -8, head: -6, armBack: [-30, 40], armFront: [54, 84] };
  const shrug: Pose = { ...STAND, head: 14 + Math.sin((s - A_ASK) / 8) * 6, armBack: [34, 96], armFront: [40, 92] };
  const slump: Pose = { ...STAND, lean: 9, head: 30, armBack: [4, 6], armFront: [2, 8] };
  const lookUp: Pose = { ...STAND, lean: -2, head: -10, armBack: [4, 8], armFront: [70, 60] };
  let poseA = mixPose(STAND, happy(phonePose, hopA), shopping(0));
  poseA = mixPose(poseA, phonePose, during(DAY30, RECEIPT + 2, 6));
  poseA = mixPose(poseA, surprise, during(RECEIPT + 2, A_ASK - 2, 5));
  poseA = mixPose(poseA, shrug, during(A_ASK, SIGH, 5));
  poseA = mixPose(poseA, slump, during(SIGH + 4, SHOW + 8, 8));
  poseA = mixPose(poseA, lookUp, during(SHOW + 10, MONTH2 + 2, 6));
  poseA = mixPose(poseA, cheerPose, payCheer);
  // Day 30 again: a relieved breath out, arms a little up. Small, not a victory dance.
  const relief = interpolate(s, [RELIEF, RELIEF + 14], [0, 1], { ...clamp, easing: smooth });
  poseA = mixPose(poseA, { ...STAND, head: -10, armBack: [-36, 30], armFront: [24, 26] }, relief);
  poseA = { ...poseA, lean: poseA.lean + breathe };
  const floorA = FLOOR - 18 * hopA;
  const geoA = figureGeometry(A_X, floorA, poseA, 1);
  const phoneA = { x: (geoA.armBack.hand.x + geoA.armFront.hand.x) / 2, y: (geoA.armBack.hand.y + geoA.armFront.hand.y) / 2 };
  const phoneAIn = Math.max(shopping(0), during(DAY30 - 4, SIGH + 4, 5));
  const learned = interpolate(s, [M2_RUN, M2_RUN + 30], [0, 1], clamp);

  // ---- B
  const hopB = hop(B_LAG, M2_LAG);
  const noting = Math.max(0, ...buys.map((at) => during(at + B_LAG + NOTE - 4, at + B_LAG + NOTE + 8, 4)));
  const nod = s > B_CHECK + 6 && s < B_CHECK + 30 ? Math.sin(((s - B_CHECK - 6) / 12) * Math.PI * 2) * 7 : 0;
  const showPose: Pose = { ...STAND, lean: -2, head: -4, armBack: [8, 10], armFront: [96, 4] };
  let poseB = mixPose(STAND, happy(phonePose, hopB), shopping(B_LAG));
  poseB = mixPose(poseB, notePose, noting);
  poseB = mixPose(poseB, { ...phonePose, head: 18 + nod }, during(DAY30, SHOW - 2, 6));
  poseB = mixPose(poseB, showPose, during(SHOW + 2, MONTH2 - 4, 6));
  poseB = mixPose(poseB, cheerPose, payCheer);
  poseB = { ...poseB, lean: poseB.lean + breathe };
  const geoB = figureGeometry(B_X, FLOOR - 18 * hopB, poseB, -1);
  const phoneB = { x: (geoB.armBack.hand.x + geoB.armFront.hand.x) / 2, y: (geoB.armBack.hand.y + geoB.armFront.hand.y) / 2 };
  const showing = during(SHOW + 2, MONTH2 - 4, 6);
  const phoneBAt = { x: phoneB.x + (geoB.armFront.hand.x - phoneB.x) * showing, y: phoneB.y + (geoB.armFront.hand.y - phoneB.y) * showing };
  const phoneBIn = Math.max(shopping(B_LAG), during(DAY30, MONTH2 - 4, 6));
  const tapFlash = Math.max(0, ...buys.map((at) => interpolate(s - (at + B_LAG + NOTE), [0, 2, 14], [0, 1, 0], clamp)), ...SHOP2.map((p) => interpolate(s - (p.at + M2_LAG + NOTE2), [0, 2, 10], [0, 1, 0], clamp)));
  const tapFlashA = Math.max(0, ...SHOP2.map((p) => interpolate(s - (p.at + NOTE2), [0, 2, 10], [0, 1, 0], clamp)));

  const phone = (at: { x: number; y: number }, rot: number, opacity: number, screen: string, light: number) => (
    <g opacity={opacity}>
      <rect x={at.x - 18} y={at.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} transform={`rotate(${rot} ${at.x} ${at.y})`} />
      <rect x={at.x - 13} y={at.y - 28} width={26} height={50} rx={5} fill={screen} opacity={light} transform={`rotate(${rot} ${at.x} ${at.y})`} />
    </g>
  );

  // A's receipt: runs from the phone to the floor and piles up.
  const receiptLen = interpolate(s, [RECEIPT, RECEIPT + 22], [0, 1], { ...clamp, easing: outCubic });
  const pile = interpolate(s, [RECEIPT + 14, RECEIPT + 46], [0, 1], clamp);
  const receiptOut = interpolate(s, [MONTH2 - 8, MONTH2 + 6], [1, 0], clamp);
  const receipt = () => {
    if (s < RECEIPT || receiptOut <= 0) return null;
    const top = phoneA.y + 18;
    const bottom = top + (FLOOR - 10 - top) * receiptLen;
    const x = phoneA.x;
    return (
      <g opacity={receiptOut}>
        {Array.from({ length: Math.floor(pile * 9) }, (_, k) => (
          <rect key={k} x={x - 44 + (k % 2 ? 8 : -8)} y={FLOOR - 10 - (k + 1) * 9} width={88} height={9} rx={2} fill={k % 2 ? '#e2dfd6' : '#f3f1ec'} />
        ))}
        <rect x={x - 17} y={top} width={34} height={Math.max(0, bottom - top)} fill="#f3f1ec" />
        {Array.from({ length: 40 }, (_, k) => {
          const y = top + 8 + ((k * 16 + s * 9) % Math.max(16, bottom - top));
          return y < bottom - 4 ? <rect key={k} x={x - 11} y={y} width={k % 3 ? 22 : 12} height={3} rx={1.5} fill="#9a9c97" /> : null;
        })}
      </g>
    );
  };

  const bags = (mirror: boolean, lag: number, tone: string) =>
    [
      { shop: 1, x: 372, w: 78, h: 62, base: 0 },
      { shop: 3, x: 454, w: 66, h: 84, base: 0 },
      { shop: 4, x: 380, w: 60, h: 50, base: 62 },
    ].map((bag, i) => {
      const at = SHOP[bag.shop]!.at + lag;
      if (s < at + 4) return null;
      const pop = spring({ frame: s - at - 4, fps, config: { damping: 13 } });
      const x = mirror ? 1080 - bag.x : bag.x;
      const y = FLOOR - bag.base - bag.h - (1 - pop) * 60;
      return (
        <g key={i} opacity={Math.min(1, pop * 1.4)}>
          <path d={`M${x - bag.w * 0.22},${y} C${x - bag.w * 0.22},${y - 26} ${x + bag.w * 0.22},${y - 26} ${x + bag.w * 0.22},${y}`} stroke="#5b6163" strokeWidth={5} fill="none" />
          <rect x={x - bag.w / 2} y={y} width={bag.w} height={bag.h} rx={8} fill={i % 2 ? '#353a3c' : '#2c3133'} />
          <rect x={x - bag.w / 2} y={y} width={bag.w} height={6} rx={3} fill="#ffffff" opacity={0.08} />
          <rect x={x + (mirror ? -bag.w / 2 + 10 : bag.w / 2 - 20)} y={y + 12} width={10} height={14} rx={2} fill={tone} opacity={0.75} />
        </g>
      );
    });

  const figures = (reflection: boolean) => (
    <>
      {bags(false, 0, A_TINT)}
      {bags(true, B_LAG, BRAND)}
      {receipt()}
      <Figure id={reflection ? 'ar' : 'a'} x={A_X} floor={floorA} pose={poseA} facing={1} color="#b6bbbc" light="#f6f7f6" dark="#5f6566" glow={reflection ? 0 : 0.25 * learned}>
        {reflection ? null : (
          <circle cx={geoA.head.x + 30} cy={geoA.head.y + 40} r={120} fill={s > RECEIPT && s < SIGH ? ALARM : '#7fb6ff'} opacity={0.18 * phoneAIn} style={{ filter: 'blur(30px)' }} />
        )}
        {phone(phoneA, -35, phoneAIn, learned > 0.5 ? BRAND : '#8ec5ff', learned > 0.5 ? 0.5 + 0.5 * tapFlashA : 0.85)}
      </Figure>
      <Figure id={reflection ? 'br' : 'b'} x={B_X} floor={FLOOR - 18 * hopB} pose={poseB} facing={-1} color={BRAND} light="#effff7" dark="#2f8f65" glow={reflection ? 0 : 0.22}>
        {reflection ? null : <circle cx={geoB.head.x - 30} cy={geoB.head.y + 40} r={120} fill={BRAND} opacity={0.12 * phoneBIn + 0.2 * tapFlash} style={{ filter: 'blur(30px)' }} />}
        {phone(phoneBAt, 35 - 35 * showing, phoneBIn, BRAND, 0.5 + 0.5 * Math.max(tapFlash, showing))}
      </Figure>
      {reflection ? null : (
        <>
          <CoinRain x={A_X} s={s} from={PAY} />
          <CoinRain x={B_X} s={s} from={PAY + 2} />
          <CoinRain x={A_X} s={s} from={MONTH2} />
          <CoinRain x={B_X} s={s} from={MONTH2 + 2} />
        </>
      )}
    </>
  );

  // B's list: one slot per purchase, in a row above B; A gets his first slot next month.
  const pop = (at: number) => (s >= at ? spring({ frame: s - at, fps, config: { damping: 13 } }) : 0);
  const month1Out = interpolate(s, [MONTH2 - 8, MONTH2 + 2], [1, 0], clamp);
  // Month one: B's receipt fills as B notes things down; on day 30 A only gets "?" rows.
  const ledgerB1 = {
    rows: SHOP.map((p) => ({ icon: p.icon, amount: p.amount, pop: pop(p.at + B_LAG + NOTE + 6) })),
    total: pop(B_CHECK),
    opacity: (s >= SHOP[0]!.at + B_LAG + NOTE + 4 ? 1 : 0) * month1Out,
    glow: during(SHOW + 6, MONTH2 - 8, 6),
  };
  const ledgerA1 = {
    rows: SHOP.map((p, i) => ({ icon: null, amount: p.amount, pop: pop(RECEIPT + 6 + i * 4) })),
    total: pop(RECEIPT + 26),
    opacity: (s >= RECEIPT + 4 ? 1 : 0) * month1Out,
  };
  // Month two: both receipts fill the same way and both end with a tick.
  const calmGlow = during(CALM, CALM + 60, 8);
  const ledger2 = (lag: number) => ({
    rows: SHOP2.map((p) => ({ icon: p.icon, amount: p.amount, pop: pop(p.at + lag + NOTE2 + 6) })),
    total: pop(CALM + lag),
    opacity: s >= SHOP2[0]!.at + lag + NOTE2 + 4 ? 1 : 0,
  });

  // Each purchase: the icon rises from the phone. A's pops and is gone; B's flies into the list.
  const item = (who: 'a' | 'b', at: number, Icon: LucideIcon, slot: { x: number; y: number } | null, note: number) => {
    const t = s - at;
    if (t < 0 || t > 34) return null;
    const from = who === 'a' ? phoneA : phoneB;
    const head = who === 'a' ? geoA.head : geoB.head;
    const rise = interpolate(t, [0, 12], [0, 1], { ...clamp, easing: outCubic });
    let x = from.x + (head.x - from.x) * rise;
    let y = from.y - 40 + (head.y - 150 - from.y + 40) * rise;
    let scale = 0.6 + 0.4 * rise;
    let opacity = interpolate(t, [0, 4], [0, 1], clamp);
    let blur = 0;
    if (slot === null) {
      const poof = interpolate(t, [18, 30], [0, 1], clamp);
      scale *= 1 + 0.5 * poof;
      opacity *= 1 - poof;
      blur = 10 * poof;
    } else {
      const fly = interpolate(t, [note - 2, note + 6], [0, 1], { ...clamp, easing: smooth });
      x += (slot.x - x) * fly;
      y += (slot.y - y) * fly;
      scale *= 1 - 0.7 * fly;
      if (fly >= 1) opacity = 0;
    }
    const color = who === 'a' && slot === null ? A_TINT : BRAND;
    return (
      <div
        key={`${who}${at}`}
        style={{ position: 'absolute', left: x - 60, top: y - 60, width: 120, height: 120, display: 'grid', placeItems: 'center', opacity, transform: `scale(${scale})`, filter: `blur(${blur}px) drop-shadow(0 0 14px ${color}aa)` }}
      >
        <Icon size={96} strokeWidth={1.5} color={color} />
      </div>
    );
  };
  const tag = (from: { x: number; y: number }, t: number, key: string, side: number, amount: number, color: string) => {
    if (t < 0 || t > 28) return null;
    return (
      <div
        key={key}
        style={{
          position: 'absolute',
          left: from.x - 60 + side * 50,
          top: from.y - 20 - t * 2.4,
          width: 120,
          textAlign: 'center',
          fontFamily: font,
          fontSize: 34,
          fontWeight: 300,
          color,
          opacity: interpolate(t, [0, 4, 20, 28], [0, 0.9, 0.9, 0]),
        }}
      >
        –€{amount}
      </div>
    );
  };

  const cam = camera(v);
  if (beat) {
    const k = Math.floor(real / BEAT);
    const since = real - k * BEAT;
    const kick = Math.exp(-since / 3.5) * (k % 2 === 0 ? 1 : 0.6) * (real < 44 ? 1.6 : 1);
    cam.z *= 1 + 0.018 * kick;
    cam.y -= 6 * kick;
  }
  const flash = beat ? interpolate(real, [0, 8], [0.35, 0], clamp) : 0;
  const rewinding = v >= REWIND_AT && v < REWIND_END;
  const jitter = rewinding ? (rand(v * 3.1) - 0.5) * 14 : 0;

  const storySounds: { name: string; at: number; volume?: number }[] = [
    ...[0, 4, 8, 12].map((d) => ({ name: 'coin', at: PAY + 4 + d, volume: 0.4 })),
    ...SHOP.map((p) => ({ name: 'cash', at: p.at, volume: 0.32 })),
    ...SHOP.map((p) => ({ name: 'cash', at: p.at + B_LAG, volume: 0.24 })),
    ...SHOP.map((p) => ({ name: 'whoosh', at: p.at + 18, volume: 0.16 })),
    ...SHOP.map((p) => ({ name: 'tick', at: p.at + B_LAG + NOTE, volume: 0.45 })),
    { name: 'printer', at: RECEIPT, volume: 0.5 },
    { name: 'ask', at: RECEIPT + 6, volume: 0.45 },
    { name: 'ask', at: A_ASK, volume: 0.35 },
    { name: 'down', at: SIGH + 2, volume: 0.22 },
    { name: 'tick', at: B_CHECK, volume: 0.5 },
    { name: 'whoosh', at: SHOW, volume: 0.25 },
    { name: 'ping', at: IDEA, volume: 0.5 },
    { name: 'page', at: MONTH2, volume: 0.45 },
    ...[0, 4, 8, 12].map((d) => ({ name: 'coin', at: MONTH2 + 4 + d, volume: 0.4 })),
    { name: 'page', at: M2_RUN, volume: 0.35 },
    ...SHOP2.map((p) => ({ name: 'cash', at: p.at, volume: 0.2 })),
    ...SHOP2.map((p) => ({ name: 'tick', at: p.at + NOTE2, volume: 0.32 })),
    { name: 'tick', at: CALM, volume: 0.55 },
    { name: 'tick', at: CALM + 4, volume: 0.45 },
    { name: 'coin', at: RELIEF, volume: 0.35 },
  ];
  const sounds: { name: string; at: number; volume?: number }[] = [
    { name: 'pad', at: 0, volume: 0.7 },
    { name: 'hit', at: 0, volume: 0.9 },
    { name: 'printer', at: 1, volume: 0.55 },
    { name: 'ask', at: 12, volume: 0.5 },
    { name: 'rewind', at: REWIND_AT, volume: 0.55 },
    ...storySounds.map((x) => ({ ...x, at: x.at + STORY_OFFSET })).filter((x) => x.at >= REWIND_END && x.at < MONEY_FRAMES),
  ];

  const askMark = (at: number, side: number) => {
    const t = s - at;
    if (t < 0 || t > 40) return null;
    return (
      <div
        key={at}
        style={{
          position: 'absolute',
          left: geoA.head.x + side - 60,
          top: geoA.head.y - 60 - t * 0.9,
          width: 120,
          textAlign: 'center',
          fontFamily: font,
          fontSize: 70,
          fontWeight: 200,
          color: '#e2e4e2',
          opacity: interpolate(t, [0, 6, 26, 40], [0, 0.95, 0.95, 0]),
          transform: `scale(${interpolate(t, [0, 8], [0.5, 1], { ...clamp, easing: outCubic })})`,
        }}
      >
        ?
      </div>
    );
  };
  const ideaT = s - IDEA;
  const idea =
    ideaT >= 0 && ideaT <= 40 ? (
      <div
        style={{
          position: 'absolute',
          left: geoA.head.x + 50,
          top: geoA.head.y - 150,
          width: 120,
          height: 120,
          display: 'grid',
          placeItems: 'center',
          opacity: interpolate(ideaT, [30, 40], [1, 0], clamp),
          transform: `scale(${spring({ frame: ideaT, fps, config: { damping: 10 } })})`,
          filter: `drop-shadow(0 0 20px ${BRAND})`,
        }}
      >
        <Lightbulb size={110} strokeWidth={1.5} color={BRAND} />
      </div>
    ) : null;

  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      {music && !beat ? <Sfx name="beat-money" at={0} volume={0.5} /> : null}
      {beat ? (
        <Html5Audio
          src={staticFile(TRACK.src)}
          trimBefore={Math.round(TRACK.start * 30)}
          // Dips under the tape rewind, fades in over 2 frames and out at the end.
          volume={(f) =>
            0.55 *
            Math.min(1, f / 2) *
            interpolate(f, [unwarp(44), unwarp(48), unwarp(70), unwarp(76)], [1, 0.3, 0.3, 1], clamp) *
            interpolate(f, [MONEY_FRAMES - 20, MONEY_FRAMES], [1, 0], clamp)
          }
        />
      ) : null}
      {sounds
        .filter((x) => x.name !== 'pad' || (!music && pad && !beat))
        .map((x, index) => (
          // Effects sit under the music, never on top of it.
          <Sfx key={index} name={x.name} at={beat ? Math.round(unwarp(x.at)) : x.at} volume={(x.volume ?? 1) * SFX_LEVEL} />
        ))}

      <AbsoluteFill
        style={{
          transformOrigin: '0 0',
          transform: `translate(${540 - cam.x * cam.z + jitter}px, ${960 - cam.y * cam.z}px) scale(${cam.z})`,
          filter: rewinding ? 'saturate(0.35) contrast(1.15) brightness(1.08)' : undefined,
        }}
      >
        <Scene frame={s}>
          <Reflection>{figures(true)}</Reflection>
          {figures(false)}
        </Scene>

        {SHOP.map((p) => item('a', p.at, p.icon, null, NOTE))}
        {SHOP.map((p, i) => item('b', p.at + B_LAG, p.icon, rowSpot(B_X, i), NOTE))}
        {SHOP2.map((p, i) => item('a', p.at, p.icon, rowSpot(A_X, i), NOTE2))}
        {SHOP2.map((p, i) => item('b', p.at + M2_LAG, p.icon, rowSpot(B_X, i), NOTE2))}
        {SHOP.map((p, i) => tag(phoneA, s - p.at - 4, `ta${i}`, i % 2 ? 1 : -1, p.amount, A_TINT))}
        {SHOP.map((p, i) => tag(phoneB, s - p.at - B_LAG - 4, `tb${i}`, i % 2 ? -1 : 1, p.amount, BRAND))}

        {/* The receipts: month one, then month two */}
        {s < MONTH2 + 4 ? <Ledger cx={B_X} rows={ledgerB1.rows} total={ledgerB1.total} ok opacity={ledgerB1.opacity} glow={ledgerB1.glow} /> : null}
        {s < MONTH2 + 4 && v >= REWIND_AT ? <Ledger cx={A_X} rows={ledgerA1.rows} total={ledgerA1.total} ok={false} opacity={ledgerA1.opacity} glow={0} /> : null}
        {s >= MONTH2 ? <Ledger cx={A_X} {...ledger2(0)} ok glow={calmGlow} /> : null}
        {s >= MONTH2 ? <Ledger cx={B_X} {...ledger2(M2_LAG)} ok glow={calmGlow} /> : null}

        <Chip x={geoA.head.x} y={geoA.head.y - 200} t={s - PAY - 4} life={40} color={BRAND}>
          +€2,000
        </Chip>
        <Chip x={geoB.head.x} y={geoB.head.y - 200} t={s - PAY - 6} life={40} color={BRAND}>
          +€2,000
        </Chip>
        <Chip x={geoA.head.x} y={geoA.head.y - 200} t={s - MONTH2 - 4} life={24} color={BRAND}>
          +€2,000
        </Chip>
        <Chip x={geoB.head.x} y={geoB.head.y - 200} t={s - MONTH2 - 6} life={24} color={BRAND}>
          +€2,000
        </Chip>
        {askMark(A_ASK, -116)}
        {askMark(A_ASK + 16, 116)}
        {idea}
      </AbsoluteFill>

      <HookNumber v={v} />
      <Rewind v={v} />
      {/* The logo sits between the two of them, clear of Instagram's caption at the bottom. */}
      <div style={{ position: 'absolute', inset: 0, opacity: interpolate(v, [540, 556], [0, 1], clamp), transform: 'translateY(-640px)' }}>
        <div style={{ position: 'absolute', left: CENTER - 230, top: LOGO_Y - 50, width: 460, height: 270, background: 'radial-gradient(ellipse at center, rgba(8,10,10,0.9) 0%, rgba(8,10,10,0.6) 45%, transparent 72%)' }} />
        <BrandLogo frame={v - 520} outroAt={34} site="mindkeep.cloud" />
      </div>

      <Finish frame={Math.round(v)} />
      {flash > 0 ? <AbsoluteFill style={{ background: '#ffffff', opacity: flash, pointerEvents: 'none' }} /> : null}
      {guides ? <SafeZones /> : null}
    </AbsoluteFill>
  );
}
