import { loadFont } from '@remotion/google-fonts/Manrope';
import { Camera, Check, Clock, Droplet, GraduationCap, PenLine, Plus, StickyNote, UtensilsCrossed, Wallet } from 'lucide-react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND, BRAND_DEEP, INK, MUTED } from './Dopamine';
import { Bokeh, CHEER, Character, Coin, GREEN, HabitArt, MINT_DARK, MINT_LIGHT, MINT_WHITE, POINT, Tilt, WAVE, glassPanel, tileOff, tileOn } from './Events';
import type { Pose } from './Figure';
import { Hero } from './HeroFigure';

// App Store screenshots in the style of the in-app event art: a dark stage, a light cone, glass objects
// in 3D, a mirror floor and the mint figure. Each card shows one real feature (no app screenshots).
// Sizes: iPhone 6.9" 1320×2868, iPad 13" 2064×2752. Languages: en, ru.

const { fontFamily: display } = loadFont('normal', { weights: ['300', '400', '500', '600'], subsets: ['latin', 'cyrillic'] });

export const STORE_LANGS = ['en', 'ru', 'uk'] as const;
export type StoreLang = (typeof STORE_LANGS)[number];
export const STORE_DEVICES = {
  iphone: { width: 1320, height: 2868 },
  /** iPhone 6.1–6.3" (medium display): the iPhone card, scaled down. */
  iphone63: { width: 1206, height: 2622 },
  ipad: { width: 2064, height: 2752 },
  play: { width: 1080, height: 1920 },
  /** Google Play 7" and 10" tablets: landscape, drawn by StoreCardWide. */
  tablet: { width: 2560, height: 1440 },
} as const;
export type StoreDevice = keyof typeof STORE_DEVICES;

const FLOOR = 1000; // floor line inside the 1080 art box (same as the event art)

/** Words drawn inside the art. */
const ART_TEXT: Record<StoreLang, { rings: string[]; min: string; tasks: string[]; day: string; kcal: string; macros: string[]; note: string; noteItems: string[] }> = {
  en: {
    rings: ['Tasks', 'Reviews', 'Habits', 'Calories'],
    min: 'min',
    tasks: ['Morning run', 'Read 20 pages', 'Team call', 'Spanish lesson', 'Plan tomorrow'],
    day: 'day',
    kcal: 'kcal',
    macros: ['P', 'F', 'C'],
    note: 'Trip to Lisbon',
    noteItems: ['Flights', 'Hotel', 'Places to visit'],
  },
  ru: {
    rings: ['Задачи', 'Повтор', 'Привычки', 'Калории'],
    min: 'мин',
    tasks: ['Пробежка', 'Чтение, 20 страниц', 'Созвон с командой', 'Урок испанского', 'План на завтра'],
    day: 'день',
    kcal: 'ккал',
    macros: ['Б', 'Ж', 'У'],
    note: 'Поездка в Лиссабон',
    noteItems: ['Билеты', 'Отель', 'Что посмотреть'],
  },
  uk: {
    rings: ['Задачі', 'Повтор', 'Звички', 'Калорії'],
    min: 'хв',
    tasks: ['Пробіжка', 'Читання, 20 сторінок', 'Дзвінок з командою', 'Урок іспанської', 'План на завтра'],
    day: 'день',
    kcal: 'ккал',
    macros: ['Б', 'Ж', 'В'],
    note: 'Поїздка до Лісабона',
    noteItems: ['Квитки', 'Готель', 'Що подивитися'],
  },
};

type Copy = { title: string; green: string; sub: string };
type CardDef = { copy: Record<StoreLang, Copy>; Art: (p: { lang: StoreLang }) => React.ReactElement };

// ---- small pieces ----

const ICON = { strokeWidth: 1.5, color: MINT_LIGHT, style: { filter: `drop-shadow(0 0 14px ${BRAND})` } } as const;

/** Glossy text for numbers drawn inside the art. */
function Num({ children, size, color = INK, weight = 300, style }: { children: React.ReactNode; size: number; color?: string; weight?: number; style?: React.CSSProperties }) {
  return <span style={{ fontFamily: display, fontWeight: weight, fontSize: size, lineHeight: 1, color, letterSpacing: '-0.02em', ...style }}>{children}</span>;
}

/** A progress ring with a glowing mint arc. */
function Ring({ id, size, stroke, value }: { id: string; size: number; stroke: number; value: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} style={{ position: 'absolute', inset: 0, overflow: 'visible', transform: 'rotate(-90deg)' }}>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={MINT_WHITE} />
          <stop offset="45%" stopColor={BRAND} />
          <stop offset="100%" stopColor={BRAND_DEEP} />
        </linearGradient>
        <filter id={`${id}-b`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={stroke * 0.7} />
        </filter>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(130,240,190,0.12)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={BRAND} strokeWidth={stroke * 1.4} strokeLinecap="round" strokeDasharray={`${c * value} ${c}`} filter={`url(#${id}-b)`} opacity={0.65} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#${id}-g)`} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * value} ${c}`} />
    </svg>
  );
}

