import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { loadFont as loadSora } from '@remotion/google-fonts/Sora';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import { BRAND, Finish, Sfx, clamp, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { GREY, MINT, MintGlow } from './Mint';
import { display } from './GlassUI';

// "The Comfort Zone", 19 s at 60 fps — two people in identical glass boxes; one acts, one stays.
// Story timing below is in 30 fps units (f = frame / 2).

const { fontFamily: sora } = loadSora('normal', { weights: ['400', '600', '700'], subsets: ['latin'] });
const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

export const COMFORT_FPS = 60;
export const COMFORT_FRAMES = 19 * COMFORT_FPS;

type Pt = { x: number; y: number };
type Proj = (p: Pt) => Pt;

// ---------------------------------------------------------------- timeline (30 fps units)
// Two people, two identical glass boxes. Days fly by and the boxes shrink. A mint door lights
// up. Both get the same reminder: "One small step". Right ticks it — his glass cracks, he walks
// out and turns mint. Left swipes it away ("Tomorrow.") and stays in an ever tighter box.
const DAYS = [72, 200] as const; // days fly by, ceilings come down
const BUMP = 196; // right's head hits the ceiling
const LOOK = [200, 220] as const; // ...he looks up at it
const DOOR_ON = [214, 244] as const; // and a door lights up
const TASK = 248; // reminder pops up on both phones
/** Right ticks "One small step" five days in a row; every day adds a crack. */
const TICKS = [256, 266, 276, 286, 296] as const;
const TICK = TICKS[0];
const SWIPE = 264; // left swipes the reminder away
const RISE = [302, 324] as const;
const SHATTER = 326;
const WALK = [334, 400] as const;
const TINT = [340, 396] as const;
const ENTER = [400, 420] as const;
const BACK = [422, 450] as const; // camera returns to the one who stayed
/** Left's thoughts in the ending, one after another. */
const REGRETS = [
  { at: 452, text: 'Maybe Monday…' },
  { at: 480, text: 'Next month. For sure.' },
  { at: 508, text: 'Why is it so tight here?' },
  { at: 536, text: '…it’s too late now.' },
];
const LAMP_OFF = [500, 528] as const; // his warm lamp flickers out
const END = 570;

// ---------------------------------------------------------------- layout (world px)
const GROUND = 1450;
const SCALE = 0.62;
/** Figure floor: lifted by the limb radius so the rounded feet rest on the ground. */
const FIG_FLOOR = GROUND - 16;
const L_X = 300; // stays
const R_X = 700; // escapes
const BOX_W = 350;
const BOX_H = 455;
/** Box centre relative to the character x: the beanbag sits well behind the hips. */
const BOX_DX = -40;
const DOOR_X = 1260;
const DOOR = { w: 170, h: 470 };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (f: number, a: number, b: number) => smooth(Math.max(0, Math.min(1, (f - a) / (b - a))));

// ---------------------------------------------------------------- poses
const PHONE_SIT: Pose = { lean: 24, head: 34, armBack: [30, 78], armFront: [40, 70], legBack: [76, -86], legFront: [84, -94] };
const LOOK_SIT: Pose = { ...PHONE_SIT, lean: 8, head: -14, armFront: [24, 40], armBack: [20, 40] };
const HUNCH_SIT: Pose = { ...PHONE_SIT, lean: 32, head: 42 };
const SLUMP_SIT: Pose = { ...PHONE_SIT, lean: 38, head: 48, armFront: [18, 82], armBack: [12, 86] };
const CURLED_SIT: Pose = { ...PHONE_SIT, lean: 40, head: 62, armFront: [34, 74], armBack: [28, 78] };
const FLINCH_SIT: Pose = { ...PHONE_SIT, lean: 30, head: 50 };
const PROUD: Pose = { ...STAND, lean: -3, head: -10, armFront: [20, 30], armBack: [10, 20] };

type Actor = { pose: Pose; x: number; phone: number; alpha: number };

/** The one who stays: sits, looks up at the door, swipes the reminder away, slumps. */
function stayer(f: number): Actor {
  let pose: Pose = { ...PHONE_SIT, head: PHONE_SIT.head + 3 * Math.sin(f / 14) };
  pose = mixPose(pose, FLINCH_SIT, ease(f, SLAM, SLAM + 3) * (1 - ease(f, SLAM + 6, SLAM + 20)));
  pose = mixPose(pose, HUNCH_SIT, ease(f, DAYS[0] + 40, DAYS[1]));
  pose = mixPose(pose, { ...SLUMP_SIT, head: SLUMP_SIT.head + 2 * Math.sin(f / 16) }, ease(f, SWIPE + 10, SWIPE + 40));
  pose = mixPose(pose, CURLED_SIT, ease(f, BACK[0], END - 20));
  return { pose, x: L_X, phone: 1, alpha: 1 };
}

/**
 * Walk cycle matched to the travel speed so the feet do not slide: one cycle (two steps)
 * covers about 2 * 2 * legLength * sin(stride) px. Leg length = (thigh + shin) * SCALE.
 */
const STRIDE_DEG = 14;
const STRIDE_T = (() => {
  const leg = (132 + 132) * SCALE;
  const perCycle = 4 * leg * Math.sin((STRIDE_DEG * Math.PI) / 180);
  const speed = (DOOR_X - R_X) / (ENTER[1] - WALK[0]);
  return perCycle / speed / (2 * Math.PI);
})();

/** The one who acts: sits, looks up, ticks the task, stands, walks out to the door. */
function mover(f: number): Actor {
  let pose: Pose = { ...PHONE_SIT, head: PHONE_SIT.head + 3 * Math.sin((f + 40) / 14) };
  pose = mixPose(pose, FLINCH_SIT, ease(f, SLAM, SLAM + 3) * (1 - ease(f, SLAM + 6, SLAM + 20)));
  pose = mixPose(pose, LOOK_SIT, ease(f, BUMP - 8, BUMP));
  pose = mixPose(pose, FLINCH_SIT, ease(f, BUMP, BUMP + 3) * (1 - ease(f, BUMP + 6, LOOK[1])));
  pose = mixPose(pose, PHONE_SIT, ease(f, TASK - 4, TASK + 8));
  pose = mixPose(pose, STAND, ease(f, RISE[0], RISE[1]));
  pose = mixPose(pose, PROUD, ease(f, RISE[1], SHATTER) * (1 - ease(f, SHATTER + 4, WALK[0])));
  const lin = Math.max(0, Math.min(1, (f - WALK[0]) / (ENTER[1] - WALK[0])));
  const x = lerp(R_X, DOOR_X, lin);
  if (f > WALK[0] && f < ENTER[1]) {
    const s = Math.sin((f - WALK[0]) / STRIDE_T);
    const c = Math.cos((f - WALK[0]) / STRIDE_T);
    const ramp = ease(f, WALK[0], WALK[0] + 8) * (1 - ease(f, ENTER[1] - 6, ENTER[1]));
    pose = mixPose(pose, {
      ...STAND,
      lean: 6,
      head: -2,
      legFront: [STRIDE_DEG * s, -34 * Math.pow(Math.max(0, c), 1.5)],
      legBack: [-STRIDE_DEG * s, -34 * Math.pow(Math.max(0, -c), 1.5)],
      armFront: [-16 * s, 12],
      armBack: [16 * s, 12],
      plant: 0,
    }, ramp);
  }
  return { pose, x, phone: 1 - ease(f, RISE[0], RISE[0] + 8), alpha: 1 - ease(f, ENTER[0] + 8, ENTER[1]) };
}

/** Box size: both shrink while the days fly by; the one left behind keeps shrinking. */
/** The stayer's lamp: steady, then sputters and goes out. */
function lampLeft(f: number) {
  if (f < LAMP_OFF[0]) return 1;
  const t = ease(f, LAMP_OFF[0], LAMP_OFF[1]);
  const sputter = Math.sin(f * 2.3) * Math.sin(f * 0.9) > 0.2 ? 0.25 : 1;
  return (1 - t) * sputter;
}

/** Height of a seated head's top above the ground for a pose. */
function headClear(x: number, pose: Pose) {
  const head = figureGeometry(x, FIG_FLOOR, pose, 1).head;
  const top = GROUND + (head.y - GROUND) * SCALE - 76 * SCALE;
  return GROUND - top;
}

/**
 * Box height: the ceiling comes down day by day (sides never move). It never cuts into a
 * head — when the head is higher than the schedule, the head holds the ceiling up.
 */
/** Hook: the ceilings drop in from above and slam shut at SLAM. */
const SLAM = 14;
const NOTE = [58, 140] as const; // small glass note after the hook

function boxSize(f: number, act: Actor, stays: boolean) {
  // Right: the ceiling stops just above his raised head (he bumps it when he looks up).
  // Left: it settles on his hunched head.
  const contact = stays ? headClear(act.x, HUNCH_SIT) + 6 : headClear(act.x, LOOK_SIT) + 2;
  let h = lerp(BOX_H, contact, ease(f, DAYS[0], BUMP - 6));
  if (stays) h = lerp(h, headClear(act.x, CURLED_SIT) + 6, ease(f, BACK[0], END - 20));
  const drop = Math.pow(Math.min(1, f / SLAM), 2.2); // accelerating fall
  h += (1 - drop) * 700;
  return { w: BOX_W, h: Math.max(h, headClear(act.x, act.pose) + 3) };
}


// ---------------------------------------------------------------- text
function Float({ f, at, life = 70, pos, proj, children, width = 380 }: { f: number; at: number; life?: number; pos: Pt; proj: Proj; children: React.ReactNode; width?: number }) {
  const t = f - at;
  if (t < 0 || t > life) return null;
  const inn = interpolate(t, [0, 12], [0, 1], { ...clamp, easing: smooth });
  const out = interpolate(t, [life - 14, life], [1, 0], clamp);
  const sp = proj({ x: pos.x + Math.sin((f + at) / 18) * 10, y: pos.y - t * 0.9 });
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

/** Clear glass title card: transparent, white hairline border, white text, staggered words. */
function Intro({ f }: { f: number }) {
  const out = interpolate(f, [62, 76], [1, 0], { ...clamp, easing: smooth });
  const p = (at: number, len = 16) => interpolate(f, [at, at + len], [0, 1], { ...clamp, easing: smooth });
  const rise = (at: number) => ({ opacity: p(at), transform: `translateY(${(1 - p(at)) * 18}px)`, filter: `blur(${(1 - p(at)) * 8}px)` });
  const card = p(2, 18);
  const words: { text: string; accent?: boolean; at: number }[] = [
    { text: 'Safe.', at: 14 },
    { text: 'Warm.', at: 19 },
    { text: 'Stuck.', at: 27, accent: true },
  ];
  return (
    <div
      style={{
        position: 'absolute',
        top: 330,
        left: 70,
        right: 70,
        opacity: card * out,
        transform: `scale(${0.96 + 0.04 * card}) translateY(${(1 - out) * -20}px)`,
        filter: `blur(${(1 - card) * 10}px)`,
      }}
    >
      <div
        style={{
          position: 'relative',
          padding: '40px 36px 40px',
          borderRadius: 28,
          border: '1px solid rgba(255,255,255,0.12)',
          background: 'rgba(255,255,255,0.015)',
          textAlign: 'center',
          fontFamily: sora,
          overflow: 'hidden',
        }}
      >
        {/* kicker with white dots and hairlines */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, ...rise(8) }}>
          <div style={{ height: 1, width: 70 * p(8, 22), background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.35))' }} />
          <div style={{ width: 6, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.5)' }} />
          <div style={{ fontSize: 15, fontWeight: 500, letterSpacing: '0.38em', paddingLeft: '0.38em', color: 'rgba(255,255,255,0.45)' }}>THE COMFORT ZONE</div>
          <div style={{ width: 6, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.5)' }} />
          <div style={{ height: 1, width: 70 * p(8, 22), background: 'linear-gradient(90deg, rgba(255,255,255,0.35), rgba(255,255,255,0))' }} />
        </div>
        {/* headline, word by word */}
        <div style={{ marginTop: 18, fontSize: 50, fontWeight: 500, lineHeight: 1.05, letterSpacing: '0.005em' }}>
          {words.map((w) => (
            <span
              key={w.text}
              style={{
                display: 'inline-block',
                margin: '0 12px',
                color: 'rgba(255,255,255,0.78)',
                ...rise(w.at),
              }}
            >
              {w.text}
            </span>
          ))}
        </div>
        <div style={{ fontSize: 21, fontWeight: 300, color: 'rgba(255,255,255,0.45)', marginTop: 16, ...rise(34) }}>And nothing ever changes.</div>
      </div>
    </div>
  );
}

/** Habit reminder: DAY n, one task, and a five-dot streak. */
function TaskCard({ f, at, pos, proj, day, ticked, streak, gone }: { f: number; at: number; pos: Pt; proj: Proj; day: number; ticked: number; streak: number; gone: number }) {
  const t = f - at;
  if (t < 0 || gone >= 1) return null;
  const inn = interpolate(t, [0, 14], [0, 1], { ...clamp, easing: smooth });
  const sp = proj(pos);
  const w = 320;
  const white = (a: number) => `rgba(255,255,255,${a})`;
  return (
    <div
      style={{
        position: 'absolute',
        left: sp.x - w / 2 + gone * 120,
        top: sp.y,
        width: w,
        opacity: inn * (1 - gone),
        transform: `translateY(${(1 - inn) * 14}px) scale(${0.96 + 0.04 * inn})`,
        filter: `blur(${(1 - inn) * 8}px)`,
        padding: '22px 24px',
        borderRadius: 24,
        background: white(0.015),
        border: `1px solid ${white(0.12)}`,
        textAlign: 'center',
        fontFamily: sora,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <div style={{ height: 1, width: 36, background: `linear-gradient(90deg, ${white(0)}, ${white(0.35)})` }} />
        <div style={{ fontSize: 13, fontWeight: 500, letterSpacing: '0.38em', paddingLeft: '0.38em', color: white(0.45) }}>DAY {day}</div>
        <div style={{ height: 1, width: 36, background: `linear-gradient(90deg, ${white(0.35)}, ${white(0)})` }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 12 }}>
        <div
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            border: `1px solid ${white(ticked > 0 ? 0.8 : 0.4)}`,
            background: white(0.75 * ticked),
            transform: `scale(${1 + 0.2 * Math.sin(ticked * Math.PI)})`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#0a0e14',
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          {ticked > 0.3 ? '✓' : ''}
        </div>
        <div style={{ fontSize: 26, fontWeight: 400, color: white(ticked > 0 ? 0.5 : 0.78), textDecoration: ticked > 0.6 ? 'line-through' : 'none' }}>
          One small step
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 14 }}>
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} style={{ width: 6, height: 6, borderRadius: 3, background: white(i < streak ? 0.75 : 0.15) }} />
        ))}
      </div>
    </div>
  );
}

