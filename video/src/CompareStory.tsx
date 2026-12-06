import { AbsoluteFill } from 'remotion';
import { BRAND, Finish } from './Dopamine';
import { Figure, figureGeometry, type Pose } from './Figure';
import { display } from './GlassUI';
import { GREY } from './Mint';
import { MUTED, TEXT, mono } from './MoodPost';
import { Grain } from './PitStory';

// Morning story for the "compare" carousel (one still, 1080x1920). A running track at dawn:
// Grey runs his own lane, the ghost of yesterday's Grey one step behind him, and far up the track
// other people run their day 1,095. Mono palette; green only on the "+1".

const FLOOR = 1450; // Grey's lane
const FAR = 990; // the far lane, up the track
const HORIZON = 930;
const K = 0.62; // Grey and his ghost
const KF = 0.2; // the runners far away

const GREY_X = 610;
const GHOST_X = 400;

// a running stride and its opposite phase (one foot on the ground, the other kicked back)
const RUN_A: Pose = { lean: 14, head: -8, armFront: [42, 72], armBack: [-48, 66], legFront: [48, -62], legBack: [-26, -78], plant: 0.6 };
const RUN_B: Pose = { lean: 14, head: -8, armFront: [-48, 66], armBack: [42, 72], legFront: [-26, -78], legBack: [48, -62], plant: 0.6 };

function Runner({ id, x, floor, k, pose, opacity = 1, dim = false, blur = 0 }: { id: string; x: number; floor: number; k: number; pose: Pose; opacity?: number; dim?: boolean; blur?: number }) {
  const colors = dim ? { color: '#5b6573', light: '#7a8494', dark: '#3a424d' } : GREY;
  return (
    <g opacity={opacity} transform={`translate(${x} ${floor}) scale(${k}) translate(${-x} ${-floor})`} style={blur ? { filter: `blur(${blur}px)` } : undefined}>
      <ellipse cx={x} cy={floor + 3} rx={80} ry={11} fill="#000" opacity={0.55} style={{ filter: 'blur(4px)' }} />
      <Figure id={id} x={x} floor={floor} pose={pose} facing={1} {...colors} eyes="brow" mood="focused" />
    </g>
  );
}

/** Where a point of a scaled figure ends up on screen. */
const onScreen = (x: number, floor: number, k: number, p: { x: number; y: number }) => ({ x: x + (p.x - x) * k, y: floor + (p.y - floor) * k });

function Track() {
  const lanes = [HORIZON + 22, FAR + 8, 1050, 1130, 1240, 1370, FLOOR + 22, 1590];
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <defs>
        <radialGradient id="cs-dawn" cx="0.25" cy="0.7" r="0.6">
          <stop offset="0%" stopColor="#c9d2db" stopOpacity={0.16} />
          <stop offset="100%" stopColor="#c9d2db" stopOpacity={0} />
        </radialGradient>
        <linearGradient id="cs-ground" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0d1117" />
          <stop offset="100%" stopColor="#04060a" />
        </linearGradient>
      </defs>
      <rect width={1080} height={1920} fill="#03050a" />
      <rect y={560} width={1080} height={HORIZON - 560} fill="url(#cs-dawn)" />
      {/* the sun just above the horizon, pale */}
      <circle cx={250} cy={HORIZON - 110} r={44} fill="#e6ebf1" opacity={0.55} style={{ filter: 'blur(1px)' }} />
      <circle cx={250} cy={HORIZON - 110} r={160} fill="#e6ebf1" opacity={0.08} style={{ filter: 'blur(30px)' }} />
      {/* far hills */}
      <path d={`M 0 ${HORIZON - 30} Q 220 ${HORIZON - 90} 460 ${HORIZON - 40} T 1080 ${HORIZON - 50} L 1080 ${HORIZON} L 0 ${HORIZON} Z`} fill="#080b10" />
      <rect y={HORIZON} width={1080} height={1920 - HORIZON} fill="url(#cs-ground)" />
      <rect y={HORIZON} width={1080} height={2} fill="#fff" opacity={0.06} />
      {lanes.map((y, i) => (
        <rect key={i} y={y} width={1080} height={i > 4 ? 3 : 2} fill="#fff" opacity={0.05 + i * 0.012} />
      ))}
      {/* lane numbers painted on the track */}
      <text x={60} y={FLOOR - 4} fill="#fff" opacity={0.07} fontFamily={mono} fontWeight={700} fontSize={56}>
        1
      </text>
    </svg>
  );
}

