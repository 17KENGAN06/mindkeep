import { loadFont } from '@remotion/google-fonts/Outfit';
import { Check, Flame, LayoutGrid, ListChecks, MessageCircleQuestion } from 'lucide-react';
import type { ReactNode } from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { COMMIT_DAYS } from './commitDays';
import { Figure, STAND, figureGeometry, type Pose } from './Figure';

// Instagram stories and highlight covers. Screens are real MindKeep screens with sample data
// (public/ui). Stories keep clear of Instagram's own controls: about 250 px on top, 320 px below.
const { fontFamily: font } = loadFont('normal', { weights: ['200', '300', '400'], subsets: ['latin'] });

const BRAND = '#82f0be';
const INK = '#f3f1ec';
const MUTED = '#8f9492';
const LEFT = 90;

function Backdrop({ light = 0.16, x = 50, children }: { light?: number; x?: number; children: ReactNode }) {
  return (
    <AbsoluteFill style={{ background: '#0a0c0c', fontFamily: font, color: INK }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 90% 60% at 50% 40%, #1d1f1e 0%, #111312 55%, #090a0a 100%)' }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 62% 44% at ${x}% -6%, rgba(214,255,238,${light}) 0%, rgba(214,255,238,${light * 0.35}) 45%, transparent 100%)` }} />
      {children}
      <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.2 }}>
        <filter id="grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="4" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
}

function Sign() {
  return (
    <div style={{ position: 'absolute', left: LEFT, top: 1520, display: 'flex', alignItems: 'center', gap: 16 }}>
      <Img src={staticFile('logo.svg')} style={{ width: 44, height: 44, borderRadius: 11 }} />
      <span style={{ fontSize: 28, fontWeight: 300, color: MUTED }}>mindkeep.cloud</span>
    </div>
  );
}

/** Headline on the left edge; `green` is the second, coloured part. */
function Head({ text, green, sub, top = 300, size = 92 }: { text: string; green?: string; sub?: string; top?: number; size?: number }) {
  return (
    <div style={{ position: 'absolute', left: LEFT, right: LEFT, top }}>
      <div style={{ fontSize: size, lineHeight: 1.1, fontWeight: 200, whiteSpace: 'pre-line' }}>{text}</div>
      {green ? <div style={{ fontSize: size, lineHeight: 1.1, fontWeight: 200, color: BRAND, whiteSpace: 'pre-line' }}>{green}</div> : null}
      {sub ? <div style={{ marginTop: 34, fontSize: 38, lineHeight: 1.4, fontWeight: 300, color: MUTED, whiteSpace: 'pre-line' }}>{sub}</div> : null}
    </div>
  );
}

/** A real piece of the app, cut out along its own rounded corners. */
function Shot({ src, top, ratio, radius = 41, height, several }: { src: string; top: number; ratio: number; radius?: number; height?: number; several?: boolean }) {
  const full = 900 * ratio;
  return (
    <div
      style={{
        position: 'absolute',
        left: LEFT,
        top,
        width: 900,
        height: height ?? full,
        overflow: 'hidden',
        borderRadius: radius,
        boxShadow: several ? undefined : '0 50px 90px -40px rgba(0,0,0,0.95)',
        mixBlendMode: several ? 'lighten' : undefined,
        WebkitMaskImage: height ? 'linear-gradient(180deg, #000 78%, transparent 100%)' : undefined,
        maskImage: height ? 'linear-gradient(180deg, #000 78%, transparent 100%)' : undefined,
      }}
    >
      <Img src={staticFile(`ui/${src}.png`)} style={{ display: 'block', width: 900, height: full }} />
    </div>
  );
}

function Rows({ top, rows, size = 72, gap = 30 }: { top: number; rows: ReactNode[]; size?: number; gap?: number }) {
  return (
    <div style={{ position: 'absolute', left: LEFT, right: LEFT, top, fontSize: size, fontWeight: 200, lineHeight: 1.1 }}>
      {rows.map((row, index) => (
        <div key={index} style={{ marginBottom: gap }}>
          {row}
        </div>
      ))}
    </div>
  );
}

const Gone = ({ children }: { children: string }) => (
  <span style={{ color: '#6c7270', textDecoration: 'line-through', textDecorationThickness: 2 }}>{children}</span>
);

function Module({ name, on }: { name: string; on: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 0', borderBottom: '1px solid rgba(255,255,255,0.09)' }}>
      <span style={{ fontSize: 56, fontWeight: 200, color: on ? INK : '#5e6462' }}>{name}</span>
      <span style={{ width: 92, height: 52, borderRadius: 26, background: on ? BRAND : 'rgba(255,255,255,0.1)', position: 'relative' }}>
        <span style={{ position: 'absolute', top: 6, left: on ? 46 : 6, width: 40, height: 40, borderRadius: 20, background: on ? '#07110d' : '#7a807e' }} />
      </span>
    </div>
  );
}

function PlanRow({ name, time, done }: { name: string; time: string; done?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 34 }}>
      <span style={{ width: 54, height: 54, borderRadius: 27, flex: 'none', display: 'grid', placeItems: 'center', border: done ? 'none' : '2px solid #4c5351', background: done ? BRAND : 'transparent' }}>
        {done ? <Check size={34} strokeWidth={2.6} color="#07110d" /> : null}
      </span>
      <span style={{ flex: 1 }}>{name}</span>
      <span style={{ fontSize: 36, fontWeight: 300, color: MUTED }}>{time}</span>
    </div>
  );
}

function Answer({ q, a, note }: { q: string; a: string; note?: string }) {
  return (
    <Backdrop light={0.12}>
      <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 480, fontSize: 48, fontWeight: 300, color: BRAND }}>{q}</div>
      <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 590 }}>
        <div style={{ fontSize: 100, lineHeight: 1.14, fontWeight: 200, whiteSpace: 'pre-line' }}>{a}</div>
        {note ? <div style={{ marginTop: 48, fontSize: 38, lineHeight: 1.5, fontWeight: 300, color: MUTED, whiteSpace: 'pre-line' }}>{note}</div> : null}
      </div>
      <Sign />
    </Backdrop>
  );
}

const SIT: Pose = { ...STAND, lean: 24, head: 34, armBack: [72, -52], armFront: [66, -46], legBack: [128, -100], legFront: [136, -108], plant: 0.75 };