/** Right's streak at story time f: which day, today's tick, and days done. */
function streakAt(f: number) {
  let k = 0;
  while (k < TICKS.length - 1 && f >= TICKS[k + 1]! - 2) k += 1;
  const t = TICKS[k]!;
  const ticked = ease(f, t, t + 4) * (k < TICKS.length - 1 ? 1 - ease(f, TICKS[k + 1]! - 3, TICKS[k + 1]! - 2) : 1);
  const streak = TICKS.filter((x) => f >= x + 3).length;
  return { day: 95 + k, ticked, streak };
}

/** Small frosted-glass note with one short line (appears after the hook). */
function GlassNote({ f }: { f: number }) {
  const inn = interpolate(f, [NOTE[0], NOTE[0] + 14], [0, 1], { ...clamp, easing: smooth });
  const out = interpolate(f, [NOTE[1] - 12, NOTE[1]], [1, 0], { ...clamp, easing: smooth });
  const o = inn * out;
  if (o <= 0) return null;
  // "smaller" literally shrinks a little after it appears
  const shrink = interpolate(f, [NOTE[0] + 24, NOTE[0] + 44], [1, 0.8], { ...clamp, easing: smooth });
  return (
    <>
      {/* dim the scene so the eye goes to the note */}
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(3,5,10,0.45)', opacity: o, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', top: 430, width: '100%', display: 'flex', justifyContent: 'center' }}>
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
          <div style={{ fontSize: 36, fontWeight: 500, color: 'rgba(255,255,255,0.92)' }}>It feels safe.</div>
          <div style={{ fontSize: 36, fontWeight: 500, color: 'rgba(255,255,255,0.92)', marginTop: 6, whiteSpace: 'nowrap' }}>
            But it gets{' '}
            <span style={{ fontSize: 36 * shrink, opacity: 0.6 + 0.4 * shrink }}>smaller</span>
          </div>
          <div style={{ fontSize: 22, fontWeight: 300, color: 'rgba(255,255,255,0.55)', marginTop: 8 }}>every single day.</div>
        </div>
      </div>
    </>
  );
}