/** A round check tile (done or empty). */
function CheckTile({ on, size }: { on: boolean; size: number }) {
  return (
    <span style={{ display: 'grid', placeItems: 'center', flexShrink: 0, width: size, height: size, borderRadius: size / 2, boxSizing: 'border-box', ...(on ? tileOn : { ...tileOff, borderStyle: 'solid' }) }}>
      {on ? <Check size={size * 0.6} strokeWidth={3.2} color="#07110d" /> : null}
    </span>
  );
}

/** The figure standing on any height (the event Character always stands on the floor). */
function FigureOn({ id, x, floor, pose, scale, facing = -1 }: { id: string; x: number; floor: number; pose: Pose; scale: number; facing?: 1 | -1 }) {
  return (
    <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
      <ellipse cx={x} cy={floor + 2} rx={70} ry={10} fill="#000" opacity={0.55} />
      <g transform={`translate(${x} ${floor}) scale(${scale}) translate(${-x} ${-floor})`}>
        <Hero id={id} x={x} floor={floor} pose={pose} facing={facing} mood="calm" glow={0.5} {...GREEN} />
      </g>
    </svg>
  );
}

const line = (w: number, on = true): React.CSSProperties => ({
  height: 18,
  width: w,
  borderRadius: 9,
  background: on ? 'linear-gradient(90deg, rgba(243,241,236,0.85), rgba(243,241,236,0.5))' : 'rgba(243,241,236,0.18)',
});

// ---- art, each in a 1080×1080 box with the floor at y = 1000 ----

function HomeArt({ lang }: { lang: StoreLang }) {
  const labels = ART_TEXT[lang].rings;
  const values = ['5/7', '3/3', '2/3', '68%'];
  const progress = [5 / 7, 1, 2 / 3, 0.68];
  return (
    <>
      <Tilt x={60} y={250} w={860} h={330} ry={-16} rx={8}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 60 }} />
        <div style={{ position: 'absolute', inset: 0, display: 'flex', justifyContent: 'space-around', alignItems: 'center', padding: '0 30px', transform: 'translateZ(30px)' }}>
          {labels.map((label, k) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
              <div style={{ position: 'relative', width: 160, height: 160, display: 'grid', placeItems: 'center' }}>
                <Ring id={`home-${k}`} size={160} stroke={18} value={progress[k]!} />
                <Num size={40} weight={500}>{values[k]}</Num>
              </div>
              <Num size={28} color={MUTED} weight={400} style={{ letterSpacing: 0 }}>{label}</Num>
            </div>
          ))}
        </div>
      </Tilt>
      <Tilt x={120} y={640} w={680} h={250} ry={-16} rx={8}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 48 }} />
        <div style={{ position: 'absolute', inset: 0, padding: '44px 50px', display: 'flex', flexDirection: 'column', gap: 34, transform: 'translateZ(20px)' }}>
          {[380, 300, 340].map((w, k) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
              <span style={{ width: 22, height: 22, borderRadius: 11, background: BRAND, boxShadow: `0 0 18px ${BRAND}` }} />
              <span style={line(w)} />
            </div>
          ))}
        </div>
      </Tilt>
      <Coin x={880} y={170} size={170}>
        <Img src={staticFile('logo.svg')} style={{ width: 104, height: 104, borderRadius: 26 }} />
      </Coin>
      <Character id="st-home" x={990} pose={CHEER} scale={0.5} />
    </>
  );
}

function TasksArt({ lang }: { lang: StoreLang }) {
  const min = ART_TEXT[lang].min;
  const tasks = ART_TEXT[lang].tasks.map((name, k) => ({ name, time: [30, 25, 30, 45, 10][k], done: k < 3 }));
  return (
    <>
      <Tilt x={70} y={200} w={720} h={720} ry={-16} rx={7}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 60 }} />
        <div style={{ position: 'absolute', inset: 0, padding: '64px 56px', display: 'flex', flexDirection: 'column', gap: 46, transform: 'translateZ(26px)' }}>
          {tasks.map((t) => (
            <div key={t.name} style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
              <CheckTile on={t.done} size={64} />
              <Num size={38} weight={400} color={t.done ? 'rgba(243,241,236,0.55)' : INK} style={{ flex: 1, letterSpacing: 0, textDecoration: t.done ? 'line-through' : undefined, textDecorationColor: 'rgba(130,240,190,0.6)', whiteSpace: 'nowrap' }}>
                {t.name}
              </Num>
              <span style={{ flexShrink: 0, whiteSpace: 'nowrap', padding: '10px 18px', borderRadius: 999, border: '1.5px solid rgba(130,240,190,0.35)', background: 'rgba(130,240,190,0.08)' }}>
                <Num size={28} weight={500} color={BRAND} style={{ letterSpacing: 0 }}>
                  {t.time} {min}
                </Num>
              </span>
            </div>
          ))}
        </div>
      </Tilt>
      <Coin x={880} y={190} size={170}>
        <Clock size={88} {...ICON} />
      </Coin>
      <Character id="st-tasks" x={960} pose={POINT} scale={0.48} />
    </>
  );
}