function NoList() {
  const floor = 1380;
  return (
    <Backdrop light={0.05}>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="beam" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#ffe6bd" stopOpacity={0.2} />
            <stop offset="100%" stopColor="#ffe6bd" stopOpacity={0} />
          </linearGradient>
          <filter id="soft" x="-40%" width="180%">
            <feGaussianBlur stdDeviation="26" />
          </filter>
        </defs>
        <polygon points={`660,640 820,640 1060,${floor} 420,${floor}`} fill="url(#beam)" filter="url(#soft)" />
        <rect y={floor} width={1080} height={2} fill="#fff" opacity={0.08} />
        <ellipse cx={740} cy={floor + 6} rx={190} ry={16} fill="#000" opacity={0.7} style={{ filter: 'blur(6px)' }} />
        <g transform={`translate(740 ${floor}) scale(1.25) translate(-740 ${-floor})`}>
          <Figure id="s" x={740} floor={floor} pose={SIT} facing={-1} color="#a5abac" light="#eceeed" dark="#555b5c" />
        </g>
      </svg>
      <Head text={"He isn't lazy."} green={'He woke up\nwithout a list.'} />
      <Sign />
    </Backdrop>
  );
}

function Cover({ children }: { children: ReactNode }) {
  return (
    <AbsoluteFill style={{ background: '#16241f', alignItems: 'center', justifyContent: 'center' }}>
      <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 34%, #2a4439 0%, #1a2b25 46%, #13201b 100%)' }} />
      <div style={{ position: 'relative', color: BRAND, display: 'grid' }}>{children}</div>
    </AbsoluteFill>
  );
}
const ICON = { size: 440, strokeWidth: 1.25 } as const;

function Leaf() {
  return (
    <svg width={440} height={440} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2.6c0 0-6.4 4.3-6.4 11.7 0 4.3 2.8 7.1 6.4 7.1s6.4-2.8 6.4-7.1C18.4 6.9 12 2.6 12 2.6Z" />
      <path d="M12 7.6v9.6" />
    </svg>
  );
}

export type StoryItem = { folder: string; file: string; square?: boolean; width?: number; height?: number; node: ReactNode };

export const STORIES: StoryItem[] = [
  // ---- 1. Start
  { folder: '1-start', file: '0-cover', square: true, node: <Cover><Leaf /></Cover> },
  {
    folder: '1-start', file: '1', node: (
      <Backdrop>
        <Head text="Six apps." green="One life." />
        <Rows top={620} size={64} gap={34} rows={['To-do list', 'Notes', 'Flashcards', 'Calorie counter', 'Habit tracker', 'Budget sheet'].map((x) => <Gone key={x}>{x}</Gone>)} />
        <Sign />
      </Backdrop>
    ),
  },
  { folder: '1-start', file: '2', node: <Backdrop><Head text="So I put the day" green="on one screen." /><Shot src="c-progress" top={700} ratio={714 / 1074} /><Sign /></Backdrop> },
  {
    folder: '1-start', file: '3', node: (
      <Backdrop>
        <Head text={"Don't need it?"} green="Switch it off." />
        <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 640 }}>
          <Module name="Tasks" on />
          <Module name="Review" on />
          <Module name="Habits" on />
          <Module name="Notes" on={false} />
          <Module name="Nutrition" on={false} />
          <Module name="Budget" on={false} />
        </div>
        <Sign />
      </Backdrop>
    ),
  },
  { folder: '1-start', file: '4', node: <Backdrop><Head text="Start free." green="No card." sub={'Link in bio.\nIt opens right in your browser.'} top={560} size={120} /><Sign /></Backdrop> },

  // ---- 2. Plan
  { folder: '2-plan', file: '0-cover', square: true, node: <Cover><ListChecks {...ICON} /></Cover> },
  {
    folder: '2-plan', file: '1', node: (
      <Backdrop>
        <Head text="Tonight:" green="write four things." sub="Not twelve." />
        <Rows top={760} size={64} gap={58} rows={[<PlanRow key="1" name="Workout" time="45 min" />, <PlanRow key="2" name="Deep work" time="90 min" />, <PlanRow key="3" name="Walk" time="30 min" />, <PlanRow key="4" name="Read" time="30 min" />]} />
        <Sign />
      </Backdrop>
    ),
  },
  { folder: '2-plan', file: '2', node: <Backdrop><Head text="Too big to start?" green="Cut it into parts." sub={'Two of three is already\na different evening.'} /><Shot src="c-deep" top={860} ratio={420 / 1074} /><Sign /></Backdrop> },
  {
    folder: '2-plan', file: '3', node: (
      <Backdrop>
        <Head text="Tomorrow:" green="top one first." sub="Before the phone." />
        <Rows top={760} size={64} gap={58} rows={[<PlanRow key="1" name="Workout" time="done" done />, <PlanRow key="2" name="Deep work" time="90 min" />, <PlanRow key="3" name="Walk" time="30 min" />, <PlanRow key="4" name="Read" time="30 min" />]} />
        <Sign />
      </Backdrop>
    ),
  },
  { folder: '2-plan', file: '4', node: <Backdrop><Head text="Then look" green="at the whole month." /><Shot src="c-month" top={600} ratio={1380 / 970} radius={30} height={860} several /><Sign /></Backdrop> },

  // ---- 3. Discipline
  { folder: '3-discipline', file: '0-cover', square: true, node: <Cover><Flame {...ICON} /></Cover> },
  { folder: '3-discipline', file: '1', node: <Backdrop><Head text={'Motivation\nshows up late.'} green={'Start\nwithout it.'} top={520} size={128} /><Sign /></Backdrop> },
  { folder: '3-discipline', file: '2', node: <NoList /> },
  { folder: '3-discipline', file: '3', node: <Backdrop><Head text="Missed the 4th." green="Back on the 5th." /><Shot src="c-habit" top={600} ratio={1242 / 1074} height={850} /><Sign /></Backdrop> },

  // ---- 4. Features
  { folder: '4-features', file: '0-cover', square: true, node: <Cover><LayoutGrid {...ICON} /></Cover> },
  { folder: '4-features', file: '1-tasks', node: <Backdrop><Head text="Tasks" sub={'Every task has a time.\nBig ones split into parts.'} /><Shot src="c-deep" top={760} ratio={420 / 1074} /><Sign /></Backdrop> },
  { folder: '4-features', file: '2-review', node: <Backdrop><Head text="Review" green="Day 3. Day 7. Day 30." sub="Learn it once. It comes back on its own." /><Shot src="c-review" top={690} ratio={951 / 1074} height={790} /><Sign /></Backdrop> },
  { folder: '4-features', file: '3-habits', node: <Backdrop><Head text="Habits" sub="One square a day." /><Shot src="c-habit" top={560} ratio={1242 / 1074} height={880} /><Sign /></Backdrop> },
  { folder: '4-features', file: '4-nutrition', node: <Backdrop><Head text="Nutrition" sub="Meals, water, weight." /><Shot src="c-nutrition" top={540} ratio={1521 / 1074} height={940} /><Sign /></Backdrop> },
  { folder: '4-features', file: '5-budget', node: <Backdrop><Head text="Budget" sub="What came in. What went out." /><Shot src="c-money" top={560} ratio={1284 / 1098} radius={42} height={900} several /><Sign /></Backdrop> },

  // ---- 5. Q&A
  { folder: '5-qa', file: '0-cover', square: true, node: <Cover><MessageCircleQuestion {...ICON} /></Cover> },
  { folder: '5-qa', file: '1', node: <Answer q="Is it free?" a={'Yes, with limits.'} note={'45 tasks a month, 3 habits, 20 notes,\n20 study materials, 7 days of meals.\nNo card needed.'} /> },
  { folder: '5-qa', file: '2', node: <Answer q="What do I pay for?" a={'Plus: no limits.\nPro: plus photos.'} note={'On Pro a photo of your plate fills in the meal,\nand a photo of a receipt fills in the expense.\nPrices are on the website.'} /> },
  { folder: '5-qa', file: '3', node: <Answer q="Where does it work?" a={'In your browser.\nPhone or laptop.'} note={'One account, same data everywhere.'} /> },
  { folder: '5-qa', file: '4', node: <Answer q="Which languages?" a={'English, German,\nSpanish, French,\nItalian, Polish,\nFinnish, Ukrainian,\nRussian'} /> },
  { folder: '5-qa', file: '5', node: <Answer q="Can I delete everything?" a={'Yes.\nIn your account.'} note={'The account goes, and your data with it.'} /> },

  // ---- 6. Release (Friday 27 November 2026, 14:00 Helsinki)
  { folder: '6-release', file: '1', node: <ReleasePoster /> },
];

