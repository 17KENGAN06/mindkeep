import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BRAND, Finish, clamp, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { display } from './GlassUI';
import { GREY, MINT, MintGlow } from './Mint';
import { plate } from './Surroundings';

// Morning story video for the Surroundings reel (the pit). Two panels, one above the other:
// top - Grey climbs a deep pit, someone below grabs his ankle and pulls him back down;
// bottom - Grey climbs, Mint lies down at the rim, takes his hand and pulls him out.
// Every hand and foot is solved onto a stone, a hand or an ankle in every frame (IK), so
// contacts never slip. Story timing in seconds; t = frame / FPS.
const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

export const PIT_FPS = 60;
export const PIT_FRAMES = 8 * PIT_FPS;

type Pt = { x: number; y: number };

// ---------------------------------------------------------------- panel world
const SCALE = 0.386; // world extent (the pit is laid out for this)
const PANEL_H = 600;
const PANELS = [330, 945] as const; // screen y of the top and bottom panel
const PW = 1080 / SCALE;
/** Camera: close on the wall and the rim, the crowd fading into the dark below. */
const ZOOM = 0.52;
const CAM = { x: 1500 - 1250, y: 470 - 300 };
const toScreen = (p: { x: number; y: number }, oy: number) => ({ x: (p.x - CAM.x) * ZOOM, y: oy + (p.y - CAM.y) * ZOOM });
const RIM = 470;
const PFLOOR = 1470; // a deep pit: one and a half heights
const WALL = 1500; // right wall of the pit (vertical)
const LWALL = 200;
const HOLDS = [0, 1, 2, 3, 4, 5].map((i) => PFLOOR - 120 - 140 * i); // climbing stones (centre y)

// limbs (must match Figure)
const TORSO_SH = 205 * 0.86;
const UPPER = 108;
const FORE = 102;
const THIGH = 132;
const SHIN = 132;

const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

/** Two-bone IK. Returns absolute [first, second] bone directions (degrees, 0 = straight down, + = facing). */
function twoBone(from: Pt, to: Pt, facing: 1 | -1, L1: number, L2: number, bendForward: boolean): [number, number] {
  const dx = (to.x - from.x) * facing;
  const dy = to.y - from.y;
  const d = Math.max(Math.abs(L1 - L2) + 1, Math.min(L1 + L2 - 0.5, Math.hypot(dx, dy)));
  const a = deg(Math.atan2(dx, dy));
  const alpha = deg(Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))));
  const sols = [a + alpha, a - alpha].map((first) => {
    const mid = { x: Math.sin(rad(first)) * L1, y: Math.cos(rad(first)) * L1 };
    const second = deg(Math.atan2(dx - mid.x, dy - mid.y));
    return { first, second, midX: mid.x };
  });
  // knees bend forward (towards the wall), elbows bend back/down
  const pick = bendForward ? (sols[0].midX >= sols[1].midX ? sols[0] : sols[1]) : sols[0].midX <= sols[1].midX ? sols[0] : sols[1];
  return [pick.first, pick.second];
}

const shoulderOf = (hip: Pt, lean: number, facing: 1 | -1): Pt => ({ x: hip.x + facing * Math.sin(rad(lean)) * TORSO_SH, y: hip.y - Math.cos(rad(lean)) * TORSO_SH });
/** Pose arm angles that put the hand exactly on `p`. */
export function armOnto(shoulder: Pt, p: Pt, facing: 1 | -1, lean: number): [number, number] {
  const [u, f] = twoBone(shoulder, p, facing, UPPER, FORE, false);
  return [u - lean * 0.5, f - u];
}

type Limbs = { hB: Pt; hF: Pt; fB: Pt; fF: Pt };
/** A pose that puts the hip at `hip` and each hand / foot exactly on its target. */
export function solve(hip: Pt, lean: number, head: number, t: Limbs, facing: 1 | -1): Pose {
  const sh = shoulderOf(hip, lean, facing);
  const leg = (p: Pt): [number, number] => {
    const [th, s] = twoBone(hip, p, facing, THIGH, SHIN, true);
    return [th, s - th];
  };
  return { lean, head, armBack: armOnto(sh, t.hB, facing, lean), armFront: armOnto(sh, t.hF, facing, lean), legBack: leg(t.fB), legFront: leg(t.fF), plant: 0 };
}

