import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { A_X, B_X, BRAND, BrandLogo, Caption, FLOOR, Finish, Reflection, Room, Sfx, clamp, font, smooth } from './Dopamine';
import { MINT, MintGlow } from './Mint';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';

// Habits grow a little every day, 12 s at 60 fps. Both plant a sprout. Green waters it every
// day and it grows into a big glowing plant; Grey waters once, then scrolls his phone while
// his sprout wilts. A day counter runs on top. Grey finally looks up.
export const HABIT_FPS = 60;
export const HABIT_FRAMES = 12 * HABIT_FPS;

// Timeline in 30 fps units (rendered at 60 fps: f = frame / 2).
const DAY0 = 34;
const DAY30 = 276;
const WATER_EVERY = 20;
const WATERINGS = Array.from({ length: 12 }, (_, i) => 40 + i * WATER_EVERY);
const GREY_WATER = 40;
const PHONE = 70;
const LOOK_UP = 286;
const OUTRO = 300;

const GREY_X = A_X - 40;
const GREEN_X = B_X + 40;
const GREY_POT = GREY_X + 190;
const GREEN_POT = GREEN_X - 190;

const POUR: Pose = { ...STAND, lean: 10, head: 22, armFront: [78, 12], armBack: [10, 14] };
const PHONE_POSE: Pose = { ...STAND, lean: 6, head: 30, armFront: [36, 96], armBack: [30, 100] };
const LOOK: Pose = { ...STAND, lean: -2, head: -12, armFront: [14, 40], armBack: [10, 30] };
const PROUD: Pose = { ...STAND, lean: -3, head: -8, armFront: [150, -20], armBack: [6, 10] };

/** 0..1 "pouring" amount for a watering that starts at `at`. */
const pour = (f: number, at: number) =>
  interpolate(f, [at, at + 5, at + 13, at + 18], [0, 1, 1, 0], { ...clamp, easing: smooth });

function greenPose(f: number): Pose {
  const breathe = Math.sin(f / 14) * 1.2;
  const w = Math.max(0, ...WATERINGS.map((at) => pour(f, at)));
  let p = mixPose(STAND, POUR, w);
  p = mixPose(p, PROUD, interpolate(f, [DAY30 + 8, DAY30 + 22], [0, 1], { ...clamp, easing: smooth }));
  return { ...p, lean: p.lean + breathe };
}

function greyPose(f: number): Pose {
  const breathe = Math.sin(f / 14) * 1.2;
  let p = mixPose(STAND, POUR, pour(f, GREY_WATER));
  p = mixPose(p, PHONE_POSE, interpolate(f, [PHONE, PHONE + 12], [0, 1], { ...clamp, easing: smooth }));
  p = mixPose(p, LOOK, interpolate(f, [LOOK_UP, LOOK_UP + 16], [0, 1], { ...clamp, easing: smooth }));
  return { ...p, lean: p.lean + breathe };
}

/** Watering can held in the front hand; tips when pouring. */
function Can({ hand, facing, tilt }: { hand: { x: number; y: number }; facing: 1 | -1; tilt: number }) {
  return (
    <g transform={`translate(${hand.x} ${hand.y}) scale(${facing} 1) rotate(${30 * tilt})`}>
      <rect x={-10} y={-8} width={62} height={44} rx={10} fill="#c9cdcc" />
      <rect x={-10} y={-8} width={62} height={10} rx={5} fill="#e8ebea" />
      <path d="M 50 4 L 92 -14 L 96 -6 L 52 16 Z" fill="#b5bab9" />
      <path d="M -10 4 C -34 4 -34 30 -10 30" fill="none" stroke="#b5bab9" strokeWidth={7} />
    </g>
  );
}

/** Water drops from the spout to the pot while pouring. */
function Drops({ from, to, amount, f }: { from: { x: number; y: number }; to: { x: number; y: number }; amount: number; f: number }) {
  if (amount < 0.3) return null;
  return (
    <g fill={BRAND} opacity={amount}>
      {Array.from({ length: 6 }, (_, i) => {
        const t = ((f * 0.9 + i * 0.17 * 10) % 10) / 10;
        return <ellipse key={i} cx={from.x + (to.x - from.x) * t} cy={from.y + (to.y - from.y) * t * t} rx={4} ry={7} opacity={0.8} />;
      })}
    </g>
  );
}

