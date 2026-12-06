import { Check, Clock, Droplet, Globe, NotebookPen, Repeat, Salad, Smartphone, Wallet, type LucideIcon } from 'lucide-react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, BRAND_DEEP, INK, MUTED, font, rand } from './Dopamine';
import { Chip, Stage } from './NutritionStage';

// Story (still) on launch day: a phone in a beam of light with its cover sliding off to show the
// real app, a clock ring at 2 PM, the app's sections orbiting, no characters.
// Content stays between y 270 and 1580 (story UI).

const ORBIT: LucideIcon[] = [Check, Salad, Droplet, Wallet, Repeat, NotebookPen];

export function Teaser({ day = 'Today', time = '2 PM' }: { day?: string; time?: string }) {
  const cx = 540;
  const cy = 920;
  const R = 300;
  const hour = 14;
  // Hour hand pointing at 2.
  const ha = ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2;
  return (
    <AbsoluteFill style={{ background: '#080b0a', fontFamily: font }}>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <Stage id="tz" t={60} glow={1.3} />
        <defs>
          <linearGradient id="tz-beam" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#d6ffee" stopOpacity={0.34} />
            <stop offset="100%" stopColor="#d6ffee" stopOpacity={0} />
          </linearGradient>
          <radialGradient id="tz-halo" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.5} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </radialGradient>
          <clipPath id="tz-screen">
            <rect x={-91} y={-196} width={182} height={392} rx={30} />
          </clipPath>
        </defs>
        <polygon points="460,0 620,0 900,1400 180,1400" fill="url(#tz-beam)" style={{ filter: 'blur(26px)' }} />
        <circle cx={cx} cy={cy} r={300} fill="url(#tz-halo)" />
        {/* Clock ring, full, with a hand at 2 */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={BRAND} strokeWidth={5} style={{ filter: `drop-shadow(0 0 12px ${BRAND})` }} />
        {Array.from({ length: 12 }, (_, k) => {
          const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
          const big = k % 3 === 0 || k === 2;
          return <line key={k} x1={cx + Math.cos(a) * (R - (big ? 30 : 20))} y1={cy + Math.sin(a) * (R - (big ? 30 : 20))} x2={cx + Math.cos(a) * (R - 6)} y2={cy + Math.sin(a) * (R - 6)} stroke={k === 2 ? '#ffffff' : BRAND} strokeWidth={k === 2 ? 7 : 4} strokeLinecap="round" />;
        })}
        <circle cx={cx + Math.cos(ha) * R} cy={cy + Math.sin(ha) * R} r={18} fill="#0b1210" stroke="#ffffff" strokeWidth={4} style={{ filter: `drop-shadow(0 0 16px ${BRAND})` }} />
        {/* Sections of the app orbiting */}
        {ORBIT.map((Icon, k) => {
          const a = (k / ORBIT.length) * Math.PI * 2 + 0.9;
          const x = cx + Math.cos(a) * (R + 110);
          const y = cy + Math.sin(a) * (R + 40) * 0.6 + 60;
          const depth = (Math.sin(a) + 1) / 2;
          return <Chip key={k} Icon={Icon} x={x} y={y} size={46} opacity={0.35 + 0.6 * depth} scale={0.75 + 0.4 * depth} />;
        })}
        {/* Sparks */}
        {Array.from({ length: 26 }, (_, k) => {
          const a = rand(k + 3) * Math.PI * 2;
          const r = 180 + rand(k * 5) * 260;
          return <circle key={k} cx={cx + Math.cos(a) * r} cy={cy + Math.sin(a) * r} r={2 + rand(k * 7) * 4} fill={k % 3 ? BRAND : '#ffffff'} opacity={0.35 + 0.5 * rand(k * 11)} />;
        })}
        {/* The phone: the real app shows where the cover has slid off */}
        <g transform={`translate(${cx} ${cy}) rotate(-8)`}>
          <rect x={-105} y={-210} width={210} height={420} rx={38} fill="#0d1014" stroke="#3a4148" strokeWidth={4} />
          <g clipPath="url(#tz-screen)">
            <image href={staticFile('appstore/01-home.webp')} x={-91} y={-196} width={182} height={182 * (2000 / 923)} preserveAspectRatio="xMidYMin slice" />
            {/* Frosted cover sliding down */}
            <g transform="translate(0 170)">
              <rect x={-91} y={-196} width={182} height={392} fill="#0f1a17" />
              <rect x={-91} y={-196} width={182} height={392} fill={BRAND} opacity={0.12} />
              {Array.from({ length: 10 }, (_, k) => (
                <line key={k} x1={-91} y1={-176 + k * 42} x2={91} y2={-216 + k * 42} stroke={BRAND} strokeOpacity={0.14} strokeWidth={2} />
              ))}
              <rect x={-91} y={-200} width={182} height={6} fill={BRAND} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
            </g>
          </g>
          <rect x={-32} y={-186} width={64} height={16} rx={8} fill="#000" />
        </g>
      </svg>
      <Img src={staticFile('logo.svg')} style={{ position: 'absolute', left: cx - 44, top: cy + 70, width: 88, height: 88, borderRadius: 22, transform: 'rotate(-8deg)', boxShadow: `0 0 50px -6px ${BRAND}` }} />

      {/* Title */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 290, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', padding: '10px 24px', borderRadius: 30, background: 'rgba(130,240,190,0.1)', border: '1px solid rgba(130,240,190,0.35)', fontSize: 28, fontWeight: 300, color: BRAND, letterSpacing: '0.14em' }}>
          NEW APP · IPHONE & ANDROID
        </div>
        <div style={{ marginTop: 22, fontSize: 78, lineHeight: '88px', fontWeight: 200, color: INK }}>The MindKeep app</div>
        <div style={{ fontSize: 78, lineHeight: '92px', fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text' }}>
          launches today.
        </div>
      </div>

      {/* When and where */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1420, display: 'flex', justifyContent: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '18px 34px', borderRadius: 32, background: 'rgba(12,18,16,0.92)', border: `1px solid ${BRAND}66`, boxShadow: `0 0 50px -10px ${BRAND}` }}>
          <Clock size={42} strokeWidth={1.6} color={BRAND} />
          <span style={{ fontSize: 48, fontWeight: 300, color: INK }}>{day}</span>
          <span style={{ fontSize: 48, fontWeight: 200, color: MUTED }}>·</span>
          <span style={{ fontSize: 48, fontWeight: 300, color: BRAND }}>{time}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1535, display: 'flex', justifyContent: 'center', gap: 30, fontSize: 26, fontWeight: 300, color: MUTED }}>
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
    </AbsoluteFill>
  );
}