/** Figure position (x, floor) that puts the pose's hip at `hip`. */
export function placeHip(pose: Pose, hip: Pt, facing: 1 | -1) {
  const g = figureGeometry(0, 0, pose, facing);
  return { x: hip.x - g.hip.x, floor: hip.y - g.hip.y };
}

// ---------------------------------------------------------------- holds and climbing states
const footOn = (i: number): Pt => ({ x: WALL - 46, y: HOLDS[i] - 22 - 15 });
const handOn = (i: number): Pt => ({ x: WALL - 40, y: HOLDS[i] - 18 });
const rimHand: Pt = { x: WALL + 12, y: RIM - 14 };
const floorFoot: Pt = { x: WALL - 200, y: PFLOOR - 16 };

type State = Limbs & { hip: Pt };
const S: State[] = [
  { hip: { x: WALL - 150, y: PFLOOR - 270 }, fB: floorFoot, fF: footOn(0), hB: handOn(2), hF: handOn(3) },
  { hip: { x: WALL - 150, y: PFLOOR - 390 }, fB: footOn(0), fF: footOn(1), hB: handOn(3), hF: handOn(4) },
  { hip: { x: WALL - 150, y: PFLOOR - 530 }, fB: footOn(1), fF: footOn(2), hB: handOn(4), hF: handOn(5) },
  { hip: { x: WALL - 130, y: PFLOOR - 680 }, fB: footOn(2), fF: footOn(3), hB: handOn(5), hF: rimHand },
];
const LEAN = 10;
const LOOK_UP = -46;

const ease = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], { ...clamp, easing: smooth });
const fade = (t: number, a: number, b: number) => interpolate(t, [a, a + 0.25, b - 0.25, b], [0, 1, 1, 0], clamp);

/** Limbs move one after another (hand, foot, hand, foot), each along a small arc away from the wall. */
function climbBetween(a: State, b: State, u: number): State {
  const step = (from: Pt, to: Pt, s0: number, s1: number) => {
    const k = interpolate(u, [s0, s1], [0, 1], { ...clamp, easing: smooth });
    const p = lerpPt(from, to, k);
    return from.x === to.x && from.y === to.y ? p : { x: p.x - Math.sin(k * Math.PI) * 44, y: p.y };
  };
  return {
    hip: lerpPt(a.hip, b.hip, interpolate(u, [0.15, 0.95], [0, 1], { ...clamp, easing: smooth })),
    hF: step(a.hF, b.hF, 0, 0.32),
    fF: step(a.fF, b.fF, 0.24, 0.56),
    hB: step(a.hB, b.hB, 0.46, 0.76),
    fB: step(a.fB, b.fB, 0.66, 1),
  };
}

/** Climb up to state `last`: one move every second, starting at 0.5 s. */
function climbState(t: number, last: number): State {
  for (let i = 0; i < last; i++) {
    const start = 0.5 + i;
    if (t < start) return S[i];
    if (t < start + 0.9) return climbBetween(S[i], S[i + 1], (t - start) / 0.9);
  }
  return S[last];
}

// ---------------------------------------------------------------- the people at the bottom
const SHADOW = { color: '#39414b', light: '#4f5864', dark: '#222830', outline: '#12161b' } as const;
const SIT_WATCH: Pose = { lean: 14, head: -18, armFront: [50, 40], armBack: [24, 40], legFront: [88, 0], legBack: [84, 6] };
const SIT_HUG: Pose = { lean: 24, head: 20, armFront: [60, 70], armBack: [50, 74], legFront: [60, -110], legBack: [52, -104] };
const LOOK: Pose = { ...STAND, lean: -4, head: -34, armFront: [-6, 10], armBack: [4, 12] };
const GRABBER: Pose = { ...STAND, lean: 10, head: -34, armBack: [40, 40] };
const FALLEN: Pose = { lean: 12, head: 40, armFront: [34, 30], armBack: [18, 30], legFront: [88, 0], legBack: [82, 8] };

