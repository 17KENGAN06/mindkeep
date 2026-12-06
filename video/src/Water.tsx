import { Clock, Droplet, Moon, Sun } from 'lucide-react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { A_X, B_X, BRAND, BRAND_DEEP, CENTER, FLOOR, Finish, INK, MUTED, Reflection, Sfx, clamp, font, outCubic, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { SafeZones } from './Money';

// Fifth reel, "8 glasses". One day in a room with a big window: the sun crosses the sky, a clock
// runs 07:00 → 20:00. Each has a plant that drinks along with them. B drinks a glass every couple
// of hours and taps +1; A runs on coffee and fades by 3 PM. Evening: B still has energy, tosses A
// a bottle, A logs his first glass, they clink. One figure in focus at a time (the other dims).
// Moving figures and the bottle leave a soft motion trail.
export const WATER_FRAMES = 660; // 22 s at 30 fps

const A_TINT = '#ffe6bd';
const ALARM = '#ff9aa6';
const WATER = '#bff5dc';

// ---- Story frames.
const B_GLASSES = [118, 226, 248, 270, 330, 352, 374, 392];
const A_GLASSES = [512, 630];
const B_COFFEE = [40];
const A_COFFEE = [40, 182, 306];
const B_PHONE = [128, 150] as const; // B logs his first glass
const A_PHONE = [524, 548] as const; // A logs his first glass
const HEADACHE = [334, 368] as const;
const JOG = [404, 446] as const;
const TOSS = 456; // the bottle leaves B's hand
const CATCH = 476;
const WALK = [566, 592] as const; // both step towards the middle
const CLINK = 604;
const A_TABLE = 440;
const B_TABLE = 640;
const FOCUS: { from: number; to: number; on: 'a' | 'b' }[] = [
  { from: 76, to: 150, on: 'b' },
  { from: 154, to: 214, on: 'a' },
  { from: 218, to: 294, on: 'b' },
  { from: 298, to: 370, on: 'a' },
  { from: 374, to: 452, on: 'b' },
  { from: 470, to: 560, on: 'a' },
];

const win = (fr: number, from: number, to: number, ease = 8) =>
  interpolate(fr, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) * interpolate(fr, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });
const sips = (fr: number, times: number[]) => Math.max(0, ...times.map((t) => win(fr, t - 16, t + 4, 6)));
const count = (fr: number, times: number[]) => times.filter((t) => fr >= t).length;
const dimOf = (side: 'a' | 'b', fr: number) =>
  Math.max(0, ...FOCUS.filter((x) => x.on !== side).map((x) => interpolate(fr, [x.from - 6, x.from + 4, x.to - 4, x.to + 6], [0, 1, 1, 0], clamp)));

