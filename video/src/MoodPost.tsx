import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { COMIC_POSES } from './DailyComic';
import { BRAND, Finish, rand } from './Dopamine';
import { Figure, STAND, figureGeometry, type Pose } from './Figure';
import { display } from './GlassUI';
import { MINT, MintGlow } from './Mint';

// Carousel post (1080×1350): "Your mood changes. Keep going anyway."
// Mood is weather, the routine is the ground. Rest is part of the plan, but the minimum for
// today still matters. Same look as the morning comic: midnight background, pale mint character,
// Syne headlines, mono kickers, MINDKEEP signature.
export const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

export const MOOD_SLIDES = 8;
const W = 1080;
const H = 1350;
export const TEXT = '#eef2f7';
export const MUTED = '#8a97a8';

// --------------------------------------------------------------- shared pieces
const { WALK, HOLD_CARD } = COMIC_POSES;
const SIT: Pose = { lean: -6, head: 14, armBack: [20, 40], armFront: [56, 96], legBack: [76, -86], legFront: [84, -94] };
const PROUD: Pose = { ...STAND, lean: -3, head: -10, armFront: [155, -20], armBack: [8, 12] };

function Mint({ x, floor, pose, facing = 1, scale = 0.62, mood = 'focused', glow = 1.5, children }: { x: number; floor: number; pose: Pose; facing?: 1 | -1; scale?: number; mood?: 'focused' | 'calm' | 'sad'; glow?: number; children?: React.ReactNode }) {
  return (
    <g transform={`translate(${x} ${floor}) scale(${scale}) translate(${-x} ${-floor})`}>
      <ellipse cx={x} cy={floor + 4} rx={120} ry={13} fill="#000" opacity={0.6} style={{ filter: 'blur(6px)' }} />
      <MintGlow power={glow}>
        <Figure id={`m-${x}-${floor}`} x={x} floor={floor} pose={pose} facing={facing} {...MINT} eyes="brow" mood={mood} />
      </MintGlow>
      {children}
    </g>
  );
}

/** Hand position in canvas space for a scaled Mint. */
function handOf(x: number, floor: number, pose: Pose, facing: 1 | -1 = 1, scale = 0.62) {
  const h = figureGeometry(x, floor, pose, facing).armFront.hand;
  return { x: x + (h.x - x) * scale, y: floor + (h.y - floor) * scale };
}
function headOf(x: number, floor: number, pose: Pose, facing: 1 | -1 = 1, scale = 0.62) {
  const h = figureGeometry(x, floor, pose, facing).head;
  return { x: x + (h.x - x) * scale, y: floor + (h.y - floor) * scale };
}

function Header({ n, title, accent, sub }: { n: number; title: string; accent?: string; sub?: string }) {
  return (
    <div style={{ position: 'absolute', left: 72, right: 72, top: 80 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.34em' }}>
        <span style={{ color: BRAND }}>CONSISTENCY</span>
        <span style={{ color: '#e9ece9', opacity: 0.55 }}>MINDKEEP</span>
      </div>
      <div style={{ marginTop: 44, fontFamily: display, fontWeight: 600, fontSize: 74, lineHeight: 1.04, color: TEXT, whiteSpace: 'pre-line', letterSpacing: '-0.01em' }}>
        {title}
        {accent ? <span style={{ color: BRAND }}>{`\n${accent}`}</span> : null}
      </div>
      {sub ? <div style={{ marginTop: 24, fontFamily: display, fontWeight: 400, fontSize: 32, lineHeight: 1.3, color: MUTED, whiteSpace: 'pre-line' }}>{sub}</div> : null}
    </div>
  );
}

function Footer({ n, hint }: { n: number; hint?: string }) {
  return (
    <div style={{ position: 'absolute', left: 72, right: 72, bottom: 64, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', gap: 10 }}>
        {Array.from({ length: MOOD_SLIDES }, (_, i) => (
          <span key={i} style={{ width: 28, height: 6, borderRadius: 3, background: i <= n ? BRAND : 'rgba(255,255,255,0.12)', boxShadow: i === n ? `0 0 10px ${BRAND}` : undefined }} />
        ))}
      </div>
      <span style={{ fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.3em', color: MUTED }}>{hint ?? `${n + 1}/${MOOD_SLIDES}`}</span>
    </div>
  );
}

export function Backdrop({ glowX = 760, glowY = 1000 }: { glowX?: number; glowY?: number }) {
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 70% 45% at ${(glowX / W) * 100}% ${(glowY / H) * 100}%, rgba(64,140,110,0.18) 0%, rgba(3,5,10,0) 70%), #03050a` }} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        {Array.from({ length: 36 }, (_, i) => (
          <circle key={i} cx={rand(i + 3) * W} cy={rand(i + 77) * H} r={0.8 + rand(i + 9) * 1.4} fill="#fff" opacity={0.05 + 0.12 * rand(i + 31)} />
        ))}
      </svg>
    </>
  );
}

export const FLOOR_Y = 1180;
export function Floor() {
  return (
    <>
      <rect x={0} y={FLOOR_Y} width={W} height={H - FLOOR_Y} fill="#05070a" />
      <rect x={0} y={FLOOR_Y - 1} width={W} height={2} fill="#ffffff" opacity={0.07} />
    </>
  );
}

/** The mood line: the same week used on slides 1–3. */
const MOOD = [0.78, 0.42, 0.62, 0.18, 0.7, 0.32, 0.74];
function moodPath(x0: number, x1: number, top: number, bottom: number) {
  const pts = MOOD.map((v, i) => ({ x: x0 + ((x1 - x0) * i) / (MOOD.length - 1), y: bottom - (bottom - top) * v }));
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const mx = (a.x + b.x) / 2;
    d += ` C ${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`;
  }
  return { d, pts };
}

