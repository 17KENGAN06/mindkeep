import { Banknote, CarTaxiFront, Bike, Check, Coffee, Cookie, CupSoda, Gift, Headphones, House, Lightbulb, PartyPopper, Music, PiggyBank, Pizza, Plane, Shirt, ShoppingBag, ShoppingCart, Ticket, Utensils, type LucideIcon } from 'lucide-react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BRAND, BRAND_DEEP, Finish, INK, MUTED, Sfx, clamp, font, outCubic, rand, smooth } from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';
import { SafeZones } from './Money';

// Fourth reel, "€60 a month". Split screen like a side-scroller: two lanes, the same city rolling
// past. Each lane has a wallet: €2,000 salary in, rent, groceries, takeaway, headphones and a
// concert out, €60 left. A's €60 goes on small things he doesn't notice; B moves it to a jar.
// Month 12: an airport, a €720 ticket. B flies to a beach at night; A gets the idea and puts in
// his first €60. Short captions on top, numbers and icons everywhere else.
export const TRIP_FRAMES = 780; // 26 s at 30 fps, 120 BPM (a beat = 15 frames)

const A_TINT = '#ffe6bd';
const ALARM = '#ff9aa6';
const COIN = '#ffe0a8'; // the warm lamp tone of the brand, for money

// ---- Layout (1080×1920, inside Instagram's safe area: header < 210, caption > 1480).
const LANE_H = 500;
const LANES = { a: 414, b: 930 } as const; // top of each lane
const GROUND = 434; // inside a lane
const K = 0.56; // figure scale
const FIG_X = 300;
const WALLET_X = 650; // centre of the wallet pill inside a lane
const JAR_X = 110;

// ---- The money of a month: €2,000 in, three big things out, €60 left.
const SALARY = 2000;
const SPEND: { icon: LucideIcon; amount: number; label: string }[] = [
  { icon: House, amount: 900, label: 'Rent' },
  { icon: ShoppingCart, amount: 650, label: 'Food & bills' },
  { icon: PartyPopper, amount: 300, label: 'Fun' },
];
const LEFT = SALARY - SPEND.reduce((sum, item) => sum + item.amount, 0); // 150
const TRIP = LEFT * 12; // 1,800: flight and hotel
// What eats A's €60 when nobody looks: small things.
const NIBBLES: { icon: LucideIcon; amount: number; label: string }[] = [
  { icon: Bike, amount: 60, label: 'Delivery' },
  { icon: CarTaxiFront, amount: 50, label: 'Taxi' },
  { icon: Coffee, amount: 40, label: 'Coffee' },
];
const money = (n: number) => '€' + Math.abs(n).toLocaleString('en-US');

// ---- Twelve months. One idea at a time: month one slowly (every step ~1.3 s), month two as a
// short "same again", then the year flies by while only the jar grows.
type Month = { start: number; buys: number[]; end: number };
const MONTHS: Month[] = Array.from({ length: 12 }, (_, i) => {
  if (i === 0) return { start: 0, buys: [50, 90, 130], end: 170 };
  const start = 346 + (i - 1) * 13;
  return { start, buys: [start + 2, start + 4, start + 6], end: start + 8 };
});
const slow = (i: number) => i < 1;
const NIBBLE_AT = (k: number) => 246 + k * 18; // month one only, while A is in focus
const LEAK_AT = (i: number) => MONTHS[i]!.end + 1;
const SAVE_AT = (i: number) => (i === 0 ? 304 : MONTHS[i]!.end + 1);
const LAND = (i: number) => SAVE_AT(i) + (i === 0 ? 40 : 5);
const B_LAG = 4;

const STOP = 505; // the airport
const TICKET = 516; // B shows the ticket
const B_WALK = [546, 580] as const; // B walks to the gate
const TAKEOFF = 584;
const BEACH = 600;
const A_CHECK = 520;
const A_SIGH = 538;
const A_IDEA = 606;
const NEW_YEAR = 620;
const A_LEFT = 630; // next month A has €60 left too
const A_TICK = 638;
const A_COIN = 644;
const FINAL = 690;

/** Wallet events of a lane: salary in, purchases out, the €60 eaten (A) or moved to the jar (B). */
type Ev = { at: number; delta: number; kind: 'pay' | 'buy' | 'nibble' | 'leak' | 'save'; icon?: LucideIcon; label?: string };
function events(who: 'a' | 'b'): Ev[] {
  const list: Ev[] = [];
  MONTHS.forEach((m, i) => {
    list.push({ at: m.start, delta: SALARY, kind: 'pay', label: 'Salary' });
    m.buys.forEach((t, k) => list.push({ at: t + (who === 'b' && i === 0 ? B_LAG : 0), delta: -SPEND[k]!.amount, kind: 'buy', icon: SPEND[k]!.icon, label: SPEND[k]!.label }));
    if (who === 'b') list.push({ at: SAVE_AT(i), delta: -LEFT, kind: 'save', label: 'Saved' });
    else if (i === 0) NIBBLES.forEach((n, k) => list.push({ at: NIBBLE_AT(k), delta: -n.amount, kind: 'nibble', icon: n.icon, label: n.label }));
    else list.push({ at: LEAK_AT(i), delta: -LEFT, kind: 'leak' });
  });
  if (who === 'a') {
    list.push({ at: A_LEFT, delta: LEFT, kind: 'pay', label: 'Left' });
    list.push({ at: A_COIN, delta: -LEFT, kind: 'save', label: 'Saved' });
  }
  return list.sort((x, y) => x.at - y.at);
}
const EVENTS = { a: events('a'), b: events('b') };
const walletAt = (who: 'a' | 'b', f: number) => EVENTS[who].reduce((v, e) => (e.at <= f ? v + e.delta : v), 0);
const lastEvent = (who: 'a' | 'b', f: number) => [...EVENTS[who]].reverse().find((e) => e.at <= f);
const monthAt = (f: number) => MONTHS.reduce((m, mm, i) => (f >= mm.start ? i : m), 0);