const TALK_B = LWALL + 650;
const TALK_D = LWALL + 850;
const TALK_B_POSE: Pose = { ...LOOK, head: -14 };
const TALK_D_POSE: Pose = { ...LOOK, head: 4, armFront: [-30, 40] };
function Crowd({ id, grabber, talk }: { id: string; grabber?: { x: number; pose: Pose }; talk?: boolean }) {
  return (
    <g>
      <Figure id={`${id}-a`} x={LWALL + 230} floor={PFLOOR - 16} pose={SIT_WATCH} facing={1} {...SHADOW} eyes="brow" mood="sad" />
      <Figure id={`${id}-b`} x={TALK_B} floor={PFLOOR} pose={talk ? TALK_B_POSE : LOOK} facing={1} {...SHADOW} eyes="brow" mood="sad" />
      <Figure id={`${id}-c`} x={LWALL + 290} floor={PFLOOR} pose={SIT_HUG} facing={1} {...SHADOW} eyes="brow" mood="sad" />
      <Figure id={`${id}-d`} x={TALK_D} floor={PFLOOR} pose={talk ? TALK_D_POSE : { ...LOOK, head: -40 }} facing={talk ? -1 : 1} {...SHADOW} eyes="brow" mood="sad" />
      {grabber ? <Figure id={`${id}-g`} x={grabber.x} floor={PFLOOR} pose={grabber.pose} facing={1} {...SHADOW} eyes="brow" mood="sad" /> : null}
    </g>
  );
}

// ---------------------------------------------------------------- scene pieces
/** An uneven rock lip along the rim between x0 and x1. */
function lip(x0: number, x1: number, seed: number) {
  const pts: string[] = [];
  for (let x = x0, i = 0; x <= x1; x += 46, i++) pts.push(`${x},${RIM - ((i * 37 + seed) % 5) * 3}`);
  return `M ${x0} ${RIM + 40} L ${pts.join(' L ')} L ${x1} ${RIM + 40} Z`;
}

function Pit({ light }: { light: 'cold' | 'mint' }) {
  const mint = light === 'mint';
  const id = mint ? 'pm' : 'pc';
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#020306" />
          <stop offset="100%" stopColor={mint ? '#06120f' : '#070b12'} />
        </linearGradient>
        <linearGradient id={`${id}-ground`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={mint ? '#1b2a28' : '#18202a'} />
          <stop offset="35%" stopColor="#10161d" />
          <stop offset="100%" stopColor="#080b0f" />
        </linearGradient>
        <linearGradient id={`${id}-back`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#05070a" />
          <stop offset="70%" stopColor="#0b1016" />
          <stop offset="100%" stopColor="#111821" />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#1e2833" />
          <stop offset="100%" stopColor="#2c3846" />
        </linearGradient>
        <linearGradient id={`${id}-ray`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={mint ? BRAND : '#9fb6d6'} stopOpacity={mint ? 0.34 : 0.1} />
          <stop offset="100%" stopColor={mint ? BRAND : '#9fb6d6'} stopOpacity={0} />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={mint ? BRAND : '#a9bdd8'} stopOpacity={mint ? 0.42 : 0.1} />
          <stop offset="100%" stopColor={mint ? BRAND : '#a9bdd8'} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={-200} y={-600} width={PW + 400} height={RIM + 600} fill={`url(#${id}-sky)`} />
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={(i * 263) % PW} cy={CAM.y - 20 + ((i * 151) % (RIM - CAM.y))} r={1.6 + (i % 3)} fill="#fff" opacity={0.08 + ((i * 7) % 10) / 45} />
      ))}
      {/* the light at the rim: mint where help comes from, a cold dim glow otherwise */}
      <ellipse cx={mint ? WALL + 260 : WALL - 200} cy={RIM - 40} rx={900} ry={520} fill={`url(#${id}-glow)`} />
      {/* ground around the pit */}
      <rect x={-200} y={RIM} width={PW + 400} height={2000} fill={`url(#${id}-ground)`} />
      <path d={lip(WALL, PW + 200, 3)} fill={mint ? '#22322f' : '#1d2631'} />
      <path d={lip(-200, LWALL, 1)} fill="#1d2631" />
      {/* rock layers in the ground beside the pit */}
      {Array.from({ length: 9 }, (_, i) => {
        const y = RIM + 90 + i * 105 + (i % 2) * 18;
        return <path key={`st${i}`} d={`M ${WALL + 10} ${y} q 220 ${-14 + (i % 3) * 10} 460 4 t 520 -6 t 600 8`} fill="none" stroke="#06090d" strokeOpacity={0.55 - i * 0.04} strokeWidth={5} />;
      })}
      {Array.from({ length: 7 }, (_, i) => (
        <path key={`ck${i}`} d={`M ${WALL + 140 + i * 230} ${RIM + 120 + ((i * 97) % 300)} l 18 46 l -10 40 l 22 52`} fill="none" stroke="#06090d" strokeOpacity={0.4} strokeWidth={4} strokeLinecap="round" />
      ))}
      {/* inside of the pit: back wall falling into darkness, right rock face catching the light */}
      <rect x={LWALL} y={RIM} width={WALL - LWALL} height={PFLOOR - RIM + 60} fill={`url(#${id}-back)`} />
      {Array.from({ length: 16 }, (_, i) => (
        <path key={i} d={`M ${LWALL + 80 + ((i * 211) % (WALL - LWALL - 200))} ${RIM + 60 + ((i * 131) % 820)} q 60 -14 130 -4`} fill="none" stroke="#141b24" strokeWidth={6} strokeLinecap="round" />
      ))}
      <rect x={WALL - 22} y={RIM} width={24} height={PFLOOR - RIM} fill={`url(#${id}-face)`} />
      <line x1={WALL - 22} y1={RIM} x2={WALL - 22} y2={PFLOOR} stroke={mint ? '#4f7f70' : '#3b4a5b'} strokeOpacity={0.6} strokeWidth={3} />
      {/* light falling into the pit over the edge */}
      <polygon points={`${WALL - 40},${RIM} ${WALL + 120},${RIM} ${WALL - 260},${PFLOOR} ${WALL - 760},${PFLOOR}`} fill={`url(#${id}-ray)`} style={{ filter: 'blur(26px)' }} />
      {mint ? <polygon points={`${WALL - 10},${RIM} ${WALL + 40},${RIM} ${WALL - 120},${PFLOOR} ${WALL - 300},${PFLOOR}`} fill={`url(#${id}-ray)`} style={{ filter: 'blur(12px)' }} /> : null}
      <line x1={WALL} y1={RIM} x2={PW + 200} y2={RIM} stroke={mint ? BRAND : '#a9bdd8'} strokeOpacity={mint ? 0.55 : 0.16} strokeWidth={4} />
      {/* climbing stones: rounded rocks sticking out of the wall, lit on top */}
      {HOLDS.map((y, i) => {
        const x = WALL - 30;
        return (
          <g key={i}>
            <ellipse cx={x - 6} cy={y + 18} rx={58} ry={22} fill="#000" opacity={0.5} style={{ filter: 'blur(6px)' }} />
            <path d={`M ${WALL} ${y - 22} L ${x - 22} ${y - 22} Q ${x - 58} ${y - 20} ${x - 56} ${y + 2} Q ${x - 50} ${y + 24} ${x - 10} ${y + 24} L ${WALL} ${y + 24} Z`} fill="#34404f" />
            <path d={`M ${WALL} ${y - 22} L ${x - 22} ${y - 22} Q ${x - 54} ${y - 20} ${x - 54} ${y - 8}`} fill="none" stroke={mint ? '#8fcfb6' : '#7f93aa'} strokeOpacity={0.8} strokeWidth={5} strokeLinecap="round" />
          </g>
        );
      })}
    </g>
  );
}

