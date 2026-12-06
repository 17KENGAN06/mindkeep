import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { AbsoluteFill, Html5Audio, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { BRAND, Finish, Sfx, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { GREY, MINT, MintGlow } from './Mint';
import { plate } from './Surroundings';

// "The Shadow" - 28 s at 60 fps. Mentors who shame you for not knowing yet.
// Gym: Grey fails a lift, the coach sneers - and the coach's shadow on the wall quietly replays the
// same failed lift: he was a beginner too. Doctor's office: "Why so late?" - the doctor's shadow
// stands there holding its chest, like Grey. Gym again with Mint: Grey drops the bar, Mint's shadow
// drops it too, Mint looks back at it and remembers, then helps Grey lift.
// Story time in 30 fps units (u = frame / 2). Hands and the bar are solved from the figure geometry.

const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

export const BEGINNER_FPS = 60;
const GYM = 260;
const DOC = 220;
const MINT_LEN = 360;
export const BEGINNER_FRAMES = (GYM + DOC + MINT_LEN) * 2;

const FLOOR = 1420; // where the characters stand
const WALL = 1290; // where the back wall meets the floor (shadows stand here)
const R = 64; // bar plate radius (the barbell is seen end-on)
const SH_K = 1.1; // shadows are a little bigger than the people

const DIM = { color: '#9aa2ae', light: '#c3cad4', dark: '#5c6470' } as const;
const INK = { color: '#000000', light: '#000000', dark: '#000000' } as const;

const ease = (u: number, a: number, b: number) => smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));
type Mood = 'calm' | 'sad' | 'focused' | 'angry';
type Facing = 1 | -1;

// ---------------------------------------------------------------- poses
const DEEP: Pose = { lean: 50, head: -25, armBack: [-25, 0], armFront: [-25, 0], legBack: [70, -100], legFront: [80, -105], plant: 1 };
const MID: Pose = { lean: 25, head: -12, armBack: [-12.5, 0], armFront: [-12.5, 0], legBack: [32, -40], legFront: [40, -46], plant: 1 };
const FULL: Pose = { lean: 0, head: -4, armBack: [0, 0], armFront: [0, 0], legBack: [-5, 0], legFront: [6, 0], plant: 1 };
const SAD: Pose = { lean: 8, head: 24, armBack: [4, 4], armFront: [-2, 6], legBack: [-8, 0], legFront: [8, 0], plant: 1 };
const HURT: Pose = { lean: 12, head: 26, armBack: [6, 8], armFront: [35, -150], legBack: [-6, 4], legFront: [12, -8], plant: 1 };
const AKIMBO: Pose = { lean: -4, head: 2, armBack: [-25, 75], armFront: [-25, 75], legBack: [-9, 0], legFront: [9, 0], plant: 1 };
const BEHIND: Pose = { lean: -2, head: 4, armBack: [-22, -25], armFront: [-26, -20], legBack: [-8, 0], legFront: [8, 0], plant: 1 };
const RELAX: Pose = { ...STAND, head: 4 };

/** One lift: 0 = bent over the bar, 1 = standing tall with it. */
const liftPose = (p: number): Pose => (p < 0.5 ? mixPose(DEEP, MID, p * 2) : mixPose(MID, FULL, (p - 0.5) * 2));
const hand = (x: number, floor: number, pose: Pose, facing: Facing) => figureGeometry(x, floor, pose, facing).armFront.hand;

/** The lift progress where the hands sit exactly on the bar lying on the floor. */
const P0 = (() => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (hand(0, FLOOR, liftPose(mid), 1).y > FLOOR - R) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
})();

const wobble = (pose: Pose, amp: number, u: number): Pose => ({
  ...pose,
  lean: pose.lean + amp * 4 * Math.sin(u * 1.7),
  legFront: [pose.legFront[0] + amp * 3 * Math.sin(u * 2.3), pose.legFront[1]],
});

type Lift = { pose: Pose; bar: { x: number; y: number }; held: boolean; mood: Mood };

/** A failed attempt: pull from `a` to `b`, shake until `drop`, drop the bar, slump. */
function failedLift(u: number, x: number, floor: number, facing: Facing, a: number, b: number, drop: number, top = 0.42): Lift {
  const lift = (t: number) => {
    const p = P0 + (top - P0) * ease(t, a, b);
    const amp = ease(t, b - 10, drop) * 1.2;
    return wobble(liftPose(p), amp, t);
  };
  if (u < drop) {
    const pose = lift(u);
    return { pose, bar: hand(x, floor, pose, facing), held: true, mood: u > a ? 'focused' : 'calm' };
  }
  const last = lift(drop);
  const from = hand(x, floor, last, facing);
  const t = u - drop;
  const fall = Math.min(1, t / 7);
  const ground = floor - R;
  const bounce = t > 7 ? 16 * Math.max(0, Math.sin(((t - 7) / 8) * Math.PI)) * (t < 15 ? 1 : 0) : 0;
  return {
    pose: mixPose(last, SAD, ease(u, drop, drop + 12)),
    bar: { x: from.x + facing * (6 * fall + 60 * ease(t, 7, 24)), y: from.y + (ground - from.y) * fall * fall - bounce },
    held: false,
    mood: 'sad',
  };
}

