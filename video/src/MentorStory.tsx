import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { AbsoluteFill } from 'remotion';
import { BRAND, Finish } from './Dopamine';
import { Figure, figureGeometry, type Pose } from './Figure';
import { display } from './GlassUI';
import { GREY, MINT, MintGlow } from './Mint';
import { Grain } from './PitStory';
import { plate } from './Surroundings';

// Morning story for reel 17 "The Shadow" (one still image, 1080x1920), three scenes like the reel:
// the gym coach mocks Grey's dropped bar, the doctor scolds him for coming late, and in both the
// mentor's shadow on the wall is a beginner, standing exactly like Grey. Then Mint, who remembers.

const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

const FLOOR = 1420; // where the people stand
const WALL = 1330; // where the back wall meets the floor (the shadows stand here)
const R = 64; // bar plate radius (the barbell is seen end-on)
const CAM_Y = 676;
const PANEL_H = 388;
const PANELS = [432, 830, 1228] as const;
const Z = PANEL_H / (FLOOR + 30 - CAM_Y);
const WORLD_W = 1080 / Z;
type Pt = { x: number; y: number };
const toScreen = (p: Pt, oy: number): Pt => ({ x: p.x * Z, y: oy + (p.y - CAM_Y) * Z });

const DIM = { color: '#9aa2ae', light: '#c3cad4', dark: '#5c6470' } as const;
const INK = { color: '#000000', light: '#000000', dark: '#000000' } as const;

// poses (as in the reel)
const SAD: Pose = { lean: 8, head: 24, armBack: [4, 4], armFront: [-2, 6], legBack: [-8, 0], legFront: [8, 0], plant: 1 };
const HURT: Pose = { lean: 12, head: 26, armBack: [6, 8], armFront: [35, -150], legBack: [-6, 4], legFront: [12, -8], plant: 1 };
const AKIMBO: Pose = { lean: -4, head: 2, armBack: [-25, 75], armFront: [-25, 75], legBack: [-9, 0], legFront: [9, 0], plant: 1 };
const LECTURE: Pose = { lean: -4, head: 4, armBack: [6, 10], armFront: [78, 22], legBack: [-8, 0], legFront: [8, 0], plant: 1 };
const SPOT: Pose = { lean: 4, head: 14, armBack: [14, 20], armFront: [24, 14], legBack: [-10, 0], legFront: [12, -6], plant: 1 };

// layout: the mentor on the left facing right, Grey on the right facing left, the lamp on the left,
// so each mentor's shadow falls on the wall between the two of them
const OTHER_X = 470;
const SHADOW_X = 1050;
const GREY_X = 1520;
const BAR_DX = 195; // a dropped bar lies this far in front of its owner
const LAMP_X = 110;

type Kind = 'gym' | 'doc' | 'mint';
const SCENES: Record<Kind, { mentor: Pose; grey: Pose; past: Pose; bar: boolean; line: string; thought: string }> = {
  gym: { mentor: AKIMBO, grey: SAD, past: SAD, bar: true, line: 'Like a sack of potatoes.', thought: "But that's why I came…" },
  doc: { mentor: LECTURE, grey: HURT, past: HURT, bar: false, line: 'Why so late?', thought: 'I was scared to come at all…' },
  mint: { mentor: SPOT, grey: { ...SAD, head: 6 }, past: SAD, bar: true, line: 'I dropped it too.', thought: 'You?' },
};

function Bar({ x, y, ink = false, floor = FLOOR }: { x: number; y: number; ink?: boolean; floor?: number }) {
  if (ink) return <circle cx={x} cy={y} r={R} fill="#000" />;
  return (
    <g>
      <ellipse cx={x} cy={floor + 2} rx={70} ry={9} fill="#000" opacity={0.55} style={{ filter: 'blur(3px)' }} />
      <circle cx={x} cy={y} r={R} fill="#22262d" stroke="#3d434c" strokeWidth={7} />
      <circle cx={x} cy={y} r={R * 0.62} fill="none" stroke="#2f343c" strokeWidth={3} />
      <circle cx={x} cy={y} r={11} fill="#7d838b" />
    </g>
  );
}

