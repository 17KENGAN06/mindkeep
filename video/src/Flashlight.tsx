import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { loadFont as loadSora } from '@remotion/google-fonts/Sora';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BRAND, Finish, Sfx, clamp, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { GREY, MINT, MintGlow } from './Mint';
import { display } from './GlassUI';

// "The Flashlight", 19 s at 60 fps. Total darkness. A small flashlight lights only the next
// stone. He is scared of not seeing the road, but each step lights the next one and leaves a
// mint trail. At the end the camera flies up: the steps became a long road over the hills.
// Story timing in 30 fps units (f = frame / 2).

const { fontFamily: sora } = loadSora('normal', { weights: ['400', '500', '600'], subsets: ['latin'] });
const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

export const FLASH_FPS = 60;
export const FLASH_FRAMES = 19 * FLASH_FPS;

type Pt = { x: number; y: number };

// ---------------------------------------------------------------- timeline
// Hook: black -> click, the beam flares into the lens -> it sweeps up the dark mountain ->
// catches the goal far above -> whip-zoom to the summit -> whip back down to the two of them.
const CLICK = 6; // flashlight turns on, pointing at the camera
const SWEEP = [12, 32] as const; // beam swings up towards the summit
const GOAL = [30, 66] as const; // the goal glints when the beam finds it
const WHIP_UP = [32, 44] as const; // fast zoom to the summit
const WHIP_DOWN = [62, 78] as const; // fast zoom back down
const CRANE = [62, 84] as const; // (kept for the other one's phone glow timing)
const DOUBT = [98, 150] as const; // "I can't see the whole road."
const WAIT = [128, 186] as const; // other: "I'll start when I see it all."
const FIRST = [156, 176] as const; // hesitant first step
const NOTE = [196, 276] as const; // glass note
const WALK_END = 430;
const LAPSE = [430, 520] as const; // time-lapse while the camera flies up
const END = 570;

// ---------------------------------------------------------------- path (world px)
const GROUND = 1400;
const SCALE = 0.62;
const STONE = 110; // spacing between stones
const STONES = 76;
const FLAT = 12; // stones before the switchbacks
const LEG = 11; // stones per switchback leg
const ROAD: Pt[] = (() => {
  const pts: Pt[] = [];
  for (let i = 0; i < STONES + 2; i++) {
    if (i <= FLAT) {
      pts.push({ x: i * STONE, y: GROUND - i * 14 - 50 * Math.sin(i * 0.2) });
    } else {
      const prev = pts[i - 1]!;
      const leg = Math.floor((i - FLAT - 1) / LEG);
      const dir = leg % 2 === 0 ? 1 : -1;
      pts.push({ x: prev.x + dir * 100, y: prev.y - 34 });
    }
  }
  return pts;
})();
const stoneX = (i: number) => ROAD[Math.max(0, Math.min(ROAD.length - 1, i))]!.x;
const stoneY = (i: number) => ROAD[Math.max(0, Math.min(ROAD.length - 1, i))]!.y;
const MOUNT_TOP = ROAD[STONES]!.y - 700;
const BEACON: Pt = { x: ROAD[FLAT]!.x + (LEG * 100) / 2, y: ROAD[STONES]!.y - 640 };
/** Walking direction on stone i. */
const facingAt = (s: number): 1 | -1 => (stoneX(Math.floor(s) + 1) >= stoneX(Math.floor(s)) ? 1 : -1);
const FIG_LIFT = 16 + 10; // limb radius + stone thickness

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (f: number, a: number, b: number) => smooth(Math.max(0, Math.min(1, (f - a) / (b - a))));

/** Stone index he is on (fractional while stepping). */
function progress(f: number) {
  if (f < FIRST[0]) return 0;
  if (f < FIRST[1]) return ease(f, FIRST[0], FIRST[1]);
  if (f < WALK_END) return 1 + ((f - FIRST[1]) / (WALK_END - FIRST[1])) * 21;
  if (f < LAPSE[1]) return 22 + Math.pow((f - LAPSE[0]) / (LAPSE[1] - LAPSE[0]), 1.6) * 44;
  return 66 + (f - LAPSE[1]) * 0.08;
}