/** Minutes of the day shown on the clock. */
function minutes(fr: number) {
  return interpolate(fr, [0, 76, 218, 370, 380, 454, 660], [420, 480, 540, 900, 1140, 1170, 1200], clamp);
}
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60 / 15) * 15).padStart(2, '0')}`;
const daylight = (m: number) => Math.max(0, Math.sin((Math.PI * (m - 360)) / 840));

const energyA = (fr: number) => interpolate(fr, [0, 154, 298, 370, 512, 548, 630, 650], [0.8, 0.78, 0.55, 0.2, 0.2, 0.36, 0.36, 0.46], clamp);
const energyB = (fr: number) => interpolate(fr, [0, 118, 392, 402], [0.8, 0.86, 0.92, 1], clamp);
const plantA = (fr: number) => Math.max(0.12, Math.min(0.85, 0.15 + (energyA(fr) - 0.2) * 0.95));
const plantB = (fr: number) => 0.7 + 0.0375 * count(fr, B_GLASSES);

function walkPose(phase: number, lean = 5, stride = 25): Pose {
  return {
    lean,
    head: -2,
    armBack: [stride * Math.sin(phase), 22],
    armFront: [-stride * Math.sin(phase), 22],
    legBack: [-stride * Math.sin(phase), -8 - 26 * Math.max(0, -Math.cos(phase))],
    legFront: [stride * Math.sin(phase), -8 - 26 * Math.max(0, Math.cos(phase))],
    plant: 0,
  };
}

const DRINK: Pose = { ...STAND, lean: -6, head: -20, armBack: [6, 8], armFront: [118, 92] };
const PHONE: Pose = { ...STAND, lean: 10, head: 20, armBack: [58, 70], armFront: [50, 78] };
const SLUMP: Pose = { ...STAND, lean: 10, head: 32, armBack: [4, 6], armFront: [2, 8] };
const ACHE: Pose = { ...STAND, lean: 6, head: 22, armBack: [4, 6], armFront: [110, 105] };
const CLINK_POSE: Pose = { ...STAND, lean: 2, head: -6, armBack: [6, 10], armFront: [92, 24] };

// ---- A: coffee, fading through the afternoon, catches the bottle, logs a glass, walks over.
const xA = (fr: number) => A_X + 120 * interpolate(fr, [WALK[0], WALK[1]], [0, 1], { ...clamp, easing: smooth });
function poseA(fr: number): Pose {
  const breathe = Math.sin(fr / 14) * 1.2;
  const slump = interpolate(fr, [300, 344], [0, 1], { ...clamp, easing: smooth }) * interpolate(fr, [452, 472], [1, 0], { ...clamp, easing: smooth });
  let p = mixPose(STAND, SLUMP, slump);
  p = mixPose(p, ACHE, win(fr, HEADACHE[0], HEADACHE[1], 7));
  p = mixPose(p, DRINK, sips(fr, A_COFFEE));
  p = mixPose(p, { ...STAND, lean: -3, head: -10, armBack: [10, 14], armFront: [62, 34] }, win(fr, CATCH - 8, CATCH + 18, 6));
  p = mixPose(p, DRINK, sips(fr, A_GLASSES));
  p = mixPose(p, PHONE, win(fr, A_PHONE[0], A_PHONE[1], 6));
  const walking = win(fr, WALK[0] + 2, WALK[1] - 2, 5);
  p = mixPose(p, walkPose(((xA(fr) - A_X) / 60) * Math.PI * 2), walking);
  p = mixPose(p, CLINK_POSE, win(fr, CLINK - 10, CLINK + 12, 6));
  const smile = interpolate(fr, [A_PHONE[1], A_PHONE[1] + 12], [0, 1], clamp);
  return { ...p, lean: p.lean + breathe, head: p.head - 6 * smile * (1 - walking) };
}

// ---- B: coffee, a glass every couple of hours, a jog in the evening, tosses the bottle.
function xB(fr: number) {
  const jog = fr >= JOG[0] && fr <= JOG[1] ? (0.5 - 0.5 * Math.cos(((fr - JOG[0]) / (JOG[1] - JOG[0])) * Math.PI * 2)) : 0;
  return B_X - 170 * jog - 120 * interpolate(fr, [WALK[0], WALK[1]], [0, 1], { ...clamp, easing: smooth });
}
const facingB = (fr: number): 1 | -1 => (fr > (JOG[0] + JOG[1]) / 2 && fr < JOG[1] ? 1 : -1);
function poseB(fr: number): Pose {
  const breathe = Math.sin(fr / 14) * 1.2;
  let p = mixPose(STAND, DRINK, sips(fr, [...B_COFFEE, ...B_GLASSES, 630]));
  p = mixPose(p, PHONE, win(fr, B_PHONE[0], B_PHONE[1], 6));
  const jogging = win(fr, JOG[0] + 2, JOG[1] - 2, 5);
  p = mixPose(p, { ...walkPose(((fr - JOG[0]) / 10) * Math.PI * 2, 9, 34), head: -4 }, jogging);
  p = mixPose(p, { ...STAND, lean: -6, head: -8, armBack: [10, 14], armFront: [165, -15] }, win(fr, TOSS - 8, TOSS + 4, 5));
  const walking = win(fr, WALK[0] + 2, WALK[1] - 2, 5);
  p = mixPose(p, walkPose(((B_X - xB(fr)) / 60) * Math.PI * 2), walking);
  p = mixPose(p, CLINK_POSE, win(fr, CLINK - 10, CLINK + 12, 6));
  return { ...p, lean: p.lean + breathe * (1 - jogging) };
}
// A light bounce while jogging.
const liftB = (fr: number) => (fr >= JOG[0] && fr <= JOG[1] ? 12 * Math.abs(Math.sin(((fr - JOG[0]) / 10) * Math.PI)) : 0);

// ---- The bottle: from B's hand to A's.
function bottleAt(fr: number) {
  const from = figureGeometry(xB(TOSS), FLOOR, poseB(TOSS), -1).armFront.hand;
  const to = figureGeometry(xA(CATCH), FLOOR, poseA(CATCH), 1).armFront.hand;
  const t = (fr - TOSS) / (CATCH - TOSS);
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - 260 * Math.sin(Math.PI * t), rot: -360 * t };
}

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i]! - v) * t)).join(',')})`;
};