function Person({ id, x, pose, facing, look, mood }: { id: string; x: number; pose: Pose; facing: 1 | -1; look: 'grey' | 'dim' | 'mint'; mood: 'calm' | 'sad' | 'focused' | 'angry' }) {
  const colors = look === 'mint' ? MINT : look === 'dim' ? DIM : GREY;
  const g = figureGeometry(x, FLOOR, pose, facing);
  const fig = <Figure id={id} x={x} floor={FLOOR} pose={pose} facing={facing} {...colors} eyes="brow" mood={mood} />;
  return (
    <g>
      <ellipse cx={(g.legBack.foot.x + g.legFront.foot.x) / 2} cy={FLOOR + 2} rx={78} ry={10} fill="#000" opacity={0.55} style={{ filter: 'blur(3px)' }} />
      {look === 'mint' ? <MintGlow power={0.8}>{fig}</MintGlow> : fig}
    </g>
  );
}

/** The mentor's past on the wall: standing exactly like Grey does now (with a dropped bar in the gym). */
function PastShadow({ id, pose, bar, glow = false }: { id: string; pose: Pose; bar: boolean; glow?: boolean }) {
  const head = figureGeometry(SHADOW_X, WALL, pose, -1).head;
  return (
    <>
      {glow ? <ellipse cx={SHADOW_X - 40} cy={WALL - 330} rx={380} ry={430} fill={BRAND} opacity={0.09} style={{ filter: 'blur(50px)' }} /> : null}
      <g opacity={0.82} style={{ filter: 'blur(3px)' }}>
        <Figure id={id} x={SHADOW_X} floor={WALL} pose={pose} facing={-1} {...INK} />
        <circle cx={head.x} cy={head.y} r={80} fill="#000" />
        {bar ? <Bar x={SHADOW_X - BAR_DX} y={WALL - R} ink /> : null}
      </g>
    </>
  );
}

