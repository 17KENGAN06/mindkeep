import { Check, Globe, Laptop, Smartphone, type LucideIcon } from 'lucide-react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BRAND, BRAND_DEEP, Finish, INK, MUTED, Sfx, clamp, font, outCubic, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { Bokeh, LightLeak } from './Premium';
import { FinaleStage, HookScene, STAGE_FLOOR, ScanIntro, StepsScene, WeighScene } from './NutritionStage';
import { SafeZones } from './Money';

// Nutrition commercial, 18 s. Kitchen in the morning → the plate turns into the calorie ring →
// the real web interface (captured from mindkeep.cloud/nutrition, tiles at 2× in public/web) →
// a run in the park at dawn → the scale turns into the real weight trend → both log a meal, logo.
export const NUTRITION_FRAMES = 640;

const GREY = { color: '#c3c8c6', light: '#ffffff', dark: '#5f6566' };
const GREEN = { color: BRAND, light: '#effff7', dark: '#2f8f65' };

const S1 = [0, 90] as const; // kitchen
const SC = [90, 186] as const; // food scan: describe or snap the plate, the estimate
const S2 = [186, 290] as const; // interface: calories, meals
const S3 = [290, 360] as const; // park
const S4 = [360, 450] as const; // scale → weight trend
const S5 = [450, 640] as const; // finale: cheer, then web · iPhone · Android

const win = (f: number, from: number, to: number, ease = 8) =>
  interpolate(f, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) * interpolate(f, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });
const fadeScene = (f: number, [a, b]: readonly [number, number]) => interpolate(f, [a - 8, a + 6, b - 6, b + 8], [0, 1, 1, 0], clamp);

// ---------------------------------------------------------------- Real website, stitched from tiles
type Tile = { src: string; x: number; y: number };
const TILE_W = 790; // px, the last 10 px of every capture are the scrollbar
const BOARDS: Record<string, { x: number; y: number; w: number; h: number; tiles: Tile[] }> = {
  calories: {
    x: 32, y: 788, w: 471, h: 559,
    tiles: [
      { src: 'cal-a1', x: 31.875, y: 788.125 },
      { src: 'cal-b1', x: 426.875, y: 788.125 },
      { src: 'cal-a2', x: 31.875, y: 1065.9375 },
      { src: 'cal-b2', x: 426.875, y: 1065.9375 },
    ],
  },
  meals: { x: 32, y: 1648, w: 471, h: 281, tiles: [{ src: 'meal-a', x: 31.875, y: 1648.125 }, { src: 'meal-b', x: 426.875, y: 1648.125 }] },
  water: { x: 519, y: 788, w: 471, h: 281, tiles: [{ src: 'cal-b1', x: 426.875, y: 788.125 }, { src: 'cal-c1', x: 821.875, y: 788.125 }] },
  // The scan dialogs, captured on their own (local coordinates of the dialog).
  scan: {
    x: 0, y: 0, w: 512, h: 616,
    tiles: [
      { src: 'scan-a1', x: 0, y: 0 },
      { src: 'scan-b1', x: 395, y: 0 },
      { src: 'scan-a2', x: 0, y: 278 },
      { src: 'scan-b2', x: 395, y: 278 },
      { src: 'scan-a3', x: 0, y: 556 },
      { src: 'scan-b3', x: 395, y: 556 },
    ],
  },
  result: {
    x: 0, y: 0, w: 448, h: 560,
    tiles: [
      { src: 'res-a1', x: 0, y: 0 },
      { src: 'res-b1', x: 395, y: 0 },
      { src: 'res-a2', x: 0, y: 278 },
      { src: 'res-b2', x: 395, y: 278 },
    ],
  },
  weight: {
    x: 32, y: 1961, w: 958, h: 559,
    tiles: [
      { src: 'w-a1', x: 31.875, y: 1960.9375 },
      { src: 'w-b1', x: 426.875, y: 1960.9375 },
      { src: 'w-c1', x: 821.875, y: 1960.9375 },
      { src: 'w-a2', x: 31.875, y: 2239.0625 },
      { src: 'w-b2', x: 426.875, y: 2239.0625 },
      { src: 'w-c2', x: 821.875, y: 2239.0625 },
    ],
  },
};