/** Launch poster in one story: a huge day and time, the stores, and room for the countdown sticker. */
function ReleasePoster() {
  return (
    <Backdrop light={0.22}>
      <div style={{ position: 'absolute', left: LEFT, top: 290, fontSize: 30, fontWeight: 300, letterSpacing: '0.32em', color: BRAND }}>
        MINDKEEP · iPHONE & ANDROID
      </div>
      <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 350, fontSize: 108, lineHeight: 1.08, fontWeight: 200 }}>
        The apps
        <div style={{ color: BRAND }}>are ready.</div>
      </div>
      <div style={{ position: 'absolute', left: LEFT, top: 690, fontSize: 30, fontWeight: 300, letterSpacing: '0.32em', color: MUTED }}>RELEASE</div>
      <div style={{ position: 'absolute', left: LEFT - 8, top: 740, fontSize: 190, lineHeight: 1, fontWeight: 200, letterSpacing: '-0.035em' }}>Friday</div>
      <div style={{ position: 'absolute', left: LEFT - 14, top: 910, fontSize: 320, lineHeight: 1, fontWeight: 200, letterSpacing: '-0.05em', color: BRAND, textShadow: '0 0 90px rgba(130,240,190,0.35)' }}>
        14:00
      </div>
      <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 1280, display: 'flex', alignItems: 'center', gap: 28, fontSize: 36, fontWeight: 300, color: MUTED }}>
        <span style={{ flex: 1, height: 2, background: 'linear-gradient(90deg, rgba(130,240,190,0.6), rgba(130,240,190,0))' }} />
        <span>November 27 · Helsinki</span>
      </div>
      <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 1360, fontSize: 48, fontWeight: 200 }}>
        App Store <span style={{ color: MUTED }}>·</span> Google Play
      </div>
      <Sign />
    </Backdrop>
  );
}


// ------------------------------------------------------------------ First post: a carousel, 1080×1350
const ALL_DAYS = Array.from({ length: 124 }, (_, i) => new Date(Date.UTC(2026, 6, 22 + i)).toISOString().slice(0, 10));
const WORKED = new Set(COMMIT_DAYS);

/** One square per day since the first commit; green when there was a commit. */
function Days({ top, days, perRow, gap }: { top: number; days: string[]; perRow: number; gap: number }) {
  const size = (900 - gap * (perRow - 1)) / perRow;
  return (
    <div style={{ position: 'absolute', left: LEFT, top, width: 900, display: 'flex', flexWrap: 'wrap', gap }}>
      {days.map((day) => (
        <span key={day} style={{ width: size, height: size, borderRadius: size * 0.24, background: WORKED.has(day) ? BRAND : 'rgba(255,255,255,0.075)' }} />
      ))}
    </div>
  );
}

