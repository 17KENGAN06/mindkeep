import { Check, Globe, RefreshCw, Smartphone } from 'lucide-react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, BRAND_DEEP, INK, MUTED, font, rand } from './Dopamine';
import { Figure, STAND, type Pose } from './Figure';

// Carousel post (1080×1350): one account on the web and on the phone. Same dark stage and mint
// accent as the reels, the two characters, real screens.

const H = 1350;
const FLOOR = 1150;
const GREY = { color: '#b6bbbc', light: '#f6f7f6', dark: '#5f6566' };
const GREEN = { color: BRAND, light: '#effff7', dark: '#2f8f65' };

function Backdrop({ children }: { children: React.ReactNode }) {
  return (
    <AbsoluteFill style={{ background: '#080b0a', fontFamily: font, color: INK }}>
      <svg width={1080} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <radialGradient id="sp-bg" cx="0.5" cy="0.45" r="0.8">
            <stop offset="0%" stopColor="#173029" />
            <stop offset="60%" stopColor="#0d1714" />
            <stop offset="100%" stopColor="#070a09" />
          </radialGradient>
          <linearGradient id="sp-fade" x1="0" x2="0" y1={FLOOR} y2={H} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.22} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0.03} />
          </linearGradient>
        </defs>
        <rect width={1080} height={H} fill="url(#sp-bg)" />
        {Array.from({ length: 34 }, (_, k) => (
          <circle key={k} cx={rand(k * 3 + 1) * 1080} cy={rand(k * 7 + 2) * FLOOR} r={1 + rand(k) * 1.6} fill={BRAND} opacity={0.18 + 0.2 * rand(k + 9)} />
        ))}
        <rect y={FLOOR} width={1080} height={H - FLOOR} fill="#070a09" />
        <g stroke="url(#sp-fade)" strokeWidth={2}>
          {Array.from({ length: 15 }, (_, k) => {
            const x = -1200 + k * 240;
            return <line key={k} x1={540 + (x - 540) * 0.12} y1={FLOOR} x2={x} y2={H} />;
          })}
          {Array.from({ length: 6 }, (_, k) => {
            const y = FLOOR + ((k + 1) / 6) ** 2 * (H - FLOOR);
            return <line key={`h${k}`} x1={0} y1={y} x2={1080} y2={y} />;
          })}
        </g>
        <rect y={FLOOR - 1} width={1080} height={2} fill={BRAND} opacity={0.35} />
      </svg>
      {children}
    </AbsoluteFill>
  );
}

function Title({ top, line1, line2, sub }: { top: number; line1: string; line2: string; sub?: string }) {
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, top, textAlign: 'center' }}>
      <div style={{ fontSize: 80, lineHeight: '88px', fontWeight: 200 }}>{line1}</div>
      <div style={{ fontSize: 80, lineHeight: '92px', fontWeight: 300, color: 'transparent', backgroundImage: `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)`, WebkitBackgroundClip: 'text', backgroundClip: 'text' }}>
        {line2}
      </div>
      {sub ? <div style={{ marginTop: 18, fontSize: 32, lineHeight: '44px', fontWeight: 300, color: MUTED }}>{sub}</div> : null}
    </div>
  );
}

function Laptop({ x, y, w, src }: { x: number; y: number; w: number; src: string }) {
  const h = w * 0.62;
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y, width: w }}>
      <div style={{ width: w, height: h, borderRadius: 18, background: '#0d1014', border: '3px solid #3a4148', padding: 10, boxSizing: 'border-box', boxShadow: `0 40px 80px -30px rgba(0,0,0,0.95), 0 0 70px -20px ${BRAND}77` }}>
        <div style={{ width: '100%', height: '100%', borderRadius: 8, overflow: 'hidden', background: '#121617' }}>
          <Img src={staticFile(src)} style={{ display: 'block', width: '102%', marginLeft: '-1%' }} />
        </div>
      </div>
      <div style={{ margin: '0 -40px', height: 18, borderRadius: '0 0 20px 20px', background: 'linear-gradient(180deg, #4a5257, #23282b)' }} />
    </div>
  );
}

function Phone({ x, y, w, src, rot = 0 }: { x: number; y: number; w: number; src: string; rot?: number }) {
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y, width: w, height: w * 2.1, transform: `rotate(${rot}deg)`, borderRadius: w * 0.18, background: '#0d1014', border: '3px solid #3a4148', padding: 8, boxSizing: 'border-box', boxShadow: `0 40px 80px -30px rgba(0,0,0,0.95), 0 0 60px -20px ${BRAND}88` }}>
      <div style={{ width: '100%', height: '100%', borderRadius: w * 0.14, overflow: 'hidden', background: '#0b0d0e' }}>
        <Img src={staticFile(src)} style={{ display: 'block', width: '100%' }} />
      </div>
    </div>
  );
}