/** A board of the real page at 2 px per CSS px, clipped to the card. */
function Board({ name, radius = 48 }: { name: keyof typeof BOARDS; radius?: number }) {
  const b = BOARDS[name]!;
  return (
    <div style={{ position: 'relative', width: b.w * 2, height: b.h * 2, overflow: 'hidden', borderRadius: radius, background: '#121617' }}>
      {b.tiles.map((t) => (
        <div key={t.src + t.x + t.y} style={{ position: 'absolute', left: (t.x - b.x) * 2, top: (t.y - b.y) * 2, width: TILE_W, height: 562, overflow: 'hidden' }}>
          <Img src={staticFile(`web/${t.src}.jpg`)} style={{ display: 'block', width: 800, height: 562 }} />
        </div>
      ))}
    </div>
  );
}

/** A floating glass panel that holds a board; camera = scale + pan inside it. */
function Panel({ children, w, h, x, y, scale, opacity, tilt = 0 }: { children: React.ReactNode; w: number; h: number; x: number; y: number; scale: number; opacity: number; tilt?: number }) {
  return (
    <div
      style={{
        position: 'absolute',
        left: x - w / 2,
        top: y - h / 2,
        width: w,
        height: h,
        opacity,
        transform: `perspective(1600px) rotateX(${tilt}deg) scale(${scale})`,
        borderRadius: 40,
        overflow: 'hidden',
        border: '2px solid rgba(255,255,255,0.12)',
        boxShadow: `0 60px 120px -40px rgba(0,0,0,0.95), 0 0 80px -30px ${BRAND}77`,
        background: '#0e1213',
      }}
    >
      {children}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgba(255,255,255,0.08), transparent 30%)', pointerEvents: 'none' }} />
    </div>
  );
}

// ---------------------------------------------------------------- Scenes
function Kitchen({ f }: { f: number }) {
  const t = f - S1[0];
  // Camera: slow push, then a dive into the calorie ring.
  const dive = interpolate(t, [66, 90], [0, 1], { ...clamp, easing: (q) => q * q * q });
  const z = 1 + 0.03 * (t / 90) + 3.4 * dive;
  return (
    <AbsoluteFill style={{ transformOrigin: '560px 600px', transform: `scale(${z})` }}>
      <HookScene t={t} />
    </AbsoluteFill>
  );
}

/** The food scan: Green snaps the plate, the real "Before the scan" dialog fills in, a scan
 *  sweep, then the real estimate (610 kcal, P34 F22 C71) with the kcal field highlighted. */
