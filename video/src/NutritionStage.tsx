import { Apple, Carrot, Coffee, Cookie, Croissant, Droplet, Egg, Fish, Footprints, Pizza, Salad, Sandwich, Scale, Utensils, type LucideIcon } from 'lucide-react';
import { interpolate, spring } from 'remotion';
import { BRAND, BRAND_DEEP, INK, MUTED, clamp, font, outCubic, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';

// The nutrition reel's world, drawn in the app's own language: near-black surfaces, a mint accent,
// thin line icons, glassy cards and rings. No realistic food or rooms; everything is "UI made
// physical": a glowing stage floor with a perspective grid, icons that float, fall and fill rings.

export const STAGE_FLOOR = 1380;
const PINK = '#ff9aa6';
const GREY = { color: '#b6bbbc', light: '#f6f7f6', dark: '#5f6566' };
const GREEN = { color: BRAND, light: '#effff7', dark: '#2f8f65' };
const FOODS: LucideIcon[] = [Apple, Salad, Fish, Egg, Carrot, Croissant, Coffee, Sandwich];

/** Background: deep green-black, a perspective grid on the floor, a soft horizon glow. */
export function Stage({ id, t, scroll = 0, glow = 1 }: { id: string; t: number; scroll?: number; glow?: number }) {
  const vx = 540;
  const vy = 980;
  return (
    <g>
      <defs>
        <radialGradient id={`${id}-bg`} cx="0.5" cy="0.42" r="0.8">
          <stop offset="0%" stopColor="#173029" />
          <stop offset="55%" stopColor="#0e1916" />
          <stop offset="100%" stopColor="#080b0a" />
        </radialGradient>
        <linearGradient id={`${id}-floor`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0f1a17" />
          <stop offset="100%" stopColor="#070a09" />
        </linearGradient>
        <linearGradient id={`${id}-fade`} x1="0" x2="0" y1={vy} y2={1920} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0} />
          <stop offset="35%" stopColor={BRAND} stopOpacity={0.18} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0.05} />
        </linearGradient>
        <radialGradient id={`${id}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.35} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={-200} y={-200} width={1480} height={2400} fill={`url(#${id}-bg)`} />
      {/* Floating dust in the light */}
      {Array.from({ length: 40 }, (_, k) => {
        const y = 200 + ((rand(k) * 1100 + t * (0.3 + rand(k + 4) * 0.6)) % 1100);
        const x = rand(k * 3) * 1080;
        return <circle key={k} cx={x} cy={y} r={1 + rand(k * 7) * 1.8} fill={BRAND} opacity={0.25 * Math.abs(Math.sin(t / 18 + k))} />;
      })}
      <ellipse cx={vx} cy={STAGE_FLOOR - 10} rx={620} ry={160} fill={`url(#${id}-halo)`} opacity={0.6 * glow} />
      {/* Floor with a perspective grid that can scroll towards the viewer */}
      <rect x={-200} y={STAGE_FLOOR} width={1480} height={800} fill={`url(#${id}-floor)`} />
      <g stroke={`url(#${id}-fade)`} strokeWidth={2}>
        {Array.from({ length: 17 }, (_, k) => {
          const x = -1400 + k * 225;
          return <line key={`v${k}`} x1={vx + (x - vx) * 0.12} y1={STAGE_FLOOR} x2={x} y2={1920} />;
        })}
        {Array.from({ length: 9 }, (_, k) => {
          const p = ((k + (scroll / 120) % 1) / 9) ** 2;
          const y = STAGE_FLOOR + p * 560;
          return <line key={`h${k}`} x1={-200} y1={y} x2={1280} y2={y} strokeOpacity={0.4 + p} />;
        })}
      </g>
      <rect x={-200} y={STAGE_FLOOR - 1} width={1480} height={2} fill={BRAND} opacity={0.35} />
    </g>
  );
}

/** A figure with a soft contact shadow and a glossy reflection in the floor. */
export function Actor({ id, x, pose, facing, green, lift = 0, glow = 0.45, children }: { id: string; x: number; pose: Pose; facing: 1 | -1; green?: boolean; lift?: number; glow?: number; children?: React.ReactNode }) {
  const c = green ? GREEN : GREY;
  return (
    <g>
      <ellipse cx={x} cy={STAGE_FLOOR + 4} rx={120 - lift * 0.8} ry={13} fill="#000" opacity={0.7 - lift * 0.004} style={{ filter: 'blur(5px)' }} />
      <g transform={`translate(0 ${2 * STAGE_FLOOR}) scale(1 -1)`} opacity={0.16} style={{ filter: 'blur(3px)' }}>
        <Figure id={`${id}r`} x={x} floor={STAGE_FLOOR - lift} pose={pose} facing={facing} {...c} />
      </g>
      <Figure id={id} x={x} floor={STAGE_FLOOR - lift} pose={pose} facing={facing} {...c} glow={green ? glow : 0}>
        {children}
      </Figure>
    </g>
  );
}

/** A lucide line icon placed inside an SVG scene, inside a small glass disc. */
export function Chip({ Icon, x, y, size = 64, color = BRAND, opacity = 1, scale = 1, disc = true }: { Icon: LucideIcon; x: number; y: number; size?: number; color?: string; opacity?: number; scale?: number; disc?: boolean }) {
  const r = size * 0.78;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
      {disc ? <circle r={r} fill="#0d1513" stroke={color} strokeOpacity={0.45} strokeWidth={2} /> : null}
      {disc ? <circle r={r} fill={color} opacity={0.06} /> : null}
      <Icon x={-size / 2} y={-size / 2} width={size} height={size} color={color} strokeWidth={1.6} />
    </g>
  );
}

/** Progress ring like the app's, with a label in the middle. */
export function Ring({ x, y, r, p, label, sub, width = 16 }: { x: number; y: number; r: number; p: number; label: string; sub: string; width?: number }) {
  const c = 2 * Math.PI * r;
  return (
    <g>
      <circle cx={x} cy={y} r={r + 40} fill={BRAND} opacity={0.05 * p} style={{ filter: 'blur(20px)' }} />
      <circle cx={x} cy={y} r={r} fill="#0b1210" opacity={0.9} />
      <circle cx={x} cy={y} r={r} fill="none" stroke="#ffffff" strokeOpacity={0.08} strokeWidth={width} />
      <circle cx={x} cy={y} r={r} fill="none" stroke={BRAND} strokeWidth={width} strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform={`rotate(-90 ${x} ${y})`} style={{ filter: `drop-shadow(0 0 12px ${BRAND}aa)` }} />
      <text x={x} y={y + 14} textAnchor="middle" fontFamily={font} fontSize={r * 0.38} fontWeight={200} fill={INK}>
        {label}
      </text>
      <text x={x} y={y + 14 + r * 0.3} textAnchor="middle" fontFamily={font} fontSize={r * 0.15} fontWeight={300} fill={MUTED} letterSpacing="0.1em">
        {sub}
      </text>
    </g>
  );
}

// ---------------------------------------------------------------- Scene 1: the hook (90 frames)
const MEALS = [
  { at: 16, Icon: Apple, kcal: 95 },
  { at: 28, Icon: Salad, kcal: 410 },
  { at: 40, Icon: Fish, kcal: 640 },
  { at: 52, Icon: Croissant, kcal: 505 },
];
export function HookScene({ t }: { t: number }) {
  const ring = { x: 560, y: 600, r: 150 };
  const total = MEALS.reduce((sum, m) => sum + (t >= m.at + 12 ? m.kcal : 0), 0);
  const ringP = interpolate(total, [0, 2300], [0, 1]);
  const ringIn = interpolate(t, [6, 18], [0, 1], { ...clamp, easing: outCubic });
  // Grey: icons orbit his head with "?" — he doesn't know what they are worth.
  const think = Math.sin(t / 5) * 6;
  const poseA: Pose = { ...STAND, lean: 4, head: 14 + think * 0.4, armBack: [8, 14], armFront: [112, 78] };
  const geoA = figureGeometry(250, STAGE_FLOOR, poseA, 1);
  // Green: reaches up for each meal as it falls, then a small nod.
  const reach = Math.max(0, ...MEALS.map((m) => interpolate(t, [m.at - 6, m.at, m.at + 10], [0, 1, 0], clamp)));
  const poseB = mixPose({ ...STAND, head: -6, armBack: [6, 10], armFront: [-4, 12] }, { ...STAND, lean: -6, head: -18, armBack: [10, 14], armFront: [150, -10] }, reach);
  const geoB = figureGeometry(820, STAGE_FLOOR, poseB, -1);
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <Stage id="hk" t={t} />
      <g opacity={ringIn} transform={`translate(${ring.x} ${ring.y}) scale(${0.85 + 0.15 * ringIn}) translate(${-ring.x} ${-ring.y})`}>
        <Ring x={ring.x} y={ring.y} r={ring.r} p={ringP} label={total.toLocaleString('en-US')} sub="/ 2,300 KCAL" />
      </g>
      {/* Grey's orbit of unknowns */}
      {FOODS.slice(0, 6).map((Icon, k) => {
        const a = ((k * 60 + t * 3.4) * Math.PI) / 180;
        const x = geoA.head.x + Math.cos(a) * 150;
        const y = geoA.head.y - 20 + Math.sin(a) * 90;
        return <Chip key={k} Icon={Icon} x={x} y={y} size={40} color={Math.sin(a) > 0 ? '#8d918f' : '#c9cbca'} opacity={0.9} />;
      })}
      <text x={geoA.head.x} y={geoA.head.y - 150 + Math.sin(t / 6) * 6} textAnchor="middle" fontFamily={font} fontSize={64} fontWeight={200} fill={PINK}>
        ?
      </text>
      <Actor id="hA" x={250} pose={poseA} facing={1} />
      <Actor id="hB" x={820} pose={poseB} facing={-1} green />
      {/* Meals fall to Green; each becomes "+kcal" and flies into the ring */}
      {MEALS.map((m, k) => {
        const fall = interpolate(t, [m.at - 16, m.at], [0, 1], { ...clamp, easing: (q) => q * q });
        const fly = interpolate(t, [m.at + 2, m.at + 12], [0, 1], { ...clamp, easing: smooth });
        if (t < m.at - 16 || t > m.at + 14) return null;
        const hand = geoB.armFront.hand;
        const x = fly > 0 ? hand.x + (ring.x - hand.x) * fly : hand.x;
        const y = fly > 0 ? hand.y - 60 + (ring.y - hand.y + 60) * fly : 120 + (hand.y - 60 - 120) * fall;
        return (
          <g key={k}>
            <Chip Icon={m.Icon} x={x} y={y} size={56} scale={1 - 0.5 * fly} />
            {fly > 0 ? (
              <text x={x} y={y - 70} textAnchor="middle" fontFamily={font} fontSize={34} fontWeight={300} fill={BRAND} opacity={1 - fly}>
                +{m.kcal}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- Scan intro (first 28 frames)
export function ScanIntro({ t, flash }: { t: number; flash: number }) {
  const phonePose: Pose = { ...STAND, lean: 10, head: 30, armBack: [20, 30], armFront: [100, 20] };
  const geo = figureGeometry(800, STAGE_FLOOR, phonePose, -1);
  const ph = geo.armFront.hand;
  const plate = { x: 400, y: 1240 };
  const spin = t * 1.2;
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <Stage id="si" t={t + 90} />
      {/* Pedestal with a line-art plate */}
      <ellipse cx={plate.x} cy={STAGE_FLOOR} rx={170} ry={30} fill={BRAND} opacity={0.12} style={{ filter: 'blur(8px)' }} />
      <rect x={plate.x - 130} y={plate.y + 40} width={260} height={STAGE_FLOOR - plate.y - 40} fill="#0d1513" stroke={BRAND} strokeOpacity={0.25} strokeWidth={2} />
      <ellipse cx={plate.x} cy={plate.y + 40} rx={130} ry={26} fill="#101c18" stroke={BRAND} strokeOpacity={0.4} strokeWidth={2} />
      <g transform={`translate(${plate.x} ${plate.y})`}>
        <ellipse rx={150} ry={40} fill="none" stroke={BRAND} strokeWidth={3} />
        <ellipse rx={110} ry={28} fill="none" stroke={BRAND} strokeOpacity={0.4} strokeWidth={2} />
        {[Salad, Fish, Egg].map((Icon, k) => (
          <Icon key={k} x={-80 + k * 60 - 22} y={-70 + Math.sin(t / 8 + k) * 4} width={44} height={44} color={BRAND} strokeWidth={1.6} />
        ))}
        <ellipse rx={150 + 20 * Math.sin(spin / 10)} ry={40} fill="none" stroke={BRAND} strokeOpacity={0.15} strokeWidth={8} />
      </g>
      <Actor id="siB" x={800} pose={phonePose} facing={-1} green />
      <rect x={ph.x - 20} y={ph.y - 36} width={40} height={68} rx={9} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
      <rect x={ph.x - 15} y={ph.y - 30} width={30} height={56} rx={6} fill={BRAND} opacity={0.85} />
      <polygon points={`${ph.x - 16},${ph.y + 10} ${ph.x + 10},${ph.y + 20} ${plate.x + 160},${plate.y} ${plate.x - 160},${plate.y}`} fill={BRAND} opacity={0.08 + 0.5 * flash} />
    </svg>
  );
}

// ---------------------------------------------------------------- Steps (70 frames)
export function StepsScene({ t }: { t: number }) {
  const s = t * 14;
  const phase = (t / 8) * Math.PI;
  const run = (ph: number): Pose => ({
    lean: 14,
    head: -4,
    armBack: [40 * Math.sin(ph), 70],
    armFront: [-40 * Math.sin(ph), 70],
    legBack: [-40 * Math.sin(ph), -10 - 50 * Math.max(0, -Math.cos(ph))],
    legFront: [40 * Math.sin(ph), -10 - 50 * Math.max(0, Math.cos(ph))],
    plant: 0,
  });
  const bob = (ph: number) => 14 * Math.abs(Math.sin(ph));
  const steps = Math.round(interpolate(t, [0, 60], [6240, 10000], clamp));
  const p = steps / 10000;
  const xA = 330 + 24 * Math.sin(t / 24);
  const xB = 660 + 18 * Math.sin(t / 30);
  const ghost = (x: number, ph: number, id: string, green: boolean) =>
    [6, 3].map((back, i) => (
      <g key={id + back} opacity={0.12 * (i + 1)} style={{ filter: 'blur(2px)' }}>
        <Figure id={`${id}g${back}`} x={x - back * 9} floor={STAGE_FLOOR - bob(ph - (back / 8) * Math.PI)} pose={run(ph - (back / 8) * Math.PI)} facing={1} {...(green ? GREEN : GREY)} />
      </g>
    ));
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <Stage id="st" t={t} scroll={s} />
      {/* Footprints left behind on the floor, sliding away */}
      {Array.from({ length: 8 }, (_, k) => {
        const x = ((k * 150 - s) % 1200 + 1200) % 1200 - 120;
        return <Footprints key={k} x={x} y={STAGE_FLOOR + 20} width={44} height={44} color={BRAND} strokeWidth={1.6} opacity={0.35} />;
      })}
      {/* Line icons drifting past in the background (parallax) */}
      {[Droplet, Footprints, Apple, Salad, Coffee, Carrot].map((Icon, k) => {
        const x = ((k * 260 - s * 0.4) % 1560 + 1560) % 1560 - 200;
        const y = 820 + (k % 3) * 120;
        return <Chip key={k} Icon={Icon} x={x} y={y} size={40} opacity={0.35} />;
      })}
      <Ring x={540} y={620} r={130} p={p} label={steps.toLocaleString('en-US')} sub="/ 10,000 STEPS" width={14} />
      {ghost(xA, phase + 1.2, 'sa', false)}
      {ghost(xB, phase, 'sb', true)}
      <Actor id="sA" x={xA} pose={run(phase + 1.2)} facing={1} lift={bob(phase + 1.2)} />
      <Actor id="sB" x={xB} pose={run(phase)} facing={1} green lift={bob(phase)} />
    </svg>
  );
}

// ---------------------------------------------------------------- Weigh-in (first ~40 frames)
const WEIGHTS = [86.0, 85.8, 85.9, 85.5, 85.4, 85.1, 85.2, 84.9, 84.6];
export function WeighScene({ t }: { t: number }) {
  const onScale = interpolate(t, [4, 18], [0, 1], { ...clamp, easing: smooth });
  const pose: Pose = mixPose({ ...STAND, lean: 4, head: 10 }, { ...STAND, lean: 6, head: 26, armBack: [6, 10], armFront: [4, 12] }, onScale);
  const draw = interpolate(t, [10, 34], [0, 1], { ...clamp, easing: smooth });
  const x0 = 120;
  const x1 = 960;
  const yOf = (w: number) => 820 + (86.2 - w) * 120;
  const pts = WEIGHTS.map((w, k) => ({ x: x0 + ((x1 - x0) * k) / (WEIGHTS.length - 1), y: yOf(w) }));
  const path = pts.map((q, k) => `${k ? 'L' : 'M'}${q.x},${q.y}`).join(' ');
  const len = 1100;
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <Stage id="wg" t={t} />
      {/* The trend draws itself across the room */}
      <path d={path} fill="none" stroke={BRAND} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${len * draw} ${len}`} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
      {pts.map((q, k) => {
        const on = draw * (WEIGHTS.length - 1) >= k;
        return on ? <circle key={k} cx={q.x} cy={q.y} r={k === pts.length - 1 ? 14 : 8} fill={k === pts.length - 1 ? '#0b1210' : BRAND} stroke={BRAND} strokeWidth={4} /> : null;
      })}
      {/* Minimal scale: a glowing platform */}
      <ellipse cx={540} cy={STAGE_FLOOR + 6} rx={190} ry={22} fill={BRAND} opacity={0.18 + 0.2 * onScale} style={{ filter: 'blur(6px)' }} />
      <rect x={380} y={STAGE_FLOOR - 26} width={320} height={30} rx={14} fill="#0d1513" stroke={BRAND} strokeOpacity={0.6} strokeWidth={2} />
      <Scale x={518} y={STAGE_FLOOR - 24} width={44} height={26} color={BRAND} strokeWidth={1.6} />
      <Actor id="wB" x={540} pose={pose} facing={-1} green lift={26 + 40 * (1 - onScale)} />
    </svg>
  );
}

// ---------------------------------------------------------------- Finale background
export function FinaleStage({ t, icons: iconsOpacity = 1 }: { t: number; icons?: number }) {
  const icons: LucideIcon[] = [Apple, Droplet, Footprints, Salad, Scale, Fish, Coffee, Utensils, Carrot, Cookie, Egg, Pizza];
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <Stage id="fn" t={t} />
      <defs>
        <linearGradient id="fn-beam" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#d6ffee" stopOpacity={0.22} />
          <stop offset="100%" stopColor="#d6ffee" stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points="440,0 640,0 1000,1400 80,1400" fill="url(#fn-beam)" style={{ filter: 'blur(20px)' }} />
      {/* Icons orbit the pair on a tilted ring */}
      {icons.map((Icon, k) => {
        const a = (k / icons.length) * Math.PI * 2 + t / 45;
        const x = 540 + Math.cos(a) * 470;
        const y = 1060 + Math.sin(a) * 170;
        const depth = (Math.sin(a) + 1) / 2;
        return <Chip key={k} Icon={Icon} x={x} y={y} size={46} opacity={(0.35 + 0.55 * depth) * iconsOpacity} scale={0.7 + 0.4 * depth} />;
      })}
    </svg>
  );
}

export { BRAND_DEEP, spring };