/** Mist at the bottom of the pit: the crowd fades into the dark. */
function Fog() {
  return (
    <g>
      <defs>
        <linearGradient id="pf-fog" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#05070a" stopOpacity={0} />
          <stop offset="100%" stopColor="#05070a" stopOpacity={0.92} />
        </linearGradient>
      </defs>
      <rect x={LWALL} y={RIM + 640} width={WALL - LWALL} height={PFLOOR - RIM - 580} fill="url(#pf-fog)" />
    </g>
  );
}

function Char({ id, pose, at, facing, mint, mood, opacity = 1 }: { id: string; pose: Pose; at: { x: number; floor: number }; facing: 1 | -1; mint?: boolean; mood: 'focused' | 'sad' | 'calm'; opacity?: number }) {
  const body = <Figure id={id} x={at.x} floor={at.floor} pose={pose} facing={facing} {...(mint ? MINT : GREY)} eyes="brow" mood={mood} />;
  return <g opacity={opacity}>{mint ? <MintGlow power={1.4}>{body}</MintGlow> : body}</g>;
}

/** A spoken line in the reel's plate style, centred above the speaker's head. */
function Bubble({ at, children, opacity, size = 28 }: { at: Pt; children: string; opacity: number; size?: number }) {
  if (opacity <= 0) return null;
  const half = (children.length * size * 0.56 + size * 1.9) / 2 + 24;
  const x = Math.max(half, Math.min(1080 - half, at.x));
  return (
    <div style={{ position: 'absolute', left: x, top: at.y, transform: `translate(-50%, -100%) translateY(${(1 - opacity) * 10}px)`, opacity }}>
      <span style={{ ...plate, fontSize: size }}>{children}</span>
    </div>
  );
}