/** Pixels per frame the city rolls by: a brisk walk, the fast-forward, the stop at the airport. */
function speed(f: number) {
  if (f < 338) return 13;
  if (f < 354) return interpolate(f, [338, 354], [13, 40], { ...clamp, easing: smooth });
  if (f < 470) return 40;
  return interpolate(f, [470, STOP], [40, 0], { ...clamp, easing: smooth });
}
const SCROLL: number[] = [0];
for (let f = 1; f <= TRIP_FRAMES; f += 1) SCROLL.push(SCROLL[f - 1]! + speed(f - 1));
const scroll = (f: number) => {
  const i = Math.max(0, Math.min(TRIP_FRAMES - 1, Math.floor(f)));
  return SCROLL[i]! + (SCROLL[i + 1]! - SCROLL[i]!) * (f - i);
};
// Shops stand where the figure is at the moment of buying: the five of month one, then one a month.
const DECOR: LucideIcon[] = [Coffee, Shirt, Gift, Utensils, Music, ShoppingBag, Coffee, Shirt, Gift, Utensils, Music];
const SHOPS = [
  ...MONTHS[0]!.buys.map((at, k) => ({ x: FIG_X + 60 + scroll(at), icon: SPEND[k]!.icon })),
  ...MONTHS.slice(1).map((m, i) => ({ x: FIG_X + 60 + scroll(m.buys[0]!), icon: DECOR[i]! })),
].map((shop, i) => ({ ...shop, i }));
const AIRPORT_X = scroll(STOP) + 660;

function walkPose(phase: number, lean = 5): Pose {
  return {
    lean,
    head: -2,
    armBack: [26 * Math.sin(phase), 22],
    armFront: [-26 * Math.sin(phase), 22],
    legBack: [-25 * Math.sin(phase), -8 - 26 * Math.max(0, -Math.cos(phase))],
    legFront: [25 * Math.sin(phase), -8 - 26 * Math.max(0, Math.cos(phase))],
    plant: 0,
  };
}

/** The lane's wallet: the balance, and next to it what just happened to it. */
function Wallet({ who, f, center = WALLET_X, top = 22 }: { who: 'a' | 'b'; f: number; center?: number; top?: number }) {
  const value = walletAt(who, f);
  const last = lastEvent(who, f);
  const age = last ? f - last.at : 99;
  const bump = interpolate(age, [0, 3, 10], [1, 1, 0], clamp);
  const color = value === 0 ? MUTED : value <= LEFT ? COIN : INK;
  const tag = (() => {
    const life = last && last.at < 300 ? 36 : 14;
    if (!last || age > life) return null;
    const o = interpolate(age, [0, 3, life - 4, life], [0, 1, 1, 0], clamp);
    const Icon = last.icon;
    const tone = last.kind === 'pay' || last.kind === 'save' ? BRAND : last.kind === 'leak' || last.kind === 'nibble' ? ALARM : '#c9cbca';
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, opacity: o, transform: `translateY(${(1 - o) * 8}px)`, color: tone }}>
        {last.kind === 'save' ? <PiggyBank size={28} strokeWidth={1.6} color={BRAND} /> : Icon ? <Icon size={28} strokeWidth={1.6} color={tone} /> : null}
        {last.label ? <span style={{ color: '#c9cbca', fontWeight: 200 }}>{last.label}</span> : null}
        <span>
          {last.delta > 0 ? '+' : '−'}
          {money(last.delta)}
        </span>
        {last.kind === 'leak' ? <span>?</span> : null}
      </div>
    );
  })();
  return (
    <div style={{ position: 'absolute', left: center - 300, width: 600, top, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, fontFamily: font, fontSize: 34, fontWeight: 300 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '9px 20px',
          borderRadius: 20,
          background: 'rgba(10,13,13,0.92)',
          border: `1px solid ${value <= LEFT && value > 0 ? COIN + '88' : 'rgba(255,255,255,0.12)'}`,
          boxShadow: value <= LEFT && value > 0 ? `0 0 26px -8px ${COIN}` : undefined,
          color,
          transform: `scale(${1 + 0.06 * bump})`,
        }}
      >
        <Banknote size={34} strokeWidth={1.6} color={value === 0 ? MUTED : BRAND} />
        <span>{money(value)}</span>
      </div>
      {tag}
    </div>
  );
}