function Plant({ x, health, side }: { x: number; health: number; side: 1 | -1 }) {
  const top = FLOOR - 176; // table top
  const potTop = top - 70;
  const droop = (1 - health) * 58 * side;
  const leaf = mix('#5d6152', BRAND, Math.min(1, health * 1.1));
  const r = (deg: number) => (deg * Math.PI) / 180;
  const tip = { x: x + Math.sin(r(droop)) * 120, y: potTop - Math.cos(r(droop)) * 120 };
  const mid = { x: x + Math.sin(r(droop * 0.4)) * 64, y: potTop - Math.cos(r(droop * 0.4)) * 64 };
  const leafAt = (p: { x: number; y: number }, ang: number, size: number) => (
    <ellipse cx={p.x} cy={p.y} rx={size} ry={size * 0.42} fill={leaf} transform={`rotate(${ang + droop * 0.8} ${p.x} ${p.y})`} opacity={0.95} />
  );
  return (
    <g>
      {/* Table */}
      <rect x={x - 80} y={top} width={160} height={14} rx={7} fill="#3a3f3e" />
      <path d={`M${x - 60},${top + 14} L${x - 70},${FLOOR} M${x + 60},${top + 14} L${x + 70},${FLOOR}`} stroke="#2a2e2d" strokeWidth={9} strokeLinecap="round" />
      {/* Plant */}
      <path d={`M${x},${potTop} Q${mid.x},${mid.y} ${tip.x},${tip.y}`} stroke={leaf} strokeWidth={6} fill="none" strokeLinecap="round" />
      {leafAt({ x: (x + mid.x) / 2 - 22, y: (potTop + mid.y) / 2 }, -35, 26)}
      {leafAt({ x: (x + mid.x) / 2 + 22, y: (potTop + mid.y) / 2 - 6 }, 35, 24)}
      {leafAt({ x: (mid.x + tip.x) / 2 - 18, y: (mid.y + tip.y) / 2 }, -30, 20)}
      {leafAt({ x: (mid.x + tip.x) / 2 + 18, y: (mid.y + tip.y) / 2 - 4 }, 30, 19)}
      {health > 0.9 ? (
        <g opacity={interpolate(health, [0.9, 1], [0, 1], clamp)}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx={tip.x + Math.cos(r(a)) * 12} cy={tip.y + Math.sin(r(a)) * 12} rx={11} ry={7} fill="#d6ffee" transform={`rotate(${a} ${tip.x + Math.cos(r(a)) * 12} ${tip.y + Math.sin(r(a)) * 12})`} />
          ))}
          <circle cx={tip.x} cy={tip.y} r={7} fill={A_TINT} />
          <circle cx={tip.x} cy={tip.y} r={40} fill={BRAND} opacity={0.18} style={{ filter: 'blur(10px)' }} />
        </g>
      ) : null}
      <path d={`M${x - 34},${potTop} L${x + 34},${potTop} L${x + 26},${top} L${x - 26},${top} Z`} fill="#2c3133" />
      <rect x={x - 38} y={potTop - 8} width={76} height={12} rx={4} fill="#353a3c" />
    </g>
  );
}

const WIN = { x: 110, y: 390, w: 860, h: 800 };
const BUILDINGS = Array.from({ length: 14 }, (_, i) => ({ x: WIN.x + i * 64 - 10, w: 58 + rand(i + 21) * 30, h: 160 + rand(i + 29) * 300 }));

function Scene({ fr, children }: { fr: number; children: React.ReactNode }) {
  const m = minutes(fr);
  const day = daylight(m);
  const sunX = WIN.x + 60 + (WIN.w - 120) * ((m - 360) / 840);
  const sunY = WIN.y + WIN.h - 120 - 520 * day;
  const evening = interpolate(m, [1020, 1200], [0, 1], clamp);
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <linearGradient id="w-night" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0a1213" />
          <stop offset="100%" stopColor="#13221f" />
        </linearGradient>
        <linearGradient id="w-day" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#1d4a3f" />
          <stop offset="100%" stopColor="#3a7a63" />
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
        <clipPath id="w-window">
          <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx={6} />
        </clipPath>
      </defs>
      <rect x={-200} y={-200} width={1480} height={2320} fill="#0e1010" />
      <g clipPath="url(#w-window)">
        <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill="url(#w-night)" />
        <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill="url(#w-day)" opacity={0.85 * day} />
        <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} fill={A_TINT} opacity={0.08 * evening * (1 - evening * 0.6)} />
        <circle cx={sunX} cy={sunY} r={130} fill={A_TINT} opacity={0.18 * day + 0.05} style={{ filter: 'blur(26px)' }} />
        <circle cx={sunX} cy={sunY} r={52} fill={mix('#ffe6bd', '#fff6e2', day)} opacity={0.35 + 0.6 * day} />
        {Array.from({ length: 30 }, (_, i) => (
          <circle key={i} cx={WIN.x + rand(i * 5 + 7) * WIN.w} cy={WIN.y + rand(i * 9 + 3) * 360} r={1 + rand(i) * 1.3} fill={INK} opacity={(1 - day) * (0.3 + 0.4 * Math.abs(Math.sin(fr / 20 + i)))} />
        ))}
        {BUILDINGS.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={WIN.y + WIN.h - b.h} width={b.w} height={b.h} fill={mix('#111819', '#1c3a32', day)} />
            {Array.from({ length: Math.floor(b.h / 34) * 2 }, (_, k) =>
              rand(i * 31 + k + 5) < 0.6 ? null : (
                <rect key={k} x={b.x + 10 + (k % 2) * (b.w / 2 - 4)} y={WIN.y + WIN.h - b.h + 16 + Math.floor(k / 2) * 34} width={12} height={14} rx={2} fill={b.x > CENTER ? '#bff5dc' : A_TINT} opacity={0.5 * (1 - day)} />
              ),
            )}
          </g>
        ))}
        <path d={`M${WIN.x},${WIN.y + 300} L${WIN.x + 300},${WIN.y} L${WIN.x + 380},${WIN.y} L${WIN.x},${WIN.y + 380} Z`} fill="#ffffff" opacity={0.03 + 0.03 * day} />
      </g>
      <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx={6} fill="none" stroke="#1c2021" strokeWidth={16} />
      <line x1={CENTER} x2={CENTER} y1={WIN.y} y2={WIN.y + WIN.h} stroke="#1c2021" strokeWidth={12} />
      <rect x={WIN.x - 20} y={WIN.y + WIN.h} width={WIN.w + 40} height={14} rx={4} fill="#202425" />
      {/* Sunlight on the floor */}
      <ellipse cx={sunX} cy={FLOOR + 40} rx={360} ry={50} fill={A_TINT} opacity={0.05 * day} style={{ filter: 'blur(20px)' }} />
      <rect x={-200} y={FLOOR} width={1480} height={800} fill="#090a0a" />
      <rect x={-200} y={FLOOR - 1} width={1480} height={2} fill="#ffffff" opacity={0.07} />
      {children}
    </svg>
  );
}

