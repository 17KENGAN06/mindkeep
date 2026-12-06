import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BRAND, Finish, Sfx, clamp, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { GREY, MINT, MintGlow } from './Mint';
import { Kicker, UI, display, useReveal } from './GlassUI';
import { loadFont as loadSora } from '@remotion/google-fonts/Sora';

const { fontFamily: sora } = loadSora('normal', { weights: ['400', '600', '700'], subsets: ['latin'] });

type Pt = { x: number; y: number };
/** World -> screen for the camera. */
type Proj = (p: Pt) => Pt;

/** Grey's doubts, floating up from his head (world coordinates, 30 fps units). */
const DOUBTS: { at: number; text: string; dx: number; dy: number }[] = [
  { at: 90, text: 'Not perfect yet.', dx: -40, dy: -330 },
  { at: 150, text: 'Is it exactly 15 cm?', dx: 150, dy: -390 },
  { at: 210, text: 'One more check.', dx: -10, dy: -350 },
  { at: 270, text: 'It has to be perfect.', dx: 150, dy: -400 },
];

function Float({ f, at, life = 70, pos, proj, children, width = 360 }: { f: number; at: number; life?: number; pos: Pt; proj: Proj; children: React.ReactNode; width?: number }) {
  const t = f - at;
  if (t < 0 || t > life) return null;
  const inn = interpolate(t, [0, 12], [0, 1], { ...clamp, easing: smooth });
  const out = interpolate(t, [life - 14, life], [1, 0], clamp);
  const drift = { x: pos.x + Math.sin((f + at) / 18) * 10, y: pos.y - t * 0.9 };
  const sp = proj(drift);
  return (
    <div
      style={{
        position: 'absolute',
        left: Math.max(30, Math.min(1080 - width - 30, sp.x - width / 2)),
        top: sp.y,
        width,
        textAlign: 'center',
        opacity: inn * out,
        transform: `translateY(${(1 - inn) * 14}px) scale(${0.94 + 0.06 * inn})`,
        filter: `blur(${(1 - inn) * 6}px)`,
      }}
    >
      <div
        style={{
          display: 'inline-block',
          padding: '16px 24px',
          borderRadius: 20,
          background: 'rgba(16,22,32,0.38)',
          border: '1px solid rgba(220,230,245,0.14)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 12px 40px rgba(0,0,0,0.35)',
          fontFamily: display,
          fontWeight: 500,
          fontSize: 32,
          color: '#e8ecf2',
          whiteSpace: 'nowrap',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** Cinematic intro block: kicker, headline, info line — staggered, soft. */
function Intro({ f }: { f: number }) {
  const step = (at: number) => {
    const p = interpolate(f, [at, at + 16], [0, 1], { ...clamp, easing: smooth });
    return { opacity: p * interpolate(f, [60, 72], [1, 0], clamp), transform: `translateY(${(1 - p) * 14}px)` };
  };
  const box = interpolate(f, [2, 14], [0, 1], { ...clamp, easing: smooth }) * interpolate(f, [62, 74], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', top: 300, left: 60, right: 60, opacity: box }}>
      <div
        style={{
          padding: '58px 40px 54px',
          borderRadius: 14,
          background: 'rgba(8,11,16,0.55)',
          border: '1px solid rgba(225,232,242,0.12)',
          textAlign: 'center',
          fontFamily: sora,
        }}
      >
        <div style={{ fontSize: 20, fontWeight: 600, letterSpacing: '0.34em', paddingLeft: '0.34em', color: '#8e98a6', ...step(8) }}>SAME TASK</div>
        <div style={{ fontSize: 78, fontWeight: 700, lineHeight: 1.04, color: '#ffffff', marginTop: 22, ...step(16) }}>Get out.</div>
        <div style={{ fontSize: 24, fontWeight: 400, color: '#9aa3ae', marginTop: 22, ...step(26) }}>Same room. Same rungs.</div>
      </div>
    </div>
  );
}

function Story({ f, proj, greyHead, greenHead }: { f: number; proj: Proj; greyHead: Pt; greenHead: Pt }) {
  const end = useReveal(f, G_STEP + 22, 9999);
  return (
    <>
      <Intro f={f} />
      {DOUBTS.map((d) => (
        <Float key={d.at} f={f} at={d.at} pos={{ x: greyHead.x + d.dx, y: greyHead.y + d.dy * 0.4 }} proj={proj}>
          {d.text}
        </Float>
      ))}
      <Float f={f} at={DROP - 26} life={52} pos={{ x: greenHead.x - 120, y: greenHead.y - 150 }} proj={proj}>
        Just start. Fix it later.
      </Float>
      <Float f={f} at={G_GRAB + 10} life={44} pos={{ x: greyHead.x + 60, y: greyHead.y - 160 }} proj={proj}>
        …it's not perfect.
      </Float>
      <Float f={f} at={G_SIT + 6} life={60} pos={{ x: greyHead.x + 80, y: greyHead.y - 120 }} proj={proj}>
        Tomorrow.
      </Float>
      <div style={{ position: 'absolute', top: 250, width: '100%', textAlign: 'center', ...end }}>
        <Kicker color={UI.muted}>Lesson</Kicker>
        <div style={{ fontFamily: display, fontWeight: 700, fontSize: 76, lineHeight: 1.02, color: '#f1f4f8', marginTop: 18 }}>
          Perfect waits.
          <br />
          <span style={{ color: '#aeb8c4' }}>Done climbs.</span>
        </div>
      </div>
    </>
  );
}

const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

/** Colour palettes for the scene (characters keep their own colours). */
export const PALETTES = {
  jade: { bg: '#030404', roomTop: '#111312', roomBot: '#050606', skyTop: '#020303', skyBot: '#07130f', bulb: '#e9d2a8', bulbPower: 0.45, brick: 0.018, pipe: '#141716', floor: '#060707', slab: '#0f1211', lid: '#181c1b', rail: '#303534', rung: '#b9bfbd', crate: '#161918', crateTop: '#202423', shaft: 0.22 },
  midnight: { bg: '#03050a', roomTop: '#0f141b', roomBot: '#04060a', skyTop: '#020409', skyBot: '#08171a', bulb: '#bcd6ff', bulbPower: 0.35, brick: 0.02, pipe: '#121821', floor: '#05070b', slab: '#0d1219', lid: '#151c25', rail: '#2c3542', rung: '#b7c2cc', crate: '#121821', crateTop: '#1b2330', shaft: 0.24 },
  onyx: { bg: '#050403', roomTop: '#1a1511', roomBot: '#070504', skyTop: '#030303', skyBot: '#0a1410', bulb: '#ffc98a', bulbPower: 0.7, brick: 0.022, pipe: '#1c1814', floor: '#080605', slab: '#14110e', lid: '#1e1915', rail: '#3a332c', rung: '#cfc7bc', crate: '#1a1612', crateTop: '#251f19', shaft: 0.26 },
} as const;
export type PaletteName = keyof typeof PALETTES;
let PAL: (typeof PALETTES)[PaletteName] = PALETTES.midnight;

// "One rung at a time", 20 s at 60 fps. Two people stuck in an underground basement with
// the same crate of rungs and an empty ladder frame. Grey drowns in doubts and keeps measuring
// the first rung. Green just starts, climbs out to the surface, then drops one rung back to Grey.
export const LADDER_FPS = 60;
export const LADDER_FRAMES = 19 * LADDER_FPS;

// ---------------------------------------------------------------- timeline (30 fps units)
const TAKE = [34, 70] as const; // Green takes the bundle from its crate onto its back
const START = 76;
const CYCLE = 34;
const RUNGS = 6;
const TOP = START + CYCLE * RUNGS; // 328
const HATCH = START + CYCLE * 3;
const EXIT = [TOP + 4, TOP + 26] as const;
const TURN = TOP + 34; // Green turns back to the hatch, kneels
const DROP = TOP + 52; // lets a rung fall
const LAND = DROP + 16;
const SLIDE_END = LAND + 14;
const G_GRAB = LAND + 8; // Grey takes one rung from his crate
const G_TOSS = LAND + 52; // ...looks at it, and tosses it away
const G_TOSS_LAND = G_TOSS + 26;
const G_SIT = G_TOSS + 34; // sits down with his phone
const G_STEP = G_SIT + 8; // (lesson timing anchor)
const END = G_SIT + 120;
const OUTRO_AT = G_STEP + 14;
const PHONE_SIT: Pose = { lean: 24, head: 34, armBack: [30, 78], armFront: [40, 70], legBack: [76, -86], legFront: [84, -94] };
const TOSS_UP: Pose = { ...STAND, lean: -8, head: -6, armFront: [-150, 30], armBack: [-20, 20] };
const TOSS_OUT: Pose = { ...STAND, lean: 14, head: 10, armFront: [96, 0], armBack: [10, 20] };

// ---------------------------------------------------------------- layout
const FLOOR = 1560;
const ROOF = 860;
const SLAB = 36;
const SCALE = 0.62;
const RISE = (FLOOR - ROOF) / (RUNGS + 1);
const M_X = 790;
const M_L = M_X - 78;
const M_R = M_X + 78;
const HOLE = [M_L - 28, M_R + 28] as const;
const G_LAD = 420; // Grey's ladder centre
const G_L = G_LAD - 78;
const G_R = G_LAD + 78;
const GREY_X = 230;
const M_CRATE = 960;
const G_CRATE = 110;
const RUNG_W = M_R - M_L;

const rungY = (i: number) => FLOOR - (i + 1) * RISE;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (f: number, a: number, b: number) => smooth(Math.max(0, Math.min(1, (f - a) / (b - a))));

// ---------------------------------------------------------------- poses
type V = { x: number; y: number };
function handOf(x: number, floor: number, pose: Pose, facing: 1 | -1, which: 'armFront' | 'armBack' = 'armFront'): V {
  const h = figureGeometry(x, floor, pose, facing)[which].hand;
  return { x: x + (h.x - x) * SCALE, y: floor + (h.y - floor) * SCALE };
}
function shoulderOf(x: number, floor: number, pose: Pose, facing: 1 | -1): V {
  const s = figureGeometry(x, floor, pose, facing).shoulder;
  return { x: x + (s.x - x) * SCALE, y: floor + (s.y - floor) * SCALE };
}

/** Bend forward so the front hand lands `height` px above the feet (solved once). */
function placePose(height: number): Pose {
  let best: Pose = STAND;
  let err = Infinity;
  for (let lean = 10; lean <= 50; lean += 2) {
    for (let a = 20; a <= 120; a += 2) {
      const p: Pose = { ...STAND, lean, head: lean * 0.7, armFront: [a, 10], armBack: [a - 10, 16], legFront: [14, 18], legBack: [-8, 12] };
      const h = handOf(0, 0, p, 1);
      const e = Math.abs(-h.y - height) * 3 + Math.abs(h.x - 46);
      if (e < err) {
        err = e;
        best = p;
      }
    }
  }
  return best;
}
const PLACE = placePose(RISE - 4);
const PICK_FLOOR = placePose(22);
const BEHIND: Pose = { ...STAND, lean: 4, head: -6, armFront: [-48, 130], armBack: [10, 20] }; // hand to the bundle on the back
const PULL: Pose = { ...STAND, lean: 2, head: 6, armFront: [60, 40], armBack: [10, 20] }; // rung in front of the chest
const STEP_UP: Pose = { lean: 10, head: -4, armFront: [120, 20], armBack: [100, 30], legFront: [72, -100], legBack: [-6, 0], plant: 1 };
const PROUD: Pose = { ...STAND, lean: -3, head: -14, armFront: [155, -20], armBack: [140, -10] };
const KNEEL: Pose = { lean: 36, head: 40, armFront: [40, 10], armBack: [30, 20], legBack: [0, -90], legFront: [86, -88] };
const HOLD: Pose = { ...STAND, lean: 18, head: 22, armFront: [74, 12], armBack: [66, 16] };
const MEASURE: Pose = { ...STAND, lean: 26, head: 34, armFront: [82, 6], armBack: [70, 14] };
const SCRATCH: Pose = { ...STAND, lean: 2, head: 22, armFront: [158, 60], armBack: [14, 30] };
const LOOK_UP: Pose = { ...STAND, lean: -6, head: -36, armFront: [30, 60], armBack: [10, 30] };

// ---------------------------------------------------------------- green
type Green = { pose: Pose; x: number; floor: number; facing: 1 | -1; placed: number; carry: V | null; carryRot: number; bundle: number; onBack: boolean };

function green(f: number): Green {
  // Intro: walk to the crate, bend, sling the bundle on the back, walk back to the ladder.
  if (f < START) {
    const go = ease(f, 18, TAKE[0]);
    const back = ease(f, TAKE[1] - 6, START - 2);
    const x = lerp(lerp(M_X, M_CRATE - 70, go), M_X, back);
    const bend = ease(f, TAKE[0], TAKE[0] + 8) * (1 - ease(f, TAKE[0] + 16, TAKE[0] + 24));
    const sling = ease(f, TAKE[0] + 16, TAKE[1]);
    let pose = mixPose(STAND, PICK_FLOOR, bend);
    pose = mixPose(pose, BEHIND, Math.sin(sling * Math.PI));
    const walking = (f > 18 && f < TAKE[0]) || (f > TAKE[1] - 6 && f < START - 2);
    if (walking) pose = { ...pose, legFront: [18 * Math.sin(f / 2.5), 0], legBack: [-18 * Math.sin(f / 2.5), 0], plant: 0 };
    const onBack = f > TAKE[0] + 20;
    const hand = handOf(x, FLOOR, pose, 1);
    return { pose, x, floor: FLOOR, facing: 1, placed: 0, carry: !onBack && f > TAKE[0] + 6 ? hand : null, carryRot: 80, bundle: RUNGS, onBack };
  }
  // Building: per rung — reach behind, pull a rung, bend and slot it in, step up.
  if (f < TOP) {
    const t = (f - START) / CYCLE;
    const k = Math.floor(t);
    const u = t - k;
    const floor0 = k === 0 ? FLOOR : rungY(k - 1);
    // Climb: long ease-in-out with a soft weight shift instead of a hop.
    const climb = ease(u, 0.46, 1);
    const floor = lerp(floor0, rungY(k), climb);
    let pose = STAND;
    pose = mixPose(pose, BEHIND, ease(u, 0, 0.14) * (1 - ease(u, 0.12, 0.28)));
    pose = mixPose(pose, PULL, ease(u, 0.12, 0.28) * (1 - ease(u, 0.26, 0.4)));
    pose = mixPose(pose, PLACE, ease(u, 0.26, 0.4) * (1 - ease(u, 0.44, 0.62)));
    pose = mixPose(pose, STEP_UP, Math.pow(Math.sin(climb * Math.PI), 1.4));
    pose = { ...pose, lean: pose.lean + Math.sin(climb * Math.PI) * 4 };
    const hand = handOf(M_X, floor, pose, 1);
    const sh = shoulderOf(M_X, floor, pose, 1);
    const fromBack: V = { x: sh.x - 22, y: sh.y + 30 };
    const slot: V = { x: M_X, y: rungY(k) };
    const holding = u > 0.08 && u < 0.46;
    const grab = ease(u, 0.08, 0.2); // back bundle -> hand
    const snap = ease(u, 0.32, 0.46); // hand -> slot
    const inHand = { x: lerp(fromBack.x, hand.x - 20, grab), y: lerp(fromBack.y, hand.y, grab) };
    const carry = holding ? { x: lerp(inHand.x, slot.x, snap), y: lerp(inHand.y, slot.y, snap) } : null;
    const placed = k + (u >= 0.46 ? 1 : 0);
    return { pose, x: M_X, floor, facing: 1, placed, carry, carryRot: lerp(110, 0, ease(u, 0.1, 0.4)), bundle: RUNGS - k - (u > 0.08 ? 1 : 0), onBack: true };
  }
  // Out through the hatch, cheer, then turn around, kneel and drop a rung.
  const out = ease(f, EXIT[0], EXIT[1]);
  const hop = Math.sin(out * Math.PI) * 40;
  const x = M_X + 120 * out;
  let pose = mixPose(STAND, STEP_UP, Math.sin(out * Math.PI));
  pose = mixPose(pose, PROUD, ease(f, EXIT[1], EXIT[1] + 10) * (1 - ease(f, TURN - 6, TURN)));
  const turned = f >= TURN;
  pose = mixPose(pose, KNEEL, ease(f, TURN, TURN + 12));
  pose = mixPose(pose, { ...KNEEL, armFront: [60, -20], head: 46 }, ease(f, DROP - 14, DROP) * (1 - ease(f, DROP + 20, DROP + 34)));
  const floor = lerp(rungY(RUNGS - 1), ROOF, out) - hop;
  return {
    pose,
    x,
    floor,
    facing: turned ? -1 : 1,
    placed: RUNGS,
    carry: null,
    carryRot: 80,
    bundle: 0,
    onBack: false,
  };
}

// ---------------------------------------------------------------- grey
const LOOP = 104;
function grey(f: number) {
  const done = f >= LAND - 4;
  const l = f < 14 || done ? -1 : (((f - 14) % LOOP) + LOOP) % LOOP / LOOP;
  const k = (a: number, b: number) => (l < 0 ? 0 : ease(l, a, b));
  let pose = STAND;
  pose = mixPose(pose, PICK_FLOOR, k(0, 0.1) * (1 - k(0.12, 0.2)));
  pose = mixPose(pose, HOLD, k(0.12, 0.2) * (1 - k(0.25, 0.32)));
  pose = mixPose(pose, { ...MEASURE, head: MEASURE.head + 6 * Math.sin(f / 5) }, k(0.25, 0.32) * (1 - k(0.65, 0.7)));
  pose = mixPose(pose, { ...HOLD, head: 14 + 12 * Math.sin(f * 0.9) }, k(0.65, 0.7) * (1 - k(0.78, 0.84)));
  pose = mixPose(pose, PICK_FLOOR, k(0.78, 0.86) * (1 - k(0.88, 0.92)));
  pose = mixPose(pose, { ...SCRATCH, head: SCRATCH.head + 5 * Math.sin(f) }, k(0.9, 0.94) * (1 - k(0.98, 1)));
  // Looks up when Green is out; after the advice: takes one rung, weighs it, tosses it, sits.
  pose = mixPose(pose, LOOK_UP, ease(f, EXIT[0], EXIT[0] + 20) * (1 - ease(f, LAND - 6, LAND + 6)));
  pose = mixPose(pose, PICK_FLOOR, ease(f, LAND - 4, G_GRAB) * (1 - ease(f, G_GRAB + 4, G_GRAB + 18)));
  pose = mixPose(pose, { ...HOLD, head: 22 + 8 * Math.sin(f / 9) }, ease(f, G_GRAB + 4, G_GRAB + 18) * (1 - ease(f, G_TOSS - 14, G_TOSS - 4)));
  pose = mixPose(pose, TOSS_UP, ease(f, G_TOSS - 14, G_TOSS - 4) * (1 - ease(f, G_TOSS - 4, G_TOSS + 4)));
  pose = mixPose(pose, TOSS_OUT, ease(f, G_TOSS - 4, G_TOSS + 4) * (1 - ease(f, G_TOSS + 12, G_SIT)));
  pose = mixPose(pose, { ...PHONE_SIT, head: PHONE_SIT.head + 3 * Math.sin(f / 14) }, ease(f, G_TOSS + 12, G_SIT + 6));
  const x = GREY_X;
  const floor = FLOOR;
  const held = l > 0.1 && l < 0.86;
  return { pose, x, floor, l, held, toSlot: k(0.14, 0.25) * (1 - k(0.74, 0.84)), measuring: k(0.3, 0.36) * (1 - k(0.62, 0.66)) };
}

// ---------------------------------------------------------------- drawing
function Scaled({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${SCALE}) translate(${-x} ${-y})`}>{children}</g>;
}

function Rung({ x, y, w = RUNG_W, rot = 0, glow = 0 }: { x: number; y: number; w?: number; rot?: number; glow?: number }) {
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      <rect x={x - w / 2} y={y - 8} width={w} height={16} rx={7} fill={PAL.rung} />
      <rect x={x - w / 2 + 4} y={y - 8} width={w - 8} height={4} rx={2} fill="#ffffff" opacity={0.55} />
      <rect x={x - w / 2} y={y + 5} width={w} height={3} rx={1.5} fill="#000" opacity={0.25} />
      {glow ? <rect x={x - w / 2} y={y + 6} width={w} height={3} rx={1.5} fill={BRAND} opacity={glow} style={{ filter: `drop-shadow(0 0 6px ${BRAND})` }} /> : null}
    </g>
  );
}

function Rails({ l, r }: { l: number; r: number }) {
  const top = ROOF + SLAB - 4;
  return (
    <g>
      {[l, r].map((x) => (
        <g key={x}>
          <rect x={x - 8} y={top} width={16} height={FLOOR - top} rx={8} fill={PAL.rail} />
          <rect x={x - 6} y={top} width={4} height={FLOOR - top} rx={2} fill="#ffffff" opacity={0.16} />
          {/* little brackets where rungs go */}
          {Array.from({ length: RUNGS }, (_, i) => (
            <rect key={i} x={x - (x === l ? -6 : 12)} y={rungY(i) - 3} width={6} height={6} rx={2} fill="#6b7170" />
          ))}
        </g>
      ))}
    </g>
  );
}

function Crate({ x, count, label }: { x: number; count: number; label?: boolean }) {
  return (
    <g>
      {Array.from({ length: count }, (_, i) => (
        <Rung key={i} x={x - 30 + i * 10} y={FLOOR - 130} w={150} rot={80 + (i % 2 ? 4 : -3)} />
      ))}
      <rect x={x - 70} y={FLOOR - 100} width={140} height={100} rx={8} fill={PAL.crate} />
      <rect x={x - 70} y={FLOOR - 100} width={140} height={10} rx={4} fill={PAL.crateTop} />
      {[0, 1].map((i) => (
        <rect key={i} x={x - 62} y={FLOOR - 74 + i * 34} width={124} height={4} rx={2} fill="#1c1f1e" />
      ))}
      {label ? null : null}
    </g>
  );
}

function Tape({ amount, f }: { amount: number; f: number }) {
  if (amount <= 0.01) return null;
  const y = rungY(0) - 52;
  const x1 = lerp(G_L, G_R, amount);
  const reading = ['14.8', '15.1', '14.9', '15.0', '14.95'][Math.floor(f / 8) % 5];
  return (
    <g opacity={Math.min(1, amount * 2)}>
      <rect x={G_L - 18} y={y - 14} width={28} height={28} rx={6} fill="#3a3e3d" />
      <rect x={G_L} y={y - 5} width={x1 - G_L} height={10} fill="#e3cf7d" />
      {Array.from({ length: Math.floor((x1 - G_L) / 12) }, (_, i) => (
        <rect key={i} x={G_L + 6 + i * 12} y={y - 5} width={1.5} height={i % 5 ? 4 : 8} fill="#5a4a12" />
      ))}
      <text x={G_LAD} y={y - 22} textAnchor="middle" fill="#e8ecea" fontSize={26} fontFamily="monospace" opacity={amount}>
        {reading}
      </text>
    </g>
  );
}

function Room({ f, open }: { f: number; open: number }) {
  const flicker = 0.85 + 0.15 * Math.sin(f * 0.7) * Math.sin(f * 0.23);
  return (
    <g>
      <defs>
        <radialGradient id="ld-room" cx="0.3" cy="0.75" r="0.9">
          <stop offset="0%" stopColor={PAL.roomTop} />
          <stop offset="100%" stopColor={PAL.roomBot} />
        </radialGradient>
        <linearGradient id="ld-dawn" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#5d7fa3" stopOpacity={0} />
          <stop offset="100%" stopColor="#5d7fa3" stopOpacity={0.28} />
        </linearGradient>
        <linearGradient id="ld-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={PAL.skyTop} />
          <stop offset="100%" stopColor={PAL.skyBot} />
        </linearGradient>
        <linearGradient id="ld-shaft" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={BRAND} stopOpacity={PAL.shaft} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </linearGradient>
        <radialGradient id="ld-bulb" cx="0.5" cy="0" r="1">
          <stop offset="0%" stopColor={PAL.bulb} stopOpacity={0.22 * PAL.bulbPower} />
          <stop offset="100%" stopColor={PAL.bulb} stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* outside: the surface at dawn — a hill, a horizon, a moon */}
      <rect x={-420} y={0} width={1920} height={ROOF} fill="url(#ld-sky)" />
      <rect x={-420} y={ROOF - 260} width={1920} height={260} fill="url(#ld-dawn)" />
      {Array.from({ length: 34 }, (_, i) => (
        <circle key={i} cx={rand(i) * 1080} cy={rand(i + 99) * (ROOF - 320)} r={0.8 + rand(i + 7) * 1.4} fill="#fff" opacity={0.12 + 0.3 * Math.abs(Math.sin(f / 20 + i))} />
      ))}
      <circle cx={210} cy={300} r={38} fill="#dfe8f5" opacity={0.85} style={{ filter: 'drop-shadow(0 0 30px #9fb8d6)' }} />
      <circle cx={224} cy={292} r={34} fill="#0a1220" opacity={0.9} />
      {/* distant hills and city lights on the horizon */}
      <path d={`M -420 ${ROOF - 120} C 200 ${ROOF - 190} 360 ${ROOF - 150} 540 ${ROOF - 170} C 720 ${ROOF - 190} 900 ${ROOF - 140} 1500 ${ROOF - 160} L 1500 ${ROOF} L -420 ${ROOF} Z`} fill="#0b1420" />
      {Array.from({ length: 26 }, (_, i) => (
        <rect key={i} x={40 + rand(i + 40) * 1000} y={ROOF - 130 - rand(i + 60) * 30} width={3} height={3} fill="#ffd9a0" opacity={0.25 + 0.4 * rand(i + 80)} />
      ))}
      <path d={`M -420 ${ROOF - 40} C 260 ${ROOF - 90} 520 ${ROOF - 30} 1500 ${ROOF - 70} L 1500 ${ROOF} L -420 ${ROOF} Z`} fill="#0e1a22" />
      {/* grass along the ground line */}
      <g stroke="#1e3a33" strokeWidth={3} strokeLinecap="round">
        {Array.from({ length: 70 }, (_, i) => {
          const x = i * 16 + rand(i + 200) * 10;
          if (x > HOLE[0] - 10 && x < HOLE[1] + 10) return null;
          const h = 10 + rand(i + 300) * 16;
          const sway = Math.sin(f / 14 + i) * 3;
          return <line key={i} x1={x} y1={ROOF} x2={x + sway} y2={ROOF - h} />;
        })}
      </g>
      <ellipse cx={M_X + 60} cy={ROOF} rx={460} ry={70} fill={BRAND} opacity={0.05 + 0.12 * open} style={{ filter: 'blur(22px)' }} />
      {/* the basement */}
      <rect x={-420} y={ROOF + SLAB} width={1920} height={FLOOR - ROOF - SLAB} fill="url(#ld-room)" />
      <g fill="#ffffff" opacity={PAL.brick}>
        {Array.from({ length: 11 }, (_, r) =>
          Array.from({ length: 9 }, (_, c) => (
            <rect key={`${r}-${c}`} x={c * 130 + (r % 2 ? 65 : 0) - 40} y={ROOF + SLAB + 10 + r * 60} width={124} height={54} rx={4} />
          )),
        )}
      </g>
      {/* pipe along the ceiling */}
      <rect x={-420} y={ROOF + SLAB + 18} width={1920} height={12} rx={6} fill={PAL.pipe} />
      {/* warm bulb over Grey */}
      <line x1={GREY_X + 90} y1={ROOF + SLAB} x2={GREY_X + 90} y2={ROOF + SLAB + 90} stroke="#3b3f3e" strokeWidth={3} />
      <circle cx={GREY_X + 90} cy={ROOF + SLAB + 100} r={12} fill={PAL.bulb} opacity={(0.5 + 0.4 * PAL.bulbPower) * flicker} style={{ filter: `drop-shadow(0 0 12px ${PAL.bulb})` }} />
      <ellipse cx={GREY_X + 90} cy={FLOOR - 200} rx={300} ry={420} fill="url(#ld-bulb)" opacity={flicker} />
      {/* floor */}
      <rect x={-420} y={FLOOR} width={1920} height={1920 - FLOOR} fill={PAL.floor} />
      <rect x={-420} y={FLOOR - 1} width={1920} height={2} fill="#ffffff" opacity={0.07} />
      {/* light shaft + dust */}
      <g opacity={open}>
        <polygon points={`${HOLE[0]},${ROOF + SLAB} ${HOLE[1]},${ROOF + SLAB} ${HOLE[1] + 170},${FLOOR} ${HOLE[0] - 130},${FLOOR}`} fill="url(#ld-shaft)" style={{ filter: 'blur(6px)' }} />
        {Array.from({ length: 24 }, (_, i) => {
          const y = ROOF + SLAB + ((rand(i + 300) * 700 + f * (0.6 + rand(i) * 0.6)) % 700);
          const x = HOLE[0] + rand(i + 500) * (HOLE[1] - HOLE[0]) + ((y - ROOF) / 700) * 80 * (rand(i + 900) - 0.3);
          return <circle key={i} cx={x} cy={y} r={1.6} fill={BRAND} opacity={0.5} />;
        })}
      </g>
    </g>
  );
}

function Ceiling({ open }: { open: number }) {
  const w = HOLE[1] - HOLE[0];
  return (
    <g>
      <defs>
        <linearGradient id="ld-soil" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#16202a" />
          <stop offset="100%" stopColor="#0a0f15" />
        </linearGradient>
      </defs>
      <rect x={-420} y={ROOF} width={HOLE[0] + 420} height={SLAB} fill="url(#ld-soil)" />
      <rect x={HOLE[1]} y={ROOF} width={1500 - HOLE[1]} height={SLAB} fill="url(#ld-soil)" />
      <rect x={-420} y={ROOF} width={1920} height={2} fill="#ffffff" opacity={0.08} />
      <g transform={`rotate(${110 * open} ${HOLE[1]} ${ROOF})`}>
        <rect x={HOLE[0]} y={ROOF} width={w} height={SLAB * 0.6} fill={PAL.lid} />
        <rect x={HOLE[0] + w / 2 - 16} y={ROOF + 6} width={32} height={6} rx={3} fill="#4c5150" />
      </g>
      <rect x={HOLE[0]} y={ROOF + SLAB * 0.6} width={w} height={3} fill={BRAND} opacity={0.5 * (1 - open)} style={{ filter: `drop-shadow(0 0 8px ${BRAND})` }} />
    </g>
  );
}

export function Ladder({ music = true, palette = 'midnight' }: { music?: boolean; palette?: PaletteName }) {
  PAL = PALETTES[palette];
  const frame = useCurrentFrame();
  const f = frame / 2;
  const g = green(f);
  const y = grey(f);
  const open = ease(f, HATCH, HATCH + 16);

  // Bundle drawn on Green's back, behind the shoulder.
  const sh = shoulderOf(g.x, g.floor, g.pose, g.facing);
  const bundleAt = { x: sh.x - g.facing * 22, y: sh.y + 30 };

  // The gift rung: falls through the hatch, lands, slides to Grey, is picked up and placed.
  const dropFrom = handOf(M_X + 120, ROOF, KNEEL, -1);
  const fall = ease(f, DROP, LAND);
  const slide = ease(f, LAND, SLIDE_END);
  const greyHand = handOf(y.x, y.floor, y.pose, 1);
  let gift: { x: number; y: number; rot: number } | null = null;
  void dropFrom;
  void fall;
  void slide;
  const crateTop = { x: G_CRATE, y: FLOOR - 130 };
  const tossFrom = handOf(GREY_X, FLOOR, TOSS_OUT, 1);
  const tossTo = { x: G_LAD + 40, y: FLOOR - 8 };
  if (f >= G_GRAB - 6 && f < G_TOSS) {
    const g0 = ease(f, G_GRAB - 6, G_GRAB + 6);
    gift = { x: lerp(crateTop.x, greyHand.x + 20, g0), y: lerp(crateTop.y, greyHand.y, g0), rot: lerp(80, 8 * Math.sin(f / 7), g0) };
  } else if (f >= G_TOSS && f < G_TOSS_LAND) {
    const t = ease(f, G_TOSS, G_TOSS_LAND);
    const arc = Math.sin(t * Math.PI) * 140;
    gift = { x: lerp(tossFrom.x, tossTo.x, t), y: lerp(tossFrom.y, tossTo.y, t) - arc, rot: 540 * t };
  } else if (f >= G_TOSS_LAND) {
    const settle = ease(f, G_TOSS_LAND, G_TOSS_LAND + 10);
    gift = { x: tossTo.x + 18 * settle, y: tossTo.y, rot: 180 + 8 * (1 - settle) * Math.sin(f) };
  }
  const phoneHand = handOf(GREY_X, FLOOR, PHONE_SIT, 1);
  const phoneOn = ease(f, G_SIT, G_SIT + 10);

  // Grey's measured rung.
  const gh = handOf(y.x, y.floor, y.pose, 1);
  const gRung = y.held
    ? { x: lerp(gh.x + 20, G_LAD, y.toSlot), y: lerp(gh.y, rungY(0) + 6, y.toSlot), rot: 3 * Math.sin(f / 3) * y.toSlot + (1 - y.toSlot) * 12 }
    : null;

  // Camera: wide -> Grey's doubts -> Green building (tracks the climb) -> surface reveal ->
  // follows the dropped rung down to Grey. Long eases + a gentle breathing drift.
  const climbLift = Math.min(260, (FLOOR - g.floor) * 0.45);
  const CAM = [
    { at: 0, x: 540, y: 980, z: 0.98 },
    { at: 60, x: 420, y: 1060, z: 1.12 },
    { at: START + 20, x: 640, y: 1060, z: 1.1 },
    { at: TOP - 10, x: 700, y: 1060, z: 1.12 },
    { at: EXIT[1] + 10, x: 600, y: 900, z: 0.96 },
    { at: DROP, x: 640, y: 900, z: 1.04 },
    { at: SLIDE_END, x: 480, y: 1060, z: 1.12 },
    { at: END, x: 440, y: 1100, z: 1.2 },
  ];
  let ci = 0;
  while (ci < CAM.length - 2 && f >= CAM[ci + 1]!.at) ci += 1;
  const ca = CAM[ci]!;
  const cb = CAM[ci + 1]!;
  const ct = ease(f, ca.at, cb.at);
  const tracking = f > START && f < TOP + 6 ? 1 : 0;
  const cam = {
    x: lerp(ca.x, cb.x, ct) + Math.sin(f / 37) * 6,
    y: lerp(ca.y, cb.y, ct) - climbLift * tracking + Math.sin(f / 29) * 5,
    z:
      lerp(ca.z, cb.z, ct) *
      (1 +
        Array.from({ length: RUNGS }, (_, i) => START + CYCLE * (i + 0.46)).reduce(
          (acc, at) => acc + (f >= at ? 0.028 * Math.exp(-(f - at) / 4) : 0),
          0,
        )),
  };
  const proj = (p: { x: number; y: number }) => ({ x: 540 + (p.x - cam.x) * cam.z, y: 960 + (p.y - cam.y) * cam.z });
  const greyHead = { x: y.x, y: y.floor - 330 };
  const greenHead = { x: g.x, y: g.floor - 330 };

  const sfx = (t: number) => Math.round(t * 2);
  const V = music ? 1 : 0.65;
  const loops = Array.from({ length: 4 }, (_, i) => 14 + i * LOOP).filter((t) => t + LOOP * 0.6 < LAND);
  return (
    <AbsoluteFill style={{ background: PAL.bg }}>
      {music ? <Sfx name="beat-memory" at={0} volume={0.45} /> : null}
      <Sfx name="thump" at={sfx(TAKE[0] + 8)} volume={0.4 * V} />
      <Sfx name="whoosh" at={sfx(TAKE[0] + 18)} volume={0.25 * V} />
      {Array.from({ length: RUNGS }, (_, i) => [
        <Sfx key={`p${i}`} name="page" at={sfx(START + CYCLE * (i + 0.2))} volume={0.25 * V} />,
        <Sfx key={`k${i}`} name="key" at={sfx(START + CYCLE * (i + 0.46))} volume={0.6 * V} />,
        <Sfx key={`s${i}`} name="step" at={sfx(START + CYCLE * (i + 0.9))} volume={0.45 * V} />,
      ])}
      {loops.flatMap((t) => [
        ...[0.34, 0.42, 0.5, 0.58].map((p) => <Sfx key={`t${t}${p}`} name="tick" at={sfx(t + LOOP * p)} volume={0.22 * V} />),
        <Sfx key={`d${t}`} name="down" at={sfx(t + LOOP * 0.86)} volume={0.2 * V} />,
      ])}
      <Sfx name="lamp" at={sfx(HATCH)} volume={0.5 * V} />
      <Sfx name="whoosh" at={sfx(EXIT[0] + 4)} volume={0.35 * V} />
      <Sfx name="win" at={sfx(EXIT[1])} volume={0.5 * V} />
      <Sfx name="page" at={sfx(G_GRAB)} volume={0.35 * V} />
      <Sfx name="whoosh" at={sfx(G_TOSS)} volume={0.35 * V} />
      <Sfx name="thump" at={sfx(G_TOSS_LAND)} volume={0.45 * V} />
      <Sfx name="buzz" at={sfx(G_SIT + 8)} volume={0.25 * V} />

      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(540 960) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`}>
        <Room f={f} open={open} />

        {/* Grey's side */}
        <Rails l={G_L} r={G_R} />
        <Crate x={G_CRATE} count={RUNGS - (y.held ? 1 : 0) - (f >= G_GRAB ? 1 : 0)} />
        <ellipse cx={y.x} cy={FLOOR + 4} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(5px)' }} />
        <Scaled x={y.x} y={y.floor}>
          <Figure id="grey" x={y.x} floor={y.floor} pose={y.pose} facing={1} {...GREY} eyes="brow" mood={f > G_TOSS ? 'sad' : 'calm'} />
        </Scaled>
        {gRung ? <Rung x={gRung.x} y={gRung.y} rot={gRung.rot} /> : null}
        <Tape amount={y.measuring} f={f} />

        {/* Green's side */}
        <Rails l={M_L} r={M_R} />
        <Crate x={M_CRATE} count={f < TAKE[0] + 6 ? RUNGS : 0} />
        {Array.from({ length: g.placed }, (_, i) => {
          const at = START + CYCLE * (i + 0.46);
          const lock = ease(f, at, at + 8);
          const t = f - at;
          const pulse = t >= 0 && t < 14 ? 1 - t / 14 : 0;
          const counter = t >= 0 && t < 26 ? Math.min(1, t / 4) * (1 - Math.max(0, (t - 16) / 10)) : 0;
          return (
            <g key={i}>
              <Rung x={M_X} y={rungY(i)} glow={f < at + 30 ? 0.8 * (1 - ease(f, at + 10, at + 30)) : 0} />
              {lock < 1 ? [M_L, M_R].map((x) => <circle key={x} cx={x} cy={rungY(i)} r={6 + 22 * lock} fill="none" stroke={BRAND} strokeWidth={2} opacity={1 - lock} />) : null}
              {t >= 0 && t < 12
                ? [M_L, M_R].flatMap((x, side) =>
                    Array.from({ length: 6 }, (_, j) => {
                      const a = (j / 6) * Math.PI - Math.PI / 2 + (side ? 0.3 : -0.3);
                      const d = 8 + t * 5;
                      return <circle key={`${x}-${j}`} cx={x + Math.cos(a) * d * (side ? 1 : -1)} cy={rungY(i) + Math.sin(a) * d * 0.7 + t * t * 0.15} r={2.2} fill={BRAND} opacity={1 - t / 12} />;
                    }),
                  )
                : null}
              {pulse > 0
                ? [M_L, M_R].map((x) => (
                    <rect key={`p${x}`} x={x - 3} y={rungY(i) - 140 * (1 - pulse)} width={6} height={60} rx={3} fill={BRAND} opacity={pulse * 0.7} style={{ filter: `drop-shadow(0 0 8px ${BRAND})` }} />
                  ))
                : null}
              {counter > 0 ? (
                <text x={M_R + 34} y={rungY(i) + 8 - t * 0.8} fill="#e9eef4" opacity={counter} fontSize={26} fontFamily="monospace" fontWeight={700} letterSpacing={3}>
                  {i + 1}/{RUNGS}
                </text>
              ) : null}
            </g>
          );
        })}
        {g.onBack && g.bundle > 0 && f >= TAKE[0] + 20
          ? Array.from({ length: g.bundle }, (_, i) => <Rung key={i} x={bundleAt.x - g.facing * i * 4} y={bundleAt.y} w={110} rot={-g.facing * 70} />)
          : null}
        <Ceiling open={open} />
        <Scaled x={g.x} y={g.floor}>
          <MintGlow power={1.5}>
            <Figure id="green" x={g.x} floor={g.floor} pose={g.pose} facing={g.facing} {...MINT} eyes="brow" mood="focused" />
          </MintGlow>
        </Scaled>
        {g.carry ? <Rung x={g.carry.x} y={g.carry.y} rot={g.carryRot} /> : null}
        {gift ? <Rung x={gift.x} y={gift.y} rot={gift.rot} /> : null}
        {phoneOn > 0 ? (
          <g opacity={phoneOn}>
            <ellipse cx={phoneHand.x + 6} cy={phoneHand.y - 30} rx={70} ry={50} fill="#9fc4ff" opacity={0.12 + 0.04 * Math.sin(f / 5)} style={{ filter: 'blur(14px)' }} />
            <rect x={phoneHand.x - 8} y={phoneHand.y - 34} width={22} height={38} rx={4} fill="#0d1118" stroke="#9fc4ff" strokeOpacity={0.5} strokeWidth={1.5} />
            <rect x={phoneHand.x - 5} y={phoneHand.y - 30} width={16} height={28} rx={2} fill="#9fc4ff" opacity={0.55 + 0.15 * Math.sin(f / 3)} />
          </g>
        ) : null}
        {/* low haze over the floor */}
        <rect x={-200} y={FLOOR - 140} width={1480} height={260} fill="url(#ld-haze)" />
        </g>
        <defs>
          <linearGradient id="ld-haze" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#9fb8d6" stopOpacity={0} />
            <stop offset="55%" stopColor="#9fb8d6" stopOpacity={0.06} />
            <stop offset="100%" stopColor="#9fb8d6" stopOpacity={0} />
          </linearGradient>
        </defs>
      </svg>

      <Story f={f} proj={proj} greyHead={greyHead} greenHead={greenHead} />
      {/* signature */}
      <div
        style={{
          position: 'absolute',
          bottom: 330,
          width: '100%',
          textAlign: 'center',
          fontFamily: mono,
          fontWeight: 700,
          fontSize: 24,
          letterSpacing: '0.42em',
          paddingLeft: '0.42em',
          color: '#e9ece9',
          opacity: 0.5 + 0.3 * ease(f, END - 60, END - 30),
        }}
      >
        MINDKEEP
      </div>
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