function Dots({ n }: { n: number }) {
  return (
    <div style={{ position: 'absolute', left: 80, right: 80, bottom: 40, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 26, fontWeight: 300, color: MUTED }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <Img src={staticFile('logo.svg')} style={{ width: 40, height: 40, borderRadius: 10 }} />
        MindKeep
      </span>
      <span>{n} / 3</span>
    </div>
  );
}

const SIT: Pose = { ...STAND, lean: 8, head: 20, armBack: [52, 56], armFront: [48, 52] };
const WALK: Pose = { lean: 6, head: 18, armBack: [20, 22], armFront: [70, 70], legBack: [-20, -8], legFront: [22, -20], plant: 0 };

export function SyncSlide({ n }: { n: 1 | 2 | 3 }) {
  if (n === 1)
    return (
      <Backdrop>
        <Title top={90} line1="Start at your desk." line2="Finish on the go." />
        <Laptop x={330} y={400} w={520} src="web/cal-a1.jpg" />
        <Phone x={830} y={350} w={210} src="appstore/05-nutrition.webp" rot={6} />
        {/* Sync arc between them */}
        <svg width={1080} height={H} style={{ position: 'absolute', inset: 0 }}>
          <path d="M560,390 Q670,300 740,340" fill="none" stroke={BRAND} strokeWidth={4} strokeDasharray="10 12" strokeLinecap="round" />
          <circle cx={655} cy={330} r={36} fill="#0d1513" stroke={BRAND} strokeWidth={2} />
        </svg>
        <RefreshCw size={36} strokeWidth={1.8} color={BRAND} style={{ position: 'absolute', left: 637, top: 312 }} />
        <svg width={1080} height={H} style={{ position: 'absolute', inset: 0 }}>
          <ellipse cx={330} cy={FLOOR + 4} rx={60} ry={8} fill="#000" opacity={0.6} />
          <g transform={`translate(330 ${FLOOR}) scale(0.5) translate(-330 ${-FLOOR})`}>
            <Figure id="s1a" x={330} floor={FLOOR} pose={{ ...STAND, head: -18, armFront: [150, -10] }} facing={1} {...GREEN} glow={0.4} />
          </g>
          <ellipse cx={830} cy={FLOOR + 4} rx={60} ry={8} fill="#000" opacity={0.6} />
          <g transform={`translate(830 ${FLOOR}) scale(0.5) translate(-830 ${-FLOOR})`}>
            <Figure id="s1b" x={830} floor={FLOOR} pose={WALK} facing={-1} {...GREEN} glow={0.4} />
          </g>
        </svg>
        <Dots n={1} />
      </Backdrop>
    );
  if (n === 2)
    return (
      <Backdrop>
        <Title top={90} line1="One account." line2="Everything in sync." sub="Add a meal on the laptop, tick it off on your phone." />
        {[
          { label: 'Tasks', src: 'appstore/02-tasks.webp' },
          { label: 'Food', src: 'appstore/05-nutrition.webp' },
          { label: 'Budget', src: 'appstore/06-budget.webp' },
        ].map((it, k) => (
          <div key={it.label}>
            <Phone x={230 + k * 310} y={500 + (k === 1 ? -30 : 0)} w={220} src={it.src} rot={(k - 1) * 4} />
            <div style={{ position: 'absolute', left: 230 + k * 310 - 110, top: 990, width: 220, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 30, fontWeight: 300 }}>
              <span style={{ display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 15, background: BRAND }}>
                <Check size={20} strokeWidth={3} color="#07110d" />
              </span>
              {it.label}
            </div>
          </div>
        ))}

        <Dots n={2} />
      </Backdrop>
    );
  return (
    <Backdrop>
      <Title top={90} line1="Wherever you are," line2="MindKeep is there." />
      {[
        { Icon: Globe, title: 'Web', sub: 'mindkeep.cloud' },
        { Icon: Smartphone, title: 'iPhone', sub: 'App Store' },
        { Icon: Smartphone, title: 'Android', sub: 'Google Play' },
      ].map((p, k) => (
        <div key={p.title} style={{ position: 'absolute', left: 140, right: 140, top: 360 + k * 140, height: 116, display: 'flex', alignItems: 'center', gap: 28, padding: '0 36px', borderRadius: 32, background: 'rgba(14,21,19,0.92)', border: `1px solid ${BRAND}55`, boxShadow: `0 0 50px -20px ${BRAND}` }}>
          <span style={{ display: 'grid', placeItems: 'center', width: 70, height: 70, borderRadius: 22, background: 'rgba(130,240,190,0.1)', border: `1px solid ${BRAND}66` }}>
            <p.Icon size={38} strokeWidth={1.6} color={BRAND} />
          </span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 40, fontWeight: 300 }}>{p.title}</div>
            <div style={{ fontSize: 24, fontWeight: 300, color: MUTED, letterSpacing: '0.06em' }}>{p.sub}</div>
          </div>
          <span style={{ display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 22, background: BRAND }}>
            <Check size={28} strokeWidth={3} color="#07110d" />
          </span>
        </div>
      ))}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 790, textAlign: 'center', fontSize: 34, fontWeight: 300, color: BRAND }}>Free to start · link in bio</div>
      <svg width={1080} height={H} style={{ position: 'absolute', inset: 0 }}>
        <ellipse cx={428} cy={FLOOR + 4} rx={50} ry={7} fill="#000" opacity={0.6} />
        <ellipse cx={652} cy={FLOOR + 4} rx={50} ry={7} fill="#000" opacity={0.6} />
        <g transform={`translate(540 ${FLOOR}) scale(0.46) translate(-540 ${-FLOOR})`}>
          <Figure id="s3a" x={300} floor={FLOOR} pose={{ ...STAND, armBack: [-150, 10], armFront: [150, -10], head: -12 }} facing={1} {...GREY} />
          <Figure id="s3b" x={780} floor={FLOOR} pose={{ ...STAND, armBack: [-150, 10], armFront: [150, -10], head: -12 }} facing={-1} {...GREEN} glow={0.4} />
        </g>
      </svg>
      <Dots n={3} />
    </Backdrop>
  );
}

void SIT;