/** A plant on a pot: `grow` 0..1 sets height and leaves, `wilt` 0..1 droops and greys it. */
function Plant({ x, grow, wilt, glow }: { x: number; grow: number; wilt: number; glow: number }) {
  const h = 26 + 300 * grow;
  const droop = wilt * 70;
  const top = { x: x + droop * 0.9, y: FLOOR - 80 - h + droop * 0.8 };
  const stem = `M ${x} ${FLOOR - 80} C ${x} ${FLOOR - 80 - h * 0.5}, ${x + droop * 0.4} ${top.y - droop * 0.3}, ${top.x} ${top.y}`;
  const color = wilt > 0 ? `rgb(${Math.round(120 + 30 * (1 - wilt))},${Math.round(200 - 95 * wilt)},${Math.round(160 - 70 * wilt)})` : BRAND;
  const leaves = Math.max(1, Math.round(2 + grow * 8));
  return (
    <g>
      {/* pot */}
      <path d={`M ${x - 52} ${FLOOR - 82} L ${x + 52} ${FLOOR - 82} L ${x + 40} ${FLOOR} L ${x - 40} ${FLOOR} Z`} fill="#2a2d2c" />
      <rect x={x - 58} y={FLOOR - 92} width={116} height={14} rx={6} fill="#3a3e3d" />
      <g style={{ filter: glow ? `drop-shadow(0 0 ${18 * glow}px ${BRAND})` : undefined }}>
        <path d={stem} fill="none" stroke={color} strokeWidth={8 + 6 * grow} strokeLinecap="round" />
        {Array.from({ length: leaves }, (_, i) => {
          const t = (i + 1) / (leaves + 1);
          const ly = FLOOR - 80 - h * t + droop * t * t * 0.8;
          const lx = x + droop * t * t * 0.9;
          const side = i % 2 ? 1 : -1;
          const size = (22 + 34 * grow) * (1 - t * 0.35);
          const rot = side * (40 + 40 * wilt) + wilt * 40;
          return <ellipse key={i} cx={lx + side * size * 0.6} cy={ly} rx={size} ry={size * 0.42} fill={color} transform={`rotate(${rot} ${lx} ${ly})`} />;
        })}
        <ellipse cx={top.x} cy={top.y} rx={10 + 14 * grow} ry={8 + 10 * grow} fill={color} />
      </g>
    </g>
  );
}