/** A small rain cloud (Grey's mood) above a point. */
function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g fill="#2a323d">
        <circle cx={-40} cy={10} r={30} />
        <circle cx={0} cy={-6} r={40} />
        <circle cx={42} cy={10} r={28} />
        <rect x={-70} y={10} width={140} height={30} rx={15} />
      </g>
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1={-50 + i * 20} y1={56 + (i % 2) * 14} x2={-56 + i * 20} y2={78 + (i % 2) * 14} stroke="#7f9bb8" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      ))}
    </g>
  );
}

export function Pill({ children, green }: { children: React.ReactNode; green?: boolean }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '14px 24px',
        borderRadius: 30,
        background: green ? 'rgba(130,240,190,0.1)' : 'rgba(16,22,32,0.55)',
        border: `1px solid ${green ? 'rgba(130,240,190,0.35)' : 'rgba(220,230,245,0.16)'}`,
        fontFamily: mono,
        fontWeight: 700,
        fontSize: 20,
        letterSpacing: '0.24em',
        color: green ? BRAND : '#cfd6de',
      }}
    >
      {green ? <span style={{ width: 10, height: 10, borderRadius: 5, background: BRAND, boxShadow: `0 0 10px ${BRAND}` }} /> : null}
      {children}
    </div>
  );
}

export const glass: React.CSSProperties = {
  borderRadius: 26,
  background: 'rgba(16,22,32,0.55)',
  border: '1px solid rgba(220,230,245,0.14)',
  boxShadow: '0 20px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.06)',
};

// --------------------------------------------------------------- slides
function Cover() {
  const { d } = moodPath(60, 1020, 720, 1020);
  const x = 600;
  return (
    <>
      <Backdrop glowX={600} glowY={1100} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <path d={d} fill="none" stroke="#5b6672" strokeWidth={4} strokeDasharray="2 12" strokeLinecap="round" opacity={0.6} />
        <Floor />
        <line x1={0} y1={FLOOR_Y} x2={W} y2={FLOOR_Y} stroke={BRAND} strokeWidth={4} opacity={0.75} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
        <Cloud x={headOf(x, FLOOR_Y, WALK).x - 10} y={headOf(x, FLOOR_Y, WALK).y - 170} s={0.9} />
        <Mint x={x} floor={FLOOR_Y} pose={WALK} mood="sad" />
      </svg>
      <Header n={0} title={'Your mood\nwill change.'} accent="Keep going anyway." />
      <Footer n={0} hint="SWIPE →" />
    </>
  );
}