function Page({ n, of = 6, light = 0.13, children }: { n: number; of?: number; light?: number; children: ReactNode }) {
  return (
    <Backdrop light={light}>
      {children}
      <div style={{ position: 'absolute', left: LEFT, right: LEFT, bottom: 80, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 28, fontWeight: 300, color: MUTED }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Img src={staticFile('logo.svg')} style={{ width: 44, height: 44, borderRadius: 11 }} />
          MindKeep
        </span>
        <span>{n} / {of}</span>
      </div>
    </Backdrop>
  );
}

const Between = ({ top, from, to }: { top: number; from: string; to: string }) => (
  <div style={{ position: 'absolute', left: LEFT, right: LEFT, top, display: 'flex', justifyContent: 'space-between', fontSize: 30, fontWeight: 300, color: MUTED }}>
    <span>{from}</span>
    <span>{to}</span>
  </div>
);

function Dated({ date, what }: { date: string; what: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline' }}>
      <span style={{ width: 230, fontSize: 36, fontWeight: 300, color: MUTED }}>{date}</span>
      <span>{what}</span>
    </div>
  );
}

const post = (file: string, node: ReactNode): StoryItem => ({ folder: 'first-post', file, height: 1350, node });
STORIES.push(
  post('1', <Page n={1}><Head text={'July 22,\n1:05 AM.'} green="First commit." top={400} size={150} /></Page>),
  post('2', <Page n={2}><Head text="It did one thing." green={'Day 3.\nDay 7.\nDay 30.'} sub={'Learn something, then see it again\nbefore it slips. Nothing else.'} top={240} size={122} /></Page>),
  post('3', (
    <Page n={3}>
      <Head text="Then 43 days" green="without a commit." top={180} size={104} />
      <Days top={510} days={ALL_DAYS.slice(0, 50)} perRow={10} gap={16} />
      <Between top={990} from="July 22" to="September 9" />
      <div style={{ position: 'absolute', left: LEFT, top: 1084, fontSize: 38, fontWeight: 300, color: MUTED }}>Green: a day I saved new code.</div>
    </Page>
  )),
  post('4', (
    <Page n={4}>
      <Head text="September 9." green="I opened it again." top={180} size={104} />
      <Rows top={560} size={62} gap={44} rows={[<Dated key="1" date="Sep 9" what="Tasks, budget" />, <Dated key="2" date="Sep 12" what="Notes" />, <Dated key="3" date="Sep 15" what="Calories" />, <Dated key="4" date="Sep 23" what="Habits" />]} />
    </Page>
  )),
  post('5', (
    <Page n={5}>
      <Head text="Not every day." green={`${COMMIT_DAYS.length} out of ${ALL_DAYS.length}.`} top={160} size={104} />
      <Days top={460} days={ALL_DAYS} perRow={16} gap={12} />
      <Between top={956} from="July 22" to="November 22" />
      <div style={{ position: 'absolute', left: LEFT, top: 1060, fontSize: 38, fontWeight: 300, color: MUTED }}>Green: a day I saved new code.</div>
    </Page>
  )),
  post('6', (
    <Page n={6}>
      <Head text="Today it's" green="MindKeep." sub="Free to start. mindkeep.cloud" top={110} size={122} />
      <Shot src="c-progress" top={540} ratio={714 / 1074} />
    </Page>
  )),
);

// ------------------------------------------------------------------ Welcome post: a carousel, 1080×1350
const FLOOR = 1150;
const GREY = { color: '#b0b6b7', light: '#f4f6f5', dark: '#5f6566' };
const NIGHT = { color: '#8f9fb2', light: '#d8e7fb', dark: '#46525f' };
const GREEN = { color: BRAND, light: '#effff7', dark: '#2f8f65' };
type Actor = { x: number; pose: Pose; facing: 1 | -1; green?: boolean; phone?: boolean; beam?: number };

function Scene({ actors, lamp }: { actors: Actor[]; lamp?: { x: number; y: number } }) {
  return (
    <svg width={1080} height={1350} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        {(['warm', 'cool'] as const).map((id) => (
          <linearGradient key={id} id={id} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={id === 'warm' ? '#ffe6bd' : '#d6ffee'} stopOpacity={0.26} />
            <stop offset="100%" stopColor={id === 'warm' ? '#ffe6bd' : '#d6ffee'} stopOpacity={0} />
          </linearGradient>
        ))}
        <linearGradient id="shade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#4a4f52" />
          <stop offset="45%" stopColor="#2a2e30" />
          <stop offset="100%" stopColor="#151819" />
        </linearGradient>
        <linearGradient id="mirror" x1="0" x2="0" y1={FLOOR} y2={FLOOR + 170} gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff" stopOpacity={0.22} />
          <stop offset="100%" stopColor="#fff" stopOpacity={0} />
        </linearGradient>
        <mask id="mirrored">
          <rect y={FLOOR} width={1080} height={200} fill="url(#mirror)" />
        </mask>
        <filter id="haze" x="-40%" width="180%">
          <feGaussianBlur stdDeviation="22" />
        </filter>
      </defs>
      {actors.filter((a) => a.beam !== 0).map((a) => {
        const top = lamp ? lamp.y : (a.beam ?? 380);
        return <polygon key={a.x} points={`${a.x - 66},${top} ${a.x + 66},${top} ${a.x + 290},${FLOOR + 20} ${a.x - 290},${FLOOR + 20}`} fill={`url(#${a.green ? 'cool' : 'warm'})`} filter="url(#haze)" />;
      })}
      <rect y={FLOOR} width={1080} height={2} fill="#fff" opacity={0.08} />
      {lamp ? (
        <g>
          <line x1={lamp.x} y1={0} x2={lamp.x} y2={lamp.y - 70} stroke="#3c4042" strokeWidth={2.5} />
          <path d={`M${lamp.x - 96},${lamp.y} C${lamp.x - 96},${lamp.y - 54} ${lamp.x - 50},${lamp.y - 70} ${lamp.x},${lamp.y - 70} C${lamp.x + 50},${lamp.y - 70} ${lamp.x + 96},${lamp.y - 54} ${lamp.x + 96},${lamp.y} Z`} fill="url(#shade)" />
          <ellipse cx={lamp.x} cy={lamp.y} rx={96} ry={13} fill="#d6ffee" />
        </g>
      ) : null}
      {[true, false].map((mirror) => (
        <g key={String(mirror)} mask={mirror ? 'url(#mirrored)' : undefined}>
          <g transform={mirror ? `translate(0 ${2 * FLOOR}) scale(1 -1)` : undefined}>
            {actors.map((a) => {
              const g = figureGeometry(a.x, FLOOR, a.pose, a.facing);
              const hand = { x: (g.armBack.hand.x + g.armFront.hand.x) / 2, y: (g.armBack.hand.y + g.armFront.hand.y) / 2 };
              return (
                <g key={a.x}>
                  {mirror || !a.phone ? null : <circle cx={hand.x + 20} cy={hand.y - 50} r={a.beam === 0 ? 220 : 120} fill="#7fb6ff" opacity={a.beam === 0 ? 0.32 : 0.16} style={{ filter: `blur(${a.beam === 0 ? 70 : 30}px)` }} />}
                  {mirror ? null : <ellipse cx={a.x} cy={FLOOR + 4} rx={120} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(5px)' }} />}
                  <Figure id={`w${a.x}${mirror ? 'm' : ''}`} x={a.x} floor={FLOOR} pose={a.pose} facing={a.facing} {...(a.green ? GREEN : a.beam === 0 ? NIGHT : GREY)} glow={a.green && !mirror ? 0.8 : 0}>
                    {a.phone ? (
                      <g transform={`rotate(${a.facing * -35} ${hand.x} ${hand.y})`}>
                        <rect x={hand.x - 18} y={hand.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
                        <rect x={hand.x - 13} y={hand.y - 28} width={26} height={50} rx={5} fill="#8ec5ff" opacity={0.9} />
                      </g>
                    ) : null}
                  </Figure>
                </g>
              );
            })}
          </g>
        </g>
      ))}
    </svg>
  );
}

const WAVE: Pose = { ...STAND, head: -4, armFront: [128, 34], armBack: [4, 10] };
const SCROLL: Pose = { ...SIT, lean: 16, head: 30, armBack: [46, 62], armFront: [40, 70] };
const REST: Pose = { ...STAND, armFront: [2, 12], armBack: [-8, 14] };
const SLOUCH: Pose = { ...STAND, lean: 8, head: 16, armFront: [6, 8], armBack: [-2, 8] };
const GIVE: Pose = { ...STAND, lean: 18, head: 2, armFront: [44, 6], armBack: [2, 12], legBack: [-16, 0], legFront: [12, -4] };
const TAKE: Pose = { ...SIT, lean: 8, head: -14, armFront: [111, 6], armBack: [30, 10] };

const welcome = (file: string, node: ReactNode): StoryItem => ({ folder: 'welcome-post', file, height: 1350, node });
STORIES.push(
  welcome('1', (
    <Page n={1} of={5} light={0.02}>
      <Scene actors={[{ x: 534, pose: SCROLL, facing: -1, phone: true, beam: 0 }]} />
      <div style={{ position: 'absolute', left: 0, width: 1080, top: 96, textAlign: 'center', fontSize: 400, lineHeight: 1, fontWeight: 200, letterSpacing: '-0.03em' }}>11:47</div>
      <div style={{ position: 'absolute', left: 0, width: 1080, top: 540, textAlign: 'center', fontSize: 66, fontWeight: 200 }}>
        You said you'd start <span style={{ color: BRAND }}>at nine.</span>
      </div>
    </Page>
  )),
  welcome('2', <Page n={2} of={5} light={0.03}><Scene actors={[{ x: 840, pose: WAVE, facing: -1, green: true }]} lamp={{ x: 840, y: 330 }} /><Head text="Hi." green={'This is\nMindKeep.'} sub={'We know that hour.'} top={400} size={116} /></Page>),
  welcome('3', <Page n={3} of={5}><Head text={'You do the\nthinking.'} green={'It does the\nremembering.'} sub={'Mind. Keep.'} top={340} size={124} /></Page>),
  welcome('4', <Page n={4} of={5} light={0.05}><Scene actors={[{ x: 270, pose: SLOUCH, facing: 1, beam: 430 }, { x: 810, pose: REST, facing: -1, green: true, beam: 430 }]} /><Head text="Meet these two." sub={"You've probably been both this week."} top={140} size={104} /></Page>),
  welcome('5', <Page n={5} of={5} light={0.05}><Scene actors={[{ x: 400, pose: TAKE, facing: 1, beam: 560 }, { x: 750, pose: GIVE, facing: -1, green: true, beam: 470 }]} /><Head text="Glad you're here." sub={'Say hi and tell us where you’re from.'} top={140} size={104} /></Page>),
);

// ------------------------------------------------------------------ Google Play: 8 screenshots 1080×1920 + feature graphic 1024×500
// Real Android screens (public/play, 720×1600) in a soft frame. The phone's own status bar is
// painted over with a clean one (9:41, full signal), so the header keeps its real top margin;
// the bottom fades out so the phone seems to continue below the image.
const PHONE_W = 860;
const PHONE_SCALE = PHONE_W / 720;
const STATUS_H = 50; // in screenshot pixels; the system icons end at 34, the app header starts at 69

function StatusBar() {
  const ink = '#f5f7f6';
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: STATUS_H * PHONE_SCALE,
        background: 'rgb(9,12,14)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 46px 0 52px',
        fontFamily: font,
        fontSize: 28,
        fontWeight: 400,
        color: ink,
      }}
    >
      <span>9:41</span>
      <svg width={98} height={26} viewBox="0 0 98 26" fill={ink}>
        <path d="M13 24 2 10a17 17 0 0 1 22 0Z" />
        <path d="M30 24 52 2v22Z" />
        <rect x={62} y={4} width={32} height={18} rx={4} fill="none" stroke={ink} strokeWidth={2} opacity={0.6} />
        <rect x={65} y={7} width={26} height={12} rx={2} />
        <rect x={95} y={10} width={3} height={6} rx={1} opacity={0.6} />
      </svg>
    </div>
  );
}

