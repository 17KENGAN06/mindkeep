import { staticFile } from 'remotion';
import { figureGeometry, type Pose } from './Figure';
import { HERO_TORSO } from './HeroFigure';

/**
 * Cut-out puppet built from the user's painted PNG parts (public/characters/<variant>/).
 * Joints come from the same figureGeometry as Figure / Hero, so all existing poses work.
 * Each part has a start and end point in its own image pixels; it is rotated and scaled
 * so those points land on the two joints of its segment.
 */
type Pt = { x: number; y: number };
type Part = { file: string; w: number; h: number; a: Pt; b: Pt };

const parts = (v: 'gray' | 'green') => {
  const s = v === 'green' ? '_green' : '';
  const p = (n: string) => `characters/${v}/${n}${s}.png`;
  const thigh: Part = { file: p('05_thigh'), w: 266, h: 416, a: { x: 133, y: 95 }, b: { x: 133, y: 345 } };
  return {
    head: { file: p('01_head_with_eye'), w: 449, h: 451, c: { x: 225, y: 215 }, r: 185 },
    torso: { file: p('02_torso'), w: 312, h: 509, a: { x: 156, y: 425 }, b: { x: 156, y: 80 } } as Part, // hip -> neck
    joint: { file: p('03_shoulder_joint'), w: 232, h: 240, c: { x: 116, y: 120 }, r: 80 },
    upperArm: thigh,
    forearm: { file: p('04_forearm_with_hand'), w: 245, h: 476, a: { x: 105, y: 90 }, b: { x: 120, y: 385 } } as Part,
    thigh,
    shin: { file: p('06_lower_leg_with_foot'), w: 281, h: 471, a: { x: 118, y: 85 }, b: { x: 128, y: 418 } } as Part,
  };
};

const ang = (p: Pt, q: Pt) => Math.atan2(q.y - p.y, q.x - p.x);
const dist = (p: Pt, q: Pt) => Math.hypot(q.x - p.x, q.y - p.y);

/** Places `part` so its a->b axis runs from `from` to `to`; `thin` narrows it across. */
function Seg({ part, from, to, thin = 1, shade = 0 }: { part: Part; from: Pt; to: Pt; thin?: number; shade?: number }) {
  const k = dist(from, to) / dist(part.a, part.b);
  const rot = ((ang(from, to) - ang(part.a, part.b)) * 180) / Math.PI;
  return (
    <g transform={`translate(${from.x} ${from.y}) rotate(${rot}) scale(${k * thin} ${k}) translate(${-part.a.x} ${-part.a.y})`}>
      <image href={staticFile(part.file)} width={part.w} height={part.h} style={{ filter: shade ? `brightness(${1 - shade})` : undefined }} />
    </g>
  );
}

function Ball({ file, w, h, c, r, at, radius, rot = 0, flip = false }: { file: string; w: number; h: number; c: Pt; r: number; at: Pt; radius: number; rot?: number; flip?: boolean }) {
  const k = radius / r;
  return (
    <g transform={`translate(${at.x} ${at.y}) rotate(${rot}) scale(${flip ? -k : k} ${k}) translate(${-c.x} ${-c.y})`}>
      <image href={staticFile(file)} width={w} height={h} />
    </g>
  );
}

export function Puppet({
  variant,
  x,
  floor,
  pose,
  facing = 1,
  glow = 0,
}: {
  variant: 'gray' | 'green';
  x: number;
  floor: number;
  pose: Pose;
  facing?: 1 | -1;
  glow?: number;
}) {
  const P = parts(variant);
  const g = figureGeometry(x, floor, pose, facing, HERO_TORSO);
  const shoulder = { x: g.shoulder.x, y: g.shoulder.y + 6 };
  const headRot = (pose.lean + pose.head) * 0.35 * facing;
  return (
    <g style={{ filter: glow ? `drop-shadow(0 0 ${22 * glow}px #82f0be)` : undefined }}>
      {/* back limbs, slightly darker */}
      <Seg part={P.thigh} from={g.hip} to={g.legBack.knee} shade={0.18} />
      <Seg part={P.shin} from={g.legBack.knee} to={g.legBack.foot} shade={0.18} />
      <Seg part={P.upperArm} from={shoulder} to={g.armBack.elbow} thin={0.62} shade={0.18} />
      <Seg part={P.forearm} from={g.armBack.elbow} to={g.armBack.hand} shade={0.18} />
      {/* body */}
      <Seg part={P.torso} from={g.hip} to={g.neck} />
      <Seg part={P.thigh} from={g.hip} to={g.legFront.knee} />
      <Seg part={P.shin} from={g.legFront.knee} to={g.legFront.foot} />
      <Ball {...P.head} at={g.head} radius={78} rot={headRot} flip={facing === -1} />
      {/* front arm on top, shoulder ball hides the joint */}
      <Seg part={P.upperArm} from={shoulder} to={g.armFront.elbow} thin={0.62} />
      <Seg part={P.forearm} from={g.armFront.elbow} to={g.armFront.hand} />
      <Ball {...P.joint} at={shoulder} radius={24} />
    </g>
  );
}
