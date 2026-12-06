import { figureGeometry, type Pose } from './Figure';

/** Shorter torso than the classic Figure, in proportion to the big head. */
export const HERO_TORSO = 0.78;

type Pt = { x: number; y: number };

/**
 * The premium version of Figure: same shapes and poses, with shaded limbs, a glossy head,
 * an expressive eye (slanted brow + pupil) and arms that grow out of the body.
 */
export function Hero({
  id,
  x,
  floor,
  pose,
  color,
  light,
  dark,
  glow = 0,
  facing = 1,
  mood = 'focused',
}: {
  id: string;
  x: number;
  floor: number;
  pose: Pose;
  color: string;
  light: string;
  dark: string;
  glow?: number;
  facing?: 1 | -1;
  mood?: 'focused' | 'sad' | 'calm';
}) {
  const g = figureGeometry(x, floor, pose, facing, HERO_TORSO);
  const pts = (p: Pt[], dx = 0, dy = 0) => p.map((q) => `${q.x + dx},${q.y + dy}`).join(' ');
  const limb = (p: Pt[], base: string, w: number, back = false) => (
    <>
      <polyline points={pts(p)} fill="none" stroke={dark} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={pts(p, -w * 0.07, -w * 0.08)} fill="none" stroke={base} strokeWidth={w * 0.78} strokeLinecap="round" strokeLinejoin="round" opacity={back ? 0.6 : 1} />
      <polyline points={pts(p, -w * 0.17, -w * 0.2)} fill="none" stroke={light} strokeWidth={w * 0.26} strokeLinecap="round" strokeLinejoin="round" opacity={back ? 0.2 : 0.7} filter={`url(#${id}-soft)`} />
    </>
  );
  // Arms start a little inside the torso so they grow out of the body.
  const root = (hand: Pt, elbow: Pt): Pt[] => [{ x: g.shoulder.x - facing * 4, y: g.shoulder.y + 10 }, elbow, hand];

  // Eye on the facing side of the head: slanted brow over a pupil.
  const R = 76;
  const e = { x: g.head.x + facing * R * 0.46, y: g.head.y + R * 0.06 };
  const brow = mood === 'sad' ? -1 : mood === 'calm' ? 0 : 1; // inner end down = focused
  const browA = { x: e.x - facing * 15, y: e.y - 20 - brow * 6 };
  const browB = { x: e.x + facing * 13, y: e.y - 20 + brow * 6 };

  return (
    <g style={{ filter: glow ? `drop-shadow(0 0 ${24 * glow}px ${color})` : undefined }}>
      <defs>
        <radialGradient id={`${id}-head`} cx={facing === 1 ? 0.34 : 0.66} cy="0.28" r="0.8">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="35%" stopColor={light} />
          <stop offset="70%" stopColor={color} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
        <filter id={`${id}-soft`}>
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      {limb([g.hip, g.legBack.knee, g.legBack.foot], dark, 38, true)}
      {limb(root(g.armBack.hand, g.armBack.elbow), dark, 34, true)}
      {limb([g.hip, g.legFront.knee, g.legFront.foot], color, 38)}
      {limb(root(g.armFront.hand, g.armFront.elbow), color, 34)}
      {/* torso drawn over the arm and leg roots: thicker at the pelvis, soft shoulders */}
      {limb([g.hip, g.neck], color, 58)}
      <circle cx={g.head.x} cy={g.head.y} r={R} fill={`url(#${id}-head)`} />
      <ellipse cx={g.head.x - facing * 26} cy={g.head.y - 34} rx={20} ry={11} fill="#fff" opacity={0.55} filter={`url(#${id}-soft)`} />
      <line x1={browA.x} y1={browA.y} x2={browB.x} y2={browB.y} stroke="#121414" strokeWidth={6} strokeLinecap="round" />
      <circle cx={e.x} cy={e.y} r={7} fill="#121414" />
      <circle cx={e.x - facing * 2} cy={e.y - 2.5} r={2} fill="#fff" opacity={0.85} />
    </g>
  );
}