function ReviewArt({ lang }: { lang: StoreLang }) {
  const day = ART_TEXT[lang].day;
  const steps = [
    { x: 90, h: 290, n: '3' },
    { x: 380, h: 420, n: '7' },
    { x: 670, h: 620, n: '30' },
  ];
  const w = 250;
  const tops = steps.map((s) => ({ x: s.x + w / 2, y: FLOOR - s.h }));
  return (
    <>
      <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <filter id="rv-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="10" />
          </filter>
        </defs>
        {/* memory kept topped up: a dashed path over the steps */}
        <path d={`M${tops[0]!.x - 150},${tops[0]!.y - 80} Q${tops[0]!.x},${tops[0]!.y - 190} ${tops[1]!.x},${tops[1]!.y - 120} T${tops[2]!.x + 60},${tops[2]!.y - 140}`} fill="none" stroke={BRAND} strokeWidth={6} strokeDasharray="4 22" strokeLinecap="round" opacity={0.8} />
        {steps.map((s) => (
          <ellipse key={s.n} cx={s.x + w / 2} cy={FLOOR + 4} rx={w * 0.62} ry={20} fill="#000" opacity={0.6} />
        ))}
      </svg>
      {steps.map((s, k) => (
        <div key={s.n} style={{ position: 'absolute', left: s.x, top: FLOOR - s.h, width: w, height: s.h }}>
          {/* top face */}
          <div style={{ position: 'absolute', left: 0, right: 0, top: -26, height: 52, borderRadius: '50%', background: `linear-gradient(180deg, ${MINT_WHITE}, ${BRAND} 70%)`, boxShadow: `0 0 50px -6px ${BRAND}`, opacity: 0.85 }} />
          <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: '0 0 40px 40px', borderTop: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 52, gap: 14 }}>
            <Num size={30} weight={500} color={MUTED} style={{ letterSpacing: '0.2em', textTransform: 'uppercase' }}>{day}</Num>
            <Num size={k === 2 ? 150 : 140} weight={300} color={BRAND} style={{ textShadow: `0 0 40px ${BRAND}` }}>{s.n}</Num>
          </div>
        </div>
      ))}
      <Coin x={150} y={330} size={160}>
        <GraduationCap size={84} {...ICON} />
      </Coin>
      <FigureOn id="st-review" x={tops[2]!.x + 30} floor={tops[2]!.y - 4} pose={CHEER} scale={0.42} />
    </>
  );
}

function NutritionArt({ lang }: { lang: StoreLang }) {
  const macros = ART_TEXT[lang].macros;
  return (
    <>
      <div style={{ position: 'absolute', left: 160, top: 260, width: 600, height: 600, display: 'grid', placeItems: 'center' }}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 60, borderRadius: '50%' }} />
        <Ring id="nu" size={600} stroke={40} value={0.66} />
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <Num size={130} weight={300}>1 450</Num>
          <Num size={36} weight={500} color={MUTED} style={{ letterSpacing: 0 }}>/ 2 200 {ART_TEXT[lang].kcal}</Num>
        </div>
      </div>
      <Tilt x={740} y={150} w={300} h={260} ry={-18} rx={8}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 40 }} />
        <div style={{ position: 'absolute', inset: 0, padding: '44px 36px', display: 'flex', flexDirection: 'column', gap: 30, transform: 'translateZ(20px)' }}>
          {macros.map((m, k) => (
            <div key={m} style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <Num size={30} weight={600} color={MUTED} style={{ width: 26 }}>{m}</Num>
              <span style={{ flex: 1, height: 16, borderRadius: 8, background: 'rgba(130,240,190,0.12)', overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: `${[72, 48, 61][k]}%`, borderRadius: 8, ...tileOn }} />
              </span>
            </div>
          ))}
        </div>
      </Tilt>
      <Coin x={900} y={580} size={160}>
        <Camera size={80} {...ICON} />
      </Coin>
      <div style={{ position: 'absolute', left: 900 - 56, top: 680, padding: '8px 20px', borderRadius: 999, ...tileOn }}>
        <Num size={26} weight={600} color="#07110d" style={{ letterSpacing: '0.16em' }}>PRO</Num>
      </div>
      <Coin x={150} y={250} size={130}>
        <Droplet size={64} {...ICON} />
      </Coin>
      <Coin x={830} y={860} size={120}>
        <UtensilsCrossed size={58} {...ICON} />
      </Coin>
      <Character id="st-food" x={90} pose={WAVE} scale={0.44} facing={1} />
    </>
  );
}

