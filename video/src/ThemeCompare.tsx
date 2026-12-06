import { AbsoluteFill, Img, staticFile } from 'remotion';
import { font } from './Dopamine';
import { Figure, STAND, type Pose } from './Figure';

// A side-by-side look at the brand in different accent colours: the characters in a scene and the
// real app screens. The app screens are the real screenshots with a colour filter, so the accent
// moves while everything else stays as it is (a preview, not the final UI).

type Theme = {
  name: string;
  note: string;
  figure: { color: string; light: string; dark: string; glow: number };
  bg: [string, string];
  light: string;
  accent: string;
  ink: string;
  filter: string;
};

export const THEMES: Theme[] = [
  {
    name: 'Mint (now)',
    note: 'Neon on near-black',
    figure: { color: '#82f0be', light: '#effff7', dark: '#2f8f65', glow: 0.6 },
    bg: ['#1a2e29', '#0b0f0f'],
    light: '#d6ffee',
    accent: '#82f0be',
    ink: '#f3f1ec',
    filter: 'none',
  },
  {
    name: 'Bottle green & ivory',
    note: 'Light, quiet luxury (watch, perfume)',
    figure: { color: '#1f5a45', light: '#5f9a80', dark: '#0e3328', glow: 0 },
    bg: ['#f6f1e7', '#e6dccb'],
    light: '#ffffff',
    accent: '#a8834f',
    ink: '#163d30',
    filter: 'invert(1) hue-rotate(180deg) saturate(0.55) brightness(1.02) sepia(0.12)',
  },
  {
    name: 'Forest & brass',
    note: 'Dark, warm, members club',
    figure: { color: '#2f6e55', light: '#8fc2a8', dark: '#173d30', glow: 0 },
    bg: ['#1b2a22', '#0c120f'],
    light: '#f1d9a6',
    accent: '#c9a46a',
    ink: '#efe6d6',
    filter: 'saturate(0.55) brightness(0.85) sepia(0.18)',
  },
  {
    name: 'Jade stone & stone grey',
    note: 'Light, natural, spa',
    figure: { color: '#5f9c84', light: '#d9efe4', dark: '#2f5e4c', glow: 0 },
    bg: ['#ecebe6', '#d6d4cc'],
    light: '#ffffff',
    accent: '#3f7a63',
    ink: '#24322c',
    filter: 'invert(1) hue-rotate(180deg) saturate(0.5) brightness(1.03)',
  },
];

const GREY = { color: '#b6bbbc', light: '#f6f7f6', dark: '#5f6566' };
const WAVE: Pose = { ...STAND, head: -6, armFront: [128, 34], armBack: [4, 10] };
const THINK: Pose = { ...STAND, lean: 3, head: 10, armBack: [8, 14], armFront: [112, 78] };

const COL_W = 600;
const W = THEMES.length * COL_W;
export const COMPARE_SIZE = { width: W, height: 1640 };

function Column({ th, i }: { th: Theme; i: number }) {
  return (
    <div style={{ position: 'absolute', left: i * COL_W, top: 0, width: COL_W, height: 1640, background: `radial-gradient(ellipse 90% 60% at 50% 35%, ${th.bg[0]} 0%, ${th.bg[1]} 75%)`, borderRight: '1px solid rgba(255,255,255,0.06)', fontFamily: font }}>
      {/* Title */}
      <div style={{ position: 'absolute', left: 40, top: 40, right: 40 }}>
        <div style={{ fontSize: 38, fontWeight: 300, color: th.ink }}>{th.name}</div>
        <div style={{ marginTop: 6, fontSize: 22, fontWeight: 300, color: th.accent }}>{th.note}</div>
        <div style={{ marginTop: 18, display: 'flex', gap: 10 }}>
          {[th.figure.color, th.figure.dark, th.bg[0], th.ink].map((c) => (
            <span key={c} style={{ width: 40, height: 40, borderRadius: 12, background: c, border: '1px solid rgba(255,255,255,0.15)' }} />
          ))}
        </div>
      </div>
      {/* Scene: lamp light, two characters */}
      <svg width={COL_W} height={760} style={{ position: 'absolute', left: 0, top: 200 }}>
        <defs>
          <linearGradient id={`cone${i}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={th.light} stopOpacity={0.3} />
            <stop offset="100%" stopColor={th.light} stopOpacity={0} />
          </linearGradient>
        </defs>
        <polygon points="380,40 470,40 600,700 250,700" fill={`url(#cone${i})`} style={{ filter: 'blur(16px)' }} />
        <rect y={700} width={COL_W} height={60} fill="#000" opacity={th.bg[0] > "#c" ? 0.06 : 0.35} />
        <g transform="translate(0 700) scale(0.62) translate(0 -1310)">
          <ellipse cx={230} cy={1314} rx={110} ry={12} fill="#000" opacity={0.6} />
          <ellipse cx={680} cy={1314} rx={110} ry={12} fill="#000" opacity={0.6} />
          <Figure id={`g${i}`} x={230} floor={1310} pose={THINK} facing={1} {...GREY} />
          <Figure id={`t${i}`} x={680} floor={1310} pose={WAVE} facing={-1} color={th.figure.color} light={th.figure.light} dark={th.figure.dark} glow={th.figure.glow} />
        </g>
      </svg>
      {/* Logo and a caption in the theme */}
      <div style={{ position: 'absolute', left: 40, right: 40, top: 900, display: 'flex', alignItems: 'center', gap: 14 }}>
        <Img src={staticFile('logo.svg')} style={{ width: 54, height: 54, borderRadius: 13, filter: th.filter }} />
        <div>
          <div style={{ fontSize: 30, fontWeight: 200, color: th.ink }}>MindKeep</div>
          <div style={{ fontSize: 22, fontWeight: 300, color: th.accent }}>Know what you eat.</div>
        </div>
      </div>
      {/* Two real app screens with the accent shifted */}
      {['appstore/05-nutrition.webp', 'appstore/02-tasks.webp'].map((src, k) => (
        <div key={src} style={{ position: 'absolute', left: 36 + k * 268, top: 1020, width: 260, height: 260 * (2000 / 923), overflow: 'hidden', borderRadius: 26, border: '3px solid #2a2f33', background: '#0b0d0e', boxShadow: '0 30px 60px -20px rgba(0,0,0,0.9)' }}>
          <Img src={staticFile(src)} style={{ width: '100%', display: 'block', filter: th.filter }} />
        </div>
      ))}
    </div>
  );
}

export function ThemeCompare() {
  return (
    <AbsoluteFill style={{ background: '#08090a' }}>
      {THEMES.map((th, i) => (
        <Column key={th.name} th={th} i={i} />
      ))}
    </AbsoluteFill>
  );
}