function PlayShot({ src, cropTop = 0, top = 640, cropBottom }: { src: string; cropTop?: number; top?: number; cropBottom?: number }) {
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 560px 520px at 50% ${top + 420}px, rgba(130,240,190,0.16) 0%, transparent 100%)` }} />
      <div
        style={{
          position: 'absolute',
          left: (1080 - PHONE_W) / 2,
          top,
          width: PHONE_W,
          height: cropBottom ? (cropBottom - cropTop) * PHONE_SCALE : 1920 - top + 40,
          overflow: 'hidden',
          borderRadius: 56,
          border: '1px solid rgba(255,255,255,0.09)',
          boxShadow: '0 60px 120px -40px rgba(0,0,0,0.95), 0 0 0 10px rgba(255,255,255,0.025)',
          WebkitMaskImage: cropBottom ? undefined : 'linear-gradient(180deg, #000 72%, transparent 98%)',
          maskImage: cropBottom ? undefined : 'linear-gradient(180deg, #000 72%, transparent 98%)',
        }}
      >
        <Img src={staticFile(`play/${src}.png`)} style={{ display: 'block', width: PHONE_W, marginTop: -cropTop * PHONE_SCALE }} />
        {cropTop === 0 ? <StatusBar /> : null}
      </div>
    </>
  );
}

function PlayCard({ text, green, sub, src, cropTop, cropBottom }: { text: string; green: string; sub: string; src: string; cropTop?: number; cropBottom?: number }) {
  return (
    <Backdrop light={0.18}>
      <div style={{ position: 'absolute', left: LEFT, top: 150, fontSize: 28, fontWeight: 300, letterSpacing: '0.32em', color: BRAND }}>MINDKEEP</div>
      <Head text={text} green={green} sub={sub} top={205} size={92} />
      <PlayShot src={src} cropTop={cropTop} cropBottom={cropBottom} />
    </Backdrop>
  );
}

function FeatureGraphic() {
  return (
    <AbsoluteFill style={{ background: '#0a0c0c', fontFamily: font, color: INK }}>
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 90% at 78% 50%, rgba(130,240,190,0.22) 0%, rgba(130,240,190,0.05) 45%, transparent 75%), radial-gradient(ellipse 90% 70% at 30% 0%, #1d1f1e 0%, #0d0f0e 70%)' }} />
      <div style={{ position: 'absolute', left: 72, top: 110, fontSize: 22, fontWeight: 300, letterSpacing: '0.34em', color: BRAND }}>MINDKEEP</div>
      <div style={{ position: 'absolute', left: 68, top: 150, fontSize: 84, lineHeight: 1.08, fontWeight: 200, letterSpacing: '-0.02em' }}>
        Plan the day.
        <div style={{ color: BRAND }}>Keep the habit.</div>
      </div>
      <div style={{ position: 'absolute', left: 72, top: 372, fontSize: 26, fontWeight: 300, color: MUTED }}>Tasks · Reviews · Habits · Food · Money</div>
      <div style={{ position: 'absolute', right: 120, top: 130, width: 240, height: 240 }}>
        <Img src={staticFile('logo.svg')} style={{ width: 240, height: 240, borderRadius: 58, boxShadow: '0 0 0 1px rgba(130,240,190,0.25), 0 30px 110px -10px rgba(130,240,190,0.5)' }} />
      </div>
    </AbsoluteFill>
  );
}

const play = (file: string, node: ReactNode): StoryItem => ({ folder: 'play', file, node });
STORIES.push(
  play('01', <PlayCard text="Your whole day" green="on one screen." sub="Tasks, reviews, habits and calories at a glance." src="01-home" />),
  play('02', <PlayCard text="Every task" green="has a time." sub="See the shape of your day before it starts." src="02-tasks" />),
  play('03', <PlayCard text="Learn it once." green="Day 3. Day 7. Day 30." sub="Reviews come back on their own." src="03-review" />),
  play('04', <PlayCard text="One square" green="a day." sub="Miss one, come back the next." src="04-habits" />),
  play('05', <PlayCard text="Calories," green="without the fuss." sub="Meals, macros, water and steps." src="05-nutrition" />),
  play('06', <PlayCard text="Money in" green="every currency." sub="Income and spending, each counted on its own." src="06-budget" />),
  play('07', <PlayCard text="Notes" green="next to your plans." sub="Ideas and lists, always at hand." src="07-notes" />),
  play('08', <PlayCard text="Add anything" green="in two taps." sub="A task, a meal, a note or an expense." src="08-add" cropTop={560} cropBottom={1505} />),
  { folder: 'play', file: 'feature-graphic', width: 1024, height: 500, node: <FeatureGraphic /> },
);

// ------------------------------------------------------------------ App Store: 8 screenshots 1320×2868 (6.9")
// Same cards as Google Play, built for the taller iPhone canvas. Real iPhone screens (public/appstore,
// 923×2000); the iOS status bar (time, battery) is painted over with a clean 9:41 one.
const AS_W = 1320;
const AS_H = 2868;
const AS_LEFT = 110;
const AS_PHONE_W = 1060;
const AS_SCALE = AS_PHONE_W / 923;
const AS_STATUS_H = 112; // in screenshot pixels; the iOS status bar ends near 100, the app header starts at 125

function IosStatusBar() {
  const ink = '#f5f7f6';
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: AS_STATUS_H * AS_SCALE,
        background: 'rgb(9,12,14)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 92px 0 118px',
        fontFamily: font,
        fontSize: 44,
        fontWeight: 400,
        color: ink,
      }}
    >
      <span>9:41</span>
      <svg width={150} height={30} viewBox="0 0 150 30" fill={ink}>
        <rect x={0} y={19} width={7} height={9} rx={2} />
        <rect x={11} y={14} width={7} height={14} rx={2} />
        <rect x={22} y={8} width={7} height={20} rx={2} />
        <rect x={33} y={2} width={7} height={26} rx={2} />
        <path d="M68 27.5 61.5 21a9.2 9.2 0 0 1 13 0Z" />
        <path d="M57.5 17a14.8 14.8 0 0 1 21 0l-2.8 2.8a10.8 10.8 0 0 0-15.4 0Z" />
        <path d="M53.5 13a20.5 20.5 0 0 1 29 0l-2.8 2.8a16.5 16.5 0 0 0-23.4 0Z" />
        <rect x={94} y={3} width={48} height={24} rx={7} fill="none" stroke={ink} strokeWidth={2} opacity={0.45} />
        <rect x={98} y={7} width={40} height={16} rx={4} />
        <rect x={144} y={11} width={3.5} height={8} rx={1.5} opacity={0.45} />
      </svg>
    </div>
  );
}

function AppStoreShot({ src, top, cropTop = 0, cropBottom }: { src: string; top: number; cropTop?: number; cropBottom?: number }) {
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 700px 700px at 50% ${top + 560}px, rgba(130,240,190,0.15) 0%, transparent 100%)` }} />
      <div
        style={{
          position: 'absolute',
          left: (AS_W - AS_PHONE_W) / 2,
          top,
          width: AS_PHONE_W,
          height: cropBottom ? (cropBottom - cropTop) * AS_SCALE : AS_H - top + 60,
          overflow: 'hidden',
          borderRadius: 72,
          border: '1px solid rgba(255,255,255,0.09)',
          boxShadow: '0 80px 150px -50px rgba(0,0,0,0.95), 0 0 0 12px rgba(255,255,255,0.025)',
          WebkitMaskImage: cropBottom ? undefined : 'linear-gradient(180deg, #000 76%, transparent 98%)',
          maskImage: cropBottom ? undefined : 'linear-gradient(180deg, #000 76%, transparent 98%)',
        }}
      >
        <Img src={staticFile(`appstore/${src}.webp`)} style={{ display: 'block', width: AS_PHONE_W, marginTop: -cropTop * AS_SCALE }} />
        {cropTop === 0 ? <IosStatusBar /> : null}
      </div>
    </>
  );
}