function along(s: number): Pt {
  const i = Math.floor(s);
  const t = s - i;
  const up = t < 0.5 ? 0 : smooth((t - 0.5) / 0.5);
  return { x: lerp(stoneX(i), stoneX(i + 1), t), y: lerp(stoneY(i), stoneY(i + 1), up) };
}

// ---------------------------------------------------------------- poses
const STRIDE = 20;
const HOLD_LIGHT: Pose = { ...STAND, lean: 4, head: 14, armFront: [70, -6], armBack: [8, 14] };
const AIM_UP: Pose = { ...STAND, lean: -8, head: -26, armFront: [150, -8], armBack: [10, 16] };
const SCARED: Pose = { ...HOLD_LIGHT, lean: -4, head: 2, legFront: [6, 0], legBack: [-6, 0] };

function heroPose(f: number, s: number): Pose {
  let pose = mixPose(STAND, SCARED, ease(f, CLICK, CLICK + 10));
  pose = mixPose(pose, AIM_UP, ease(f, SWEEP[0], SWEEP[1]) * (1 - ease(f, WHIP_DOWN[0], WHIP_DOWN[1] + 10)));
  const walking = f > FIRST[0];
  if (walking) {
    const ph = s * Math.PI;
    const sn = Math.sin(ph);
    const cs = Math.cos(ph);
    const ramp = ease(f, FIRST[0], FIRST[0] + 6);
    pose = mixPose(pose, {
      ...HOLD_LIGHT,
      lean: 6,
      legFront: [STRIDE * sn, -34 * Math.pow(Math.max(0, cs), 1.5)],
      legBack: [-STRIDE * sn, -34 * Math.pow(Math.max(0, -cs), 1.5)],
      armBack: [-14 * sn, 12],
      plant: 0,
    }, ramp);
  }
  return pose;
}

const OTHER_X = -230;
const PHONE_STAND: Pose = { ...STAND, lean: 10, head: 30, armFront: [40, 70], armBack: [30, 76] };
const SLUMP_STAND: Pose = { ...PHONE_STAND, lean: 16, head: 40 };
/** Small things on each stone, shown for a moment when it lights up. */
const TASKS = ['10 push-ups', 'Walk 15 min', 'Drink water', 'Read 5 pages', 'No sugar today', 'Sleep at 23:00', 'Stretch 5 min', 'Plan tomorrow'];
/** Moment stone i lights up (normal walk only). */
const litAt = (i: number) => FIRST[1] + ((i - 1) * (WALK_END - FIRST[1])) / 21;

const scaled = (x: number, floor: number, p: Pt): Pt => ({ x: x + (p.x - x) * SCALE, y: floor + (p.y - floor) * SCALE });

// ---------------------------------------------------------------- text
function Float({ f, at, life, pos, children }: { f: number; at: number; life: number; pos: Pt; children: React.ReactNode }) {
  const t = f - at;
  if (t < 0 || t > life) return null;
  const inn = interpolate(t, [0, 12], [0, 1], { ...clamp, easing: smooth });
  const out = interpolate(t, [life - 14, life], [1, 0], clamp);
  const w = 420;
  return (
    <div style={{ position: 'absolute', left: Math.max(30, Math.min(1080 - w - 30, pos.x - w / 2)), top: pos.y - t * 0.6, width: w, textAlign: 'center', opacity: inn * out, filter: `blur(${(1 - inn) * 6}px)` }}>
      <div style={{ display: 'inline-block', padding: '16px 24px', borderRadius: 20, background: 'rgba(16,22,32,0.38)', border: '1px solid rgba(220,230,245,0.14)', backdropFilter: 'blur(10px)', fontFamily: display, fontWeight: 500, fontSize: 32, color: '#e8ecf2', whiteSpace: 'nowrap' }}>
        {children}
      </div>
    </div>
  );
}