function BudgetArt() {
  const stacks = [
    { x: 200, n: 6, sym: '€' },
    { x: 440, n: 10, sym: '$' },
    { x: 680, n: 4, sym: '£' },
  ];
  const rx = 110;
  const ry = 34;
  const t = 26;
  return (
    <>
      <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <linearGradient id="bd-side" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={MINT_DARK} />
            <stop offset="35%" stopColor={BRAND} />
            <stop offset="60%" stopColor={MINT_WHITE} />
            <stop offset="100%" stopColor={MINT_DARK} />
          </linearGradient>
          <radialGradient id="bd-top" cx="0.4" cy="0.35" r="0.8">
            <stop offset="0%" stopColor={MINT_WHITE} />
            <stop offset="55%" stopColor={BRAND} />
            <stop offset="100%" stopColor={BRAND_DEEP} />
          </radialGradient>
          <filter id="bd-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="24" />
          </filter>
        </defs>
        {stacks.map((s) => {
          const base = FLOOR - ry;
          const topY = base - (s.n - 1) * t;
          return (
            <g key={s.sym}>
              <ellipse cx={s.x} cy={FLOOR + 4} rx={rx * 1.3} ry={26} fill="#000" opacity={0.6} />
              <ellipse cx={s.x} cy={(base + topY) / 2} rx={rx * 1.1} ry={(base - topY) / 2 + 60} fill={BRAND} opacity={0.18} filter="url(#bd-glow)" />
              {Array.from({ length: s.n }, (_, k) => {
                const y = base - k * t;
                return (
                  <g key={k}>
                    <path d={`M${s.x - rx},${y} L${s.x - rx},${y + t * 0.8} A${rx},${ry} 0 0 0 ${s.x + rx},${y + t * 0.8} L${s.x + rx},${y} Z`} fill="url(#bd-side)" stroke="rgba(7,17,13,0.35)" strokeWidth={1.5} />
                    <ellipse cx={s.x} cy={y} rx={rx} ry={ry} fill="url(#bd-top)" stroke="rgba(239,255,247,0.7)" strokeWidth={1.5} />
                  </g>
                );
              })}
              <text x={s.x} y={topY + 38} textAnchor="middle" fontFamily={display} fontWeight={700} fontSize={110} fill="#07110d" fillOpacity={0.78} transform={`translate(${s.x} ${topY}) scale(1 0.42) translate(${-s.x} ${-topY})`}>
                {s.sym}
              </text>
            </g>
          );
        })}
      </svg>
      <Tilt x={520} y={150} w={460} h={330} ry={-18} rx={8}>
        <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 48 }} />
        <div style={{ position: 'absolute', inset: 0, padding: '46px 46px', display: 'flex', flexDirection: 'column', gap: 30, transform: 'translateZ(22px)' }}>
          {[
            { sym: '€', v: '1 240' },
            { sym: '$', v: '320' },
          ].map((row) => (
            <div key={row.sym} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <Num size={34} weight={500} color={BRAND}>{row.sym}</Num>
              <Num size={62} weight={300}>{row.v}</Num>
            </div>
          ))}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 60 }}>
            {[30, 46, 24, 58, 40, 52, 34].map((h, k) => (
              <span key={k} style={{ flex: 1, height: h, borderRadius: 6, ...(k === 3 ? tileOn : { background: 'rgba(130,240,190,0.22)' }) }} />
            ))}
          </div>
        </div>
      </Tilt>
      <Coin x={150} y={300} size={150}>
        <Wallet size={76} {...ICON} />
      </Coin>
      <Character id="st-budget" x={960} pose={POINT} scale={0.48} />
    </>
  );
}

function NotesArt({ lang }: { lang: StoreLang }) {
  const title = ART_TEXT[lang].note;
  const items = ART_TEXT[lang].noteItems;
  const card = (rot: number, dx: number, dy: number, z: number, front: boolean) => (
    <div
      key={rot}
      style={{
        position: 'absolute',
        left: 220 + dx,
        top: 310 + dy,
        width: 440,
        height: 560,
        transform: `rotate(${rot}deg)`,
        zIndex: z,
      }}
    >
      <div style={{ ...glassPanel, position: 'absolute', inset: 0, borderRadius: 44, background: front ? 'linear-gradient(150deg, rgba(52,100,82,0.96) 0%, rgba(17,32,27,0.98) 42%, rgba(8,13,11,0.99) 100%)' : 'linear-gradient(150deg, rgba(130,240,190,0.12) 0%, rgba(23,48,41,0.7) 40%, rgba(7,12,10,0.9) 100%)' }} />
      <div style={{ position: 'absolute', inset: 0, padding: '50px 46px', display: 'flex', flexDirection: 'column', gap: 30 }}>
        {front ? (
          <>
            <Num size={lang === 'en' ? 40 : 32} weight={600} color={BRAND} style={{ letterSpacing: 0, whiteSpace: 'nowrap' }}>{title}</Num>
            {items.map((it, k) => (
              <div key={it} style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <CheckTile on={k < 2} size={44} />
                <Num size={32} weight={400} style={{ letterSpacing: 0 }}>{it}</Num>
              </div>
            ))}
            <span style={line(300, false)} />
            <span style={line(240, false)} />
          </>
        ) : (
          <>
            <span style={{ ...line(220), background: 'rgba(130,240,190,0.55)' }} />
            {[320, 280, 300, 200].map((w, k) => (
              <span key={k} style={line(w, false)} />
            ))}
          </>
        )}
      </div>
    </div>
  );
  return (
    <>
      <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <ellipse cx={450} cy={FLOOR - 40} rx={280} ry={26} fill="#000" opacity={0.6} />
      </svg>
      {card(-13, -120, 40, 1, false)}
      {card(9, 110, 10, 2, false)}
      {card(-2, 0, 60, 3, true)}
      <Coin x={860} y={200} size={160}>
        <PenLine size={80} {...ICON} />
      </Coin>
      <Coin x={130} y={190} size={120}>
        <StickyNote size={60} {...ICON} />
      </Coin>
      <Character id="st-notes" x={960} pose={WAVE} scale={0.48} />
    </>
  );
}