function AppStoreCard({ text, green, sub, src, cropTop, cropBottom }: { text: string; green: string; sub: string; src: string; cropTop?: number; cropBottom?: number }) {
  return (
    <Backdrop light={0.18}>
      <div style={{ position: 'absolute', left: AS_LEFT, top: 200, fontSize: 34, fontWeight: 300, letterSpacing: '0.32em', color: BRAND }}>MINDKEEP</div>
      <div style={{ position: 'absolute', left: AS_LEFT, right: AS_LEFT, top: 268 }}>
        <div style={{ fontSize: 112, lineHeight: 1.1, fontWeight: 200 }}>{text}</div>
        <div style={{ fontSize: 112, lineHeight: 1.1, fontWeight: 200, color: BRAND }}>{green}</div>
        <div style={{ marginTop: 40, fontSize: 46, lineHeight: 1.4, fontWeight: 300, color: MUTED }}>{sub}</div>
      </div>
      <AppStoreShot src={src} top={cropTop ? 800 : 820} cropTop={cropTop} cropBottom={cropBottom} />
    </Backdrop>
  );
}

const appStore = (file: string, node: ReactNode): StoryItem => ({ folder: 'appstore', file, width: AS_W, height: AS_H, node });
STORIES.push(
  appStore('01', <AppStoreCard text="Your whole day" green="on one screen." sub="Tasks, reviews, habits and calories at a glance." src="01-home" />),
  appStore('02', <AppStoreCard text="Every task" green="has a time." sub="See the shape of your day before it starts." src="02-tasks" />),
  appStore('03', <AppStoreCard text="Learn it once." green="Day 3. Day 7. Day 30." sub="Reviews come back on their own." src="03-review" />),
  appStore('04', <AppStoreCard text="One square" green="a day." sub="Miss one, come back the next." src="04-habits" />),
  appStore('05', <AppStoreCard text="Calories," green="without the fuss." sub="Meals, macros, water and steps." src="05-nutrition" />),
  appStore('06', <AppStoreCard text="Money in" green="every currency." sub="Income and spending, each counted on its own." src="06-budget" />),
  appStore('07', <AppStoreCard text="Notes" green="next to your plans." sub="Ideas and lists, always at hand." src="07-notes" />),
  appStore('08', <AppStoreCard text="Add anything" green="in two taps." sub="A task, a meal, a note or an expense." src="08-add" cropTop={358} cropBottom={1990} />),
);

