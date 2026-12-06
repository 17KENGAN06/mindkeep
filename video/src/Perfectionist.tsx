import { loadFont } from '@remotion/google-fonts/SpaceMono';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BRAND, Finish, Sfx, clamp, outCubic, smooth } from './Dopamine';
import { STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { HERO_TORSO } from './HeroFigure';
import { Puppet } from './Puppet';

const { fontFamily: mono } = loadFont('normal', { weights: ['400', '700'], subsets: ['latin'] });

// Perfectionist vs Action taker, 10 s at 60 fps. Top: Grey bends over his wall and keeps
// adjusting the same brick. Bottom: Green kneels and simply lays brick after brick.
export const PERFECT_FPS = 60;
export const PERFECT_FRAMES = 10 * PERFECT_FPS;

const S = 0.72; // stage scale (both characters identical)
const GG = 900; // grey stage floor (canvas y)
const GM = 1640; // green stage floor
const BW = 96;
const BH = 50;

type Pt = { x: number; y: number };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

// ------------------------------------------------------------------ grey
const GREY_X = 470;
const BEND: Pose = { lean: 48, head: 26, armBack: [24, 10], armFront: [18, 14], legBack: [-12, 10], legFront: [12, 8] };
const greyHand = (p: Pose) => figureGeometry(GREY_X, 0, p, 1, HERO_TORSO).armFront.hand;
const GREY_LOW = greyHand(BEND);
const GREY_ROWS = 2;
const GAP = { x: GREY_LOW.x + 30, y: -BH / 2 - (GREY_ROWS - 1) * (BH + 2) }; // the spot of the "perfect" brick

function greyPose(f: number): Pose {
  const c = (f % 40) / 40; // lift, wiggle, lower, again...
  const lift = Math.sin(c * Math.PI * 2) * 0.5 + 0.5;
  return { ...BEND, head: BEND.head + 8 * Math.sin(f / 9), armFront: [BEND.armFront[0] - 10 * lift, BEND.armFront[1]], armBack: [BEND.armBack[0] - 10 * lift, BEND.armBack[1]] };
}

// ------------------------------------------------------------------ green
const GREEN_X = 360;
const KNEEL: Pose = { lean: 28, head: 18, armBack: [60, 20], armFront: [54, 24], legBack: [0, -90], legFront: [88, -88] };
const LOW: Pose = { ...KNEEL, lean: 40, head: 30, armBack: [4, 6], armFront: [-2, 8] };
const FWD: Pose = { ...KNEEL, lean: 26, head: 14, armBack: [66, -4], armFront: [60, -6] };
const PROUD: Pose = { ...STAND, lean: -3, head: -10, armBack: [8, 10], armFront: [150, -20] };
const greenHand = (p: Pose) => figureGeometry(GREEN_X, 0, p, 1, HERO_TORSO).armFront.hand;
const PILE = greenHand(LOW);
const PLACE = greenHand(FWD);
const START = 20; // first brick (30 fps units)
const CYCLE = 18;
const COLS = 4;
const ROWS = 3;
const COUNT = COLS * ROWS;
const DONE = START + CYCLE * COUNT;
const WALL_X = PLACE.x + 70;
const slot = (i: number): Pt => {
  const row = Math.floor(i / COLS);
  const col = i % COLS;
  return { x: WALL_X + col * (BW + 4) + (row % 2 ? BW / 2 : 0), y: -BH / 2 - row * (BH + 2) };
};

function greenState(f: number) {
  const t = (f - START) / CYCLE;
  if (t < 0) return { pose: mixPose(STAND, KNEEL, interpolate(f, [4, START], [0, 1], { ...clamp, easing: smooth })), i: -1, u: 0 };
  if (t >= COUNT) {
    const up = interpolate(f, [DONE + 4, DONE + 20], [0, 1], { ...clamp, easing: smooth });
    return { pose: mixPose(KNEEL, PROUD, up), i: COUNT, u: 0 };
  }
  const i = Math.floor(t);
  const u = t - i;
  // 0..0.35 reach down to the pile, 0.35..0.8 swing to the wall, 0.8..1 back.
  const k = u < 0.35 ? 1 - smooth(u / 0.35) : u < 0.8 ? smooth((u - 0.35) / 0.45) : 1 - smooth((u - 0.8) / 0.2) * 0.5;
  return { pose: mixPose(LOW, FWD, k), i, u };
}

// ------------------------------------------------------------------ drawing
function Brick({ c, rot = 0, glow = 0 }: { c: Pt; rot?: number; glow?: number }) {
  const x = c.x - BW / 2;
  const y = c.y - BH / 2;
  return (
    <g transform={`rotate(${rot} ${c.x} ${c.y})`} style={{ filter: glow ? `drop-shadow(0 0 ${14 * glow}px ${BRAND})` : undefined }}>
      <path d={`M ${x} ${y} l 12 -12 h ${BW} l -12 12 Z`} fill="url(#brick-top)" />
      <path d={`M ${x + BW} ${y} l 12 -12 v ${BH} l -12 12 Z`} fill="#8b9192" />
      <rect x={x} y={y} width={BW} height={BH} rx={5} fill="url(#brick-front)" />
      <rect x={x + 2} y={y + 2} width={BW - 4} height={3} rx={1.5} fill="#fff" opacity={0.35} />
    </g>
  );
}

function SpeedLines({ at, o }: { at: Pt; o: number }) {
  if (o <= 0.01) return null;
  return (
    <g stroke={BRAND} strokeLinecap="round" opacity={o} style={{ filter: `drop-shadow(0 0 6px ${BRAND})` }}>
      {[0, 1, 2, 3].map((i) => (
        <line key={i} x1={at.x - 60 - i * 10} y1={at.y + i * 34} x2={at.x - 200 - i * 30} y2={at.y + i * 34} strokeWidth={6 - i} />
      ))}
    </g>
  );
}

/** A stage in local units (floor at y = 0), scaled into the frame, with its reflection. */
function Stage({ y, id, children }: { y: number; id: string; children: React.ReactNode }) {
  return (
    <g transform={`translate(0 ${y}) scale(${S})`}>
      <defs>
        <linearGradient id={`${id}-fade`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity={0.28} />
          <stop offset="100%" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <mask id={`${id}-mask`}>
          <rect x={-200} y={0} width={1900} height={320} fill={`url(#${id}-fade)`} />
        </mask>
      </defs>
      <ellipse cx={750} cy={0} rx={720} ry={60} fill="#000" opacity={0.35} style={{ filter: 'blur(18px)' }} />
      <g mask={`url(#${id}-mask)`} style={{ filter: 'blur(2px)' }}>
        <g transform="scale(1 -1)">{children}</g>
      </g>
      {children}
    </g>
  );
}

function Title({ text, y, f, from }: { text: string; y: number; f: number; from: number }) {
  const p = interpolate(f, [from, from + 18], [0, 1], { ...clamp, easing: outCubic });
  return (
    <div
      style={{
        position: 'absolute',
        top: y,
        width: '100%',
        textAlign: 'center',
        fontFamily: mono,
        fontWeight: 400,
        fontSize: 58,
        letterSpacing: '0.32em',
        paddingLeft: '0.32em',
        color: '#f3f1ec',
        opacity: p,
        filter: `blur(${(1 - p) * 8}px)`,
        transform: `translateY(${(1 - p) * 18}px)`,
        textShadow: '0 0 24px rgba(255,255,255,0.18)',
      }}
    >
      {text}
    </div>
  );
}

export function Perfectionist({ music = true }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const f = frame / 2; // 30 fps timeline, rendered at 60 fps

  // Grey: the brick follows his hands, with a small fussy wobble.
  const gp = greyPose(f);
  const gh = greyHand(gp);
  const greyBrick = { x: GAP.x + gh.x - GREY_LOW.x, y: GAP.y + gh.y - GREY_LOW.y - 6 };
  const fuss = 4 * Math.sin(f / 5);

  // Green: pile shrinks, carried brick follows the hand, then lands in its slot.
  const gs = greenState(f);
  const hand = greenHand(gs.pose);
  const carried = (i: number): Pt | null => {
    if (i < gs.i || gs.i >= COUNT) return slot(i);
    if (i > gs.i) return null;
    if (gs.u < 0.35) return null;
    if (gs.u < 0.8) return { x: hand.x + 34, y: hand.y + 10 };
    return lerpPt({ x: PLACE.x + 34, y: PLACE.y + 10 }, slot(i), smooth((gs.u - 0.8) / 0.2));
  };
  const remaining = COUNT - Math.max(0, gs.u >= 0.35 ? gs.i + 1 : gs.i);
  const swing = gs.i >= 0 && gs.i < COUNT && gs.u > 0.35 && gs.u < 0.8 ? Math.sin(((gs.u - 0.35) / 0.45) * Math.PI) : 0;
  const torso = figureGeometry(GREEN_X, 0, gs.pose, 1, HERO_TORSO).shoulder;

  const sfx = (at: number) => Math.round(at * 2);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 70% at 50% 55%, #1b1d1c 0%, #0c0d0d 60%, #060707 100%)' }}>
      {music ? <Sfx name="beat-launch" at={0} volume={0.5} /> : null}
      {Array.from({ length: 7 }, (_, i) => (
        <Sfx key={`t${i}`} name="tick" at={sfx(28 + i * 40)} volume={0.35} />
      ))}
      {Array.from({ length: COUNT }, (_, i) => (
        <Sfx key={`b${i}`} name="thump" at={sfx(START + CYCLE * (i + 0.95))} volume={0.6} />
      ))}
      {Array.from({ length: COUNT }, (_, i) => (
        <Sfx key={`w${i}`} name="whoosh" at={sfx(START + CYCLE * (i + 0.4))} volume={0.15} />
      ))}
      <Sfx name="win" at={sfx(DONE + 4)} volume={0.6} />

      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="brick-front" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#dfe2e1" />
            <stop offset="100%" stopColor="#a9aead" />
          </linearGradient>
          <linearGradient id="brick-top" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#f6f7f6" />
            <stop offset="100%" stopColor="#d9dcdb" />
          </linearGradient>
        </defs>

        {/* Environment: soft light beams, a plan board for Grey, a shelf for Green */}
        <defs>
          <linearGradient id="beam" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity={0.14} />
            <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="beam-green" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.16} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </linearGradient>
        </defs>
        <polygon points={`430,420 560,420 760,${GG} 230,${GG}`} fill="url(#beam)" style={{ filter: 'blur(10px)' }} />
        <polygon points={`420,1120 560,1120 780,${GM} 200,${GM}`} fill="url(#beam-green)" style={{ filter: 'blur(10px)' }} />
        <g opacity={0.85}>
          <rect x={760} y={480} width={240} height={180} rx={10} fill="#151717" stroke="#3a3e3d" strokeWidth={2} />
          <circle cx={782} cy={502} r={6} fill="#5f6463" />
          {[3, 2, 1].map((n, r) =>
            Array.from({ length: n }, (_, i) => (
              <rect key={`${r}-${i}`} x={880 - n * 22 + i * 44} y={620 - (r + 1) * 26} width={44} height={26} fill="none" stroke="#aab0ae" strokeWidth={2} />
            )),
          )}
          <line x1={800} y1={620} x2={960} y2={620} stroke="#aab0ae" strokeWidth={2} />
          <rect x={960} y={468} width={46} height={38} rx={3} fill="#cfd3d1" transform="rotate(7 983 487)" />
          <rect x={800} y={650} width={50} height={40} rx={3} fill="#cfd3d1" transform="rotate(-6 825 670)" />
        </g>
        <g opacity={0.8}>
          <rect x={760} y={1290} width={250} height={14} rx={4} fill="#2f3332" />
          <rect x={760} y={1420} width={250} height={14} rx={4} fill="#2f3332" />
          <rect x={780} y={1222} width={96} height={68} rx={6} fill="#1f2322" />
          <rect x={816} y={1240} width={26} height={7} rx={3} fill="#0f1111" />
          <rect x={890} y={1352} width={104} height={68} rx={6} fill="#1f2322" />
          <rect x={930} y={1370} width={26} height={7} rx={3} fill="#0f1111" />
          <circle cx={950} cy={1270} r={14} fill={BRAND} opacity={0.6} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
        </g>

        <Stage y={GG} id="grey">
          {Array.from({ length: GREY_ROWS }, (_, row) =>
            Array.from({ length: 6 }, (_, col) => {
              const x = GAP.x - BW * 1.6 + col * (BW + 4) + (row % 2 ? BW / 2 : 0);
              const yy = -BH / 2 - row * (BH + 2);
              if (row === GREY_ROWS - 1 && Math.abs(x - GAP.x) < BW / 2) return null; // the gap
              return <Brick key={`${row}-${col}`} c={{ x, y: yy }} />;
            }),
          )}
          <Brick c={greyBrick} rot={fuss} />
          <Puppet variant="gray" x={GREY_X} floor={0} pose={gp} />
        </Stage>

        <Stage y={GM} id="green">
          {Array.from({ length: Math.min(remaining, 6) }, (_, k) => (
            <Brick key={`p${k}`} c={{ x: PILE.x + 30 + (k % 2) * (BW + 4) - 50, y: -BH / 2 - Math.floor(k / 2) * (BH + 2) }} />
          ))}
          {Array.from({ length: COUNT }, (_, i) => {
            const c = carried(i);
            return c ? <Brick key={i} c={c} glow={i === COUNT - 1 && gs.i >= COUNT ? interpolate(f, [DONE, DONE + 10], [0, 1], clamp) : 0} /> : null;
          })}
          <SpeedLines at={torso} o={swing * 0.9} />
          <Puppet variant="green" x={GREEN_X} floor={0} pose={gs.pose} glow={0.3} />
        </Stage>
      </svg>

      <Title text="PERFECTIONIST" y={300} f={f} from={4} />
      <Title text="ACTION TAKER" y={1040} f={f} from={12} />
      <div style={{ position: 'absolute', bottom: 70, width: '100%', textAlign: 'center', fontFamily: mono, fontSize: 24, letterSpacing: '0.5em', paddingLeft: '0.5em', color: '#f3f1ec', opacity: 0.4 }}>
        MINDKEEP
      </div>
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