function GlassNote({ f }: { f: number }) {
  const inn = interpolate(f, [NOTE[0], NOTE[0] + 14], [0, 1], { ...clamp, easing: smooth });
  const out = interpolate(f, [NOTE[1] - 12, NOTE[1]], [1, 0], { ...clamp, easing: smooth });
  const o = inn * out;
  if (o <= 0) return null;
  return (
    <div style={{ position: 'absolute', top: 420, width: '100%', display: 'flex', justifyContent: 'center' }}>
      <div
        style={{
          opacity: o,
          transform: `translateY(${(1 - inn) * 12}px) scale(${0.97 + 0.03 * inn})`,
          filter: `blur(${(1 - inn) * 6}px)`,
          padding: '26px 40px',
          borderRadius: 26,
          background: 'linear-gradient(160deg, rgba(255,255,255,0.1), rgba(255,255,255,0.025))',
          border: '1px solid rgba(255,255,255,0.18)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 24px 60px rgba(0,0,0,0.35)',
          backdropFilter: 'blur(12px)',
          textAlign: 'center',
          fontFamily: sora,
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 500, color: 'rgba(255,255,255,0.92)' }}>You don't need to see</div>
        <div style={{ fontSize: 34, fontWeight: 500, color: 'rgba(255,255,255,0.92)', marginTop: 4 }}>the whole road.</div>
        <div style={{ fontSize: 22, fontWeight: 300, color: 'rgba(255,255,255,0.6)', marginTop: 10 }}>Just the next step.</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- world
function Backdrop({ f }: { f: number }) {
  return (
    <g>
      <rect x={-3000} y={-4000} width={14000} height={9000} fill="#03050a" />
      {Array.from({ length: 220 }, (_, i) => (
        <circle key={i} cx={-2500 + rand(i) * 12000} cy={-3000 + rand(i + 99) * 3600} r={1 + rand(i + 7) * 2.2} fill="#fff" opacity={0.15 + 0.35 * Math.abs(Math.sin(f / 20 + i))} />
      ))}
      {/* far mountains */}
      <path d={`M -3000 ${GROUND - 500} L -1200 ${GROUND - 1500} L 400 ${GROUND - 900} L 2200 ${GROUND - 2400} L 3800 ${GROUND - 1700} L 5600 ${GROUND - 3200} L 7400 ${GROUND - 2300} L 9200 ${GROUND - 3000} L 11000 ${GROUND - 2200} L 11000 5000 L -3000 5000 Z`} fill="#0a1320" />
      {/* the hill the road runs over */}
      <Mountain />
      <rect x={-3000} y={GROUND + 18} width={20000} height={6000} fill="#0b141b" />
    </g>
  );
}

/** Large mountain centred on the switchbacks; peak well above the top of the road. */
function Mountain() {
  const cx = stoneX(FLAT) + (LEG * 100) / 2;
  const top = MOUNT_TOP;
  const baseL = cx - 2800;
  const baseR = cx + 2800;
  const foot = GROUND + 60;
  const shape = `M ${baseL} ${foot} C ${cx - 1500} ${foot - 200} ${cx - 700} ${top + 700} ${cx - 120} ${top + 60} Q ${cx} ${top - 20} ${cx + 120} ${top + 60} C ${cx + 700} ${top + 700} ${cx + 1500} ${foot - 200} ${baseR} ${foot} Z`;
  return (
    <g>
      <path d={shape} fill="#0e1922" />
      {/* lit face on the right */}
      <path d={`M ${cx} ${top + 10} Q ${cx + 120} ${top + 60} ${cx + 200} ${top + 160} C ${cx + 700} ${top + 700} ${cx + 1500} ${foot - 200} ${baseR} ${foot} L ${cx + 300} ${foot} Z`} fill="#132230" />
      {/* soft rim along the ridge */}
      <path d={`M ${cx - 700} ${top + 700} C ${cx - 400} ${top + 300} ${cx - 200} ${top + 80} ${cx} ${top + 10} Q ${cx + 120} ${top + 60} ${cx + 400} ${top + 360}`} fill="none" stroke="#9fb8d6" strokeOpacity={0.12} strokeWidth={8} />
    </g>
  );
}

function Stone({ i, lit, trail }: { i: number; lit: number; trail: number }) {
  const x = stoneX(i);
  const y = stoneY(i);
  return (
    <g>
      <rect x={x - 42} y={y} width={84} height={14} rx={6} fill="#3a4658" opacity={Math.max(lit, trail > 0 ? 1 : 0)} />
      {lit > 0 && trail === 0 ? <rect x={x - 42} y={y} width={84} height={4} rx={2} fill="#fff6e0" opacity={0.6 * lit} /> : null}
      {trail > 0 ? (
        <>
          <rect x={x - 42} y={y} width={84} height={5} rx={3} fill={BRAND} opacity={0.9 * trail} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
          <ellipse cx={x} cy={y + 8} rx={70} ry={16} fill={BRAND} opacity={0.18 * trail} style={{ filter: 'blur(8px)' }} />
        </>
      ) : null}
    </g>
  );
}

// ---------------------------------------------------------------- composition
export function Flashlight() {
  const frame = useCurrentFrame();
  const f = frame / 2;
  const s = progress(f);
  const pos = along(s);
  const floor = pos.y - FIG_LIFT + 16;
  const pose = heroPose(f, s);
  const on = ease(f, CLICK, CLICK + 2) * (f < CLICK + 5 ? (Math.sin(f * 9) > -0.3 ? 1 : 0.25) : 1);
  const tint = ease(s, 3, 20);
  const next = Math.floor(s) + 1;

  // flashlight in the front hand, beam down to the next stone
  const facing = facingAt(s);
  const g = figureGeometry(pos.x, floor, pose, facing).armFront;
  const hand = scaled(pos.x, floor, g.hand);
  const stoneTarget = { x: stoneX(next), y: stoneY(next) };
  const aim = ease(f, SWEEP[0], SWEEP[1]);
  const back = ease(f, WHIP_DOWN[0], WHIP_DOWN[1] + 10);
  const sweepTarget = { x: lerp(pos.x + 300, BEACON.x, aim), y: lerp(pos.y - 200, BEACON.y, aim) };
  const target = { x: lerp(sweepTarget.x, stoneTarget.x, back), y: lerp(sweepTarget.y, stoneTarget.y, back) };

  // camera: close on the feet -> follow -> fly up and back to reveal the road
  const follow = { x: pos.x + 160 * facingAt(s), y: pos.y - 260, z: 1.15 };
  const hook = { x: pos.x + 80, y: pos.y - 120, z: 1.7 };
  const last = Math.min(66, Math.floor(progress(LAPSE[1])));
  const xs = Array.from({ length: last + 1 }, (_, i) => stoneX(i));
  const ys = Array.from({ length: last + 1 }, (_, i) => stoneY(i));
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(MOUNT_TOP, ...ys), maxY = Math.max(...ys);
  const wide = {
    x: (minX + maxX) / 2,
    y: (minY + maxY) / 2 - 80,
    z: Math.min(900 / (maxX - minX + 200), 1300 / (maxY - minY + 300)),
  };
  const t1 = ease(f, WHIP_DOWN[1], FIRST[0]);
  const t2 = ease(f, LAPSE[0], LAPSE[1] + 20);
  const close = { x: pos.x + 30, y: pos.y - 230, z: 2.3 };
  const summit = { x: BEACON.x, y: BEACON.y + 60, z: 0.95 + 0.12 * ease(f, WHIP_UP[1], WHIP_DOWN[0]) };
  const base = { x: (pos.x + OTHER_X) / 2, y: pos.y - 200, z: 1.25 };
  const whip = (k: number) => Math.pow(k, 3) / (Math.pow(k, 3) + Math.pow(1 - k, 3)); // sharp in-out
  const up = whip(Math.max(0, Math.min(1, (f - WHIP_UP[0]) / (WHIP_UP[1] - WHIP_UP[0]))));
  const down = whip(Math.max(0, Math.min(1, (f - WHIP_DOWN[0]) / (WHIP_DOWN[1] - WHIP_DOWN[0]))));
  const mixCam = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, k: number) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: a.z * Math.pow(b.z / a.z, k) });
  const tc = down;
  const start = mixCam(mixCam(close, summit, up), base, down);
  // slow push-in on the note, then the follow cam takes over
  const followZ = follow.z * (1 + 0.08 * ease(f, NOTE[0], NOTE[1]) * (1 - ease(f, NOTE[1], NOTE[1] + 20)));
  let cam = { x: lerp(start.x, follow.x, t1), y: lerp(start.y, follow.y, t1), z: lerp(start.z, followZ, t1) };
  cam = { x: lerp(cam.x, wide.x, t2), y: lerp(cam.y, wide.y, t2), z: cam.z * Math.pow(wide.z / cam.z, t2) };
  cam.x += Math.sin(f / 37) * 6;
  cam.y += Math.sin(f / 29) * 5;

  const whipShake = f >= WHIP_DOWN[1] && f < WHIP_DOWN[1] + 8 ? Math.sin(f * 5) * (8 - (f - WHIP_DOWN[1])) * 0.5 : 0;
  cam.y += whipShake;
  const roll = -3 * up * (1 - down) + 0.8 * Math.sin(f / 41) * ease(f, FIRST[0], LAPSE[0]) * (1 - t2);
  const beacon = Math.max(
    ease(f, GOAL[0], GOAL[0] + 4) * (1 - ease(f, GOAL[1] - 8, GOAL[1])) * (0.8 + 0.2 * Math.sin(f * 1.7)),
    ease(f, LAPSE[1] - 10, LAPSE[1] + 20),
  );
  const day = Math.max(1, Math.round(1 + Math.max(0, s - 1) * 1.36));
  const other = mixPose(PHONE_STAND, { ...SLUMP_STAND, head: SLUMP_STAND.head + 2 * Math.sin(f / 16) }, ease(f, WAIT[1], WAIT[1] + 60));
  const otherFloor = stoneY(0) - FIG_LIFT + 16;
  const otherHand = scaled(OTHER_X, otherFloor, figureGeometry(OTHER_X, otherFloor, other, 1).armFront.hand);

  // darkness: almost total, lifts a little for the final reveal
  const dark = 0.96 - 0.62 * ease(f, LAPSE[0] + 10, END - 30);
  const beamOn = on * (1 - ease(f, LAPSE[1], END) * 0.4);
  const passed = Math.floor(s);

  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Sfx name="whoosh" at={SWEEP[0] * 2} volume={0.25} />
      <Sfx name="pad" at={GOAL[0] * 2} volume={0.45} />
      <Sfx name="whoosh" at={WHIP_UP[0] * 2} volume={0.4} />
      <Sfx name="whoosh" at={WHIP_DOWN[0] * 2} volume={0.4} />
      <Sfx name="thump" at={WHIP_DOWN[1] * 2} volume={0.35} />
      <Sfx name="lamp" at={CLICK * 2} volume={0.7} />
      {Array.from({ length: 22 }, (_, k) => (
        <Sfx key={k} name="step" at={Math.round((FIRST[1] + (k * (WALK_END - FIRST[1])) / 21) * 2)} volume={0.35} />
      ))}
      <Sfx name="whoosh" at={LAPSE[0] * 2} volume={0.4} />
      <Sfx name="win" at={LAPSE[1] * 2} volume={0.5} />

      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <radialGradient id="fl-beam" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor="#000" />
            <stop offset="100%" stopColor="#fff" />
          </radialGradient>
          <linearGradient id="fl-cone" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="#fff6e0" stopOpacity={0.35} />
            <stop offset="100%" stopColor="#fff6e0" stopOpacity={0.05} />
          </linearGradient>
          <mask id="fl-dark">
            <rect x={-20000} y={-20000} width={40000} height={40000} fill="#fff" />
            {beamOn > 0 ? (
              <>
                <ellipse cx={target.x} cy={target.y} rx={120} ry={70} fill="url(#fl-beam)" opacity={beamOn} />
                <ellipse cx={pos.x} cy={pos.y - 80} rx={150} ry={170} fill="url(#fl-beam)" opacity={0.75 * beamOn} />
              </>
            ) : null}
            <ellipse cx={otherHand.x} cy={otherHand.y - 40} rx={110} ry={130} fill="url(#fl-beam)" opacity={0.55 * ease(f, CRANE[0], CRANE[1])} />
          </mask>
        </defs>
        <g transform={`translate(540 960) rotate(${roll}) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`}>
          <Backdrop f={f} />
          {/* stones ahead exist in the dark; only lit ones are visible */}
          {Array.from({ length: STONES }, (_, i) => (
            <Stone key={i} i={i} lit={i === next ? beamOn : 0} trail={i <= passed ? ease(f, 0, 1) * (i < passed || s >= i ? 1 : 0) : 0} />
          ))}
          {/* the one who waits: seen only in his phone light, never moves */}
          <g transform={`translate(${OTHER_X} ${otherFloor}) scale(${SCALE}) translate(${-OTHER_X} ${-otherFloor})`}>
            <Figure id="fl-other" x={OTHER_X} floor={otherFloor} pose={other} facing={1} {...GREY} eyes="brow" mood="sad" />
          </g>
          {/* darkness */}
          <rect x={-20000} y={-20000} width={40000} height={40000} fill="#000" opacity={dark} mask="url(#fl-dark)" />
          {/* glowing trail stays visible above the darkness */}
          {cam.z < 0.8 ? (
            <polyline
              points={Array.from({ length: passed + 1 }, (_, i) => `${stoneX(i)},${stoneY(i)}`).join(' ')}
              fill="none"
              stroke={BRAND}
              strokeWidth={10 / cam.z * 0.4}
              strokeLinecap="round"
              opacity={0.55 * ease(cam.z, 0.8, 0.3)}
              style={{ filter: `drop-shadow(0 0 ${18 / cam.z}px ${BRAND})` }}
            />
          ) : null}
          {Array.from({ length: passed + 1 }, (_, i) => (
            <g key={`t${i}`}>
              <rect x={stoneX(i) - 42} y={stoneY(i)} width={84} height={5} rx={3} fill={BRAND} opacity={0.85} style={{ filter: `drop-shadow(0 0 ${cam.z < 0.5 ? 24 : 10}px ${BRAND})` }} />
              {cam.z < 0.6 ? <circle cx={stoneX(i)} cy={stoneY(i)} r={40} fill={BRAND} opacity={0.25} style={{ filter: 'blur(14px)' }} /> : null}
            </g>
          ))}
          {/* beam cone */}
          {beamOn > 0 ? (
            <polygon
              points={`${hand.x},${hand.y} ${target.x - 60},${target.y + 4} ${target.x + 60},${target.y + 4}`}
              fill="url(#fl-cone)"
              opacity={beamOn}
              style={{ filter: 'blur(4px)' }}
            />
          ) : null}
          {/* his phone (drawn above the darkness) */}
          <g>
            <ellipse cx={otherHand.x} cy={otherHand.y - 26} rx={60} ry={44} fill="#9fc4ff" opacity={0.14 + 0.04 * Math.sin(f / 5)} style={{ filter: 'blur(12px)' }} />
            <rect x={otherHand.x - 8} y={otherHand.y - 30} width={20} height={34} rx={4} fill="#0d1118" stroke="#9fc4ff" strokeOpacity={0.5} strokeWidth={1.5} />
            <rect x={otherHand.x - 5} y={otherHand.y - 26} width={14} height={24} rx={2} fill="#9fc4ff" opacity={0.6 + 0.15 * Math.sin(f / 3)} />
          </g>
          {/* the goal on the summit */}
          {beacon > 0 ? (
            <g opacity={beacon}>
              <circle cx={BEACON.x} cy={BEACON.y} r={260} fill={BRAND} opacity={0.12} style={{ filter: 'blur(60px)' }} />
              <circle cx={BEACON.x} cy={BEACON.y} r={70} fill={BRAND} opacity={0.35} style={{ filter: 'blur(20px)' }} />
              <circle cx={BEACON.x} cy={BEACON.y} r={18} fill="#f3fcf7" />
              <rect x={BEACON.x - 220} y={BEACON.y - 1.5} width={440} height={3} fill="#f3fcf7" opacity={0.35} style={{ filter: 'blur(1px)' }} />
              <rect x={BEACON.x - 1.5} y={BEACON.y - 140} width={3} height={280} fill="#f3fcf7" opacity={0.25} style={{ filter: 'blur(1px)' }} />
            </g>
          ) : null}
          {/* dust drifting in the beam */}
          {beamOn > 0
            ? Array.from({ length: 18 }, (_, k) => {
                const u = (rand(k + 3) + f * (0.004 + rand(k) * 0.006)) % 1;
                const bx = lerp(hand.x, target.x + (rand(k + 9) - 0.5) * 110, u);
                const by = lerp(hand.y, target.y, u) + Math.sin(f / 9 + k) * 6;
                return <circle key={k} cx={bx} cy={by} r={1.4} fill="#fff6e0" opacity={0.55 * beamOn * Math.sin(u * Math.PI)} />;
              })
            : null}
          {/* what each step was: shown for a moment above the stone */}
          {Array.from({ length: 21 }, (_, k) => {
            const i = k + 1;
            const t = f - litAt(i);
            if (t < 0 || t > 12) return null;
            const o = Math.min(1, t / 3) * Math.min(1, (12 - t) / 4);
            return (
              <text key={i} x={stoneX(i)} y={stoneY(i) + 46 + t * 0.4} textAnchor="middle" fill="#f3fcf7" opacity={0.85 * o} fontSize={22} fontFamily={sora} fontWeight={500}>
                {TASKS[k % TASKS.length]}
              </text>
            );
          })}
          {/* hero */}
          <g transform={`translate(${pos.x} ${floor}) scale(${SCALE}) translate(${-pos.x} ${-floor})`}>
            <g opacity={1 - tint}>
              <Figure id="fl-grey" x={pos.x} floor={floor} pose={pose} facing={facing} {...GREY} eyes="brow" mood={f < FIRST[0] ? 'sad' : 'focused'} />
            </g>
            {tint > 0 ? (
              <g opacity={tint}>
                <MintGlow power={1.4}>
                  <Figure id="fl-mint" x={pos.x} floor={floor} pose={pose} facing={facing} {...MINT} eyes="brow" mood="focused" />
                </MintGlow>
              </g>
            ) : null}
          </g>
          {/* flashlight body + bulb */}
          <g transform={`translate(${hand.x} ${hand.y}) rotate(${(Math.atan2(target.y - hand.y, target.x - hand.x) * 180) / Math.PI})`}>
            <rect x={-6} y={-6} width={30} height={12} rx={4} fill="#2d3440" stroke="#59606c" strokeWidth={1.5} />
            <circle cx={26} cy={0} r={6} fill="#fff6e0" opacity={0.3 + 0.7 * beamOn} style={{ filter: 'drop-shadow(0 0 8px #fff6e0)' }} />
          </g>
        </g>
      </svg>

      <Float f={f} at={DOUBT[0]} life={DOUBT[1] - DOUBT[0]} pos={{ x: 540, y: 380 }}>
        I can't see the whole road.
      </Float>
      {/* lens flare: the beam hits the camera right after the click */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: 'radial-gradient(circle at 62% 47%, rgba(255,246,224,0.95) 0%, rgba(255,246,224,0.35) 12%, rgba(255,246,224,0) 45%)',
          opacity: on * (1 - ease(f, CLICK + 3, SWEEP[0] + 6)),
        }}
      />
      <Float f={f} at={GOAL[0] + 4} life={GOAL[1] - GOAL[0] - 2} pos={{ x: 540, y: 1180 }}>
        The goal.
      </Float>
      <Float f={f} at={WAIT[0]} life={WAIT[1] - WAIT[0]} pos={{ x: 400, y: 1100 }}>
        I'll start when I see it all.
      </Float>
      <GlassNote f={f} />
      {/* day counter while he walks */}
      <div
        style={{
          position: 'absolute',
          top: 200,
          width: '100%',
          textAlign: 'center',
          fontFamily: mono,
          fontWeight: 700,
          fontSize: 22,
          letterSpacing: '0.4em',
          paddingLeft: '0.4em',
          color: '#e9ece9',
          opacity: 0.55 * ease(f, FIRST[1], FIRST[1] + 12) * (1 - ease(f, LAPSE[1], END - 20)),
        }}
      >
        DAY {day}
      </div>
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
          opacity: (0.5 + 0.3 * ease(f, END - 60, END - 30)) * ease(f, 40, 60),
        }}
      >
        MINDKEEP
      </div>
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
