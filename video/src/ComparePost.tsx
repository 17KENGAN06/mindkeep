import { AbsoluteFill, Img, staticFile } from 'remotion';
import { COMIC_POSES } from './DailyComic';
import { BRAND, Finish, rand } from './Dopamine';
import { Figure, figureGeometry, type Pose } from './Figure';
import { display } from './GlassUI';
import { GREY, MINT, MintGlow } from './Mint';
import { MUTED, TEXT, mono } from './MoodPost';

// Carousel post (1080×1350): comparison, told as one night and the next morning.
// 1 am, Grey scrolls other people's best days and feels behind. Morning, Mint compares
// only with yesterday. Written like a person talks: lowercase, short, specific.
export const COMPARE_SLIDES = 5;
const W = 1080;
const H = 1350;
const PHONE_BLUE = '#9fc4ff';
const { SIT_PHONE } = COMIC_POSES;

// --------------------------------------------------------------- shared pieces
function Night({ glowX = 420, glowY = 900, morning = false }: { glowX?: number; glowY?: number; morning?: boolean }) {
  const tint = morning ? 'rgba(200,210,225,0.12)' : 'rgba(110,150,230,0.16)';
  return <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 45% at ${(glowX / W) * 100}% ${(glowY / H) * 100}%, ${tint} 0%, rgba(3,5,10,0) 70%), #03050a` }} />;
}

/** Bedroom: a window and a bed. The bed top sits at `seat` so a sitting figure rests on it. */
function Room({ seat, bedX, morning = false }: { seat: number; bedX: number; morning?: boolean }) {
  const floor = 1180;
  return (
    <g>
      {/* window */}
      <rect x={720} y={300} width={230} height={300} rx={8} fill="#070b14" stroke="#1b222c" strokeWidth={10} />
      {morning ? (
        <rect x={725} y={305} width={220} height={290} fill="#c9d2db" opacity={0.14} />
      ) : (
        <circle cx={880} cy={370} r={22} fill="#dfe6f0" opacity={0.75} style={{ filter: 'drop-shadow(0 0 12px #dfe6f0)' }} />
      )}
      <line x1={835} y1={300} x2={835} y2={600} stroke="#1b222c" strokeWidth={8} />
      <line x1={720} y1={450} x2={950} y2={450} stroke="#1b222c" strokeWidth={8} />
      {morning ? <polygon points="725,595 945,595 1080,1180 640,1180" fill="#c9d2db" opacity={0.04} /> : null}
      {/* floor */}
      <rect x={0} y={floor} width={W} height={H - floor} fill="#05070a" />
      <rect x={0} y={floor - 1} width={W} height={2} fill="#fff" opacity={0.06} />
      {/* bed */}
      <rect x={bedX - 40} y={seat + 6} width={520} height={floor - seat - 6} rx={14} fill="#10151c" />
      <rect x={bedX - 50} y={seat - 4} width={540} height={40} rx={16} fill="#1a212a" />
      <rect x={bedX + 330} y={seat - 44} width={140} height={46} rx={20} fill="#222a34" />
      <rect x={bedX - 60} y={seat - 160} width={26} height={floor - seat + 160} rx={8} fill="#141a21" />
    </g>
  );
}

function Person({ id, x, floor, pose, green, facing = 1, scale = 0.62, mood, phone }: { id: string; x: number; floor: number; pose: Pose; green?: boolean; facing?: 1 | -1; scale?: number; mood?: 'focused' | 'calm' | 'sad'; phone?: boolean }) {
  const g = figureGeometry(x, floor, pose, facing);
  const h = g.armFront.hand;
  const body = <Figure id={id} x={x} floor={floor} pose={pose} facing={facing} {...(green ? MINT : GREY)} eyes="brow" mood={mood ?? (green ? 'focused' : 'calm')} />;
  return (
    <g transform={`translate(${x} ${floor}) scale(${scale}) translate(${-x} ${-floor})`}>
      {phone ? <ellipse cx={h.x + 10} cy={h.y - 60} rx={150} ry={110} fill={PHONE_BLUE} opacity={0.2} style={{ filter: 'blur(26px)' }} /> : null}
      {green ? <MintGlow power={1.4}>{body}</MintGlow> : body}
      {phone ? (
        <g>
          <rect x={h.x - 12} y={h.y - 46} width={30} height={52} rx={6} fill="#0d1118" stroke={PHONE_BLUE} strokeOpacity={0.5} strokeWidth={2} />
          <rect x={h.x - 7} y={h.y - 40} width={20} height={38} rx={3} fill={PHONE_BLUE} opacity={0.8} />
        </g>
      ) : null}
    </g>
  );
}

