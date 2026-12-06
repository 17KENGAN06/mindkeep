import { loadFont as loadMono } from '@remotion/google-fonts/SpaceMono';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, Finish } from './Dopamine';
import { Figure, STAND, figureGeometry, type Pose } from './Figure';
import { display } from './GlassUI';
import { GREY, MINT, MintGlow } from './Mint';

// "Morning comic": a daily set of three Instagram stories (stills, 1080×1920). The same morning
// lived twice: Grey drifts, Green takes one small step. Each story is one moment; the third one
// carries today's small step. Characters, floating text windows and the MINDKEEP signature come
// from the reels (Ladder). Instagram covers ~250 px on top and ~320 px at the bottom, so
// everything sits between 260 and 1590.
const { fontFamily: mono } = loadMono('normal', { weights: ['700'], subsets: ['latin'] });

// --------------------------------------------------------------- poses
const SIT_PHONE: Pose = { lean: 24, head: 34, armBack: [30, 78], armFront: [40, 70], legBack: [76, -86], legFront: [84, -94] };
const SIT_SLUMP: Pose = { lean: 34, head: 44, armBack: [24, 70], armFront: [34, 64], legBack: [76, -86], legFront: [84, -94] };
const STRETCH: Pose = { ...STAND, lean: -4, head: -16, armFront: [172, -6], armBack: [164, -8] };
const HOLD_CARD: Pose = { ...STAND, lean: 6, head: 26, armFront: [62, 50], armBack: [10, 16] };
const DRINK: Pose = { ...STAND, lean: -3, head: -18, armFront: [70, 104], armBack: [8, 14] };
const WALK: Pose = { lean: 4, head: -2, armFront: [-26, 18], armBack: [30, 26], legFront: [26, 8], legBack: [-22, 14], plant: 0 };
const RUN: Pose = { lean: 24, head: -8, armFront: [64, 76], armBack: [-56, 64], legFront: [58, -36], legBack: [-34, -64], plant: 0 };

export const COMIC_POSES = { SIT_PHONE, SIT_SLUMP, STRETCH, HOLD_CARD, DRINK, WALK, RUN } as const;
type PoseName = keyof typeof COMIC_POSES;
type Prop = 'phone' | 'card' | 'glass' | 'bag' | 'none';
type Mood = 'calm' | 'sad' | 'focused';

type Actor = { pose: PoseName; prop?: Prop; mood?: Mood; say?: string; seat?: boolean };
/** One post slide: a moment of the morning. `light` 0..1 is how far the sunrise is. */
type Moment = { time: string; caption: string; grey: Actor; green: Actor; light: number };
/** One story of the morning set: either character may be left out; `accent` is a green last line. */
type Shot = { time?: string; light: number; grey?: Actor; green?: Actor; text: string; accent?: string };
/** A real piece of the app (public/ui), shown small on one post slide. `crop` keeps the top part (0..1). */
type AppPeek = { src: string; crop: number; slide: number };
export type ComicDay = {
  day: number;
  step: string;
  /** The post: a 3-slide carousel that tells the whole story. */
  moments: [Moment, Moment, Moment];
  /** The morning stories: usually one shot (up to 4 when the situation needs it) that hint at the idea without the ending. */
  stories?: Shot[];
  /** Shown on the last story, pointing to the post. */
  postAt?: string;
  app?: AppPeek;
};

// --------------------------------------------------------------- content
export const COMIC_DAYS: ComicDay[] = [
  {
    day: 1,
    step: 'No phone for the first 20 minutes.',
    postAt: 'FULL STORY · TONIGHT 7 PM',
    app: { src: 'c-habit', crop: 0.44, slide: 2 },
    stories: [
      {
        time: '7:00',
        light: 0.3,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'Just one minute.' },
        text: 'Reading this\nfirst thing?',
        accent: 'Give the next 20 minutes\nto yourself.',
      },
    ],
    moments: [
      {
        time: '7:00',
        caption: 'Same alarm.',
        light: 0.35,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'Just one minute.' },
        green: { pose: 'STRETCH', mood: 'calm', say: 'Morning.' },
      },
      {
        time: '7:40',
        caption: 'Forty minutes later.',
        light: 0.65,
        grey: { pose: 'SIT_SLUMP', prop: 'phone', seat: true, mood: 'sad', say: '…where did 40 min go?' },
        green: { pose: 'HOLD_CARD', prop: 'card', mood: 'focused', say: 'Top 3 for today.' },
      },
      {
        time: '8:15',
        caption: 'Same morning. Two starts.',
        light: 1,
        grey: { pose: 'RUN', prop: 'bag', mood: 'sad', say: 'Late. Again.' },
        green: { pose: 'WALK', prop: 'bag', mood: 'calm', say: 'Calm start.' },
      },
    ],
  },
  {
    day: 2,
    step: 'A glass of water before coffee.',
    moments: [
      {
        time: '7:00',
        caption: 'Eyes open.',
        light: 0.35,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'Coffee. Now.' },
        green: { pose: 'DRINK', prop: 'glass', mood: 'calm', say: 'Water first.' },
      },
      {
        time: '7:30',
        caption: 'Half an hour later.',
        light: 0.65,
        grey: { pose: 'SIT_SLUMP', prop: 'phone', seat: true, mood: 'sad', say: 'Second coffee. Still tired.' },
        green: { pose: 'STRETCH', mood: 'calm', say: 'Awake.' },
      },
      {
        time: '8:15',
        caption: 'Small sip. Big difference.',
        light: 1,
        grey: { pose: 'RUN', prop: 'bag', mood: 'sad', say: 'Head’s foggy.' },
        green: { pose: 'WALK', prop: 'bag', mood: 'calm', say: 'Clear head.' },
      },
    ],
  },
  {
    day: 3,
    step: 'Do the hardest task before noon.',
    moments: [
      {
        time: '7:30',
        caption: 'Same list.',
        light: 0.4,
        grey: { pose: 'HOLD_CARD', prop: 'card', say: 'Easy ones first.' },
        green: { pose: 'HOLD_CARD', prop: 'card', mood: 'focused', say: 'Hardest one first.' },
      },
      {
        time: '8:30',
        caption: 'An hour later.',
        light: 0.7,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'Just checking email.' },
        green: { pose: 'STRETCH', mood: 'calm', say: 'Done. The hard one.' },
      },
      {
        time: '9:00',
        caption: 'The rest of the day.',
        light: 1,
        grey: { pose: 'SIT_SLUMP', seat: true, mood: 'sad', say: 'It’s still waiting…' },
        green: { pose: 'WALK', prop: 'bag', mood: 'calm', say: 'Everything feels lighter.' },
      },
    ],
  },
  {
    day: 4,
    step: 'Write down one thing you’re grateful for.',
    moments: [
      {
        time: '7:00',
        caption: 'Same window.',
        light: 0.35,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'Everyone has more.' },
        green: { pose: 'STRETCH', mood: 'calm', say: 'Look at that sky.' },
      },
      {
        time: '7:10',
        caption: 'Ten minutes later.',
        light: 0.55,
        grey: { pose: 'SIT_SLUMP', prop: 'phone', seat: true, mood: 'sad', say: 'Not enough. Again.' },
        green: { pose: 'HOLD_CARD', prop: 'card', mood: 'calm', say: 'Grateful for this light.' },
      },
      {
        time: '8:00',
        caption: 'Same day ahead.',
        light: 1,
        grey: { pose: 'WALK', prop: 'bag', mood: 'sad', say: 'Here we go…' },
        green: { pose: 'WALK', prop: 'bag', mood: 'calm', say: 'Good day ahead.' },
      },
    ],
  },
  {
    day: 5,
    step: 'A 10-minute walk without headphones.',
    moments: [
      {
        time: '7:00',
        caption: 'Same noise.',
        light: 0.35,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'Podcast. News. Music.' },
        green: { pose: 'STRETCH', mood: 'calm', say: 'Ten minutes outside.' },
      },
      {
        time: '7:30',
        caption: 'After the walk.',
        light: 0.65,
        grey: { pose: 'SIT_SLUMP', prop: 'phone', seat: true, mood: 'sad', say: 'My head is too loud.' },
        green: { pose: 'HOLD_CARD', prop: 'card', mood: 'focused', say: 'Got an idea on the way.' },
      },
      {
        time: '8:15',
        caption: 'Space to think.',
        light: 1,
        grey: { pose: 'RUN', prop: 'bag', mood: 'sad', say: 'No time to think.' },
        green: { pose: 'WALK', prop: 'bag', mood: 'calm', say: 'Clear plan.' },
      },
    ],
  },
  {
    day: 6,
    step: 'On a hard day, do the smallest version.',
    moments: [
      {
        time: '7:20',
        caption: 'Bad night. Both of them.',
        light: 0.35,
        grey: { pose: 'SIT_SLUMP', seat: true, mood: 'sad', say: 'Today is ruined.' },
        green: { pose: 'DRINK', prop: 'glass', mood: 'sad', say: 'Rough night. Water first.' },
      },
      {
        time: '7:40',
        caption: 'Twenty minutes later.',
        light: 0.6,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'Skip everything.' },
        green: { pose: 'HOLD_CARD', prop: 'card', mood: 'calm', say: 'Just the small version.' },
      },
      {
        time: '8:15',
        caption: '20% is not zero.',
        light: 1,
        grey: { pose: 'RUN', prop: 'bag', mood: 'sad', say: 'Zero again.' },
        green: { pose: 'WALK', prop: 'bag', mood: 'calm', say: 'Still counts.' },
      },
    ],
  },
  {
    day: 7,
    step: 'Five minutes to look back at your week.',
    moments: [
      {
        time: '8:00',
        caption: 'Sunday.',
        light: 0.4,
        grey: { pose: 'SIT_PHONE', prop: 'phone', seat: true, say: 'I did nothing this week.' },
        green: { pose: 'HOLD_CARD', prop: 'card', mood: 'calm', say: 'Let’s look back.' },
      },
      {
        time: '8:05',
        caption: 'Five minutes later.',
        light: 0.65,
        grey: { pose: 'SIT_SLUMP', seat: true, mood: 'sad', say: 'Same as last week.' },
        green: { pose: 'STRETCH', mood: 'calm', say: 'Seven small steps!' },
      },
      {
        time: '8:30',
        caption: 'New week ahead.',
        light: 1,
        grey: { pose: 'HOLD_CARD', prop: 'card', mood: 'calm', say: 'Maybe… one small step?' },
        green: { pose: 'WALK', prop: 'bag', mood: 'calm', say: 'See you Monday.' },
      },
    ],
  },
];