// ---------------------------------------------------------------- drawing bits
function Bar({ x, y, ink = false }: { x: number; y: number; ink?: boolean }) {
  if (ink) return <circle cx={x} cy={y} r={R} fill="#000" />;
  return (
    <g>
      <circle cx={x} cy={y} r={R} fill="#22262d" stroke="#3d434c" strokeWidth={7} />
      <circle cx={x} cy={y} r={R * 0.62} fill="none" stroke="#2f343c" strokeWidth={3} />
      <circle cx={x} cy={y} r={11} fill="#7d838b" />
    </g>
  );
}

function Contact({ x, floor = FLOOR }: { x: number; floor?: number }) {
  return <ellipse cx={x} cy={floor + 2} rx={78} ry={10} fill="#000" opacity={0.55} style={{ filter: 'blur(3px)' }} />;
}

function Person({ id, x, pose, facing, look, mood, glow = 0, children }: { id: string; x: number; pose: Pose; facing: Facing; look: 'grey' | 'dim' | 'mint'; mood: Mood; glow?: number; children?: React.ReactNode }) {
  const colors = look === 'mint' ? MINT : look === 'dim' ? DIM : GREY;
  const g = figureGeometry(x, FLOOR, pose, facing);
  const fig = (
    <Figure id={id} x={x} floor={FLOOR} pose={pose} facing={facing} {...colors} eyes="brow" mood={mood}>
      {children}
    </Figure>
  );
  return (
    <g>
      <Contact x={(g.legBack.foot.x + g.legFront.foot.x) / 2} />
      {look === 'mint' ? <MintGlow power={glow}>{fig}</MintGlow> : fig}
    </g>
  );
}

/** A shadow on the back wall: same rig, black, bigger, soft. */
function WallShadow({ id, x, pose, facing, bar, opacity = 0.75 }: { id: string; x: number; pose: Pose; facing: Facing; bar?: { x: number; y: number } | null; opacity?: number }) {
  return (
    <g opacity={opacity} style={{ filter: 'blur(3px)' }}>
      <g transform={`translate(${x} ${WALL}) scale(${SH_K}) translate(${-x} ${-WALL})`}>
        <Figure id={id} x={x} floor={WALL} pose={pose} facing={facing} {...INK}>
          {bar ? <Bar x={bar.x} y={bar.y} ink /> : null}
        </Figure>
      </g>
    </g>
  );
}

/** Wall, floor and a pool of light on the wall around `lightX`. */
function Room({ id, lightX, warm }: { id: string; lightX: number; warm: boolean }) {
  const pool = warm ? '#2a2f38' : '#22303a';
  return (
    <>
      <defs>
        <radialGradient id={`${id}-pool`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={pool} stopOpacity={1} />
          <stop offset="100%" stopColor={pool} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d1117" />
          <stop offset="100%" stopColor="#04060a" />
        </linearGradient>
      </defs>
      <rect width={1080} height={WALL} fill="#0a0d13" />
      <ellipse cx={lightX} cy={1010} rx={520} ry={560} fill={`url(#${id}-pool)`} />
      <rect y={WALL} width={1080} height={1920 - WALL} fill={`url(#${id}-floor)`} />
      <rect y={WALL - 1} width={1080} height={2} fill="#2a313b" opacity={0.8} />
      {/* the light reaching the floor */}
      <ellipse cx={lightX + 40} cy={FLOOR + 10} rx={460} ry={70} fill={pool} opacity={0.55} style={{ filter: 'blur(30px)' }} />
    </>
  );
}

/** Dust drifting through a light beam; deterministic. */
function Dust({ u, x0, x1, y0, y1, n = 40, color = '#f3efe3', seed = 1 }: { u: number; x0: number; x1: number; y0: number; y1: number; n?: number; color?: string; seed?: number }) {
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const H = y1 - y0;
        const y = y0 + ((rand(i * 7 + seed) * H + u * (0.25 + rand(i + seed * 3) * 0.4)) % H);
        const x = x0 + rand(i * 13 + seed) * (x1 - x0) + 16 * Math.sin(u / 28 + i);
        const tw = 0.5 + 0.5 * Math.sin(u / 7 + i * 1.3);
        return <circle key={i} cx={x} cy={y} r={1.4 + rand(i + 9 * seed) * 2.4} fill={color} opacity={(0.1 + 0.35 * rand(i + 2 * seed)) * tw} />;
      })}
    </g>
  );
}

