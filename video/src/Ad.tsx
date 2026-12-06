import { BookOpen, Check, Droplet, Home, NotebookPen, Repeat, Smartphone, Wallet, type LucideIcon } from 'lucide-react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { A_X, B_X, BRAND, BRAND_DEEP, CENTER, FLOOR, Finish, INK, MUTED, Reflection, Room, Sfx, clamp, font, outCubic, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { SafeZones } from './Money';

// Paid-ads cut of the launch, 20 s. Hook (0-2 s): Grey with worries spinning around his head.
// Green runs in, the phone slams into the centre, then a feature tour: one feature per 2 s bar,
// the phone flips between real iPhone screens, a big title says what it does. Finale: both
// cheer, confetti, "Free on iPhone & Android" with both stores. Text stays inside the area that
// Meta's ad UI leaves free (top ~260 px, bottom ~35 %).
export const AD_FRAMES = 600; // 20 s at 30 fps, 120 BPM (a bar = 60 frames)

const ALARM = '#ff9aa6';
const A_TINT = '#ffe6bd';
const BEAT = 15;

const ENTER = [34, 58] as const;
const SLAM = 72; // the phone lands in the centre
const FEATURES: { at: number; src: string; label: string; title: string; icon: LucideIcon }[] = [
  { at: 84, src: 'appstore/02-tasks.webp', label: 'TASKS', title: 'Plan your day.', icon: Check },
  { at: 144, src: 'appstore/03-review.webp', label: 'REVIEWS 3 · 7 · 30', title: 'Remember what you learn.', icon: BookOpen },
  { at: 204, src: 'appstore/04-habits.webp', label: 'HABITS', title: 'Build habits that stick.', icon: Repeat },
  { at: 264, src: 'appstore/05-nutrition.webp', label: 'FOOD & WATER', title: 'Eat well. Drink enough.', icon: Droplet },
  { at: 324, src: 'appstore/06-budget.webp', label: 'BUDGET', title: 'Know where money goes.', icon: Wallet },
  { at: 384, src: 'appstore/07-notes.webp', label: 'NOTES', title: 'Keep every idea.', icon: NotebookPen },
  { at: 444, src: 'appstore/01-home.webp', label: 'MINDKEEP', title: 'All of it. One calm app.', icon: Home },
];
const CHEER = 494;
const FINAL = 512;

const PHONE = { w: 340, h: 24 + 316 * (2000 / 923), x: CENTER, y: 840 };
const PHONE_SCALE = 1.12;

const win = (f: number, from: number, to: number, ease = 8) =>
  interpolate(f, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) * interpolate(f, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });
const arc = (f: number, at: number, len: number, h: number) => (f >= at && f < at + len ? h * Math.sin(((f - at) / len) * Math.PI) : 0);

const CHEER_POSE: Pose = { ...STAND, armBack: [-150, 10], armFront: [150, -10], head: -12 };
const ACHE: Pose = { ...STAND, lean: 6, head: 22, armBack: [100, 110], armFront: [110, 105] };
const LOOK: Pose = { ...STAND, lean: -2, head: -10, armBack: [6, 10], armFront: [4, 12] };
const HOLD_UP: Pose = { ...STAND, lean: -4, head: -12, armBack: [6, 10], armFront: [160, -10] };
function run(phase: number): Pose {
  return {
    lean: 14,
    head: -2,
    armBack: [40 * Math.sin(phase), 22],
    armFront: [-40 * Math.sin(phase), 22],
    legBack: [-40 * Math.sin(phase), -8 - 30 * Math.max(0, -Math.cos(phase))],
    legFront: [40 * Math.sin(phase), -8 - 30 * Math.max(0, Math.cos(phase))],
    plant: 0,
  };
}