function Weather() {
  const x0 = 120;
  const x1 = 980;
  const { d, pts } = moodPath(x0, x1, 620, 1020);
  const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  return (
    <>
      <Backdrop glowX={540} glowY={850} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        {[620, 820, 1020].map((y) => (
          <line key={y} x1={x0} y1={y} x2={x1} y2={y} stroke="#ffffff" opacity={0.06} strokeWidth={2} />
        ))}
        <path d={d} fill="none" stroke="#c9d2db" strokeWidth={5} strokeLinecap="round" />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={11} fill="#03050a" stroke="#c9d2db" strokeWidth={4} />
            <text x={p.x} y={1090} textAnchor="middle" fill={MUTED} fontFamily={mono} fontWeight={700} fontSize={20} letterSpacing={3}>
              {days[i]}
            </text>
          </g>
        ))}
        {/* weather over the highs and lows */}
        <Cloud x={pts[3]!.x} y={pts[3]!.y - 130} s={0.6} />
        <circle cx={pts[0]!.x + 70} cy={pts[0]!.y - 110} r={26} fill="#f3e3b5" opacity={0.85} style={{ filter: 'drop-shadow(0 0 14px #f3e3b5)' }} />
        <circle cx={pts[4]!.x} cy={pts[4]!.y - 90} r={22} fill="#f3e3b5" opacity={0.7} style={{ filter: 'drop-shadow(0 0 12px #f3e3b5)' }} />
        <Cloud x={pts[5]!.x} y={pts[5]!.y - 120} s={0.45} />
        {['GREAT', 'OKAY', 'LOW'].map((t, i) => (
          <text key={t} x={x0 - 18} y={626 + i * 200} textAnchor="end" fill="#5b6672" fontFamily={mono} fontWeight={700} fontSize={16} letterSpacing={2}>
            {t}
          </text>
        ))}
      </svg>
      <Header n={1} title="Mood is weather." sub={'It changes every day.\nThat is normal — not a failure.'} />
      <Footer n={1} />
    </>
  );
}

function Ground() {
  const x0 = 80;
  const x1 = 1000;
  const { d } = moodPath(x0, x1, 600, 900);
  const lineY = 1000;
  const x = 700;
  return (
    <>
      <Backdrop glowX={700} glowY={1050} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <path d={d} fill="none" stroke="#5b6672" strokeWidth={4} strokeLinecap="round" opacity={0.7} />
        <text x={x0} y={575} fill="#5b6672" fontFamily={mono} fontWeight={700} fontSize={18} letterSpacing={3}>
          MOOD
        </text>
        <line x1={x0} y1={lineY} x2={x1} y2={lineY} stroke={BRAND} strokeWidth={6} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
        {Array.from({ length: 7 }, (_, i) => (
          <circle key={i} cx={x0 + 40 + i * 90} cy={lineY} r={9} fill={BRAND} opacity={i * 90 + 40 + x0 < x - 40 ? 1 : 0.25} />
        ))}
        <text x={x0} y={lineY + 52} fill={BRAND} fontFamily={mono} fontWeight={700} fontSize={18} letterSpacing={3}>
          YOUR ROUTINE
        </text>
        <Mint x={x} floor={lineY - 3} pose={WALK} scale={0.5} />
      </svg>
      <Header n={2} title="Your routine" accent="is the ground." sub={'Mood goes up and down.\nThe path you walk stays.'} />
      <Footer n={2} />
    </>
  );
}

function Rest() {
  const x = 560;
  const floor = FLOOR_Y;
  const hand = handOf(x, floor, SIT, 1, 0.66);
  const hp = figureGeometry(x, floor, SIT, 1).hip;
  const hip = { x: x + (hp.x - x) * 0.66, y: floor + (hp.y - floor) * 0.66 };
  return (
    <>
      <Backdrop glowX={420} glowY={900} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <radialGradient id="mp-lamp" cx="0.5" cy="0" r="1">
            <stop offset="0%" stopColor="#ffd9a0" stopOpacity={0.26} />
            <stop offset="100%" stopColor="#ffd9a0" stopOpacity={0} />
          </radialGradient>
        </defs>
        {/* floor lamp */}
        <ellipse cx={330} cy={1000} rx={330} ry={380} fill="url(#mp-lamp)" style={{ filter: 'blur(30px)' }} />
        <line x1={300} y1={FLOOR_Y} x2={300} y2={700} stroke="#2a313a" strokeWidth={8} />
        <path d="M 230 700 L 370 700 L 340 640 L 260 640 Z" fill="#1e252d" />
        <ellipse cx={300} cy={702} rx={70} ry={8} fill="#ffd9a0" opacity={0.7} style={{ filter: 'blur(3px)' }} />
        <Floor />
        {/* armchair */}
        <rect x={x - 150} y={hip.y + 14} width={250} height={floor - hip.y - 14} rx={24} fill="#141a21" />
        <rect x={x - 175} y={hip.y - 190} width={70} height={floor - hip.y + 190} rx={30} fill="#1a212a" />
        <rect x={x - 160} y={hip.y + 6} width={290} height={46} rx={20} fill="#1f2731" />
        <Mint x={x} floor={floor} pose={SIT} scale={0.66} mood="calm" glow={1.2} />
        {/* tea */}
        <g transform={`translate(${hand.x} ${hand.y - 50})`}>
          <rect x={-18} y={0} width={36} height={40} rx={8} fill="#d8efe6" />
          <path d="M 18 10 C 34 10 34 30 18 30" fill="none" stroke="#d8efe6" strokeWidth={5} />
          {[0, 1].map((i) => (
            <path key={i} d={`M ${-6 + i * 12} -8 C ${-14 + i * 12} -24 ${2 + i * 12} -32 ${-6 + i * 12} -48`} fill="none" stroke="#ffffff" strokeWidth={3} opacity={0.3} strokeLinecap="round" />
          ))}
        </g>
      </svg>
      <Header n={3} title="Rest is" accent="part of the plan." sub={'Tired is a signal,\nnot a stop sign.'} />
      <div style={{ position: 'absolute', right: 72, top: 520 }}>
        <Pill>REST ≠ QUIT</Pill>
      </div>
      <Footer n={3} />
    </>
  );
}