function Scan({ f }: { f: number }) {
  const t = f - SC[0];
  const flash = interpolate(t, [10, 12, 20], [0, 0.85, 0], clamp);
  const sceneOut = interpolate(t, [18, 28], [1, 0], clamp);
  const dlgIn = interpolate(t, [20, 34], [0, 1], { ...clamp, easing: outCubic });
  const typed = interpolate(t, [30, 52], [0, 1], clamp);
  const sweep = interpolate(t, [52, 66], [0, 1], { ...clamp, easing: smooth });
  const toResult = interpolate(t, [62, 72], [0, 1], { ...clamp, easing: smooth });
  const hl = interpolate(t, [72, 80], [0, 1], { ...clamp, easing: outCubic });
  const pulse = 0.5 + 0.5 * Math.sin(t / 3);
  // Dialog sizes in px (2 px per CSS px), shown at a scale that fits the reel.
  const k = 0.88;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 55%, #1a2e29 0%, #0b0f0f 72%)' }} />
      <AbsoluteFill style={{ opacity: sceneOut }}>
        <ScanIntro t={t} flash={flash} />
      </AbsoluteFill>
      {flash > 0 ? <AbsoluteFill style={{ background: '#ffffff', opacity: flash }} /> : null}

      {/* 1. Before the scan (real dialog) */}
      <div
        style={{
          position: 'absolute',
          left: 540 - 512 * k,
          top: 330,
          width: 1024,
          height: 1232,
          transformOrigin: '0 0',
          transform: `scale(${k * (0.94 + 0.06 * dlgIn)})`,
          opacity: dlgIn * (1 - toResult),
          borderRadius: 32,
          boxShadow: `0 60px 120px -40px rgba(0,0,0,0.95), 0 0 80px -30px ${BRAND}77`,
        }}
      >
        <Board name="scan" radius={32} />
        {/* The description appears as if typed */}
        <div style={{ position: 'absolute', left: 48 + 940 * typed, top: 318, width: 940 * (1 - typed) + 4, height: 64, background: '#121617' }} />
        {/* Scan sweep */}
        {sweep > 0 && sweep < 1 ? (
          <div style={{ position: 'absolute', left: 0, right: 0, top: 1232 * sweep - 4, height: 8, background: BRAND, boxShadow: `0 0 40px 10px ${BRAND}99`, borderRadius: 4 }} />
        ) : null}
      </div>

      {/* 2. The estimate (real dialog) */}
      <div
        style={{
          position: 'absolute',
          left: 540 - 448 * k,
          top: 360,
          width: 896,
          height: 1120,
          transformOrigin: '0 0',
          transform: `scale(${k * (0.94 + 0.06 * toResult)})`,
          opacity: toResult,
          borderRadius: 32,
          boxShadow: `0 60px 120px -40px rgba(0,0,0,0.95), 0 0 80px -30px ${BRAND}77`,
        }}
      >
        <Board name="result" radius={32} />
        {/* Highlight the estimate: kcal and macros */}
        <div style={{ position: 'absolute', left: 44, top: 560, width: 808, height: 92, borderRadius: 22, border: `4px solid ${BRAND}`, opacity: hl, boxShadow: `0 0 ${20 + 20 * pulse}px ${BRAND}aa` }} />
        <div style={{ position: 'absolute', left: 44, top: 728, width: 808, height: 92, borderRadius: 22, border: `3px solid ${BRAND}88`, opacity: hl * 0.8 }} />
      </div>
    </AbsoluteFill>
  );
}

function Interface({ f }: { f: number }) {
  const t = f - S2[0];
  // One card at a time: calories (camera glides down to the macros), the meals, the water.
  const card = (from: number, to: number) => ({
    inP: interpolate(t, [from, from + 14], [0, 1], { ...clamp, easing: outCubic }),
    out: interpolate(t, [to - 10, to], [0, 1], { ...clamp, easing: smooth }),
  });
  const c1 = card(0, 60);
  const c2 = card(54, 110);
  const c3 = card(999, 1000);
  const calPan = interpolate(t, [10, 52], [0, 1], { ...clamp, easing: smooth });
  const show = (c: { inP: number; out: number }) => ({ opacity: c.inP * (1 - c.out), dy: (1 - c.inP) * 140 - c.out * 160, scale: (0.92 + 0.08 * c.inP) * (1 - 0.06 * c.out) });
  const a = show(c1);
  const b = show(c2);
  const w = show(c3);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 45%, #1f4a3d 0%, #0d1513 70%)' }} />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <Bokeh id="ib" t={t} area={[-100, 100, 1280, 1700]} colors={['#d6ffee', BRAND]} n={22} size={[40, 140]} opacity={0.22} />
      </svg>
      {t < 18 ? (
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
          <circle cx={540} cy={900} r={interpolate(t, [0, 18], [700, 220], clamp)} fill="none" stroke={BRAND} strokeWidth={8} opacity={1 - t / 18} />
        </svg>
      ) : null}
      {a.opacity > 0.01 ? (
        <Panel w={960} h={760} x={540} y={820 + a.dy} scale={a.scale} opacity={a.opacity} tilt={8 * (1 - c1.inP)}>
          <div style={{ transform: `translate(9px, ${9 - calPan * 360}px)` }}>
            <Board name="calories" />
          </div>
        </Panel>
      ) : null}
      {b.opacity > 0.01 ? (
        <Panel w={960} h={580} x={540} y={820 + b.dy} scale={b.scale} opacity={b.opacity}>
          <div style={{ transform: 'translate(9px, 9px)' }}>
            <Board name="meals" />
          </div>
        </Panel>
      ) : null}
      {w.opacity > 0.01 ? (
        <Panel w={960} h={580} x={540} y={820 + w.dy} scale={w.scale} opacity={w.opacity}>
          <div style={{ transform: 'translate(-18px, 9px)' }}>
            <Board name="water" />
          </div>
        </Panel>
      ) : null}
    </AbsoluteFill>
  );
}

