import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { Tablet } from 'lucide-react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, Finish } from './Dopamine';
import { Figure, STAND, figureGeometry, type Pose } from './Figure';
import { display } from './GlassUI';
import { GREY, MINT, MintGlow } from './Mint';
import { Grain, armOnto } from './PitStory';

// Story: MindKeep is out on iPad (App Store first, Android tablets too). One still, 1080x1920.
// A big iPad with the real app floats in a cone of light; Grey cheers, Mint presents it.

const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

type Pt = { x: number; y: number };
const FLOOR = 1430;
const K = 0.56; // the characters stand small next to the big iPad
const PAD = { x: 270, y: 540, w: 540, h: 720 }; // the iPad, portrait 3:4
const BEZEL = 22;

const GREY_X = 175;
const MINT_X = 905;

/** Converts a point in screen space to the unscaled figure space of a character standing at `x`. */
const toFig = (x: number, p: Pt): Pt => ({ x: x + (p.x - x) / K, y: FLOOR + (p.y - FLOOR) / K });

function greyPose(): Pose {
  const base: Pose = { ...STAND, lean: -4, head: -22 };
  const sh = figureGeometry(GREY_X, FLOOR, base, 1).shoulder;
  return {
    ...base,
    armFront: armOnto(sh, { x: sh.x + 120, y: sh.y - 150 }, 1, base.lean),
    armBack: [-4, 16],
  };
}

function mintPose(): Pose {
  const base: Pose = { ...STAND, lean: -3, head: -16 };
  const sh = figureGeometry(MINT_X, FLOOR, base, -1).shoulder;
  // an open hand held out towards the iPad's lower corner, presenting it
  const hand = toFig(MINT_X, { x: PAD.x + PAD.w + 22, y: PAD.y + PAD.h - 120 });
  return { ...base, armFront: armOnto(sh, hand, -1, base.lean), armBack: [4, 14] };
}

function Character({ id, x, pose, facing, mint }: { id: string; x: number; pose: Pose; facing: 1 | -1; mint?: boolean }) {
  const fig = <Figure id={id} x={x} floor={FLOOR} pose={pose} facing={facing} {...(mint ? MINT : GREY)} eyes="brow" mood="calm" />;
  return (
    <g transform={`translate(${x} ${FLOOR}) scale(${K}) translate(${-x} ${-FLOOR})`}>
      <ellipse cx={x} cy={FLOOR + 2} rx={90} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(4px)' }} />
      {mint ? <MintGlow power={1.1}>{fig}</MintGlow> : fig}
    </g>
  );
}

function Stage() {
  const motes = Array.from({ length: 40 }, (_, i) => {
    const u = (0.5 + i * 0.7548776662) % 1;
    const v = (0.5 + i * 0.569840291) % 1;
    const y = 440 + v * 980;
    const spread = 120 + (y - 440) * 0.42;
    return { x: 540 + (u - 0.5) * 2 * spread, y, r: 2 + (i % 3) * 1.5, o: 0.1 + ((i * 7) % 5) * 0.06 };
  });
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <linearGradient id="ip-cone" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.2} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0.02} />
        </linearGradient>
        <linearGradient id="ip-floor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0b1210" />
          <stop offset="100%" stopColor="#03050a" />
        </linearGradient>
        <radialGradient id="ip-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.3} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect width={1080} height={1920} fill="#03050a" />
      {/* the cone of light from above */}
      <polygon points={`470,420 610,420 1000,${FLOOR} 80,${FLOOR}`} fill="url(#ip-cone)" style={{ filter: 'blur(30px)' }} />
      <ellipse cx={540} cy={PAD.y + PAD.h / 2} rx={460} ry={520} fill="url(#ip-halo)" />
      {/* floor */}
      <rect y={FLOOR} width={1080} height={1920 - FLOOR} fill="url(#ip-floor)" />
      <rect y={FLOOR} width={1080} height={2} fill={BRAND} opacity={0.18} />
      <ellipse cx={540} cy={FLOOR + 8} rx={420} ry={46} fill={BRAND} opacity={0.2} style={{ filter: 'blur(30px)' }} />
      {motes.map((m, i) => (
        <circle key={i} cx={m.x} cy={m.y} r={m.r} fill="#c9f7e2" opacity={m.o} style={{ filter: 'blur(1.2px)' }} />
      ))}
    </svg>
  );
}