/** A soft cone of light from a lamp at (x, y) towards the floor. */
function Beam({ x, y, spread, tilt, color, power = 1 }: { x: number; y: number; spread: number; tilt: number; color: string; power?: number }) {
  const id = `beam${x}${y}`;
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22 * power} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={`M ${x - 30} ${y} L ${x + 30} ${y} L ${x + tilt + spread} ${FLOOR + 40} L ${x + tilt - spread} ${FLOOR + 40} Z`} fill={`url(#${id})`} style={{ filter: 'blur(18px)' }} />
    </>
  );
}

function GymSet({ id, u, mint = 0, poster = false }: { id: string; u: number; mint?: number; poster?: boolean }) {
  const flick = u < 30 ? 1 : 0.93 + 0.07 * Math.sin(u * 0.9) * Math.sin(u * 0.37);
  const lampCol = mint > 0 ? '#e9f7ef' : '#f3efe3';
  return (
    <>
      <Room id={id} lightX={600} warm />
      {/* mint warmth spreading on the wall once Mint is here */}
      {mint > 0 ? <ellipse cx={760} cy={1000} rx={480} ry={520} fill={BRAND} opacity={0.05 * mint} style={{ filter: 'blur(60px)' }} /> : null}
      {/* a thin stripe along the wall */}
      <rect y={1120} width={1080} height={6} fill={BRAND} opacity={0.1} />
      {/* the motivational poster: a little ironic here */}
      <g transform="rotate(-3 800 640)">
        <rect x={700} y={540} width={210} height={250} rx={6} fill="#151a21" stroke="#262d37" strokeWidth={3} />
        <path d="M 910 540 L 910 580 L 872 540 Z" fill="#0a0d13" />
        <text x={805} y={632} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={40} fill="#cfd5dc" opacity={0.75} letterSpacing={3}>{poster ? 'START' : 'NO PAIN'}</text>
        <text x={805} y={688} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={40} fill={poster ? BRAND : '#cfd5dc'} opacity={0.75} letterSpacing={3}>{poster ? 'ANYWAY' : 'NO GAIN'}</text>
        <rect x={760} y={716} width={90} height={6} rx={3} fill={BRAND} opacity={0.35} />
      </g>
      {/* an old photo: someone very young, very bent, dropping a plate. Guess who. */}
      <g transform="rotate(4 110 800)">
        <rect x={52} y={720} width={120} height={150} rx={4} fill="#c9c2b0" opacity={0.14} />
        <rect x={62} y={730} width={100} height={110} fill="#0d1015" />
        <circle cx={100} cy={768} r={10} fill="#8f8a7d" opacity={0.6} />
        <path d="M 102 778 L 112 806 L 100 830 M 112 806 L 124 832 M 106 788 L 122 812" stroke="#8f8a7d" strokeWidth={5} strokeLinecap="round" fill="none" opacity={0.6} />
        <circle cx={130} cy={826} r={9} fill="#8f8a7d" opacity={0.45} />
        <text x={112} y={862} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={14} fill="#8f8a7d" opacity={0.7}>'98</text>
      </g>
      {/* a dumbbell rack on the left */}
      <g opacity={0.9}>
        <rect x={20} y={1180} width={150} height={10} rx={4} fill="#1d222a" />
        <rect x={20} y={1240} width={150} height={10} rx={4} fill="#1d222a" />
        <rect x={34} y={1180} width={10} height={112} fill="#191d24" />
        <rect x={146} y={1180} width={10} height={112} fill="#191d24" />
        {[50, 90, 130].map((x) => (
          <g key={x}>
            <rect x={x - 12} y={1160} width={24} height={20} rx={6} fill="#262b33" />
            <rect x={x - 12} y={1220} width={24} height={20} rx={6} fill="#262b33" />
          </g>
        ))}
      </g>
      {/* kettlebells and a towel on the floor, right */}
      {[960, 1030].map((x, i) => (
        <g key={x}>
          <path d={`M ${x - 22} ${1312 - i * 6} q 22 -34 44 0`} stroke="#2a3038" strokeWidth={9} fill="none" />
          <circle cx={x} cy={1336 - i * 4} r={30 - i * 4} fill="#1c2128" stroke="#2c323b" strokeWidth={3} />
        </g>
      ))}
      <rect x={560} y={1074} width={70} height={46} rx={6} fill="#141920" stroke="#232a33" strokeWidth={2} />
      <text x={595} y={1104} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={18} fill="#ff7a7a" opacity={0.55 + 0.25 * Math.round((Math.sin(u / 8) + 1) / 2)}>{`0${Math.floor(u / 30) % 10}:${String(Math.floor(u) % 30 * 2).padStart(2, '0')}`}</text>
      {/* a hanging lamp, top right: the light that throws the shadows to the left */}
      <line x1={880} y1={0} x2={880} y2={430} stroke="#1f242c" strokeWidth={4} />
      <Beam x={880} y={470} spread={360} tilt={-260} color={lampCol} power={flick} />
      <path d="M 836 470 L 924 470 L 900 430 L 860 430 Z" fill="#20252d" />
      <ellipse cx={880} cy={472} rx={40} ry={8} fill={lampCol} opacity={0.85 * flick} style={{ filter: 'blur(3px)' }} />
      <ellipse cx={880} cy={480} rx={140} ry={60} fill={lampCol} opacity={0.07 * flick} style={{ filter: 'blur(20px)' }} />
      <Dust u={u} x0={420} x1={980} y0={480} y1={1400} n={46} color={lampCol} seed={id.length} />
    </>
  );
}