function Story({ f, proj }: { f: number; proj: Proj }) {
  return (
    <>
      <GlassNote f={f} />
      <TaskCard f={f} at={TASK} pos={{ x: L_X + BOX_DX, y: GROUND - 640 }} proj={proj} day={95} ticked={0} streak={0} gone={ease(f, SWIPE, SWIPE + 12)} />
      <TaskCard f={f} at={TASK + 4} pos={{ x: R_X + BOX_DX, y: GROUND - 640 }} proj={proj} {...streakAt(f)} gone={ease(f, RISE[0], RISE[0] + 14)} />
      <Float f={f} at={SWIPE + 8} life={60} pos={{ x: L_X + BOX_DX, y: GROUND - 560 }} proj={proj}>
        Tomorrow.
      </Float>
      {REGRETS.map((r) => (
        <Float key={r.at} f={f} at={r.at} life={30} pos={{ x: L_X + BOX_DX, y: GROUND - 470 }} proj={proj}>
          {r.text}
        </Float>
      ))}
    </>
  );
}


// ---------------------------------------------------------------- set
function Night({ f, door }: { f: number; door: number }) {
  return (
    <g>
      <defs>
        <linearGradient id="cz-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#020409" />
          <stop offset="100%" stopColor="#08171a" />
        </linearGradient>
        <linearGradient id="cz-ground" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0b1118" />
          <stop offset="100%" stopColor="#03050a" />
        </linearGradient>
      </defs>
      <rect x={-600} y={-400} width={2600} height={GROUND + 400} fill="url(#cz-sky)" />
      {Array.from({ length: 60 }, (_, i) => (
        <circle key={i} cx={-400 + rand(i) * 2200} cy={-300 + rand(i + 99) * (GROUND - 700)} r={0.8 + rand(i + 7) * 1.4} fill="#fff" opacity={0.12 + 0.3 * Math.abs(Math.sin(f / 20 + i))} />
      ))}
      <circle cx={260} cy={360} r={40} fill="#dfe8f5" opacity={0.85} style={{ filter: 'drop-shadow(0 0 30px #9fb8d6)' }} />
      <circle cx={275} cy={351} r={36} fill="#05090f" opacity={0.92} />
      {/* hills + distant lights */}
      <path d={`M -600 ${GROUND - 170} C 100 ${GROUND - 250} 420 ${GROUND - 200} 700 ${GROUND - 225} C 1000 ${GROUND - 250} 1400 ${GROUND - 190} 2000 ${GROUND - 215} L 2000 ${GROUND} L -600 ${GROUND} Z`} fill="#0b1420" />
      {Array.from({ length: 36 }, (_, i) => (
        <rect key={i} x={-300 + rand(i + 40) * 2000} y={GROUND - 180 - rand(i + 60) * 34} width={3} height={3} fill="#ffd9a0" opacity={0.2 + 0.4 * rand(i + 80)} />
      ))}
      <path d={`M -600 ${GROUND - 60} C 300 ${GROUND - 110} 800 ${GROUND - 40} 2000 ${GROUND - 90} L 2000 ${GROUND} L -600 ${GROUND} Z`} fill="#0e1a22" />
      {/* mint haze around the door once it opens */}
      <ellipse cx={DOOR_X} cy={GROUND - 120} rx={620} ry={300} fill={BRAND} opacity={0.1 * door} style={{ filter: 'blur(40px)' }} />
      {/* grass */}
      <g stroke="#1e3a33" strokeWidth={3} strokeLinecap="round">
        {Array.from({ length: 150 }, (_, i) => {
          const x = -560 + i * 17 + rand(i + 200) * 10;
          const h = 10 + rand(i + 300) * 18;
          return <line key={i} x1={x} y1={GROUND} x2={x + Math.sin(f / 14 + i) * 3} y2={GROUND - h} />;
        })}
      </g>
      <rect x={-600} y={GROUND} width={2600} height={900} fill="url(#cz-ground)" />
      <rect x={-600} y={GROUND - 1} width={2600} height={2} fill="#ffffff" opacity={0.07} />
    </g>
  );
}