function Park({ f }: { f: number }) {
  return <StepsScene t={f - S3[0]} />;
}

function Weight({ f }: { f: number }) {
  const t = f - S4[0];
  const digits = interpolate(t, [16, 30], [86.0, 84.6], clamp);
  const toUi = interpolate(t, [32, 44], [0, 1], { ...clamp, easing: smooth });
  // Weight board is 1916×1118 px. Camera: whole card at 0.5, then onto the chart and along it.
  const k1 = interpolate(t, [46, 58], [0, 1], { ...clamp, easing: smooth });
  const k2 = interpolate(t, [58, 88], [0, 1], { ...clamp, easing: smooth });
  const z = 0.5 + 0.5 * k1;
  const cx = 958 + (700 - 958) * k1 + (1250 - 700) * k2;
  const cy = 559 + (830 - 559) * k1;
  const W = 960;
  const H = 640;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ opacity: 1 - toUi }}>
        <WeighScene t={t} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 260, textAlign: 'center', fontFamily: font, fontSize: 130, fontWeight: 200, color: BRAND, opacity: interpolate(t, [16, 22], [0, 1], clamp), textShadow: `0 0 40px ${BRAND}88` }}>
          {digits.toFixed(1)} <span style={{ fontSize: 60 }}>kg</span>
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: toUi, background: 'radial-gradient(ellipse 80% 60% at 50% 45%, #1f4a3d 0%, #0d1513 70%)' }}>
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
          <Bokeh id="wbk" t={t} area={[-100, 100, 1280, 1700]} colors={['#d6ffee', BRAND]} n={18} size={[40, 140]} opacity={0.2} />
        </svg>
        <Panel w={W} h={H} x={540} y={820} scale={0.92 + 0.08 * toUi} opacity={1}>
          <div style={{ position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', transform: `translate(${W / 2 - cx * z}px, ${H / 2 - cy * z}px) scale(${z})` }}>
            <Board name="weight" />
          </div>
        </Panel>
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/** One device of the finale row with its label. */
function Device({ kind, x, p, src }: { kind: 'laptop' | 'phone'; x: number; p: number; src: string }) {
  const rise = (1 - p) * 120;
  const glow = `0 40px 80px -30px rgba(0,0,0,0.95), 0 0 60px -20px ${BRAND}88`;
  if (kind === 'laptop') {
    const w = 440;
    const h = 280;
    return (
      <div style={{ position: 'absolute', left: x - w / 2, top: 600 + rise, width: w, opacity: p, transform: `scale(${0.9 + 0.1 * p})` }}>
        <div style={{ width: w, height: h, borderRadius: 18, background: '#0d1014', border: '3px solid #3a4148', padding: 10, boxSizing: 'border-box', boxShadow: glow }}>
          <div style={{ width: '100%', height: '100%', borderRadius: 8, overflow: 'hidden', background: '#121617' }}>
            <Img src={staticFile(src)} style={{ display: 'block', width: '102%', marginLeft: '-1%' }} />
          </div>
        </div>
        <div style={{ margin: '0 -36px', height: 16, borderRadius: '0 0 18px 18px', background: 'linear-gradient(180deg, #4a5257, #23282b)' }} />
      </div>
    );
  }
  const w = 170;
  const h = 360;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: 560 + rise, width: w, height: h, opacity: p, transform: `scale(${0.9 + 0.1 * p})`, borderRadius: 30, background: '#0d1014', border: '3px solid #3a4148', padding: 7, boxSizing: 'border-box', boxShadow: glow }}>
      <div style={{ width: '100%', height: '100%', borderRadius: 23, overflow: 'hidden', background: '#0b0d0e' }}>
        <Img src={staticFile(src)} style={{ display: 'block', width: '100%' }} />
      </div>
    </div>
  );
}