function OfficeSet({ u }: { u: number }) {
  // a heart monitor: a calm trace, a blip every second
  const W = 170;
  const trace = Array.from({ length: 60 }, (_, i) => {
    const x = (i / 59) * W;
    const ph = ((u * 2.2 + i * 3) % 60) / 60;
    const y = ph > 0.45 && ph < 0.5 ? -28 : ph >= 0.5 && ph < 0.55 ? 18 : 0;
    return `${830 + x},${1120 + y}`;
  }).join(' ');
  const blink = Math.sin(u / 5) > 0.6 ? 1 : 0.35;
  return (
    <>
      <Room id="doc" lightX={560} warm={false} />
      {/* the door he came in through */}
      <rect x={40} y={640} width={190} height={WALL - 640} fill="#080a0f" stroke="#1d232c" strokeWidth={8} />
      <circle cx={208} cy={980} r={7} fill="#2b323c" />
      {/* a small sign with a cross */}
      <rect x={280} y={560} width={70} height={70} rx={14} fill="#11161d" stroke="#26303a" strokeWidth={3} />
      <rect x={309} y={574} width={12} height={42} rx={3} fill="#9fd9e6" opacity={0.55} />
      <rect x={294} y={589} width={42} height={12} rx={3} fill="#9fd9e6" opacity={0.55} />
      {/* an eye chart */}
      <rect x={400} y={520} width={130} height={190} rx={6} fill="#cfd6dc" opacity={0.1} />
      {[
        ['E', 44, 572],
        ['F P', 26, 612],
        ['T O Z', 18, 644],
        ['L P E D', 13, 670],
        ['P E C F D', 9, 692],
      ].map(([t, s, y]) => (
        <text key={String(t)} x={465} y={Number(y)} textAnchor="middle" fontFamily={mono} fontWeight={700} fontSize={Number(s)} fill="#dfe6ec" opacity={0.55}>
          {t}
        </text>
      ))}
      {/* a wall clock: it is very late */}
      <circle cx={650} cy={560} r={52} fill="#0f141a" stroke="#2a323c" strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={650 + 40 * Math.sin((i / 12) * 2 * Math.PI)} cy={560 - 40 * Math.cos((i / 12) * 2 * Math.PI)} r={2.5} fill="#5d6874" />
      ))}
      <line x1={650} y1={560} x2={650 + 26 * Math.sin(-0.15)} y2={560 - 26 * Math.cos(-0.15)} stroke="#cfd6dc" strokeWidth={5} strokeLinecap="round" />
      <line x1={650} y1={560} x2={650 + 38 * Math.sin(((55 + u / 30) / 60) * 2 * Math.PI)} y2={560 - 38 * Math.cos(((55 + u / 30) / 60) * 2 * Math.PI)} stroke="#cfd6dc" strokeWidth={3} strokeLinecap="round" />
      <line x1={650} y1={560} x2={650 + 42 * Math.sin((u / 30) * 2 * Math.PI)} y2={560 - 42 * Math.cos((u / 30) * 2 * Math.PI)} stroke="#ff7a7a" strokeWidth={1.5} />
      {/* the lightbox with an x-ray, right: the light that throws the shadows to the left */}
      <rect x={820} y={640} width={200} height={270} rx={10} fill="#cfe6f2" opacity={0.2} style={{ filter: 'blur(1px)' }} />
      <rect x={820} y={640} width={200} height={270} rx={10} fill="none" stroke="#2b3742" strokeWidth={6} />
      <g opacity={0.45} fill="#e9f6fb">
        <rect x={905} y={690} width={30} height={170} rx={14} />
        <circle cx={905} cy={690} r={20} />
        <circle cx={935} cy={690} r={20} />
        <circle cx={905} cy={860} r={20} />
        <circle cx={935} cy={860} r={20} />
      </g>
      <ellipse cx={920} cy={775} rx={200} ry={240} fill="#bfe3f2" opacity={0.08} style={{ filter: 'blur(30px)' }} />
      <Beam x={920} y={780} spread={300} tilt={-420} color="#cfe9f5" />
      {/* a heart monitor on a stand */}
      <rect x={912} y={1190} width={8} height={WALL - 1190 + 120} fill="#161b22" />
      <rect x={818} y={1060} width={196} height={130} rx={12} fill="#0b1015" stroke="#26303a" strokeWidth={4} />
      <polyline points={trace} fill="none" stroke={BRAND} strokeWidth={3} opacity={0.85} style={{ filter: `drop-shadow(0 0 6px ${BRAND})` }} />
      <circle cx={996} cy={1076} r={5} fill="#ff7a7a" opacity={blink} />
      {/* a plant that has also waited too long */}
      <path d="M 300 1250 q -40 -90 -80 -70 M 300 1250 q 10 -110 -30 -140 M 300 1250 q 40 -70 80 -40" stroke="#3b5a4c" strokeWidth={6} fill="none" strokeLinecap="round" opacity={0.6} />
      <path d="M 270 1250 L 330 1250 L 320 1300 L 280 1300 Z" fill="#1e242c" />
      <Dust u={u} x0={300} x1={1000} y0={600} y1={1400} n={34} color="#cfe9f5" seed={5} />
    </>
  );
}

