import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BRAND, BrandLogo, Caption, Finish, Sfx, clamp, smooth } from './Dopamine';
import { Figure, STAND, mixPose, type Pose } from './Figure';
import { GREY, MINT, MintGlow } from './Mint';

// "Progress is not linear", 12 s at 60 fps. Both start climbing a glowing progress line over
// dark rocks. At the first dip Grey stops and sits down. Green keeps walking through every dip
// and reaches the glowing flag at the top. Discipline = staying when it dips.
export const NOT_LINEAR_FPS = 60;
export const NOT_LINEAR_FRAMES = 12 * NOT_LINEAR_FPS;

// Timeline in 30 fps units (rendered at 60 fps: f = frame / 2).
const WALK_START = 30;
const GREEN_END = 262;
const GREY_STOP = 112;
const GREY_SIT = 122;
const OUTRO = 292;
const SCALE = 0.5;

// Progress line (canvas px): rises with dips.
const PATH = [
  { x: 30, y: 1290 },
  { x: 220, y: 1160 },
  { x: 320, y: 1225 },
  { x: 470, y: 1010 },
  { x: 560, y: 1080 },
  { x: 710, y: 860 },
  { x: 800, y: 920 },
  { x: 930, y: 700 },
  { x: 1010, y: 670 },
];
const SEG = PATH.slice(1).map((b, i) => Math.hypot(b.x - PATH[i]!.x, b.y - PATH[i]!.y));
const TOTAL = SEG.reduce((a, b) => a + b, 0);

/** Point on the path at arc length `s`, plus the local slope (+ = going down). */
function at(s: number) {
  let d = Math.max(0, Math.min(TOTAL, s));
  for (let i = 0; i < SEG.length; i++) {
    if (d <= SEG[i]! || i === SEG.length - 1) {
      const a = PATH[i]!;
      const b = PATH[i + 1]!;
      const t = Math.min(1, d / SEG[i]!);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, down: b.y > a.y };
    }
    d -= SEG[i]!;
  }
  return { ...PATH[PATH.length - 1]!, down: false };
}

/** Arc length of the first dip's bottom (where Grey gives up). */
const DIP = SEG[0]! + SEG[1]!;

function walkPose(phase: number, uphill: boolean): Pose {
  const s = Math.sin(phase);
  return {
    lean: uphill ? 14 : -4,
    head: uphill ? 4 : 10,
    armBack: [26 * s, 22],
    armFront: [-26 * s, 22],
    legBack: [-26 * s, -8 - 30 * Math.max(0, -Math.cos(phase))],
    legFront: [26 * s, -8 - 30 * Math.max(0, Math.cos(phase))],
    plant: 0,
  };
}

const SIT: Pose = { lean: 22, head: 32, armBack: [30, 70], armFront: [36, 64], legBack: [76, -86], legFront: [84, -94] };
const PROUD: Pose = { ...STAND, lean: -3, head: -10, armBack: [6, 10], armFront: [150, -20] };