export function Habit({ music = true }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const f = frame / 2;
  const day = Math.round(interpolate(f, [DAY0, DAY30], [1, 30], clamp));
  const progress = interpolate(f, [DAY0, DAY30], [0, 1], clamp);

  const gp = greenPose(f);
  const yp = greyPose(f);
  const gGeo = figureGeometry(GREEN_X, FLOOR, gp, -1);
  const yGeo = figureGeometry(GREY_X, FLOOR, yp, 1);
  const gPour = Math.max(0, ...WATERINGS.map((at) => pour(f, at)));
  const yPour = pour(f, GREY_WATER);
  const canOut = 1 - interpolate(f, [PHONE - 6, PHONE], [0, 1], clamp);

  // Green's plant grows a step with each watering; Grey's sprout wilts from day ~5.
  const waters = WATERINGS.filter((at) => f >= at + 14).length;
  const greenGrow = interpolate(waters + (f >= WATERINGS[0] ? 0 : 0), [0, 12], [0.05, 1], clamp);
  const greyGrow = interpolate(f, [GREY_WATER + 10, GREY_WATER + 30], [0.05, 0.14], clamp);
  const greyWilt = interpolate(f, [90, 220], [0, 1], { ...clamp, easing: smooth });
  const greenGlow = interpolate(f, [DAY30, DAY30 + 20], [0.4, 1], clamp);

  const figures = (
    <>
      <Plant x={GREY_POT} grow={greyGrow} wilt={greyWilt} glow={0} />
      <Plant x={GREEN_POT} grow={greenGrow} wilt={0} glow={greenGlow} />
      <Figure id="grey" x={GREY_X} floor={FLOOR} pose={yp} facing={1} color="#d9dcdb" light="#f4f5f4" dark="#8f9493" outline="#4a4f4e" eyes="brow" mood={f > PHONE && f < LOOK_UP ? 'calm' : 'sad'}>
        {f > PHONE - 4 ? (
          <rect x={yGeo.armFront.hand.x - 8} y={yGeo.armFront.hand.y - 40} width={34} height={58} rx={6} fill="#1b1d1c" stroke="#5b605f" strokeWidth={2} />
        ) : null}
      </Figure>
      {canOut > 0 ? <g opacity={canOut}><Can hand={yGeo.armFront.hand} facing={1} tilt={yPour} /></g> : null}
      <MintGlow><Figure id="green" x={GREEN_X} floor={FLOOR} pose={gp} facing={-1} {...MINT} eyes="brow" mood="focused" /></MintGlow>
      {f < DAY30 + 6 ? <Can hand={gGeo.armFront.hand} facing={-1} tilt={gPour} /> : null}
    </>
  );

  const sfx = (at: number) => Math.round(at * 2);
  return (
    <AbsoluteFill style={{ background: '#0b0c0c' }}>
      {music ? <Sfx name="beat-water" at={0} volume={0.55} /> : null}
      <Sfx name="drop" at={sfx(GREY_WATER + 5)} volume={0.5} />
      {WATERINGS.map((at) => (
        <Sfx key={at} name="drop" at={sfx(at + 5)} volume={0.45} />
      ))}
      <Sfx name="buzz" at={sfx(PHONE + 4)} volume={0.3} />
      <Sfx name="win" at={sfx(DAY30 + 8)} volume={0.6} />

      <Room frame={f} lampA={1 - 0.55 * greyWilt} lampB={1}>
        <Reflection>{figures}</Reflection>
        {figures}
        {gPour > 0.3 ? (
          <Drops from={{ x: gGeo.armFront.hand.x - 90, y: gGeo.armFront.hand.y - 10 }} to={{ x: GREEN_POT, y: FLOOR - 90 - 300 * greenGrow * 0.2 }} amount={gPour} f={f} />
        ) : null}
        {yPour > 0.3 ? <Drops from={{ x: yGeo.armFront.hand.x + 90, y: yGeo.armFront.hand.y - 10 }} to={{ x: GREY_POT, y: FLOOR - 92 }} amount={yPour} f={f} /> : null}
      </Room>

      {/* Day counter */}
      <div style={{ position: 'absolute', top: 470, width: '100%', textAlign: 'center', fontFamily: font, opacity: interpolate(f, [DAY0 - 10, DAY0], [0, 1], clamp) * interpolate(f, [OUTRO, OUTRO + 12], [1, 0.35], clamp) }}>
        <div style={{ fontSize: 26, fontWeight: 300, letterSpacing: '0.4em', paddingLeft: '0.4em', color: '#8d918f' }}>DAY</div>
        <div style={{ fontSize: 92, fontWeight: 200, color: progress >= 1 ? BRAND : '#f3f1ec', lineHeight: 1 }}>{day}</div>
        <div style={{ margin: '14px auto 0', width: 300, height: 4, borderRadius: 2, background: '#2a2d2c' }}>
          <div style={{ width: `${progress * 100}%`, height: '100%', borderRadius: 2, background: BRAND, boxShadow: `0 0 12px ${BRAND}` }} />
        </div>
      </div>

      <Caption frame={f} from={6} to={150} lines={["Habits don't grow", 'overnight.']} />
      <Caption frame={f} from={156} to={OUTRO - 2} lines={['They grow', 'a little every day.']} accent />
      <Caption frame={f} from={OUTRO + 2} to={9999} lines={['Show up.', 'Every day.']} accent />
      <BrandLogo frame={f} outroAt={OUTRO + 16} site="mindkeep.cloud" />
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