function Door({ f, on, flare }: { f: number; on: number; flare: number }) {
  const l = DOOR_X - DOOR.w / 2;
  const top = GROUND - DOOR.h;
  const glow = on * (0.85 + 0.15 * Math.sin(f / 9));
  return (
    <g opacity={Math.min(1, on * 1.4)}>
      <defs>
        <linearGradient id="cz-door" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.55} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0.2} />
        </linearGradient>
        <linearGradient id="cz-spill" x1="1" x2="0" y1="0" y2="0">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.35} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </linearGradient>
      </defs>
      {/* light spilling over the ground towards the box */}
      <polygon points={`${l},${GROUND} ${l + DOOR.w},${GROUND} ${l - 520},${GROUND + 140} ${l - 900},${GROUND + 140}`} fill="url(#cz-spill)" opacity={glow * 0.8} style={{ filter: 'blur(8px)' }} />
      <rect x={l} y={top} width={DOOR.w} height={DOOR.h} rx={6} fill="url(#cz-door)" opacity={glow} />
      <rect x={l} y={top} width={DOOR.w} height={DOOR.h} rx={6} fill="none" stroke={BRAND} strokeWidth={6} opacity={glow} style={{ filter: `drop-shadow(0 0 14px ${BRAND})` }} />
      {Array.from({ length: 18 }, (_, i) => {
        const y = top + ((rand(i + 300) * DOOR.h + f * (0.5 + rand(i) * 0.6)) % DOOR.h);
        return <circle key={i} cx={l - 40 - rand(i + 500) * 260} cy={y} r={1.6} fill={BRAND} opacity={0.45 * glow} />;
      })}
      {flare > 0 ? <rect x={l - 200 * flare} y={top - 120 * flare} width={DOOR.w + 400 * flare} height={DOOR.h + 120 * flare} fill={BRAND} opacity={0.35 * Math.sin(flare * Math.PI)} style={{ filter: 'blur(30px)' }} /> : null}
    </g>
  );
}

