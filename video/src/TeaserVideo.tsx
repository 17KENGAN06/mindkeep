import { Check, Clock, Droplet, Globe, NotebookPen, Repeat, Salad, Smartphone, Wallet, type LucideIcon } from 'lucide-react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BRAND, BRAND_DEEP, Finish, INK, MUTED, Sfx, clamp, font, outCubic, smooth } from './Dopamine';
import { STAND, mixPose, type Pose } from './Figure';
import { Actor, Chip, Stage, STAGE_FLOOR } from './NutritionStage';

// Animated teaser story, 8 s: a covered phone hovers in a beam, the app's sections orbit it,
// a clock ring ticks round to 2 PM, both characters react, "Something new is almost here".
// The band between y 1150 and 1330 stays quiet for Instagram's countdown sticker.
export const TEASER_FRAMES = 240;

const ORBIT: LucideIcon[] = [Check, Salad, Droplet, Wallet, Repeat, NotebookPen];

export function TeaserVideo({ day = 'Today', time = '2 PM' }: { day?: string; time?: string }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const phoneIn = spring({ frame: f - 6, fps, config: { damping: 14, mass: 1.1 } });
  const float = Math.sin(f / 18) * 10;
  const shake = f > 150 && f < 176 ? Math.sin(f * 1.9) * 4 * (1 - (f - 150) / 26) : 0;
  const peek = interpolate(f, [150, 176], [0, 1], { ...clamp, easing: smooth });
  const clockP = interpolate(f, [20, 150], [0, 1], { ...clamp, easing: smooth });
  const titleIn = (d: number) => interpolate(f, [d, d + 16], [0, 1], { ...clamp, easing: outCubic });
  const pill = spring({ frame: f - 170, fps, config: { damping: 12 } });
  const sweep = interpolate(f, [186, 226], [-30, 130], clamp);
  const platforms = interpolate(f, [196, 212], [0, 1], { ...clamp, easing: outCubic });
  // Characters: Grey tiptoes and peers; Green points up, then a small hop when the phone shakes.
  const bounce = f > 152 && f < 172 ? Math.sin(((f - 152) / 20) * Math.PI) : 0;
  const poseA: Pose = mixPose({ ...STAND, lean: 4, head: 6 + Math.sin(f / 9) * 4, armBack: [8, 14], armFront: [112, 78] }, { ...STAND, lean: -6, head: -24, armBack: [-30, 20], armFront: [40, 30] }, peek);
  const poseB: Pose = mixPose({ ...STAND, lean: -6, head: -20, armBack: [6, 10], armFront: [150, -10] }, { ...STAND, armBack: [-150, 10], armFront: [150, -10], head: -12 }, bounce);
  const cx = 540;
  const cy = 860 + float;
  const R = 300;
  const c = 2 * Math.PI * R;
  const sounds = [
    { name: 'hit', at: 0, volume: 0.4 },
    { name: 'whoosh', at: 8, volume: 0.22 },
    ...Array.from({ length: 8 }, (_, k) => ({ name: 'key', at: 30 + k * 15, volume: 0.12 })),
    { name: 'thump', at: 152, volume: 0.3 },
    { name: 'ping', at: 170, volume: 0.35 },
    { name: 'tick', at: 198, volume: 0.35 },
  ];
  return (
    <AbsoluteFill style={{ background: '#080b0a', fontFamily: font }}>
      <Sfx name="beat-launch" at={0} volume={0.45} />
      {sounds.map((x, i) => (
        <Sfx key={i} name={x.name} at={x.at} volume={x.volume * 0.7} />
      ))}
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <Stage id="tv" t={f} glow={1 + 0.3 * Math.sin(f / 10)} />
        <defs>
          <linearGradient id="tv-beam" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#d6ffee" stopOpacity={0.32} />
            <stop offset="100%" stopColor="#d6ffee" stopOpacity={0} />
          </linearGradient>
          <radialGradient id="tv-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.5} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </radialGradient>
        </defs>
        <polygon points="460,0 620,0 880,1400 200,1400" fill="url(#tv-beam)" style={{ filter: 'blur(26px)' }} opacity={0.7 + 0.3 * Math.sin(f / 7)} />
        <circle cx={cx} cy={cy} r={260} fill="url(#tv-halo)" opacity={phoneIn} />
        {/* Clock ring ticking round */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke="#ffffff" strokeOpacity={0.07} strokeWidth={6} />
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={BRAND} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${c * clockP} ${c}`} transform={`rotate(-90 ${cx} ${cy})`} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
        {Array.from({ length: 12 }, (_, k) => {
          const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
          const on = clockP * 12 >= k;
          return <line key={k} x1={cx + Math.cos(a) * (R - 22)} y1={cy + Math.sin(a) * (R - 22)} x2={cx + Math.cos(a) * (R - 8)} y2={cy + Math.sin(a) * (R - 8)} stroke={on ? BRAND : '#ffffff'} strokeOpacity={on ? 0.9 : 0.15} strokeWidth={4} strokeLinecap="round" />;
        })}
        {/* Sections of the app orbit the phone, half hidden */}
        {ORBIT.map((Icon, k) => {
          const a = (k / ORBIT.length) * Math.PI * 2 + f / 50;
          const x = cx + Math.cos(a) * (R + 90);
          const y = cy + Math.sin(a) * (R + 40) * 0.55;
          const depth = (Math.sin(a) + 1) / 2;
          return <Chip key={k} Icon={Icon} x={x} y={y} size={44} opacity={(0.25 + 0.6 * depth) * phoneIn} scale={0.7 + 0.4 * depth} />;
        })}
        {/* The covered phone */}
        <g transform={`translate(${cx + shake} ${cy}) rotate(${-8 + shake}) scale(${0.6 + 0.4 * phoneIn})`} opacity={phoneIn}>
          <rect x={-105} y={-210} width={210} height={420} rx={38} fill="#0d1014" stroke="#3a4148" strokeWidth={4} />
          <rect x={-91} y={-196} width={182} height={392} rx={30} fill="#0f1a17" />
          <rect x={-32} y={-186} width={64} height={16} rx={8} fill="#000" />
          <rect x={-91} y={-196} width={182} height={392} rx={30} fill={BRAND} opacity={0.08 + 0.06 * Math.sin(f / 6)} />
          {Array.from({ length: 10 }, (_, k) => (
            <line key={k} x1={-91} y1={-176 + k * 42 - ((f * 1.5) % 42)} x2={91} y2={-216 + k * 42 - ((f * 1.5) % 42)} stroke={BRAND} strokeOpacity={0.12} strokeWidth={2} />
          ))}
          {/* A thin edge of the real screen peeks out when it shakes */}
          <rect x={-91} y={-196} width={182 * 0.12 * peek} height={392} rx={10} fill="#d6ffee" opacity={0.25 * peek} />
        </g>
        <Actor id="tva" x={230} pose={poseA} facing={1} lift={12 * peek} />
        <Actor id="tvb" x={850} pose={poseB} facing={-1} green lift={40 * bounce} />
      </svg>
      <Img src={staticFile('logo.svg')} style={{ position: 'absolute', left: cx - 52 + shake, top: cy - 52, width: 104, height: 104, borderRadius: 26, opacity: phoneIn, transform: `rotate(${-8 + shake}deg) scale(${0.6 + 0.4 * phoneIn})`, boxShadow: `0 0 60px -6px ${BRAND}` }} />
      {f > 150 && f < 190 ? (
        <div style={{ position: 'absolute', left: 230 - 40, top: 560, width: 80, textAlign: 'center', fontSize: 80, fontWeight: 200, color: '#ff9aa6', opacity: interpolate(f, [152, 158, 182, 190], [0, 1, 1, 0], clamp) }}>!</div>
      ) : null}

      {/* Title */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 290, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', padding: '10px 24px', borderRadius: 30, background: 'rgba(130,240,190,0.1)', border: '1px solid rgba(130,240,190,0.35)', fontSize: 28, fontWeight: 300, color: BRAND, letterSpacing: '0.14em', opacity: titleIn(10) }}>NEW APP · IPHONE & ANDROID</div>
        <div style={{ marginTop: 22, fontSize: 80, lineHeight: '90px', fontWeight: 200, color: INK, opacity: titleIn(20), transform: `translateY(${(1 - titleIn(20)) * 20}px)`, filter: `blur(${(1 - titleIn(20)) * 8}px)` }}>The MindKeep app</div>
        <div style={{ fontSize: 80, lineHeight: '94px', fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text', opacity: titleIn(34), transform: `translateY(${(1 - titleIn(34)) * 20}px)`, filter: `blur(${(1 - titleIn(34)) * 8}px)` }}>
          launches today.
        </div>
      </div>

      {/* When, and where */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1400, display: 'flex', justifyContent: 'center', opacity: Math.min(1, pill * 1.3), transform: `scale(${0.85 + 0.15 * pill})` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '18px 34px', borderRadius: 32, background: 'rgba(12,18,16,0.92)', border: `1px solid ${BRAND}66`, boxShadow: `0 0 50px -10px ${BRAND}` }}>
          <Clock size={42} strokeWidth={1.6} color={BRAND} />
          <span style={{ fontSize: 48, fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(105deg, ${INK} ${sweep - 14}%, #ffffff ${sweep}%, ${INK} ${sweep + 14}%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text' }}>{day}</span>
          <span style={{ fontSize: 48, fontWeight: 200, color: MUTED }}>·</span>
          <span style={{ fontSize: 48, fontWeight: 300, color: BRAND }}>{time}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1515, display: 'flex', justifyContent: 'center', gap: 28, fontSize: 26, fontWeight: 300, color: MUTED, opacity: platforms }}>
        {[
          { Icon: Globe, t: 'Web' },
          { Icon: Smartphone, t: 'iPhone' },
          { Icon: Smartphone, t: 'Android' },
        ].map(({ Icon, t }) => (
          <span key={t} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Icon size={26} strokeWidth={1.6} color={BRAND} />
            {t}
          </span>
        ))}
      </div>

      <Finish frame={f} />
    </AbsoluteFill>
  );
}

void STAGE_FLOOR;