function poseA(f: number): Pose {
  const calm = interpolate(f, [90, 440], [0, 1], clamp);
  let p = mixPose(ACHE, LOOK, interpolate(f, [70, 100], [0, 1], { ...clamp, easing: smooth }));
  p = { ...p, head: p.head + (1 - calm) * Math.sin(f / 5) * 6 };
  const relief = Math.max(0, ...FEATURES.slice(0, 6).map((ft) => arc(f, ft.at, 16, 1)));
  p = mixPose(p, { ...STAND, head: -14, armBack: [-90, 30], armFront: [-60, 20] }, 0.6 * relief);
  p = mixPose(p, CHEER_POSE, interpolate(f, [CHEER, CHEER + 10], [0, 1], { ...clamp, easing: smooth }));
  return { ...p, lean: p.lean + Math.sin(f / 14) * 1.2 };
}
const liftA = (f: number) => Math.max(0, ...FEATURES.slice(0, 6).map((ft) => arc(f, ft.at, 16, 30))) + arc(f, CHEER, 24, 150) + arc(f, CHEER + 26, 18, 60);
const xB = (f: number) => B_X + 520 * (1 - interpolate(f, [ENTER[0], ENTER[1]], [0, 1], { ...clamp, easing: outCubic }));
function poseB(f: number): Pose {
  let p = mixPose(STAND, run(((xB(f) - B_X) / 90) * Math.PI), win(f, ENTER[0] + 2, ENTER[1] - 3, 4));
  p = mixPose(p, HOLD_UP, win(f, ENTER[1], SLAM - 4, 4));
  const groove = win(f, SLAM + 6, CHEER - 4, 8);
  const beat = Math.sin(((f - SLAM) / BEAT) * Math.PI);
  p = mixPose(p, { ...STAND, lean: 4 * beat, head: -8 + 6 * beat, armBack: [20 + 30 * beat, 60], armFront: [20 - 30 * beat, 60], legBack: [-12, 0], legFront: [12, 0] }, groove);
  p = mixPose(p, CHEER_POSE, interpolate(f, [CHEER, CHEER + 10], [0, 1], { ...clamp, easing: smooth }));
  return { ...p, lean: p.lean + Math.sin(f / 14) * 1.2 };
}
const liftB = (f: number) =>
  (f > SLAM && f < CHEER ? 10 * Math.abs(Math.sin(((f - SLAM) / BEAT) * Math.PI)) : 0) +
  arc(f, CHEER + 4, 24, 150) +
  arc(f, CHEER + 30, 18, 60) +
  (f >= ENTER[0] && f < ENTER[1] ? 14 * Math.abs(Math.sin(((f - ENTER[0]) / 6) * Math.PI)) : 0);

function camera(f: number) {
  const keys = [
    { at: 0, x: A_X + 80, y: 860, z: 1.4 },
    { at: 30, x: A_X + 90, y: 860, z: 1.44 },
    { at: 58, x: 540, y: 960, z: 1 },
    { at: SLAM, x: 540, y: 900, z: 1.04 },
    { at: CHEER, x: 540, y: 900, z: 1.06 },
    { at: CHEER + 20, x: 540, y: 960, z: 0.98 },
    { at: 600, x: 540, y: 960, z: 1.02 },
  ];
  let i = 0;
  while (i < keys.length - 2 && f >= keys[i + 1]!.at) i += 1;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const t = smooth(Math.max(0, Math.min(1, (f - a.at) / (b.at - a.at))));
  let z = a.z + (b.z - a.z) * t;
  if (f >= SLAM && f < CHEER) {
    const k = Math.floor((f - SLAM) / BEAT);
    z *= 1 + 0.016 * Math.exp(-(f - SLAM - k * BEAT) / 3.5) * (k % 2 ? 0.6 : 1);
  }
  const slam = f >= SLAM && f < SLAM + 14 ? 1 - (f - SLAM) / 14 : 0;
  const shake = (f < 34 ? (1 - f / 34) * 5 : 0) + slam * 10;
  return { x: a.x + (b.x - a.x) * t + shake * Math.sin(f * 2.3), y: a.y + (b.y - a.y) * t + shake * Math.cos(f * 1.9), z: z * (1 + 0.03 * slam) };
}

/** Index of the feature on the phone and the flip angle between features. */
function featureAt(f: number) {
  let i = 0;
  FEATURES.forEach((ft, k) => {
    if (f >= ft.at) i = k;
  });
  const next = FEATURES[i + 1];
  let rot = 0;
  if (next && f >= next.at - 6) rot = 90 * ((f - (next.at - 6)) / 6);
  else if (f >= FEATURES[i]!.at && f < FEATURES[i]!.at + 6 && i > 0) rot = -90 * (1 - (f - FEATURES[i]!.at) / 6);
  return { i, rot };
}