/** Where each task's crack starts, as a fraction of the box (x from centre, y from top). */
const CRACKS = [
  { dx: 0.3, dy: 0.55 },
  { dx: -0.3, dy: 0.36 },
  { dx: 0.18, dy: 0.24 },
  { dx: -0.12, dy: 0.7 },
  { dx: 0.36, dy: 0.84 },
];

/** Glass box: soft reflections, bright edges, day counter, cracks, then shards falling. */
function GlassBox({ f, cx, w, h, crack, shatter, day }: { f: number; cx: number; w: number; h: number; crack: number; shatter?: number; day: number }) {
  const top = GROUND - h;
  const l = cx - w / 2;
  const r = cx + w / 2;
  if (shatter !== undefined && f >= shatter + 40) return null;
  if (shatter !== undefined && f >= shatter) {
    const t = f - shatter;
    return (
      <g>
        {Array.from({ length: 26 }, (_, i) => {
          const sx = l + rand(i + 11) * w;
          const sy = top + rand(i + 31) * h;
          const vx = (rand(i + 51) - 0.5) * 9 + (sx - cx) * 0.03;
          const y = Math.min(GROUND - 4, sy - 4 * t + 0.6 * t * t * (0.6 + rand(i)));
          const s = 14 + rand(i + 71) * 26;
          return (
            <polygon
              key={i}
              points={`0,${-s} ${s * 0.7},${s * 0.4} ${-s * 0.5},${s * 0.6}`}
              transform={`translate(${sx + vx * t} ${y}) rotate(${t * (rand(i + 91) - 0.5) * 30})`}
              fill="#cfe2ee"
              fillOpacity={0.18}
              stroke="#e8f2f8"
              strokeOpacity={0.6}
              strokeWidth={1.5}
              opacity={1 - t / 40}
            />
          );
        })}
      </g>
    );
  }
  return (
    <g>
      <rect x={l} y={top} width={w} height={h} rx={4} fill="#dfeaf2" fillOpacity={0.05} stroke="#e8f2f8" strokeOpacity={0.5} strokeWidth={2} />
      <rect x={l + 6} y={top + 6} width={w - 12} height={2} rx={1} fill="#ffffff" opacity={0.25} />
      <polygon points={`${l + 14},${top + 14} ${l + 44},${top + 14} ${l + 14},${top + 64}`} fill="#ffffff" opacity={0.08} />
      <rect x={l - 6} y={GROUND - 6} width={w + 12} height={8} rx={3} fill="#2a3240" />
      {/* label etched on the glass */}
      <text x={cx} y={top + 34} textAnchor="middle" fill="#e9eef4" opacity={0.42} fontSize={15} fontFamily={display} fontWeight={500} letterSpacing={6}>
        COMFORT ZONE
      </text>
      {day > 0 ? (
        <text x={cx} y={top + 56} textAnchor="middle" fill="#e9eef4" opacity={0.28} fontSize={13} fontFamily={display} fontWeight={500} letterSpacing={4}>
          DAY {day}
        </text>
      ) : null}
      {/* cracks stay inside the glass */}
      <clipPath id={`cz-clip-${Math.round(cx)}`}>
        <rect x={l} y={top} width={w} height={h} rx={4} />
      </clipPath>
      <g clipPath={`url(#cz-clip-${Math.round(cx)})`}>
      {CRACKS.map((o, k) => {
        const c = Math.max(0, Math.min(1, crack - k));
        if (c <= 0) return null;
        const ox = cx + o.dx * w;
        const oy = top + o.dy * h;
        const R = 34 + rand(k + 5) * 14; // small: a few cm of glass
        const spokes = 7;
        return (
          <g key={k} stroke="#f4f9fc" fill="none" strokeLinecap="round">
            {Array.from({ length: spokes }, (_, i) => {
              const a = (i / spokes) * Math.PI * 2 + rand(i + k * 13) * 0.5;
              const len = R * (0.7 + rand(i + 20 + k * 7) * 0.5) * c;
              const bend = (rand(i + 40 + k) - 0.5) * 0.35;
              const mx = ox + Math.cos(a + bend) * len * 0.55;
              const my = oy + Math.sin(a + bend) * len * 0.55;
              const ex = ox + Math.cos(a) * len;
              const ey = oy + Math.sin(a) * len;
              const br = a + (rand(i + 60 + k) > 0.5 ? 0.6 : -0.6);
              return (
                <g key={i}>
                  <polyline points={`${ox},${oy} ${mx},${my} ${ex},${ey}`} strokeOpacity={0.7} strokeWidth={0.9} />
                  <line x1={mx} y1={my} x2={mx + Math.cos(br) * len * 0.3} y2={my + Math.sin(br) * len * 0.3} strokeOpacity={0.45} strokeWidth={0.6} />
                </g>
              );
            })}
            {/* concentric ring segments */}
            <circle cx={ox} cy={oy} r={R * 0.38 * c} strokeOpacity={0.35} strokeWidth={0.6} strokeDasharray="5 4" />
            <circle cx={ox} cy={oy} r={2.2} fill="#ffffff" stroke="none" opacity={0.8 * c} />
            {c < 1 ? <circle cx={ox} cy={oy} r={14 * c} fill="#ffffff" stroke="none" opacity={0.35 * (1 - c)} style={{ filter: 'blur(4px)' }} /> : null}
          </g>
        );
      })}
      </g>
    </g>
  );
}