// ---------------------------------------------------------------- camera
type Cam = { x: number; y: number; z: number };
type Key = [number, number, number, number]; // u, x, y, zoom

/** Smooth moves between keys, a tiny handheld drift, kept inside the set. */
function camAt(u: number, keys: Key[]): Cam {
  let k = keys.length - 1;
  for (let i = 0; i < keys.length - 1; i++) if (u < keys[i + 1][0]) { k = i; break; }
  const a = keys[Math.min(k, keys.length - 1)];
  const b = keys[Math.min(k + 1, keys.length - 1)];
  const t = b[0] === a[0] ? 1 : ease(u, a[0], b[0]);
  const z = a[3] + (b[3] - a[3]) * t;
  const x = a[1] + (b[1] - a[1]) * t + 4 * Math.sin(u / 23);
  const y = a[2] + (b[2] - a[2]) * t + 3 * Math.sin(u / 31 + 1);
  return { z, x: Math.max(540 / z, Math.min(1080 - 540 / z, x)), y: Math.max(960 / z, Math.min(1920 - 960 / z, y)) };
}
const toScreen = (x: number, y: number, c: Cam) => ({ x: 540 + (x - c.x) * c.z, y: 960 + (y - c.y) * c.z });

// ---------------------------------------------------------------- text
/** A spoken line above someone (world position, drawn on screen); `thought` is Grey's quiet inner voice. */
function Say({ u, at, life, x, y, cam, thought = false, children }: { u: number; at: number; life: number; x: number; y: number; cam: Cam; thought?: boolean; children: string }) {
  const t = u - at;
  if (t < 0 || t > life) return null;
  const size = thought ? 32 : 36;
  const inn = smooth(Math.min(1, t / 6));
  const o = inn * Math.min(1, (life - t) / 8);
  const half = (children.length * size * 0.56 + size * 1.9) / 2 + 24;
  const p = toScreen(x, y, cam);
  const cx = Math.max(half, Math.min(1080 - half, p.x));
  const cy = Math.max(260, Math.min(1640, p.y - t * 0.3));
  return (
    <div style={{ position: 'absolute', left: cx, top: cy, transform: `translate(-50%, -100%) scale(${0.9 + 0.1 * inn})`, opacity: o, filter: `blur(${(1 - inn) * 4}px)` }}>
      <span style={{ ...plate, fontSize: size, ...(thought ? { fontWeight: 300, fontStyle: 'italic', color: 'rgba(255,255,255,0.85)', background: 'rgba(20,24,32,0.22)' } : {}) }}>{children}</span>
    </div>
  );
}

const headTop = (x: number, pose: Pose, facing: Facing) => figureGeometry(x, FLOOR, pose, facing).head.y - 110;