function Room({ id, tint }: { id: string; tint: 'warm' | 'cold' | 'mint' }) {
  const pool = tint === 'mint' ? '#22302f' : tint === 'cold' ? '#22303a' : '#2a2f38';
  return (
    <>
      <defs>
        <radialGradient id={`${id}-pool`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={pool} stopOpacity={1} />
          <stop offset="100%" stopColor={pool} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0d1117" />
          <stop offset="100%" stopColor="#04060a" />
        </linearGradient>
      </defs>
      <rect x={-100} y={0} width={WORLD_W + 200} height={WALL} fill="#0a0d13" />
      <ellipse cx={SHADOW_X - 100} cy={1010} rx={900} ry={520} fill={`url(#${id}-pool)`} />
      <rect x={-100} y={WALL} width={WORLD_W + 200} height={600} fill={`url(#${id}-floor)`} />
      <rect x={-100} y={WALL - 1} width={WORLD_W + 200} height={2} fill="#2a313b" opacity={0.8} />
      <ellipse cx={SHADOW_X} cy={FLOOR + 10} rx={760} ry={70} fill={pool} opacity={0.55} style={{ filter: 'blur(30px)' }} />
    </>
  );
}

/** A soft volumetric beam from (x0, y0..y1) spreading to the right, with dust floating in it. */
function Beam({ id, from, to, color, strength }: { id: string; from: [Pt, Pt]; to: [Pt, Pt]; color: string; strength: number }) {
  const motes = Array.from({ length: 34 }, (_, i) => {
    const u = 0.28 + 0.68 * ((0.5 + i * 0.7548776662) % 1);
    const v = 0.08 + 0.84 * ((0.5 + i * 0.569840291) % 1);
    const a = { x: from[0].x + (to[0].x - from[0].x) * u, y: from[0].y + (to[0].y - from[0].y) * u };
    const b = { x: from[1].x + (to[1].x - from[1].x) * u, y: from[1].y + (to[1].y - from[1].y) * u };
    return { x: a.x + (b.x - a.x) * v, y: a.y + (b.y - a.y) * v, r: 3 + (i % 3) * 2, o: 0.12 + ((i * 7) % 5) * 0.05 };
  });
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-beam`} gradientUnits="userSpaceOnUse" x1={from[0].x} y1={from[0].y} x2={(to[0].x + to[1].x) / 2} y2={(to[0].y + to[1].y) / 2}>
          <stop offset="0%" stopColor={color} stopOpacity={strength} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={`${from[0].x},${from[0].y} ${to[0].x},${to[0].y} ${to[1].x},${to[1].y} ${from[1].x},${from[1].y}`} fill={`url(#${id}-beam)`} style={{ filter: 'blur(22px)' }} />
      {motes.map((m, i) => (
        <circle key={i} cx={m.x} cy={m.y} r={m.r} fill={color} opacity={Math.min(0.7, m.o * 1.5)} style={{ filter: 'blur(1.5px)' }} />
      ))}
    </g>
  );
}

function Lamp({ id, mint }: { id: string; mint: boolean }) {
  const c = mint ? '#bff5dc' : '#f3efe3';
  return (
    <>
      <Beam id={id} from={[{ x: LAMP_X - 30, y: 806 }, { x: LAMP_X + 30, y: 806 }]} to={[{ x: LAMP_X - 160, y: FLOOR + 20 }, { x: MIRROR.x1 + 200, y: FLOOR + 20 }]} color={c} strength={mint ? 0.2 : 0.15} />
      <line x1={LAMP_X} y1={CAM_Y - 100} x2={LAMP_X} y2={760} stroke="#1f242c" strokeWidth={4} />
      <path d={`M ${LAMP_X - 44} 800 L ${LAMP_X + 44} 800 L ${LAMP_X + 20} 760 L ${LAMP_X - 20} 760 Z`} fill="#20252d" />
      <ellipse cx={LAMP_X} cy={802} rx={40} ry={8} fill={mint ? '#dff7ec' : '#f3efe3'} opacity={0.95} style={{ filter: 'blur(3px)' }} />
      <circle cx={LAMP_X} cy={806} r={70} fill={c} opacity={0.14} style={{ filter: 'blur(18px)' }} />
    </>
  );
}

/** The gym mirror on the back wall. */
const MIRROR = { x0: 700, x1: 1250, y0: 800, y1: 1290 };
const MIRROR_K = 0.72; // the reflection stands further back

/** The mirror shows the mentor's past: a beginner, slumped next to the bar he just dropped. */
function Mirror({ id, mint }: { id: string; mint: boolean }) {
  const { x0, x1, y0, y1 } = MIRROR;
  const fl = y1 - 26; // the floor inside the reflection
  const rx = (x0 + x1) / 2 + 60;
  const look = mint ? MINT : DIM;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={mint ? '#18252a' : '#1a212b'} />
          <stop offset="100%" stopColor="#0b0f15" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={6} />
        </clipPath>
      </defs>
      {/* frame */}
      <rect x={x0 - 14} y={y0 - 14} width={x1 - x0 + 28} height={y1 - y0 + 28} rx={12} fill="#161b22" stroke="#2a313b" strokeWidth={3} />
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} rx={6} fill={`url(#${id}-glass)`} />
      <g clipPath={`url(#${id}-clip)`}>
        {/* the room behind, reflected: a floor line and a soft light */}
        <rect x={x0} y={fl} width={x1 - x0} height={y1 - fl} fill="#0a0d12" />
        <rect x={x0} y={fl - 1} width={x1 - x0} height={2} fill="#2a313b" opacity={0.7} />
        <ellipse cx={rx - 40} cy={fl - 180} rx={260} ry={240} fill={mint ? BRAND : '#c9d3e0'} opacity={mint ? 0.12 : 0.06} style={{ filter: 'blur(40px)' }} />
        {/* the past self */}
        <g opacity={mint ? 0.8 : 0.62} style={{ filter: 'blur(1.2px)' }} transform={`translate(${rx} ${fl}) scale(${MIRROR_K}) translate(${-rx} ${-fl})`}>
          <ellipse cx={rx} cy={fl + 2} rx={78} ry={10} fill="#000" opacity={0.5} style={{ filter: 'blur(3px)' }} />
          {mint ? (
            <MintGlow power={0.5}>
              <Figure id={`${id}-past`} x={rx} floor={fl} pose={SAD} facing={-1} {...look} eyes="brow" mood="sad" />
            </MintGlow>
          ) : (
            <Figure id={`${id}-past`} x={rx} floor={fl} pose={SAD} facing={-1} {...look} eyes="brow" mood="sad" />
          )}
          <Bar x={rx - BAR_DX} y={fl - R} floor={fl} />
        </g>
        {/* glass sheen */}
        <polygon points={`${x0 + 60},${y0} ${x0 + 150},${y0} ${x0 - 40},${y1} ${x0 - 130},${y1}`} fill="#fff" opacity={0.05} />
        <polygon points={`${x0 + 190},${y0} ${x0 + 220},${y0} ${x0 + 30},${y1} ${x0},${y1}`} fill="#fff" opacity={0.04} />
        <polygon points={`${x1 - 120},${y0} ${x1 - 40},${y0} ${x1 - 230},${y1} ${x1 - 310},${y1}`} fill="#fff" opacity={0.025} />
        {/* the lamp, caught in the glass */}
        <circle cx={x0 + 40} cy={y0 + 40} r={50} fill={mint ? '#dff7ec' : '#f3efe3'} opacity={0.1} style={{ filter: 'blur(16px)' }} />
      </g>
      <line x1={x0 - 12} y1={y0 - 12} x2={x1 + 12} y2={y0 - 12} stroke={mint ? '#5f8f7f' : '#46505d'} strokeWidth={2} opacity={0.7} />
    </g>
  );
}