function Scaled({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${SCALE}) translate(${-x} ${-y})`}>{children}</g>;
}

// ---------------------------------------------------------------- camera keys (30 fps units)
const CAM = [
  { at: 0, x: R_X - 20, y: GROUND - 300, z: 2.1 },
  { at: SLAM + 10, x: R_X - 20, y: GROUND - 290, z: 2.0 },
  { at: 56, x: 460, y: 1240, z: 1.05 },
  { at: 76, x: 460, y: 1240, z: 1.05 },
  { at: BUMP, x: 470, y: 1260, z: 1.22 },
  { at: LOOK[1], x: 560, y: 1250, z: 1.28 },
  { at: DOOR_ON[1] + 6, x: 760, y: 1200, z: 0.84 },
  { at: TASK + 4, x: 460, y: 1180, z: 1.05 },
  { at: SHATTER + 6, x: 560, y: 1220, z: 1.12 },
  { at: ENTER[0], x: 1100, y: 1200, z: 1.06 },
  { at: BACK[1], x: 280, y: 1290, z: 1.3 },
  { at: END, x: 280, y: 1320, z: 1.55 },
];

/** Scale a figure point the same way <Scaled> does. */
const scaled = (x: number, p: Pt): Pt => ({ x: x + (p.x - x) * SCALE, y: GROUND + (p.y - GROUND) * SCALE });

/** Where the phone sits: in the front hand, long side along the forearm. */
function gripOf(x: number, pose: Pose) {
  const g = figureGeometry(x, FIG_FLOOR, pose, 1).armFront;
  const hand = scaled(x, g.hand);
  const elbow = scaled(x, g.elbow);
  const dx = hand.x - elbow.x;
  const dy = hand.y - elbow.y;
  const len = Math.hypot(dx, dy) || 1;
  const d = { x: dx / len, y: dy / len };
  return { at: { x: hand.x + d.x * 10, y: hand.y + d.y * 10 }, angle: (Math.atan2(d.x, -d.y) * 180) / Math.PI };
}

function Phone({ grip, f }: { grip: { at: Pt; angle: number }; f: number }) {
  const { at, angle } = grip;
  return (
    <g>
      <ellipse cx={at.x} cy={at.y - 10} rx={70} ry={50} fill="#9fc4ff" opacity={0.12 + 0.04 * Math.sin(f / 5)} style={{ filter: 'blur(14px)' }} />
      <g transform={`translate(${at.x} ${at.y}) rotate(${angle})`}>
        <rect x={-11} y={-19} width={22} height={38} rx={4} fill="#0d1118" stroke="#9fc4ff" strokeOpacity={0.5} strokeWidth={1.5} />
        <rect x={-8} y={-15} width={16} height={28} rx={2} fill="#9fc4ff" opacity={0.55 + 0.15 * Math.sin(f / 3)} />
      </g>
    </g>
  );
}

/** Cosy corner inside the box: warm lamp, rug and a soft beanbag under the hips. */
function Nest({ x, warm, f }: { x: number; warm: number; f: number }) {
  const hip = scaled(x, figureGeometry(x, FIG_FLOOR, PHONE_SIT, 1).hip);
  const cx = x + BOX_DX;
  const lampX = cx + BOX_W / 2 - 34;
  const flicker = 0.92 + 0.08 * Math.sin(f / 7) * Math.sin(f / 3.1);
  return (
    <g>
      {/* warm light filling the box */}
      <ellipse cx={cx} cy={GROUND - 170} rx={130} ry={200} fill="#ffcf8a" opacity={0.1 * warm * flicker} style={{ filter: 'blur(30px)' }} />
      {/* rug */}
      <ellipse cx={cx} cy={GROUND - 2} rx={BOX_W / 2 - 20} ry={8} fill="#6b4f3a" opacity={0.55} />
      {/* floor lamp */}
      <rect x={lampX - 10} y={GROUND - 12} width={20} height={6} rx={2} fill="#3b4048" />
      <line x1={lampX} y1={GROUND - 8} x2={lampX} y2={GROUND - 70} stroke="#3b4048" strokeWidth={3} />
      <path d={`M ${lampX - 18} ${GROUND - 70} L ${lampX + 18} ${GROUND - 70} L ${lampX + 10} ${GROUND - 94} L ${lampX - 10} ${GROUND - 94} Z`} fill="#e9c99a" opacity={0.9} />
      <ellipse cx={lampX} cy={GROUND - 60} rx={40} ry={28} fill="#ffcf8a" opacity={0.35 * warm * flicker} style={{ filter: 'blur(10px)' }} />
      {/* beanbag */}
      <path
        d={`M ${hip.x - 58} ${GROUND} C ${hip.x - 78} ${hip.y - 10} ${hip.x - 52} ${hip.y - 50} ${hip.x - 10} ${hip.y - 34} C ${hip.x + 34} ${hip.y - 22} ${hip.x + 74} ${hip.y + 4} ${hip.x + 70} ${GROUND} Z`}
        fill="#4a5163"
      />
      <path
        d={`M ${hip.x - 52} ${hip.y - 8} C ${hip.x - 46} ${hip.y - 34} ${hip.x - 26} ${hip.y - 40} ${hip.x - 6} ${hip.y - 30}`}
        fill="none"
        stroke="#7c8599"
        strokeWidth={4}
        strokeLinecap="round"
        opacity={0.6}
      />
    </g>
  );
}

/** Music + effects, timed to the story (story units -> 60 fps frames). */
function Sounds({ music }: { music: boolean }) {
  const at = (t: number) => Math.round(t * 2);
  const V = music ? 1 : 0.65;
  const days = Array.from({ length: 12 }, (_, i) => DAYS[0] + 6 + i * ((DAYS[1] - DAYS[0] - 12) / 11));
  // All footsteps of the walk are known up front (pure function of the timeline).
  const allSteps = Array.from({ length: 40 }, (_, k) => WALK[0] + 6 + k * Math.PI * STRIDE_T).filter((t) => t <= ENTER[0]);
  return (
    <>
      {music ? <Sfx name="beat-memory" at={0} volume={0.45} /> : null}
      {days.map((t) => <Sfx key={`d${t}`} name="tick" at={at(t)} volume={0.2 * V} />)}
      <Sfx name="whoosh" at={at(2)} volume={0.35 * V} />
      <Sfx name="thump" at={at(SLAM)} volume={0.6 * V} />
      <Sfx name="thump" at={at(BUMP)} volume={0.55 * V} />
      <Sfx name="lamp" at={at(DOOR_ON[0])} volume={0.5 * V} />
      <Sfx name="buzz" at={at(TASK)} volume={0.3 * V} />
      {TICKS.map((t) => <Sfx key={`k${t}`} name="key" at={at(t)} volume={0.6 * V} />)}
      <Sfx name="whoosh" at={at(SWIPE)} volume={0.3 * V} />
      <Sfx name="down" at={at(SWIPE + 8)} volume={0.2 * V} />
      {TICKS.map((t) => <Sfx key={`c${t}`} name="page" at={at(t + 4)} volume={0.25 * V} />)}
      <Sfx name="thump" at={at(SHATTER)} volume={0.5 * V} />
      <Sfx name="whoosh" at={at(SHATTER + 2)} volume={0.35 * V} />
      {allSteps.map((t) => <Sfx key={`s${t}`} name="step" at={at(t)} volume={0.4 * V} />)}
      <Sfx name="win" at={at(ENTER[1])} volume={0.5 * V} />
    </>
  );
}

export function ComfortZone({ music = true }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const f = frame / 2;
  const a = stayer(f);
  const b = mover(f);
  const door = ease(f, DOOR_ON[0], DOOR_ON[1]);
  const flare = ease(f, ENTER[0] + 6, ENTER[1] + 14);
  const tint = ease(f, TINT[0], TINT[1]);
  const daysT = ease(f, DAYS[0], DAYS[1]);
  const day = f < DAYS[0] ? 1 : Math.round(1 + 93 * Math.pow(daysT, 1.4)) + (f > BACK[0] ? Math.round(ease(f, BACK[0], END) * 270) : 0);
  // Days flying by: quick pulses of a pale "daylight" wash over the night.
  const dayWash = f > DAYS[0] && f < DAYS[1] ? Math.max(0, Math.sin((f - DAYS[0]) * 0.45)) * 0.16 * Math.sin(daysT * Math.PI) : 0;

  let ci = 0;
  while (ci < CAM.length - 2 && f >= CAM[ci + 1]!.at) ci += 1;
  const ca = CAM[ci]!;
  const cb = CAM[ci + 1]!;
  const ct = ease(f, ca.at, cb.at);
  const follow = ease(f, WALK[0], WALK[0] + 20) * (1 - ease(f, ENTER[0], ENTER[1]));
  const cam = {
    x: lerp(lerp(ca.x, cb.x, ct), b.x + 120, follow * 0.6) + Math.sin(f / 37) * 6,
    y: lerp(ca.y, cb.y, ct) + Math.sin(f / 29) * 5,
    z:
      lerp(ca.z, cb.z, ct) *
      (1 + (f >= SHATTER ? 0.03 * Math.exp(-(f - SHATTER) / 5) : 0) + (f >= BUMP ? 0.04 * Math.exp(-(f - BUMP) / 4) : 0)),
  };
  const shake = f >= SHATTER && f < SHATTER + 10 ? Math.sin(f * 3) * (10 - (f - SHATTER)) * 0.8 : 0;
  const proj = (p: Pt) => ({ x: 540 + (p.x - cam.x) * cam.z, y: 960 + (p.y - cam.y) * cam.z });

  // Mint footprints: one per step while walking, fading behind him.
  const steps: { x: number; at: number; side: number }[] = [];
  for (let k = 0; ; k += 1) {
    const at = WALK[0] + 6 + k * Math.PI * STRIDE_T;
    if (at > ENTER[0] || at > f) break;
    const lin = Math.max(0, Math.min(1, (at - WALK[0]) / (ENTER[1] - WALK[0])));
    steps.push({ x: lerp(R_X, DOOR_X, lin), at, side: k % 2 });
  }

  const boxA = boxSize(f, a, true);
  const boxB = boxSize(f, b, false);
  // Bump: the right box shudders when the ceiling meets his head.
  const bumpT = f - BUMP;
  const slamT = f - SLAM;
  const slamShake = slamT >= 0 && slamT < 10 ? Math.sin(slamT * 2.6) * (10 - slamT) * 0.6 : 0;
  const shudder = (bumpT >= 0 && bumpT < 10 ? Math.sin(bumpT * 2.6) * (10 - bumpT) * 0.5 : 0) + slamShake;
  const figure = (act: Actor, color: typeof GREY | typeof MINT, mood: 'sad' | 'calm' | 'focused', id: string) => (
    <Figure id={id} x={act.x} floor={FIG_FLOOR} pose={act.pose} facing={1} {...color} eyes="brow" mood={mood} />
  );

  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Sounds music={music} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(${540 + shake} 960) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`}>
          <Night f={f} door={door} />
          <rect x={-600} y={-400} width={2600} height={GROUND + 400} fill="#9fc4e8" opacity={dayWash} />
          <Door f={f} on={door} flare={flare} />
          {steps.map((s) => {
            const age = f - s.at;
            return <ellipse key={s.at} cx={s.x + (s.side ? 14 : -14)} cy={GROUND + 6} rx={26} ry={6} fill={BRAND} opacity={Math.max(0, 0.7 - age / 70)} style={{ filter: 'blur(3px)' }} />;
          })}

          {/* left: the one who stays */}
          <ellipse cx={a.x} cy={GROUND + 4} rx={110} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(5px)' }} />
          <Nest x={L_X} warm={lampLeft(f)} f={f} />
          <Scaled x={a.x} y={GROUND}>{figure(a, GREY, f > SWIPE ? 'sad' : 'calm', 'stayer')}</Scaled>
          <Phone grip={gripOf(a.x, a.pose)} f={f} />
          <GlassBox f={f} cx={L_X + BOX_DX + slamShake} w={boxA.w} h={boxA.h} crack={0} day={day} />

          {/* right: the one who acts */}
          <ellipse cx={b.x} cy={GROUND + 4} rx={110} ry={12} fill="#000" opacity={0.6 * b.alpha} style={{ filter: 'blur(5px)' }} />
          <Nest x={R_X} warm={1 - ease(f, TICK, SHATTER)} f={f + 11} />
          <g opacity={b.alpha}>
            <Scaled x={b.x} y={GROUND}>
              <g opacity={1 - tint}>{figure(b, GREY, f > TICK ? 'focused' : 'calm', 'mover-grey')}</g>
              {tint > 0 ? (
                <g opacity={tint}>
                  <MintGlow power={1.5}>{figure(b, MINT, 'focused', 'mover-mint')}</MintGlow>
                </g>
              ) : null}
            </Scaled>
          </g>
          {b.phone > 0 ? (
            <g opacity={b.phone}>
              <Phone grip={gripOf(b.x, b.pose)} f={f + 7} />
            </g>
          ) : null}
          <GlassBox f={f} cx={R_X + BOX_DX + shudder} w={boxB.w} h={boxB.h} crack={TICKS.reduce((acc, t) => acc + ease(f, t + 1, t + 8), 0)} shatter={SHATTER} day={f < TICK ? day : f < SHATTER ? streakAt(f).day : 0} />

          <rect x={-400} y={GROUND - 140} width={2400} height={260} fill="url(#cz-haze)" />
        </g>
        <defs>
          <linearGradient id="cz-haze" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#9fb8d6" stopOpacity={0} />
            <stop offset="55%" stopColor="#9fb8d6" stopOpacity={0.06} />
            <stop offset="100%" stopColor="#9fb8d6" stopOpacity={0} />
          </linearGradient>
        </defs>
      </svg>

      {/* pressure: darkness closes in while the boxes shrink */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: 'radial-gradient(ellipse 70% 55% at 50% 58%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.85) 100%)',
          opacity: 0.1 + 0.25 * ease(f, DAYS[0], BUMP) * (1 - ease(f, SHATTER, SHATTER + 30)) + 0.35 * ease(f, BACK[0], END),
        }}
      />
      <Story f={f} proj={proj} />
      {/* signature — small, as in the previous reels */}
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
          opacity: (0.5 + 0.3 * ease(f, END - 60, END - 30)) * ease(f, 44, 60),
        }}
      >
        MINDKEEP
      </div>
      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