// --------------------------------------------------------------- layout (world units, scaled by S)
const S = 0.72;
const WORLD_W = 1080 / S;
const FLOOR = 900;
const WALL_TOP = -2400;

/** Story: 1080×1920, kept clear of Instagram's own controls. Post: carousel slide, 1080×1350. */
export type ComicFormat = 'story' | 'post';
export const COMIC_SIZE: Record<ComicFormat, { height: number; floorY: number; top: number; clockY: number }> = {
  story: { height: 1920, floorY: 1440, top: 290, clockY: -40 },
  post: { height: 1350, floorY: 1090, top: 80, clockY: -20 },
};
const oyOf = (format: ComicFormat) => COMIC_SIZE[format].floorY - FLOOR * S;
const GREY_X = 400;
const GREEN_X = 1030;
const WIN = { x: 1180, y: -60, w: 290, h: 780 };
const SEAT = { x: 150, w: 430, h: 40 };
const CLOCK = { x: 230, r: 70 };

/** Small floating text window, same look as the reels' `Float`. */
function Bubble({ at, children, green }: { at: { x: number; y: number }; children: React.ReactNode; green?: boolean }) {
  const w = 460;
  return (
    <div style={{ position: 'absolute', left: Math.max(40, Math.min(1080 - w - 40, at.x - w / 2)), top: at.y, width: w, textAlign: 'center', transform: 'translateY(-100%)' }}>
      <div
        style={{
          display: 'inline-block',
          padding: '16px 24px',
          borderRadius: 20,
          background: green ? 'rgba(14,34,27,0.55)' : 'rgba(16,22,32,0.5)',
          border: `1px solid ${green ? 'rgba(130,240,190,0.28)' : 'rgba(220,230,245,0.16)'}`,
          backdropFilter: 'blur(10px)',
          boxShadow: '0 12px 40px rgba(0,0,0,0.4)',
          fontFamily: display,
          fontWeight: 500,
          fontSize: 34,
          color: green ? '#e6fbf1' : '#e8ecf2',
          whiteSpace: 'nowrap',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function Clock({ time, cy }: { time: string; cy: number }) {
  const [h, m] = time.split(':').map(Number);
  const { x: cx, r } = CLOCK;
  const hand = (deg: number, len: number, w: number) => (
    <line x1={cx} y1={cy} x2={cx + Math.sin((deg * Math.PI) / 180) * len} y2={cy - Math.cos((deg * Math.PI) / 180) * len} stroke="#cfd6dc" strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#0b0f14" stroke="#2c3440" strokeWidth={6} />
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180;
        return <circle key={i} cx={cx + Math.sin(a) * (r - 14)} cy={cy - Math.cos(a) * (r - 14)} r={i % 3 ? 2.5 : 4.5} fill="#5d6875" />;
      })}
      {hand((h % 12) * 30 + m * 0.5, 38, 7)}
      {hand(m * 6, 56, 4.5)}
      <circle cx={cx} cy={cy} r={6} fill={BRAND} />
    </g>
  );
}

function Room({ light, seat }: { light: number; seat: boolean }) {
  return (
    <g>
      <defs>
        <linearGradient id="mc-wall" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#080b10" />
          <stop offset="100%" stopColor="#0e1613" />
        </linearGradient>
        <linearGradient id="mc-dawn" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0a1620" />
          <stop offset="65%" stopColor="#1d4a3c" stopOpacity={0.4 + 0.6 * light} />
          <stop offset="100%" stopColor="#bfeedd" stopOpacity={0.25 + 0.6 * light} />
        </linearGradient>
        <linearGradient id="mc-beam" x1="1" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.1 + 0.16 * light} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect y={WALL_TOP} width={WORLD_W} height={FLOOR - WALL_TOP} fill="url(#mc-wall)" />
      {/* window with the sunrise outside */}
      <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx={10} fill="url(#mc-dawn)" />
      {Array.from({ length: 14 }, (_, i) => (
        <circle key={i} cx={WIN.x + 20 + ((i * 97) % (WIN.w - 40))} cy={WIN.y + 30 + ((i * 53) % 260)} r={1.8} fill="#fff" opacity={0.5 * (1 - light)} />
      ))}
      <circle cx={WIN.x + WIN.w * 0.6} cy={WIN.y + WIN.h - 60 - 160 * light} r={48} fill="#eafff6" opacity={0.25 + 0.55 * light} style={{ filter: 'blur(4px)' }} />
      <path d={`M ${WIN.x} ${WIN.y + WIN.h - 80} C ${WIN.x + 100} ${WIN.y + WIN.h - 120} ${WIN.x + 210} ${WIN.y + WIN.h - 70} ${WIN.x + WIN.w} ${WIN.y + WIN.h - 105} L ${WIN.x + WIN.w} ${WIN.y + WIN.h} L ${WIN.x} ${WIN.y + WIN.h} Z`} fill="#081410" />
      <rect x={WIN.x} y={WIN.y} width={WIN.w} height={WIN.h} rx={10} fill="none" stroke="#28323a" strokeWidth={12} />
      <line x1={WIN.x + WIN.w / 2} y1={WIN.y} x2={WIN.x + WIN.w / 2} y2={WIN.y + WIN.h} stroke="#28323a" strokeWidth={8} />
      <line x1={WIN.x} y1={WIN.y + WIN.h / 2} x2={WIN.x + WIN.w} y2={WIN.y + WIN.h / 2} stroke="#28323a" strokeWidth={8} />
      {/* morning light falling into the room */}
      <polygon points={`${WIN.x},${WIN.y + 20} ${WIN.x + WIN.w},${WIN.y + 20} ${WIN.x + WIN.w - 60},${FLOOR} ${WIN.x - 700},${FLOOR}`} fill="url(#mc-beam)" style={{ filter: 'blur(16px)' }} />
      {/* floor */}
      <rect y={FLOOR} width={WORLD_W} height={900} fill="#05070a" />
      <rect y={FLOOR - 1} width={WORLD_W} height={2} fill="#ffffff" opacity={0.07} />
      <ellipse cx={GREEN_X} cy={FLOOR} rx={420} ry={44} fill={BRAND} opacity={0.05 + 0.08 * light} style={{ filter: 'blur(18px)' }} />
      {/* Grey's bed */}
      {seat ? (
        <g>
          <rect x={SEAT.x} y={FLOOR - 250} width={SEAT.w} height={250} rx={18} fill="#10151b" />
          <rect x={SEAT.x - 10} y={FLOOR - 270} width={SEAT.w + 20} height={SEAT.h + 20} rx={22} fill="#1a212a" />
          <rect x={SEAT.x + 14} y={FLOOR - 330} width={150} height={66} rx={30} fill="#242c36" />
        </g>
      ) : null}
    </g>
  );
}

