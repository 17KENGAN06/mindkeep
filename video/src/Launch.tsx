import { Bell, BookOpen, Check, Droplet, NotebookPen, Repeat, Smartphone, Wallet, type LucideIcon } from 'lucide-react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { A_X, B_X, BRAND, BRAND_DEEP, CENTER, FLOOR, Finish, INK, MUTED, Reflection, Room, Sfx, clamp, font, outCubic, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { SafeZones } from './Money';

// Launch reel, 16 s. Grey has everything swirling in his head (tasks, money, water, habits…).
// Green walks in and holds up a phone: it flies to the centre and the real app plays on it,
// one section per beat; each worry flies out of Grey's head into the phone and turns into a ✓.
// Grey calms down, both cheer, "MindKeep is here." with the stores and the logo.
export const LAUNCH_FRAMES = 480; // 16 s at 30 fps, 120 BPM (a beat = 15 frames)

const ALARM = '#ff9aa6';
const A_TINT = '#ffe6bd';

const ENTER = [30, 62] as const; // Green runs in
const RAISE = 74; // Green holds up the phone
const FLY = [84, 104] as const; // the phone flies to the centre
const SCREENS: { at: number; src: string; label: string; icon: LucideIcon }[] = [
  { at: 108, src: 'appstore/02-tasks.webp', label: 'Tasks', icon: Check },
  { at: 150, src: 'appstore/03-review.webp', label: 'Reviews 3 · 7 · 30', icon: BookOpen },
  { at: 192, src: 'appstore/04-habits.webp', label: 'Habits', icon: Repeat },
  { at: 234, src: 'appstore/05-nutrition.webp', label: 'Food & water', icon: Droplet },
  { at: 276, src: 'appstore/06-budget.webp', label: 'Budget', icon: Wallet },
  { at: 318, src: 'appstore/07-notes.webp', label: 'Notes', icon: NotebookPen },
];
const HOME = { at: 360, src: 'appstore/01-home.webp' };
const CHEER = 370;
const FINAL = 392;

// Phone in the centre.
const PHONE = { w: 340, h: 24 + 316 * (2000 / 923), x: CENTER, y: 760 };

function walkPose(phase: number, stride = 26, lean = 6): Pose {
  return {
    lean,
    head: -2,
    armBack: [stride * Math.sin(phase), 22],
    armFront: [-stride * Math.sin(phase), 22],
    legBack: [-stride * Math.sin(phase), -8 - 30 * Math.max(0, -Math.cos(phase))],
    legFront: [stride * Math.sin(phase), -8 - 30 * Math.max(0, Math.cos(phase))],
    plant: 0,
  };
}
/** A jump arc: height over `len` frames starting at `at`. */
const arc = (f: number, at: number, len: number, height: number) => (f >= at && f < at + len ? height * Math.sin(((f - at) / len) * Math.PI) : 0);
const BEAT = 15;
const TOUR = [108, 362] as const;
const win = (f: number, from: number, to: number, ease = 8) =>
  interpolate(f, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) * interpolate(f, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });

const CHEER_POSE: Pose = { ...STAND, armBack: [-150, 10], armFront: [150, -10], head: -12 };
const ACHE: Pose = { ...STAND, lean: 6, head: 22, armBack: [100, 110], armFront: [110, 105] };
const LOOK: Pose = { ...STAND, lean: -2, head: -10, armBack: [6, 10], armFront: [4, 12] };
const HOLD_UP: Pose = { ...STAND, lean: -4, head: -12, armBack: [6, 10], armFront: [160, -10] };