function AddArt() {
  const cx = 470;
  const cy = 570;
  const R = 320;
  const orbit = [
    { a: -140, Icon: Check },
    { a: -40, Icon: UtensilsCrossed },
    { a: 40, Icon: StickyNote },
    { a: 140, Icon: Wallet },
  ];
  return (
    <>
      <svg width={1080} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <defs>
          <radialGradient id="ad-halo">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.45} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={R + 120} fill="url(#ad-halo)" />
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={MINT_LIGHT} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="3 16" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={R * 0.68} fill="none" stroke={MINT_LIGHT} strokeOpacity={0.14} strokeWidth={1.5} />
        <ellipse cx={cx} cy={FLOOR - 30} rx={230} ry={24} fill="#000" opacity={0.6} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: cx - 150,
          top: cy - 150,
          width: 300,
          height: 300,
          borderRadius: 150,
          display: 'grid',
          placeItems: 'center',
          ...tileOn,
          boxShadow: `inset 0 4px 0 rgba(255,255,255,0.85), inset 0 -18px 30px rgba(47,143,101,0.55), 0 40px 80px -20px #000, 0 0 140px -10px ${BRAND}`,
        }}
      >
        <div style={{ position: 'absolute', left: 60, top: 34, width: 120, height: 26, borderRadius: 13, background: 'rgba(255,255,255,0.55)', filter: 'blur(4px)' }} />
        <Plus size={170} strokeWidth={2.4} color="#07110d" />
      </div>
      {orbit.map(({ a, Icon }) => {
        const rad = ((a - 90) * Math.PI) / 180;
        return (
          <Coin key={a} x={cx + Math.cos(rad) * R} y={cy + Math.sin(rad) * R} size={140}>
            <Icon size={68} {...ICON} />
          </Coin>
        );
      })}
      <Character id="st-add" x={970} pose={CHEER} scale={0.48} />
    </>
  );
}

function HabitsArt() {
  return <HabitArt />;
}

// ---- the cards ----