function PropAt({ prop, at, facing }: { prop: Prop; at: { x: number; y: number }; facing: 1 | -1 }) {
  if (prop === 'phone')
    return (
      <g>
        <ellipse cx={at.x + 6} cy={at.y - 30} rx={90} ry={60} fill="#9fc4ff" opacity={0.16} style={{ filter: 'blur(16px)' }} />
        <rect x={at.x - 10} y={at.y - 40} width={26} height={46} rx={5} fill="#0d1118" stroke="#9fc4ff" strokeOpacity={0.5} strokeWidth={2} />
        <rect x={at.x - 6} y={at.y - 35} width={18} height={34} rx={3} fill="#9fc4ff" opacity={0.7} />
      </g>
    );
  if (prop === 'card')
    return (
      <g transform={`rotate(${-facing * 8} ${at.x} ${at.y})`}>
        <rect x={at.x - 20} y={at.y - 70} width={84} height={104} rx={8} fill="#eafff5" style={{ filter: `drop-shadow(0 0 14px ${BRAND})` }} />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <circle cx={at.x - 4} cy={at.y - 44 + i * 28} r={6} fill="none" stroke="#2f8f65" strokeWidth={3} />
            <rect x={at.x + 8} y={at.y - 47 + i * 28} width={42} height={6} rx={3} fill="#8db4a3" />
          </g>
        ))}
      </g>
    );
  if (prop === 'glass')
    return <rect x={at.x - 14} y={at.y - 50} width={30} height={50} rx={6} fill="#d6f5ff" opacity={0.55} stroke="#eafcff" strokeWidth={2} />;
  if (prop === 'bag') return <rect x={at.x - 22} y={at.y - 4} width={48} height={56} rx={10} fill="#1c242c" stroke="#3a4552" strokeWidth={3} />;
  return null;
}

/** Where an actor stands and which way they face. Grey on the left facing right, Green on the right facing left. */
function place(actor: Actor, green: boolean) {
  const facing: 1 | -1 = green ? -1 : 1;
  const x = green ? GREEN_X : actor.seat ? GREY_X : GREY_X + 60;
  const floor = actor.seat ? FLOOR + 20 : FLOOR;
  return { x, floor, facing, pose: COMIC_POSES[actor.pose] };
}

function Character({ id, actor, green }: { id: string; actor: Actor; green: boolean }) {
  const { x, floor, facing, pose } = place(actor, green);
  const g = figureGeometry(x, floor, pose, facing);
  const body = <Figure id={id} x={x} floor={floor} pose={pose} facing={facing} {...(green ? MINT : GREY)} eyes="brow" mood={actor.mood ?? (green ? 'focused' : 'calm')} />;
  return (
    <g>
      <ellipse cx={x} cy={FLOOR + 4} rx={120} ry={13} fill="#000" opacity={0.6} style={{ filter: 'blur(6px)' }} />
      {green ? <MintGlow power={1.6}>{body}</MintGlow> : body}
      <PropAt prop={actor.prop ?? 'none'} at={g.armFront.hand} facing={facing} />
    </g>
  );
}

function headOf(actor: Actor, green: boolean, oy: number) {
  const { x, floor, facing, pose } = place(actor, green);
  const h = figureGeometry(x, floor, pose, facing).head;
  return { x: h.x * S, y: oy + h.y * S };
}

/** What the room shows: either character may be left out (a story shot can show just one). */
type Frame = { time?: string; light: number; grey?: Actor; green?: Actor };

/** The room with its characters and their text windows. */
function Scene({ m, format }: { m: Frame; format: ComicFormat }) {
  const { height, clockY } = COMIC_SIZE[format];
  const oy = oyOf(format);
  const greyHead = m.grey ? headOf(m.grey, false, oy) : null;
  const greenHead = m.green ? headOf(m.green, true, oy) : null;
  // When both stand, their heads are level: lift Green's window so the two never overlap.
  const lift = greyHead && greenHead && Math.abs(greyHead.y - greenHead.y) < 70 ? 84 : 0;
  return (
    <>
      <svg width={1080} height={height} style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(0 ${oy}) scale(${S})`}>
          <Room light={m.light} seat={!!m.grey?.seat} />
          {m.time ? <Clock time={m.time} cy={clockY} /> : null}
          {m.grey ? <Character id="mc-grey" actor={m.grey} green={false} /> : null}
          {m.green ? <Character id="mc-green" actor={m.green} green /> : null}
        </g>
      </svg>
      {/* fade the top of the room into the header */}
      <AbsoluteFill style={{ background: `linear-gradient(180deg, #03050a 0%, #03050a ${format === 'story' ? 14 : 4}%, rgba(3,5,10,0) ${format === 'story' ? 46 : 34}%)` }} />
      {greyHead && m.grey?.say ? <Bubble at={{ x: greyHead.x + 30, y: greyHead.y - 80 }}>{m.grey.say}</Bubble> : null}
      {greenHead && m.green?.say ? (
        <Bubble at={{ x: greenHead.x - 40, y: greenHead.y - 80 - lift }} green>
          {m.green.say}
        </Bubble>
      ) : null}
    </>
  );
}

function Kicker({ left, right }: { left: string; right?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.34em' }}>
      <span style={{ color: BRAND }}>{left}</span>
      <span style={{ color: '#e9ece9', opacity: 0.55 }}>{right ?? 'MINDKEEP'}</span>
    </div>
  );
}

/** Height / width of the app screens in public/ui. */
const UI_RATIO: Record<string, number> = {
  'c-deep': 420 / 1074,
  'c-habit': 1242 / 1074,
  'c-money': 1284 / 1098,
  'c-month': 1380 / 970,
  'c-nutrition': 1521 / 1074,
  'c-progress': 714 / 1074,
  'c-review': 951 / 1074,
};
const PEEK_W = 300;

const findDay =(day: number) => COMIC_DAYS.find((c) => c.day === day) ?? COMIC_DAYS[0];

/** One slide of the day's comic: `part` is 0, 1 or 2. As a story set or as a carousel post. */
export function DailyComic({ day, part, format = 'story' }: { day: number; part: number; format?: ComicFormat }) {
  const d = findDay(day);
  const m = d.moments[part];
  const last = part === d.moments.length - 1;
  const peek = format === 'post' && d.app && d.app.slide === part ? { ...d.app, ratio: UI_RATIO[d.app.src] ?? 1 } : null;
  const { top, floorY } = COMIC_SIZE[format];
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Scene m={m} format={format} />
      {/* header: series, time, caption */}
      <div style={{ position: 'absolute', left: 64, right: 64, top }}>
        <Kicker left={`MORNING · ${String(d.day).padStart(2, '0')}`} />
        <div style={{ marginTop: format === 'story' ? 36 : 28, fontFamily: mono, fontWeight: 700, fontSize: 30, letterSpacing: '0.2em', color: '#6d7884' }}>{m.time}</div>
        <div style={{ marginTop: 8, fontFamily: display, fontWeight: 500, fontSize: 56, lineHeight: 1.1, color: '#eef2f7' }}>{m.caption}</div>
        {/* which slide of the three */}
        <div style={{ marginTop: 26, display: 'flex', gap: 10 }}>
          {d.moments.map((_, i) => (
            <span key={i} style={{ width: 34, height: 6, borderRadius: 3, background: i <= part ? BRAND : 'rgba(255,255,255,0.12)', boxShadow: i === part ? `0 0 10px ${BRAND}` : undefined }} />
          ))}
        </div>
      </div>
      {/* the small step for tomorrow morning, on the last slide (posts go out at 7 PM) */}
      {/* a glimpse of the real app: small, tilted, in the corner, never the subject */}
      {peek ? (
        <div style={{ position: 'absolute', right: 56, top: floorY + 34, width: PEEK_W, height: PEEK_W * peek.ratio * peek.crop, overflow: 'hidden', borderRadius: 18, transform: 'rotate(-3deg)', border: '1px solid rgba(130,240,190,0.25)', boxShadow: `0 24px 50px -20px rgba(0,0,0,0.95), 0 0 30px -12px ${BRAND}`, WebkitMaskImage: 'linear-gradient(180deg, #000 70%, transparent 100%)', maskImage: 'linear-gradient(180deg, #000 70%, transparent 100%)' }}>
          <Img src={staticFile(`ui/${peek.src}.png`)} style={{ display: 'block', width: PEEK_W }} />
        </div>
      ) : null}
      {last ? (
        <div style={{ position: 'absolute', left: 64, right: 64 + (peek ? PEEK_W + 30 : 0), top: floorY + 44, display: 'flex', alignItems: 'center', gap: 22 }}>
          <span style={{ width: 14, height: 14, borderRadius: 7, background: BRAND, boxShadow: `0 0 14px ${BRAND}`, flex: 'none' }} />
          <div>
            <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.3em', color: '#8a97a8' }}>TOMORROW'S SMALL STEP</div>
            <div style={{ fontFamily: display, fontWeight: 500, fontSize: 38, color: '#eef2f7', marginTop: 8 }}>{d.step}</div>
          </div>
        </div>
      ) : null}
      <Finish frame={0} />
    </AbsoluteFill>
  );
}