export function Story({ index }: { index: number; folder: string; file: string }) {
  return <>{STORIES[index]!.node}</>;
}

// ------------------------------------------------------------------ Review post (3 / 7 / 30): a carousel, 1080×1350
const ALARM_PINK = '#ff9aa6';
const THINK: Pose = { ...STAND, lean: 3, head: 10, armBack: [8, 14], armFront: [112, 78] };
const READ: Pose = { ...STAND, lean: 4, head: 20, armBack: [36, 78], armFront: [34, 82] };
const KNOW: Pose = { ...STAND, head: -8, armBack: [8, 12], armFront: [168, -6] };

/** An open book in the hands of a figure in the READ pose. */
function Book({ x, facing }: { x: number; facing: 1 | -1 }) {
  const g = figureGeometry(x, FLOOR, READ, facing);
  const at = { x: (g.armBack.hand.x + g.armFront.hand.x) / 2, y: g.armBack.hand.y - 6 };
  const s = -facing;
  return (
    <svg width={1080} height={1350} style={{ position: 'absolute', inset: 0 }}>
      <path d={`M${at.x},${at.y} L${at.x - 62 * s},${at.y - 34} L${at.x - 62 * s},${at.y + 18} L${at.x},${at.y + 52} Z`} fill="#f3f1ec" />
      <path d={`M${at.x},${at.y} L${at.x + 54 * s},${at.y - 40} L${at.x + 54 * s},${at.y + 12} L${at.x},${at.y + 52} Z`} fill="#d9d6ce" />
    </svg>
  );
}

