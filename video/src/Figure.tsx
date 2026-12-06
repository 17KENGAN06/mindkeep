/**
 * A rounded stick figure: ball head, thick round limbs. Angles are in degrees from straight
 * down; positive means "forward" (towards where the figure faces).
 */
export type Pose = {
  lean: number; // torso, from upright
  head: number; // extra head tilt
  armBack: [number, number]; // shoulder, elbow bend
  armFront: [number, number];
  legBack: [number, number]; // hip, knee bend (negative folds the shin back)
  legFront: [number, number];
  /** 1 keeps the feet centred on x (squat, sitting), 0 keeps the hips there (walking). */
  plant?: number;
};

export const STAND: Pose = {
  lean: 0,
  head: 0,
  armBack: [6, 8],
  armFront: [-4, 10],
  legBack: [-10, 0],
  legFront: [10, 0],
};

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  const m = (x: number, y: number) => x + (y - x) * t;
  const m2 = (x: [number, number], y: [number, number]): [number, number] => [m(x[0], y[0]), m(x[1], y[1])];
  return {
    lean: m(a.lean, b.lean),
    head: m(a.head, b.head),
    armBack: m2(a.armBack, b.armBack),
    armFront: m2(a.armFront, b.armFront),
    legBack: m2(a.legBack, b.legBack),
    legFront: m2(a.legFront, b.legFront),
    plant: m(a.plant ?? 1, b.plant ?? 1),
  };
}

const TORSO = 205;
const UPPER_ARM = 108;
const FOREARM = 102;
const THIGH = 132;
const SHIN = 132;
const HEAD = 76;
const LIMB = 32;

type Pt = { x: number; y: number };
const rad = (deg: number) => (deg * Math.PI) / 180;

export type FigureGeometry = { hand: Pt; head: Pt };

/** Works out joint positions: the feet stay centred on `x`, the lowest one stands on `floor`. */
export function figureGeometry(x: number, floor: number, pose: Pose, facing: 1 | -1, torsoScale = 1) {
  const dir = (deg: number): Pt => ({ x: facing * Math.sin(rad(deg)), y: Math.cos(rad(deg)) });
  const add = (p: Pt, v: Pt, len: number): Pt => ({ x: p.x + v.x * len, y: p.y + v.y * len });
  const hip0: Pt = { x: 0, y: 0 };
  const leg = ([h, k]: [number, number]) => {
    const knee = add(hip0, dir(h), THIGH);
    return { knee, foot: add(knee, dir(h + k), SHIN) };
  };
  const legBack = leg(pose.legBack);
  const legFront = leg(pose.legFront);
  const lift = Math.max(legBack.foot.y, legFront.foot.y);
  const feet = ((legBack.foot.x + legFront.foot.x) / 2) * (pose.plant ?? 1);
  const shift = (p: Pt): Pt => ({ x: p.x - feet + x, y: p.y - lift + floor });

  const up: Pt = { x: facing * Math.sin(rad(pose.lean)), y: -Math.cos(rad(pose.lean)) };
  const neck = add(hip0, up, TORSO * torsoScale);
  const shoulder = add(hip0, up, TORSO * torsoScale * 0.86);
  const headAngle = pose.lean + pose.head;
  const head = add(neck, { x: facing * Math.sin(rad(headAngle)), y: -Math.cos(rad(headAngle)) }, HEAD + 6);
  const arm = ([s, e]: [number, number]) => {
    const elbow = add(shoulder, dir(s + pose.lean * 0.5), UPPER_ARM);
    return { elbow, hand: add(elbow, dir(s + e + pose.lean * 0.5), FOREARM) };
  };
  const armBack = arm(pose.armBack);
  const armFront = arm(pose.armFront);
  return {
    hip: shift(hip0),
    neck: shift(neck),
    shoulder: shift(shoulder),
    head: shift(head),
    legBack: { knee: shift(legBack.knee), foot: shift(legBack.foot) },
    legFront: { knee: shift(legFront.knee), foot: shift(legFront.foot) },
    armBack: { elbow: shift(armBack.elbow), hand: shift(armBack.hand) },
    armFront: { elbow: shift(armFront.elbow), hand: shift(armFront.hand) },
  };
}

