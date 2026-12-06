import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { A_X, BRAND, BrandLogo, Caption, FLOOR, Finish, Reflection, Room, Sfx, clamp, smooth } from './Dopamine';
import { STAND, mixPose, type Pose } from './Figure';
import { Hero } from './HeroFigure';

// Discipline vs Motivation, 13 s at 60 fps. Grey waits for motivation at the bottom;
// Green just climbs the glowing steps, one at a time, to the flag. Grey finally looks up.
export const DISCIPLINE_FPS = 60;
export const DISCIPLINE_FRAMES = 13 * DISCIPLINE_FPS;

// Timeline in 30 fps units (the scene runs at 60 fps; f = frame / 2 keeps it smooth).
const CLIMB = 96; // first step
const STEP = 22; // frames per step
const STEPS = 6;
const TOP = CLIMB + STEP * STEPS;
const LOOK_UP = TOP + 24;
const OUTRO = TOP + 70;

const STAIR_X = 350; // left edge of the first step
const RUN = 88;
const RISE = 54;
const GREEN_START = 300;

const SAD: Pose = { ...STAND, lean: 12, head: 30, armBack: [2, 6], armFront: [-2, 8] };
const HOPE: Pose = { ...STAND, lean: -4, head: -22, armBack: [6, 10], armFront: [4, 12] };
const PROUD: Pose = { ...STAND, lean: -3, head: -8, armBack: [6, 10], armFront: [150, -20] };

/** Walking/climbing pose for a step phase (0..1 per step). */
function climbPose(phase: number): Pose {
  const s = Math.sin(phase * Math.PI * 2);
  const lift = Math.max(0, Math.sin(phase * Math.PI * 2));
  return {
    lean: 10,
    head: 6,
    armBack: [26 * s, 24],
    armFront: [-26 * s, 24],
    legBack: [-22 * s, -10 - 40 * Math.max(0, -s)],
    legFront: [30 * s + 10, -10 - 50 * lift],
    plant: 0,
  };
}

/** Green's position: x and the floor height under its feet. */
function green(f: number) {
  const t = (f - CLIMB) / STEP;
  if (t < 0) {
    const walk = interpolate(f, [30, CLIMB], [0, 1], { ...clamp, easing: smooth });
    return { x: GREEN_START + (STAIR_X - 40 - GREEN_START) * walk, floor: FLOOR, pose: mixPose(STAND, climbPose(f / STEP), interpolate(f, [30, 40, CLIMB - 8, CLIMB], [0, 1, 1, 1], clamp)), step: 0 };
  }
  const done = Math.min(t, STEPS);
  const k = Math.floor(done);
  const u = done - k;
  const e = smooth(u);
  const hop = Math.sin(u * Math.PI) * 18;
  const x = STAIR_X - 40 + RUN * (k + e) + 20;
  const floor = FLOOR - RISE * (k + e) - hop;
  const climbing = t < STEPS;
  const pose = climbing ? climbPose(u) : mixPose(STAND, PROUD, interpolate(f, [TOP + 6, TOP + 20], [0, 1], { ...clamp, easing: smooth }));
  return { x, floor, pose, step: done };
}

function Stairs({ f }: { f: number }) {
  const lit = (f - CLIMB) / STEP + 0.5;
  return (
    <g>
      {Array.from({ length: STEPS }, (_, i) => {
        const x = STAIR_X + i * RUN;
        const top = FLOOR - RISE * (i + 1);
        const on = interpolate(lit - i, [0, 0.6], [0, 1], clamp);
        return (
          <g key={i}>
            <rect x={x} y={top} width={1080 - x + 40} height={FLOOR - top} fill="#121414" />
            <rect x={x} y={top} width={1080 - x + 40} height={4} fill="#2a2d2c" />
            <rect x={x - 2} y={top - 2} width={RUN + 4} height={5} rx={2} fill={BRAND} opacity={on} style={{ filter: `drop-shadow(0 0 ${10 * on}px ${BRAND})` }} />
            <rect x={x - 2} y={top} width={4} height={RISE} fill={BRAND} opacity={on * 0.7} />
          </g>
        );
      })}
    </g>
  );
}

function Flag({ f }: { f: number }) {
  const x = STAIR_X + STEPS * RUN + 70;
  const y = FLOOR - RISE * STEPS;
  const glow = interpolate(f, [TOP - 10, TOP + 10], [0.35, 1], clamp);
  const wave = Math.sin(f / 7) * 6;
  return (
    <g opacity={0.6 + 0.4 * glow} style={{ filter: `drop-shadow(0 0 ${16 * glow}px ${BRAND})` }}>
      <rect x={x} y={y - 200} width={5} height={200} rx={2} fill={BRAND} />
      <path d={`M ${x + 5} ${y - 200} L ${x + 95} ${y - 172 + wave} L ${x + 5} ${y - 144} Z`} fill={BRAND} />
    </g>
  );
}

export function Discipline({ music = true }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const f = frame / 2; // 30 fps timeline, rendered at 60 fps
  const gr = green(f);
  const look = interpolate(f, [LOOK_UP, LOOK_UP + 20], [0, 1], { ...clamp, easing: smooth });
  const grey = { x: A_X - 20, floor: FLOOR, pose: mixPose({ ...SAD, lean: SAD.lean + Math.sin(f / 16) * 1.5 }, HOPE, look) };
  // Camera follows the climb a little.
  const camY = 0;

  const figures = (
    <>
      <Hero id="grey" x={grey.x} floor={grey.floor} pose={grey.pose} mood="sad" color="#d9dcdb" light="#f4f5f4" dark="#8f9493" />
      <Hero id="green" x={gr.x} floor={gr.floor} pose={gr.pose} color={BRAND} light="#d4ffeb" dark="#3a9c74" glow={0.35} />
    </>
  );

  const sfx = (at: number) => at * 2; // 30 fps units -> 60 fps frames
  return (
    <AbsoluteFill style={{ background: '#0b0c0c' }}>
      {music ? <Sfx name="beat-launch" at={0} volume={0.6} /> : null}
      {Array.from({ length: STEPS }, (_, i) => (
        <Sfx key={i} name="step" at={sfx(CLIMB + i * STEP + STEP * 0.6)} volume={0.7} />
      ))}
      <Sfx name="win" at={sfx(TOP + 6)} volume={0.7} />
      <Sfx name="whoosh" at={sfx(OUTRO - 4)} volume={0.4} />

      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${camY}px)` }}>
        <Room frame={f} lampA={1} lampB={1}>
          <Stairs f={f} />
          <Flag f={f} />
          <Reflection>{figures}</Reflection>
          {figures}
        </Room>
      </div>

      <Caption frame={f} from={8} to={CLIMB + 10} lines={['Motivation', 'waits for the mood.']} />
      <Caption frame={f} from={CLIMB + 16} to={OUTRO} lines={['Discipline', 'takes the next step.']} accent />
      <Caption frame={f} from={OUTRO + 4} to={9999} lines={['Small steps.', 'Every day.']} accent />
      <BrandLogo frame={f} outroAt={OUTRO + 20} site="mindkeep.cloud" />
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