/**
 * One frame of the day's story set: a short lead-in to the post. It hints at the idea, gives a
 * push for the day, and leaves the ending for the post. The last shot points to the post.
 */
export function DailyStory({ day, shot }: { day: number; shot: number }) {
  const d = findDay(day);
  const shots = d.stories ?? [];
  const s = shots[shot];
  if (!s) return null;
  const last = shot === shots.length - 1;
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Scene m={s} format="story" />
      <div style={{ position: 'absolute', left: 64, right: 64, top: 290 }}>
        <Kicker left={`MORNING · ${String(d.day).padStart(2, '0')}`} />
        {/* which story of the set (only when there are several) */}
        <div style={{ marginTop: 30, display: shots.length > 1 ? 'flex' : 'none', gap: 10 }}>
          {shots.map((_, i) => (
            <span key={i} style={{ width: 34, height: 6, borderRadius: 3, background: i <= shot ? BRAND : 'rgba(255,255,255,0.12)', boxShadow: i === shot ? `0 0 10px ${BRAND}` : undefined }} />
          ))}
        </div>
        <div style={{ marginTop: 40, fontFamily: display, fontWeight: 500, fontSize: 72, lineHeight: 1.06, color: '#eef2f7', whiteSpace: 'pre-line' }}>
          {s.text}
          {s.accent ? <span style={{ color: BRAND }}>{`\n${s.accent}`}</span> : null}
        </div>
      </div>
      {/* the last shot points to the full story in the feed */}
      {last && d.postAt ? (
        <div style={{ position: 'absolute', left: 64, top: COMIC_SIZE.story.floorY + 50, display: 'inline-flex', alignItems: 'center', gap: 14, padding: '14px 24px', borderRadius: 30, background: 'rgba(130,240,190,0.1)', border: '1px solid rgba(130,240,190,0.35)', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.24em', color: BRAND }}>
          <span style={{ width: 10, height: 10, borderRadius: 5, background: BRAND, boxShadow: `0 0 10px ${BRAND}` }} />
          {d.postAt}
        </div>
      ) : null}
      <Finish frame={0} />
    </AbsoluteFill>
  );
}

// --------------------------------------------------------------- daily tip stories
// "Small step": an open-ended daily rubric (agreed 2026-12-03). One static story a day with one
// small practical tip: Grey does the usual thing, Mint shows the small trick. Each tip gets its own
// setting (not the morning bedroom of the comic). When the tip matches an app feature, a tiny piece
// of the real app floats by Mint, never as the subject.

const OVERWHELMED: Pose = { ...STAND, lean: -3, head: -24, armFront: [-8, 6], armBack: [6, 6] };
/** Climbing: both hands up on the rails. */
const CLIMB: Pose = { ...STAND, lean: 4, head: -14, armFront: [164, 6], armBack: [150, 16], legFront: [44, -54], legBack: [-6, 4] };
/** Holding one rung in both hands, studying it. */
const INSPECT: Pose = { ...STAND, lean: 8, head: 30, armFront: [58, 56], armBack: [40, 66] };
/** Flashlight in the front hand, aimed down at the next stone (as in the Flashlight reel). */
const HOLD_LIGHT: Pose = { ...STAND, lean: 4, head: 14, armFront: [70, -6], armBack: [8, 14] };
const PHONE_STAND: Pose = { ...STAND, lean: 10, head: 30, armFront: [40, 70], armBack: [30, 76] };
/** Low mood: shoulders down, head hanging. */
const LOW: Pose = { ...STAND, lean: 10, head: 32, armFront: [4, 4], armBack: [-4, 6] };
/** Walking with an umbrella held up in the front hand. */
const UMBRELLA_WALK: Pose = { ...COMIC_POSES.WALK, head: -6, armFront: [118, 34] };
/** Lying flat at the edge of the pit, one hand reaching straight down. */
const LIE_REACH: Pose = { lean: 88, head: -28, armFront: [-44, 0], armBack: [-140, 10], legFront: [-88, 0], legBack: [-84, 6], plant: 0 };
/** Climbing the pit wall: front hand straight up, the other on the wall, one knee up on a ledge. */
const CLIMB_WALL: Pose = { ...STAND, lean: 8, head: -58, armFront: [150, 6], armBack: [110, 30], legFront: [70, -80], legBack: [-4, 4] };
const TIP_POSES = { ...COMIC_POSES, OVERWHELMED, CLIMB, INSPECT, HOLD_LIGHT, PHONE_STAND, LOW, UMBRELLA_WALK, LIE_REACH, CLIMB_WALL } as const;

type TipActor = {
  pose: keyof typeof TIP_POSES;
  prop?: Prop | 'rung';
  mood?: Mood;
  say?: string;
  /** Turns the character around (Grey faces left, Mint faces right). */
  turn?: boolean;
  /** Where the character stands (world x); the usual left / right spot by default. */
  at?: number;
  /** Lifts the text window (screen px), e.g. above a cloud. */
  lift?: number;
  /** Where the feet stand (world y), e.g. on a rung; the floor by default. */
  stand?: number;
};
/** Where it happens: `notes` = a wall of sticky notes behind Grey; `ladder` = the room of the Ladder reel. */
type Setting = 'notes' | 'ladder' | 'mountain' | 'rain' | 'pit';
/** A crop of a real app screen (public/ui), in the screen's own pixels. */
type TipPeek = { src: string; x: number; y: number; w: number; h: number };
export type TipDay = {
  n: number;
  /** Optional headline; quiet days let the characters say the tip instead. */
  text?: string;
  accent?: string;
  /** One calm line near the bottom. */
  note?: string;
  setting: Setting; grey: TipActor; green: TipActor; app?: TipPeek; /** A small pill at the bottom pointing to today's post. */ post?: string };

/** Shadows at the bottom of the pit: one holds Grey's foot, the other sits and watches. */
const SHADOW = { color: '#39414b', light: '#4f5864', dark: '#222830', outline: '#12161b' } as const;
const SHADOW_BASE: Pose = { ...STAND, lean: 14, head: -30, armBack: [120, 30], legFront: [14, 0], legBack: [-12, 0] };
const SIT_WATCH: Pose = { lean: 20, head: -20, armFront: [60, 40], armBack: [30, 50], legBack: [76, -86], legFront: [84, -94] };
const ARM = 210; // upper arm + forearm (Figure)
const wallX = (y: number) => PIT.right + 40 * ((y - PIT.rim) / (FLOOR - PIT.rim));

/** Two-bone arm (Figure: 108 + 102) from the shoulder to a target: [shoulder, elbow] angles for a Pose. */
function armTo(shoulder: { x: number; y: number }, target: { x: number; y: number }, facing: 1 | -1, lean: number): [number, number] {
  const L1 = 108;
  const L2 = 102;
  const dx = (target.x - shoulder.x) * facing;
  const dy = target.y - shoulder.y;
  const d = Math.min(L1 + L2 - 0.5, Math.hypot(dx, dy));
  const deg = (r: number) => (r * 180) / Math.PI;
  const a = deg(Math.atan2(dx, dy));
  const alpha = deg(Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
  // pick the bend that keeps the elbow low (natural for reaching and holding on)
  const options = [a + alpha, a - alpha].map((upper) => {
    const elbow = { x: Math.sin((upper * Math.PI) / 180) * L1, y: Math.cos((upper * Math.PI) / 180) * L1 };
    const fore = deg(Math.atan2(dx - elbow.x, dy - elbow.y));
    return { upper, fore, low: elbow.y };
  });
  const best = options[0].low >= options[1].low ? options[0] : options[1];
  return [best.upper - lean * 0.5, best.fore - best.upper];
}

/**
 * Exact contact points for the pit: Mint lies with the chest on the rim and the arm hanging just
 * inside the edge; Grey is placed so that his raised hand is exactly in Mint's; the shadow is placed
 * so that its straight arm ends exactly at Grey's lower foot.
 */
function pitLayout(t: TipDay) {
  const lie = TIP_POSES[t.green.pose];
  const rel = figureGeometry(0, 0, lie, -1);
  const mintFloor = PIT.rim - rel.hip.y - 21; // body (radius ~21) resting on the rim
  const mintX = PIT.right - 36 - rel.armFront.hand.x;
  const clasp = figureGeometry(mintX, mintFloor, lie, -1).armFront.hand;
  const climb = TIP_POSES[t.grey.pose];
  const relG = figureGeometry(0, 0, climb, 1).armFront.hand;
  // Grey's hand closes over Mint's fingers: the tips overlap a little
  const grip = { x: clasp.x - 4, y: clasp.y - 12 };
  const greyX = grip.x - relG.x;
  const greyFloor = grip.y - relG.y;
  const shoulderG = figureGeometry(greyX, greyFloor, climb, 1).shoulder;
  // the other hand holds a rock on the wall, a bit above the shoulder
  const holdY = shoulderG.y - 40;
  const hold = { x: Math.min(wallX(holdY) - 10, shoulderG.x + 190), y: holdY };
  const climbPose: Pose = { ...climb, armBack: armTo(shoulderG, hold, 1, climb.lean) };
  const greyGeo = figureGeometry(greyX, greyFloor, climbPose, 1);
  // the shadow's arm: straight, from its shoulder to Grey's ankle
  const ankle = { x: greyGeo.legBack.foot.x - 6, y: greyGeo.legBack.foot.y - 8 };
  const relS = figureGeometry(0, 0, SHADOW_BASE, 1).shoulder;
  const dy = Math.min(ARM - 1, ankle.y - (FLOOR + relS.y));
  const dx = Math.sqrt(ARM * ARM - dy * dy);
  // stand a little closer than a straight arm, then bend the arm onto the ankle exactly
  const shadowX = ankle.x - dx * 0.86 - relS.x;
  const shS = figureGeometry(shadowX, FLOOR, SHADOW_BASE, 1).shoulder;
  const shadow = { x: shadowX, pose: { ...SHADOW_BASE, armFront: armTo(shS, ankle, 1, SHADOW_BASE.lean) } };
  return {
    grey: { ...t.grey, at: greyX, stand: greyFloor },
    greyPose: climbPose,
    hold: greyGeo.armBack.hand,
    green: { ...t.green, at: mintX, stand: mintFloor },
    clasp,
    feet: [greyGeo.legBack.foot, greyGeo.legFront.foot],
    shadow,
  };
}

function PitScene({ layout }: { layout: ReturnType<typeof pitLayout> }) {
  const { rim, left, right } = PIT;
  const { clasp, feet, shadow } = layout;
  return (
    <g>
      <defs>
        <linearGradient id="pt-wall" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#111821" />
          <stop offset="100%" stopColor="#06080b" />
        </linearGradient>
        <radialGradient id="pt-light" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.3} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </radialGradient>
      </defs>
      {/* night above, ground on both sides of the pit */}
      <rect y={WALL_TOP} width={WORLD_W} height={rim - WALL_TOP} fill="#04060a" />
      {Array.from({ length: 40 }, (_, i) => (
        <circle key={i} cx={(i * 233) % WORLD_W} cy={-720 + ((i * 149) % 440)} r={1.6} fill="#fff" opacity={0.12 + ((i * 7) % 10) / 40} />
      ))}
      <rect y={rim} width={WORLD_W} height={FLOOR + 900 - rim} fill="#0c1117" />
      <path d={`M ${left} ${rim} L ${left - 40} ${FLOOR} L ${wallX(FLOOR)} ${FLOOR} L ${right} ${rim} Z`} fill="url(#pt-wall)" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={left + ((i * 131) % (right - left - 160))} y={rim + 80 + ((i * 97) % (FLOOR - rim - 160))} width={60 + (i % 3) * 30} height={8} rx={4} fill="#1a222c" opacity={0.7} />
      ))}
      <rect y={FLOOR} width={WORLD_W} height={900} fill="#05070a" />
      <rect y={FLOOR - 1} width={WORLD_W} height={2} fill="#ffffff" opacity={0.06} />
      {/* rock ledges sticking out of the wall, Grey's feet resting on top */}
      {feet.map((f, i) => {
        const top = f.y + 15;
        const x0 = f.x - 46;
        const x1 = wallX(top) + 4;
        return (
          <g key={i}>
            <path d={`M ${x0} ${top + 6} Q ${x0} ${top} ${x0 + 8} ${top} L ${x1} ${top} L ${x1} ${top + 34} Q ${(x0 + x1) / 2} ${top + 40} ${x0 + 10} ${top + 16} Z`} fill="#222b36" />
            <line x1={x0 + 6} y1={top + 1} x2={x1} y2={top + 1} stroke="#3a4757" strokeWidth={3} strokeLinecap="round" />
          </g>
        );
      })}
      {/* the rock Grey's other hand holds on to */}
      <path d={`M ${layout.hold.x - 44} ${layout.hold.y + 16} Q ${layout.hold.x - 36} ${layout.hold.y + 4} ${layout.hold.x - 16} ${layout.hold.y + 6} L ${wallX(layout.hold.y) + 4} ${layout.hold.y + 4} L ${wallX(layout.hold.y) + 4} ${layout.hold.y + 34} Z`} fill="#222b36" />
      {/* the rim: soft mint light where Mint lies */}
      <ellipse cx={right + 200} cy={rim} rx={480} ry={320} fill="url(#pt-light)" />
      <line x1={0} y1={rim} x2={left} y2={rim} stroke="#ffffff" strokeOpacity={0.08} strokeWidth={3} />
      <line x1={right} y1={rim} x2={WORLD_W} y2={rim} stroke={BRAND} strokeOpacity={0.5} strokeWidth={4} />
      {/* below: one holds Grey's ankle, one sits and watches */}
      <g opacity={0.75}>
        <Figure id="pt-s2" x={shadow.x - 230} floor={FLOOR + 20} pose={SIT_WATCH} facing={1} {...SHADOW} eyes="brow" mood="sad" />
        <Figure id="pt-s1" x={shadow.x} floor={FLOOR} pose={shadow.pose} facing={1} {...SHADOW} eyes="brow" mood="sad" />
      </g>
      {/* where the hands meet */}
      <circle cx={clasp.x} cy={clasp.y} r={70} fill={BRAND} opacity={0.22} style={{ filter: 'blur(18px)' }} />
    </g>
  );
}