function GymSet({ id, mint }: { id: string; mint: boolean }) {
  return (
    <>
      <Room id={id} tint={mint ? 'mint' : 'warm'} />
      <rect x={-100} y={1150} width={WORLD_W + 200} height={6} fill={BRAND} opacity={mint ? 0.16 : 0.08} />
      {/* a dumbbell rack on the right */}
      <g opacity={0.9} transform={`translate(${WORLD_W - 230} 0)`}>
        <rect x={0} y={1200} width={170} height={10} rx={4} fill="#1d222a" />
        <rect x={0} y={1258} width={170} height={10} rx={4} fill="#1d222a" />
        <rect x={14} y={1200} width={10} height={100} fill="#191d24" />
        <rect x={146} y={1200} width={10} height={100} fill="#191d24" />
        {[36, 80, 124].map((x) => (
          <g key={x}>
            <rect x={x - 13} y={1180} width={26} height={20} rx={6} fill="#262b33" />
            <rect x={x - 13} y={1238} width={26} height={20} rx={6} fill="#262b33" />
          </g>
        ))}
      </g>
      <Mirror id={`${id}-mirror`} mint={mint} />
      <Lamp id={`${id}-lamp`} mint={mint} />
    </>
  );
}

function OfficeSet() {
  const dx = WORLD_W - 300;
  return (
    <>
      <Room id="doc" tint="cold" />
      {/* the door Grey came in through, on the right */}
      <rect x={dx} y={720} width={190} height={WALL - 720} fill="#080a0f" stroke="#1d232c" strokeWidth={8} />
      <circle cx={dx + 22} cy={1020} r={7} fill="#2b323c" />
      {/* a small sign with a cross */}
      <rect x={dx - 120} y={900} width={70} height={70} rx={14} fill="#11161d" stroke="#26303a" strokeWidth={3} />
      <rect x={dx - 91} y={914} width={12} height={42} rx={3} fill="#9fd9e6" opacity={0.55} />
      <rect x={dx - 106} y={929} width={42} height={12} rx={3} fill="#9fd9e6" opacity={0.55} />
      {/* the x-ray lightbox on the left: the light that throws the shadows to the right */}
      <rect x={20} y={760} width={190} height={250} rx={10} fill="#cfe6f2" opacity={0.2} style={{ filter: 'blur(1px)' }} />
      <rect x={20} y={760} width={190} height={250} rx={10} fill="none" stroke="#2b3742" strokeWidth={6} />
      <g opacity={0.45} fill="#e9f6fb">
        <rect x={100} y={805} width={28} height={160} rx={14} />
        <circle cx={100} cy={805} r={19} />
        <circle cx={128} cy={805} r={19} />
        <circle cx={100} cy={965} r={19} />
        <circle cx={128} cy={965} r={19} />
      </g>
      <ellipse cx={115} cy={885} rx={220} ry={240} fill="#bfe3f2" opacity={0.1} style={{ filter: 'blur(30px)' }} />
      <Beam id="xray" from={[{ x: 210, y: 770 }, { x: 210, y: 1000 }]} to={[{ x: SHADOW_X + 420, y: 640 }, { x: SHADOW_X + 420, y: FLOOR + 40 }]} color="#bfe3f2" strength={0.15} />
    </>
  );
}

/** A spoken line (or Grey's quiet thought) in the reel's plate style, centred above `at`. */
function Say({ at, thought = false, mint = false, children }: { at: Pt; thought?: boolean; mint?: boolean; children: string }) {
  const size = thought ? 25 : 28;
  const half = (children.length * size * 0.56 + size * 1.9) / 2 + 20;
  const x = Math.max(half, Math.min(1080 - half, at.x));
  return (
    <div style={{ position: 'absolute', left: x, top: at.y, transform: 'translate(-50%, -100%)' }}>
      <span style={{ ...plate, fontSize: size, ...(thought ? { fontWeight: 300, fontStyle: 'italic', color: 'rgba(255,255,255,0.82)', background: 'rgba(20,24,32,0.22)' } : {}), ...(mint ? { border: '1px solid rgba(130,240,190,0.4)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12), 0 0 26px rgba(130,240,190,0.22), 0 10px 30px rgba(0,0,0,0.22)' } : {}) }}>{children}</span>
    </div>
  );
}