/** One scene: the world moves under the camera, text stays on screen. */
function Stage({ u, len, cam, fadeIn = true, world, children }: { u: number; len: number; cam: Cam; fadeIn?: boolean; world: React.ReactNode; children?: React.ReactNode }) {
  const o = (fadeIn ? ease(u, 0, 8) : 1) * (1 - ease(u, len - 8, len));
  return (
    <AbsoluteFill style={{ opacity: o }}>
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(540px, 960px) scale(${cam.z}) translate(${-cam.x}px, ${-cam.y}px)` }}>
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
          {world}
        </svg>
      </AbsoluteFill>
      {children}
    </AbsoluteFill>
  );
}

function Note({ u, from, to, title, sub }: { u: number; from: number; to: number; title: string; sub: string }) {
  const inn = from <= 0 ? 1 : ease(u, from, from + 10);
  const o = inn * (1 - ease(u, to - 8, to));
  if (o <= 0) return null;
  return (
    <div style={{ position: 'absolute', top: 300, width: '100%', display: 'flex', justifyContent: 'center', transform: `translateY(-50%) translateY(${(1 - inn) * 10}px)`, opacity: o, filter: `blur(${(1 - inn) * 5}px)` }}>
      <div style={{ ...plate, fontSize: 40 }}>
        {title}
        <div style={{ fontSize: 30, fontWeight: 300, color: 'rgba(255,255,255,0.8)', marginTop: 8 }}>{sub}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- scenes
const GREY_X = 270;
const COACH_X = 780;
const SHADOW_X = 600;

function GymScene() {
  const u = useCurrentFrame() / 2;
  // he is already pulling on frame 0
  const g = failedLift(u, GREY_X, FLOOR, 1, 0, 50, 70);
  const shake = u > 86 && u < 112 ? 7 * Math.sin((u - 86) * 0.75) : 0;
  const coach: Pose = { ...AKIMBO, head: AKIMBO.head + shake };
  // his shadow: first just him, then it replays the same failed lift
  const r = ease(u, 136, 144);
  const s = failedLift(u - 140, SHADOW_X, WALL, -1, 6, 22, 32);
  const sPose = mixPose(coach, s.pose, r);
  const cam = camAt(u, [
    [0, 360, 1240, 1.8],
    [60, 380, 1220, 1.95],
    [80, 540, 1110, 1.14],
    [96, 600, 1080, 1.2],
    [118, 700, 1060, 1.34],
    [134, 660, 1040, 1.28],
    [156, 560, 980, 1.42],
    [190, 520, 1000, 1.32],
    [214, 380, 1090, 1.42],
    [260, 360, 1100, 1.52],
  ]);
  return (
    <Stage
      u={u}
      len={GYM}
      cam={cam}
      fadeIn={false}
      world={
        <>
          <GymSet id="gym" u={u} />
          <WallShadow id="sh-coach" x={SHADOW_X} pose={sPose} facing={-1} bar={r > 0.5 ? s.bar : null} />
          <Person id="coach" x={COACH_X} pose={coach} facing={-1} look="dim" mood={u > 80 ? 'angry' : 'calm'} />
          <Person id="grey" x={GREY_X} pose={g.pose} facing={1} look="grey" mood={g.mood}>
            {g.held ? <Bar {...g.bar} /> : null}
          </Person>
          {g.held ? null : <Bar {...g.bar} />}
        </>
      }
    >
      <Note u={u} from={0} to={62} title="Ever felt stupid" sub="for not knowing something?" />
      <Say u={u} at={84} life={28} x={COACH_X - 20} y={headTop(COACH_X, coach, -1)} cam={cam}>
        Seriously?
      </Say>
      <Say u={u} at={114} life={34} x={COACH_X - 60} y={headTop(COACH_X, coach, -1)} cam={cam}>
        Like a sack of potatoes.
      </Say>
      <Say u={u} at={196} life={52} x={GREY_X + 40} y={headTop(GREY_X, SAD, 1)} cam={cam} thought>
        But that's why I came…
      </Say>
      <Sfx name="hit" at={(70 + 7) * 2} volume={0.35} />
      <Sfx name="thump" at={(70 + 7) * 2} volume={0.6} />
      <Sfx name="whoosh" at={70 * 2} volume={0.3} />
      <Sfx name="down" at={(70 + 8) * 2} volume={0.25} />
      <Sfx name="pad" at={136 * 2} volume={0.45} />
      <Sfx name="thump" at={(140 + 32 + 7) * 2} volume={0.2} />
    </Stage>
  );
}

const DOC_X = 720;
function DoctorScene() {
  const u = useCurrentFrame() / 2;
  const shake = u > 40 && u < 64 ? 7 * Math.sin((u - 40) * 0.75) : 0;
  const doc: Pose = { ...BEHIND, head: BEHIND.head + shake };
  const greyPose = mixPose(mixPose(STAND, HURT, 0.6), HURT, ease(u, 6, 30));
  const r = ease(u, 100, 124);
  const sPose = mixPose(doc, HURT, r);
  const cam = camAt(u, [
    [0, 900, 960, 1.75],
    [26, 660, 1030, 1.3],
    [60, 680, 1040, 1.36],
    [96, 560, 1060, 1.12],
    [122, 540, 980, 1.38],
    [146, 400, 1060, 1.42],
    [220, 380, 1070, 1.52],
  ]);
  return (
    <Stage
      u={u}
      len={DOC}
      cam={cam}
      world={
        <>
          <OfficeSet u={u} />
          <WallShadow id="sh-doc" x={540} pose={sPose} facing={-1} />
          <Person id="doc" x={DOC_X} pose={doc} facing={-1} look="dim" mood={u > 30 ? 'angry' : 'calm'} />
          <Person id="grey2" x={300} pose={greyPose} facing={1} look="grey" mood="sad" />
        </>
      }
    >
      <Say u={u} at={26} life={32} x={DOC_X - 20} y={headTop(DOC_X, doc, -1)} cam={cam}>
        Why so late?
      </Say>
      <Say u={u} at={62} life={36} x={DOC_X - 60} y={headTop(DOC_X, doc, -1)} cam={cam}>
        You should've come months ago.
      </Say>
      <Say u={u} at={136} life={56} x={340} y={headTop(300, HURT, 1)} cam={cam} thought>
        I was scared to come at all…
      </Say>
      {[4, 22, 40, 58, 76, 94].map((t) => (
        <Sfx key={t} name="ping" at={t * 2} volume={0.06} />
      ))}
      {[30, 45, 60, 75, 90].map((t) => (
        <Sfx key={`k${t}`} name="tick" at={t * 2} volume={0.12} />
      ))}
      <Sfx name="pad" at={100 * 2} volume={0.45} />
    </Stage>
  );
}

const MINT_X0 = 800;
function MintScene() {
  const u = useCurrentFrame() / 2;
  // first try: fails again
  const DROP = 70;
  const RETRY = 220;
  const WALK = [176, 198] as const;
  // where the dropped bar comes to rest, and where he has to stand to grab it again
  const barRest = failedLift(DROP + 40, GREY_X, FLOOR, 1, 16, 54, DROP).bar;
  const greyX2 = barRest.x - hand(0, FLOOR, liftPose(P0), 1).x;
  const step = ease(u, RETRY - 34, RETRY - 18);
  const greyX = GREY_X + (greyX2 - GREY_X) * step;
  let g: Lift;
  if (u < RETRY - 18) {
    g = failedLift(u, GREY_X, FLOOR, 1, 16, 54, DROP);
    if (step > 0) {
      const sw = 12 * Math.sin(step * Math.PI * 2);
      g = { ...g, pose: { ...g.pose, legBack: [-sw, 0], legFront: [sw, 0] } };
    }
  } else if (u < RETRY) {
    // bends back down to the bar where it landed
    g = { pose: mixPose(SAD, liftPose(P0), ease(u, RETRY - 18, RETRY)), bar: barRest, held: false, mood: 'focused' };
  } else {
    const p = P0 + (1 - P0) * ease(u, RETRY + 8, RETRY + 40);
    const pose = wobble(liftPose(p), 0.25 * (1 - ease(u, RETRY + 30, RETRY + 40)), u);
    g = { pose, bar: hand(greyX, FLOOR, pose, 1), held: true, mood: u > RETRY + 40 ? 'calm' : 'focused' };
  }
  // Mint: relaxed; lifts his eyes to his shadow on the wall (no turning), remembers, then walks over
  const lookUp = ease(u, 100, 110) * (1 - ease(u, 128, 138));
  const walk = ease(u, WALK[0], WALK[1]);
  // next to him, a step away: open hands, ready to help, not grabbing the bar
  const spot: Pose = { lean: 4, head: 14, armBack: [14, 20], armFront: [24, 14], legBack: [-10, 0], legFront: [12, -6], plant: 1 };
  const cheer: Pose = { ...spot, lean: 0, head: -6, armFront: [150, 10] };
  const spotX = greyX2 + 400;
  const mintX = MINT_X0 + (spotX - MINT_X0) * walk;
  const stepSwing = walk > 0 && walk < 1 ? 16 * Math.sin(u * 0.9) : 0;
  const walking: Pose = { ...RELAX, head: RELAX.head - 42 * lookUp, lean: RELAX.lean - 4 * lookUp, legBack: [-stepSwing, 0], legFront: [stepSwing, 0] };
  const mintPose = u < WALK[1] ? walking : mixPose(mixPose(walking, spot, ease(u, WALK[1], WALK[1] + 8)), cheer, ease(u, RETRY + 40, RETRY + 48));
  // Mint's shadow: replays his own dropped bar, then follows him again once he helps
  const rIn = ease(u, 78, 84);
  const rOut = ease(u, WALK[0], WALK[0] + 16);
  const s = failedLift(u - 82, MINT_X0 - 200, WALL, -1, 6, 20, 30);
  const shX = MINT_X0 - 200 + (mintX - MINT_X0) * rOut + 60 * rOut;
  const sPose = mixPose(mixPose(RELAX, s.pose, rIn), mintPose, rOut);
  const win = ease(u, RETRY + 40, RETRY + 60);
  const cam = camAt(u, [
    [0, 540, 1000, 1.06],
    [46, 420, 1160, 1.32],
    [80, 470, 1120, 1.24],
    [104, 660, 1000, 1.34],
    [140, 700, 1020, 1.38],
    [166, 560, 1080, 1.18],
    [204, 560, 1080, 1.24],
    [226, 470, 1120, 1.38],
    [262, 520, 1060, 1.3],
    [300, 540, 1000, 1.08],
    [360, 540, 960, 1.04],
  ]);
  return (
    <Stage
      u={u}
      len={MINT_LEN}
      cam={cam}
      world={
        <>
          <GymSet id="gym2" u={u} mint={0.6 + 0.4 * win} poster={win > 0.5} />
          <WallShadow id="sh-mint" x={shX} pose={sPose} facing={-1} bar={rIn > 0.5 && rOut < 0.5 ? s.bar : null} />
          <Person id="mint" x={mintX} pose={mintPose} facing={-1} look="mint" mood={(u > 104 && u < 160) || u > RETRY + 40 ? 'calm' : 'focused'} glow={0.8 + 0.4 * win} />
          <Person id="grey3" x={greyX} pose={g.pose} facing={1} look="grey" mood={g.mood}>
            {g.held ? <Bar {...g.bar} /> : null}
          </Person>
          {g.held ? null : <Bar {...g.bar} />}
        </>
      }
    >
      <Note u={u} from={4} to={58} title="Then you meet someone" sub="who still remembers." />
      <Say u={u} at={136} life={34} x={MINT_X0 - 20} y={headTop(MINT_X0, RELAX, -1)} cam={cam}>
        I dropped it too.
      </Say>
      <Say u={u} at={152} life={22} x={GREY_X + 40} y={headTop(GREY_X, SAD, 1)} cam={cam} thought>
        You?
      </Say>
      <Say u={u} at={200} life={26} x={spotX - 20} y={headTop(spotX, spot, -1)} cam={cam}>
        Let's try together.
      </Say>
      <Say u={u} at={RETRY + 44} life={46} x={spotX - 40} y={headTop(spotX, cheer, -1)} cam={cam}>
        You came right on time.
      </Say>
      <Note u={u} from={RETRY + 96} to={MINT_LEN - 2} title="Everyone was a beginner." sub="Not everyone remembers." />
      <Sfx name="thump" at={(DROP + 7) * 2} volume={0.55} />
      <Sfx name="pad" at={100 * 2} volume={0.45} />
      {[178, 184, 190, 196].map((t) => (
        <Sfx key={t} name="step" at={t * 2} volume={0.16} />
      ))}
      <Sfx name="whoosh" at={(RETRY + 8) * 2} volume={0.22} />
      <Sfx name="win" at={(RETRY + 40) * 2} volume={0.3} />
      <Sfx name="tick" at={(RETRY + 96) * 2} volume={0.25} />
    </Stage>
  );
}

// ---------------------------------------------------------------- composition
/** `music` adds the score; both versions keep every sound effect. */
export function Beginner({ music = false }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const end = BEGINNER_FRAMES;
  const amb = music ? 0.6 : 1;
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Sequence durationInFrames={GYM * 2}>
        <GymScene />
      </Sequence>
      <Sequence from={GYM * 2} durationInFrames={DOC * 2}>
        <DoctorScene />
      </Sequence>
      <Sequence from={(GYM + DOC) * 2}>
        <MintScene />
      </Sequence>
      <div
        style={{
          position: 'absolute',
          bottom: 150,
          width: '100%',
          textAlign: 'center',
          fontFamily: mono,
          fontWeight: 700,
          fontSize: 24,
          letterSpacing: '0.42em',
          paddingLeft: '0.42em',
          color: '#e9ece9',
          opacity: 0.45 + 0.3 * ease(frame, end - 120, end - 60),
        }}
      >
        MINDKEEP
      </div>
      <Sfx name="whoosh" at={GYM * 2 - 10} volume={0.28} />
      <Sfx name="whoosh" at={(GYM + DOC) * 2 - 10} volume={0.28} />
      <Html5Audio src={staticFile('sfx/amb-hum.wav')} loop volume={(fr) => amb * 0.16 * Math.min(1, fr / 6) * Math.min(1, (end - fr) / 40)} />
      {music ? <Html5Audio src={staticFile('sfx/beat-shadow.wav')} volume={(fr) => 0.5 * Math.min(1, fr / 3) * Math.min(1, (end - fr) / 30)} /> : null}
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