/** A rainy morning for both. Grey stands soaked under a heavy cloud; Mint walks on under a small
 * umbrella along the glowing routine line, which runs on towards a clearing sky. */
function RainMorning({ grey, hand, head }: { grey: number; hand: { x: number; y: number }; head: { x: number; y: number } }) {
  const cloud = (cx: number, cy: number, k: number, tone: string) => (
    <g fill={tone} transform={`translate(${cx} ${cy}) scale(${k})`}>
      <circle cx={-62} cy={10} r={50} />
      <circle cx={0} cy={-20} r={70} />
      <circle cx={66} cy={8} r={48} />
      <rect x={-112} y={10} width={226} height={52} rx={26} />
    </g>
  );
  // light rain everywhere, heavy rain under Grey's cloud
  const drops = Array.from({ length: 120 }, (_, i) => ({ x: (i * 97) % WORLD_W, y: -700 + ((i * 263) % 1560), o: 0.12 + ((i * 13) % 10) / 60 }));
  const heavy = Array.from({ length: 26 }, (_, i) => ({ x: grey - 150 + ((i * 53) % 300), y: 260 + ((i * 89) % 560) }));
  const canopy = { x: hand.x - 6, y: head.y - 150 };
  return (
    <g>
      <defs>
        <linearGradient id="rm-sky" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#05070b" />
          <stop offset="70%" stopColor="#071111" />
          <stop offset="100%" stopColor="#0d2a22" />
        </linearGradient>
        <radialGradient id="rm-clear" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#bff7df" stopOpacity={0.35} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect y={WALL_TOP} width={WORLD_W} height={FLOOR - WALL_TOP} fill="url(#rm-sky)" />
      {/* the sky clears where the routine line leads */}
      <ellipse cx={WORLD_W + 40} cy={FLOOR - 60} rx={420} ry={300} fill="url(#rm-clear)" />
      {drops.filter((d) => !(Math.abs(d.x - canopy.x) < 190 && d.y > canopy.y - 40)).map((d, i) => (
        <line key={i} x1={d.x} y1={d.y} x2={d.x - 10} y2={d.y + 46} stroke="#8a97a8" strokeWidth={2.5} strokeLinecap="round" opacity={d.o} />
      ))}
      {/* Grey's own heavy cloud, right above his head */}
      {cloud(grey + 10, 170, 1.35, '#262d37')}
      {heavy.map((d, i) => (
        <line key={i} x1={d.x} y1={d.y} x2={d.x - 10} y2={d.y + 52} stroke="#9aa6b4" strokeWidth={3.5} strokeLinecap="round" opacity={0.6} />
      ))}
      {/* ground: a puddle around Grey, the glowing routine under Mint */}
      <rect y={FLOOR} width={WORLD_W} height={900} fill="#05070a" />
      <ellipse cx={grey} cy={FLOOR + 22} rx={210} ry={26} fill="#1a222c" opacity={0.9} />
      <ellipse cx={grey} cy={FLOOR + 22} rx={150} ry={14} fill="none" stroke="#3d4856" strokeWidth={3} opacity={0.6} />
      <line x1={0} y1={FLOOR} x2={grey + 240} y2={FLOOR} stroke="#5b6573" strokeWidth={4} strokeDasharray="10 14" opacity={0.5} />
      <line x1={grey + 300} y1={FLOOR} x2={WORLD_W} y2={FLOOR} stroke={BRAND} strokeWidth={8} strokeLinecap="round" opacity={0.85} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} cx={grey + 360 + i * 80} cy={FLOOR} r={12} fill="#9af7cf" style={{ filter: `drop-shadow(0 0 8px ${BRAND})` }} />
      ))}
      {[0, 1].map((i) => (
        <circle key={i} cx={head.x + 220 + i * 110} cy={FLOOR} r={11} fill="none" stroke={BRAND} strokeWidth={3} opacity={0.6} />
      ))}
      {/* mint reflection in the wet ground */}
      <ellipse cx={head.x} cy={FLOOR + 30} rx={260} ry={22} fill={BRAND} opacity={0.12} style={{ filter: 'blur(10px)' }} />
      {/* Mint's small umbrella: rain stops right above it */}
      <line x1={hand.x} y1={hand.y + 10} x2={canopy.x} y2={canopy.y} stroke="#cfeee0" strokeWidth={6} strokeLinecap="round" />
      <path d={`M ${canopy.x - 170} ${canopy.y + 40} Q ${canopy.x} ${canopy.y - 120} ${canopy.x + 170} ${canopy.y + 40} Q ${canopy.x + 128} ${canopy.y + 22} ${canopy.x + 85} ${canopy.y + 40} Q ${canopy.x + 42} ${canopy.y + 22} ${canopy.x} ${canopy.y + 40} Q ${canopy.x - 42} ${canopy.y + 22} ${canopy.x - 85} ${canopy.y + 40} Q ${canopy.x - 128} ${canopy.y + 22} ${canopy.x - 170} ${canopy.y + 40} Z`} fill="#7fe9bd" opacity={0.92} style={{ filter: `drop-shadow(0 0 18px ${BRAND})` }} />
      {[-150, -60, 40, 130].map((dx, i) => (
        <circle key={i} cx={canopy.x + dx} cy={canopy.y - 40 - (i % 2) * 14} r={4} fill="#cfffe9" opacity={0.7} />
      ))}
    </g>
  );
}