function Panel({ y, children }: { y: number; children: React.ReactNode }) {
  const mask = 'linear-gradient(180deg, transparent 0, #000 22px, #000 calc(100% - 30px), transparent 100%)';
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, height: PANEL_H, overflow: 'hidden', WebkitMaskImage: mask, maskImage: mask }}>
      <div style={{ position: 'absolute', left: 0, top: -y, width: 1080, height: 1920 }}>{children}</div>
    </div>
  );
}

function Scene({ kind, oy }: { kind: Kind; oy: number }) {
  const sc = SCENES[kind];
  const mint = kind === 'mint';
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', left: 0, top: oy, overflow: 'visible' }}>
      <g transform={`scale(${Z}) translate(0 ${-CAM_Y})`}>
        {kind === 'doc' ? <OfficeSet /> : <GymSet id={kind} mint={mint} />}
        {kind === 'doc' ? <PastShadow id={`${kind}-sh`} pose={sc.past} bar={sc.bar} /> : null}
        {mint ? <ellipse cx={OTHER_X + 20} cy={FLOOR + 6} rx={260} ry={40} fill={BRAND} opacity={0.22} style={{ filter: 'blur(26px)' }} /> : null}
        {mint ? <ellipse cx={(OTHER_X + GREY_X) / 2} cy={1000} rx={700} ry={360} fill={BRAND} opacity={0.035} style={{ filter: 'blur(40px)' }} /> : null}
        {sc.bar ? <Bar x={GREY_X - BAR_DX} y={FLOOR - R} /> : null}
        <Person id={`${kind}-grey`} x={GREY_X} pose={sc.grey} facing={-1} look="grey" mood="sad" />
        <Person id={`${kind}-mentor`} x={OTHER_X} pose={sc.mentor} facing={1} look={mint ? 'mint' : 'dim'} mood={mint ? 'calm' : 'angry'} />
      </g>
    </svg>
  );
}

/** The lines sit outside the panel mask, so they never get clipped by a panel edge. */
function Lines({ kind, oy }: { kind: Kind; oy: number }) {
  const sc = SCENES[kind];
  const top = (x: number, pose: Pose, facing: 1 | -1) => {
    const h = figureGeometry(x, FLOOR, pose, facing).head;
    return toScreen({ x: h.x, y: h.y - 92 }, oy);
  };
  const m = top(OTHER_X, sc.mentor, 1);
  const g = top(GREY_X, sc.grey, -1);
  return (
    <>
      <Say at={{ x: m.x + 10, y: m.y }} mint={kind === 'mint'}>{sc.line}</Say>
      <Say at={{ x: g.x + 30, y: g.y }} thought>
        {sc.thought}
      </Say>
    </>
  );
}

const ORDER: Kind[] = ['gym', 'doc', 'mint'];

export function MentorStory() {
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 236, display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.34em' }}>
        <span style={{ color: BRAND }}>SMALL STEP</span>
        <span style={{ color: '#e9ece9', opacity: 0.55 }}>MINDKEEP</span>
      </div>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 284, fontFamily: display, fontWeight: 600, fontSize: 46, lineHeight: 1.12, letterSpacing: '-0.01em', color: '#e9ece9' }}>
        Everyone was a beginner.
        <br />
        <span style={{ color: BRAND, textShadow: '0 0 28px rgba(130,240,190,0.35)' }}>Not everyone remembers.</span>
      </div>
      {ORDER.map((k, i) => (
        <Panel key={k} y={PANELS[i]}>
          <Scene kind={k} oy={PANELS[i]} />
        </Panel>
      ))}
      {[1, 2].map((i) => (
        <div key={i} style={{ position: 'absolute', left: 64, right: 64, top: PANELS[i] - 6, height: 1, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.14), rgba(255,255,255,0))' }}>
          <div style={{ position: 'absolute', left: '50%', top: -2, width: 5, height: 5, marginLeft: -2.5, borderRadius: 3, background: i === 2 ? BRAND : '#c9d0d8', boxShadow: `0 0 12px ${i === 2 ? BRAND : 'rgba(201,208,216,0.6)'}` }} />
        </div>
      ))}
      <Grain />
      {ORDER.map((k, i) => (
        <Lines key={k} kind={k} oy={PANELS[i]} />
      ))}
      <div style={{ position: 'absolute', left: 64, top: PANELS[2] + PANEL_H + 14, fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.26em', color: '#6d7884' }}>NEW REEL TODAY · THE SHADOW</div>
      <Finish frame={0} />
    </AbsoluteFill>
  );
}
