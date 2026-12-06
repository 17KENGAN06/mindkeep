import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { loadFont as loadSora } from '@remotion/google-fonts/Sora';
import { AbsoluteFill, Html5Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { BRAND, Finish, Sfx, clamp, rand, smooth } from './Dopamine';
import { Figure, STAND } from './Figure';
import { GREY, MINT, MintGlow } from './Mint';
import {
  B_X,
  BOTTOM,
  C_X,
  CLIMB1,
  CLIMB2,
  CLIMB3,
  D_X,
  END,
  FALL1,
  FALL2,
  GRAB1,
  GRAB2,
  GRAB3,
  HELLO,
  HOLD,
  HOLD_N,
  KICK,
  LIGHT,
  NOTE,
  OUT,
  PULL,
  REACH,
  RIM,
  SCALE,
  THINKS,
  WALL_L,
  WALL_R,
  YANK1,
  aBody,
  bodyOf,
  breathe,
  BROKEN_HOLD,
  SLIP,
  friendBody,
  crowdPose,
  heroBody,
  holdTop,
  r1Body,
  type Body,
} from './pitMotion';

// "Surroundings" - the pit. 21 s at 60 fps.
// He climbs out of a deep pit. The people at the bottom grab his foot and pull him back down - twice.
// He gives up and sits. Then a light at the rim: someone lies down at the edge and reaches a hand
// down. He climbs again; up there they hold his hand, below they jump and hang on his foot; he kicks
// free, they haul him up to the edge and he climbs over. At the top, he lies down and reaches down.
// Story timing in 30 fps units (f = frame / 2). All poses are solved in pitMotion.ts / pitRig.ts so
// that hands and feet land exactly on holds, hands and the ground.

const { fontFamily: sora } = loadSora('normal', { weights: ['300', '400', '500', '600'], subsets: ['latin'] });
const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

export const SURR_FPS = 60;
/** Opening flash-forward (the hand reaching down), in 30 fps units. */
const HOOK = 27;
/** Slow motion when the hands meet: SLOW_REAL units of screen time show SLOW_STORY units of story. */
const SLOW_A = HOLD - 2;
const SLOW_REAL = 22;
const SLOW_STORY = 7;
const EXTRA = SLOW_REAL - SLOW_STORY;
const warp = (r: number) => (r < SLOW_A ? r : r < SLOW_A + SLOW_REAL ? SLOW_A + ((r - SLOW_A) * SLOW_STORY) / SLOW_REAL : r - EXTRA);
/** Story time (30 fps units) -> screen frame (60 fps) inside the main part. */
const rt = (frames: number) => {
  const s = frames / 2;
  const r = s < SLOW_A ? s : s < SLOW_A + SLOW_STORY ? SLOW_A + ((s - SLOW_A) * SLOW_REAL) / SLOW_STORY : s + EXTRA;
  return Math.round(r * 2);
};
export const SURR_FRAMES = (END + EXTRA + HOOK) * 2;

type Pt = { x: number; y: number };

const DIM = { color: '#9aa2ae', light: '#c3cad4', dark: '#5c6470', outline: '#353b45' } as const;
const COLD = '#9fc4ff';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (f: number, a: number, b: number) => smooth(Math.max(0, Math.min(1, (f - a) / (b - a))));

/** Moments his feet land on a hold (for the step sounds), found once by watching the solved feet. */
const STEPS: number[] = (() => {
  const out: number[] = [];
  const ranges: [number, number][] = [
    [CLIMB1[0], GRAB1],
    [CLIMB2[0], GRAB2],
    [CLIMB3[0], HOLD],
    [PULL[0], PULL[0] + 16],
  ];
  for (const [a, b] of ranges) {
    let prev = heroBody(a).geo;
    let moving = [false, false];
    for (let f = a + 0.5; f <= b; f += 0.5) {
      const g = heroBody(f).geo;
      [g.legFront.foot, g.legBack.foot].forEach((p, i) => {
        const q = i === 0 ? prev.legFront.foot : prev.legBack.foot;
        const v = Math.hypot(p.x - q.x, p.y - q.y);
        if (v > 3) moving[i] = true;
        else if (moving[i] && v < 0.4) {
          moving[i] = false;
          out.push(f);
        }
      });
      prev = g;
    }
  }
  return out;
})();

// ---------------------------------------------------------------- camera
type Cam = { x: number; y: number; z: number };
type Key = { f: number; cam: Cam; whip?: boolean };
const KEYS: Key[] = [
  { f: 0, cam: { x: 272, y: 1330, z: 2.5 } },
  { f: 16, cam: { x: 266, y: 1360, z: 2.2 } },
  { f: 46, cam: { x: 110, y: 1500, z: 0.95 } },
  { f: GRAB1 - 8, cam: { x: 190, y: 1570, z: 1.3 }, whip: true },
  { f: YANK1[1], cam: { x: 200, y: 1600, z: 1.42 } },
  { f: FALL1[1], cam: { x: 120, y: 1640, z: 1.1 }, whip: true },
  { f: CLIMB2[0], cam: { x: 110, y: 1600, z: 1.0 } },
  { f: CLIMB2[1], cam: { x: 170, y: 1520, z: 1.05 } },
  { f: GRAB2, cam: { x: 140, y: 1600, z: 1.32 }, whip: true },
  { f: FALL2[1], cam: { x: 110, y: 1640, z: 1.1 }, whip: true },
  { f: LIGHT - 2, cam: { x: 200, y: 1690, z: 1.75 } },
  { f: HELLO, cam: { x: 320, y: 1130, z: 1.35 }, whip: true },
  { f: HELLO + 16, cam: { x: 320, y: 1150, z: 1.45 } },
  { f: CLIMB3[0], cam: { x: 200, y: 1600, z: 1.12 }, whip: true },
  { f: SLIP + 1, cam: { x: 240, y: 1560, z: 1.75 }, whip: true },
  { f: SLIP + 11, cam: { x: 236, y: 1550, z: 1.9 } },
  { f: CLIMB3[1], cam: { x: 240, y: 1480, z: 1.05 } },
  { f: HOLD + 2, cam: { x: 262, y: 1390, z: 1.3 }, whip: true },
  { f: KICK + 4, cam: { x: 250, y: 1420, z: 1.38 } },
  { f: PULL[1], cam: { x: 330, y: 1160, z: 1.02 } },
  { f: OUT + 18, cam: { x: 330, y: 1180, z: 1.08 } },
  { f: THINKS - 4, cam: { x: 120, y: 1440, z: 0.7 }, whip: true },
  { f: REACH[0], cam: { x: 150, y: 1430, z: 0.72 } },
  { f: REACH[1] + 6, cam: { x: 220, y: 1300, z: 0.82 } },
  { f: REACH[1] + 50, cam: { x: 120, y: 1520, z: 0.78 } },
  { f: END, cam: { x: 100, y: 1420, z: 0.66 } },
];
const WHIPS = KEYS.filter((k) => k.whip).map((k) => k.f);
const whipEase = (k: number) => Math.pow(k, 3) / (Math.pow(k, 3) + Math.pow(1 - k, 3));
function camAt(f: number): Cam {
  for (let i = 0; i < KEYS.length - 1; i++) {
    const a = KEYS[i]!;
    const b = KEYS[i + 1]!;
    if (f <= b.f) {
      const raw = Math.max(0, Math.min(1, (f - a.f) / (b.f - a.f)));
      const t = b.whip ? whipEase(raw) : smooth(raw);
      return { x: lerp(a.cam.x, b.cam.x, t), y: lerp(a.cam.y, b.cam.y, t), z: a.cam.z * Math.pow(b.cam.z / a.cam.z, t) };
    }
  }
  return KEYS[KEYS.length - 1]!.cam;
}
const IMPACTS = [FALL1[1], FALL2[1], KICK, SLIP + 1, 2];

// ---------------------------------------------------------------- set
function Set({ f, glow }: { f: number; glow: number }) {
  return (
    <g>
      <rect x={-4000} y={-3000} width={8000} height={9000} fill="#03050a" />
      {Array.from({ length: 120 }, (_, i) => (
        <circle key={i} cx={-1800 + rand(i) * 3600} cy={RIM - 1700 + rand(i + 99) * 1500} r={1 + rand(i + 7) * 2} fill="#fff" opacity={0.1 + 0.25 * Math.abs(Math.sin(f / 22 + i))} />
      ))}
      {/* a cold moon with a soft halo */}
      <circle cx={-760} cy={RIM - 1180} r={260} fill={COLD} opacity={0.05} style={{ filter: 'blur(60px)' }} />
      <circle cx={-760} cy={RIM - 1180} r={58} fill="#dfe8f5" opacity={0.85} />
      <circle cx={-742} cy={RIM - 1192} r={58} fill="#03050a" opacity={0.55} />
      {/* the town up there: windows on the right warm up once someone is at the rim */}
      {Array.from({ length: 16 }, (_, i) => {
        const x = -1700 + i * 220 + rand(i + 3) * 60;
        const h = 220 + rand(i + 5) * 460;
        const right = x > WALL_R;
        return (
          <g key={i}>
            <rect x={x} y={RIM - h} width={160 + rand(i) * 60} height={h} fill="#070c14" />
            {Array.from({ length: 6 }, (_, j) => {
              const on = right ? Math.max(0, Math.min(1, glow * 1.6 - rand(i * 13 + j) * 1.2)) : rand(i * 13 + j) > 0.75 ? 0.25 : 0;
              return on > 0 ? <rect key={j} x={x + 20 + (j % 3) * 40} y={RIM - h + 30 + Math.floor(j / 3) * 60} width={16} height={22} fill={right ? BRAND : COLD} opacity={0.34 * on} /> : null;
            })}
          </g>
        );
      })}
      {/* earth around the pit */}
      <rect x={-4000} y={RIM} width={4000 + WALL_L} height={4000} fill="#080c11" />
      <rect x={WALL_R} y={RIM} width={4000} height={4000} fill="#080c11" />
      <rect x={-4000} y={RIM - 2} width={8000} height={3} fill="#1b2633" />
      {/* the pit */}
      <rect x={WALL_L} y={RIM} width={WALL_R - WALL_L} height={BOTTOM - RIM} fill="#04070a" />
      <rect x={WALL_L - 4000} y={BOTTOM} width={8000} height={3000} fill="#0a1016" />
      <rect x={WALL_L} y={BOTTOM} width={WALL_R - WALL_L} height={2} fill="#1b2633" opacity={0.7} />
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={WALL_L} y={RIM + 60 + i * 100 + rand(i) * 30} width={WALL_R - WALL_L} height={1.5} fill="#0e151d" />
      ))}
      <rect x={WALL_L - 3} y={RIM} width={6} height={BOTTOM - RIM} fill="#121a23" />
      <rect x={WALL_R - 3} y={RIM} width={6} height={BOTTOM - RIM} fill="#121a23" />
      {/* traces of people who tried before: a frayed rope that never reached, a broken ladder, days scratched on the wall */}
      {/* the rope is tied to a stake and hangs over the edge - torn off high up, out of reach even from the ladder */}
      <rect x={WALL_L - 96} y={RIM - 46} width={12} height={50} rx={3} fill="#2a241d" />
      <ellipse cx={WALL_L - 90} cy={RIM - 30} rx={10} ry={6} fill="none" stroke="#3a3428" strokeWidth={5} />
      <path d={`M ${WALL_L - 82} ${RIM - 30} Q ${WALL_L - 40} ${RIM - 4}, ${WALL_L + 2} ${RIM - 3} Q ${WALL_L + 12} ${RIM + 4}, ${WALL_L + 10} ${RIM + 40} C ${WALL_L + 8 + 3 * Math.sin(f / 30)} ${RIM + 90}, ${WALL_L + 16 + 4 * Math.sin(f / 26)} ${RIM + 130}, ${WALL_L + 13 + 5 * Math.sin(f / 22)} ${RIM + 170}`} stroke="#3a3428" strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d={`M ${WALL_L + 13 + 5 * Math.sin(f / 22)} ${RIM + 170} l -7 20 M ${WALL_L + 13 + 5 * Math.sin(f / 22)} ${RIM + 170} l 2 24 M ${WALL_L + 13 + 5 * Math.sin(f / 22)} ${RIM + 170} l 9 17`} stroke="#3a3428" strokeWidth={3} strokeLinecap="round" />
      <path d={`M ${WALL_L + 150} ${BOTTOM - 3} q 40 -10 80 -2 q 40 8 70 -4 q 20 -8 40 2`} stroke="#3a3428" strokeWidth={6} fill="none" strokeLinecap="round" />
      <path d={`M ${WALL_L + 340} ${BOTTOM - 4} l 9 -8 M ${WALL_L + 340} ${BOTTOM - 4} l 11 2 M ${WALL_L + 150} ${BOTTOM - 3} l -9 -7 M ${WALL_L + 150} ${BOTTOM - 3} l -10 3`} stroke="#3a3428" strokeWidth={3} strokeLinecap="round" />
      <g stroke="#1c232c" strokeWidth={9} strokeLinecap="round">
        {/* leans against the left wall */}
        <g transform={`translate(${2 * (WALL_L + 62)} 0) scale(-1 1)`}>
        <line x1={WALL_L + 14} y1={BOTTOM} x2={WALL_L + 84} y2={BOTTOM - 360} />
        <line x1={WALL_L + 64} y1={BOTTOM} x2={WALL_L + 118} y2={BOTTOM - 280} />
        {[0, 1, 2, 4].map((i) => {
          const t = (i + 1) / 6;
          return <line key={`rung${i}`} x1={WALL_L + 14 + 70 * t} y1={BOTTOM - 360 * t} x2={WALL_L + 64 + 54 * t * 1.29} y2={BOTTOM - 360 * t} />;
        })}
        </g>
        <line x1={WALL_L + 120} y1={BOTTOM - 4} x2={WALL_L + 190} y2={BOTTOM - 14} />
      </g>
      {/* the walls are covered in scratches: days counted, arrows up, a crossed-out ladder, a question */}
      <g stroke="#1a232d" strokeWidth={3} strokeLinecap="round" fill="none">
        {[
          [WALL_L + 150, BOTTOM - 640, 3],
          [WALL_L + 40, BOTTOM - 780, 4],
          [WALL_L + 220, BOTTOM - 520, 2],
          [WALL_L + 520, BOTTOM - 700, 3],
          [WALL_L + 60, BOTTOM - 470, 2],
          [WALL_L + 400, BOTTOM - 860, 4],
          [WALL_L + 600, BOTTOM - 560, 1],
        ].map(([x, y, n], g) => (
          <g key={`tally${g}`} transform={`rotate(${(rand(g + 70) - 0.5) * 10} ${x} ${y})`}>
            {Array.from({ length: n }, (_, k) => (
              <g key={k}>
                {[0, 1, 2, 3].map((j) => <line key={j} x1={x + k * 52 + j * 8} y1={y} x2={x + k * 52 + j * 8 + 1} y2={y + 34} />)}
                <line x1={x + k * 52 - 5} y1={y + 28} x2={x + k * 52 + 30} y2={y + 6} />
              </g>
            ))}
          </g>
        ))}
        <path d={`M ${WALL_L + 300} ${BOTTOM - 300} L ${WALL_L + 300} ${BOTTOM - 420} M ${WALL_L + 284} ${BOTTOM - 400} L ${WALL_L + 300} ${BOTTOM - 422} L ${WALL_L + 316} ${BOTTOM - 400}`} />
        <path d={`M ${WALL_L + 470} ${BOTTOM - 330} L ${WALL_L + 470} ${BOTTOM - 410} M ${WALL_L + 458} ${BOTTOM - 395} L ${WALL_L + 470} ${BOTTOM - 412} L ${WALL_L + 482} ${BOTTOM - 395}`} />
        <path d={`M ${WALL_L + 560} ${BOTTOM - 900} q 14 -22 30 -4 q 10 14 -12 28 l -2 16 M ${WALL_L + 575} ${BOTTOM - 852} l 0 4`} />
      </g>
      {/* grass along the rim, some hanging over the edge */}
      {Array.from({ length: 40 }, (_, i) => {
        const right = i % 2 === 0;
        const x = right ? WALL_R + 4 + rand(i + 61) * 900 : WALL_L - 900 + rand(i + 61) * 896;
        const h = 8 + rand(i + 7) * 14;
        const sway = 3 * Math.sin(f / 18 + i);
        return <path key={`g${i}`} d={`M ${x} ${RIM} q ${2 + sway} ${-h / 2} ${4 + sway} ${-h} M ${x + 5} ${RIM} q ${-1 + sway} ${-h / 2} ${-3 + sway} ${-h * 0.8}`} stroke="#18232b" strokeWidth={2.5} fill="none" strokeLinecap="round" />;
      })}
      {[0, 1, 2].map((i) => (
        <path key={`hang${i}`} d={`M ${WALL_R + 2 + i * 7} ${RIM} q ${-6 + 2 * Math.sin(f / 20 + i)} 10 ${-9 + 3 * Math.sin(f / 20 + i)} ${22 + i * 6}`} stroke="#18232b" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      ))}
      {/* pebbles and an old dead lantern at the bottom */}
      {Array.from({ length: 18 }, (_, i) => (
        <ellipse key={`pb${i}`} cx={WALL_L + 20 + rand(i + 80) * (WALL_R - WALL_L - 40)} cy={BOTTOM - 2} rx={4 + rand(i + 81) * 7} ry={3 + rand(i + 82) * 3} fill="#141b23" />
      ))}
      <g transform={`translate(${WALL_L + 230} ${BOTTOM}) rotate(-78)`}>
        <rect x={-12} y={-34} width={24} height={30} rx={4} fill="none" stroke="#222b35" strokeWidth={4} />
        <rect x={-15} y={-6} width={30} height={6} rx={2} fill="#222b35" />
        <path d="M -8 -34 Q 0 -48 8 -34" stroke="#222b35" strokeWidth={3} fill="none" />
      </g>
      {/* a bench up on the right */}
      <g fill="#111820">
        <rect x={880} y={RIM - 52} width={150} height={9} rx={3} />
        <rect x={880} y={RIM - 82} width={150} height={7} rx={3} />
        <rect x={892} y={RIM - 82} width={7} height={82} />
        <rect x={1011} y={RIM - 82} width={7} height={82} />
      </g>
      {/* a street lamp up on the right */}
      <rect x={1180} y={RIM - 420} width={9} height={420} fill="#121921" />
      <rect x={1130} y={RIM - 424} width={60} height={8} rx={4} fill="#121921" />
      <rect x={1124} y={RIM - 418} width={24} height={10} rx={4} fill="#dfe8f5" opacity={0.85} />
      <path d={`M 1126 ${RIM - 410} L 1146 ${RIM - 410} L 1230 ${RIM} L 1040 ${RIM} Z`} fill="#cfdcef" opacity={0.045 + 0.01 * Math.sin(f / 13)} style={{ filter: 'blur(10px)' }} />
      <ellipse cx={1136} cy={RIM} rx={110} ry={10} fill="#cfdcef" opacity={0.06} style={{ filter: 'blur(6px)' }} />
      {/* holds on the right wall */}
      {Array.from({ length: HOLD_N }, (_, i) => (i === BROKEN_HOLD && f > SLIP + 1 ? null : (
        <g key={i}>
          <rect x={WALL_R - 18} y={holdTop(i)} width={21} height={10} rx={4} fill="#26323f" />
          <rect x={WALL_R - 17} y={holdTop(i)} width={19} height={2.5} rx={1.2} fill="#3a4757" />
        </g>
      )))}
      {/* the broken hold falls apart */}
      {[0, 1, 2, 3, 4].map((j) => {
        const t = f - SLIP - 1;
        if (t < 0 || t > 26) return null;
        const y = holdTop(BROKEN_HOLD) + 4 + 3.2 * t * t * (0.8 + 0.1 * j);
        if (y > BOTTOM) return null;
        return <rect key={`c${j}`} x={WALL_R - 16 + j * 4 - t * (0.6 + 0.5 * j)} y={y} width={11 - (j % 2) * 3} height={8 - (j % 2) * 2} rx={2.5} fill="#2f3b49" transform={`rotate(${t * (20 + 9 * j)} ${WALL_R - 13 + j * 4} ${y + 2})`} />;
      })}
      {/* cold light at the bottom */}
      <ellipse cx={0} cy={BOTTOM - 10} rx={320} ry={50} fill={COLD} opacity={0.1} style={{ filter: 'blur(24px)' }} />
      {/* warm light at the rim */}
      <g opacity={glow}>
        <ellipse cx={WALL_R + 180} cy={RIM - 30} rx={420} ry={120} fill={BRAND} opacity={0.16} style={{ filter: 'blur(40px)' }} />
        <path d={`M ${WALL_R - 40} ${RIM} L ${WALL_R - 260} ${BOTTOM} L ${WALL_R} ${BOTTOM} Z`} fill={BRAND} opacity={0.05} style={{ filter: 'blur(26px)' }} />
        {/* light rays falling into the pit, slowly breathing */}
        {[0, 1, 2, 3].map((i) => {
          const sway = 30 * Math.sin(f / 40 + i * 1.7);
          const top = WALL_R - 30 - i * 70;
          const bot = top - 260 - i * 60 + sway;
          return <path key={`ray${i}`} d={`M ${top} ${RIM} L ${top - 26} ${RIM} L ${bot - 40} ${BOTTOM} L ${bot + 30} ${BOTTOM} Z`} fill={BRAND} opacity={(0.035 + 0.02 * Math.sin(f / 23 + i * 2)) * (1 - i * 0.15)} style={{ filter: 'blur(14px)' }} />;
        })}
        {/* the edge catches the light */}
        <rect x={WALL_R - 6} y={RIM - 2} width={520} height={3} fill={BRAND} opacity={0.35} style={{ filter: 'blur(2px)' }} />
      </g>
      {/* dust floating in the pit: cold at first, catching the light later */}
      {Array.from({ length: 46 }, (_, i) => {
        const H = BOTTOM - RIM;
        const y = BOTTOM - ((f * (0.35 + rand(i + 17) * 0.5) + rand(i + 23) * H) % H);
        const x = WALL_L + rand(i + 31) * (WALL_R - WALL_L) + 14 * Math.sin(f / 30 + i);
        const lit = glow * Math.max(0, 1 - Math.abs(x - (WALL_R - 160)) / 260);
        return <circle key={`d${i}`} cx={x} cy={y} r={1.2 + rand(i + 5) * 2.2} fill={lit > 0.15 ? BRAND : COLD} opacity={(0.12 + 0.5 * lit) * (0.6 + 0.4 * Math.sin(f / 9 + i))} />;
      })}
      {/* low fog drifting over the bottom */}
      {[0, 1, 2].map((i) => (
        <ellipse key={`fog${i}`} cx={-120 + i * 170 + 60 * Math.sin(f / 50 + i * 2)} cy={BOTTOM - 20} rx={260} ry={46} fill="#9fb4cc" opacity={0.045} style={{ filter: 'blur(22px)' }} />
      ))}
      {/* dust kicked up where he lands */}
      {[FALL1[1], FALL2[1]].map((at) => {
        const t = f - at;
        if (t < 0 || t > 22) return null;
        return [-1, 1].map((d) => <ellipse key={`p${at}${d}`} cx={173 + d * (20 + t * 5)} cy={BOTTOM - 8 - t * 1.2} rx={26 + t * 2.4} ry={12 + t * 0.8} fill="#8a97a8" opacity={0.22 * (1 - t / 22)} style={{ filter: 'blur(6px)' }} />);
      })}
    </g>
  );
}