/** The stones of the mountain road (world coordinates). */
const MTN = { stone: (i: number) => ({ x: 420 + i * 108, y: FLOOR - i * 72 }) };

/** The pit of the Surroundings reel: its rim (world y) and its walls (world x). */
const PIT = { rim: -250, left: 120, right: 860 };

export const TIP_DAYS: TipDay[] = [
  {
    // the morning of the Surroundings reel (16): the pit
    n: 5,
    setting: 'pit',
    // positions are solved in pitLayout(): Mint's hand hangs just inside the edge, Grey's hand meets it
    grey: { pose: 'CLIMB_WALL', mood: 'focused' },
    green: { pose: 'LIE_REACH', mood: 'focused', say: 'Grab my hand.' },
    note: 'Stay close to people who pull you up.',
    post: 'NEW REEL TODAY · SURROUNDINGS',
  },
  {
    // the morning of the mood carousel ("Your mood will change. Keep going anyway.")
    n: 4,
    setting: 'rain',
    grey: { pose: 'LOW', mood: 'sad', say: 'Not in the mood today.', at: 330, lift: 225 },
    green: { pose: 'UMBRELLA_WALK', mood: 'calm', say: 'Me neither. Small version then.', turn: true, at: 980, lift: 100 },
    note: 'Low mood? Do the 2-minute version anyway.',
    post: 'NEW POST TODAY · YOUR MOOD WILL CHANGE',
  },
  {
    // goes out the morning the Flashlight reel (15) is posted
    n: 1,
    setting: 'mountain',
    grey: { pose: 'PHONE_STAND', prop: 'phone', say: 'I’ll start when I see the whole road.', at: 200 },
    green: { pose: 'HOLD_LIGHT', mood: 'focused', say: 'I only need the next step.', turn: true, at: MTN.stone(5).x, stand: MTN.stone(5).y },
    note: 'Today, take only the step you can see.',
    post: 'NEW REEL TODAY · THE FLASHLIGHT',
  },
  {
    // for the morning of the Ladder reel (13)
    n: 3,
    text: 'Waiting for perfect?',
    accent: 'Make the rough version.\nFix it on the way up.',
    setting: 'ladder',
    grey: { pose: 'INSPECT', prop: 'rung', mood: 'sad', say: 'Not perfect yet.', turn: true },
    green: { pose: 'CLIMB', mood: 'focused', stand: FLOOR - 300 /* second rung */ },
    post: 'NEW REEL TODAY · THE LADDER',
  },
  {
    n: 2,
    text: 'Too much to do?',
    accent: 'Pick one task\nthat makes today a win.',
    setting: 'notes',
    grey: { pose: 'OVERWHELMED', mood: 'sad', say: 'Where do I start?', turn: true },
    green: { pose: 'HOLD_CARD', prop: 'card', mood: 'focused' },
    app: { src: 'c-month', x: 655, y: 0, w: 305, h: 345 },
  },
];