function Scaled({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${SCALE}) translate(${-x} ${-y})`}>{children}</g>;
}

export function NotLinear({ music = true }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const f = frame / 2;

  // Green: steady walk along the whole line, then proud at the flag.
  const gS = interpolate(f, [WALK_START, GREEN_END], [0, TOTAL - 70], clamp);
  const g = at(gS);
  const walking = f > WALK_START && f < GREEN_END;
  let gPose = walking ? walkPose(gS / 26, !g.down) : STAND;
  gPose = mixPose(gPose, PROUD, interpolate(f, [GREEN_END, GREEN_END + 14], [0, 1], { ...clamp, easing: smooth }));

  // Grey: walks a bit faster at first, stops at the first dip and sits down.
  const yS = interpolate(f, [WALK_START, GREY_STOP], [0, DIP], { ...clamp, easing: smooth });
  const y = at(yS);
  let yPose = f < GREY_STOP ? walkPose(yS / 26, !y.down) : STAND;
  yPose = mixPose(yPose, SIT, interpolate(f, [GREY_STOP + 2, GREY_SIT + 10], [0, 1], { ...clamp, easing: smooth }));

  // Line glows up to where Green is; the rest is dim.
  const lit = gS;
  const flagGlow = interpolate(f, [GREEN_END - 10, GREEN_END + 12], [0.3, 1], clamp);
  const end = PATH[PATH.length - 1]!;
  const points = PATH.map((p) => `${p.x},${p.y}`).join(' ');

  const sfx = (t: number) => Math.round(t * 2);
  const steps = Array.from({ length: 24 }, (_, i) => WALK_START + 4 + i * 10).filter((t) => t < GREEN_END);
  return (
    <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 70% at 50% 60%, #1a1c1b 0%, #0b0c0c 60%, #050606 100%)' }}>
      {music ? <Sfx name="beat-trip" at={0} volume={0.55} /> : null}
      {steps.map((t) => (
        <Sfx key={t} name="step" at={sfx(t)} volume={0.35} />
      ))}
      <Sfx name="down" at={sfx(GREY_SIT)} volume={0.45} />
      <Sfx name="win" at={sfx(GREEN_END + 2)} volume={0.6} />

      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="rock" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#262928" />
            <stop offset="100%" stopColor="#0b0c0c" />
          </linearGradient>
          <mask id="lit">
            <rect x={0} y={0} width={1080} height={1920} fill="#000" />
            <rect x={0} y={0} width={at(lit).x + 6} height={1920} fill="#fff" />
          </mask>
        </defs>

        {/* Rocks under the line */}
        <polygon points={`${points} 1080,670 1080,1920 0,1920 0,1290`} fill="url(#rock)" />
        {PATH.slice(1, -1).map((p, i) => (
          <polygon key={i} points={`${p.x - 70},${p.y + 60} ${p.x},${p.y + 10} ${p.x + 80},${p.y + 70} ${p.x + 20},${p.y + 140}`} fill="#1a1c1b" opacity={0.7} />
        ))}

        {/* Progress line: dim base + glowing part already walked */}
        <polyline points={points} fill="none" stroke="#2f3a35" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
        <g mask="url(#lit)" style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }}>
          <polyline points={points} fill="none" stroke={BRAND} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
          {PATH.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={9} fill={BRAND} />
          ))}
        </g>

        {/* Flag */}
        <g opacity={0.45 + 0.55 * flagGlow} style={{ filter: `drop-shadow(0 0 ${14 * flagGlow}px ${BRAND})` }}>
          <rect x={end.x - 40} y={end.y - 170} width={5} height={170} rx={2} fill={BRAND} />
          <path d={`M ${end.x - 35} ${end.y - 170} L ${end.x + 40} ${end.y - 146 + Math.sin(f / 7) * 5} L ${end.x - 35} ${end.y - 122} Z`} fill={BRAND} />
        </g>

        {/* Characters */}
        <Scaled x={y.x} y={y.y}>
          <Figure id="grey" x={y.x} floor={y.y} pose={yPose} facing={1} {...GREY} eyes="brow" mood={f > GREY_STOP ? 'sad' : 'calm'} />
        </Scaled>
        <Scaled x={g.x} y={g.y}>
          <MintGlow>
            <Figure id="green" x={g.x} floor={g.y} pose={gPose} facing={1} {...MINT} eyes="brow" mood="focused" />
          </MintGlow>
        </Scaled>
      </svg>

      <Caption frame={f} from={6} to={GREY_SIT + 20} lines={['Progress', 'is not linear.']} accent />
      <Caption frame={f} from={GREY_SIT + 26} to={OUTRO - 2} lines={['Discipline is', 'staying when it dips.']} accent />
      <Caption frame={f} from={OUTRO + 2} to={9999} lines={['Keep going.']} accent />
      <BrandLogo frame={f} outroAt={OUTRO + 16} site="mindkeep.cloud" />
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