function poseA(f: number): Pose {
  const breathe = Math.sin(f / 14) * 1.2;
  const calm = interpolate(f, [100, 330], [0, 1], clamp);
  let p = mixPose(ACHE, LOOK, interpolate(f, [90, 120], [0, 1], { ...clamp, easing: smooth }));
  p = { ...p, head: p.head + (1 - calm) * Math.sin(f / 5) * 6 };
  // A small "phew" with each worry that leaves: arms up for a moment.
  const relief = Math.max(0, ...SCREENS.map((sc) => arc(f, sc.at - 8, 16, 1)));
  p = mixPose(p, { ...STAND, head: -14, armBack: [-90, 30], armFront: [-60, 20] }, 0.6 * relief);
  p = mixPose(p, CHEER_POSE, interpolate(f, [CHEER, CHEER + 10], [0, 1], { ...clamp, easing: smooth }));
  return { ...p, lean: p.lean + breathe };
}
const liftA = (f: number) => Math.max(0, ...SCREENS.map((sc) => arc(f, sc.at - 8, 16, 34))) + arc(f, CHEER, 24, 150) + arc(f, CHEER + 26, 18, 60);
const xB = (f: number) => B_X + 520 * (1 - interpolate(f, [ENTER[0], ENTER[1]], [0, 1], { ...clamp, easing: outCubic }));
function poseB(f: number): Pose {
  const breathe = Math.sin(f / 14) * 1.2;
  let p = mixPose(STAND, walkPose(((xB(f) - B_X) / 90) * Math.PI, 40, 14), win(f, ENTER[0] + 2, ENTER[1] - 4, 4));
  // During the tour Green grooves to the beat.
  const groove = win(f, TOUR[0], TOUR[1], 10);
  const beat = Math.sin(((f - TOUR[0]) / BEAT) * Math.PI);
  p = mixPose(p, { ...STAND, lean: 4 * beat, head: -8 + 6 * beat, armBack: [20 + 30 * beat, 60], armFront: [20 - 30 * beat, 60], legBack: [-12, 0], legFront: [12, 0] }, groove);
  p = mixPose(p, HOLD_UP, win(f, RAISE, FLY[0] + 4, 6));
  p = mixPose(p, LOOK, interpolate(f, [FLY[0] + 4, FLY[1]], [0, 1], clamp) * interpolate(f, [CHEER, CHEER + 10], [1, 0], clamp));
  p = mixPose(p, CHEER_POSE, interpolate(f, [CHEER, CHEER + 10], [0, 1], { ...clamp, easing: smooth }));
  return { ...p, lean: p.lean + breathe };
}
const liftB = (f: number) => {
  const groove = f >= TOUR[0] && f < TOUR[1] ? 10 * Math.abs(Math.sin(((f - TOUR[0]) / BEAT) * Math.PI)) : 0;
  return groove + arc(f, CHEER + 4, 24, 150) + arc(f, CHEER + 30, 18, 60) + (f >= ENTER[0] && f < ENTER[1] ? 14 * Math.abs(Math.sin(((f - ENTER[0]) / 6) * Math.PI)) : 0);
};

// Camera: close on Grey in the chaos, wide as Green runs in, onto the phone, punches on the beat.
const CAM = [
  { at: 0, x: A_X + 80, y: 860, z: 1.38 },
  { at: 28, x: A_X + 90, y: 860, z: 1.42 },
  { at: 60, x: 540, y: 960, z: 1 },
  { at: 84, x: 540, y: 940, z: 1 },
  { at: 104, x: 540, y: 820, z: 1.08 },
  { at: 362, x: 540, y: 820, z: 1.1 },
  { at: 380, x: 540, y: 960, z: 0.98 },
  { at: 480, x: 540, y: 960, z: 1.02 },
];
function camera(f: number) {
  let i = 0;
  while (i < CAM.length - 2 && f >= CAM[i + 1]!.at) i += 1;
  const a = CAM[i]!;
  const b = CAM[i + 1]!;
  const t = smooth(Math.max(0, Math.min(1, (f - a.at) / (b.at - a.at))));
  let z = a.z + (b.z - a.z) * t;
  let x = a.x + (b.x - a.x) * t;
  let y = a.y + (b.y - a.y) * t;
  if (f >= TOUR[0] && f < TOUR[1] + 8) {
    const k = Math.floor((f - TOUR[0]) / BEAT);
    const since = f - TOUR[0] - k * BEAT;
    z *= 1 + 0.018 * Math.exp(-since / 3.5) * (k % 2 ? 0.6 : 1);
    x += 10 * Math.sin(f / 40);
  }
  if (f >= CHEER && f < CHEER + 20) z *= 1 + 0.04 * Math.exp(-(f - CHEER) / 5);
  // A nervous shake in the chaos.
  const shake = f < 36 ? (1 - f / 36) * 5 : 0;
  return { x: x + shake * Math.sin(f * 2.3), y: y + shake * Math.cos(f * 1.9), z };
}