/** Glass of water, coffee mug or bottle at a hand. */
function Held({ at, kind, level = 1, rot = 0 }: { at: { x: number; y: number }; kind: 'glass' | 'mug' | 'bottle'; level?: number; rot?: number }) {
  if (kind === 'mug')
    return (
      <g transform={`rotate(${rot} ${at.x} ${at.y})`}>
        <rect x={at.x - 16} y={at.y - 22} width={32} height={36} rx={7} fill="#e9e6df" />
        <path d={`M${at.x + 16},${at.y - 14} q14,0 14,10 q0,10 -14,10`} stroke="#e9e6df" strokeWidth={5} fill="none" />
        <rect x={at.x - 13} y={at.y - 19} width={26} height={6} rx={3} fill="#6b4f3a" />
      </g>
    );
  if (kind === 'bottle')
    return (
      <g transform={`rotate(${rot} ${at.x} ${at.y})`}>
        <rect x={at.x - 13} y={at.y - 34} width={26} height={62} rx={9} fill={WATER} opacity={0.35} stroke={WATER} strokeOpacity={0.8} strokeWidth={2} />
        <rect x={at.x - 11} y={at.y - 8} width={22} height={34} rx={7} fill={BRAND} opacity={0.6} />
        <rect x={at.x - 7} y={at.y - 44} width={14} height={11} rx={3} fill={BRAND_DEEP} />
      </g>
    );
  return (
    <g transform={`rotate(${rot} ${at.x} ${at.y})`}>
      <path d={`M${at.x - 16},${at.y - 26} L${at.x + 16},${at.y - 26} L${at.x + 12},${at.y + 18} L${at.x - 12},${at.y + 18} Z`} fill="#0b0f0f" stroke="#0b0f0f" strokeWidth={8} strokeLinejoin="round" opacity={0.85} />
      <path d={`M${at.x - 16},${at.y - 26} L${at.x + 16},${at.y - 26} L${at.x + 12},${at.y + 18} L${at.x - 12},${at.y + 18} Z`} fill={WATER} opacity={0.3} stroke={WATER} strokeOpacity={0.75} strokeWidth={2} />
      <path d={`M${at.x - 14 + 3 * (1 - level)},${at.y + 18 - 40 * level} L${at.x + 14 - 3 * (1 - level)},${at.y + 18 - 40 * level} L${at.x + 12},${at.y + 18} L${at.x - 12},${at.y + 18} Z`} fill={BRAND} opacity={0.55} />
    </g>
  );
}