/** Back wall with a chaotic cloud of sticky notes behind Grey. */
function NotesWall() {
  const notes = Array.from({ length: 26 }, (_, i) => ({
    x: 40 + (i % 6) * 118 + ((i * 37) % 40) - 20,
    y: -140 + Math.floor(i / 6) * 150 + ((i * 53) % 50) - 25,
    r: ((i * 29) % 22) - 11,
    tone: i % 3,
  }));
  return (
    <g>
      <defs>
        <linearGradient id="tp-wall" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0%" stopColor="#0b0f14" />
          <stop offset="100%" stopColor="#0a1512" />
        </linearGradient>
        <radialGradient id="tp-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.14} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect y={WALL_TOP} width={WORLD_W} height={FLOOR - WALL_TOP} fill="url(#tp-wall)" />
      <ellipse cx={GREEN_X} cy={380} rx={520} ry={620} fill="url(#tp-glow)" />
      {notes.map((n, i) => (
        <g key={i} transform={`rotate(${n.r} ${n.x + 50} ${n.y + 50})`} opacity={0.55}>
          <rect x={n.x} y={n.y} width={100} height={100} rx={6} fill={['#2a323b', '#323a44', '#252c34'][n.tone]} />
          <rect x={n.x + 14} y={n.y + 26} width={64} height={7} rx={3.5} fill="#56616d" />
          <rect x={n.x + 14} y={n.y + 46} width={48} height={7} rx={3.5} fill="#56616d" />
          <rect x={n.x + 14} y={n.y + 66} width={56} height={7} rx={3.5} fill="#56616d" />
        </g>
      ))}
      <rect y={FLOOR} width={WORLD_W} height={900} fill="#05070a" />
      <rect y={FLOOR - 1} width={WORLD_W} height={2} fill="#ffffff" opacity={0.07} />
      <ellipse cx={GREEN_X} cy={FLOOR} rx={420} ry={44} fill={BRAND} opacity={0.12} style={{ filter: 'blur(18px)' }} />
    </g>
  );
}

/** The Flashlight reel's night mountain: a road of stones, lit behind Mint, dark ahead. */
function MountainNight({ light }: { light: { from: { x: number; y: number }; to: { x: number; y: number } } }) {
  const stars = Array.from({ length: 70 }, (_, i) => ({ x: (i * 211) % WORLD_W, y: -760 + ((i * 137) % 900), r: 1.2 + (i % 3) * 0.8, o: 0.15 + ((i * 7) % 10) / 25 }));
  const peak = { x: 1180, y: -470 };
  return (
    <g>
      <defs>
        <radialGradient id="mt-beam" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#fff6e0" stopOpacity={0.5} />
          <stop offset="100%" stopColor="#fff6e0" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="mt-cone" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#fff6e0" stopOpacity={0.35} />
          <stop offset="100%" stopColor="#fff6e0" stopOpacity={0.05} />
        </linearGradient>
      </defs>
      <rect y={WALL_TOP} width={WORLD_W} height={3000} fill="#03050a" />
      {stars.map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#fff" opacity={st.o} />
      ))}
      {/* far range and the mountain the road climbs */}
      <path d={`M 0 300 L 260 40 L 520 220 L 760 -60 L 900 60 L 1500 -200 L 1500 1200 L 0 1200 Z`} fill="#0a1320" />
      <path d={`M -200 1000 C 300 900 700 200 ${peak.x - 90} ${peak.y + 50} Q ${peak.x} ${peak.y - 14} ${peak.x + 90} ${peak.y + 50} C 1400 -200 1500 0 1700 200 L 1700 1400 L -200 1400 Z`} fill="#0e1922" />
      <path d={`M 700 200 C 900 -100 1050 -380 ${peak.x} ${peak.y}`} fill="none" stroke="#9fb8d6" strokeOpacity={0.1} strokeWidth={8} />
      {/* the goal glints far up, too far to see the way */}
      <circle cx={peak.x} cy={peak.y - 10} r={6} fill="#eafff5" style={{ filter: `drop-shadow(0 0 12px ${BRAND})` }} />
      <rect y={FLOOR + 18} width={WORLD_W} height={900} fill="#0b141b" />
      {/* the stones: mint trail behind Mint, the next one lit, the rest lost in the dark */}
      {Array.from({ length: 11 }, (_, i) => {
        const st = MTN.stone(i);
        const trail = i <= 5;
        const next = i === 6;
        return (
          <g key={i} opacity={trail || next ? 1 : 0.12}>
            <rect x={st.x - 42} y={st.y} width={84} height={14} rx={6} fill="#3a4658" />
            {trail ? (
              <>
                <rect x={st.x - 42} y={st.y} width={84} height={5} rx={3} fill={BRAND} opacity={0.9} style={{ filter: `drop-shadow(0 0 10px ${BRAND})` }} />
                <ellipse cx={st.x} cy={st.y + 8} rx={70} ry={16} fill={BRAND} opacity={0.18} style={{ filter: 'blur(8px)' }} />
              </>
            ) : null}
            {next ? <rect x={st.x - 42} y={st.y} width={84} height={4} rx={2} fill="#fff6e0" opacity={0.7} /> : null}
          </g>
        );
      })}
      {/* flashlight beam onto the next stone */}
      <polygon points={`${light.from.x},${light.from.y - 6} ${light.to.x - 70},${light.to.y} ${light.to.x + 70},${light.to.y} ${light.from.x},${light.from.y + 6}`} fill="url(#mt-cone)" style={{ filter: 'blur(6px)' }} />
      <ellipse cx={light.to.x} cy={light.to.y} rx={120} ry={60} fill="url(#mt-beam)" />
      <rect x={light.from.x - 8} y={light.from.y - 26} width={16} height={40} rx={6} fill="#2a3340" stroke="#4a5666" strokeWidth={2} transform={`rotate(-30 ${light.from.x} ${light.from.y})`} />
      <circle cx={light.from.x + 6} cy={light.from.y + 12} r={6} fill="#fff6e0" style={{ filter: "drop-shadow(0 0 8px #fff6e0)" }} />
    </g>
  );
}