// The worries orbiting Grey's head; each one leaves at its screen's beat.
const WORRIES: { icon: LucideIcon; angle: number }[] = [
  { icon: Check, angle: 0 },
  { icon: BookOpen, angle: 60 },
  { icon: Repeat, angle: 120 },
  { icon: Droplet, angle: 180 },
  { icon: Wallet, angle: 240 },
  { icon: NotebookPen, angle: 300 },
];

function Phone({ f }: { f: number }) {
  const fly = interpolate(f, [FLY[0], FLY[1]], [0, 1], { ...clamp, easing: smooth });
  if (fly <= 0) return null;
  const hand = figureGeometry(xB(FLY[0]), FLOOR, poseB(FLY[0]), -1).armFront.hand;
  const out = interpolate(f, [FINAL - 4, FINAL + 18], [0, 1], { ...clamp, easing: smooth });
  const scale = (0.12 + 0.88 * fly) * (1 - 0.32 * out);
  const kick = Math.max(0, ...[...SCREENS.map((sc) => sc.at), HOME.at].map((at) => (f >= at ? Math.exp(-(f - at) / 6) : 0)));
  const rotY = (1 - fly) * -75 + 9 * Math.sin(f / 22) * fly + 12 * kick + 360 * interpolate(f, [FINAL - 6, FINAL + 22], [0, 1], { ...clamp, easing: smooth });
  const rotX = 5 * Math.sin(f / 29) * fly;
  const float = 9 * Math.sin(f / 18) * fly;
  const lastChange = Math.max(...[...SCREENS.map((sc) => sc.at), HOME.at, FINAL + 22].filter((at) => f >= at), -999);
  const glint = interpolate(f - lastChange, [0, 16], [-40, 140], clamp);
  const x = hand.x + (PHONE.x - hand.x) * fly;
  const y = hand.y + (PHONE.y - hand.y) * fly - 140 * Math.sin(Math.PI * fly) - 130 * out + float;
  const screens = [...SCREENS, { ...HOME, label: '', icon: Check }];
  const current = screens.reduce((c, sc, i) => (f >= sc.at ? i : c), 0);
  const imgH = (PHONE.w - 24) * (2000 / 923);
  return (
    <div
      style={{
        position: 'absolute',
        left: x - PHONE.w / 2,
        top: y - PHONE.h / 2,
        width: PHONE.w,
        height: PHONE.h,
        transform: `perspective(1400px) scale(${scale}) rotateY(${rotY}deg) rotateX(${rotX}deg) rotate(${(1 - fly) * -18}deg)`,
        borderRadius: 52,
        background: '#0d1014',
        border: '3px solid #3a4148',
        boxShadow: `0 40px 80px -30px rgba(0,0,0,0.9), 0 0 ${60 + 30 * Math.sin(f / 10)}px -10px ${BRAND}66`,
        padding: 12,
        boxSizing: 'border-box',
      }}
    >
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 40, overflow: 'hidden', background: '#0b0d0e' }}>
        {/* Dynamic Island */}
        <div style={{ position: 'absolute', left: '50%', top: 10, width: 92, height: 26, marginLeft: -46, borderRadius: 13, background: '#000', zIndex: 2 }} />
        {screens.map((sc, i) => {
          if (i < current - 1 || i > current) return null;
          const t = interpolate(f, [sc.at, sc.at + 10], [0, 1], { ...clamp, easing: outCubic });
          const showing = i === current ? t : 1;
          return (
            <Img
              key={sc.src}
              src={staticFile(sc.src)}
              style={{
                position: 'absolute',
                left: 0,
                width: '100%',
                height: imgH,
                top: i === current ? (1 - t) * 60 : 0,
                opacity: i === current ? showing : 1,
              }}
            />
          );
        })}
        {/* Glint across the glass */}
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, transparent ${glint - 18}%, rgba(255,255,255,0.22) ${glint}%, transparent ${glint + 18}%)`, zIndex: 3 }} />
      </div>
    </div>
  );
}

/** A ring of mint sparks out of the phone at every screen change. */
function Sparks({ f }: { f: number }) {
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {[...SCREENS.map((sc) => sc.at), HOME.at].map((at) => {
        const t = (f - at) / 22;
        if (t < 0 || t > 1) return null;
        const e = 1 - (1 - t) ** 3;
        return Array.from({ length: 16 }, (_, k) => {
          const a = (k / 16) * Math.PI * 2 + at;
          const r = 210 + 170 * e;
          return <circle key={`${at}-${k}`} cx={PHONE.x + Math.cos(a) * r * 0.8} cy={PHONE.y + Math.sin(a) * r * 1.15} r={(k % 3 ? 4 : 6) * (1 - t)} fill={k % 4 ? BRAND : '#d6ffee'} opacity={1 - t} />;
        });
      })}
    </svg>
  );
}

/** Confetti when both cheer. */
function Confetti({ f }: { f: number }) {
  const t = f - CHEER;
  if (t < 0 || t > 70) return null;
  const colors = [BRAND, '#d6ffee', A_TINT, BRAND_DEEP, INK];
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {Array.from({ length: 60 }, (_, k) => {
        const ang = -Math.PI / 2 + (rand(k + 3) - 0.5) * 2.4;
        const v = 18 + rand(k * 7) * 22;
        const x = 540 + Math.cos(ang) * v * t;
        const y = 880 + Math.sin(ang) * v * t + 0.55 * t * t;
        const rot = t * (8 + rand(k) * 14) * (k % 2 ? 1 : -1);
        return (
          <rect key={k} x={x - 6} y={y - 3} width={12} height={6} rx={2} fill={colors[k % colors.length]} opacity={interpolate(t, [0, 4, 50, 70], [0, 1, 1, 0])} transform={`rotate(${rot} ${x} ${y})`} />
        );
      })}
    </svg>
  );
}

/** Label of the section that is on the phone, under it. */
function FeatureChip({ f }: { f: number }) {
  const sc = [...SCREENS].reverse().find((x) => f >= x.at && f < HOME.at);
  if (!sc) return null;
  const t = f - sc.at;
  const p = spring({ frame: t, fps: 30, config: { damping: 13 } });
  const Icon = sc.icon;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: PHONE.y + PHONE.h / 2 + 22, display: 'flex', justifyContent: 'center', opacity: Math.min(1, p * 1.4) * interpolate(t, [36, 42], [1, 0], clamp) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 22px', borderRadius: 24, background: 'rgba(18,22,21,0.94)', border: `1px solid ${BRAND}66`, boxShadow: `0 0 30px -8px ${BRAND}`, fontFamily: font, fontSize: 34, fontWeight: 300, color: INK, transform: `translateY(${(1 - p) * 16}px)` }}>
        <span style={{ display: 'grid', placeItems: 'center', width: 34, height: 34, borderRadius: 17, background: BRAND }}>
          <Check size={22} strokeWidth={3} color="#07110d" />
        </span>
        <Icon size={30} strokeWidth={1.6} color={BRAND} />
        {sc.label}
      </div>
    </div>
  );
}

function TopCaption({ f, from, to, lines }: { f: number; from: number; to: number; lines: [string, string] }) {
  if (f < Math.max(0, from - 1) || f > to + 1) return null;
  const out = interpolate(f, [to - 10, to], [1, 0], clamp);
  let word = 0;
  return (
    <div style={{ position: 'absolute', top: 232, left: 0, right: 0, textAlign: 'center', fontFamily: font, opacity: out }}>
      {lines.map((line, row) => (
        <div key={row} style={{ fontSize: row ? 60 : 50, lineHeight: row ? '66px' : '58px', fontWeight: row ? 300 : 200 }}>
          {line.split(' ').map((text) => {
            const start = from + word * 3;
            word += 1;
            const p = interpolate(f, [start, start + 14], [0, 1], { ...clamp, easing: outCubic });
            return (
              <span
                key={text + word}
                style={{
                  display: 'inline-block',
                  margin: '0 0.12em',
                  opacity: p,
                  transform: `translateY(${(1 - p) * 20}px)`,
                  filter: `blur(${(1 - p) * 8}px)`,
                  color: row ? 'transparent' : INK,
                  backgroundImage: row ? `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)` : undefined,
                  WebkitBackgroundClip: row ? 'text' : undefined,
                  backgroundClip: row ? 'text' : undefined,
                  textShadow: row ? undefined : '0 2px 24px rgba(0,0,0,0.6)',
                }}
              >
                {text}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function StorePill({ icon: Icon, top, label }: { icon: LucideIcon; top: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px 12px 20px', borderRadius: 20, background: 'rgba(18,22,21,0.94)', border: '1px solid rgba(255,255,255,0.18)', fontFamily: font }}>
      <Icon size={38} strokeWidth={1.5} color={INK} />
      <div>
        <div style={{ fontSize: 16, lineHeight: '18px', fontWeight: 300, color: MUTED, letterSpacing: '0.06em' }}>{top}</div>
        <div style={{ fontSize: 32, lineHeight: '36px', fontWeight: 300, color: INK }}>{label}</div>
      </div>
    </div>
  );
}

export function Launch({ music = true, pad = true, guides = false }: { music?: boolean; pad?: boolean; guides?: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();

  const drawA = (fr: number, id: string, ghost: number) => (
    <g opacity={ghost ? 0.2 * ghost : 1} style={ghost ? { filter: 'blur(2px)' } : undefined}>
      <Figure id={id} x={A_X} floor={FLOOR - liftA(fr)} pose={poseA(fr)} facing={1} color="#b6bbbc" light="#f6f7f6" dark="#5f6566" glow={ghost ? 0 : 0.3 * interpolate(fr, [CHEER, CHEER + 20], [0, 1], clamp)} />
    </g>
  );
  const drawB = (fr: number, id: string, ghost: number) => {
    const g = figureGeometry(xB(fr), FLOOR - liftB(fr), poseB(fr), -1);
    const holding = fr < FLY[0] + 2 && fr > ENTER[0];
    return (
      <g opacity={ghost ? 0.2 * ghost : 1} style={ghost ? { filter: 'blur(2px)' } : undefined}>
        <Figure id={id} x={xB(fr)} floor={FLOOR - liftB(fr)} pose={poseB(fr)} facing={-1} color={BRAND} light="#effff7" dark="#2f8f65" glow={ghost ? 0 : 0.3} />
        {!ghost && holding ? (
          <g>
            <rect x={g.armFront.hand.x - 18} y={g.armFront.hand.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
            <rect x={g.armFront.hand.x - 13} y={g.armFront.hand.y - 28} width={26} height={50} rx={5} fill={BRAND} opacity={0.5 + 0.4 * win(fr, RAISE, FLY[0], 4)} />
          </g>
        ) : null}
      </g>
    );
  };
  const headAt = (who: 'a' | 'b', fr: number) =>
    who === 'a' ? figureGeometry(A_X, FLOOR - liftA(fr), poseA(fr), 1).head : figureGeometry(xB(fr), FLOOR - liftB(fr), poseB(fr), -1).head;
  const trail = (who: 'a' | 'b') =>
    [10, 7, 4].map((back, i) => {
      const a = headAt(who, f);
      const b = headAt(who, f - back);
      const strength = Math.min(1, Math.max(0, (Math.hypot(a.x - b.x, a.y - b.y) - 12) / 34));
      if (strength <= 0.05) return null;
      return <g key={who + back}>{(who === 'a' ? drawA : drawB)(f - back, `t${who}${back}`, (strength * (i + 1)) / 3)}</g>;
    });

  const figures = (reflection: boolean) => (
    <>
      {reflection ? null : trail('a')}
      {reflection ? null : trail('b')}
      {drawA(f, reflection ? 'ar' : 'a', 0)}
      {drawB(f, reflection ? 'br' : 'b', 0)}
    </>
  );

  // Worries orbit Grey's head, then fly one by one into the phone.
  const headA = headAt('a', f);
  const worries = WORRIES.map((w, i) => {
    const leave = SCREENS[i]!.at - 10;
    const t = interpolate(f, [leave, leave + 14], [0, 1], { ...clamp, easing: (q) => q * q });
    if (t >= 1) return null;
    const appear = 1;
    const a = ((w.angle + f * (f < 104 ? 4.2 : 3)) * Math.PI) / 180;
    const r = 150 + 18 * Math.sin(f / 7 + i);
    const ox = headA.x + Math.cos(a) * r;
    const oy = headA.y - 20 + Math.sin(a) * r * 0.62;
    const x = ox + (PHONE.x - ox) * t;
    const y = oy + (PHONE.y - oy) * t;
    const Icon = w.icon;
    const color = t > 0.1 ? BRAND : i % 2 ? ALARM : A_TINT;
    return (
      <div key={i} style={{ position: 'absolute', left: x - 34, top: y - 34, width: 68, height: 68, display: 'grid', placeItems: 'center', borderRadius: 34, background: 'rgba(14,17,17,0.9)', border: `1px solid ${color}66`, opacity: appear * (1 - t * 0.6), transform: `scale(${1 - 0.5 * t})`, filter: `drop-shadow(0 0 12px ${color}66)` }}>
        <Icon size={34} strokeWidth={1.6} color={color} />
      </div>
    );
  });
  const askOpacity = interpolate(f, [0, 96, 108], [1, 1, 0], clamp);

  const finalIn = interpolate(f, [FINAL, FINAL + 16], [0, 1], { ...clamp, easing: outCubic });
  const storesIn = interpolate(f, [FINAL + 14, FINAL + 30], [0, 1], { ...clamp, easing: outCubic });
  const logoIn = interpolate(f, [FINAL + 26, FINAL + 42], [0, 1], { ...clamp, easing: outCubic });
  const sheen = interpolate(f, [FINAL + 20, FINAL + 50], [-20, 120], clamp);
  const flicker = f < 100 && Math.sin(f * 1.7) * Math.sin(f * 0.83) > 0.55 ? 0.55 : 1;
  const lampA = (0.6 + 0.4 * interpolate(f, [100, 340], [0, 1], clamp)) * flicker;
  const lampB = interpolate(f, [ENTER[0], ENTER[1] - 10], [0.15, 1], clamp);
  const cam = camera(f);

  const sounds: { name: string; at: number; volume?: number }[] = [
    { name: 'hit', at: 0, volume: 0.5 },
    { name: 'ask', at: 8, volume: 0.35 },
    { name: 'ping', at: RAISE, volume: 0.35 },
    { name: 'whoosh', at: FLY[0], volume: 0.3 },
    ...SCREENS.flatMap((sc) => [
      { name: 'whoosh', at: sc.at - 10, volume: 0.12 },
      { name: 'tick', at: sc.at, volume: 0.42 },
    ]),
    { name: 'page', at: HOME.at, volume: 0.25 },
    { name: 'win', at: CHEER, volume: 0.3 },
    { name: 'whoosh', at: CHEER + 2, volume: 0.22 },
    { name: 'thump', at: CHEER + 26, volume: 0.25 },
    { name: 'whoosh', at: FINAL - 6, volume: 0.25 },
    ...[0, 6, 12, 18].map((d) => ({ name: 'step', at: ENTER[0] + 2 + d, volume: 0.16 })),
    { name: 'coin', at: FINAL + 16, volume: 0.25 },
  ];

  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      {music ? <Sfx name="beat-launch" at={0} volume={0.5} /> : null}
      {sounds.map((x, index) => (
        <Sfx key={index} name={x.name} at={x.at} volume={(x.volume ?? 1) * 0.7} />
      ))}
      {!music && pad ? <Sfx name="pad" at={0} volume={0.5} /> : null}

      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(${540 - cam.x * cam.z}px, ${960 - cam.y * cam.z}px) scale(${cam.z})` }}>
      <Room frame={f} lampA={lampA} lampB={lampB}>
        <Reflection>{figures(true)}</Reflection>
        {figures(false)}
      </Room>

      {worries}
      <div style={{ position: 'absolute', left: headA.x - 40, top: headA.y - 210, width: 80, textAlign: 'center', fontFamily: font, fontSize: 80, fontWeight: 200, color: ALARM, opacity: askOpacity, transform: `translateY(${Math.sin(f / 6) * 6}px)` }}>?</div>

      <Sparks f={f} />
      <Phone f={f} />
      <FeatureChip f={f} />
      </AbsoluteFill>
      <Confetti f={f} />

      <TopCaption f={f} from={-14} to={100} lines={['Tasks. Money. Habits.', 'Too much in your head?']} />
      <TopCaption f={f} from={104} to={FINAL - 4} lines={['Keep it all', 'in one calm app.']} />

      {/* Finale */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 236, textAlign: 'center', fontFamily: font, opacity: finalIn, transform: `translateY(${(1 - finalIn) * 18}px)` }}>
        <div style={{ fontSize: 50, lineHeight: '58px', fontWeight: 200, color: INK }}>MindKeep</div>
        <div style={{ fontSize: 66, lineHeight: '74px', fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(105deg, transparent ${sheen - 12}%, #ffffff ${sheen}%, transparent ${sheen + 12}%), linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text' }}>is here.</div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1060, display: 'flex', justifyContent: 'center', gap: 18, opacity: storesIn, transform: `translateY(${(1 - storesIn) * 18}px)` }}>
        <StorePill icon={Smartphone} top="Download on the" label="App Store" />
        <StorePill icon={Smartphone} top="Get it on" label="Google Play" />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1350, display: 'flex', justifyContent: 'center', opacity: logoIn }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, fontFamily: font }}>
          <Img src={staticFile('logo.svg')} style={{ width: 60, height: 60, borderRadius: 14, boxShadow: `0 0 30px -6px ${BRAND}` }} />
          <div>
            <div style={{ fontSize: 36, lineHeight: '40px', fontWeight: 200, color: INK }}>MindKeep</div>
            <div style={{ fontSize: 18, fontWeight: 300, color: BRAND, letterSpacing: '0.2em' }}>mindkeep.cloud</div>
          </div>
        </div>
      </div>
      {f >= CHEER && f < CHEER + 30 ? (
        <AbsoluteFill style={{ pointerEvents: 'none', background: `radial-gradient(circle at 50% 50%, ${BRAND}33, transparent 60%)`, opacity: interpolate(f - CHEER, [0, 6, 30], [0, 1, 0], clamp) * spring({ frame: f - CHEER, fps, config: { damping: 20 } }) }} />
      ) : null}

      <Finish frame={f} />
      {guides ? <SafeZones /> : null}
    </AbsoluteFill>
  );
}