/** Water ring above a figure: glasses of the day, out of 8. */
function Ring({ x, n, pulse, dim }: { x: number; n: number; pulse: number; dim: boolean }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  const full = n >= 8;
  const color = n === 0 ? MUTED : BRAND;
  return (
    <div style={{ position: 'absolute', left: x - 120, top: 470, width: 112, height: 112, transform: `scale(${1 + 0.12 * pulse})` }}>
      <svg width={112} height={112} viewBox="0 0 112 112" style={{ position: 'absolute', inset: 0, filter: full ? `drop-shadow(0 0 14px ${BRAND})` : undefined }}>
        <circle cx={56} cy={56} r={r} fill="rgba(10,13,13,0.9)" stroke="rgba(255,255,255,0.1)" strokeWidth={8} />
        <circle cx={56} cy={56} r={r} fill="none" stroke={color} strokeWidth={8} strokeLinecap="round" strokeDasharray={`${(c * Math.min(8, n)) / 8} ${c}`} transform="rotate(-90 56 56)" opacity={dim ? 0.6 : 1} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: font }}>
        <Droplet size={22} strokeWidth={1.8} color={n === 0 ? MUTED : BRAND} fill={full ? BRAND : 'none'} />
        <div style={{ fontSize: 28, lineHeight: '30px', fontWeight: 300, color: n === 0 ? MUTED : INK }}>
          {n}
          <span style={{ color: MUTED, fontSize: 20 }}>/8</span>
        </div>
      </div>
    </div>
  );
}

function Battery({ x, value }: { x: number; value: number }) {
  const color = value > 0.6 ? BRAND : value > 0.32 ? A_TINT : ALARM;
  return (
    <div style={{ position: 'absolute', left: x + 6, top: 506, display: 'flex', alignItems: 'center', gap: 3 }}>
      <div style={{ width: 84, height: 40, borderRadius: 10, border: `2px solid ${color}aa`, padding: 4, boxSizing: 'border-box', background: 'rgba(10,13,13,0.9)' }}>
        <div style={{ width: `${Math.round(value * 100)}%`, height: '100%', borderRadius: 5, background: color, boxShadow: `0 0 12px ${color}88` }} />
      </div>
      <div style={{ width: 5, height: 14, borderRadius: 2, background: `${color}aa` }} />
    </div>
  );
}

/** Small "+1" note, as the app logs it. */
function Logged({ x, t, n }: { x: number; t: number; n: number }) {
  if (t < 0 || t > 30) return null;
  const o = interpolate(t, [0, 5, 24, 30], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: x - 170, width: 340, top: 410 - 10 * o, display: 'flex', justifyContent: 'center', opacity: o, fontFamily: font }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 16px', borderRadius: 18, background: 'rgba(18,22,21,0.92)', border: `1px solid ${BRAND}66`, boxShadow: `0 0 26px -8px ${BRAND}`, fontSize: 26, fontWeight: 300, color: INK, whiteSpace: 'nowrap' }}>
        <Img src={staticFile('logo.svg')} style={{ width: 30, height: 30, borderRadius: 8 }} />
        <Droplet size={22} strokeWidth={1.8} color={BRAND} />
        <span style={{ color: BRAND }}>+1</span>
        <span style={{ color: MUTED }}>{n}/8</span>
      </div>
    </div>
  );
}

