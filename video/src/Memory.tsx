import { Check, Heart, MessageCircle, Play, ThumbsUp } from 'lucide-react';
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  A_X,
  B_X,
  BRAND,
  BRAND_DEEP,
  BrandLogo,
  CENTER,
  Caption,
  FLOOR,
  Finish,
  INK,
  Label,
  MUTED,
  Meter,
  Reflection,
  Room,
  Sfx,
  clamp,
  font,
  outCubic,
  smooth,
  track,
} from './Dopamine';
import { Figure, STAND, figureGeometry, mixPose, type Pose } from './Figure';

// Second reel, same room and the same two people: both learn the same lesson, only one gets the
// 3 / 7 / 30 day reminders. The memory meters follow a forgetting curve.
export const MEMORY_FRAMES = 600; // 20 s at 30 fps, on the same 120 BPM grid as the soundtrack

const COPY = {
  intro: ['Two people.', 'Same lesson.'],
  fade: ['Memory fades', 'in days.'],
  remind: ['One gets reminded.', 'Day 3. Day 7. Day 30.'],
  test: ['Test day.', 'One forgot. One knew.'],
  outro: ['Learn it once.', 'Keep it for good.'],
  a: 'Reads it once',
  b: 'Reviews 3 · 7 · 30',
  meter: 'Memory',
  lesson: 'Spanish verbs',
  site: 'mindkeep.cloud',
};

const DAYS_FROM = 90; // day 0 of the lesson
const TEST = 338; // test day
// B's reviews: when they happen (frame), on which day, and how long the memory lasts afterwards.
const REVIEWS = [
  { at: 150, day: 3, keep: 7 },
  { at: 210, day: 7, keep: 20 },
  { at: 290, day: 30, keep: 90 },
];
const ASKS = [362, 392, 418]; // A cannot remember
const ANSWER = 372; // B knows
const CHEER = 420;
const SIT = 432;
const HITS = Array.from({ length: 9 }, (_, i) => 112 + i * 24);
const HIT_ICONS = [Heart, ThumbsUp, Play, Heart, MessageCircle, Heart, ThumbsUp, Play, Heart];

/** Day of the lesson at a frame: 0 → 3 → 7 → 30, faster as the weeks go by. */
function dayAt(f: number) {
  if (f < 150) return interpolate(f, [DAYS_FROM, 150], [0, 3], clamp);
  if (f < 210) return interpolate(f, [150, 210], [3, 7], clamp);
  return interpolate(f, [210, 290], [7, 30], clamp);
}

/** Share remembered `days` after learning, for a memory that lasts `keep` days. */
const curve = (days: number, keep: number) => 100 * (0.1 + 0.9 * Math.exp(-days / keep));
const learned = (f: number) => interpolate(f, [30, 84], [24, 100], { ...clamp, easing: outCubic });

function memoryA(f: number) {
  if (f < DAYS_FROM) return learned(f);
  return curve(dayAt(f), 2.6);
}

function memoryB(f: number) {
  if (f < DAYS_FROM) return learned(f);
  const day = dayAt(f);
  let value = curve(day, 2.6);
  for (const review of REVIEWS) {
    if (f < review.at) break;
    const p = interpolate(f, [review.at + 6, review.at + 30], [0, 1], { ...clamp, easing: outCubic });
    value += (curve(Math.max(0, day - review.day), review.keep) - value) * p;
  }
  return value;
}

/** The app's reminder dropping in above B's head. */
function Reminder({ x, y, day, t }: { x: number; y: number; day: number; t: number }) {
  if (t < 0 || t > 56) return null;
  const inP = interpolate(t, [0, 12], [0, 1], { ...clamp, easing: outCubic });
  const out = interpolate(t, [44, 56], [1, 0], clamp);
  return (
    <div
      style={{
        position: 'absolute',
        left: x - 132,
        top: y - 40 * (1 - inP),
        width: 264,
        opacity: inP * out,
        transform: `scale(${0.9 + 0.1 * inP})`,
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '14px 16px',
        boxSizing: 'border-box',
        borderRadius: 20,
        background: 'rgba(22,26,25,0.92)',
        border: `1px solid ${BRAND}55`,
        boxShadow: `0 18px 40px -12px rgba(0,0,0,0.8), 0 0 30px -6px ${BRAND}66`,
        fontFamily: font,
      }}
    >
      <Img src={staticFile('logo.svg')} style={{ width: 40, height: 40, borderRadius: 10, flex: 'none' }} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 21, fontWeight: 400, color: INK, whiteSpace: 'nowrap' }}>Review · Day {day}</div>
        <div style={{ marginTop: 2, fontSize: 17, fontWeight: 300, color: MUTED, whiteSpace: 'nowrap' }}>{COPY.lesson}</div>
      </div>
    </div>
  );
}

