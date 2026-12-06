// Exact body placement for the pit scene: every hand and foot is solved onto a real point
// (a hold, the ground, someone else's hand) with two-bone IK on the Figure skeleton.
import { figureGeometry, type Pose } from './Figure';

export type Pt = { x: number; y: number };
/** Which way the middle joint bends. 'plus'/'minus' pick a fixed side (no flipping while the target moves). */
export type Bend = 'low' | 'high' | 'fwd' | 'back' | 'plus' | 'minus';
export type Limb = { to: Pt; bend: Bend };
/** A body in world units: hip position, torso lean, and where each hand/foot must be. */
export type Spec = { hip: Pt; lean: number; head: number; facing: 1 | -1; k: number; aF: Limb; aB: Limb; lF: Limb; lB: Limb };
export type Geo = ReturnType<typeof worldGeo>;
export type Body = { x: number; floor: number; pose: Pose; facing: 1 | -1; k: number; geo: Geo; err: number };

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const SHOULDER = 205 * 0.86;
const UA = 108;
const FA = 102;
const TH = 132;
const SN = 132;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpPt = (a: Pt, b: Pt, t: number): Pt => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const wrap = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

/** Joint positions in world units for a figure drawn at (x, floor) with scale k. */
export function worldGeo(x: number, floor: number, pose: Pose, facing: 1 | -1, k: number) {
  const g = figureGeometry(x, floor, pose, facing);
  const s = (p: Pt): Pt => ({ x: x + (p.x - x) * k, y: floor + (p.y - floor) * k });
  return {
    hip: s(g.hip),
    neck: s(g.neck),
    shoulder: s(g.shoulder),
    head: s(g.head),
    armFront: { elbow: s(g.armFront.elbow), hand: s(g.armFront.hand) },
    armBack: { elbow: s(g.armBack.elbow), hand: s(g.armBack.hand) },
    legFront: { knee: s(g.legFront.knee), foot: s(g.legFront.foot) },
    legBack: { knee: s(g.legBack.knee), foot: s(g.legBack.foot) },
  };
}

/** Two-bone chain from `from` to `to` (unscaled, figure space). Returns absolute angles of both bones. */
function twoBone(from: Pt, to: Pt, l1: number, l2: number, facing: 1 | -1, bend: Bend) {
  const dx = (to.x - from.x) * facing;
  const dy = to.y - from.y;
  const raw = Math.hypot(dx, dy);
  const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, raw));
  const phi = Math.atan2(dx, dy) * DEG;
  const alpha = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))) * DEG;
  const opts = [phi + alpha, phi - alpha].map((u0) => {
    // keep angles in one continuous range (overhead = ~180, never -180)
    const u = ((((u0 + 90) % 360) + 360) % 360) - 90;
    const mx = Math.sin(u * RAD) * l1;
    const my = Math.cos(u * RAD) * l1;
    const v = u + wrap(Math.atan2(dx - mx, dy - my) * DEG - u);
    return { u, v, mx, my };
  });
  const score = (o: (typeof opts)[number]) => (bend === 'low' ? o.my : bend === 'high' ? -o.my : bend === 'fwd' ? o.mx : -o.mx);
  const best = bend === 'plus' ? opts[0]! : bend === 'minus' ? opts[1]! : score(opts[0]!) >= score(opts[1]!) ? opts[0]! : opts[1]!;
  return { u: best.u, v: best.v, err: Math.max(0, raw - (l1 + l2)) };
}

/** Solve a whole body so every limb ends on its target. */
export function solve(sp: Spec): Body {
  const { hip, lean, facing, k } = sp;
  const loc = (p: Pt): Pt => ({ x: (p.x - hip.x) / k, y: (p.y - hip.y) / k });
  const sh: Pt = { x: facing * Math.sin(lean * RAD) * SHOULDER, y: -Math.cos(lean * RAD) * SHOULDER };
  const O = { x: 0, y: 0 };
  // Anatomy: a knee only folds the shin backwards ('plus' in Figure angles), an elbow folds the
  // forearm forwards ('minus'). Only an arm hooked over a ledge may turn its elbow up ('plus').
  const lF = twoBone(O, loc(sp.lF.to), TH, SN, facing, 'plus');
  const lB = twoBone(O, loc(sp.lB.to), TH, SN, facing, 'plus');
  const aF = twoBone(sh, loc(sp.aF.to), UA, FA, facing, sp.aF.bend === 'plus' ? 'plus' : 'minus');
  const aB = twoBone(sh, loc(sp.aB.to), UA, FA, facing, sp.aB.bend === 'plus' ? 'plus' : 'minus');
  const pose: Pose = {
    lean,
    head: sp.head,
    armFront: [aF.u - lean / 2, aF.v - aF.u],
    armBack: [aB.u - lean / 2, aB.v - aB.u],
    legFront: [lF.u, lF.v - lF.u],
    legBack: [lB.u, lB.v - lB.u],
    plant: 0,
  };
  const footY = (l: { u: number; v: number }) => Math.cos(l.u * RAD) * TH + Math.cos(l.v * RAD) * SN;
  const lift = Math.max(footY(lF), footY(lB));
  const floor = hip.y + lift * k;
  return { x: hip.x, floor, pose, facing, k, geo: worldGeo(hip.x, floor, pose, facing, k), err: Math.max(lF.err, lB.err, aF.err, aB.err) * k };
}

/** A free (non-IK) pose turned into a spec, so it can be blended with solved bodies. */
export function specOf(x: number, floor: number, pose: Pose, facing: 1 | -1, k: number, bends: Partial<Record<'aF' | 'aB' | 'lF' | 'lB', Bend>> = {}): Spec {
  const g = worldGeo(x, floor, pose, facing, k);
  return {
    hip: g.hip,
    lean: pose.lean,
    head: pose.head,
    facing,
    k,
    aF: { to: g.armFront.hand, bend: bends.aF ?? 'low' },
    aB: { to: g.armBack.hand, bend: bends.aB ?? 'low' },
    lF: { to: g.legFront.foot, bend: bends.lF ?? 'fwd' },
    lB: { to: g.legBack.foot, bend: bends.lB ?? 'fwd' },
  };
}

export function mixSpec(a: Spec, b: Spec, t: number): Spec {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const limb = (p: Limb, q: Limb): Limb => ({ to: lerpPt(p.to, q.to, t), bend: t < 0.5 ? p.bend : q.bend });
  return {
    hip: lerpPt(a.hip, b.hip, t),
    lean: lerp(a.lean, b.lean, t),
    head: lerp(a.head, b.head, t),
    facing: b.facing,
    k: lerp(a.k, b.k, t),
    aF: limb(a.aF, b.aF),
    aB: limb(a.aB, b.aB),
    lF: limb(a.lF, b.lF),
    lB: limb(a.lB, b.lB),
  };
}

/** A hand or foot travelling from one point to another along a small arc. */
export function arc(a: Pt, b: Pt, t: number, out: Pt, lift: number): Pt {
  const p = lerpPt(a, b, t);
  const s = Math.sin(Math.PI * Math.max(0, Math.min(1, t))) * lift;
  return { x: p.x + out.x * s, y: p.y + out.y * s };
}