export function CompareStory() {
  const grey = figureGeometry(GREY_X, FLOOR, RUN_A, 1);
  const ghost = figureGeometry(GHOST_X, FLOOR, RUN_B, 1);
  const gHead = onScreen(GREY_X, FLOOR, K, grey.head);
  const hHead = onScreen(GHOST_X, FLOOR, K, ghost.head);
  // the step between them: from the ghost's front foot to Grey's front foot
  const fGhost = onScreen(GHOST_X, FLOOR, K, ghost.legBack.foot);
  const fGrey = onScreen(GREY_X, FLOOR, K, grey.legFront.foot);
  const far = [800, 870, 945];
  return (
    <AbsoluteFill style={{ background: '#03050a' }}>
      <Track />
      <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        {far.map((x, i) => (
          <Runner key={x} id={`cs-far-${i}`} x={x} floor={FAR} k={KF} pose={i % 2 ? RUN_B : RUN_A} dim opacity={0.55} blur={1.2} />
        ))}
        <Runner id="cs-ghost" x={GHOST_X} floor={FLOOR} k={K} pose={RUN_B} opacity={0.22} blur={1.5} />
        <Runner id="cs-grey" x={GREY_X} floor={FLOOR} k={K} pose={RUN_A} />
        {/* +1: the distance from yesterday */}
        <g>
          <line x1={fGhost.x} y1={FLOOR + 46} x2={fGrey.x} y2={FLOOR + 46} stroke={BRAND} strokeWidth={3} opacity={0.9} />
          <line x1={fGhost.x} y1={FLOOR + 34} x2={fGhost.x} y2={FLOOR + 58} stroke={BRAND} strokeWidth={3} opacity={0.9} />
          <line x1={fGrey.x} y1={FLOOR + 34} x2={fGrey.x} y2={FLOOR + 58} stroke={BRAND} strokeWidth={3} opacity={0.9} />
          <line x1={fGhost.x} y1={FLOOR + 46} x2={fGrey.x} y2={FLOOR + 46} stroke={BRAND} strokeWidth={10} opacity={0.25} style={{ filter: 'blur(6px)' }} />
        </g>
      </svg>
      {/* labels, like the post's YESTERDAY / TODAY cards */}
      <div style={{ position: 'absolute', left: hHead.x, top: hHead.y - 92, transform: 'translateX(-50%)', fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.3em', color: MUTED, opacity: 0.8 }}>YESTERDAY</div>
      <div style={{ position: 'absolute', left: gHead.x, top: gHead.y - 92, transform: 'translateX(-50%)', fontFamily: mono, fontWeight: 700, fontSize: 18, letterSpacing: '0.3em', color: TEXT }}>TODAY</div>
      <div style={{ position: 'absolute', left: 880, top: FAR - 150, transform: 'translateX(-50%)', fontFamily: mono, fontWeight: 700, fontSize: 15, letterSpacing: '0.24em', color: MUTED, opacity: 0.6, whiteSpace: 'nowrap' }}>THEIR DAY 1,095</div>
      <div style={{ position: 'absolute', left: (fGhost.x + fGrey.x) / 2, top: FLOOR + 66, transform: 'translateX(-50%)', fontFamily: display, fontWeight: 600, fontSize: 40, color: BRAND, textShadow: '0 0 22px rgba(130,240,190,0.45)' }}>+1</div>
      {/* text */}
      <div style={{ position: 'absolute', left: 72, right: 72, top: 236, display: 'flex', justifyContent: 'space-between', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.34em', color: MUTED }}>
        <span>SMALL STEP</span>
        <span style={{ opacity: 0.7 }}>MINDKEEP</span>
      </div>
      <div style={{ position: 'absolute', left: 72, right: 72, top: 290, fontFamily: display, fontWeight: 600, fontSize: 74, lineHeight: 1.04, letterSpacing: '-0.02em', color: TEXT }}>
        don't race
        <br />
        their lane.
        <br />
        <span style={{ color: MUTED }}>race your yesterday.</span>
      </div>
      <div style={{ position: 'absolute', left: 72, right: 72, top: 1606, fontFamily: display, fontWeight: 400, fontSize: 32, lineHeight: 1.3, color: MUTED }}>one step past yesterday is a win.</div>
      <div style={{ position: 'absolute', left: 72, top: 1662, fontFamily: mono, fontWeight: 700, fontSize: 17, letterSpacing: '0.26em', color: '#5d6672' }}>NEW POST TODAY · COMPARISON</div>
      <Grain />
      <Finish frame={0} />
    </AbsoluteFill>
  );
}