function Today() {
  const items: { t: string; done: boolean }[] = [
    { t: 'Drink water', done: true },
    { t: '10-min walk', done: true },
    { t: 'Reply to the one email', done: true },
    { t: 'Plan tomorrow', done: false },
  ];
  const x = 860;
  return (
    <>
      <Backdrop glowX={820} glowY={1050} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <Floor />
        <Mint x={x} floor={FLOOR_Y} pose={HOLD_CARD} facing={-1} scale={0.6} mood="focused" />
      </svg>
      <Header n={4} title={'But some things\nare for today.'} sub="Not tomorrow. Not when you feel ready." />
      <div style={{ position: 'absolute', left: 72, top: 600, width: 560, padding: '34px 36px', ...glass }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.3em', color: MUTED }}>
          <span>TODAY</span>
          <span style={{ color: BRAND }}>MINIMUM</span>
        </div>
        {items.map((it) => (
          <div key={it.t} style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 26, fontFamily: display, fontSize: 34, color: it.done ? TEXT : MUTED }}>
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                flex: 'none',
                border: `2px solid ${it.done ? BRAND : '#4a5560'}`,
                background: it.done ? 'rgba(130,240,190,0.16)' : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: BRAND,
                fontSize: 22,
              }}
            >
              {it.done ? '✓' : ''}
            </span>
            {it.t}
          </div>
        ))}
        <div style={{ marginTop: 30, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.08)' }}>
          <div style={{ width: '75%', height: '100%', borderRadius: 3, background: BRAND, boxShadow: `0 0 12px ${BRAND}` }} />
        </div>
      </div>
      <Footer n={4} />
    </>
  );
}