export const STORE_CARDS: CardDef[] = [
  {
    Art: HomeArt,
    copy: {
      en: { title: 'Your whole day', green: 'on one screen.', sub: 'Tasks, reviews, habits and calories at a glance.' },
      ru: { title: 'Весь день', green: 'на одном экране.', sub: 'Задачи, повторения, привычки и калории — с одного взгляда.' },
      uk: { title: 'Увесь день', green: 'на одному екрані.', sub: 'Задачі, повторення, звички й калорії — з одного погляду.' },
    },
  },
  {
    Art: TasksArt,
    copy: {
      en: { title: 'Every task', green: 'has a time.', sub: 'See the shape of your day before it starts.' },
      ru: { title: 'У каждой задачи', green: 'своё время.', sub: 'Видно, каким будет день, ещё до его начала.' },
      uk: { title: 'У кожної задачі', green: 'свій час.', sub: 'Видно, яким буде день, ще до його початку.' },
    },
  },
  {
    Art: ReviewArt,
    copy: {
      en: { title: 'Learn it once.', green: 'Day 3. Day 7. Day 30.', sub: 'Reviews come back on their own, right on time.' },
      ru: { title: 'Выучили один раз.', green: 'День 3, 7 и 30.', sub: 'Повторения приходят сами, точно в срок.' },
      uk: { title: 'Вивчили один раз.', green: 'День 3, 7 і 30.', sub: 'Повторення приходять самі й вчасно.' },
    },
  },
  {
    Art: HabitsArt,
    copy: {
      en: { title: 'One square', green: 'a day.', sub: 'Miss one, come back the next. The rhythm stays.' },
      ru: { title: 'Один квадрат', green: 'в день.', sub: 'Пропустили — вернитесь завтра. Ритм останется.' },
      uk: { title: 'Один квадрат', green: 'на день.', sub: 'Пропустили — поверніться завтра. Ритм залишиться.' },
    },
  },
  {
    Art: NutritionArt,
    copy: {
      en: { title: 'Calories,', green: 'without the fuss.', sub: 'Meals, macros, water and steps. With Pro, a photo of the plate is enough.' },
      ru: { title: 'Калории', green: 'без лишней возни.', sub: 'Еда, БЖУ, вода и шаги. С Pro хватит фото тарелки.' },
      uk: { title: 'Калорії', green: 'без зайвого клопоту.', sub: 'Їжа, БЖВ, вода й кроки. З Pro вистачить фото тарілки.' },
    },
  },
  {
    Art: BudgetArt,
    copy: {
      en: { title: 'Money in', green: 'every currency.', sub: 'Income and spending, each currency counted on its own.' },
      ru: { title: 'Деньги', green: 'в любой валюте.', sub: 'Доходы и расходы, каждая валюта отдельно.' },
      uk: { title: 'Гроші', green: 'у будь-якій валюті.', sub: 'Доходи й витрати, кожна валюта окремо.' },
    },
  },
  {
    Art: NotesArt,
    copy: {
      en: { title: 'Notes', green: 'next to your plans.', sub: 'Ideas and lists, always at hand.' },
      ru: { title: 'Заметки', green: 'рядом с планами.', sub: 'Идеи и списки всегда под рукой.' },
      uk: { title: 'Нотатки', green: 'поруч із планами.', sub: 'Ідеї та списки завжди під рукою.' },
    },
  },
  {
    Art: AddArt,
    copy: {
      en: { title: 'Add anything', green: 'in two taps.', sub: 'A task, a meal, a note or an expense.' },
      ru: { title: 'Добавляйте всё', green: 'в два касания.', sub: 'Задачу, еду, заметку или расход.' },
      uk: { title: 'Додавайте все', green: 'у два дотики.', sub: 'Задачу, їжу, нотатку чи витрату.' },
    },
  },
];

/** Type scale, headline top, art scale and floor line per format. */
const LAYOUT: Record<StoreDevice, { type: number; head: number; art: number; floor: number }> = {
  iphone: { type: 1, head: 0.09, art: 1.2, floor: 0.765 },
  iphone63: { type: 1, head: 0.09, art: 1.2, floor: 0.765 },
  ipad: { type: 1.42, head: 0.075, art: 1.42, floor: 0.8 },
  play: { type: 0.8, head: 0.07, art: 0.96, floor: 0.8 },
  tablet: { type: 1, head: 0, art: 1, floor: 1 }, // unused: tablets use StoreCardWide
};