/** Centre: the day counter over a 0 · 3 · 7 · 30 track, then the test card. */
function Timeline({ frame }: { frame: number }) {
  const { fps } = useVideoConfig();
  const shown = interpolate(frame, [84, 100], [0, 1], clamp) * interpolate(frame, [326, 338], [1, 0], clamp);
  const day = dayAt(frame);
  const left = CENTER - 150;
  const width = 300;
  const pos = (d: number) => left + width * Math.sqrt(d / 30);
  const testIn = interpolate(frame, [TEST, TEST + 14], [0, 1], { ...clamp, easing: outCubic }) * interpolate(frame, [448, 460], [1, 0], clamp);
  const answered = spring({ frame: frame - ANSWER, fps, config: { damping: 14 } });
  return (
    <>
      <div style={{ position: 'absolute', left: left - 40, top: 880, width: width + 80, opacity: shown, fontFamily: font, textAlign: 'center' }}>
        <div style={{ fontSize: 18, fontWeight: 300, color: MUTED, ...track(0.3) }}>DAY</div>
        <div style={{ fontSize: 76, lineHeight: '84px', fontWeight: 200, color: INK }}>{Math.floor(day + 0.001)}</div>
      </div>
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, opacity: shown }}>
        <line x1={left} x2={left + width} y1={1060} y2={1060} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={3} strokeLinecap="round" />
        <line x1={left} x2={pos(day)} y1={1060} y2={1060} stroke={BRAND} strokeOpacity={0.55} strokeWidth={3} strokeLinecap="round" />
        {[0, ...REVIEWS.map((r) => r.day)].map((d, i) => {
          const review = REVIEWS.find((r) => r.day === d);
          const lit = review ? spring({ frame: frame - review.at, fps, config: { damping: 12 } }) : 1;
          return (
            <g key={d}>
              <circle cx={pos(d)} cy={1060} r={9 + 3 * lit} fill={lit > 0.05 ? BRAND : '#1c1f1e'} fillOpacity={i === 0 ? 0.5 : lit} stroke={BRAND} strokeOpacity={0.6} strokeWidth={2} />
              <text x={pos(d)} y={1102} textAnchor="middle" fontFamily={font} fontSize={20} fontWeight={300} fill={lit > 0.5 && i > 0 ? BRAND : MUTED}>
                {d}
              </text>
            </g>
          );
        })}
        <circle cx={pos(day)} cy={1060} r={6} fill={INK} />
      </svg>
      {/* The test */}
      <div
        style={{
          position: 'absolute',
          left: CENTER - 150,
          top: 930,
          width: 300,
          padding: '20px 0 22px',
          borderRadius: 22,
          background: 'rgba(22,26,25,0.85)',
          border: '1px solid rgba(255,255,255,0.1)',
          textAlign: 'center',
          fontFamily: font,
          opacity: testIn,
          transform: `translateY(${(1 - testIn) * 24}px)`,
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 300, color: MUTED, ...track(0.3) }}>TEST</div>
        <div style={{ marginTop: 8, fontSize: 30, fontWeight: 300, color: INK }}>{COPY.lesson}</div>
        <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center', gap: 10 }}>
          {['ser', 'ir', 'tener'].map((word, i) => {
            const ok = interpolate(frame, [ANSWER + i * 6, ANSWER + i * 6 + 8], [0, 1], clamp);
            return (
              <span
                key={word}
                style={{
                  padding: '6px 14px',
                  borderRadius: 14,
                  fontSize: 20,
                  fontWeight: 300,
                  color: ok > 0.5 ? '#07110d' : INK,
                  background: `rgba(130,240,190,${ok})`,
                  border: `1px solid ${ok > 0.5 ? BRAND : 'rgba(255,255,255,0.18)'}`,
                  transform: `scale(${1 + 0.08 * Math.sin(Math.PI * ok) * answered})`,
                }}
              >
                {word}
              </span>
            );
          })}
        </div>
      </div>
    </>
  );
}