function Shadow({ x, floor }: { x: number; floor: number }) {
  return <ellipse cx={x} cy={floor + 2} rx={70 * SCALE} ry={9 * SCALE} fill="#000" opacity={0.55} style={{ filter: 'blur(3px)' }} />;
}

function Person({ id, body, look, glow = 0, opacity = 1, mood = 'calm' }: { id: string; body: Body; look: 'grey' | 'dim' | 'mint'; glow?: number; opacity?: number; mood?: 'calm' | 'sad' | 'focused' | 'angry' }) {
  if (opacity <= 0) return null;
  const { x, floor, pose, facing, k } = body;
  const colors = look === 'mint' ? MINT : look === 'dim' ? DIM : GREY;
  const fig = <Figure id={id} x={x} floor={floor} pose={pose} facing={facing} {...colors} eyes="brow" mood={mood} />;
  // a contact shadow only when standing on the bottom or the rim
  const grounded = Math.abs(floor - BOTTOM) < 2 || (Math.abs(floor - RIM) < 2 && x > WALL_R);
  return (
    <g opacity={opacity}>
      {grounded ? <Shadow x={body.geo.hip.x} floor={floor} /> : null}
      <g transform={`translate(${x} ${floor}) scale(${k}) translate(${-x} ${-floor})`}>{look === 'mint' ? <MintGlow power={glow}>{fig}</MintGlow> : fig}</g>
    </g>
  );
}