export function StoreCard({ n, lang, device, height }: { n: number; lang: StoreLang; device: StoreDevice; height?: number }) {
  if (device === 'tablet') {
    const k = 2560 / 1920;
    return (
      <AbsoluteFill style={{ background: '#050706', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: 'scale(' + k + ')', transformOrigin: 'top left' }}>
          <StoreCardWide n={n} lang={lang} />
        </div>
      </AbsoluteFill>
    );
  }
  if (device === 'iphone63') {
    // Same composition as the 6.9" card, drawn at 1320 wide and scaled to 1206.
    const k = 1206 / 1320;
    return (
      <AbsoluteFill style={{ background: '#050706', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1320, height: 2622 / k, transform: `scale(${k})`, transformOrigin: 'top left' }}>
          <StoreCard n={n} lang={lang} device="iphone" height={2622 / k} />
        </div>
      </AbsoluteFill>
    );
  }
  const W = STORE_DEVICES[device].width;
  const H = height ?? STORE_DEVICES[device].height;
  const card = STORE_CARDS[n - 1]!;
  const copy = card.copy[lang];
  const L = LAYOUT[device];
  const k = L.type; // type scale
  const headTop = H * L.head;
  // The art: as wide as it fits, standing on a floor in the lower part.
  const scale = L.art;
  const floorY = H * L.floor;
  const left = (W - 1080 * scale) / 2;
  const top = floorY - FLOOR * scale;
  const focusX = W / 2;
  const Art = card.Art;
  return (
    <AbsoluteFill style={{ background: '#050706', fontFamily: display, color: INK, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 75% 45% at 50% ${((floorY - 420 * scale) / H) * 100}%, #1d3a31 0%, #0e1a16 45%, #050706 100%)` }} />
      {/* soft light from the top behind the headline */}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 30% at 50% 0%, rgba(214,255,238,0.12) 0%, transparent 100%)' }} />
      {/* light cone onto the stage */}
      <div style={{ position: 'absolute', left: focusX - 620 * scale, top: H * 0.22, width: 1240 * scale, height: floorY - H * 0.22, background: 'linear-gradient(180deg, rgba(212,255,235,0.15) 0%, rgba(130,240,190,0.05) 60%, rgba(130,240,190,0) 100%)', clipPath: 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)', filter: 'blur(40px)', WebkitMaskImage: 'linear-gradient(180deg, transparent 0%, #000 30%)', maskImage: 'linear-gradient(180deg, transparent 0%, #000 30%)' }} />
      <Bokeh W={W} H={H} front={false} />
      {/* floor */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: floorY, bottom: 0, background: 'linear-gradient(180deg, #08100d 0%, #050706 70%)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: floorY - 1, height: 2, background: `linear-gradient(90deg, transparent, ${BRAND}66, transparent)` }} />
      <div style={{ position: 'absolute', left: focusX - 700 * scale, width: 1400 * scale, top: floorY - 70, height: 180, borderRadius: '50%', background: `radial-gradient(ellipse, ${BRAND}22, transparent 70%)` }} />
      {/* art with a mirror reflection */}
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: 1080,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          WebkitBoxReflect: `below ${-(1080 - FLOOR) * 2}px linear-gradient(transparent 60%, rgba(255,255,255,0.16))`,
        } as React.CSSProperties}
      >
        <Art lang={lang} />
      </div>
      <Bokeh W={W} H={H} front />
      {/* headline */}
      <div style={{ position: 'absolute', left: 80 * k, right: 80 * k, top: headTop, textAlign: 'center' }}>
        <div style={{ fontSize: 34 * k, fontWeight: 500, letterSpacing: '0.34em', paddingLeft: '0.34em', color: BRAND }}>MINDKEEP</div>
        <div style={{ marginTop: 44 * k, fontSize: 110 * k, lineHeight: 1.08, fontWeight: 400, letterSpacing: '-0.025em', whiteSpace: 'nowrap' }}>{copy.title}</div>
        <div style={{ fontSize: 110 * k, lineHeight: 1.08, fontWeight: 400, letterSpacing: '-0.025em', color: BRAND, whiteSpace: 'nowrap', textShadow: `0 0 60px ${BRAND}55` }}>{copy.green}</div>
        <div style={{ margin: `${40 * k}px auto 0`, maxWidth: 1000 * k, fontSize: 46 * k, lineHeight: 1.36, fontWeight: 400, color: MUTED, textWrap: 'balance' } as React.CSSProperties}>{copy.sub}</div>
      </div>
      {/* grain + vignette */}
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.2 }}>
        <filter id="st-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 0" />
        </filter>
        <rect width={W} height={H} filter="url(#st-grain)" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 95% 85% at 50% 50%, transparent 60%, rgba(0,0,0,0.6) 100%)' }} />
    </AbsoluteFill>
  );
}

// ---- Google Play feature graphic (1024×500): headline on the left, the home art on the right ----

const FEATURE_COPY: Record<StoreLang, Copy> = {
  en: { title: 'Your whole day,', green: 'in one place.', sub: 'Tasks, reviews, habits, calories and money.' },
  ru: { title: 'Весь ваш день', green: 'в одном месте.', sub: 'Задачи, повторения, привычки, калории и деньги.' },
  uk: { title: 'Увесь ваш день', green: 'в одному місці.', sub: 'Задачі, повторення, звички, калорії й гроші.' },
};

export function FeatureGraphic({ lang }: { lang: StoreLang }) {
  const W = 1024;
  const H = 500;
  const copy = FEATURE_COPY[lang];
  const scale = 0.41;
  const floorY = 462;
  const left = W - 1080 * scale - 50;
  const top = floorY - FLOOR * scale;
  const focusX = left + 520 * scale;
  return (
    <AbsoluteFill style={{ background: '#050706', fontFamily: display, color: INK, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 50% 80% at ${(focusX / W) * 100}% 55%, #1d3a31 0%, #0e1a16 50%, #050706 100%)` }} />
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 45% 60% at 22% 40%, rgba(214,255,238,0.07) 0%, transparent 100%)' }} />
      <div style={{ position: 'absolute', left: focusX - 300, top: 0, width: 600, height: floorY, background: 'linear-gradient(180deg, rgba(212,255,235,0.14) 0%, rgba(130,240,190,0.04) 70%, rgba(130,240,190,0) 100%)', clipPath: 'polygon(40% 0, 60% 0, 100% 100%, 0 100%)', filter: 'blur(24px)' }} />
      <Bokeh W={W} H={H} front={false} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: floorY, bottom: 0, background: 'linear-gradient(180deg, #08100d 0%, #050706 70%)' }} />
      <div style={{ position: 'absolute', left: W * 0.35, right: 0, top: floorY - 1, height: 2, background: `linear-gradient(90deg, transparent, ${BRAND}66, transparent)` }} />
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: 1080,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          WebkitBoxReflect: `below ${-(1080 - FLOOR) * 2}px linear-gradient(transparent 60%, rgba(255,255,255,0.16))`,
        } as React.CSSProperties}
      >
        <HomeArt lang={lang} />
      </div>
      <div style={{ position: 'absolute', left: 64, width: 470, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontSize: 17, fontWeight: 500, letterSpacing: '0.34em', color: BRAND }}>MINDKEEP</div>
        <div style={{ marginTop: 22, fontSize: 54, lineHeight: 1.08, fontWeight: 400, letterSpacing: '-0.025em', whiteSpace: 'nowrap' }}>{copy.title}</div>
        <div style={{ fontSize: 54, lineHeight: 1.08, fontWeight: 400, letterSpacing: '-0.025em', color: BRAND, whiteSpace: 'nowrap', textShadow: `0 0 40px ${BRAND}55` }}>{copy.green}</div>
        <div style={{ marginTop: 20, maxWidth: 400, fontSize: 22, lineHeight: 1.4, fontWeight: 400, color: MUTED, textWrap: 'balance' } as React.CSSProperties}>{copy.sub}</div>
      </div>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.2 }}>
        <filter id="fg-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 0" />
        </filter>
        <rect width={W} height={H} filter="url(#fg-grain)" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 95% 90% at 50% 50%, transparent 65%, rgba(0,0,0,0.55) 100%)' }} />
    </AbsoluteFill>
  );
}