/** Short caption on top: words drift up out of a blur; the second line in the brand mint. */
function TopCaption({ f, from, to, lines }: { f: number; from: number; to: number; lines: [string, string] }) {
  if (f < from - 1 || f > to + 1) return null;
  const out = interpolate(f, [to - 10, to], [1, 0], clamp);
  let word = 0;
  return (
    <div style={{ position: 'absolute', top: 302, left: 0, right: 0, textAlign: 'center', fontFamily: font, opacity: out }}>
      {lines.map((line, row) => (
        <div key={row} style={{ fontSize: row ? 46 : 40, lineHeight: row ? '52px' : '46px', fontWeight: row ? 300 : 200 }}>
          {line.split(' ').map((text) => {
            const start = from + word * 3;
            word += 1;
            const p = interpolate(f, [start, start + 14], [0, 1], { ...clamp, easing: outCubic });
            return (
              <span
                key={text + word}
                style={{
                  display: 'inline-block',
                  margin: '0 0.12em',
                  opacity: p,
                  transform: `translateY(${(1 - p) * 18}px)`,
                  filter: `blur(${(1 - p) * 8}px)`,
                  color: row ? 'transparent' : INK,
                  backgroundImage: row ? `linear-gradient(180deg, #d4ffeb 0%, ${BRAND} 55%, ${BRAND_DEEP} 100%)` : undefined,
                  WebkitBackgroundClip: row ? 'text' : undefined,
                  backgroundClip: row ? 'text' : undefined,
                }}
              >
                {text}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function CoinSvg({ x, y, r = 12, opacity = 1 }: { x: number; y: number; r?: number; opacity?: number }) {
  return (
    <g opacity={opacity}>
      <ellipse cx={x} cy={y} rx={r} ry={r * 0.92} fill="#c99a3e" />
      <ellipse cx={x - 1} cy={y - 1.5} rx={r * 0.82} ry={r * 0.74} fill={COIN} />
      <ellipse cx={x - r * 0.3} cy={y - r * 0.35} rx={r * 0.28} ry={r * 0.18} fill="#fff6dc" opacity={0.8} />
    </g>
  );
}

function TickBadge({ size = 22 }: { size?: number }) {
  return (
    <span style={{ display: 'inline-grid', placeItems: 'center', width: size, height: size, borderRadius: size / 2, background: BRAND, flex: 'none' }}>
      <Check size={size * 0.68} strokeWidth={3} color="#07110d" />
    </span>
  );
}

function Pill({ x, y, color, opacity, scale = 1, children }: { x: number; y: number; color: string; opacity: number; scale?: number; children: React.ReactNode }) {
  if (opacity <= 0.01) return null;
  return (
    <div style={{ position: 'absolute', left: x - 160, top: y, width: 320, display: 'flex', justifyContent: 'center', opacity, transform: `scale(${scale})` }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 18px',
          borderRadius: 20,
          background: 'rgba(18,22,21,0.92)',
          border: `1px solid ${color}66`,
          boxShadow: `0 0 26px -6px ${color}88`,
          fontFamily: font,
          fontSize: 30,
          fontWeight: 300,
          color,
          whiteSpace: 'nowrap',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** The jar counter in a lane's corner. */
function Jar({ amount, color, pulse }: { amount: number; color: string; pulse: number }) {
  return (
    <div style={{ position: 'absolute', left: 30, top: 22, display: 'flex', alignItems: 'center', gap: 14, padding: '8px 16px 8px 10px', borderRadius: 18, background: 'rgba(10,13,13,0.88)', border: '1px solid rgba(255,255,255,0.08)', fontFamily: font, transform: `scale(${1 + 0.12 * pulse})`, transformOrigin: 'left center' }}>
      <svg width={44} height={54} viewBox="0 0 44 54">
        <rect x={6} y={0} width={32} height={8} rx={3} fill="#3b403f" />
        <rect x={2} y={8} width={40} height={46} rx={12} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.35)" strokeWidth={2} />
        <rect x={5} y={54 - 4 - Math.min(40, amount / 45)} width={34} height={Math.min(40, amount / 45)} rx={8} fill={COIN} opacity={amount > 0 ? 0.9 : 0} />
      </svg>
      <div>
        <div style={{ fontSize: 15, fontWeight: 300, color: MUTED, letterSpacing: '0.18em', lineHeight: '16px' }}>SAVINGS</div>
        <div style={{ fontSize: 38, lineHeight: '42px', fontWeight: 300, color, textShadow: pulse > 0.1 ? `0 0 ${20 * pulse}px ${color}` : undefined }}>€{amount.toLocaleString('en-US')}</div>
      </div>
    </div>
  );
}

/** A shop front: wall, awning, window, door and a round sign with the icon. */
function Shop({ x, icon: Icon, tint, i }: { x: number; icon: LucideIcon; tint: string; i: number }) {
  const w = 300;
  const h = 250;
  const left = x - w / 2;
  const top = GROUND - h;
  const wall = ['#1d2223', '#202526', '#1a1f20'][i % 3];
  return (
    <g>
      <rect x={left} y={top} width={w} height={h} fill={wall} />
      <rect x={left} y={top} width={w} height={4} fill="#ffffff" opacity={0.06} />
      {Array.from({ length: 6 }, (_, k) => (
        <rect key={k} x={left + 10 + k * 47} y={top + 22} width={47} height={26} fill={k % 2 ? tint : '#e9e6df'} opacity={k % 2 ? 0.55 : 0.18} />
      ))}
      <path d={`M${left + 6},${top + 48} h${w - 12}`} stroke="#000" strokeOpacity={0.3} strokeWidth={4} />
      <rect x={left + 24} y={top + 86} width={150} height={110} rx={6} fill={tint} opacity={0.1} />
      <rect x={left + 24} y={top + 86} width={150} height={110} rx={6} fill="none" stroke={tint} strokeOpacity={0.25} strokeWidth={2} />
      <rect x={left + 200} y={top + 96} width={74} height={h - 96} rx={4} fill="#121616" />
      <circle cx={left + 236} cy={top + 150} r={3} fill={tint} opacity={0.6} />
      <circle cx={x} cy={top + 66} r={30} fill="#141818" stroke={tint} strokeOpacity={0.6} strokeWidth={2} />
      <Icon x={x - 18} y={top + 48} width={36} height={36} color={tint} strokeWidth={1.8} />
      <ellipse cx={left + 100} cy={top + 140} rx={90} ry={60} fill={tint} opacity={0.05} style={{ filter: 'blur(12px)' }} />
    </g>
  );
}

function Airport({ x, tint, glow }: { x: number; tint: string; glow: number }) {
  const w = 560;
  const h = 300;
  const left = x - w / 2;
  const top = GROUND - h;
  return (
    <g>
      <rect x={left} y={top} width={w} height={h} rx={10} fill="#1b2122" />
      {Array.from({ length: 9 }, (_, k) => (
        <rect key={k} x={left + 16 + k * 60} y={top + 16} width={50} height={120} rx={3} fill="#2a3436" opacity={0.8} />
      ))}
      <rect x={left} y={top + 140} width={w} height={6} fill={tint} opacity={0.35} />
      {/* Departures board */}
      <rect x={left + 30} y={top + 168} width={250} height={92} rx={10} fill="#0c1011" stroke={tint} strokeOpacity={0.5 + 0.4 * glow} strokeWidth={2} />
      <Plane x={left + 46} y={top + 190} width={46} height={46} color={tint} strokeWidth={1.8} />
      <text x={left + 260} y={top + 228} textAnchor="end" fontFamily={font} fontSize={44} fontWeight={300} fill={INK}>
        {money(TRIP)}
      </text>
      {/* Gate */}
      <rect x={left + 360} y={top + 160} width={150} height={h - 160} rx={6} fill="#0e1314" stroke={tint} strokeOpacity={0.35} strokeWidth={2} />
      <rect x={left + 360} y={top + 160} width={150} height={h - 160} rx={6} fill={tint} opacity={0.08 + 0.2 * glow} />

    </g>
  );
}

/** B's arrival: a beach at night in the brand colours, a mint glow over the sea. */
function Beach({ f }: { f: number }) {
  const shimmer = (k: number) => 0.5 + 0.5 * Math.sin(f / 9 + k);
  const horizon = GROUND - 70;
  return (
    <g>
      <defs>
        <linearGradient id="night" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0b1314" />
          <stop offset="70%" stopColor="#12302a" />
          <stop offset="100%" stopColor="#1f4a3d" />
        </linearGradient>
        <linearGradient id="sea" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#123029" />
          <stop offset="100%" stopColor="#0a1514" />
        </linearGradient>
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={BRAND} stopOpacity={0.45} />
          <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
        </radialGradient>
      </defs>
      <rect x={0} y={0} width={1080} height={horizon} fill="url(#night)" />
      {Array.from({ length: 30 }, (_, k) => (
        <circle key={k} cx={rand(k * 5 + 2) * 1080} cy={rand(k * 7 + 4) * (horizon - 120)} r={1 + rand(k) * 1.4} fill={INK} opacity={0.25 + 0.4 * Math.abs(Math.sin(f / 20 + k))} />
      ))}
      <circle cx={720} cy={horizon - 10} r={240} fill="url(#glow)" />
      <circle cx={720} cy={horizon - 20} r={78} fill="#d6ffee" opacity={0.95} />
      <rect x={0} y={horizon} width={1080} height={70} fill="url(#sea)" />
      {Array.from({ length: 7 }, (_, k) => (
        <rect key={k} x={640 + Math.sin(k * 1.7) * 40} y={horizon + 6 + k * 9} width={160 - k * 16} height={3} rx={1.5} fill={BRAND} opacity={0.2 + 0.35 * shimmer(k)} />
      ))}
      <rect x={0} y={GROUND} width={1080} height={LANE_H - GROUND} fill="#0d1312" />
      <rect x={0} y={GROUND - 1} width={1080} height={2} fill={BRAND} opacity={0.12} />
      {/* Palm */}
      <path d={`M150,${GROUND} C165,${GROUND - 120} 175,${GROUND - 200} 205,${GROUND - 250}`} stroke="#050807" strokeWidth={14} fill="none" strokeLinecap="round" />
      {[-60, -20, 20, 60, 100].map((a, k) => {
        const sway = Math.sin(f / 20 + k) * 4;
        const r = ((a + sway) * Math.PI) / 180;
        return (
          <path
            key={k}
            d={`M205,${GROUND - 250} Q${205 + Math.cos(r) * 60},${GROUND - 250 - 40 + Math.sin(r) * 20} ${205 + Math.cos(r) * 120},${GROUND - 250 + 30 + Math.sin(r) * 40}`}
            stroke="#050807"
            strokeWidth={10}
            fill="none"
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

/** One lane: its own little world, clipped to a rounded card. */
function Lane({ top, children, border, dim = 0 }: { top: number; children: React.ReactNode; border: string; dim?: number }) {
  return (
    <div style={{ position: 'absolute', left: 24, top, width: 1032, height: LANE_H, borderRadius: 28, overflow: 'hidden', border: `1px solid ${border}`, boxShadow: '0 30px 60px -30px rgba(0,0,0,0.9)', transform: `scale(${1 - 0.03 * dim})` }}>
      <div style={{ position: 'absolute', left: -24, top: 0, width: 1080, height: LANE_H, filter: dim > 0.01 ? `saturate(${1 - 0.7 * dim})` : undefined }}>{children}</div>
      {dim > 0.01 ? <div style={{ position: 'absolute', inset: 0, background: '#050707', opacity: 0.68 * dim }} /> : null}
    </div>
  );
}

/** Far skyline that slides slowly (parallax) and the street under the figures. */
function Street({ s, tint, f, id }: { s: number; tint: string; f: number; id: string }) {
  const far = -(s * 0.25) % 1200;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0b1314" />
          <stop offset="100%" stopColor="#152220" />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={1080} height={LANE_H} fill={`url(#${id}-sky)`} />
      {[0, 1].map((rep) =>
        Array.from({ length: 12 }, (_, k) => {
          const bx = far + rep * 1200 + k * 100;
          const bh = 90 + rand(k + 3) * 150;
          return (
            <g key={`${rep}${k}`}>
              <rect x={bx} y={GROUND - bh} width={86} height={bh} fill="#111819" />
              {Array.from({ length: Math.floor(bh / 30) }, (_, w) =>
                rand(k * 7 + w) > 0.55 ? <rect key={w} x={bx + 14 + (w % 2) * 40} y={GROUND - bh + 12 + Math.floor(w / 2) * 30} width={10} height={12} fill={tint} opacity={0.25 + 0.2 * Math.sin(f / 30 + k + w)} /> : null,
              )}
            </g>
          );
        }),
      )}
      <rect x={0} y={GROUND} width={1080} height={LANE_H - GROUND} fill="#0a0c0c" />
      <rect x={0} y={GROUND - 1} width={1080} height={2} fill="#ffffff" opacity={0.08} />
      {/* Street marks: show the speed */}
      {Array.from({ length: 8 }, (_, k) => {
        const mx = ((k * 160 - s) % 1280 + 1280) % 1280 - 100;
        return <rect key={k} x={mx} y={GROUND + 30} width={70} height={4} rx={2} fill="#ffffff" opacity={0.07} />;
      })}
    </g>
  );
}

// One thing to look at, at any time.
// 0-236: both do the same, one shared wallet on top. 236-300: A only. 300-600: B only
// (saving, the year, the airport, the flight). 600-690: A only. Then both.
const FOCUS: { from: number; to: number; on: 'a' | 'b' }[] = [
  { from: 236, to: 300, on: 'a' },
  { from: 300, to: 600, on: 'b' },
  { from: 600, to: 690, on: 'a' },
];
const dimOf = (lane: 'a' | 'b', f: number) =>
  Math.max(0, ...FOCUS.filter((x) => x.on !== lane).map((x) => interpolate(f, [x.from - 6, x.from + 4, x.to - 4, x.to + 6], [0, 1, 1, 0], clamp)));
// The shared wallet on top, then each lane's own €60 once their paths split.
const sharedShown = (f: number) => interpolate(f, [228, 238], [1, 0], clamp);
const laneShown = (f: number) => Math.min(interpolate(f, [228, 238], [0, 1], clamp), interpolate(f, [336, 344], [1, 0], clamp));

export function Trip({ music = true, pad = true, guides = false }: { music?: boolean; pad?: boolean; guides?: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = scroll(f);
  const fast = interpolate(f, [338, 354, 470, 490], [0, 1, 1, 0], clamp);
  const walking = f < STOP - 6 ? 1 : interpolate(f, [STOP - 6, STOP + 4], [1, 0], clamp);
  const phase = (s / 300) * Math.PI * 2;
  const during = (from: number, to: number, ease = 6) =>
    interpolate(f, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) * interpolate(f, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });

  const phonePose: Pose = { ...STAND, lean: 10, head: 18, armBack: [58, 70], armFront: [50, 78] };
  const notePose: Pose = { ...phonePose, head: 24, armBack: [44, 84], armFront: [38, 90 + 6 * Math.sin(f * 1.4)] };
  const cheerPose: Pose = { ...STAND, armBack: [-150, 10], armFront: [150, -10], head: -12 };
  const firstBuys = MONTHS[0]!.buys;
  // A small happy hop after each purchase of month one.
  const hopAt = (lag: number) => Math.max(0, ...firstBuys.map((at) => (f - at - lag >= 0 && f - at - lag < 12 ? Math.sin(((f - at - lag) / 12) * Math.PI) : 0)));
  const paycheer = (() => {
    const t = f - 2;
    return t < 0 || t > 30 ? 0 : spring({ frame: t, fps, config: { damping: 12 } }) * interpolate(t, [18, 30], [1, 0], clamp);
  })();

  // ---- A
  let poseA = mixPose(STAND, walkPose(phase), walking);
  poseA = mixPose(poseA, cheerPose, paycheer);
  poseA = mixPose(poseA, { ...phonePose, head: 12 }, during(A_CHECK - 4, A_SIGH, 5));
  poseA = mixPose(poseA, { ...STAND, lean: 9, head: 30, armBack: [4, 6], armFront: [2, 8] }, during(A_SIGH + 2, A_IDEA, 6));
  poseA = mixPose(poseA, { ...STAND, lean: -2, head: -10, armBack: [4, 8], armFront: [40, 40] }, during(A_IDEA, A_TICK - 4, 5));
  poseA = mixPose(poseA, notePose, during(A_TICK - 4, A_COIN + 8, 4));
  const smileA = interpolate(f, [A_COIN + 12, A_COIN + 24], [0, 1], { ...clamp, easing: smooth });
  poseA = mixPose(poseA, { ...STAND, head: -12, armBack: [-40, 30], armFront: [30, 30] }, smileA);
  const hopA = hopAt(0) + (f > A_COIN + 12 && f < A_COIN + 28 ? Math.sin(((f - A_COIN - 12) / 16) * Math.PI) : 0);

  // ---- B
  const noteTimes = [...firstBuys.map((at) => at + B_LAG + 8), ...MONTHS.slice(0, 1).map((_, i) => SAVE_AT(i))];
  const tapB = Math.max(0, ...noteTimes.map((at) => during(at - 2, at + 8, 3)));
  const bWalk = interpolate(f, [B_WALK[0], B_WALK[1]], [0, 1], { ...clamp, easing: smooth });
  const bWalking = f >= B_WALK[0] && f < B_WALK[1] ? 1 : 0;
  const bPhase = phase + ((f - B_WALK[0]) / 15) * Math.PI;
  let poseB = mixPose(STAND, walkPose(phase), walking);
  poseB = mixPose(poseB, notePose, tapB * 0.8);
  poseB = mixPose(poseB, cheerPose, paycheer);
  poseB = mixPose(poseB, phonePose, during(STOP, B_WALK[0] - 2, 5));
  poseB = mixPose(poseB, walkPose(bPhase), bWalking);
  const bX = FIG_X + 470 * bWalk;
  const bGone = interpolate(f, [B_WALK[1] - 6, B_WALK[1] + 2], [1, 0], clamp);
  const beach = interpolate(f, [BEACH, BEACH + 18], [0, 1], { ...clamp, easing: smooth });
  const bOnBeach = interpolate(f, [BEACH + 14, BEACH + 26], [0, 1], clamp);
  const beachPose: Pose = { ...STAND, head: -10 + Math.sin(f / 16) * 3, armBack: [-120 + Math.sin(f / 10) * 6, 20], armFront: [20, 20] };
  const hopB = hopAt(B_LAG);

  const figGeo = (pose: Pose) => figureGeometry(0, 0, pose, 1);
  const head = (pose: Pose, x: number, lift: number) => {
    const g = figGeo(pose);
    return { x: x + K * g.head.x, y: GROUND - lift + K * g.head.y };
  };
  const hA = head(poseA, FIG_X, 18 * hopA);
  const hB = head(poseB, bX, 18 * hopB);

  const figure = (id: string, x: number, lift: number, pose: Pose, color: string, light: string, dark: string, glow: number, opacity: number, phone: { show: number; screen: string }) => {
    const g = figGeo(pose);
    const ph = { x: (g.armBack.hand.x + g.armFront.hand.x) / 2, y: (g.armBack.hand.y + g.armFront.hand.y) / 2 };
    const body = (mid: string) => (
      <Figure id={mid} x={0} floor={0} pose={pose} facing={1} color={color} light={light} dark={dark} glow={glow}>
        <g opacity={phone.show}>
          <rect x={ph.x - 18} y={ph.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} transform={`rotate(-35 ${ph.x} ${ph.y})`} />
          <rect x={ph.x - 13} y={ph.y - 28} width={26} height={50} rx={5} fill={phone.screen} opacity={0.85} transform={`rotate(-35 ${ph.x} ${ph.y})`} />
        </g>
      </Figure>
    );
    return (
      <g opacity={opacity}>
        <ellipse cx={x} cy={GROUND + 3} rx={60} ry={7} fill="#000" opacity={0.6} style={{ filter: 'blur(3px)' }} />
        <g transform={`translate(${x} ${GROUND + lift}) scale(${K} ${-K})`} opacity={0.14}>
          {body(`${id}r`)}
        </g>
        <g transform={`translate(${x} ${GROUND - lift}) scale(${K})`}>{body(id)}</g>
      </g>
    );
  };

  // What each one buys pops up in front of the face: month one large, months two and three small.
  // B's get a tick a moment later (noted). A's small "nibbles" after each month end, too.
  const pops = (who: 'a' | 'b', h: { x: number; y: number }) =>
    EVENTS[who]
      .filter((e) => (e.kind === 'buy' || e.kind === 'nibble') && e.icon)
      .map((e, n) => {
        const month = monthAt(e.at);
        if (month !== 0) return null;
        const t = f - e.at;
        const big = month === 0 && e.kind === 'buy';
        const low = e.kind === 'nibble' ? 120 : 0;
        const life = big ? 30 : 18;
        if (t < 0 || t > life) return null;
        const Icon = e.icon!;
        const color = e.kind === 'nibble' ? A_TINT : who === 'a' ? A_TINT : BRAND;
        const pop = spring({ frame: t, fps, config: { damping: 12 } });
        return (
          <div key={n} style={{ position: 'absolute', left: h.x + 60, top: h.y - 40 + low - 18 * pop, opacity: interpolate(t, [life - 5, life], [1, 0], clamp), transform: `scale(${(big ? 1 : 0.7) * (0.6 + 0.4 * pop)})`, transformOrigin: 'left center', filter: `drop-shadow(0 0 12px ${color}88)` }}>
            <div style={{ position: 'relative' }}>
              <Icon size={64} strokeWidth={1.6} color={color} />
              {who === 'b' && t >= 8 ? (
                <div style={{ position: 'absolute', right: -14, bottom: -8 }}>
                  <TickBadge size={26} />
                </div>
              ) : null}
            </div>
          </div>
        );
      });

  // Month one: B's saving made obvious. A big piggy bank labelled Savings appears, the €150
  // drops in, then it shrinks into the savings box in the corner.
  const piggy = (at: number, key: string) => {
    const t = f - at;
    if (t < -2 || t > 44) return null;
    const pop = spring({ frame: t + 2, fps, config: { damping: 11 } });
    const drop = interpolate(t, [4, 16], [0, 1], { ...clamp, easing: (q) => q * q });
    const bump = interpolate(t, [16, 20, 26], [0, 1, 0], clamp);
    const away = interpolate(t, [32, 44], [0, 1], { ...clamp, easing: smooth });
    const cx = 640 + (JAR_X - 640) * away;
    const cy = 250 + (60 - 250) * away;
    return (
      <div key={key} style={{ position: 'absolute', left: cx - 120, top: cy - 120, width: 240, height: 240, opacity: 1 - 0.8 * away, transform: `scale(${pop * (1 + 0.08 * bump) * (1 - 0.7 * away)})` }}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: -64 + 120 * drop, textAlign: 'center', fontFamily: font, fontSize: 44, fontWeight: 300, color: COIN, opacity: drop < 1 ? 1 : 0, textShadow: `0 0 16px ${COIN}aa` }}>
          +{money(LEFT)}
        </div>
        <div style={{ position: 'absolute', left: 50, top: 60, filter: `drop-shadow(0 0 ${18 + 20 * bump}px ${BRAND})` }}>
          <PiggyBank size={140} strokeWidth={1.3} color={BRAND} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 200, textAlign: 'center', fontFamily: font, fontSize: 24, fontWeight: 300, color: BRAND, letterSpacing: '0.2em' }}>SAVINGS</div>
      </div>
    );
  };

  // The €150 travelling from B's wallet to the jar (and A's, at the very end).
  const transfer = (from: number, to: number, key: string, tick: boolean) => {
    const t = interpolate(f, [from, to], [0, 1], { ...clamp, easing: outCubic });
    if (f < from || f > to + 4) return null;
    return (
      <div key={key} style={{ position: 'absolute', left: WALLET_X - 40 + (JAR_X + 20 - WALLET_X + 40) * t - 70, top: 92 - 4 * t, width: 140, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, fontFamily: font, fontSize: 42, fontWeight: 300, color: COIN, opacity: interpolate(f, [to, to + 4], [1, 0], clamp), transform: `scale(${1 - 0.3 * t})`, textShadow: `0 0 14px ${COIN}aa` }}>
        {money(LEFT)}
        {tick ? <TickBadge size={24} /> : null}
      </div>
    );
  };

  const jarB = LEFT * MONTHS.filter((_, i) => f >= LAND(i)).length;
  const jarA = f >= A_COIN + 36 ? LEFT : 0;
  const pulse = (times: number[]) => Math.max(0, ...times.map((at) => interpolate(f - at, [0, 3, 12], [0, 1, 0], clamp)));
  const pulseB = pulse(MONTHS.map((_, i) => LAND(i)));
  const pulseA = pulse([A_COIN + 36]);

  // HUD: month and goal, then the logo.
  const month = f >= NEW_YEAR ? 1 : monthAt(f) + 1;
  const flipTimes = [...MONTHS.slice(1).map((m) => m.start), NEW_YEAR];
  const flip = Math.max(0, ...flipTimes.map((t) => (f >= t ? interpolate(f - t, [0, 10], [1, 0], clamp) : 0)));
  const hudOut = interpolate(f, [FINAL - 8, FINAL], [1, 0], clamp);
  const finalIn = interpolate(f, [FINAL, FINAL + 14], [0, 1], { ...clamp, easing: outCubic });

  const sounds: { name: string; at: number; volume?: number }[] = [
    { name: 'hit', at: 0, volume: 0.5 },
    ...[0, 4, 8, 12, 16].map((d) => ({ name: 'coin', at: d, volume: 0.3 })),
    ...Array.from({ length: 34 }, (_, k) => ({ name: 'step', at: k * 15, volume: 0.12 })).filter((x) => x.at < 392),
    ...firstBuys.flatMap((at) => [
      { name: 'cash', at, volume: 0.28 },
      { name: 'cash', at: at + B_LAG, volume: 0.2 },
      { name: 'tick', at: at + B_LAG + 8, volume: 0.32 },
    ]),
    ...NIBBLES.map((_, k) => ({ name: 'cash', at: NIBBLE_AT(k), volume: 0.16 })),
    { name: 'ask', at: NIBBLE_AT(2) + 14, volume: 0.3 },
    ...[0].flatMap((i) => [
      { name: 'tick', at: SAVE_AT(i), volume: 0.38 },
      { name: 'coin', at: LAND(i), volume: 0.36 },
    ]),
    ...MONTHS.slice(1).map((_, i) => ({ name: 'coin', at: LAND(i + 1), volume: 0.18 })),
    { name: 'whoosh', at: 338, volume: 0.28 },
    { name: 'ping', at: STOP + 6, volume: 0.3 },
    { name: 'tick', at: TICKET, volume: 0.45 },
    { name: 'ask', at: A_CHECK, volume: 0.35 },
    { name: 'down', at: A_SIGH, volume: 0.18 },
    ...[0, 15, 30].map((d) => ({ name: 'step', at: B_WALK[0] + d, volume: 0.14 })),
    { name: 'plane', at: TAKEOFF - 4, volume: 0.5 },
    { name: 'ping', at: A_IDEA, volume: 0.4 },
    { name: 'page', at: NEW_YEAR, volume: 0.3 },
    { name: 'coin', at: A_LEFT, volume: 0.25 },
    { name: 'tick', at: A_TICK, volume: 0.45 },
    { name: 'coin', at: A_COIN + 12, volume: 0.4 },
    { name: 'whoosh', at: FINAL - 4, volume: 0.2 },
  ];

  const plane = (() => {
    if (f < TAKEOFF || f > TAKEOFF + 40) return null;
    const t = interpolate(f, [TAKEOFF, TAKEOFF + 36], [0, 1], { ...clamp, easing: (q) => q * q });
    const x = AIRPORT_X - s + 180 + 520 * t;
    const y = GROUND - 70 - 300 * t * t;
    return (
      <g transform={`translate(${x} ${y}) rotate(${-12 - 14 * t}) scale(${1 + 0.6 * t})`}>
        <path d="M-60,0 L50,-6 Q72,-6 72,0 Q72,6 50,6 L-60,0 Z" fill="#e9e6df" />
        <path d="M-6,-3 L-34,-40 L-20,-40 L18,-4 Z" fill="#cfcbc2" />
        <path d="M-6,3 L-34,40 L-20,40 L18,4 Z" fill="#cfcbc2" />
        <path d="M-56,-2 L-70,-22 L-60,-22 L-44,-3 Z" fill="#cfcbc2" />
        <circle cx={-66} cy={0} r={10} fill={BRAND} opacity={0.5} style={{ filter: 'blur(6px)' }} />
      </g>
    );
  })();

  const world = (tint: string, id: string) => (
    <>
      <Street s={s} tint={tint} f={f} id={id} />
      {fast > 0.05
        ? Array.from({ length: 10 }, (_, k) => {
            const y = 40 + rand(k * 3 + 1) * (GROUND - 60);
            const x = ((rand(k) * 1400 - s * 1.6) % 1400 + 1400) % 1400 - 200;
            return <rect key={k} x={x} y={y} width={140 + rand(k + 9) * 160} height={2} rx={1} fill="#ffffff" opacity={0.1 * fast} />;
          })
        : null}
      {SHOPS.map((shop) => {
        const x = shop.x - s;
        return x > -260 && x < 1340 ? (
          <g key={shop.i} transform={`translate(${x} ${GROUND}) scale(1.25) translate(${-x} ${-GROUND})`}>
            <Shop x={x} icon={shop.icon} tint={tint} i={shop.i} />
          </g>
        ) : null;
      })}
      {AIRPORT_X - s < 1600 ? (
        <g transform={`translate(${AIRPORT_X - s} ${GROUND}) scale(1.05) translate(${-(AIRPORT_X - s)} ${-GROUND})`}>
          <Airport x={AIRPORT_X - s} tint={tint} glow={id === 'b' ? during(TICKET, B_WALK[1] + 10, 6) : 0} />
        </g>
      ) : null}
    </>
  );

  const payCoins = (cx: number) => (
    <>
      {Array.from({ length: 12 }, (_, i) => {
        const t = f + 10 - i * 2;
        if (t < 0 || t > 34) return null;
        const p = interpolate(t, [0, 26], [0, 1], { ...clamp, easing: (q) => q * q });
        return <CoinSvg key={i} x={cx + (rand(i + 5) - 0.5) * 200} y={-20 + p * (GROUND - 30)} r={11 + rand(i * 3) * 5} opacity={interpolate(t, [0, 2, 26, 34], [0, 1, 1, 0])} />;
      })}
    </>
  );

  const askMark = (at: number, side: number) => {
    const t = f - at;
    if (t < 0 || t > 36) return null;
    return (
      <div key={at} style={{ position: 'absolute', left: hA.x + side - 50, top: hA.y - 70 - t * 0.8, width: 100, textAlign: 'center', fontFamily: font, fontSize: 64, fontWeight: 200, color: '#e2e4e2', opacity: interpolate(t, [0, 6, 24, 36], [0, 0.95, 0.95, 0]) }}>
        ?
      </div>
    );
  };

  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      {music ? <Sfx name="beat-trip" at={0} volume={0.5} /> : null}
      {sounds.map((x, index) => (
        <Sfx key={index} name={x.name} at={x.at} volume={(x.volume ?? 1) * 0.7} />
      ))}
      {!music && pad ? <Sfx name="pad" at={0} volume={0.5} /> : null}

      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 70% 50% at 50% 50%, #1a1f1e 0%, #0b0c0c 70%)' }} />

      {/* Lane A */}
      <Lane top={LANES.a} border="rgba(255,230,189,0.16)" dim={dimOf('a', f)}>
        <svg width={1080} height={LANE_H} style={{ position: 'absolute', inset: 0 }}>
          {world(A_TINT, 'a')}
          {payCoins(FIG_X)}
          {figure('ta', FIG_X, 18 * hopA, poseA, '#b6bbbc', '#f6f7f6', '#5f6566', 0.3 * smileA, 1, {
            show: Math.max(during(A_CHECK - 4, A_SIGH, 5), during(A_TICK - 4, A_COIN + 8, 4)),
            screen: f > A_TICK - 6 ? BRAND : '#8ec5ff',
          })}
        </svg>
        {pops('a', hA)}
        {askMark(NIBBLE_AT(2) + 14, 110)}
        <div style={{ opacity: Math.max(laneShown(f), interpolate(f, [A_LEFT - 6, A_LEFT, A_COIN + 14, A_COIN + 22], [0, 1, 1, 0], clamp)) }}>
          <Wallet who="a" f={f} />
        </div>
        <Jar amount={jarA} color={jarA > 0 ? BRAND : '#c9cbca'} pulse={pulseA} />
        {piggy(A_COIN - 4, 'a-piggy')}
        {f >= A_IDEA && f < A_TICK + 8 ? (
          <div style={{ position: 'absolute', left: hA.x + 70, top: hA.y - 110, opacity: interpolate(f, [A_TICK, A_TICK + 8], [1, 0], clamp), transform: `scale(${spring({ frame: f - A_IDEA, fps, config: { damping: 10 } })})`, filter: `drop-shadow(0 0 18px ${BRAND})` }}>
            <Lightbulb size={80} strokeWidth={1.5} color={BRAND} />
          </div>
        ) : null}
      </Lane>

      {/* Lane B */}
      <Lane top={LANES.b} border="rgba(130,240,190,0.22)" dim={dimOf('b', f)}>
        <svg width={1080} height={LANE_H} style={{ position: 'absolute', inset: 0 }}>
          <g opacity={1 - beach}>
            {world(BRAND, 'b')}
            {payCoins(FIG_X)}
            {figure('tb', bX, 18 * hopB, poseB, BRAND, '#effff7', '#2f8f65', 0.25, bGone, { show: Math.max(tapB, during(STOP, B_WALK[0] - 2, 5)), screen: BRAND })}
          </g>
          {plane}
          {beach > 0 ? (
            <g opacity={beach}>
              <Beach f={f} />
              {figure('tbb', 470, 0, beachPose, BRAND, '#effff7', '#2f8f65', 0.35, bOnBeach, { show: 0, screen: BRAND })}
            </g>
          ) : null}
        </svg>
        {beach < 1 ? pops('b', hB) : null}
        <div style={{ opacity: laneShown(f) }}>
          <Wallet who="b" f={f} />
        </div>
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${1 + 0.4 * fast})`, transformOrigin: '30px 22px' }}>
          <Jar amount={jarB} color={BRAND} pulse={pulseB} />
        </div>
        {piggy(SAVE_AT(0), 'b-piggy')}
        {MONTHS.slice(1).map((_, k) => transfer(SAVE_AT(k + 1), LAND(k + 1), `b${k + 1}`, false))}
        <Pill x={hB.x + 210} y={hB.y - 70} color={BRAND} opacity={during(TICKET, B_WALK[0] + 6, 5) * bGone} scale={0.9 + 0.1 * spring({ frame: f - TICKET, fps, config: { damping: 12 } })}>
          <Plane size={28} strokeWidth={1.8} color={BRAND} /> {money(TRIP)} <TickBadge size={24} />
        </Pill>
      </Lane>

      {/* HUD row: the month and the goal; at the end the logo takes its place */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 222, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 18, opacity: hudOut, transform: `translateX(${-230 * sharedShown(f)}px)` }}>
        <div style={{ position: 'relative', width: 70, height: 76 }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 12, background: '#f3f1ec', overflow: 'hidden', boxShadow: '0 16px 30px -14px rgba(0,0,0,0.9)' }}>
            <div style={{ height: 18, background: BRAND_DEEP }} />
            <div style={{ textAlign: 'center', fontFamily: font, fontSize: 40, lineHeight: '56px', fontWeight: 300, color: '#141616' }}>{month}</div>
          </div>
          {flip > 0 && flip < 1 ? (
            <div style={{ position: 'absolute', left: 0, right: 0, top: 18, height: 58, borderRadius: '0 0 12px 12px', background: '#e7e4dc', opacity: flip, transform: `translate(${(1 - flip) * 40}px, ${(1 - flip) * 70}px) rotate(${(1 - flip) * 40}deg)`, transformOrigin: 'top left', textAlign: 'center', fontFamily: font, fontSize: 40, lineHeight: '56px', fontWeight: 300, color: '#141616' }}>
              {f >= NEW_YEAR ? 12 : Math.max(1, month - 1)}
            </div>
          ) : null}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 18px', borderRadius: 22, background: 'rgba(18,22,21,0.9)', border: '1px solid rgba(255,255,255,0.12)', fontFamily: font, fontSize: 32, fontWeight: 300, color: INK, opacity: 1 - sharedShown(f) }}>
          <Plane size={28} strokeWidth={1.6} color={BRAND} /> {money(TRIP)}
        </div>
      </div>
      {/* The shared wallet: salary and spending are the same for both, so it is shown once */}
      <div style={{ position: 'absolute', inset: 0, opacity: sharedShown(f) }}>
        <Wallet who="a" f={f} center={600} top={232} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 226, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, opacity: finalIn, fontFamily: font }}>
        <Img src={staticFile('logo.svg')} style={{ width: 54, height: 54, borderRadius: 13 }} />
        <div>
          <div style={{ fontSize: 34, lineHeight: '38px', fontWeight: 200, color: INK }}>MindKeep</div>
          <div style={{ fontSize: 17, fontWeight: 300, color: BRAND, letterSpacing: '0.2em' }}>mindkeep.cloud</div>
        </div>
      </div>

      {/* Short captions */}
      <TopCaption f={f} from={0} to={72} lines={['Same salary.', '€2,000 a month.']} />
      <TopCaption f={f} from={76} to={164} lines={['Same spending.', 'Rent. Food. Fun.']} />
      <TopCaption f={f} from={168} to={234} lines={['End of the month:', '€150 is left.']} />
      <TopCaption f={f} from={238} to={298} lines={['One of them…', 'spends it on little things.']} />
      <TopCaption f={f} from={302} to={340} lines={['The other…', 'moves it to savings.']} />
      <TopCaption f={f} from={344} to={500} lines={['Every month,', '+€150 to savings.']} />
      <TopCaption f={f} from={506} to={600} lines={['Month 12.', 'A trip: €1,800.']} />
      <TopCaption f={f} from={604} to={FINAL - 2} lines={["It's never too late.", 'Start with €150.']} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 20, fontFamily: font, fontSize: 70, fontWeight: 200, color: INK, opacity: finalIn, transform: `translateY(${(1 - finalIn) * 16}px)` }}>
        <span style={{ color: COIN }}>€150</span>
        <span style={{ color: MUTED }}>×</span>
        <span>12</span>
        <span style={{ color: MUTED }}>=</span>
        <Plane size={72} strokeWidth={1.4} color={BRAND} style={{ filter: `drop-shadow(0 0 18px ${BRAND})` }} />
      </div>

      <Finish frame={f} />
      {guides ? <SafeZones /> : null}
    </AbsoluteFill>
  );
}