/** `music`: the soundtrack under the effects. The clean cut keeps a calm pad for an in-app sound. */
export function Memory({ music = true }: { music?: boolean }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const lampA =
    interpolate(frame, [6, 14], [0, 1], clamp) *
    interpolate(frame, [400, 460], [1, 0.3], clamp) *
    (frame > 455 && frame < 470 && frame % 4 < 2 ? 0.4 : 1);
  const lampB = Math.min(1, interpolate(frame, [20, 28], [0, 1], clamp) * interpolate(frame, [400, 460], [1, 1.2], clamp));

  const during = (from: number, to: number, ease = 9) =>
    interpolate(frame, [from - ease, from + ease], [0, 1], { ...clamp, easing: smooth }) *
    interpolate(frame, [to - ease, to + ease], [1, 0], { ...clamp, easing: smooth });
  const wave = (from: number, period: number) => (1 - Math.cos(((frame - from) / period) * Math.PI * 2)) / 2;
  const breathe = Math.sin(frame / 14) * 1.2;

  // Reading a book, standing.
  const readPose: Pose = { ...STAND, lean: 4, head: 18 + Math.sin(frame / 12) * 2, armBack: [36, 78], armFront: [34, 82] };
  const firstRead = interpolate(frame, [84, 100], [1, 0], { ...clamp, easing: smooth });

  // ---- A: reads once, then lives on the phone; on test day cannot remember and gives up.
  const phonePose: Pose = { ...STAND, lean: 16, head: 22, armBack: [58, 70], armFront: [50, 78] };
  const lookAround = Math.sin((frame - TEST) / 9) * 10;
  const thinkPose: Pose = { ...STAND, lean: 3, head: 4 + lookAround, armBack: [8, 14], armFront: [112, 78] };
  const giveUpPose: Pose = { lean: 24, head: 34, armBack: [72, -52], armFront: [66, -46], legBack: [128, -100], legFront: [136, -108], plant: 0.75 };
  let poseA = mixPose(STAND, readPose, firstRead);
  poseA = mixPose(poseA, phonePose, during(104, TEST - 6));
  poseA = mixPose(poseA, thinkPose, during(TEST + 6, SIT + 4));
  poseA = mixPose(poseA, giveUpPose, interpolate(frame, [SIT, SIT + 34], [0, 1], { ...clamp, easing: smooth }));
  poseA = { ...poseA, lean: poseA.lean + breathe, armFront: [poseA.armFront[0], poseA.armFront[1] + during(110, TEST - 10) * Math.sin(frame / 3) * 4] };
  const geoA = figureGeometry(A_X, FLOOR, poseA, 1);
  const phone = { x: (geoA.armBack.hand.x + geoA.armFront.hand.x) / 2, y: (geoA.armBack.hand.y + geoA.armFront.hand.y) / 2 };
  const phoneIn = during(108, TEST - 8, 6);
  const screenLight = phoneIn * (0.55 + 0.45 * Math.abs(Math.sin(frame / 5)));
  const dimA = interpolate(frame, [400, 460], [1, 0.5], clamp);

  // ---- B: reads, then picks the book up again each time the reminder comes.
  const reviewing = Math.max(...REVIEWS.map((r) => during(r.at, r.at + 42, 8)));
  const handUp = during(ANSWER - 4, CHEER - 6, 8);
  let poseB = mixPose(STAND, readPose, Math.max(firstRead, reviewing));
  poseB = mixPose(poseB, { ...STAND, head: -8, armBack: [8, 12], armFront: [168, -6] }, handUp);
  const cheer = spring({ frame: frame - CHEER, fps, config: { damping: 12, mass: 0.8 } });
  poseB = mixPose(poseB, { ...STAND, armBack: [-148, 12], armFront: [148, -12], head: -12 }, Math.max(0, cheer));
  poseB = { ...poseB, lean: poseB.lean + breathe * (1 - reviewing) };
  const geoB = figureGeometry(B_X, FLOOR, poseB, -1);
  const doneReviews = REVIEWS.filter((r) => frame >= r.at + 20).length;
  const glowB = interpolate(frame, [60, 120], [0.1, 0.25], clamp) + doneReviews * 0.2 + 0.25 * Math.max(0, cheer);

  const book = (geo: ReturnType<typeof figureGeometry>, facing: 1 | -1, open: number, turnAt: number[]) => {
    const s = -facing; // pages open towards the back of the figure
    const at = { x: (geo.armBack.hand.x + geo.armFront.hand.x) / 2 - 6 * s, y: geo.armBack.hand.y - 6 };
    const page = Math.max(0, ...turnAt.map((t) => (frame > t && frame < t + 20 ? wave(t, 20) : 0)));
    return (
      <g opacity={open}>
        <path d={`M${at.x},${at.y} L${at.x - 62 * s},${at.y - 34} L${at.x - 62 * s},${at.y + 18} L${at.x},${at.y + 52} Z`} fill="#f3f1ec" />
        <path d={`M${at.x},${at.y} L${at.x + 54 * s},${at.y - 40} L${at.x + 54 * s},${at.y + 12} L${at.x},${at.y + 52} Z`} fill="#d9d6ce" />
        <path
          d={`M${at.x},${at.y} L${at.x + s * (-62 + 116 * page)},${at.y - 34 - 46 * Math.sin(Math.PI * page)} L${at.x + s * (-62 + 116 * page)},${at.y + 18 - 46 * Math.sin(Math.PI * page)} L${at.x},${at.y + 52} Z`}
          fill="#ffffff"
          opacity={page > 0 ? 0.9 : 0}
        />
      </g>
    );
  };

  const figures = (reflection: boolean) => (
    <>
      <g opacity={dimA}>
        <Figure id={reflection ? 'ar' : 'a'} x={A_X} floor={FLOOR} pose={poseA} facing={1} color="#b6bbbc" light="#f6f7f6" dark="#5f6566">
          {book(geoA, 1, firstRead, [36, 64])}
          <g opacity={phoneIn}>
            {reflection ? null : <circle cx={geoA.head.x + 30} cy={geoA.head.y + 40} r={120} fill="#7fb6ff" opacity={0.2 * screenLight} style={{ filter: 'blur(30px)' }} />}
            <rect x={phone.x - 18} y={phone.y - 34} width={36} height={62} rx={8} fill="#0d1014" stroke="#3a4148" strokeWidth={3} transform={`rotate(-35 ${phone.x} ${phone.y})`} />
            <rect x={phone.x - 13} y={phone.y - 28} width={26} height={50} rx={5} fill="#8ec5ff" opacity={screenLight} transform={`rotate(-35 ${phone.x} ${phone.y})`} />
          </g>
        </Figure>
      </g>
      <Figure id={reflection ? 'br' : 'b'} x={B_X} floor={FLOOR} pose={poseB} facing={-1} color={BRAND} light="#effff7" dark="#2f8f65" glow={reflection ? 0 : glowB}>
        {book(geoB, -1, Math.max(firstRead, reviewing), [40, 66, ...REVIEWS.map((r) => r.at + 12)])}
      </Figure>
    </>
  );

  const valueA = memoryA(frame);
  const valueB = memoryB(frame);
  const labelsIn = interpolate(frame, [24, 44], [0, 1], clamp);
  const push = interpolate(frame, [0, MEMORY_FRAMES], [1, 1.03], { ...clamp, easing: Easing.inOut(Easing.sin) });

  const sounds: { name: string; at: number; volume?: number }[] = [
    { name: 'pad', at: 0, volume: 0.7 },
    { name: 'lamp', at: 6, volume: 0.35 },
    { name: 'lamp', at: 20, volume: 0.35 },
    ...[36, 64].map((at) => ({ name: 'page', at, volume: 0.4 })),
    ...[84, 206, 334, 462].map((at) => ({ name: 'whoosh', at: at - 4, volume: 0.22 })),
    ...REVIEWS.flatMap((r) => [
      { name: 'ping', at: r.at - 14, volume: 0.5 },
      { name: 'page', at: r.at + 12, volume: 0.45 },
      { name: 'tick', at: r.at + 24, volume: 0.6 },
    ]),
    ...ASKS.map((at) => ({ name: 'ask', at, volume: 0.42 })),
    ...[0, 6, 12].map((d) => ({ name: 'tick', at: ANSWER + d, volume: 0.5 })),
    { name: 'win', at: CHEER, volume: 0.45 },
    { name: 'down', at: SIT + 2, volume: 0.4 },
    { name: 'thump', at: SIT + 24, volume: 0.6 },
    { name: 'buzz', at: 455, volume: 0.3 },
  ];

  return (
    <AbsoluteFill style={{ background: '#0b0c0c', fontFamily: font }}>
      {music ? <Sfx name="beat-memory" at={0} volume={0.55} /> : null}
      {sounds
        .filter((sound) => !(music && sound.name === 'pad'))
        .map((sound, index) => (
          <Sfx key={index} {...sound} />
        ))}

      <AbsoluteFill style={{ transform: `scale(${push})`, transformOrigin: '50% 50%' }}>
        <Room frame={frame} lampA={lampA} lampB={lampB}>
          <Reflection>{figures(true)}</Reflection>
          {figures(false)}
        </Room>

        {/* Likes flying out of A's phone */}
        {HITS.map((hit, index) => {
          const t = frame - hit;
          if (t < 0 || t > 30 || hit > TEST - 20) return null;
          const Icon = HIT_ICONS[index]!;
          const drift = (index % 2 ? 1 : -1) * 26;
          return (
            <div
              key={hit}
              style={{
                position: 'absolute',
                left: phone.x + 10 + drift * (t / 30),
                top: phone.y - 70 - t * 5,
                opacity: interpolate(t, [0, 4, 20, 30], [0, 0.85, 0.85, 0]),
                transform: `scale(${interpolate(t, [0, 6], [0.4, 1], clamp)})`,
                color: '#ff7a8a',
                filter: 'drop-shadow(0 0 10px rgba(255,122,138,0.8))',
              }}
            >
              <Icon size={34} strokeWidth={1.8} fill={Icon === Heart ? '#ff7a8a' : 'none'} />
            </div>
          );
        })}

        {/* A cannot remember */}
        {ASKS.map((at, index) => {
          const t = frame - at;
          if (t < 0 || t > 40) return null;
          const side = [-116, 116, -116][index]!;
          return (
            <div
              key={at}
              style={{
                position: 'absolute',
                left: geoA.head.x + side - 60,
                top: geoA.head.y - 60 - t * 0.9,
                width: 120,
                textAlign: 'center',
                fontSize: 62,
                fontWeight: 200,
                color: '#e2e4e2',
                opacity: interpolate(t, [0, 6, 26, 40], [0, 0.95, 0.95, 0]),
                transform: `scale(${interpolate(t, [0, 8], [0.5, 1], { ...clamp, easing: outCubic })})`,
              }}
            >
              ?
            </div>
          );
        })}
        {/* B knows the answer */}
        {(() => {
          const t = frame - ANSWER;
          if (t < 0 || t > 56) return null;
          const pop = spring({ frame: t, fps, config: { damping: 11 } });
          return (
            <div
              style={{
                position: 'absolute',
                left: geoB.head.x - 34,
                top: geoB.head.y - 170,
                width: 68,
                height: 68,
                borderRadius: 34,
                display: 'grid',
                placeItems: 'center',
                background: BRAND,
                boxShadow: `0 0 30px ${BRAND}aa`,
                opacity: interpolate(t, [40, 56], [1, 0], clamp),
                transform: `scale(${pop})`,
              }}
            >
              <Check size={40} strokeWidth={3} color="#07110d" />
            </div>
          );
        })()}

        {REVIEWS.map((r) => (
          <Reminder key={r.at} x={B_X} y={geoB.head.y - 220} day={r.day} t={frame - (r.at - 16)} />
        ))}

        <Timeline frame={frame} />

        <Label x={A_X} text={COPY.a} color="#e2e4e2" opacity={labelsIn * dimA} />
        <Label x={B_X} text={COPY.b} color={BRAND} opacity={labelsIn} />

        <Meter x={A_X} value={valueA} from="#6c7271" to={valueA < 30 ? '#ff7a8a' : '#d4d8d7'} label={COPY.meter} frame={frame} />
        <Meter x={B_X} value={valueB} from={BRAND_DEEP} to={BRAND} label={COPY.meter} frame={frame} />

        <Caption frame={frame} from={0} to={78} lines={COPY.intro} accent />
        <Caption frame={frame} from={84} to={206} lines={COPY.fade} />
        <Caption frame={frame} from={208} to={332} lines={COPY.remind} accent />
        <Caption frame={frame} from={338} to={460} lines={COPY.test} accent />
        <Caption frame={frame} from={466} to={MEMORY_FRAMES + 20} lines={COPY.outro} accent />

        <BrandLogo frame={frame} outroAt={478} site={COPY.site} />
      </AbsoluteFill>

      <Finish frame={frame} />
    </AbsoluteFill>
  );
}