function Phone({ f }: { f: number }) {
  if (f < ENTER[1] - 2) return null;
  const fly = interpolate(f, [ENTER[1] - 2, SLAM], [0, 1], { ...clamp, easing: (q) => q * q * q });
  const hand = figureGeometry(xB(ENTER[1]), FLOOR, HOLD_UP, -1).armFront.hand;
  const out = interpolate(f, [FINAL - 4, FINAL + 20], [0, 1], { ...clamp, easing: smooth });
  const settle = f >= SLAM ? 1 + 0.06 * Math.exp(-(f - SLAM) / 5) * Math.cos((f - SLAM) * 0.9) : 1;
  const scale = (0.14 + 0.86 * fly) * PHONE_SCALE * settle * (1 - 0.42 * out);
  const x = hand.x + (PHONE.x - hand.x) * fly;
  const y = hand.y + (PHONE.y - hand.y) * fly - 120 * Math.sin(Math.PI * fly) - 140 * out + 8 * Math.sin(f / 18) * fly;
  const { i, rot } = featureAt(f);
  const shown = rot > 0 ? i : i;
  const ft = FEATURES[shown]!;
  const push = 1 + 0.06 * interpolate(f - ft.at, [0, 60], [0, 1], clamp);
  const spin = 360 * interpolate(f, [FINAL - 4, FINAL + 24], [0, 1], { ...clamp, easing: smooth });
  const glint = interpolate((f - ft.at) % 60, [6, 24], [-40, 140], clamp);
  const imgH = (PHONE.w - 24) * (2000 / 923);
  return (
    <div
      style={{
        position: 'absolute',
        left: x - PHONE.w / 2,
        top: y - PHONE.h / 2,
        width: PHONE.w,
        height: PHONE.h,
        transform: `perspective(1400px) scale(${scale}) rotateY(${rot + 7 * Math.sin(f / 22) * fly + spin}deg) rotateX(${4 * Math.sin(f / 29)}deg) rotate(${(1 - fly) * -24}deg)`,
        borderRadius: 52,
        background: '#0d1014',
        border: '3px solid #3a4148',
        boxShadow: `0 50px 90px -30px rgba(0,0,0,0.95), 0 0 ${70 + 30 * Math.sin(f / 10)}px -10px ${BRAND}77`,
        padding: 12,
        boxSizing: 'border-box',
      }}
    >
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 40, overflow: 'hidden', background: '#0b0d0e' }}>
        <Img src={staticFile(ft.src)} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: imgH, transform: `scale(${push})`, transformOrigin: '50% 30%' }} />
        <div style={{ position: 'absolute', left: '50%', top: 10, width: 92, height: 26, marginLeft: -46, borderRadius: 13, background: '#000' }} />
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, transparent ${glint - 18}%, rgba(255,255,255,0.2) ${glint}%, transparent ${glint + 18}%)` }} />
      </div>
    </div>
  );
}

/** Mint spark rings out of the phone on every feature change, and on the slam. */
function Sparks({ f }: { f: number }) {
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {[SLAM, ...FEATURES.slice(1).map((ft) => ft.at)].map((at) => {
        const t = (f - at) / 24;
        if (t < 0 || t > 1) return null;
        const e = 1 - (1 - t) ** 3;
        return Array.from({ length: 18 }, (_, k) => {
          const a = (k / 18) * Math.PI * 2 + at;
          const r = 240 + 200 * e;
          return <circle key={`${at}-${k}`} cx={PHONE.x + Math.cos(a) * r * 0.85} cy={PHONE.y + Math.sin(a) * r * 1.2} r={(k % 3 ? 4 : 7) * (1 - t)} fill={k % 4 ? BRAND : '#d6ffee'} opacity={1 - t} />;
        });
      })}
      {f >= SLAM && f < SLAM + 20 ? <circle cx={PHONE.x} cy={PHONE.y} r={200 + 500 * ((f - SLAM) / 20)} fill="none" stroke={BRAND} strokeWidth={10 * (1 - (f - SLAM) / 20)} opacity={1 - (f - SLAM) / 20} /> : null}
    </svg>
  );
}

function Confetti({ f }: { f: number }) {
  const t = f - CHEER;
  if (t < 0 || t > 80) return null;
  const colors = [BRAND, '#d6ffee', A_TINT, BRAND_DEEP, INK];
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {Array.from({ length: 70 }, (_, k) => {
        const ang = -Math.PI / 2 + (rand(k + 3) - 0.5) * 2.4;
        const v = 18 + rand(k * 7) * 22;
        const x = 540 + Math.cos(ang) * v * t;
        const y = 860 + Math.sin(ang) * v * t + 0.55 * t * t;
        const rot = t * (8 + rand(k) * 14) * (k % 2 ? 1 : -1);
        return <rect key={k} x={x - 6} y={y - 3} width={12} height={6} rx={2} fill={colors[k % colors.length]} opacity={interpolate(t, [0, 4, 56, 80], [0, 1, 1, 0])} transform={`rotate(${rot} ${x} ${y})`} />;
      })}
    </svg>
  );
}

/** Feature title above the phone: a small label, then the promise in big type. */
function Title({ f }: { f: number }) {
  const { i } = featureAt(f);
  const ft = FEATURES[i]!;
  if (f < ft.at || f >= FINAL - 4) return null;
  const t = f - ft.at;
  const out = i < FEATURES.length - 1 ? interpolate(t, [50, 56], [1, 0], clamp) : interpolate(f, [FINAL - 10, FINAL - 4], [1, 0], clamp);
  const Icon = ft.icon;
  const words = ft.title.split(' ');
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: 262, textAlign: 'center', fontFamily: font, opacity: out }}>
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12, padding: '8px 20px', borderRadius: 24, background: 'rgba(130,240,190,0.12)', border: `1px solid ${BRAND}55`, fontSize: 26, fontWeight: 300, color: BRAND, letterSpacing: '0.14em', opacity: interpolate(t, [0, 6], [0, 1], clamp), transform: `translateY(${interpolate(t, [0, 8], [12, 0], { ...clamp, easing: outCubic })}px)` }}>
        <Icon size={26} strokeWidth={1.8} color={BRAND} />
        {ft.label}
      </div>
      <div style={{ marginTop: 14, fontSize: 64, lineHeight: '72px', fontWeight: 300 }}>
        {words.map((w, k) => {
          const p = interpolate(t, [3 + k * 2, 15 + k * 2], [0, 1], { ...clamp, easing: outCubic });
          return (
            <span key={k} style={{ display: 'inline-block', margin: '0 0.12em', opacity: p, transform: `translateY(${(1 - p) * 22}px)`, filter: `blur(${(1 - p) * 8}px)`, color: INK, textShadow: '0 4px 30px rgba(0,0,0,0.7)' }}>
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function StorePill({ top, label }: { top: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px 12px 20px', borderRadius: 20, background: 'rgba(18,22,21,0.94)', border: '1px solid rgba(255,255,255,0.18)', fontFamily: font }}>
      <Smartphone size={38} strokeWidth={1.5} color={INK} />
      <div>
        <div style={{ fontSize: 16, lineHeight: '18px', fontWeight: 300, color: MUTED, letterSpacing: '0.06em' }}>{top}</div>
        <div style={{ fontSize: 32, lineHeight: '36px', fontWeight: 300, color: INK }}>{label}</div>
      </div>
    </div>
  );
}

export function Ad({ guides = false }: { guides?: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cam = camera(f);

  const drawA = (fr: number, id: string, ghost: number) => (
    <g opacity={ghost ? 0.2 * ghost : 1} style={ghost ? { filter: 'blur(2px)' } : undefined}>
      <Figure id={id} x={A_X} floor={FLOOR - liftA(fr)} pose={poseA(fr)} facing={1} color="#b6bbbc" light="#f6f7f6" dark="#5f6566" glow={ghost ? 0 : 0.3 * interpolate(fr, [CHEER, CHEER + 20], [0, 1], clamp)} />
    </g>
  );
  const drawB = (fr: number, id: string, ghost: number) => {
    const g = figureGeometry(xB(fr), FLOOR - liftB(fr), poseB(fr), -1);
    const holding = fr > ENTER[0] && fr < ENTER[1];
    return (
      <g opacity={ghost ? 0.2 * ghost : 1} style={ghost ? { filter: 'blur(2px)' } : undefined}>
        <Figure id={id} x={xB(fr)} floor={FLOOR - liftB(fr)} pose={poseB(fr)} facing={-1} color={BRAND} light="#effff7" dark="#2f8f65" glow={ghost ? 0 : 0.3} />
        {!ghost && holding ? (
          <g>
            <rect x={g.armFront.hand.x - 18} y={g.armFront.hand.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
            <rect x={g.armFront.hand.x - 13} y={g.armFront.hand.y - 28} width={26} height={50} rx={5} fill={BRAND} opacity={0.8} />
          </g>
        ) : null}
      </g>
    );
  };
  const headAt = (who: 'a' | 'b', fr: number) => (who === 'a' ? figureGeometry(A_X, FLOOR - liftA(fr), poseA(fr), 1).head : figureGeometry(xB(fr), FLOOR - liftB(fr), poseB(fr), -1).head);
  const trail = (who: 'a' | 'b') =>
    [10, 7, 4].map((back, i) => {
      const a = headAt(who, f);
      const b = headAt(who, f - back);
      const strength = Math.min(1, Math.max(0, (Math.hypot(a.x - b.x, a.y - b.y) - 12) / 34));
      return strength > 0.05 ? <g key={who + back}>{(who === 'a' ? drawA : drawB)(f - back, `t${who}${back}`, (strength * (i + 1)) / 3)}</g> : null;
    });
  const figures = (reflection: boolean) => (
    <>
      {reflection ? null : trail('a')}
      {reflection ? null : trail('b')}
      {drawA(f, reflection ? 'ar' : 'a', 0)}
      {drawB(f, reflection ? 'br' : 'b', 0)}
    </>
  );

  // Hook: worries spin around Grey; each feature takes one away into the phone.
  const headA = headAt('a', f);
  const worries = FEATURES.slice(0, 6).map((ft, i) => {
    const leave = ft.at - 8;
    const t = interpolate(f, [leave, leave + 14], [0, 1], { ...clamp, easing: (q) => q * q });
    if (t >= 1) return null;
    const a = ((i * 60 + f * (f < SLAM ? 4.4 : 3)) * Math.PI) / 180;
    const r = 150 + 18 * Math.sin(f / 7 + i);
    const ox = headA.x + Math.cos(a) * r;
    const oy = headA.y - 20 + Math.sin(a) * r * 0.62;
    const Icon = ft.icon;
    const color = t > 0.1 ? BRAND : i % 2 ? ALARM : A_TINT;
    return (
      <div key={i} style={{ position: 'absolute', left: ox + (PHONE.x - ox) * t - 34, top: oy + (PHONE.y - oy) * t - 34, width: 68, height: 68, display: 'grid', placeItems: 'center', borderRadius: 34, background: 'rgba(14,17,17,0.9)', border: `1px solid ${color}66`, opacity: 1 - t * 0.6, transform: `scale(${1 - 0.5 * t})`, filter: `drop-shadow(0 0 12px ${color}66)` }}>
        <Icon size={34} strokeWidth={1.6} color={color} />
      </div>
    );
  });
  const hookOut = interpolate(f, [54, 62], [1, 0], clamp);

  const flicker = f < 70 && Math.sin(f * 1.7) * Math.sin(f * 0.83) > 0.55 ? 0.55 : 1;
  const lampA = (0.6 + 0.4 * interpolate(f, [90, 440], [0, 1], clamp)) * flicker;
  const lampB = interpolate(f, [ENTER[0], ENTER[1] - 8], [0.15, 1], clamp);
  const flash = interpolate(f - SLAM, [0, 2, 10], [0, 0.35, 0], clamp);
  const finalIn = interpolate(f, [FINAL + 10, FINAL + 24], [0, 1], { ...clamp, easing: outCubic });
  const storesIn = interpolate(f, [FINAL + 22, FINAL + 36], [0, 1], { ...clamp, easing: outCubic });
  const sheen = interpolate(f, [FINAL + 26, FINAL + 56], [-20, 120], clamp);

  const sounds: { name: string; at: number; volume?: number }[] = [
    { name: 'hit', at: 0, volume: 0.5 },
    { name: 'ask', at: 6, volume: 0.3 },
    ...[0, 6, 12, 18].map((d) => ({ name: 'step', at: ENTER[0] + 2 + d, volume: 0.16 })),
    { name: 'whoosh', at: ENTER[1] - 2, volume: 0.35 },
    { name: 'hit', at: SLAM, volume: 0.45 },
    ...FEATURES.slice(1).flatMap((ft) => [
      { name: 'whoosh', at: ft.at - 6, volume: 0.16 },
      { name: 'tick', at: ft.at, volume: 0.4 },
    ]),
    { name: 'win', at: CHEER, volume: 0.32 },
    { name: 'whoosh', at: FINAL - 4, volume: 0.25 },
    { name: 'coin', at: FINAL + 24, volume: 0.25 },
  ];

  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      <Sfx name="beat-ad" at={0} volume={0.5} />
      {sounds.map((x, index) => (
        <Sfx key={index} name={x.name} at={x.at} volume={(x.volume ?? 1) * 0.7} />
      ))}

      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${540 - cam.x * cam.z}px, ${960 - cam.y * cam.z}px) scale(${cam.z})` }}>
        <Room frame={f} lampA={lampA} lampB={lampB}>
          <Reflection>{figures(true)}</Reflection>
          {figures(false)}
        </Room>
        {worries}
        <div style={{ position: 'absolute', left: headA.x - 40, top: headA.y - 210, width: 80, textAlign: 'center', fontFamily: font, fontSize: 80, fontWeight: 200, color: ALARM, opacity: interpolate(f, [0, 70, 84], [1, 1, 0], clamp), transform: `translateY(${Math.sin(f / 6) * 6}px)` }}>?</div>
        <Sparks f={f} />
        <Phone f={f} />
      </AbsoluteFill>
      <Confetti f={f} />
      {flash > 0 ? <AbsoluteFill style={{ background: '#d6ffee', opacity: flash }} /> : null}

      {/* Hook text */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 230, height: 230, background: 'radial-gradient(ellipse 60% 60% at 50% 50%, rgba(8,10,10,0.85), transparent 75%)', opacity: hookOut }} />
      <div style={{ position: 'absolute', left: 60, right: 60, top: 262, textAlign: 'center', fontFamily: font, opacity: hookOut }}>
        <div style={{ fontSize: 52, lineHeight: '60px', fontWeight: 200, color: INK, textShadow: '0 4px 30px rgba(0,0,0,0.7)' }}>Tasks. Money. Habits. Food.</div>
        <div style={{ fontSize: 66, lineHeight: '76px', fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text' }}>Too much in your head?</div>
      </div>
      <Title f={f} />

      {/* Finale */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 262, textAlign: 'center', fontFamily: font, opacity: finalIn, transform: `translateY(${(1 - finalIn) * 18}px)` }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 18 }}>
          <Img src={staticFile('logo.svg')} style={{ width: 70, height: 70, borderRadius: 16, boxShadow: `0 0 30px -6px ${BRAND}` }} />
          <span style={{ fontSize: 72, lineHeight: '80px', fontWeight: 200, color: INK }}>MindKeep</span>
        </div>
        <div style={{ marginTop: 6, fontSize: 52, lineHeight: '60px', fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(105deg, transparent ${sheen - 12}%, #ffffff ${sheen}%, transparent ${sheen + 12}%), linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text' }}>
          Free on iPhone & Android
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1120, display: 'flex', justifyContent: 'center', gap: 18, opacity: storesIn, transform: `translateY(${(1 - storesIn) * 18}px) scale(${0.96 + 0.04 * spring({ frame: f - FINAL - 22, fps, config: { damping: 12 } })})` }}>
        <StorePill top="Download on the" label="App Store" />
        <StorePill top="Get it on" label="Google Play" />
      </div>

      <Finish frame={f} />
      {guides ? (
        <>
          <SafeZones />
          {/* Meta ads: the CTA button and caption take the bottom ~35 % */}
          <AbsoluteFill style={{ pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 1250, bottom: 0, outline: '3px dashed #ffd36b' }} />
          </AbsoluteFill>
        </>
      ) : null}
    </AbsoluteFill>
  );
}