// ---- Google Play tablet screenshots (landscape 16:9): headline on the left, the card's art on the right ----
// Drawn at 1920×1080 and scaled to the output size.

function StoreCardWide({ n, lang }: { n: number; lang: StoreLang }) {
  const W = 1920;
  const H = 1080;
  const card = STORE_CARDS[n - 1]!;
  const copy = card.copy[lang];
  const Art = card.Art;
  const scale = 0.92;
  const floorY = 985;
  const left = W - 1080 * scale - 70;
  const top = floorY - FLOOR * scale;
  const focusX = left + 540 * scale;
  return (
    <AbsoluteFill style={{ background: '#050706', fontFamily: display, color: INK, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 45% 75% at ${(focusX / W) * 100}% 55%, #1d3a31 0%, #0e1a16 50%, #050706 100%)` }} />
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 45% 60% at 22% 40%, rgba(214,255,238,0.07) 0%, transparent 100%)' }} />
      <div style={{ position: 'absolute', left: focusX - 560, top: 0, width: 1120, height: floorY, background: 'linear-gradient(180deg, rgba(212,255,235,0.15) 0%, rgba(130,240,190,0.05) 60%, rgba(130,240,190,0) 100%)', clipPath: 'polygon(38% 0, 62% 0, 100% 100%, 0 100%)', filter: 'blur(36px)' }} />
      <Bokeh W={W} H={H} front={false} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: floorY, bottom: 0, background: 'linear-gradient(180deg, #08100d 0%, #050706 70%)' }} />
      <div style={{ position: 'absolute', left: W * 0.3, right: 0, top: floorY - 1, height: 2, background: `linear-gradient(90deg, transparent, ${BRAND}66, transparent)` }} />
      <div style={{ position: 'absolute', left: focusX - 620, width: 1240, top: floorY - 60, height: 150, borderRadius: '50%', background: `radial-gradient(ellipse, ${BRAND}22, transparent 70%)` }} />
      <div
        style={{
          position: 'absolute',
          left,
          top,
          width: 1080,
          height: 1080,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
          WebkitBoxReflect: `below ${-(1080 - FLOOR) * 2}px linear-gradient(transparent 60%, rgba(255,255,255,0.16))`,
        } as React.CSSProperties}
      >
        <Art lang={lang} />
      </div>
      <Bokeh W={W} H={H} front />
      <div style={{ position: 'absolute', left: 120, width: 780, top: 0, bottom: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontSize: 28, fontWeight: 500, letterSpacing: '0.34em', color: BRAND }}>MINDKEEP</div>
        <div style={{ marginTop: 36, fontSize: 84, lineHeight: 1.08, fontWeight: 400, letterSpacing: '-0.025em', textWrap: 'balance' } as React.CSSProperties}>{copy.title}</div>
        <div style={{ fontSize: 84, lineHeight: 1.08, fontWeight: 400, letterSpacing: '-0.025em', color: BRAND, textShadow: `0 0 50px ${BRAND}55`, textWrap: 'balance' } as React.CSSProperties}>{copy.green}</div>
        <div style={{ marginTop: 34, maxWidth: 640, fontSize: 36, lineHeight: 1.4, fontWeight: 400, color: MUTED, textWrap: 'balance' } as React.CSSProperties}>{copy.sub}</div>
      </div>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, mixBlendMode: 'overlay', opacity: 0.2 }}>
        <filter id="sw-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.9 0" />
        </filter>
        <rect width={W} height={H} filter="url(#sw-grain)" />
      </svg>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 95% 90% at 50% 50%, transparent 62%, rgba(0,0,0,0.55) 100%)' }} />
    </AbsoluteFill>
  );
}