/** The Ladder reel's room: Grey's ladder has one perfect rung, Mint's has rough ones up to a lit hatch. */
const LADDER = {
  top: -150,
  rung: (i: number) => FLOOR - 150 * (i + 1),
  grey: 250,
  half: 80,
};
function LadderRoom() {
  const rails = (cx: number, glow: boolean) => (
    <g stroke={glow ? '#9fdcc2' : '#3a4450'} strokeWidth={14} strokeLinecap="round" opacity={glow ? 0.75 : 1}>
      <line x1={cx - LADDER.half} y1={FLOOR} x2={cx - LADDER.half} y2={LADDER.top} />
      <line x1={cx + LADDER.half} y1={FLOOR} x2={cx + LADDER.half} y2={LADDER.top} />
    </g>
  );
  return (
    <g>
      <defs>
        <linearGradient id="tl-beam" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.32} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect y={WALL_TOP} width={WORLD_W} height={FLOOR - WALL_TOP} fill="#0a0d11" />
      {/* ceiling with the open hatch above Mint's ladder */}
      <rect y={WALL_TOP} width={WORLD_W} height={LADDER.top - WALL_TOP} fill="#06080b" />
      <rect y={LADDER.top - 4} width={WORLD_W} height={8} fill="#1b222b" />
      <rect x={GREEN_X - 130} y={LADDER.top - 40} width={260} height={44} fill="#cfffe9" opacity={0.9} style={{ filter: `drop-shadow(0 0 30px ${BRAND})` }} />
      <polygon points={`${GREEN_X - 130},${LADDER.top} ${GREEN_X + 130},${LADDER.top} ${GREEN_X + 330},${FLOOR} ${GREEN_X - 330},${FLOOR}`} fill="url(#tl-beam)" style={{ filter: 'blur(14px)' }} />
      {/* Grey's ladder: one perfect rung, the rest still missing */}
      {rails(LADDER.grey, false)}
      <rect x={LADDER.grey - LADDER.half} y={LADDER.rung(0) - 7} width={LADDER.half * 2} height={14} rx={7} fill="#b7c2cc" />
      {/* Mint's ladder: rough, slightly crooked rungs all the way up */}
      {rails(GREEN_X, true)}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={GREEN_X - LADDER.half} y={LADDER.rung(i) - 7} width={LADDER.half * 2} height={14} rx={7} fill="#c8f5e2" transform={`rotate(${[-4, 3, -2, 5, -3, 2][i]} ${GREEN_X} ${LADDER.rung(i)})`} />
      ))}
      <rect y={FLOOR} width={WORLD_W} height={900} fill="#05070a" />
      <rect y={FLOOR - 1} width={WORLD_W} height={2} fill="#ffffff" opacity={0.07} />
    </g>
  );
}

/** A standing character of a tip story: Grey on the left facing right, Mint on the right facing left. */
function tipCharacter(id: string, a: TipActor, green: boolean, solved?: Pose) {
  const pose = solved ?? TIP_POSES[a.pose];
  const facing: 1 | -1 = ((green ? -1 : 1) * (a.turn ? -1 : 1)) as 1 | -1;
  const x = a.at ?? (green ? GREEN_X : GREY_X + 60);
  const floor = a.stand ?? FLOOR;
  const g = figureGeometry(x, floor, pose, facing);
  const body = <Figure id={id} x={x} floor={floor} pose={pose} facing={facing} {...(green ? MINT : GREY)} eyes="brow" mood={a.mood ?? (green ? 'focused' : 'calm')} />;
  return {
    head: g.head,
    hand: g.armFront.hand,
    node: (
      <g>
        {a.stand === undefined ? <ellipse cx={x} cy={FLOOR + 4} rx={120} ry={13} fill="#000" opacity={0.6} style={{ filter: 'blur(6px)' }} /> : null}
        {green ? <MintGlow power={1.6}>{body}</MintGlow> : body}
        {a.prop === 'rung' ? (
          <rect x={g.armFront.hand.x - 90} y={g.armFront.hand.y - 7} width={180} height={14} rx={7} fill="#b7c2cc" />
        ) : (
          <PropAt prop={a.prop ?? 'none'} at={g.armFront.hand} facing={facing} />
        )}
      </g>
    ),
  };
}

const TIP_PEEK_W = 240;

export function TipStory({ n }: { n: number }) {
  const t = TIP_DAYS.find((d) => d.n === n) ?? TIP_DAYS[0];
  const oy = oyOf('story');
  const pit = t.setting === 'pit' ? pitLayout(t) : null;
  const grey = tipCharacter('tp-grey', pit?.grey ?? t.grey, false, pit?.greyPose);
  const green = tipCharacter('tp-green', pit?.green ?? t.green, true);
  const toScreen = (p: { x: number; y: number }) => ({ x: p.x * S, y: oy + p.y * S });
  const gh = toScreen(grey.head);
  const mh = toScreen(green.head);
  const k = t.app ? TIP_PEEK_W / t.app.w : 1;
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(0 ${oy}) scale(${S})`}>
          {t.setting === 'notes' ? <NotesWall /> : null}
          {t.setting === 'ladder' ? <LadderRoom /> : null}
          {pit ? <PitScene layout={pit} /> : null}
          {t.setting === 'rain' ? <RainMorning grey={t.grey.at ?? GREY_X + 60} hand={green.hand} head={green.head} /> : null}
          {t.setting === 'mountain' ? <MountainNight light={{ from: green.hand, to: MTN.stone(6) }} /> : null}
          {grey.node}
          {green.node}
        </g>
      </svg>
      <AbsoluteFill style={{ background: `linear-gradient(180deg, #03050a 0%, #03050a 13%, rgba(3,5,10,0) ${t.text ? 40 : 22}%)` }} />
      {t.grey.say ? <Bubble at={{ x: gh.x + 30, y: gh.y - 80 - (t.grey.lift ?? 0) }}>{t.grey.say}</Bubble> : null}
      {t.green.say ? (
        <Bubble at={{ x: mh.x - 40, y: mh.y - 80 - (t.green.lift ?? (t.grey.say && Math.abs(gh.y - mh.y) < 70 ? 96 : 0)) }} green>
          {t.green.say}
        </Bubble>
      ) : null}
      <div style={{ position: 'absolute', left: 64, right: 64, top: 290 }}>
        <Kicker left="SMALL STEP" />
        <div style={{ display: t.text ? 'block' : 'none', marginTop: 40, fontFamily: display, fontWeight: 500, fontSize: 72, lineHeight: 1.06, color: '#eef2f7', whiteSpace: 'pre-line' }}>
          {t.text}
          {t.accent ? <span style={{ color: BRAND }}>{`\n${t.accent}`}</span> : null}
        </div>
      </div>
      {/* the real app, small, floating by Mint like one of the text windows */}
      {t.app ? (
        <div
          style={{
            position: 'absolute',
            left: Math.min(1080 - TIP_PEEK_W - 40, mh.x - TIP_PEEK_W / 2),
            top: mh.y - 60 - t.app.h * k,
            width: TIP_PEEK_W,
            height: t.app.h * k,
            overflow: 'hidden',
            borderRadius: 20,
            transform: 'rotate(3deg)',
            border: '1px solid rgba(130,240,190,0.3)',
            boxShadow: `0 24px 50px -20px rgba(0,0,0,0.95), 0 0 34px -10px ${BRAND}`,
            WebkitMaskImage: 'linear-gradient(180deg, #000 78%, transparent 100%)',
            maskImage: 'linear-gradient(180deg, #000 78%, transparent 100%)',
          }}
        >
          <Img src={staticFile(`ui/${t.app.src}.png`)} style={{ position: 'absolute', left: -t.app.x * k, top: -t.app.y * k, width: (UI_W[t.app.src] ?? 970) * k }} />
        </div>
      ) : null}
      {t.note ? (
        <div style={{ position: 'absolute', left: 64, right: 64, top: COMIC_SIZE.story.floorY + 40, fontFamily: display, fontWeight: 500, fontSize: 40, color: 'rgba(238,242,247,0.9)' }}>
          {t.note}
          {t.post ? <div style={{ marginTop: 18, fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.26em', color: '#6d7884' }}>{t.post}</div> : null}
        </div>
      ) : null}
      {t.post && !t.note ? (
        <div style={{ position: 'absolute', left: 64, top: COMIC_SIZE.story.floorY + 50, display: 'inline-flex', alignItems: 'center', gap: 14, padding: '14px 24px', borderRadius: 30, background: 'rgba(130,240,190,0.1)', border: '1px solid rgba(130,240,190,0.35)', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.24em', color: BRAND }}>
          <span style={{ width: 10, height: 10, borderRadius: 5, background: BRAND, boxShadow: `0 0 10px ${BRAND}` }} />
          {t.post}
        </div>
      ) : null}
      <Finish frame={0} />
    </AbsoluteFill>
  );
}

/** Native widths of the app screens in public/ui. */
const UI_W: Record<string, number> = { 'c-deep': 1074, 'c-habit': 1074, 'c-money': 1098, 'c-month': 970, 'c-nutrition': 1074, 'c-progress': 1074, 'c-review': 1074 };