/** The iPad itself: aluminium edge, black bezel, the real app on screen, a soft glare. */
function Ipad() {
  const { x, y, w, h } = PAD;
  return (
    <>
      <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 52, background: 'linear-gradient(145deg, #3a4047, #1b1f24 45%, #2c3238)', boxShadow: `0 0 0 1.5px rgba(255,255,255,0.16), 0 40px 120px rgba(0,0,0,0.65), 0 0 90px rgba(130,240,190,0.22)` }}>
        <div style={{ position: 'absolute', inset: 5, borderRadius: 47, background: '#050607' }} />
        <div style={{ position: 'absolute', left: BEZEL, top: BEZEL, right: BEZEL, bottom: BEZEL, borderRadius: 30, overflow: 'hidden', background: '#0b0e12' }}>
          <Img src={staticFile('appstore/01-home.webp')} style={{ position: 'absolute', left: 0, top: -46, width: '100%', height: 'calc(100% + 46px)', objectFit: 'cover', objectPosition: 'top' }} />
          {/* glass glare */}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(120deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 32%, rgba(255,255,255,0) 33%, rgba(255,255,255,0) 100%)' }} />
        </div>
        {/* front camera */}
        <div style={{ position: 'absolute', left: w / 2 - 4, top: 8, width: 8, height: 8, borderRadius: 4, background: '#1a2026', boxShadow: 'inset 0 0 2px rgba(120,160,200,0.6)' }} />
      </div>
      {/* reflection on the floor */}
      <div style={{ position: 'absolute', left: x, top: FLOOR + 14, width: w, height: 120, borderRadius: 52, background: 'linear-gradient(180deg, rgba(130,240,190,0.10), rgba(130,240,190,0))', filter: 'blur(6px)', transform: 'scaleY(0.6)', transformOrigin: 'top' }} />
    </>
  );
}

function StorePill({ top, label, primary }: { top: string; label: string; primary?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: primary ? '16px 30px 16px 24px' : '11px 22px 11px 18px',
        borderRadius: primary ? 24 : 18,
        background: primary ? 'rgba(235,250,243,0.96)' : 'rgba(18,22,26,0.7)',
        border: primary ? 'none' : '1px solid rgba(255,255,255,0.16)',
        boxShadow: primary ? '0 0 40px rgba(130,240,190,0.35), 0 12px 30px rgba(0,0,0,0.4)' : undefined,
        fontFamily: display,
        letterSpacing: 'normal',
        color: primary ? '#0a0f0d' : '#c9d0d8',
      }}
    >
      <Tablet size={primary ? 40 : 28} strokeWidth={1.6} />
      <div>
        <div style={{ fontSize: primary ? 17 : 14, lineHeight: 1.1, fontWeight: 500, opacity: 0.7, letterSpacing: '0.04em' }}>{top}</div>
        <div style={{ fontSize: primary ? 34 : 24, lineHeight: 1.1, fontWeight: 600 }}>{label}</div>
      </div>
    </div>
  );
}

export function IpadStory() {
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Stage />
      <Ipad />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <Character id="ip-grey" x={GREY_X} pose={greyPose()} facing={1} />
        <Character id="ip-mint" x={MINT_X} pose={mintPose()} facing={-1} mint />
      </svg>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 236, display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.34em' }}>
        <span style={{ color: BRAND }}>NEW</span>
        <span style={{ color: '#e9ece9', opacity: 0.55 }}>MINDKEEP</span>
      </div>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 284, fontFamily: display, fontWeight: 600, fontSize: 64, lineHeight: 1.06, letterSpacing: '-0.02em', color: '#e9ece9' }}>
        Your whole day.
        <br />
        <span style={{ color: BRAND, textShadow: '0 0 30px rgba(130,240,190,0.4)' }}>Now on iPad.</span>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1480, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <StorePill top="Download on the" label="App Store" primary />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontFamily: mono, fontWeight: 700, fontSize: 16, letterSpacing: '0.24em', color: '#6d7884' }}>
          ALSO ON ANDROID ·
          <StorePill top="Get it on" label="Google Play" />
        </div>
      </div>
      <Grain />
      <Finish frame={0} />
    </AbsoluteFill>
  );
}