function PlatformLabel({ Icon, x, title, sub, p }: { Icon: LucideIcon; x: number; title: string; sub: string; p: number }) {
  return (
    <div style={{ position: 'absolute', left: x - 120, top: 950 + (1 - p) * 20, width: 240, textAlign: 'center', fontFamily: font, opacity: p }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontSize: 32, fontWeight: 300, color: INK }}>
        <Icon size={30} strokeWidth={1.6} color={BRAND} />
        {title}
      </div>
      <div style={{ marginTop: 4, fontSize: 20, fontWeight: 300, color: MUTED, letterSpacing: '0.06em' }}>{sub}</div>
    </div>
  );
}

function Finale({ f }: { f: number }) {
  const t = f - S5[0];
  const { fps } = useVideoConfig();
  const log = win(f, S5[0] + 6, S5[0] + 40, 6);
  const poseA: Pose = mixPose({ ...STAND, head: -6 }, { ...STAND, lean: 8, head: 22, armBack: [44, 84], armFront: [38, 90] }, log);
  const cheer = interpolate(t, [42, 54], [0, 1], { ...clamp, easing: smooth });
  const up: Pose = { ...STAND, armBack: [-150, 10], armFront: [150, -10], head: -12 };
  const geoA = figureGeometry(300, STAGE_FLOOR, poseA, 1);
  const tick = spring({ frame: t - 26, fps, config: { damping: 11 } });
  const titleIn = interpolate(t, [44, 58], [0, 1], { ...clamp, easing: outCubic });
  // Then the platforms: the stage dims, devices rise one by one.
  const dim = interpolate(t, [66, 84], [0, 1], { ...clamp, easing: smooth });
  const dev = (at: number) => spring({ frame: t - at, fps, config: { damping: 14, mass: 0.9 } });
  const web = dev(76);
  const ios = dev(90);
  const android = dev(104);
  const line2 = interpolate(t, [112, 126], [0, 1], { ...clamp, easing: outCubic });
  const sweep = interpolate(t, [130, 170], [-30, 130], clamp);
  return (
    <AbsoluteFill>
      <FinaleStage t={t} icons={1 - dim} />
      <AbsoluteFill style={{ opacity: 1 - dim, transform: `translateY(${dim * 120}px) scale(${1 - 0.12 * dim})`, transformOrigin: '540px 1380px' }}>
        <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
          <ellipse cx={300} cy={STAGE_FLOOR + 4} rx={110} ry={12} fill="#000" opacity={0.6} />
          <ellipse cx={780} cy={STAGE_FLOOR + 4} rx={110} ry={12} fill="#000" opacity={0.6} />
          <Figure id="fa" x={300} floor={STAGE_FLOOR} pose={mixPose(poseA, up, cheer)} facing={1} {...GREY} glow={0.3 * cheer} />
          <Figure id="fb" x={780} floor={STAGE_FLOOR} pose={mixPose({ ...STAND, head: -10 }, up, cheer)} facing={-1} {...GREEN} glow={0.5} />
          {log > 0.1 ? (
            <g opacity={log}>
              <rect x={geoA.armFront.hand.x - 18} y={geoA.armFront.hand.y - 40} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
              <rect x={geoA.armFront.hand.x - 13} y={geoA.armFront.hand.y - 34} width={26} height={50} rx={5} fill={BRAND} opacity={0.85} />
            </g>
          ) : null}
        </svg>
        {t > 26 && t < 60 ? (
          <div style={{ position: 'absolute', left: geoA.head.x - 40, top: geoA.head.y - 220, width: 80, height: 80, borderRadius: 40, background: BRAND, display: 'grid', placeItems: 'center', transform: `scale(${tick})`, boxShadow: `0 0 30px ${BRAND}`, opacity: interpolate(t, [50, 60], [1, 0], clamp) }}>
            <Check size={48} strokeWidth={3} color="#07110d" />
          </div>
        ) : null}
      </AbsoluteFill>

      {/* Devices: web in the middle, iPhone left, Android right */}
      {dim > 0.01 ? (
        <>
          <div style={{ position: 'absolute', left: 140, right: 140, top: 1000, height: 40, background: `radial-gradient(ellipse at center, ${BRAND}44, transparent 70%)`, opacity: dim, filter: 'blur(10px)' }} />
          <Device kind="phone" x={185} p={ios} src="appstore/05-nutrition.webp" />
          <Device kind="laptop" x={540} p={web} src="web/cal-a1.jpg" />
          <Device kind="phone" x={895} p={android} src="play/05-nutrition.png" />
          <PlatformLabel Icon={Smartphone} x={185} title="iPhone" sub="App Store" p={ios} />
          <PlatformLabel Icon={Globe} x={540} title="Web" sub="mindkeep.cloud" p={web} />
          <PlatformLabel Icon={Smartphone} x={895} title="Android" sub="Google Play" p={android} />
        </>
      ) : null}

      {/* Title: the promise first, then where to find it */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300, textAlign: 'center', fontFamily: font, opacity: titleIn, transform: `translateY(${(1 - titleIn) * 18}px)` }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 18 }}>
          <Img src={staticFile('logo.svg')} style={{ width: 76, height: 76, borderRadius: 18, boxShadow: `0 0 30px -6px ${BRAND}` }} />
          <span style={{ fontSize: 76, fontWeight: 200, color: INK }}>MindKeep</span>
        </div>
        <div style={{ position: 'relative', height: 60, marginTop: 14 }}>
          <div style={{ position: 'absolute', left: 0, right: 0, fontSize: 44, fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', opacity: 1 - line2 }}>
            Better habits start with awareness.
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, fontSize: 44, fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(105deg, transparent ${sweep - 12}%, #ffffff ${sweep}%, transparent ${sweep + 12}%), linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', opacity: line2, transform: `translateY(${(1 - line2) * 14}px)` }}>
            On the web, iPhone & Android.
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
}

function Caption({ f, from, to, text }: { f: number; from: number; to: number; text: string }) {
  if (f < from || f > to) return null;
  const out = interpolate(f, [to - 10, to], [1, 0], clamp);
  return (
    <div style={{ position: 'absolute', left: 50, right: 50, top: 270, textAlign: 'center', fontFamily: font, opacity: out }}>
      {text.split(' ').map((w, k) => {
        const p = interpolate(f, [from + k * 3, from + k * 3 + 14], [0, 1], { ...clamp, easing: outCubic });
        return (
          <span key={k} style={{ display: 'inline-block', margin: '0 0.12em', fontSize: 70, lineHeight: '80px', fontWeight: 300, color: INK, opacity: p, transform: `translateY(${(1 - p) * 22}px)`, filter: `blur(${(1 - p) * 8}px)`, textShadow: '0 4px 30px rgba(0,0,0,0.7)' }}>
            {w}
          </span>
        );
      })}
    </div>
  );
}

export function Nutrition({ guides = false }: { guides?: boolean }) {
  const f = useCurrentFrame();
  const sounds: { name: string; at: number; volume?: number }[] = [
    ...[18, 30, 42, 54].map((at) => ({ name: 'thump', at, volume: 0.28 })),
    { name: 'whoosh', at: 66, volume: 0.3 },
    { name: 'shutter', at: SC[0] + 10, volume: 0.45 },
    ...[0, 4, 8, 12, 16, 20].map((d) => ({ name: 'key', at: SC[0] + 32 + d, volume: 0.18 })),
    { name: 'rewind', at: SC[0] + 52, volume: 0.18 },
    { name: 'ping', at: SC[0] + 70, volume: 0.35 },
    { name: 'tick', at: SC[0] + 74, volume: 0.4 },
    { name: 'whoosh', at: S2[0] + 54, volume: 0.16 },
    { name: 'tick', at: S2[0] + 62, volume: 0.3 },
    { name: 'whoosh', at: S3[0] - 4, volume: 0.28 },
    ...Array.from({ length: 8 }, (_, k) => ({ name: 'step', at: S3[0] + 4 + k * 8, volume: 0.12 })),
    { name: 'thump', at: S4[0] + 16, volume: 0.25 },
    { name: 'ping', at: S4[0] + 30, volume: 0.3 },
    { name: 'whoosh', at: S4[0] + 34, volume: 0.2 },
    { name: 'tick', at: S5[0] + 26, volume: 0.45 },
    { name: 'win', at: S5[0] + 42, volume: 0.3 },
    { name: 'whoosh', at: S5[0] + 70, volume: 0.2 },
    ...[76, 90, 104].map((d) => ({ name: 'tick', at: S5[0] + d, volume: 0.38 })),
    { name: 'ping', at: S5[0] + 114, volume: 0.3 },
  ];
  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      <Sfx name="beat-nutrition" at={0} volume={0.5} />
      {sounds.map((x, i) => (
        <Sfx key={i} name={x.name} at={x.at} volume={(x.volume ?? 1) * 0.7} />
      ))}
      <AbsoluteFill style={{ opacity: fadeScene(f, S1) }}>{f < S1[1] + 10 ? <Kitchen f={f} /> : null}</AbsoluteFill>
      <AbsoluteFill style={{ opacity: fadeScene(f, SC) }}>{f > SC[0] - 10 && f < SC[1] + 10 ? <Scan f={f} /> : null}</AbsoluteFill>
      <AbsoluteFill style={{ opacity: fadeScene(f, S2) }}>{f > S2[0] - 10 && f < S2[1] + 10 ? <Interface f={f} /> : null}</AbsoluteFill>
      <AbsoluteFill style={{ opacity: fadeScene(f, S3) }}>{f > S3[0] - 10 && f < S3[1] + 10 ? <Park f={f} /> : null}</AbsoluteFill>
      <AbsoluteFill style={{ opacity: fadeScene(f, S4) }}>{f > S4[0] - 10 && f < S4[1] + 10 ? <Weight f={f} /> : null}</AbsoluteFill>
      <AbsoluteFill style={{ opacity: interpolate(f, [S5[0] - 8, S5[0] + 6], [0, 1], clamp) }}>{f > S5[0] - 10 ? <Finale f={f} /> : null}</AbsoluteFill>

      <Caption f={f} from={0} to={64} text="What's on your plate?" />
      <Caption f={f} from={SC[0] + 22} to={SC[1] - 4} text="Snap or describe it." />
      <Caption f={f} from={S2[0] + 6} to={S2[1] - 4} text="Know what you eat." />
      <Caption f={f} from={S3[0] + 6} to={S3[1] - 4} text="Move a little more." />
      <Caption f={f} from={S4[0] + 36} to={S4[1] - 4} text="Watch the trend, not the day." />

      <LightLeak t={f} color="#d6ffee" opacity={0.1} />
      <Finish frame={f} />
      {guides ? <SafeZones /> : null}
    </AbsoluteFill>
  );
}