type FigureProps = {
  id: string;
  x: number;
  floor: number;
  pose: Pose;
  facing: 1 | -1;
  /** Main body colour, a lighter tint for the head highlight and a darker one for back limbs. */
  color: string;
  light: string;
  dark: string;
  glow?: number;
  children?: React.ReactNode;
  /** "brow": newer expressive eye (slanted brow + pupil). Default keeps the classic dot. */
  eyes?: "dot" | "brow";
  mood?: "focused" | "sad" | "calm" | "angry";
  /** Optional thin outline colour (premium look). Off by default for the older reels. */
  outline?: string;
};

export function Figure({ id, x, floor, pose, facing, color, light, dark, glow = 0, children, eyes = "dot", mood = "calm", outline }: FigureProps) {
  const g = figureGeometry(x, floor, pose, facing);
  const line = (points: Pt[], stroke: string, width = LIMB) => {
    const pts = points.map((p) => `${p.x},${p.y}`).join(' ');
    return (
      <>
        {outline ? (
          // Thin outline: drawn under each part, so it also separates overlapping parts.
          <polyline points={pts} fill="none" stroke={outline} strokeWidth={width + 1.6} strokeOpacity={0.55} strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
        <polyline points={pts} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
        {outline ? (
          // Soft inner highlight along the top edge.
          <polyline points={pts} fill="none" stroke="#ffffff" strokeOpacity={0.22} strokeWidth={width * 0.28} strokeLinecap="round" strokeLinejoin="round" transform={`translate(${-width * 0.16} ${-width * 0.18})`} />
        ) : null}
      </>
    );
  };
  const eye = {
    x: g.head.x + facing * HEAD * 0.42,
    y: g.head.y + HEAD * 0.05,
  };
  return (
    <g style={{ filter: glow ? `drop-shadow(0 0 ${28 * glow}px ${color})` : undefined }}>
      <defs>
        <radialGradient id={`${id}-head`} cx={facing === 1 ? 0.35 : 0.65} cy="0.3" r="0.75">
          <stop offset="0%" stopColor={light} />
          <stop offset="55%" stopColor={color} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
      </defs>
      {line([g.hip, g.legBack.knee, g.legBack.foot], dark)}
      {line([g.shoulder, g.armBack.elbow, g.armBack.hand], dark)}
      {line([g.hip, g.neck], color, LIMB + 10)}
      {line([g.hip, g.legFront.knee, g.legFront.foot], color)}
      {children}
      {line([g.shoulder, g.armFront.elbow, g.armFront.hand], color)}
      <circle cx={g.head.x} cy={g.head.y} r={HEAD} fill={`url(#${id}-head)`} stroke={outline} strokeOpacity={0.55} strokeWidth={outline ? 1 : 0} />
      {eyes === "brow" ? (
        <>
          <line
            x1={eye.x - facing * 15}
            y1={eye.y - 19 - (mood === "sad" ? -6 : mood === "focused" ? 6 : mood === "angry" ? 12 : 0)}
            x2={eye.x + facing * 12}
            y2={eye.y - 19 + (mood === "sad" ? -6 : mood === "focused" ? 6 : mood === "angry" ? 12 : 0)}
            stroke="#141414"
            strokeWidth={6}
            strokeLinecap="round"
          />
          <ellipse cx={eye.x} cy={eye.y + 2} rx={7.5} ry={9} fill="#141414" />
          <circle cx={eye.x - facing * 2.5} cy={eye.y - 1.5} r={2.6} fill="#ffffff" opacity={0.9} />
          <circle cx={eye.x + facing * 2} cy={eye.y + 5} r={1.2} fill="#ffffff" opacity={0.5} />
        </>
      ) : (
        <>
          <ellipse cx={eye.x} cy={eye.y} rx={7} ry={9.5} fill="#141414" />
          <circle cx={eye.x - facing * 1.5} cy={eye.y - 3} r={2} fill="#ffffff" opacity={0.8} />
        </>
      )}
    </g>
  );
}