/** Memory over 30 days: one fading curve, or the same curve topped up on day 3, 7 and 30. */
function MemoryCurve({ reviews, top = 470 }: { reviews: boolean; top?: number }) {
  const W = 560;
  const H = 230;
  const left = LEFT;
  const xAt = (d: number) => left + (W * Math.sqrt(d / 30));
  const pts: string[] = [];
  const keep = [2.4, 7, 20, 90];
  const marks = [0, 3, 7, 30];
  for (let d = 0; d <= 30; d += 0.25) {
    let k = 0;
    for (let i = 1; i < marks.length; i++) if (reviews && d >= marks[i]!) k = i;
    const since = d - marks[k]!;
    const v = 0.1 + 0.9 * Math.exp(-since / (reviews ? keep[k]! : 2.4));
    pts.push(`${xAt(d).toFixed(1)},${(top + H - H * v).toFixed(1)}`);
  }
  const color = reviews ? BRAND : ALARM_PINK;
  return (
    <svg width={1080} height={1350} style={{ position: 'absolute', inset: 0 }}>
      <line x1={left} x2={left + W} y1={top + H} y2={top + H} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={2} />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${color}88)` }} />
      {marks.map((d) => (
        <g key={d}>
          <circle cx={xAt(d)} cy={top + H} r={d === 0 || reviews ? 9 : 6} fill={d === 0 ? INK : reviews ? BRAND : '#3a3f3e'} />
          <text x={xAt(d)} y={top + H + 46} textAnchor="middle" fontFamily={font} fontSize={30} fontWeight={300} fill={d > 0 && reviews ? BRAND : MUTED}>
            {d === 0 ? 'Day 1' : d}
          </text>
        </g>
      ))}
    </svg>
  );
}

const repeat = (file: string, node: ReactNode): StoryItem => ({ folder: 'repeat-post', file, height: 1350, node });
STORIES.push(
  repeat('1', (
    <Page n={1} of={3} light={0.04}>
      <Scene actors={[{ x: 850, pose: THINK, facing: -1, beam: 640 }]} />
      <Head text="Learned it on Monday." green="Gone by Friday." top={110} size={88} />
      <MemoryCurve reviews={false} top={400} />
      <div style={{ position: 'absolute', left: 900, top: 380, width: 140, textAlign: 'center', fontSize: 130, fontWeight: 200, color: ALARM_PINK }}>?</div>
    </Page>
  )),
  repeat('2', (
    <Page n={2} of={3} light={0.06}>
      <Scene actors={[{ x: 870, pose: READ, facing: -1, green: true, beam: 640 }]} />
      <Book x={870} facing={-1} />
      <Head text="Review it on day" green="3, 7 and 30." top={110} size={88} />
      <MemoryCurve reviews top={400} />
    </Page>
  )),
  repeat('3', (
    <Page n={3} of={3} light={0.06}>
      <Scene actors={[{ x: 300, pose: THINK, facing: 1, beam: 560 }, { x: 780, pose: KNOW, facing: -1, green: true, beam: 560 }]} />
      <Head text="Learn it once." green="Keep it for good." sub="MindKeep reminds you when it's time." top={100} size={88} />
      <div style={{ position: 'absolute', left: 120, top: 440, width: 140, textAlign: 'center', fontSize: 120, fontWeight: 200, color: ALARM_PINK }}>?</div>
      <div style={{ position: 'absolute', left: 880, top: 600, width: 96, height: 96, borderRadius: 48, background: BRAND, display: 'grid', placeItems: 'center', boxShadow: `0 0 40px ${BRAND}aa` }}>
        <Check size={60} strokeWidth={3} color="#07110d" />
      </div>
    </Page>
  )),
);

// ------------------------------------------------------------------ Daily story "Small change · Day N", 1080×1920
// One template, a new small habit every day. Instagram covers the top ~250 px (progress bar,
// name) and the bottom ~320 px (reply bar), so everything sits between 270 and 1580.
type Daily = { day: number; title: string; green: string; minutes: string; why: string; card: string; items: string[]; pose: 'phone' | 'stand' };
const DAILY: Daily[] = [
  {
    day: 1,
    title: 'Pick 3 tasks',
    green: 'that matter most.',
    minutes: '2 minutes a day',
    why: 'You always know\nwhere to start.',
    card: 'MY 3 FOR THE DAY',
    items: ['Gym', 'Finish the report', 'Call mom'],
    pose: 'phone',
  },
];
const D_FLOOR = 1460;
const D_PHONE: Pose = { ...STAND, lean: 6, head: 18, armBack: [40, 80], armFront: [36, 86] };

function DailyStory({ d }: { d: Daily }) {
  const x = 790;
  const g = figureGeometry(x, D_FLOOR, D_PHONE, -1);
  const hand = { x: (g.armBack.hand.x + g.armFront.hand.x) / 2, y: (g.armBack.hand.y + g.armFront.hand.y) / 2 };
  return (
    <Backdrop light={0.07} x={72}>
      {/* Series tag */}
      <div style={{ position: 'absolute', left: LEFT, top: 290, display: 'flex', alignItems: 'center', gap: 14, padding: '12px 24px', borderRadius: 30, background: 'rgba(130,240,190,0.1)', border: '1px solid rgba(130,240,190,0.35)', fontSize: 30, fontWeight: 300, color: BRAND, letterSpacing: '0.08em' }}>
        SMALL CHANGE · DAY {d.day}
      </div>
      <Head text={d.title} green={d.green} top={400} size={96} />
      <div style={{ position: 'absolute', left: LEFT, top: 650, display: 'flex', alignItems: 'center', gap: 12, fontSize: 34, fontWeight: 300, color: MUTED }}>
        <span style={{ width: 12, height: 12, borderRadius: 6, background: BRAND }} />
        {d.minutes}
      </div>

      {/* Scene: lamp, the green figure, the floating list */}
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <linearGradient id="d-cone" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#d6ffee" stopOpacity={0.28} />
            <stop offset="100%" stopColor="#d6ffee" stopOpacity={0} />
          </linearGradient>
          <filter id="d-haze" x="-40%" width="180%">
            <feGaussianBlur stdDeviation="22" />
          </filter>
          <linearGradient id="d-mirror" x1="0" x2="0" y1={D_FLOOR} y2={D_FLOOR + 160} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fff" stopOpacity={0.2} />
            <stop offset="100%" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
          <mask id="d-mirrored">
            <rect y={D_FLOOR} width={1080} height={200} fill="url(#d-mirror)" />
          </mask>
        </defs>
        <polygon points={`${x - 66},780 ${x + 66},780 ${x + 300},${D_FLOOR + 20} ${x - 300},${D_FLOOR + 20}`} fill="url(#d-cone)" filter="url(#d-haze)" />
        <rect y={D_FLOOR} width={1080} height={2} fill="#fff" opacity={0.08} />
        <ellipse cx={x} cy={D_FLOOR + 4} rx={120} ry={12} fill="#000" opacity={0.6} style={{ filter: 'blur(5px)' }} />
        {[true, false].map((mirror) => (
          <g key={String(mirror)} mask={mirror ? 'url(#d-mirrored)' : undefined} transform={mirror ? `translate(0 ${2 * D_FLOOR}) scale(1 -1)` : undefined}>
            <Figure id={`d${mirror ? 'm' : ''}`} x={x} floor={D_FLOOR} pose={D_PHONE} facing={-1} {...GREEN} glow={mirror ? 0 : 0.8}>
              <g transform={`rotate(30 ${hand.x} ${hand.y})`}>
                <rect x={hand.x - 18} y={hand.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} />
                <rect x={hand.x - 13} y={hand.y - 28} width={26} height={50} rx={5} fill={BRAND} opacity={0.85} />
              </g>
            </Figure>
          </g>
        ))}
      </svg>

      {/* What the small change looks like: a card of three items */}
      <div style={{ position: 'absolute', left: LEFT, top: 850, width: 440, padding: '26px 28px', boxSizing: 'border-box', borderRadius: 30, background: 'rgba(18,22,21,0.92)', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 30px 60px -30px rgba(0,0,0,0.9)' }}>
        <div style={{ fontSize: 24, fontWeight: 300, color: MUTED, letterSpacing: '0.16em', marginBottom: 14 }}>{d.card}</div>
        {d.items.map((item, i) => (
          <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 18, height: 66 }}>
            <span style={{ width: 38, height: 38, borderRadius: 19, flex: 'none', border: `2px solid ${BRAND}88`, background: 'transparent' }}>
            </span>
            <span style={{ fontSize: 36, fontWeight: 300, color: INK, whiteSpace: 'nowrap' }}>{item}</span>
          </div>
        ))}
      </div>

      {/* Why it works */}
      <div style={{ position: 'absolute', left: LEFT, top: 1210, width: 470, fontSize: 40, lineHeight: 1.3, fontWeight: 300, color: INK, whiteSpace: 'pre-line' }}>
        <span style={{ color: BRAND }}>→ </span>
        {d.why}
      </div>
      <div style={{ position: 'absolute', left: LEFT, top: 1350, width: 480, fontSize: 30, lineHeight: 1.35, fontWeight: 300, color: MUTED }}>
        Small steps add up.
        <br />
        <span style={{ color: BRAND }}>The sooner you start, the better.</span>
      </div>

      {/* The series: one small change a day */}
      <div style={{ position: 'absolute', left: LEFT, right: LEFT, top: 1510, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', gap: 10 }}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} style={{ width: 22, height: 22, borderRadius: 7, background: i < d.day ? BRAND : 'rgba(255,255,255,0.1)', boxShadow: i === d.day - 1 ? `0 0 16px ${BRAND}` : undefined }} />
          ))}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, fontWeight: 300, color: MUTED }}>
          <Img src={staticFile('logo.svg')} style={{ width: 44, height: 44, borderRadius: 11 }} />
          mindkeep.cloud
        </div>
      </div>
    </Backdrop>
  );
}

STORIES.push(
  ...DAILY.map((d): StoryItem => ({ folder: 'daily', file: `day-${String(d.day).padStart(2, '0')}`, node: <DailyStory d={d} /> })),
);