/** A grabber standing below Grey: reaches from rest to `target` (k), keeps the hand on it. */
function grabberPose(x: number, target: Pt | null, k: number): Pose {
  const sh = figureGeometry(x, PFLOOR, GRABBER, 1).shoulder;
  const rest = { x: sh.x + 40, y: sh.y - 190 }; // arm up, reaching
  const p = target ? lerpPt(rest, target, k) : rest;
  return { ...GRABBER, armFront: armOnto(sh, p, 1, GRABBER.lean) };
}

// ---------------------------------------------------------------- top panel: pulled down
const T_GRAB = [2.45, 2.75] as const;
const T_YANK = [2.95, 3.4] as const;
const GRAB_X = WALL - 255;

function PulledDown({ t, oy }: { t: number; oy: number }) {
  let grey: { pose: Pose; at: { x: number; floor: number } };
  let ankle: Pt;
  if (t < T_YANK[0]) {
    // climbs, then keeps reaching for the next stone but cannot move on
    const s = climbState(t, 2);
    const tug = t > T_GRAB[1] ? Math.sin(((t - T_GRAB[1]) / (T_YANK[0] - T_GRAB[1])) * Math.PI) : 0;
    const hF = lerpPt(s.hF, { x: s.hF.x - 10, y: s.hF.y - 50 }, tug);
    const pose = solve(s.hip, LEAN, LOOK_UP, { ...s, hF }, 1);
    grey = { pose, at: placeHip(pose, s.hip, 1) };
    ankle = s.fB;
  } else {
    // pulled off the wall: slides down and lands sitting on the floor
    const k = ease(t, T_YANK[0], T_YANK[1]);
    const from = solve(S[2].hip, LEAN, LOOK_UP, S[2], 1);
    const land = { x: WALL - 150, floor: PFLOOR - 16 };
    const landHip = figureGeometry(land.x, land.floor, FALLEN, 1).hip;
    const pose = mixPose(from, FALLEN, k);
    const hip = lerpPt(S[2].hip, landHip, k);
    grey = { pose, at: placeHip(pose, hip, 1) };
    ankle = figureGeometry(grey.at.x, grey.at.floor, pose, 1).legBack.foot;
  }
  const holdK = ease(t, T_GRAB[0], T_GRAB[1]) * (1 - ease(t, T_YANK[1] + 0.3, T_YANK[1] + 0.9));
  const grab = grabberPose(GRAB_X, { x: ankle.x - 8, y: ankle.y - 4 }, holdK);
  const head = figureGeometry(grey.at.x, grey.at.floor, grey.pose, 1).head;
  const bHead = toScreen(figureGeometry(TALK_B, PFLOOR, TALK_B_POSE, 1).head, oy);
  const dHead = toScreen(figureGeometry(TALK_D, PFLOOR, TALK_D_POSE, -1).head, oy);
  return (
    <>
      <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: oy, overflow: 'visible' }}>
        <g transform={`scale(${ZOOM}) translate(${-CAM.x} ${-CAM.y})`}>
          <Pit light="cold" />
          <Crowd id="pd" grabber={{ x: GRAB_X, pose: grab }} talk />
          <Fog />
          <Char id="pd-grey" pose={grey.pose} at={grey.at} facing={1} mood={t > T_YANK[1] ? 'sad' : 'focused'} />
        </g>
      </svg>
      <Bubble at={{ x: toScreen(head, oy).x + 20, y: toScreen(head, oy).y - 60 }} opacity={fade(t, 3.6, 8.4)}>
        Not again…
      </Bubble>
      <Bubble at={{ x: bHead.x - 60, y: bHead.y - 52 }} opacity={1}>
        Look who's climbing.
      </Bubble>
      <Bubble at={{ x: dHead.x - 80, y: dHead.y - 150 }} opacity={1}>
        Give it a week.
      </Bubble>
    </>
  );
}

// ---------------------------------------------------------------- bottom panel: cheered on
/** Mint stands where the grabber stood: looking up at Grey, both arms up, cheering. */
const CHEER_BASE: Pose = { ...STAND, lean: -6, head: -40 };
function cheerPose(t: number): Pose {
  const sh = figureGeometry(GRAB_X, PFLOOR, CHEER_BASE, 1).shoulder;
  const pump = Math.sin(t * Math.PI * 2.2) * 0.5 + 0.5; // small rhythmic pump (deterministic)
  return {
    ...CHEER_BASE,
    armFront: armOnto(sh, { x: sh.x + 120, y: sh.y - 150 - pump * 12 }, 1, CHEER_BASE.lean),
    armBack: armOnto(sh, { x: sh.x - 165, y: sh.y - 95 - (1 - pump) * 12 }, 1, CHEER_BASE.lean),
  };
}