function TopCaption({ f, from, to, lines }: { f: number; from: number; to: number; lines: [string, string] }) {
  if (f < from - 1 || f > to + 1) return null;
  const out = interpolate(f, [to - 10, to], [1, 0], clamp);
  let word = 0;
  return (
    <div style={{ position: 'absolute', top: 300, left: 0, right: 0, textAlign: 'center', fontFamily: font, opacity: out }}>
      {lines.map((line, row) => (
        <div key={row} style={{ fontSize: row ? 48 : 42, lineHeight: row ? '54px' : '48px', fontWeight: row ? 300 : 200 }}>
          {line.split(' ').map((text) => {
            const start = from + word * 3;
            word += 1;
            const p = interpolate(f, [start, start + 14], [0, 1], { ...clamp, easing: outCubic });
            return (
              <span
                key={text + word}
                style={{
                  display: 'inline-block',
                  margin: '0 0.12em',
                  opacity: p,
                  transform: `translateY(${(1 - p) * 18}px)`,
                  filter: `blur(${(1 - p) * 8}px)`,
                  color: row ? 'transparent' : INK,
                  backgroundImage: row ? `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)` : undefined,
                  WebkitBackgroundClip: row ? 'text' : undefined,
                  backgroundClip: row ? 'text' : undefined,
                  textShadow: row ? undefined : '0 2px 24px rgba(0,0,0,0.6)',
                }}
              >
                {text}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function Water({ music = true, pad = true, guides = false }: { music?: boolean; pad?: boolean; guides?: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = minutes(f);

  // What each one holds right now.
  const holdA = (fr: number): 'glass' | 'mug' | 'bottle' | null =>
    sips(fr, A_COFFEE) > 0.05 ? 'mug' : fr >= CATCH - 2 && fr < 560 ? (sips(fr, A_GLASSES) > 0.05 || win(fr, CATCH - 4, A_PHONE[0], 4) > 0.05 ? 'bottle' : null) : sips(fr, A_GLASSES) > 0.05 || win(fr, CLINK - 12, 640, 4) > 0.05 ? 'glass' : null;
  const holdB = (fr: number): 'glass' | 'mug' | 'bottle' | null =>
    sips(fr, B_COFFEE) > 0.05 ? 'mug' : win(fr, TOSS - 12, TOSS, 3) > 0.05 ? 'bottle' : sips(fr, B_GLASSES) > 0.05 || win(fr, CLINK - 12, 640, 4) > 0.05 ? 'glass' : null;

  /** One figure at frame `fr`; `ghost` draws a faded copy for the motion trail. */
  const drawA = (fr: number, id: string, ghost: number) => {
    const pose = poseA(fr);
    const g = figureGeometry(xA(fr), FLOOR, pose, 1);
    const held = holdA(fr);
    const sip = Math.max(sips(fr, A_COFFEE), sips(fr, A_GLASSES), win(fr, CLINK + 6, 640, 4));
    return (
      <g opacity={ghost ? 0.2 * ghost : 1} style={ghost ? { filter: 'blur(2px)' } : undefined}>
        <Figure id={id} x={xA(fr)} floor={FLOOR} pose={pose} facing={1} color="#b6bbbc" light="#f6f7f6" dark="#5f6566" glow={ghost ? 0 : 0.25 * interpolate(fr, [A_PHONE[1], A_PHONE[1] + 20], [0, 1], clamp)} />

          {!ghost && held ? <Held at={g.armFront.hand} kind={held} level={held === 'glass' ? 1 - 0.7 * sip : 1} rot={held === 'bottle' ? -20 - 60 * sips(fr, A_GLASSES) : -30 * sip} /> : null}
          {!ghost && win(fr, A_PHONE[0], A_PHONE[1], 6) > 0.1 ? (
            <g opacity={win(fr, A_PHONE[0], A_PHONE[1], 6)}>
              <rect x={g.armBack.hand.x - 16} y={g.armBack.hand.y - 30} width={32} height={54} rx={7} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
              <rect x={g.armBack.hand.x - 12} y={g.armBack.hand.y - 25} width={24} height={44} rx={4} fill={BRAND} opacity={0.85} />
            </g>
          ) : null}
        
      </g>
    );
  };
  const drawB = (fr: number, id: string, ghost: number) => {
    const pose = poseB(fr);
    const facing = facingB(fr);
    const lift = liftB(fr);
    const g = figureGeometry(xB(fr), FLOOR - lift, pose, facing);
    const held = holdB(fr);
    const sip = Math.max(sips(fr, B_COFFEE), sips(fr, B_GLASSES), win(fr, CLINK + 6, 640, 4));
    return (
      <g opacity={ghost ? 0.2 * ghost : 1} style={ghost ? { filter: 'blur(2px)' } : undefined}>
        <Figure id={id} x={xB(fr)} floor={FLOOR - lift} pose={pose} facing={facing} color={BRAND} light="#effff7" dark="#2f8f65" glow={ghost ? 0 : 0.18 + 0.3 * (energyB(fr) - 0.8)} />

          {!ghost && held ? <Held at={g.armFront.hand} kind={held} level={held === 'glass' ? 1 - 0.7 * sip : 1} rot={30 * sip} /> : null}
          {!ghost && win(fr, B_PHONE[0], B_PHONE[1], 6) > 0.1 ? (
            <g opacity={win(fr, B_PHONE[0], B_PHONE[1], 6)}>
              <rect x={g.armBack.hand.x - 16} y={g.armBack.hand.y - 30} width={32} height={54} rx={7} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
              <rect x={g.armBack.hand.x - 12} y={g.armBack.hand.y - 25} width={24} height={44} rx={4} fill={BRAND} opacity={0.85} />
            </g>
          ) : null}
        
      </g>
    );
  };
  // Motion trail: faded copies a few frames back, only while the figure is really moving.
  const moved = (pos: (fr: number) => { x: number; y: number }, back: number) => {
    const a = pos(f);
    const b = pos(f - back);
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const headA = (fr: number) => figureGeometry(xA(fr), FLOOR, poseA(fr), 1).head;
  const headB = (fr: number) => figureGeometry(xB(fr), FLOOR - liftB(fr), poseB(fr), facingB(fr)).head;
  const trail = (draw: (fr: number, id: string, ghost: number) => React.ReactNode, head: (fr: number) => { x: number; y: number }, key: string) =>
    [9, 6, 3].map((back, i) => {
      const strength = Math.min(1, Math.max(0, (moved(head, back) - 10) / 30));
      return strength > 0.05 ? <g key={`${key}${back}`}>{draw(f - back, `${key}g${back}`, strength * (i + 1) / 3)}</g> : null;
    });

  const shadow = (x: number, lift = 0) => <ellipse cx={x} cy={FLOOR + 3} rx={110 - lift * 2} ry={12} fill="#000" opacity={0.6 - lift * 0.015} style={{ filter: 'blur(4px)' }} />;

  const bottle = (() => {
    if (f < TOSS || f > CATCH) return null;
    return (
      <>
        {[8, 6, 4, 2].map((back, i) => {
          const fr = Math.max(TOSS, f - back);
          const b = bottleAt(fr);
          return (
            <g key={back} opacity={0.12 + 0.07 * i} style={{ filter: 'blur(2px)' }}>
              <Held at={b} kind="bottle" rot={b.rot} />
            </g>
          );
        })}
        <Held at={bottleAt(f)} kind="bottle" rot={bottleAt(f).rot} />
      </>
    );
  })();

  const figures = (reflection: boolean) => (
    <>
      <Plant x={A_TABLE} health={plantA(f)} side={1} />
      <Plant x={B_TABLE} health={plantB(f)} side={-1} />
      {reflection ? null : shadow(xA(f))}
      {reflection ? null : shadow(xB(f), liftB(f))}
      {reflection ? null : trail(drawA, headA, 'ta')}
      {reflection ? null : trail(drawB, headB, 'tb')}
      {drawA(f, reflection ? 'ar' : 'a', 0)}
      {drawB(f, reflection ? 'br' : 'b', 0)}
      {reflection ? null : bottle}
    </>
  );

  // Hook: a drop falls, splashes, the day starts.
  const drop = (() => {
    if (f > 30) return null;
    const p = interpolate(f, [0, 10], [0, 1], { ...clamp, easing: (q) => q * q });
    const splash = interpolate(f, [10, 30], [0, 1], clamp);
    return (
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        {f <= 11 ? <path d={`M540,${560 + 360 * p - 40} C560,${560 + 360 * p - 10} 560,${560 + 360 * p + 12} 540,${560 + 360 * p + 12} C520,${560 + 360 * p + 12} 520,${560 + 360 * p - 10} 540,${560 + 360 * p - 40} Z`} fill={WATER} /> : null}
        {[0, 1, 2].map((k) => {
          const t = Math.max(0, splash - k * 0.15);
          return t > 0 ? <ellipse key={k} cx={540} cy={920} rx={40 + 360 * t} ry={10 + 60 * t} fill="none" stroke={BRAND} strokeWidth={4 * (1 - t)} opacity={(1 - t) * 0.9} /> : null;
        })}
      </svg>
    );
  })();

  const nA = count(f, A_GLASSES);
  const nB = count(f, B_GLASSES);
  const pulse = (times: number[]) => Math.max(0, ...times.map((t) => interpolate(f - t, [0, 3, 12], [0, 1, 0], clamp)));
  const ache = win(f, HEADACHE[0], HEADACHE[1], 7);
  const dimA = dimOf('a', f);
  const dimB = dimOf('b', f);
  const finalIn = interpolate(f, [588, 604], [0, 1], { ...clamp, easing: outCubic });

  const sounds: { name: string; at: number; volume?: number }[] = [
    { name: 'drop', at: 9, volume: 0.6 },
    { name: 'whoosh', at: 10, volume: 0.18 },
    ...[...B_COFFEE, ...A_COFFEE].map((t) => ({ name: 'gulp', at: t - 6, volume: 0.22 })),
    ...B_GLASSES.map((t, i) => ({ name: 'drop', at: t, volume: i === 0 || i === 7 ? 0.5 : 0.3 })),
    ...B_GLASSES.slice(0, 1).map((t) => ({ name: 'gulp', at: t - 8, volume: 0.3 })),
    { name: 'tick', at: B_PHONE[0] + 8, volume: 0.4 },
    { name: 'down', at: 330, volume: 0.18 },
    { name: 'ask', at: HEADACHE[0] + 6, volume: 0.3 },
    { name: 'win', at: B_GLASSES[7]! + 2, volume: 0.25 },
    ...Array.from({ length: 4 }, (_, k) => ({ name: 'step', at: JOG[0] + 5 + k * 10, volume: 0.16 })),
    { name: 'whoosh', at: TOSS, volume: 0.25 },
    { name: 'thump', at: CATCH, volume: 0.25 },
    { name: 'gulp', at: A_GLASSES[0]! - 8, volume: 0.3 },
    { name: 'drop', at: A_GLASSES[0]!, volume: 0.5 },
    { name: 'tick', at: A_PHONE[0] + 8, volume: 0.45 },
    ...[0, 13].map((d) => ({ name: 'step', at: WALK[0] + 4 + d, volume: 0.14 })),
    { name: 'ping', at: CLINK, volume: 0.45 },
    { name: 'drop', at: 630, volume: 0.35 },
  ];

  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      {music ? <Sfx name="beat-water" at={0} volume={0.5} /> : null}
      {sounds.map((x, index) => (
        <Sfx key={index} name={x.name} at={x.at} volume={(x.volume ?? 1) * 0.7} />
      ))}
      {!music && pad ? <Sfx name="pad" at={0} volume={0.5} /> : null}

      <Scene fr={f}>
        <Reflection>{figures(true)}</Reflection>
        {figures(false)}
      </Scene>
      {drop}

      {/* A's headache: soft lines around the head */}
      {ache > 0.05
        ? (() => {
            const h = headA(f);
            return (
              <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: ache }}>
                {[0, 1, 2].map((k) => {
                  const a = (-150 + k * 40 + Math.sin(f / 4 + k) * 6) * (Math.PI / 180);
                  return <line key={k} x1={h.x + Math.cos(a) * 96} y1={h.y + Math.sin(a) * 96} x2={h.x + Math.cos(a) * 126} y2={h.y + Math.sin(a) * 126} stroke={ALARM} strokeWidth={5} strokeLinecap="round" />;
                })}
              </svg>
            );
          })()
        : null}

      {/* Rings and batteries */}
      <Ring x={A_X} n={nA} pulse={pulse(A_GLASSES)} dim={false} />
      <Battery x={A_X} value={energyA(f)} />
      <Ring x={B_X} n={nB} pulse={pulse(B_GLASSES)} dim={false} />
      <Battery x={B_X} value={energyB(f)} />
      <Logged x={B_X} t={f - B_PHONE[0] - 6} n={1} />
      <Logged x={A_X + 60} t={f - A_PHONE[0] - 6} n={1} />

      {/* Spotlight: the side not in focus dims */}
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: dimA, background: 'linear-gradient(90deg, rgba(5,7,7,0.74) 0%, rgba(5,7,7,0.66) 42%, rgba(5,7,7,0) 56%)' }} />
      <AbsoluteFill style={{ pointerEvents: 'none', opacity: dimB, background: 'linear-gradient(270deg, rgba(5,7,7,0.74) 0%, rgba(5,7,7,0.66) 42%, rgba(5,7,7,0) 56%)' }} />

      {/* Clock */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 226, display: 'flex', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 20px', borderRadius: 22, background: 'rgba(18,22,21,0.9)', border: '1px solid rgba(255,255,255,0.12)', fontFamily: font, fontSize: 32, fontWeight: 300, color: INK, opacity: interpolate(f, [588, 600], [1, 0], clamp) }}>
          <Clock size={26} strokeWidth={1.6} color={MUTED} />
          <span style={{ minWidth: 86 }}>{hhmm(m)}</span>
          {daylight(m) > 0.3 ? <Sun size={26} strokeWidth={1.6} color={A_TINT} /> : <Moon size={26} strokeWidth={1.6} color={BRAND} />}
        </div>
      </div>

      <TopCaption f={f} from={0} to={72} lines={['Same morning.', 'Same coffee.']} />
      <TopCaption f={f} from={76} to={150} lines={['One drinks a glass of water…', 'and taps +1.']} />
      <TopCaption f={f} from={154} to={214} lines={['The other…', 'just more coffee.']} />
      <TopCaption f={f} from={218} to={294} lines={['Every couple of hours,', '+1 glass.']} />
      <TopCaption f={f} from={298} to={370} lines={['By 3 PM…', 'running on empty.']} />
      <TopCaption f={f} from={374} to={452} lines={['8 glasses.', 'Still full of energy.']} />
      <TopCaption f={f} from={456} to={560} lines={['It starts with', 'one glass.']} />
      <TopCaption f={f} from={566} to={WATER_FRAMES + 4} lines={['Small habit.', 'Big difference.']} />

      {/* Logo between them at the end */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1330, display: 'flex', justifyContent: 'center', opacity: finalIn, transform: `translateY(${(1 - finalIn) * 14}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 24px', borderRadius: 24, background: 'radial-gradient(ellipse at center, rgba(8,10,10,0.9), rgba(8,10,10,0.5) 70%, transparent)', fontFamily: font }}>
          <Img src={staticFile('logo.svg')} style={{ width: 58, height: 58, borderRadius: 14 }} />
          <div>
            <div style={{ fontSize: 36, lineHeight: '40px', fontWeight: 200, color: INK }}>MindKeep</div>
            <div style={{ fontSize: 18, fontWeight: 300, color: BRAND, letterSpacing: '0.2em' }}>mindkeep.cloud</div>
          </div>
        </div>
      </div>
      {f >= CLINK && f < CLINK + 24 ? (
        <div style={{ position: 'absolute', left: CENTER - 60, top: 560, width: 120, height: 120, display: 'grid', placeItems: 'center', opacity: interpolate(f - CLINK, [0, 4, 16, 24], [0, 1, 1, 0]), transform: `scale(${spring({ frame: f - CLINK, fps, config: { damping: 10 } })})`, filter: `drop-shadow(0 0 20px ${BRAND})` }}>
          <Droplet size={70} strokeWidth={1.6} color={BRAND} fill={BRAND} />
        </div>
      ) : null}

      <Finish frame={f} />
      {guides ? <SafeZones /> : null}
    </AbsoluteFill>
  );
}
