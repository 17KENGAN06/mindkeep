import { loadFont } from '@remotion/google-fonts/Outfit';
import { Check, Heart, MessageCircle, Play, ThumbsUp } from 'lucide-react';
import {
  AbsoluteFill,
  Easing,
  Html5Audio,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';

export const { fontFamily: font } = loadFont('normal', { weights: ['200', '300', '400'], subsets: ['latin'] });

export const DOPAMINE_FRAMES = 600; // 20 s at 30 fps

export const BRAND = '#82f0be';
export const BRAND_DEEP = '#3fbf8a';
export const INK = '#f3f1ec';
export const MUTED = '#8d918f';
export const FLOOR = 1310;
// Everything is mirrored around the vertical centre line of the 1080 px frame.
export const CENTER = 540;
const SPREAD = 290;
export const A_X = CENTER - SPREAD;
export const B_X = CENTER + SPREAD;
// Instagram's caption covers about the bottom 270 px; the last line of the logo ends above it.
export const METER_Y = 1346;
export const LOGO_Y = 1494;
/** Tracking adds a gap after the last letter; the same indent in front keeps text truly centred. */
export const track = (em: number) => ({ letterSpacing: `${em}em`, paddingLeft: `${em}em` });

const COPY = {
  intro: ['Two people.', 'One day.'],
  a: 'No plan',
  b: 'A plan',
  captionA: ['One has', 'no structure.'],
  captionB: ['The other', 'follows a plan.'],
  evening: ['One gave up.', 'One got it done.'],
  outro: ['Discipline earns', 'lasting dopamine.'],
  meter: 'Dopamine',
  // What A vaguely means to do, and what B has written down.
  maybe: ['Gym… maybe?', 'Work… on what?', 'Later', 'Whatever'],
  tasks: ['Workout', 'Deep work', 'Walk', 'Read 20 min'],
  site: 'mindkeep.cloud',
};

export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const smooth = Easing.inOut(Easing.cubic);
export const outCubic = Easing.out(Easing.cubic);

// The day on the 120 BPM grid: every task of B's plan takes one bar (60 frames) and ends with a tick.
const ACTS = [90, 150, 210, 270];
const TICKS = ACTS.map((at) => at + 50);
const DAY_END = 332;
// A hesitates over the first two tasks, then scrolls: quick spikes, sinking baseline.
const ASKS = [96, 132, 168];
const HITS = [212, 228, 244, 260, 276, 292, 308, 322];
const HIT_ICONS = [Heart, ThumbsUp, Play, Heart, MessageCircle, Heart, ThumbsUp, Play];
const SIT = 340; // A gives up and sits down

function levelA(f: number) {
  let value = interpolate(f, [60, 440], [50, 11], clamp);
  for (const hit of HITS) {
    if (f >= hit) value += 32 * Math.exp(-(f - hit) / 5);
    value -= 7 * Math.exp(-((f - hit - 10) ** 2) / 40);
  }
  return Math.max(3, Math.min(99, value));
}

function levelB(f: number) {
  // One lasting step per finished task.
  let value = 32;
  for (const tick of TICKS) value += interpolate(f, [tick - 4, tick + 26], [0, 13.5], { ...clamp, easing: Easing.out(Easing.cubic) });
  return value;
}

/** Deterministic pseudo-random numbers, so every render is identical. */
export function rand(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/** One sound from public/sfx, starting at `at` (frames). */
export function Sfx({ name, at, volume = 1 }: { name: string; at: number; volume?: number }) {
  return (
    <Sequence from={at} layout="none">
      {/* Tracks that start with the video fade in over 2 frames: the very first samples
          of the encode otherwise come out as a click. */}
      <Html5Audio
        src={staticFile(`sfx/${name}.wav`)}
        volume={at === 0 ? (f) => volume * Math.min(1, f / 2) : volume}
      />
    </Sequence>
  );
}

// Sounds for the actions on screen.
const SOUNDS: { name: string; at: number; volume?: number }[] = [
  { name: 'pad', at: 0, volume: 0.7 },
  { name: 'lamp', at: 6, volume: 0.35 },
  { name: 'lamp', at: 20, volume: 0.35 },
  ...ASKS.map((at) => ({ name: 'ask', at, volume: 0.4 })),
  ...HITS.map((at) => ({ name: 'ping', at, volume: 0.32 })),
  ...[102, 126].map((at) => ({ name: 'thump', at, volume: 0.6 })),
  ...[158, 162, 167, 171, 175, 180, 184, 188, 193].map((at) => ({ name: 'key', at, volume: 0.3 })),
  ...[217, 232, 247, 262].map((at) => ({ name: 'step', at, volume: 0.5 })),
  ...[284, 304].map((at) => ({ name: 'page', at, volume: 0.45 })),
  ...TICKS.map((at) => ({ name: 'tick', at, volume: 0.6 })),
  ...[84, 206, 334, 466].map((at) => ({ name: 'whoosh', at: at - 4, volume: 0.22 })),
  { name: 'down', at: 344, volume: 0.4 },
  { name: 'thump', at: 366, volume: 0.6 },
  { name: 'buzz', at: 455, volume: 0.3 },
  { name: 'win', at: 420, volume: 0.45 },
];

export function Lamp({ id, x, power, color, frame }: { id: string; x: number; power: number; color: string; frame: number }) {
  const top = 440;
  const bottom = FLOOR + 40;
  // Dust drifting through the beam.
  const motes = Array.from({ length: 34 }, (_, i) => {
    const y0 = top + 40 + rand(i + x) * (bottom - top - 80);
    const y = top + 40 + ((y0 - top - 40 - frame * (0.25 + rand(i * 3 + x) * 0.5) + 4000) % (bottom - top - 80));
    const half = 60 + ((y - top) / (bottom - top)) * 300;
    const px = x + (rand(i * 7 + x) * 2 - 1) * half * 0.8 + Math.sin(frame / 40 + i) * 6;
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(frame / (18 + i) + i));
    return { px, y, r: 1 + rand(i * 11 + x) * 2.2, o: twinkle * power * 0.55 };
  });
  return (
    <g transform={x > CENTER ? `translate(${2 * x} 0) scale(-1 1)` : undefined}>
      <defs>
        <linearGradient id={`${id}-cone`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.34 * power} />
          <stop offset="70%" stopColor={color} stopOpacity={0.08 * power} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#4a4f52" />
          <stop offset="45%" stopColor="#2a2e30" />
          <stop offset="100%" stopColor="#151819" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-50%" y="-10%" width="200%" height="120%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>
      <polygon
        points={`${x - 66},${top} ${x + 66},${top} ${x + 340},${bottom} ${x - 340},${bottom}`}
        fill={`url(#${id}-cone)`}
        filter={`url(#${id}-soft)`}
      />
      {motes.map((m, i) => (
        <circle key={i} cx={m.px} cy={m.y} r={m.r} fill={color} opacity={m.o} />
      ))}
      <line x1={x} y1={0} x2={x} y2={368} stroke="#3c4042" strokeWidth={2.5} />
      <rect x={x - 9} y={358} width={18} height={16} rx={3} fill="#3a3e40" />
      <path d={`M${x - 96},${top} C${x - 96},386 ${x - 50},370 ${x},370 C${x + 50},370 ${x + 96},386 ${x + 96},${top} Z`} fill={`url(#${id}-shade)`} />
      <path d={`M${x - 70},386 Q${x},368 ${x + 52},380`} stroke="#ffffff" strokeOpacity={0.14} strokeWidth={3} fill="none" />
      <ellipse cx={x} cy={top} rx={96} ry={13} fill={color} opacity={0.2 + 0.8 * power} />
      <ellipse cx={x} cy={top + 4} rx={170} ry={46} fill={color} opacity={0.16 * power} style={{ filter: 'blur(22px)' }} />
    </g>
  );
}

export function Meter({ x, value, from, to, label, frame }: { x: number; value: number; from: string; to: string; label: string; frame: number }) {
  const shown = interpolate(frame, [40, 70], [0, 1], clamp);
  return (
    <div style={{ position: 'absolute', left: x - 140, top: METER_Y, width: 280, textAlign: 'center', opacity: shown, fontFamily: font }}>
      <div style={{ color: to, fontSize: 52, fontWeight: 200, lineHeight: '52px' }}>
        {Math.round(value)}%
      </div>
      <div style={{ marginTop: 12, height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.09)' }}>
        <div style={{ width: `${value}%`, height: '100%', borderRadius: 2, background: `linear-gradient(90deg, ${from}, ${to})`, boxShadow: `0 0 16px ${to}99` }} />
      </div>
      <div style={{ marginTop: 14, color: MUTED, fontSize: 18, fontWeight: 300, lineHeight: '22px', ...track(0.3) }}>{label}</div>
    </div>
  );
}

/** Thin upright caption; words drift up out of a blur one after another. */
export function Caption({ frame, from, to, lines, accent }: { frame: number; from: number; to: number; lines: readonly string[]; accent?: boolean }) {
  const out = interpolate(frame, [to - 12, to], [1, 0], clamp);
  let word = 0;
  return (
    <div style={{ position: 'absolute', top: 168, width: '100%', textAlign: 'center', opacity: out, fontFamily: font }}>
      {lines.map((line, row) => {
        const last = row === lines.length - 1 && lines.length > 1;
        return (
          <div key={line} style={{ fontSize: 74, lineHeight: 1.16, fontWeight: last ? 300 : 200 }}>
            {line.split(' ').map((text) => {
              const start = from + word * 3;
              word += 1;
              const p = interpolate(frame, [start, start + 16], [0, 1], { ...clamp, easing: outCubic });
              const colored = last && accent;
              return (
                <span
                  key={text + word}
                  style={{
                    display: 'inline-block',
                    margin: '0 0.12em',
                    opacity: p,
                    transform: `translateY(${(1 - p) * 26}px)`,
                    filter: `blur(${(1 - p) * 10}px)`,
                    color: colored ? 'transparent' : INK,
                    backgroundImage: colored ? `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)` : undefined,
                    WebkitBackgroundClip: colored ? 'text' : undefined,
                    backgroundClip: colored ? 'text' : undefined,
                    textShadow: colored ? undefined : '0 2px 30px rgba(0,0,0,0.5)',
                  }}
                >
                  {text}
                </span>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export function Label({ x, text, color, opacity }: { x: number; text: string; color: string; opacity: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: 474,
        left: x - 230,
        width: 460,
        boxSizing: 'border-box',
        textAlign: 'center',
        fontFamily: font,
        fontSize: 34,
        fontWeight: 300,
        color,
        opacity,
        ...track(0.06),
      }}
    >
      {text}
    </div>
  );
}

/** The day's list on a figure's axis: B's is ticked off, A's never becomes a plan. */
function List({ x, rows, done, color, opacity, frame }: { x: number; rows: readonly string[]; done: (index: number) => boolean; color: string; opacity: (index: number) => number; frame: number }) {
  const { fps } = useVideoConfig();
  return (
    <div style={{ position: 'absolute', left: x - 150, top: 528, width: 300, display: 'flex', justifyContent: 'center', fontFamily: font }}>
      <div>
        {rows.map((row, index) => {
          const ticked = done(index);
          const pop = ticked ? spring({ frame: frame - TICKS[index]!, fps, config: { damping: 13 } }) : 0;
          return (
            <div key={row} style={{ display: 'flex', alignItems: 'center', gap: 12, height: 35, opacity: opacity(index) }}>
              <div
                style={{
                  width: 21,
                  height: 21,
                  borderRadius: 11,
                  display: 'grid',
                  placeItems: 'center',
                  border: `1.5px ${ticked ? 'solid' : color === BRAND ? 'solid' : 'dashed'} ${ticked ? BRAND : 'rgba(255,255,255,0.32)'}`,
                  background: ticked ? BRAND : 'transparent',
                  transform: `scale(${ticked ? 0.7 + 0.3 * pop : 1})`,
                }}
              >
                {ticked ? <Check size={14} strokeWidth={3} color="#07110d" /> : null}
              </div>
              <span style={{ fontSize: 24, fontWeight: 300, color: ticked ? '#86a497' : INK, whiteSpace: 'nowrap' }}>{row}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * `music`: the soundtrack under the effects. Without it (the "clean" cut) a calm pad stays,
 * so a trending sound can be added in Instagram / TikTok when posting.
 */
export function Dopamine({ music = true }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const copy = COPY;

  // Lamps switch on one after the other, A's dims and flickers at the end.
  const lampA =
    interpolate(frame, [6, 14], [0, 1], clamp) *
    interpolate(frame, [380, 460], [1, 0.3], clamp) *
    (frame > 455 && frame < 470 && frame % 4 < 2 ? 0.4 : 1);
  const lampB = Math.min(1, interpolate(frame, [20, 28], [0, 1], clamp) * interpolate(frame, [400, 460], [1, 1.2], clamp));

  // Weight of a pose between two frames, eased in and out.
  const during = (from: number, to: number, ease = 9) =>
    interpolate(frame, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) *
    interpolate(frame, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });
  const wave = (from: number, period: number) => (1 - Math.cos(((frame - from) / period) * Math.PI * 2)) / 2;

  // ---- Person A: scratches the head, half-starts, scrolls, gives up and sits down.
  const squatPose: Pose = { lean: 28, head: -20, armBack: [52, 62], armFront: [56, 66], legBack: [74, -86], legFront: [82, -92] };
  const lookAround = Math.sin((frame - 90) / 9) * 10;
  const thinkPose: Pose = { ...STAND, lean: 3, head: 4 + lookAround, armBack: [8, 14], armFront: [112, 78] };
  const tryPose: Pose = { ...mixPose(STAND, squatPose, 0.42 * wave(150, 40)), head: 6 + lookAround };
  const phonePose: Pose = { lean: 16, head: 22, armBack: [58, 70], armFront: [50, 78], legBack: [-9, 0], legFront: [9, 0] };
  const giveUpPose: Pose = { lean: 24, head: 34, armBack: [72, -52], armFront: [66, -46], legBack: [128, -100], legFront: [136, -108], plant: 0.75 };
  let poseA = mixPose(STAND, thinkPose, during(90, 148));
  poseA = mixPose(poseA, tryPose, during(150, 196));
  poseA = mixPose(poseA, phonePose, during(204, SIT + 4));
  poseA = mixPose(poseA, giveUpPose, interpolate(frame, [SIT, SIT + 34], [0, 1], { ...clamp, easing: smooth }));
  // Breathing once seated, scrolling thumb before that.
  const sitting = interpolate(frame, [SIT + 30, SIT + 50], [0, 1], clamp);
  poseA = { ...poseA, lean: poseA.lean + sitting * Math.sin(frame / 14) * 1.2, armFront: [poseA.armFront[0], poseA.armFront[1] + during(210, SIT) * Math.sin(frame / 3) * 4] };
  const geoA = figureGeometry(A_X, FLOOR, poseA, 1);
  const phone = { x: (geoA.armBack.hand.x + geoA.armFront.hand.x) / 2, y: (geoA.armBack.hand.y + geoA.armFront.hand.y) / 2 };
  const phoneIn = during(206, SIT + 10, 6);
  const screenLight = phoneIn * (0.55 + 0.45 * Math.abs(Math.sin(frame / 5)));
  const dimA = interpolate(frame, [380, 460], [1, 0.5], clamp);

  // ---- Person B: does every task on the list, one after the other.
  const [WORKOUT, WORK, WALK, READ] = ACTS as [number, number, number, number];
  const inWorkout = during(WORKOUT, WORK);
  const inWork = during(WORK, WALK);
  const inWalk = during(WALK, READ);
  const inRead = during(READ, DAY_END);
  const rep = wave(WORKOUT, 24) * (frame < WORKOUT + 48 ? 1 : 0);
  // Dumbbell squat: hands at the shoulders.
  const workoutPose = mixPose({ ...STAND, armBack: [34, 118], armFront: [30, 124] }, { ...squatPose, armBack: [34, 110], armFront: [38, 112] }, rep);
  const seat: Pose = { lean: 7, head: 10, armBack: [26, 58], armFront: [30, 54], legBack: [82, -82], legFront: [88, -88] };
  const typePose: Pose = { ...seat, armBack: [26, 58 + 6 * Math.sin(frame * 1.3)], armFront: [30, 54 + 6 * Math.cos(frame * 1.3)] };
  const stride = ((frame - WALK) / 30) * Math.PI * 2; // one step per beat
  const walkPose: Pose = {
    lean: 5,
    head: -2,
    armBack: [26 * Math.sin(stride), 22],
    armFront: [-26 * Math.sin(stride), 22],
    legBack: [-25 * Math.sin(stride), -8 - 26 * Math.max(0, -Math.cos(stride))],
    legFront: [25 * Math.sin(stride), -8 - 26 * Math.max(0, Math.cos(stride))],
    plant: 0,
  };
  const readPose: Pose = { ...seat, lean: 5, head: 20 + Math.sin(frame / 12) * 2, armBack: [36, 78], armFront: [34, 82] };
  let poseB = mixPose(STAND, workoutPose, inWorkout);
  poseB = mixPose(poseB, typePose, inWork);
  poseB = mixPose(poseB, walkPose, inWalk);
  poseB = mixPose(poseB, readPose, inRead);
  const cheer = spring({ frame: frame - 420, fps, config: { damping: 12, mass: 0.8 } });
  poseB = mixPose(poseB, { ...STAND, armBack: [-148, 12], armFront: [148, -12], head: -12 }, Math.max(0, cheer));
  const geoB = figureGeometry(B_X, FLOOR, poseB, -1);
  const seated = figureGeometry(B_X, FLOOR, seat, -1);
  const reading = figureGeometry(B_X, FLOOR, { ...readPose, head: 20 }, -1);
  const book = { x: (reading.armBack.hand.x + reading.armFront.hand.x) / 2 - 6, y: reading.armBack.hand.y - 6 };
  const page = Math.max(wave(284, 20) * (frame > 284 && frame < 304 ? 1 : 0), wave(304, 20) * (frame > 304 && frame < 324 ? 1 : 0));
  const deskTop = Math.max(seated.armBack.hand.y, seated.armFront.hand.y) + 26;
  const glowB = interpolate(frame, [70, 430], [0.15, 1], clamp);
  const stool = Math.max(inWork, inRead);

  const valueA = levelA(frame);
  const valueB = levelB(frame);
  const lowA = valueA < 30;

  const labelsIn = interpolate(frame, [24, 44], [0, 1], clamp);
  // Slow camera push-in over the whole piece.
  const push = interpolate(frame, [0, DOPAMINE_FRAMES], [1, 1.03], { ...clamp, easing: Easing.inOut(Easing.sin) });

  const dumbbell = (at: { x: number; y: number }, opacity: number) => (
    <g opacity={opacity}>
      <rect x={at.x - 34} y={at.y - 5} width={68} height={10} rx={5} fill="#9aa19f" />
      <rect x={at.x - 46} y={at.y - 21} width={18} height={42} rx={6} fill="#4b5150" />
      <rect x={at.x + 28} y={at.y - 21} width={18} height={42} rx={6} fill="#4b5150" />
    </g>
  );

  const figures = (reflection: boolean) => (
    <>
      <g opacity={dimA}>
        <Figure id={reflection ? 'ar' : 'a'} x={A_X} floor={FLOOR} pose={poseA} facing={1} color="#b6bbbc" light="#f6f7f6" dark="#5f6566">
          <g opacity={phoneIn}>
            {reflection ? null : (
              <circle cx={geoA.head.x + 30} cy={geoA.head.y + 40} r={120} fill="#7fb6ff" opacity={0.2 * screenLight} style={{ filter: 'blur(30px)' }} />
            )}
            <rect x={phone.x - 18} y={phone.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} transform={`rotate(-35 ${phone.x} ${phone.y})`} />
            <rect x={phone.x - 13} y={phone.y - 28} width={26} height={50} rx={5} fill="#8ec5ff" opacity={screenLight} transform={`rotate(-35 ${phone.x} ${phone.y})`} />
          </g>
        </Figure>
      </g>

      {/* Stool for desk work and reading */}
      <g opacity={stool} transform={`translate(0 ${(1 - stool) * 24})`}>
        <rect x={seated.hip.x - 62} y={seated.hip.y + 18} width={124} height={16} rx={8} fill="#3b403f" />
        <path d={`M${seated.hip.x - 42},${seated.hip.y + 34} L${seated.hip.x - 54},${FLOOR} M${seated.hip.x + 42},${seated.hip.y + 34} L${seated.hip.x + 54},${FLOOR}`} stroke="#2c302f" strokeWidth={9} strokeLinecap="round" />
      </g>
      {/* Walking: marks on the floor slide past */}
      <g opacity={inWalk * 0.5}>
        {[0, 1, 2, 3].map((i) => {
          const px = B_X - 190 + ((i * 100 + (frame - WALK) * 4.4 + 400) % 400);
          const edge = Math.max(0, 1 - Math.abs(px - B_X) / 200);
          return <rect key={i} x={px - 24} y={FLOOR + 16} width={48} height={4} rx={2} fill={BRAND} opacity={edge} />;
        })}
      </g>
      <Figure id={reflection ? 'br' : 'b'} x={B_X} floor={FLOOR} pose={poseB} facing={-1} color={BRAND} light="#effff7" dark="#2f8f65" glow={reflection ? 0 : glowB}>
        {dumbbell(geoB.armBack.hand, inWorkout)}
        {dumbbell(geoB.armFront.hand, inWorkout)}
        {/* Open book, one page turning */}
        <g opacity={inRead}>
          <path d={`M${book.x},${book.y} L${book.x - 62},${book.y - 34} L${book.x - 62},${book.y + 18} L${book.x},${book.y + 52} Z`} fill="#f3f1ec" />
          <path d={`M${book.x},${book.y} L${book.x + 54},${book.y - 40} L${book.x + 54},${book.y + 12} L${book.x},${book.y + 52} Z`} fill="#d9d6ce" />
          <path d={`M${book.x},${book.y} L${book.x - 62 + 116 * page},${book.y - 34 - 46 * Math.sin(Math.PI * page)} L${book.x - 62 + 116 * page},${book.y + 18 - 46 * Math.sin(Math.PI * page)} L${book.x},${book.y + 52} Z`} fill="#ffffff" opacity={page > 0 ? 0.9 : 0} />
        </g>
      </Figure>
      {/* Desk and laptop in front of B */}
      <g opacity={inWork} transform={`translate(0 ${(1 - inWork) * 30})`}>
        <circle cx={geoB.head.x - 60} cy={geoB.head.y + 60} r={110} fill={BRAND} opacity={reflection ? 0 : 0.14} style={{ filter: 'blur(30px)' }} />
        <rect x={612} y={deskTop} width={196} height={14} rx={7} fill="#454a49" />
        <path d={`M634,${deskTop + 14} L634,${FLOOR}`} stroke="#303433" strokeWidth={10} strokeLinecap="round" />
        <rect x={700} y={deskTop - 9} width={98} height={9} rx={4} fill="#7d8483" />
        <path d={`M704,${deskTop - 7} L676,${deskTop - 88}`} stroke="#8c9392" strokeWidth={9} strokeLinecap="round" />
        <path d={`M711,${deskTop - 14} L685,${deskTop - 86}`} stroke={BRAND} strokeWidth={3} strokeLinecap="round" opacity={0.75 + 0.25 * Math.sin(frame)} />
      </g>
    </>
  );

  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      {music ? <Sfx name="beat" at={0} volume={0.55} /> : null}
      {SOUNDS.filter((sound) => !(music && sound.name === 'pad')).map((sound, index) => (
        <Sfx key={index} {...sound} />
      ))}

      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '50% 50%' }}>
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
          <defs>
            <radialGradient id="wall" cx="0.5" cy="0.42" r="0.75">
              <stop offset="0%" stopColor="#2a2b29" />
              <stop offset="55%" stopColor="#171817" />
              <stop offset="100%" stopColor="#0b0c0c" />
            </radialGradient>
            <linearGradient id="floor" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#141515" />
              <stop offset="100%" stopColor="#070808" />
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
          </defs>
          <rect width={1080} height={FLOOR} fill="url(#wall)" />
          <rect y={FLOOR} width={1080} height={1920 - FLOOR} fill="url(#floor)" />
          <rect y={FLOOR - 1} width={1080} height={2} fill="#ffffff" opacity={0.07} />
          <Lamp id="la" x={A_X} power={lampA} color="#ffe6bd" frame={frame} />
          <Lamp id="lb" x={B_X} power={lampB} color="#d6ffee" frame={frame} />

          {/* Light pools and contact shadows on the floor */}
          <ellipse cx={A_X} cy={FLOOR + 30} rx={300} ry={46} fill="#ffe6bd" opacity={0.06 * lampA} style={{ filter: 'blur(16px)' }} />
          <ellipse cx={B_X} cy={FLOOR + 30} rx={300} ry={46} fill={BRAND} opacity={0.08 * lampB} style={{ filter: 'blur(16px)' }} />
          <ellipse cx={A_X} cy={FLOOR + 3} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(4px)' }} />
          <ellipse cx={B_X} cy={FLOOR + 3} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(4px)' }} />

          {/* Glossy floor reflection */}
          <g mask="url(#reflect)" filter="url(#reflect-blur)">
            <g transform={`translate(0 ${2 * FLOOR}) scale(1 -1)`}>{figures(true)}</g>
          </g>
          {figures(false)}
        </svg>

        {/* A does not know where to start */}
        {ASKS.map((at, index) => {
          const t = frame - at;
          if (t < 0 || t > 40) return null;
          const side = [-116, 116, -116][index]!;
          return (
            <div
              key={at}
              style={{
                position: 'absolute',
                left: geoA.head.x + side - 60,
                top: geoA.head.y - 60 - t * 0.9,
                width: 120,
                textAlign: 'center',
                fontSize: 62,
                fontWeight: 200,
                color: '#e2e4e2',
                opacity: interpolate(t, [0, 6, 26, 40], [0, 0.95, 0.95, 0]),
                transform: `scale(${interpolate(t, [0, 8], [0.5, 1], { ...clamp, easing: outCubic })})`,
              }}
            >
              ?
            </div>
          );
        })}
        {/* Hits flying out of A's phone */}
        {HITS.map((hit, index) => {
          const t = frame - hit;
          if (t < 0 || t > 30) return null;
          const Icon = HIT_ICONS[index]!;
          const drift = (index % 2 ? 1 : -1) * 26;
          return (
            <div
              key={hit}
              style={{
                position: 'absolute',
                left: phone.x + 10 + drift * (t / 30),
                top: phone.y - 70 - t * 5,
                opacity: interpolate(t, [0, 4, 20, 30], [0, 1, 1, 0]),
                transform: `scale(${interpolate(t, [0, 6], [0.4, 1], clamp)})`,
                color: '#ff7a8a',
                filter: 'drop-shadow(0 0 10px rgba(255,122,138,0.8))',
              }}
            >
              <Icon size={36} strokeWidth={1.8} fill={Icon === Heart ? '#ff7a8a' : 'none'} />
            </div>
          );
        })}

        <List
          x={A_X}
          rows={copy.maybe}
          color={MUTED}
          done={() => false}
          opacity={(index) => interpolate(frame, [62 + index * 6, 78 + index * 6], [0, 0.6], clamp) * interpolate(frame, [ACTS[index]! + 50, ACTS[index]! + 90], [1, 0.3], clamp) * interpolate(frame, [396, 414], [1, 0], clamp)}
          frame={frame}
        />
        <List
          x={B_X}
          rows={copy.tasks}
          color={BRAND}
          done={(index) => frame >= TICKS[index]!}
          opacity={(index) => interpolate(frame, [62 + index * 6, 78 + index * 6], [0, 1], clamp) * interpolate(frame, [396, 414], [1, 0], clamp)}
          frame={frame}
        />

        <Label x={A_X} text={copy.a} color="#e2e4e2" opacity={labelsIn * dimA} />
        <Label x={B_X} text={copy.b} color={BRAND} opacity={labelsIn} />

        <Meter x={A_X} value={valueA} from="#6c7271" to={lowA ? '#ff7a8a' : '#d4d8d7'} label={copy.meter} frame={frame} />
        <Meter x={B_X} value={valueB} from={BRAND_DEEP} to={BRAND} label={copy.meter} frame={frame} />

      <Caption frame={frame} from={0} to={78} lines={copy.intro} accent />
      <Caption frame={frame} from={84} to={206} lines={copy.captionA} />
      <Caption frame={frame} from={208} to={332} lines={copy.captionB} accent />
      <Caption frame={frame} from={338} to={460} lines={copy.evening} accent />
      <Caption frame={frame} from={466} to={DOPAMINE_FRAMES + 20} lines={copy.outro} accent />

      <BrandLogo frame={frame} outroAt={478} site={copy.site} />
      </AbsoluteFill>

      <Finish frame={frame} />
    </AbsoluteFill>
  );
}

/** Logo: mark, name and site stacked on the centre line; the text arrives at `outroAt`. */
export function BrandLogo({ frame, outroAt, site }: { frame: number; outroAt: number; site: string }) {
  const { fps } = useVideoConfig();
  const outro = spring({ frame: frame - outroAt, fps, config: { damping: 200, mass: 1.2 } });
  const sheen = interpolate(frame, [outroAt + 22, outroAt + 62], [-40, 140], clamp);
  return (
    <div style={{ position: 'absolute', top: LOGO_Y, width: '100%', textAlign: 'center', opacity: interpolate(frame, [10, 30], [0, 1], clamp) }}>
      <div style={{ position: 'relative', width: 64, height: 64, margin: '0 auto' }}>
        <div style={{ position: 'absolute', inset: -22, background: `radial-gradient(circle, ${BRAND}55, transparent 68%)`, opacity: 0.35 + 0.65 * outro }} />
        <Img src={staticFile('logo.svg')} style={{ position: 'relative', display: 'block', width: 64, height: 64, borderRadius: 16 }} />
      </div>
      <div style={{ opacity: outro, transform: `translateY(${(1 - outro) * 16}px)` }}>
        <div
          style={{
            marginTop: 12,
            fontSize: 42,
            lineHeight: '46px',
            fontWeight: 200,
            ...track(0.06),
            color: 'transparent',
            // One sheen across the name when it lands.
            backgroundImage: `linear-gradient(105deg, ${INK} ${sheen - 20}%, #ffffff ${sheen}%, ${INK} ${sheen + 20}%)`,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
          }}
        >
          MindKeep
        </div>
        <div style={{ marginTop: 6, fontSize: 20, lineHeight: '24px', fontWeight: 300, color: BRAND, ...track(0.22) }}>{site}</div>
      </div>
    </div>
  );
}

/** Vignette and film grain over the whole frame. */
export function Finish({ frame }: { frame: number }) {
  return (
    <>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 70% at 50% 45%, transparent 55%, rgba(0,0,0,0.55) 100%)', pointerEvents: 'none' }} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.22, pointerEvents: 'none' }}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={frame % 12} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </>
  );
}

/** The room: wall, floor, both lamps with light pools and contact shadows. Figures go in `children`. */
export function Room({ frame, lampA, lampB, children }: { frame: number; lampA: number; lampB: number; children: React.ReactNode }) {
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <radialGradient id="wall" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0%" stopColor="#2a2b29" />
          <stop offset="55%" stopColor="#171817" />
          <stop offset="100%" stopColor="#0b0c0c" />
        </radialGradient>
        <linearGradient id="floor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#141515" />
          <stop offset="100%" stopColor="#070808" />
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
      </defs>
      <rect width={1080} height={FLOOR} fill="url(#wall)" />
      <rect y={FLOOR} width={1080} height={1920 - FLOOR} fill="url(#floor)" />
      <rect y={FLOOR - 1} width={1080} height={2} fill="#ffffff" opacity={0.07} />
      <Lamp id="la" x={A_X} power={lampA} color="#ffe6bd" frame={frame} />
      <Lamp id="lb" x={B_X} power={lampB} color="#d6ffee" frame={frame} />
      <ellipse cx={A_X} cy={FLOOR + 30} rx={300} ry={46} fill="#ffe6bd" opacity={0.06 * lampA} style={{ filter: 'blur(16px)' }} />
      <ellipse cx={B_X} cy={FLOOR + 30} rx={300} ry={46} fill={BRAND} opacity={0.08 * lampB} style={{ filter: 'blur(16px)' }} />
      <ellipse cx={A_X} cy={FLOOR + 3} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(4px)' }} />
      <ellipse cx={B_X} cy={FLOOR + 3} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(4px)' }} />
      {children}
    </svg>
  );
}

/** Glossy floor: draws `figures(true)` mirrored under the floor line. Use inside <Room>. */
export function Reflection({ children }: { children: React.ReactNode }) {
  return (
    <g mask="url(#reflect)" filter="url(#reflect-blur)">
      <g transform={`translate(0 ${2 * FLOOR}) scale(1 -1)`}>{children}</g>
    </g>
  );
}