function Shrink() {
  const rows = [
    ['1 h gym', '10-min walk'],
    ['20 pages', '2 pages'],
    ['3 h deep work', '1 small task'],
    ['Perfect meal plan', 'One good meal'],
  ];
  return (
    <>
      <Backdrop glowX={760} glowY={900} />
      <Header n={5} title="Low day?" accent={"Shrink it.\nDon't skip it."} />
      <div style={{ position: 'absolute', left: 72, right: 72, top: 560, padding: '30px 36px 12px', ...glass }}>
        <div style={{ display: 'flex', fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.3em' }}>
          <span style={{ flex: 1, color: MUTED }}>GOOD DAY</span>
          <span style={{ width: 60 }} />
          <span style={{ flex: 1, color: BRAND }}>LOW DAY</span>
        </div>
        {rows.map(([a, b]) => (
          <div key={a} style={{ display: 'flex', alignItems: 'center', padding: '24px 0', borderTop: '1px solid rgba(220,230,245,0.08)', marginTop: 18, fontFamily: display, fontSize: 34 }}>
            <span style={{ flex: 1, color: MUTED }}>{a}</span>
            <span style={{ width: 60, color: '#5b6672', fontSize: 30 }}>→</span>
            <span style={{ flex: 1, color: TEXT }}>{b}</span>
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 72, top: 1150, fontFamily: display, fontSize: 32, color: MUTED }}>The habit survives. That's the point.</div>
      <Footer n={5} />
    </>
  );
}

function Counts() {
  const x = 330;
  const head = headOf(x, FLOOR_Y, WALK);
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const level = [1, 0.8, 0.9, 0.3, 0.7, 0.5, 0.9];
  return (
    <>
      <Backdrop glowX={360} glowY={1080} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <Floor />
        {/* battery at 30% over the head */}
        <g transform={`translate(${head.x - 60} ${head.y - 150})`}>
          <rect x={0} y={0} width={110} height={52} rx={12} fill="none" stroke="#c9d2db" strokeWidth={4} />
          <rect x={112} y={16} width={10} height={20} rx={3} fill="#c9d2db" />
          <rect x={8} y={8} width={28} height={36} rx={6} fill={BRAND} style={{ filter: `drop-shadow(0 0 8px ${BRAND})` }} />
          <text x={55} y={88} textAnchor="middle" fill={TEXT} fontFamily={mono} fontWeight={700} fontSize={24} letterSpacing={3}>
            30%
          </text>
        </g>
        <Mint x={x} floor={FLOOR_Y} pose={WALK} mood="calm" glow={1} />
      </svg>
      <Header n={6} title="Showing up at 30%" accent="still counts." />
      {/* the week: every day checked, however it felt */}
      <div style={{ position: 'absolute', left: 560, right: 72, top: 650, padding: '30px 30px', ...glass }}>
        <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.3em', color: MUTED }}>THIS WEEK</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 26 }}>
          {days.map((d, i) => (
            <div key={i} style={{ textAlign: 'center' }}>
              <div style={{ width: 44, height: 44, borderRadius: 22, background: `rgba(130,240,190,${0.15 + 0.6 * level[i]!})`, boxShadow: `0 0 ${14 * level[i]!}px ${BRAND}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#03140d', fontSize: 22, fontWeight: 700 }}>✓</div>
              <div style={{ marginTop: 12, fontFamily: mono, fontWeight: 700, fontSize: 16, color: MUTED }}>{d}</div>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 26, fontFamily: display, fontSize: 28, lineHeight: 1.3, color: TEXT }}>7 / 7 days.</div>
        <div style={{ fontFamily: display, fontSize: 26, lineHeight: 1.3, color: MUTED }}>Some at 100%. Some at 30%.</div>
      </div>
      <div style={{ position: 'absolute', left: 560, right: 72, top: 975, fontFamily: display, fontSize: 30, lineHeight: 1.3, color: MUTED }}>The streak doesn't ask how you felt.</div>
      <Footer n={6} />
    </>
  );
}

function Outro() {
  const x = 300;
  return (
    <>
      <Backdrop glowX={540} glowY={700} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <Floor />
        <Mint x={x} floor={FLOOR_Y} pose={PROUD} scale={0.55} mood="focused" />
      </svg>
      <div style={{ position: 'absolute', left: 72, right: 72, top: 80, display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.34em' }}>
        <span style={{ color: BRAND }}>CONSISTENCY</span>
        <span style={{ color: '#e9ece9', opacity: 0.55 }}>MINDKEEP</span>
      </div>
      <div style={{ position: 'absolute', left: 72, right: 72, top: 230, fontFamily: display, fontWeight: 600, fontSize: 82, lineHeight: 1.04, color: TEXT, letterSpacing: '-0.01em' }}>
        Rest when
        <br />
        you need to.
        <br />
        <span style={{ color: BRAND }}>Show up anyway.</span>
      </div>
      {/* a small glimpse of the real app */}
      <div style={{ position: 'absolute', right: 72, top: 640, width: 400, height: 400 * (1242 / 1074) * 0.5, overflow: 'hidden', borderRadius: 22, transform: 'rotate(-3deg)', border: '1px solid rgba(130,240,190,0.25)', boxShadow: `0 24px 50px -20px rgba(0,0,0,0.95), 0 0 30px -12px ${BRAND}`, WebkitMaskImage: 'linear-gradient(180deg, #000 75%, transparent 100%)', maskImage: 'linear-gradient(180deg, #000 75%, transparent 100%)' }}>
        <Img src={staticFile('ui/c-habit.png')} style={{ display: 'block', width: 400 }} />
      </div>
      <div style={{ position: 'absolute', right: 72, top: 960, textAlign: 'right' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 16 }}>
          <Img src={staticFile('logo.svg')} style={{ width: 52, height: 52, borderRadius: 13 }} />
          <span style={{ fontFamily: display, fontWeight: 600, fontSize: 44, color: TEXT }}>MindKeep</span>
        </div>
        <div style={{ marginTop: 10, fontFamily: display, fontSize: 28, color: MUTED }}>Plan. Track. Stay consistent.</div>
        <div style={{ marginTop: 26 }}>
          <Pill green>SAVE FOR A LOW DAY</Pill>
        </div>
      </div>
      <Footer n={7} />
    </>
  );
}

const SLIDES = [Cover, Weather, Ground, Rest, Today, Shrink, Counts, Outro];

export function MoodSlide({ n }: { n: number }) {
  const Slide = SLIDES[n] ?? Cover;
  return (
    <AbsoluteFill style={{ background: '#03050a', overflow: 'hidden' }}>
      <Slide />
      <Finish frame={n} />
    </AbsoluteFill>
  );
}