function CheeredOn({ t, oy }: { t: number; oy: number }) {
  const s = climbState(t, 3);
  const greyPose = solve(s.hip, LEAN, LOOK_UP, s, 1);
  const greyAt = placeHip(greyPose, s.hip, 1);
  const mintPose = cheerPose(t);
  const mGeo = figureGeometry(GRAB_X, PFLOOR, mintPose, 1);
  const mHead = toScreen(mGeo.head, oy);
  return (
    <>
      <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: oy, overflow: 'visible' }}>
        <g transform={`scale(${ZOOM}) translate(${-CAM.x} ${-CAM.y})`}>
          <Pit light="mint" />
          <Crowd id="co" />
          <Fog />
          <ellipse cx={GRAB_X} cy={PFLOOR - 200} rx={420} ry={360} fill={BRAND} opacity={0.1} style={{ filter: 'blur(60px)' }} />
          <Char id="co-mint" pose={mintPose} at={{ x: GRAB_X, floor: PFLOOR }} facing={1} mint mood="calm" />
          <Char id="co-grey" pose={greyPose} at={greyAt} facing={1} mood="focused" />
        </g>
      </svg>
      <Bubble at={{ x: mHead.x - 140, y: mHead.y - 52 }} opacity={still01(t)}>
        Don't look down. Next one.
      </Bubble>
    </>
  );
}
const still01 = (t: number) => interpolate(t, [1.2, 1.5], [0, 1], clamp);


/** Fine film grain and a soft vignette over the whole story. */
export function Grain() {
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: 0.07, mixBlendMode: 'overlay' }}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency={0.85} numOctaves={2} seed={7} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width={1080} height={1920} filter="url(#grain)" />
      </svg>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 65% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' }} />
    </AbsoluteFill>
  );
}

function Panel({ y, children, green }: { y: number; children: React.ReactNode; green?: boolean }) {
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, height: PANEL_H, overflow: 'hidden', WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 70px, #000 calc(100% - 50px), transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0, #000 70px, #000 calc(100% - 50px), transparent 100%)' }} data-green={green ? 1 : 0}>
      <div style={{ position: 'absolute', left: 0, top: -y, width: 1080, height: 1920 }}>{children}</div>
    </div>
  );
}

/** As a still (the story is one image): each panel frozen at its own moment. */
export function PitStory({ still }: { still?: { top: number; bottom: number } }) {
  const frame = useCurrentFrame();
  const t = frame / PIT_FPS;
  const intro = still ? 1 : interpolate(t, [0, 0.4], [0, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 290, display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.34em' }}>
        <span style={{ color: BRAND }}>SMALL STEP</span>
        <span style={{ color: '#e9ece9', opacity: 0.55 }}>MINDKEEP</span>
      </div>
      <div style={{ opacity: intro }}>
        <Panel y={PANELS[0]}>
          <PulledDown t={still?.top ?? t} oy={PANELS[0]} />
        </Panel>
        <Panel y={PANELS[1]} green>
          <CheeredOn t={still?.bottom ?? t} oy={PANELS[1]} />
        </Panel>
        <div style={{ position: 'absolute', left: 64, right: 64, top: PANELS[0] + 30, fontFamily: display, fontWeight: 600, fontSize: 46, lineHeight: 1.12, letterSpacing: '-0.01em', color: '#e9ece9', textShadow: '0 2px 18px rgba(0,0,0,0.8)' }}>
          Your surroundings
          <br />
          <span style={{ color: BRAND }}>make the difference.</span>
        </div>
        <div style={{ position: 'absolute', left: 64, right: 64, top: PANELS[1] - 8, height: 1, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.14), rgba(255,255,255,0))' }} />
      </div>
      <Grain />
      <div style={{ position: 'absolute', left: 64, right: 64, top: 1556, opacity: still ? 1 : interpolate(t, [5.6, 6.2], [0, 1], clamp) }}>
        <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.26em', color: '#6d7884' }}>NEW REEL TODAY · SURROUNDINGS</div>
      </div>
      <Finish frame={0} />
    </AbsoluteFill>
  );
}