/** Hip height of a scaled sitting figure: the bed goes right under it. */
function seatOf(x: number, floor: number, pose: Pose, scale: number) {
  const hip = figureGeometry(x, floor, pose, 1).hip;
  return floor + (hip.y - floor) * scale;
}

function Sign({ hint }: { hint?: string }) {
  return (
    <div style={{ position: 'absolute', left: 72, right: 72, bottom: 60, display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.42em', color: '#e9ece9' }}>
      <span style={{ opacity: 0.45 }}>MINDKEEP</span>
      {hint ? <span style={{ opacity: 0.75, fontFamily: display, fontWeight: 600, fontSize: 26, letterSpacing: 0 }}>{hint}</span> : null}
    </div>
  );
}

const big: React.CSSProperties = { fontFamily: display, fontWeight: 600, fontSize: 78, lineHeight: 1.02, color: TEXT, letterSpacing: '-0.02em', whiteSpace: 'pre-line' };
const small: React.CSSProperties = { fontFamily: display, fontWeight: 400, fontSize: 34, lineHeight: 1.3, color: MUTED, whiteSpace: 'pre-line' };

// --------------------------------------------------------------- the world behind the post
// One scene in its own coordinates (1000×720). The post shows only CROP of it.
const WORLD = { w: 1000, h: 900, ground: 860 };
const CROP = { x: 640, y: 110, s: 340 };

// The staircase of days that leads to the summit in the post.
const STEPS = 34;
const S0 = { x: 30, y: 860 };
const TOP = { x: 690, y: 300 };
const DX = (TOP.x - S0.x) / STEPS;
const DY = (S0.y - TOP.y) / STEPS;
const stepAt = (i: number) => ({ x: S0.x + i * DX + DX / 2, y: S0.y - (i + 1) * DY });

function Note({ x, y, tx, ty, children, sub }: { x: number; y: number; tx: number; ty: number; children: string; sub?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={5} fill={TEXT} />
      <line x1={x} y1={y} x2={tx} y2={ty} stroke="#8a97a8" strokeWidth={1.5} opacity={0.8} />
      <text x={tx + 10} y={ty + 6} fill={TEXT} fontFamily={mono} fontWeight={700} fontSize={19} letterSpacing={2}>
        {children}
      </text>
      {sub ? (
        <text x={tx + 10} y={ty + 32} fill={MUTED} fontFamily={display} fontSize={20}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

function World({ labels = false }: { labels?: boolean }) {
  const g = WORLD.ground;
  let d = `M ${S0.x} ${g}`;
  for (let i = 0; i < STEPS; i++) d += ` v ${-DY} h ${DX}`;
  d += ` L 850 ${TOP.y} L 900 420 L 960 ${g} Z`;
  return (
    <g>
      <rect x={0} y={g} width={WORLD.w} height={WORLD.h - g} fill="#0a0e14" />
      {/* stairs of days + the summit, one solid shape */}
      <path d={d} fill="#161c24" stroke="#3a4552" strokeWidth={3} strokeLinejoin="round" />
      <line x1={0} y1={g} x2={WORLD.w} y2={g} stroke="#fff" strokeOpacity={0.08} strokeWidth={2} />
      <line x1={820} y1={TOP.y} x2={820} y2={165} stroke="#dfe6f0" strokeWidth={5} strokeLinecap="round" />
      <path d="M 820 167 L 880 187 L 820 207 Z" fill="#dfe6f0" />
      <Person id={labels ? 'w-top-full' : 'w-top-crop'} x={750} floor={TOP.y} pose={PROUD} scale={0.24} />
      {labels ? (
        <>
          <Note x={stepAt(0).x} y={stepAt(0).y} tx={70} ty={700}>DAY 1</Note>
          <Note x={stepAt(7).x} y={stepAt(7).y} tx={210} ty={760} sub="almost quit">DAY 214</Note>
          <Note x={stepAt(17).x} y={stepAt(17).y} tx={420} ty={700} sub="failed launch">DAY 600</Note>
        </>
      ) : null}
    </g>
  );
}


const PROUD: Pose = { lean: -3, head: -10, armBack: [8, 12], armFront: [155, -20], legBack: [-10, 0], legFront: [10, 0] };

/** Someone's post: just the crop of the world. */
function CropPost({ w, style }: { w: number; style?: React.CSSProperties }) {
  return (
    <div style={{ width: w, borderRadius: 24, background: '#0e1219', border: '1px solid rgba(220,230,245,0.12)', boxShadow: '0 30px 70px -20px rgba(0,0,0,0.95)', overflow: 'hidden', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '18px 20px' }}>
        <span style={{ width: 40, height: 40, borderRadius: 20, background: 'linear-gradient(135deg,#3a4656,#1b222c)', border: '2px solid #55606e' }} />
        <span style={{ fontFamily: display, fontWeight: 600, fontSize: 26, color: TEXT }}>alex.builds</span>
      </div>
      <svg width={w} height={w} viewBox={`${CROP.x} ${CROP.y} ${CROP.s} ${CROP.s}`} style={{ display: 'block', background: '#141a23' }}>
        <World />
      </svg>
      <div style={{ padding: '18px 20px 22px' }}>
        <div style={{ fontFamily: display, fontWeight: 600, fontSize: 24, color: TEXT }}>♥ 24.1k</div>
        <div style={{ marginTop: 6, fontFamily: display, fontSize: 26, color: '#c9d2db' }}>made it. finally.</div>
      </div>
    </div>
  );
}

// --------------------------------------------------------------- slides
function Cover() {
  return (
    <>
      <Night glowX={540} glowY={800} />
      <div style={{ position: 'absolute', left: 72, top: 96 }}>
        <div style={big}>{"everyone's winning."}</div>
        <div style={{ ...big, color: MUTED }}>except you?</div>
      </div>
      <CropPost w={560} style={{ position: 'absolute', left: 260, top: 330, transform: 'rotate(2deg)' }} />
      <Sign hint="zoom out →" />
    </>
  );
}

function ZoomOut() {
  const scale = 0.94;
  const top = 330;
  const left = 40;
  return (
    <>
      <Night glowX={540} glowY={850} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(${left} ${top}) scale(${scale})`}>
          <World labels />
          <rect x={CROP.x} y={CROP.y} width={CROP.s} height={CROP.s} fill="none" stroke={BRAND} strokeWidth={3} rx={6} style={{ filter: `drop-shadow(0 0 8px ${BRAND})` }} />
          <text x={CROP.x} y={CROP.y - 14} fill={BRAND} fontFamily={mono} fontWeight={700} fontSize={16} letterSpacing={3}>
            THE POST
          </text>
        </g>
      </svg>
      <div style={{ position: 'absolute', left: 72, top: 96 }}>
        <div style={big}>same photo.</div>
        <div style={{ ...big, color: MUTED }}>zoomed out.</div>
        <div style={{ ...small, marginTop: 22 }}>you saw 1 day. they climbed 1,095.</div>
      </div>
      <Sign hint="→" />
    </>
  );
}

function Night1am() {
  const x = 300;
  const floor = 1180;
  const s = 0.66;
  const seat = seatOf(x, floor, SIT_PHONE, s);
  return (
    <>
      <Night glowX={330} glowY={950} />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <Room seat={seat} bedX={160} />
        <Person id="n-grey" x={x} floor={floor} pose={SIT_PHONE} scale={s} mood="sad" phone />
      </svg>
      <div style={{ position: 'absolute', left: 72, top: 96 }}>
        <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 30, letterSpacing: '0.2em', color: PHONE_BLUE }}>1:14 AM</div>
        <div style={{ ...big, marginTop: 26 }}>{'you compare\nyour day 1'}</div>
        <div style={{ ...big, color: MUTED }}>{'to their\nday 1,095.'}</div>
      </div>
      <CropPost w={330} style={{ position: 'absolute', right: 70, top: 560, transform: 'rotate(4deg)' }} />
      <Sign hint="so what now →" />
    </>
  );
}

/** One uncut frame: a ladder on the ground and you on rung `on`. */
function Frame({ label, on, plus }: { label: string; on: number; plus?: boolean }) {
  const w = 440;
  const h = 520;
  const lx = 200;
  const g = 470;
  const gap = 72;
  return (
    <div style={{ width: w, borderRadius: 24, background: '#0e1219', border: `1px solid ${plus ? 'rgba(220,230,245,0.3)' : 'rgba(220,230,245,0.12)'}`, overflow: 'hidden' }}>
      <div style={{ padding: '18px 22px', fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.3em', color: plus ? TEXT : MUTED }}>{label}</div>
      <svg width={w} height={h} style={{ display: 'block', background: '#141a23' }}>
        <rect x={0} y={g} width={w} height={h - g} fill="#0a0e14" />
        {[-1, 1].map((sd) => (
          <line key={sd} x1={lx + sd * 55} y1={g} x2={lx + sd * 55} y2={g - gap * 5 - 20} stroke="#8a97a8" strokeWidth={5} strokeLinecap="round" opacity={0.6} />
        ))}
        {Array.from({ length: 5 }, (_, i) => {
          const isNew = plus && i === on - 1;
          return <line key={i} x1={lx - 55} y1={g - gap * (i + 1)} x2={lx + 55} y2={g - gap * (i + 1)} stroke={isNew ? '#ffffff' : '#c9d2db'} strokeWidth={6} strokeLinecap="round" opacity={i < on ? 1 : 0.2} style={isNew ? { filter: 'drop-shadow(0 0 8px rgba(255,255,255,0.8))' } : undefined} />;
        })}
        {plus ? (
          <text x={lx + 80} y={g - gap * on + 8} fill="#ffffff" fontFamily={display} fontWeight={600} fontSize={34}>
            +1
          </text>
        ) : null}
        <Person id={`f-${label}`} x={lx} floor={g - gap * on} pose={{ lean: 0, head: 6, armBack: [6, 8], armFront: [-4, 10], legBack: [-10, 0], legFront: [10, 0] }} scale={0.26} mood="calm" />
      </svg>
    </div>
  );
}

function Fair() {
  return (
    <>
      <Night glowX={540} glowY={850} />
      <div style={{ position: 'absolute', left: 72, top: 96 }}>
        <div style={big}>{'compare with'}</div>
        <div style={{ ...big, color: MUTED }}>your yesterday.</div>
      </div>
      <div style={{ position: 'absolute', left: 72, right: 72, top: 430, display: 'flex', justifyContent: 'space-between' }}>
        <div style={{ transform: 'rotate(-2deg)' }}>
          <Frame label="YESTERDAY" on={2} />
        </div>
        <div style={{ transform: 'rotate(2deg)' }}>
          <Frame label="TODAY" on={3} plus />
        </div>
      </div>
      <div style={{ ...small, position: 'absolute', left: 72, top: 1130 }}>one step better than yesterday is a win.</div>
      <Sign hint="→" />
    </>
  );
}


/** Same frame as a feed post, but the content is your own. */
function OwnCard({ handle, w = 420, style, children }: { handle: string; w?: number; style?: React.CSSProperties; children: React.ReactNode }) {
  return (
    <div style={{ width: w, borderRadius: 22, background: '#0e1219', border: '1px solid rgba(220,230,245,0.12)', boxShadow: '0 30px 60px -20px rgba(0,0,0,0.9)', overflow: 'hidden', ...style }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px' }}>
        <Img src={staticFile('logo.svg')} style={{ width: 38, height: 38, borderRadius: 10, filter: 'grayscale(1)' }} />
        <span style={{ fontFamily: display, fontWeight: 600, fontSize: 24, color: TEXT }}>{handle}</span>
      </div>
      {children}
    </div>
  );
}

function Outro() {
  const x = 300;
  const floor = 1180;
  const s = 0.66;
  const seat = seatOf(x, floor, SIT_PHONE, s);
  return (
    <>
      <Night glowX={820} glowY={700} morning />
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <Room seat={seat} bedX={160} morning />
        <Person id="o-you" x={x} floor={floor} pose={COMIC_POSES.STRETCH} scale={s} mood="focused" />
      </svg>
      <div style={{ position: 'absolute', left: 72, top: 96 }}>
        <div style={{ ...big }}>close their feed.</div>
        <div style={{ ...big, color: MUTED }}>open your plan.</div>
        <div style={{ ...small, marginTop: 24 }}>save this for the next 1 am.</div>
      </div>
      <OwnCard handle="mindkeep" w={420} style={{ position: 'absolute', right: 64, top: 520, transform: 'rotate(3deg)' }}>
        <div style={{ height: 300, overflow: 'hidden', background: '#141a23' }}>
          <Img src={staticFile('ui/c-progress.png')} style={{ display: 'block', width: '100%', filter: 'grayscale(1)' }} />
        </div>
        <div style={{ padding: '16px 18px 20px' }}>
          <div style={{ fontFamily: display, fontWeight: 600, fontSize: 22, color: TEXT }}>day 2.</div>
          <div style={{ marginTop: 6, fontFamily: display, fontSize: 24, color: '#c9d2db' }}>only competing with yesterday.</div>
        </div>
      </OwnCard>
      <Sign />
    </>
  );
}


const SLIDES = [Cover, ZoomOut, Night1am, Fair, Outro];

export function CompareSlide({ n }: { n: number }) {
  const Slide = SLIDES[n] ?? Cover;
  return (
    <AbsoluteFill style={{ background: '#03050a', overflow: 'hidden' }}>
      <Slide />
      <Finish frame={n} />
    </AbsoluteFill>
  );
}