// ---------------------------------------------------------------- text plates
/** One shared look for every text plate: semi-transparent frosted glass, plain white text. */
export const plate: React.CSSProperties = {
  display: 'inline-block',
  padding: '0.5em 0.95em',
  borderRadius: 22,
  background: 'rgba(20,24,32,0.34)',
  border: '1px solid rgba(255,255,255,0.15)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), 0 10px 30px rgba(0,0,0,0.22)',
  backdropFilter: 'blur(18px) saturate(130%)',
  color: '#ffffff',
  fontFamily: sora,
  fontWeight: 500,
  lineHeight: 1.3,
  whiteSpace: 'nowrap',
  textAlign: 'center',
};

/** A line someone says: floats above the speaker, follows the camera. */
function Speech({ f, at, life, pos, cam, size = 34, children }: { f: number; at: number; life: number; pos: Pt; cam: Cam; size?: number; children: string }) {
  const t = f - at;
  if (t < 0 || t > life) return null;
  const inn = smooth(Math.min(1, t / 7));
  const o = inn * Math.min(1, (life - t) / 10);
  const longest = Math.max(...children.split('\n').map((l) => l.length));
  const half = (longest * size * 0.56 + size * 1.9) / 2 + 24;
  const x = Math.max(half, Math.min(1080 - half, 540 + (pos.x - cam.x) * cam.z));
  const y = Math.max(200, Math.min(1640, 960 + (pos.y - t * 0.35 - cam.y) * cam.z));
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) scale(${0.9 + 0.1 * inn})`, opacity: o, filter: `blur(${(1 - inn) * 4}px)` }}>
      <span style={{ ...plate, fontSize: size, display: 'inline-block', whiteSpace: 'pre', textAlign: 'center' }}>{children}</span>
    </div>
  );
}

function Plate({ f, from, to, y, size = 34, children }: { f: number; from: number; to: number; y: number; size?: number; children: React.ReactNode }) {
  const inn = interpolate(f, [from, from + 10], [0, 1], { ...clamp, easing: smooth });
  const out = interpolate(f, [to - 10, to], [1, 0], { ...clamp, easing: smooth });
  const o = inn * out;
  if (o <= 0) return null;
  return (
    <div style={{ position: 'absolute', top: y, width: '100%', display: 'flex', justifyContent: 'center', transform: `translateY(-50%) translateY(${(1 - inn) * 10}px)`, opacity: o, filter: `blur(${(1 - inn) * 5}px)` }}>
      <div style={{ ...plate, fontSize: size }}>{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------- composition
/** Both versions carry all the text; they differ only in the music bed. */
export function Surroundings({ music = true }: { music?: boolean }) {
  const text = true;
  const amb = music ? 0.55 : 1;
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Sequence durationInFrames={HOOK * 2}>
        <PitCore text={false} hook />
      </Sequence>
      <Sequence from={HOOK * 2}>
        <PitCore text={text} />
      </Sequence>
      <Sfx name="pad" at={0} volume={0.3} />
      <Sfx name="whoosh" at={HOOK * 2 - 8} volume={0.3} />
      {music ? <Html5Audio src={staticFile('sfx/beat-water.wav')} volume={(fr) => 0.42 * Math.min(1, fr / 6) * Math.min(1, (SURR_FRAMES - fr) / 40)} /> : null}
      {/* ambience: wind in the pit, the town humming up there; both dip when the hands meet */}
      <Html5Audio src={staticFile('sfx/amb-wind.wav')} loop volume={(fr) => amb * 0.22 * Math.min(1, fr / 20) * ambDip(fr)} />
      <Html5Audio src={staticFile('sfx/amb-hum.wav')} loop volume={(fr) => amb * 0.16 * (0.25 + 0.75 * ease((fr - HOOK * 2) / 2, LIGHT, LIGHT + 30)) * ambDip(fr)} />
    </AbsoluteFill>
  );
}
const ambDip = (fr: number) => {
  const r = fr / 2 - HOOK;
  return 1 - 0.85 * ease(r, SLOW_A - 1, SLOW_A + 2) * (1 - ease(r, SLOW_A + SLOW_REAL - 3, SLOW_A + SLOW_REAL + 4));
};

function PitCore({ text, hook = false }: { text: boolean; hook?: boolean }) {
  const frame = useCurrentFrame();
  const f = hook ? REACH[1] + 16 + (frame / 2) * 0.3 : warp(frame / 2);
  const cam = hook ? { x: 290, y: RIM + 40, z: 2.3 + frame * 0.004 } : camAt(f);
  const kick =
    WHIPS.reduce((acc, k) => acc + (f >= k && f < k + 7 ? Math.sin(f * 5) * (7 - (f - k)) * 0.6 : 0), 0) +
    IMPACTS.reduce((acc, k) => acc + (f >= k && f < k + 9 ? Math.sin(f * 6) * (9 - (f - k)) * 1.6 : 0), 0);
  const dx = (5 * Math.sin(f / 23)) / cam.z;
  const dy = (3 * Math.sin(f / 31 + 1)) / cam.z;
  const view = { ...cam, x: cam.x + dx, y: cam.y + dy };
  const glow = ease(f, LIGHT, LIGHT + 12) * (0.7 + 0.3 * ease(f, OUT, OUT + 30));

  const H = heroBody(f);
  const A = aBody(f);
  const R1 = r1Body(f);
  const mint = ease(f, OUT - 4, OUT + 26); // a glow sweeps up his body from the feet
  const sweepY = H.floor + 14 - mint * 400;
  const meet = f >= HOLD && f < HOLD + 8 ? H.geo.armFront.hand : null;
  const friendsIn = ease(f, OUT + 6, OUT + 10);
  const hope = ease(f, REACH[1] + 38, REACH[1] + 70);
  // ending: a thread of light from his hand down to the youngest, sparks drifting up along it
  const Dbody = bodyOf(D_X, BOTTOM, crowdPose('D', f), 1, 0.52);
  const from = H.geo.armFront.hand;
  const to = Dbody.geo.armFront.hand;
  const beam = ease(f, REACH[1] + 46, REACH[1] + 80);
  const stand = (x: number, floor: number, pose: Parameters<typeof bodyOf>[2], facing: 1 | -1, k = SCALE) => bodyOf(x, floor, pose, facing, k);

  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(540 ${960 + kick}) scale(${view.z}) translate(${-view.x} ${-view.y})`}>
          <Set f={f} glow={glow} />

          {/* the bottom */}
          <Person id="pd" body={stand(D_X, BOTTOM, crowdPose('D', f), 1, 0.52)} look="dim" opacity={0.85} mood={hope > 0.3 ? 'calm' : 'sad'} />
          {/* the youngest reaches up - and starts to glow a little */}
          <Person id="pd-m" body={stand(D_X, BOTTOM, crowdPose('D', f), 1, 0.52)} look="mint" glow={0.35 * hope} opacity={0.6 * hope} mood="calm" />
          <Person id="pc" body={stand(C_X, BOTTOM, crowdPose('C', f), 1)} look="dim" opacity={0.9} mood="angry" />
          <Person id="pb" body={stand(B_X, BOTTOM, crowdPose('B', f), 1)} look="dim" opacity={0.9} mood="angry" />
          <Person id="pa" body={A} look="dim" mood="sad" />

          {/* the top: friends come over once he is out */}
          <Person id="r2" body={friendBody(0, 760, f)} look="mint" glow={0.8} opacity={friendsIn * 0.9} mood="focused" />
          <Person id="r3" body={friendBody(1, 860, f)} look="mint" glow={0.7} opacity={friendsIn * 0.85} mood="focused" />
          <Person id="r4" body={friendBody(2, 960, f)} look="mint" glow={0.7} opacity={friendsIn * 0.75} mood="focused" />
          <Person id="r1" body={R1.body} look="mint" glow={0.9} opacity={R1.on} mood="focused" />

          {/* the thread of light between the two reaching hands */}
          {beam > 0 ? (
            <g>
              <defs>
                <linearGradient id="beamG" gradientUnits="userSpaceOnUse" x1={from.x} y1={from.y} x2={to.x} y2={to.y}>
                  <stop offset="0" stopColor={BRAND} stopOpacity={0.5} />
                  <stop offset="1" stopColor={BRAND} stopOpacity={0.26} />
                </linearGradient>
              </defs>
              {(() => {
                const dx = to.x - from.x;
                const dy = to.y - from.y;
                const L = Math.hypot(dx, dy);
                const nx = -dy / L;
                const ny = dx / L;
                const end = { x: from.x + dx * beam, y: from.y + dy * beam };
                const w0 = 6;
                const w1 = 6 + 26 * beam;
                return (
                  <path
                    d={`M ${from.x + nx * w0} ${from.y + ny * w0} L ${end.x + nx * w1} ${end.y + ny * w1} L ${end.x - nx * w1} ${end.y - ny * w1} L ${from.x - nx * w0} ${from.y - ny * w0} Z`}
                    fill="url(#beamG)"
                    opacity={0.55 + 0.1 * Math.sin(f / 6)}
                    style={{ filter: 'blur(10px)' }}
                  />
                );
              })()}
              {Array.from({ length: 16 }, (_, i) => {
                const t = (f * (0.01 + rand(i + 3) * 0.008) + rand(i + 11)) % 1;
                const x = to.x + (from.x - to.x) * t + 10 * Math.sin(f / 7 + i * 2);
                const y = to.y + (from.y - to.y) * t + 6 * Math.cos(f / 9 + i);
                return t < beam ? <circle key={`sp${i}`} cx={x} cy={y} r={2 + rand(i) * 2.5} fill={BRAND} opacity={0.7 * Math.sin(Math.PI * t) * beam} style={{ filter: 'blur(0.6px)' }} /> : null;
              })}
            </g>
          ) : null}

          {/* him */}
          <Person id="hero" body={H} look="grey" opacity={mint >= 1 ? 0 : 1} mood={f > FALL2[1] && f < LIGHT ? 'sad' : f > HELLO ? 'focused' : 'calm'} />
          <clipPath id="sweep">
            <rect x={H.x - 400} y={sweepY} width={800} height={600} />
          </clipPath>
          <g clipPath="url(#sweep)">
            <Person id="hero-m" body={H} look="mint" glow={0.5 + mint} opacity={mint > 0 ? 1 : 0} mood="focused" />
          </g>
          {mint > 0 && mint < 1 ? <ellipse cx={H.geo.hip.x} cy={sweepY} rx={46} ry={14} fill={BRAND} opacity={0.32 * Math.sin(Math.PI * mint)} style={{ filter: 'blur(10px)' }} /> : null}
          {/* the moment the hands meet: a soft pulse runs out from the grip */}
          {meet
            ? [0, 3].map((d) => {
                const t = f - HOLD - d;
                if (t < 0) return null;
                return <circle key={`pulse${d}`} cx={meet.x} cy={meet.y} r={10 + t * 22} fill="none" stroke={BRAND} strokeWidth={2.5} opacity={(d ? 0.12 : 0.22) * Math.sin((Math.PI * t) / 8)} style={{ filter: 'blur(3px)' }} />;
              })
            : null}
          {meet ? <circle cx={meet.x} cy={meet.y} r={34} fill={BRAND} opacity={0.3 * Math.sin((Math.PI * (f - HOLD)) / 8)} style={{ filter: 'blur(18px)' }} /> : null}
        </g>
      </svg>

      {hook ? null : <AbsoluteFill style={{ background: '#000', opacity: ease(f, END - 12, END) }} />}
      {hook ? <AbsoluteFill style={{ background: '#000', opacity: Math.max(1 - frame / 8, (frame - (HOOK * 2 - 10)) / 10, 0) }} /> : null}
      {text ? (
        <>
          <Plate f={f} from={6} to={44} y={360}>
            He wanted out.
          </Plate>
          <Speech f={f} at={GRAB1 - 12} life={26} pos={{ x: -70, y: BOTTOM - 430 }} cam={view}>
            {"Where do you think\nyou're going?"}
          </Speech>
          <Speech f={f} at={FALL1[1] + 2} life={26} pos={{ x: B_X, y: BOTTOM - 420 }} cam={view}>
            Ha! Told you.
          </Speech>
          <Speech f={f} at={CLIMB2[0] + 14} life={26} pos={{ x: C_X, y: BOTTOM - 420 }} cam={view}>
            You'll fall anyway.
          </Speech>
          <Speech f={f} at={GRAB2 - 16} life={24} pos={{ x: B_X, y: BOTTOM - 440 }} cam={view}>
            Who do you think you are?
          </Speech>
          <Speech f={f} at={FALL2[1] + 10} life={30} pos={{ x: 60, y: BOTTOM - 420 }} cam={view}>
            Stay. It's comfy down here.
          </Speech>
          <Speech f={f} at={HELLO + 2} life={26} pos={{ x: 420, y: RIM - 90 }} cam={view}>
            Hey! Grab my hand!
          </Speech>
          <Speech f={f} at={SLIP + 2} life={14} pos={{ x: B_X, y: BOTTOM - 430 }} cam={view}>
            Fall!
          </Speech>
          <Speech f={f} at={GRAB3 + 2} life={20} pos={{ x: -60, y: BOTTOM - 470 }} cam={view}>
            Don't you dare.
          </Speech>
          <Speech f={f} at={PULL[0] + 4} life={30} pos={{ x: 440, y: RIM - 330 }} cam={view}>
            We got you.
          </Speech>
          <Speech f={f} at={OUT + 12} life={16} pos={{ x: 800, y: RIM - 360 }} cam={view}>
            You made it!
          </Speech>
          <Speech f={f} at={REACH[0] + 6} life={30} pos={{ x: 840, y: RIM - 370 }} cam={view}>
            Come on up. You can too!
          </Speech>
          <Speech f={f} at={THINKS} life={32} pos={{ x: 90, y: BOTTOM - 300 }} cam={view}>
            He thinks he's better than us now.
          </Speech>
          <Speech f={f} at={REACH[1] + 44} life={44} pos={{ x: D_X, y: BOTTOM - 340 }} cam={view} size={28}>
            Maybe… me too?
          </Speech>
          <Plate f={f} from={NOTE[0]} to={NOTE[1]} y={300} size={38}>
            Some people pull you down.
            <div style={{ fontSize: 28, fontWeight: 300, color: 'rgba(255,255,255,0.78)', marginTop: 8 }}>Others reach down.</div>
          </Plate>
        </>
      ) : null}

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
          opacity: (0.45 + 0.3 * ease(f, END - 60, END - 30)) * ease(f, 40, 60),
        }}
      >
        MINDKEEP
      </div>

      {hook ? null : (
        <>
      <Sfx name="thump" at={rt(4)} volume={0.4} />
      {STEPS.map((t) => (
        <Sfx key={`s${t}`} name="step" at={rt(Math.round(t * 2))} volume={0.16} />
      ))}
      {WHIPS.map((k) => (
        <Sfx key={`w${k}`} name="whoosh" at={rt(Math.max(0, k - 6) * 2)} volume={0.26} />
      ))}
      <Sfx name="thump" at={rt(GRAB1 * 2)} volume={0.35} />
      <Sfx name="hit" at={rt((SLIP + 1) * 2)} volume={0.45} />
      <Sfx name="drop" at={rt((SLIP + 12) * 2)} volume={0.25} />
      <Sfx name="thump" at={rt(FALL1[1] * 2)} volume={0.6} />
      <Sfx name="down" at={rt(FALL1[1] * 2 + 2)} volume={0.3} />
      <Sfx name="buzz" at={rt((FALL1[1] + 3) * 2)} volume={0.18} />
      <Sfx name="thump" at={rt(GRAB2 * 2)} volume={0.35} />
      <Sfx name="thump" at={rt(FALL2[1] * 2)} volume={0.6} />
      <Sfx name="down" at={rt(FALL2[1] * 2 + 2)} volume={0.35} />
      <Sfx name="pad" at={rt(LIGHT * 2)} volume={0.45} />
      <Sfx name="thump" at={rt(GRAB3 * 2)} volume={0.3} />
      <Sfx name="tick" at={rt(HOLD * 2)} volume={0.4} />
      <Sfx name="thump" at={rt(KICK * 2)} volume={0.55} />
      <Sfx name="whoosh" at={rt(PULL[0] * 2)} volume={0.35} />
      <Sfx name="win" at={rt(OUT * 2)} volume={0.3} />
      <Sfx name="pad" at={rt(REACH[1] * 2)} volume={0.35} />
      <Sfx name="tick" at={rt(NOTE[0] * 2)} volume={0.25} />
      {/* the pit echoes the landings */}
      {[FALL1[1], FALL2[1], KICK].map((t) => [10, 22].map((d, i) => <Sfx key={`e${t}${d}`} name="thump" at={rt(t * 2) + d} volume={i === 0 ? 0.16 : 0.07} />))}
      <Sfx name="thump" at={rt(HOLD * 2)} volume={0.3} />
      <Sfx name="thump" at={rt(HOLD * 2) + 26} volume={0.2} />
          <Finish frame={frame} />
        </>
      )}
    </AbsoluteFill>
  );
}
