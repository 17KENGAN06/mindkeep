// Motion for the pit reel ("Surroundings"). Pure functions of the story time f (= frame / 2),
// so every frame is reproducible. All contacts are exact: hands on holds, A's hands on the
// hero's ankle, the hero's hand in R1's hand, bodies resting on the ground.
import { STAND, mixPose, type Pose } from './Figure';
import { arc, lerp, lerpPt, mixSpec, solve, specOf, worldGeo, type Body, type Pt, type Spec } from './pitRig';

export type { Body, Pt };

// ---------------------------------------------------------------- timeline (f units)
export const CLIMB1 = [0, 64] as const; // already climbing when we come in
export const GRAB1 = 70; // A grabs his foot
export const YANK1 = [74, 82] as const;
export const FALL1 = [82, 92] as const;
export const CLIMB2 = [112, 158] as const;
export const GRAB2 = 164;
export const YANK2 = [168, 176] as const;
export const FALL2 = [176, 188] as const;
export const LIGHT = 228; // a light at the rim
export const HELLO = 236; // someone lies down at the edge: "Grab my hand!"
export const LOOKUP = 240;
export const CLIMB3 = [256, 316] as const;
export const HOLD = 324; // his hand in R1's hand
export const GRAB3 = 330; // A jumps and hangs on his foot
export const KICK = 352; // he kicks free himself
export const PULL = [358, 400] as const; // they pull him up to the edge, he climbs over
export const OUT = 400;
export const THINKS = 426; // below: "He thinks he's better than us now."
export const REACH = [456, 478] as const; // he lies down at the edge and reaches down
export const NOTE = [504, 620] as const;
export const END = 630;

// ---------------------------------------------------------------- world
export const RIM = 1070;
export const BOTTOM = 2000;
export const WALL_L = -440;
export const WALL_R = 300;
export const SCALE = 0.62;
const K = SCALE;

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const sm = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
export const lin = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
export const ease = (f: number, a: number, b: number) => sm(lin(f, a, b));
const add = (p: Pt, x: number, y: number): Pt => ({ x: p.x + x, y: p.y + y });

// ---------------------------------------------------------------- poses
export const STAND0: Pose = { ...STAND, plant: 0 };
export const CROSSED: Pose = { ...STAND, lean: -4, head: -6, armFront: [46, 96], armBack: [52, 96] };
export const REACH_UP: Pose = { ...STAND, lean: -4, head: -34, armFront: [165, 6], armBack: [20, 20] };
const YANK: Pose = { ...STAND, lean: -16, head: -10, armFront: [50, 40], armBack: [30, 30] };
const FALL: Pose = { ...STAND, lean: -12, head: -24, armFront: [160, 30], armBack: [140, 40], legFront: [30, -50], legBack: [-10, -20], plant: 0 };
// on impact the arms swing down behind him (angles past 180 so the blend goes round the back)
const CROUCH: Pose = { ...STAND, lean: 20, head: 14, armFront: [196, 30], armBack: [204, 34], legFront: [60, -100], legBack: [50, -90], plant: 0 };
const STAND_BACK: Pose = { ...STAND0, armFront: [356, 10], armBack: [366, 8] };
export const breathe = (p: Pose, f: number, k = 1): Pose => ({ ...p, head: p.head + 1.5 * k * Math.sin(f / 14), lean: p.lean + 0.8 * k * Math.sin(f / 19) });
export const mockPose = (f: number): Pose => {
  const laugh = Math.abs(Math.sin(f / 2.2));
  return { ...STAND, lean: -8 - 4 * laugh, head: -14 - 6 * laugh, armFront: [40, 100], armBack: [30, 110] };
};
/** Legs swinging while someone walks a distance d (feet planted under the hip). */
const walk = (p: Pose, d: number, on: number): Pose => {
  const ph = d / 24;
  const s = Math.sin(ph);
  return mixPose(p, { ...p, legFront: [16 * s, -26 * Math.max(0, Math.cos(ph))], legBack: [-16 * s, -26 * Math.max(0, -Math.cos(ph))], plant: 0 }, on);
};

export const bodyOf = (x: number, floor: number, pose: Pose, facing: 1 | -1, k = K): Body => ({ x, floor, pose, facing, k, geo: worldGeo(x, floor, pose, facing, k), err: 0 });

// ---------------------------------------------------------------- holds on the right wall
export const HOLD_S = 55;
const HOLD_Y0 = 40;
export const HOLD_N = 16;
export const holdTop = (k: number) => BOTTOM - HOLD_Y0 - k * HOLD_S;
/** Hold rock: x from WALL_R-18 to WALL_R, y from holdTop to holdTop + 10. */
const handOnHold = (k: number): Pt => ({ x: WALL_R - 13, y: holdTop(k) + 1 });
const footOnHold = (k: number): Pt => ({ x: WALL_R - 15, y: holdTop(k) - 9 });
/** Where hands rest on the ground just behind the edge. */
export const RIM_HAND = (dx: number): Pt => ({ x: WALL_R + dx, y: RIM - 9 });

export const HX = 203; // hip x while climbing (far enough that bent knees stay off the wall)
// Diagonal pairs move together (front hand + back foot, then back hand + front foot).
const T_HAND = 190;
const T_FOOT = -28;
const MOVE = 40; // hip rise during which a hand/foot travels to its next hold
const AWAY: Pt = { x: -1, y: 0 }; // limbs swing away from the wall

/** Each hand/foot uses every other hold; diagonal pairs travel together. Settled when H mod 110 is in [0,15] or [55,70]. */
function gait(H: number, T: number, parity: number, at: (k: number) => Pt, lift: number) {
  let kk = Math.floor((T + H - HOLD_Y0) / HOLD_S);
  if (((kk % 2) + 2) % 2 !== parity) kk -= 1;
  const sw = HOLD_Y0 + kk * HOLD_S - T;
  const t = (H - sw) / MOVE;
  if (t >= 1) return { p: at(kk), k: kk, moving: false };
  return { p: arc(at(kk - 2), at(kk), sm(t), AWAY, lift), k: kk, moving: true };
}
const footAt = (front: boolean) => (k: number): Pt => (k < 0 ? { x: HX + (front ? 26 : -10), y: BOTTOM } : footOnHold(k));

export function climbSpec(H: number, hx = HX, lean = 8, head = -20): Spec {
  return {
    hip: { x: hx, y: BOTTOM - H },
    lean,
    head,
    facing: 1,
    k: K,
    aF: { to: gait(H, T_HAND, 0, handOnHold, 16).p, bend: 'low' },
    aB: { to: gait(H, T_HAND, 1, handOnHold, 16).p, bend: 'low' },
    lF: { to: gait(H, T_FOOT, 1, footAt(true), 22).p, bend: 'fwd' },
    lB: { to: gait(H, T_FOOT, 0, footAt(false), 22).p, bend: 'fwd' },
  };
}
/** Moments when a foot lands on its next hold (for step sounds). */
export function footLandings(H0: number, H1: number) {
  const out: number[] = [];
  for (const [T, parity] of [
    [T_FOOT, 1],
    [T_FOOT, 0],
  ] as const) {
    for (let k = parity; k < HOLD_N + 2; k += 2) {
      const h = HOLD_Y0 + k * HOLD_S - T + MOVE;
      if (h > H0 && h <= H1) out.push(h);
    }
  }
  return out;
}

// ---------------------------------------------------------------- the hero
const H_GRAB = 447; // where the bottom catches him (all four limbs settled on holds)
const H_TOP = 610;
const H_STAND = 161;
const H1 = (f: number) => lerp(300, H_GRAB, sm((f + 10) / (GRAB1 - 2 + 10)));
const H2 = (f: number) => lerp(H_STAND, H_GRAB, ease(f, CLIMB2[0], CLIMB2[1]));
// third climb: he steps onto hold 5, it crumbles, he hangs on his hands, then scrambles on
export const SLIP = CLIMB3[0] + 24;
export const BROKEN_HOLD = 5;
const H_SLIP = 386; // front foot has just settled on hold 5
const H3 = (f: number) => (f < SLIP ? lerp(H_STAND, H_SLIP, ease(f, CLIMB3[0], SLIP)) : lerp(H_SLIP, H_TOP, ease(f, SLIP + 12, CLIMB3[1])));
function slipSpec(f: number): Spec {
  const H = H3(f);
  const s = climbSpec(H);
  if (f < SLIP) return s;
  const drop = ease(f, SLIP + 1, SLIP + 3) * (1 - ease(f, SLIP + 6, SLIP + 11));
  s.hip = add(s.hip, 0, 22 * drop);
  s.head -= 14 * drop;
  // the front foot kicks in the air until it can step straight to hold 7
  const swing = Math.sin((f - SLIP) / 1.3) * 10 * (1 - ease(f, SLIP + 8, SLIP + 14));
  const dangle = add(s.hip, -30 + swing, 150);
  const off = ease(f, SLIP + 1, SLIP + 3) * (1 - lin(H, 445, 485));
  s.lF = { to: lerpPt(s.lF.to, dangle, sm(off)), bend: 'fwd' };
  return s;
}
export const heroHeights = { H1, H2, H3 };

const lowLeg = (H: number): 'lF' | 'lB' => (climbSpec(H).lF.to.y > climbSpec(H).lB.to.y ? 'lF' : 'lB');
const LOW = lowLeg(H_GRAB);
const LOW3 = lowLeg(H_TOP);

/** Caught by the foot and pulled: hands stay on their holds, the leg is dragged down. */
function caught(f: number, G: number, Y: readonly [number, number]): Spec {
  const s = climbSpec(H_GRAB);
  const pull = 0.12 * ease(f, G, G + 3) + 0.88 * ease(f, Y[0], Y[1]);
  const foot = s[LOW].to;
  return {
    ...s,
    head: lerp(-20, 6, ease(f, G, G + 4)),
    hip: add(s.hip, -4 * pull, 30 * pull),
    [LOW]: { to: add(foot, -44 * pull, 62 * pull), bend: 'fwd' },
  };
}

function falling(f: number, F: readonly [number, number], from: Body, xLand: number): Body {
  const t = lin(f, F[0], F[1]);
  const pose = mixPose(from.pose, FALL, ease(f, F[0], F[0] + 5));
  return bodyOf(lerp(from.x, xLand, t), lerp(from.floor, BOTTOM, t * t), pose, 1);
}
const X_LAND = HX - 30;
function landedSpec(f: number, F1: number): Spec {
  const p = mixPose(mixPose(FALL, CROUCH, ease(f, F1, F1 + 4)), breathe(STAND0, f), ease(f, F1 + 6, F1 + 18));
  const s = specOf(X_LAND, BOTTOM, { ...p, plant: 0 }, 1, K);
  // hands come down from overhead in front of the chest, never swinging out
  const up = specOf(X_LAND, BOTTOM, { ...p, armFront: FALL.armFront, armBack: FALL.armBack, plant: 0 }, 1, K);
  const down = specOf(X_LAND, BOTTOM, { ...p, armFront: STAND.armFront, armBack: STAND.armBack, plant: 0 }, 1, K);
  const sh = worldGeo(X_LAND, BOTTOM, { ...p, plant: 0 }, 1, K).shoulder;
  const chest = (dx: number) => ({ x: sh.x + dx, y: sh.y + 40 });
  const hand = (u: Pt, c: Pt, d: Pt) => lerpPt(lerpPt(u, c, ease(f, F1, F1 + 6)), d, ease(f, F1 + 6, F1 + 14));
  s.aF = { to: hand(up.aF.to, chest(36), down.aF.to), bend: 'minus' };
  s.aB = { to: hand(up.aB.to, chest(26), down.aB.to), bend: 'minus' };
  return s;
}
function landed(f: number, F1: number): Body {
  return solve(landedSpec(f, F1));
}

const SIT_X = 170;
function sitSpec(f: number): Spec {
  const up = ease(f, LOOKUP, LOOKUP + 6);
  const hip = { x: SIT_X, y: BOTTOM - 13 };
  const b = 0.6 * Math.sin(f / 16);
  return {
    hip,
    lean: lerp(20, 8, up) + b,
    head: lerp(20, -44, up),
    facing: 1,
    k: K,
    lF: { to: { x: hip.x + 86, y: BOTTOM }, bend: 'high' },
    lB: { to: { x: hip.x + 74, y: BOTTOM }, bend: 'high' },
    aF: { to: { x: hip.x + 88, y: BOTTOM - 44 }, bend: 'low' },
    aB: { to: { x: hip.x + 80, y: BOTTOM - 50 }, bend: 'low' },
  };
}

// R1's hand (the hand that reaches down) and where the hero holds it
const THIGH_W = 132 * K;
const R1_HIP: Pt = { x: 401, y: RIM - 13 };
const R1_SH: Pt = { x: R1_HIP.x - 205 * 0.86 * K, y: R1_HIP.y };
const REACH_R = 130; // R1's arm straight (a hanging arm with any bend would push its elbow into the wall)
const M0: Pt = { x: R1_SH.x - 7, y: R1_SH.y + Math.sqrt(REACH_R * REACH_R - 49) };
const M_UP: Pt = { x: 286, y: 1040 }; // straight up the wall face first...
const M1: Pt = { x: 318, y: 1040 }; // ...then just over the edge
const PA = PULL[0] + 16; // pulled up to the edge: R1 lets go
const PM = PA + 5; // both his hands on the ground
const PB = PA + 16; // over the edge
const r1ShX = (f: number) => lerp(R1_SH.x + 240, R1_SH.x, ease(f, HELLO - 12, HELLO - 2));
/** R1's hand. */
export function mHand(f: number): Pt {
  if (f < HELLO + 4) {
    // sliding in with the arm along the ground, then it swings down over the edge
    const sx = r1ShX(f);
    const a = lerp(-4, 86, ease(f, HELLO - 4, HELLO + 4));
    return { x: sx - REACH_R * Math.cos((a * Math.PI) / 180), y: R1_SH.y + REACH_R * Math.sin((a * Math.PI) / 180) };
  }
  if (f < PULL[0]) {
    const a0 = (Math.acos(7 / REACH_R) * 180) / Math.PI;
    const meetAt = meet(heroHaulShoulder(0), HERO_REACH, R1_SH, REACH_R - 0.5);
    const aMeet = (Math.atan2(meetAt.y - R1_SH.y, R1_SH.x - meetAt.x) * 180) / Math.PI;
    void a0;
    const a = lerp(aMeet - 4 + 7 * Math.sin((f - HELLO - 4) / 2.2), aMeet, ease(f, HOLD - 10, HOLD - 6)) * (Math.PI / 180);
    const free = { x: R1_SH.x - REACH_R * Math.cos(a), y: R1_SH.y + REACH_R * Math.sin(a) };
    if (f < HOLD) return free;
    return lerpPt(free, meet(add(heroHaulShoulder(0), 0, tugY(f)), HERO_REACH, R1_SH, REACH_R - 0.5), ease(f, HOLD, HOLD + 3));
  }
  // both arms straight: the clasped hands sit where R1's reach meets his reach
  const t = ease(f, PULL[0], PA);
  return meet(heroHaulShoulder(t), HERO_REACH, r1HaulShoulder(t), REACH_R - 0.5);
}
const HERO_REACH = 126;
/** He bobs while they fight over him (A hanging on his foot). */
const tugY = (f: number) => 3 * Math.sin(f * 1.3) * ease(f, GRAB3, GRAB3 + 3) * (1 - ease(f, KICK, KICK + 2));
/** Intersection of two reach circles, on the open-pit side of the line between the shoulders. */
function meet(a: Pt, ra: number, b: Pt, rb: number): Pt {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const ux = dx / d;
  const uy = dy / d;
  if (d >= ra + rb) return { x: a.x + ux * ra * (d / (ra + rb)), y: a.y + uy * ra * (d / (ra + rb)) };
  const l = (ra * ra - rb * rb + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, ra * ra - l * l));
  return { x: a.x + ux * l + uy * h, y: a.y + uy * l - ux * h };
}
const R1_KNEEL: Pt = { x: 420, y: RIM - 10 - 132 * K + 0.5 };
const R1_HAUL_LEAN = 60;
function r1HaulHip(t: number): { hip: Pt; lean: number } {
  return { hip: lerpPt(R1_HIP, R1_KNEEL, t), lean: lerp(90, R1_HAUL_LEAN, t) };
}
function r1HaulShoulder(t: number): Pt {
  const { hip, lean } = r1HaulHip(t);
  const a = (lean * Math.PI) / 180;
  return { x: hip.x - Math.sin(a) * 205 * 0.86 * K, y: hip.y - Math.cos(a) * 205 * 0.86 * K };
}
const GRIP = (m: Pt): Pt => add(m, -2, 4); // his hand closes just under R1's

/** Kneeling leg: knee on the ground under/behind the hip, shin flat behind it. */
function kneeLeg(hip: Pt, facing: 1 | -1, spread = 0) {
  const dy = Math.max(0, Math.min(THIGH_W - 0.3, RIM - 10 - hip.y));
  const dx = Math.sqrt(THIGH_W * THIGH_W - dy * dy);
  return { to: { x: hip.x - facing * (dx + THIGH_W - 0.5 + spread), y: RIM - 9 }, bend: 'low' as const };
}

const H_TUG = 600;
const EDGE_Y = 1236;
function heroHaul(t: number) {
  return { H: lerp(H_TUG, BOTTOM - EDGE_Y, t), lean: lerp(8, 25, t) };
}
function heroHaulShoulder(t: number): Pt {
  const { H, lean } = heroHaul(t);
  const a = (lean * Math.PI) / 180;
  return { x: HX + Math.sin(a) * 205 * 0.86 * K, y: BOTTOM - H - Math.cos(a) * 205 * 0.86 * K };
}
function hangSpec(f: number): Spec {
  // settled on the holds at the top of the climb, then the front hand reaches up into R1's
  const s = climbSpec(H_TOP);
  const r = ease(f, HOLD - 8, HOLD);
  const hold = s.aF.to;
  const caughtT = ease(f, GRAB3, GRAB3 + 4) * (1 - ease(f, KICK + 2, PULL[0]));
  const H = lerp(H_TOP, H_TUG, r);
  const spec: Spec = {
    ...s,
    hip: { x: HX, y: BOTTOM - H + tugY(f) },
    head: lerp(-20, -36, r) + lerp(0, 40, ease(f, GRAB3, GRAB3 + 3) * (1 - ease(f, KICK + 4, KICK + 10))),
    aF: { to: f < HOLD ? arc(hold, mHand(f), r, { x: -1, y: 0 }, 14) : mHand(f), bend: 'low' },
  };
  // the bottom catches the lower foot and drags the leg straight down
  const foot = s[LOW3].to;
  const dragged = add(spec.hip, -12, 156);
  spec[LOW3] = { to: lerpPt(foot, dragged, caughtT), bend: 'fwd' };
  // the free foot stamps on the hands holding him
  const other: 'lF' | 'lB' = LOW3 === 'lF' ? 'lB' : 'lF';
  const stamp = ease(f, KICK - 4, KICK) * (1 - ease(f, KICK + 1, KICK + 6));
  spec[other] = { to: arc(s[other].to, add(dragged, 12, -20), stamp, { x: -1, y: 0 }, 10), bend: 'fwd' };
  return spec;
}

const EDGE_HIP: Pt = { x: HX, y: EDGE_Y }; // hanging from the edge, arms nearly straight
const PRESS_HIP: Pt = { x: 256, y: 1010 }; // pressed up over the edge on straight arms
const HAND_F = RIM_HAND(34);
const HAND_B = RIM_HAND(12);
function pullSpec(f: number): Spec {
  const H_EDGE = BOTTOM - EDGE_HIP.y;
  if (f < PA) {
    // R1 hauls him up; his feet run up the wall, the back hand goes to the edge
    const t = ease(f, PULL[0], PA);
    const hh = heroHaul(t);
    const s = climbSpec(hh.H, HX, hh.lean, -36);
    s.aF = { to: mHand(f), bend: 'minus' };
    const held = climbSpec(H_TOP).aB.to;
    const go = ease(f, PULL[0] + 6, PULL[0] + 13);
    const apex = { x: 262, y: 1020 };
    s.aB = { to: go < 0.5 ? lerpPt(held, apex, sm(go * 2)) : lerpPt(apex, HAND_B, sm(go * 2 - 1)), bend: go < 0.5 ? 'minus' : 'plus' };
    const from = hangSpec(PULL[0] - 0.01);
    const settle = ease(f, PULL[0], PULL[0] + 4);
    s.lF = { to: lerpPt(from.lF.to, s.lF.to, settle), bend: 'fwd' };
    s.lB = { to: lerpPt(from.lB.to, s.lB.to, settle), bend: 'fwd' };
    return s;
  }
  const a: Spec = { ...climbSpec(H_EDGE, HX, 25, -36), aF: { to: HAND_F, bend: 'plus' }, aB: { to: HAND_B, bend: 'plus' } };
  if (f < PM) {
    // R1 lets go: his front hand goes to the edge too
    const go = ease(f, PA, PM);
    const apex = { x: 330, y: 990 };
    return { ...a, aF: { to: go < 0.5 ? lerpPt(mHand(PA), apex, sm(go * 2)) : lerpPt(apex, HAND_F, sm(go * 2 - 1)), bend: go < 0.5 ? 'minus' : 'plus' } };
  }
  // press up on both hands, step onto the rim; the other leg hangs over the edge
  const b: Spec = { ...a, hip: PRESS_HIP, lean: 50, head: -14, lF: { to: RIM_HAND(22), bend: 'plus' }, lB: { to: add(PRESS_HIP, -40, 157), bend: 'fwd' } };
  if (f < PB) {
    const t = ease(f, PM, PB);
    const s = mixSpec(a, b, t);
    // the body rises along the wall first, then goes over the edge (the head never cuts the corner)
    const mid = { x: 222, y: 1088 };
    s.hip = t < 0.5 ? lerpPt(EDGE_HIP, mid, t * 2) : lerpPt(mid, PRESS_HIP, t * 2 - 1);
    s.lean = t < 0.5 ? lerp(25, 42, t * 2) : lerp(42, 50, t * 2 - 1);
    s.aF = { to: HAND_F, bend: 'plus' };
    s.aB = { to: HAND_B, bend: 'plus' };
    const hangF = add(s.hip, -34, 158);
    const step = ease(f, PM + 7, PB);
    s.lF = { to: step > 0 ? arc(hangF, b.lF.to, step, { x: -0.5, y: -0.86 }, 24) : lerpPt(a.lF.to, hangF, ease(f, PM, PM + 4)), bend: 'plus' };
    s.lB = { to: lerpPt(a.lB.to, add(s.hip, -40, 157), ease(f, PM, PM + 4)), bend: 'fwd' };
    return s;
  }
  const t = ease(f, PB, PULL[1]);
  const c = specOf(345, RIM, breathe(STAND0, f), 1, K);
  const s = mixSpec(b, c, t);
  s.aF = { to: lerpPt(HAND_F, c.aF.to, t), bend: t < 0.5 ? 'plus' : 'low' };
  s.aB = { to: lerpPt(HAND_B, c.aB.to, t), bend: t < 0.5 ? 'plus' : 'low' };
  s.lF = { to: lerpPt(b.lF.to, c.lF.to, t), bend: 'plus' };
  s.lB = { to: arc(b.lB.to, c.lB.to, t, { x: -0.6, y: -0.8 }, 40), bend: 'fwd' };
  return s;
}

const PRONE_SH_X = WALL_R - 8;
/** Lying on the chest at the edge, the head over it, one arm hanging down. */
function proneSpec(shX: number, hand: Pt, head = 30): Spec {
  const hip = { x: shX + 205 * 0.86 * K, y: RIM - 13 };
  return {
    hip,
    lean: 90,
    head,
    facing: -1,
    k: K,
    aF: { to: hand, bend: 'fwd' },
    aB: { to: { x: shX + 128, y: RIM - 12 }, bend: 'minus' }, // resting along the body
    lF: kneeLeg(hip, -1),
    lB: kneeLeg(hip, -1),
  };
}
const KNEEL_Y = RIM - 10 - THIGH_W + 0.5;
function kneelSpec(hip: Pt, lean: number, facing: 1 | -1, hands: [Pt, Pt], head = 0): Spec {
  return { hip, lean, head, facing, k: K, aF: { to: hands[0], bend: 'back' }, aB: { to: hands[1], bend: 'back' }, lF: kneeLeg(hip, facing), lB: kneeLeg(hip, facing, 5) };
}
/** Blend that keeps kneeling legs exact while the hip moves. */
function withKnees(s: Spec): Spec {
  return { ...s, lF: kneeLeg(s.hip, s.facing), lB: kneeLeg(s.hip, s.facing, 5) };
}

export function heroBody(f: number): Body {
  if (f < GRAB1) return solve(climbSpec(H1(f)));
  if (f < FALL1[0]) return solve(caught(f, GRAB1, YANK1));
  if (f < FALL1[1]) return falling(f, FALL1, solve(caught(FALL1[0], GRAB1, YANK1)), X_LAND);
  if (f < CLIMB2[0] - 6) return landed(f, FALL1[1]);
  if (f < CLIMB2[0]) return solve(mixSpec(specOf(X_LAND, BOTTOM, landed(f, FALL1[1]).pose, 1, K), climbSpec(H2(CLIMB2[0])), ease(f, CLIMB2[0] - 6, CLIMB2[0])));
  if (f < GRAB2) return solve(climbSpec(H2(f)));
  if (f < FALL2[0]) return solve(caught(f, GRAB2, YANK2));
  if (f < FALL2[1]) return falling(f, FALL2, solve(caught(FALL2[0], GRAB2, YANK2)), X_LAND);
  if (f < FALL2[1] + 4) return landed(f, FALL2[1]);
  const UP = CLIMB3[0] - 12;
  if (f < UP) return solve(mixSpec(landedSpec(f, FALL2[1]), sitSpec(f), ease(f, FALL2[1] + 4, FALL2[1] + 16)));
  if (f < CLIMB3[0] - 3) return solve(mixSpec(sitSpec(f), specOf(HX, BOTTOM, STAND0, 1, K), ease(f, UP, CLIMB3[0] - 3)));
  if (f < CLIMB3[0]) return solve(mixSpec(specOf(HX, BOTTOM, STAND0, 1, K), climbSpec(H3(CLIMB3[0])), ease(f, CLIMB3[0] - 3, CLIMB3[0])));
  if (f < HOLD - 8) return solve(slipSpec(f));
  if (f < PULL[0]) return solve(hangSpec(f));
  if (f < PULL[1]) return solve(pullSpec(f));
  // standing on the rim; turns to the pit, then lies down at the edge and reaches down
  if (f < OUT + 10) return solve(specOf(345, RIM, breathe(STAND0, f), 1, K));
  const standL = specOf(345, RIM, breathe(STAND0, f), -1, K);
  if (f < REACH[0]) return solve(standL);
  const kneelSh = { x: 392 - Math.sin((74 * Math.PI) / 180) * 205 * 0.86 * K, y: KNEEL_Y - Math.cos((74 * Math.PI) / 180) * 205 * 0.86 * K };
  const out = { x: kneelSh.x - 129.5 * Math.cos(0.17), y: kneelSh.y + 129.5 * Math.sin(0.17) };
  const kneel = kneelSpec({ x: 392, y: KNEEL_Y }, 74, -1, [out, RIM_HAND(36)], -30);
  const hang: Pt = { x: PRONE_SH_X - 6, y: RIM - 13 + Math.sqrt(129 * 129 - 36) };
  const lie = proneSpec(PRONE_SH_X, hang, 34);
  if (f < REACH[0] + 9) {
    const t = ease(f, REACH[0], REACH[0] + 9);
    const s = mixSpec(standL, kneel, t);
    // knees come down onto the ground
    s.lF = { to: lerpPt(standL.lF.to, kneel.lF.to, t), bend: 'fwd' };
    s.lB = { to: lerpPt(standL.lB.to, kneel.lB.to, t), bend: 'fwd' };
    return solve(s);
  }
  const t = ease(f, REACH[0] + 9, REACH[1]);
  const s = withKnees(mixSpec(kneel, lie, t));
  // the arm stays straight and swings from the ground down over the edge
  const a = ((lean: number) => (lean * Math.PI) / 180)(s.lean);
  const sh = { x: s.hip.x - Math.sin(a) * 205 * 0.86 * K, y: s.hip.y - Math.cos(a) * 205 * 0.86 * K };
  const startDeg = 0.17 * (180 / Math.PI);
  const endDeg = (Math.atan2(hang.y - (RIM - 13), PRONE_SH_X - hang.x) * 180) / Math.PI;
  const deg = (lerp(startDeg, endDeg, t) * Math.PI) / 180;
  const r = 129.5;
  s.aF = { to: { x: sh.x - r * Math.cos(deg), y: sh.y + r * Math.sin(deg) }, bend: 'minus' };
  return solve(s);
}

// ---------------------------------------------------------------- A, the one who grabs
const A_X0 = 188;
const A_IDLE = 112;
const A_BACK = 56;
function aX(f: number) {
  let x = lerp(A_IDLE, A_X0, ease(f, GRAB1 - 26, GRAB1 - 10)); // walks up to him
  x = lerp(x, A_X0 - 14, ease(f, YANK1[0], YANK1[1]));
  x = lerp(x, A_BACK, ease(f, FALL1[0], FALL1[0] + 9));
  x = lerp(x, A_X0, ease(f, CLIMB2[0] + 16, CLIMB2[1]));
  x = lerp(x, A_X0 - 14, ease(f, YANK2[0], YANK2[1]));
  x = lerp(x, A_BACK, ease(f, FALL2[0], FALL2[0] + 9));
  return x;
}
const aWalk = (f: number) => Math.max(0, Math.min(1, Math.abs(aX(f + 0.5) - aX(f - 0.5)) * 1.5));
function aFree(f: number): Pose {
  let p = breathe({ ...CROSSED, head: -22 }, f);
  p = mixPose(p, mockPose(f), ease(f, FALL1[0] + 2, FALL1[0] + 6) * (1 - ease(f, FALL1[1] + 20, FALL1[1] + 26)));
  p = mixPose(p, { ...CROSSED, lean: -6, head: -26 }, ease(f, CLIMB2[0], CLIMB2[0] + 8));
  p = mixPose(p, mockPose(f), ease(f, FALL2[0] + 2, FALL2[0] + 6) * (1 - ease(f, FALL2[1] + 22, FALL2[1] + 30)));
  p = mixPose(p, { ...CROSSED, lean: -8, head: 0 }, ease(f, FALL2[1] + 22, FALL2[1] + 30));
  p = mixPose(p, { ...CROSSED, lean: -6, head: -30 }, ease(f, CLIMB3[0], CLIMB3[0] + 10));
  return walk(p, aX(f), aWalk(f));
}
/** A grabs the ankle with one hand and the shin with the other. */
function ankleGrip(hero: Body, leg: 'lF' | 'lB') {
  const g = leg === 'lF' ? hero.geo.legFront : hero.geo.legBack;
  const v = { x: g.knee.x - g.foot.x, y: g.knee.y - g.foot.y };
  const n = Math.hypot(v.x, v.y);
  return { ankle: g.foot, shin: add(g.foot, (v.x / n) * 6, (v.y / n) * 6) };
}
function aReach(f: number, G: number, Y: readonly [number, number]): Body {
  const reach = ease(f, G - 8, G);
  const pose = mixPose(mixPose(aFree(f), REACH_UP, reach), YANK, ease(f, Y[0], Y[1]));
  const s = specOf(aX(f), BOTTOM, { ...pose, plant: 0 }, 1, K);
  const { ankle, shin } = ankleGrip(heroBody(f), LOW);
  s.aF = { to: lerpPt(s.aF.to, ankle, reach), bend: 'low' };
  s.aB = { to: lerpPt(s.aB.to, shin, ease(f, G - 2, G + 3)), bend: 'low' };
  return solve(s);
}
const HANG_X = () => ankleGrip(heroBody(GRAB3 + 6), LOW3).ankle.x - 14;
function aHangSpec(f: number): Spec {
  const { ankle, shin } = ankleGrip(heroBody(f), LOW3);
  // hangs at an angle while the foot is still on the wall, straight below once it is dragged off
  const off = Math.max(0, Math.min(1, (ankle.x - 205) / 80));
  const hip = add(ankle, lerp(-6, -36, off) + 4 * Math.sin(f / 2.4) * (1 - off), 234);
  return {
    hip,
    lean: 4,
    head: -40,
    facing: 1,
    k: K,
    aF: { to: ankle, bend: 'back' },
    aB: { to: shin, bend: 'back' },
    lF: { to: add(hip, 30, 156), bend: 'fwd' },
    lB: { to: add(hip, -16, 158), bend: 'fwd' },
  };
}
export function aBody(f: number): Body {
  if (f >= GRAB1 - 8 && f < FALL1[0]) return aReach(f, GRAB1, YANK1);
  if (f >= GRAB2 - 8 && f < FALL2[0]) return aReach(f, GRAB2, YANK2);
  if (f >= FALL1[0] && f < FALL1[0] + 8) return bodyOf(aX(f), BOTTOM, mixPose(aReach(FALL1[0] - 0.01, GRAB1, YANK1).pose, aFree(f), ease(f, FALL1[0], FALL1[0] + 8)), 1);
  if (f >= FALL2[0] && f < FALL2[0] + 8) return bodyOf(aX(f), BOTTOM, mixPose(aReach(FALL2[0] - 0.01, GRAB2, YANK2).pose, aFree(f), ease(f, FALL2[0], FALL2[0] + 8)), 1);
  const J = GRAB3 - 5; // walks under him, then jumps
  const PREP = 196;
  if (f < J - 14) return bodyOf(aX(f), BOTTOM, aFree(f), 1);
  const hx = PREP;
  if (f < J) {
    const x = lerp(A_BACK, hx, ease(f, J - 14, J - 2));
    const p = mixPose(walk(aFree(f), x, ease(f, J - 14, J - 12) * (1 - ease(f, J - 3, J - 1))), { ...REACH_UP, plant: 0 }, ease(f, J - 4, J));
    return bodyOf(x, BOTTOM, p, 1);
  }
  const stand = specOf(hx, BOTTOM, { ...REACH_UP, plant: 0 }, 1, K);
  if (f < GRAB3) {
    const t = ease(f, J, GRAB3);
    const s = mixSpec(stand, aHangSpec(GRAB3), t);
    s.hip = add(s.hip, 0, -22 * Math.sin(Math.PI * t));
    const rel = (q: Spec, l: 'lF' | 'lB') => ({ x: q[l].to.x - q.hip.x, y: q[l].to.y - q.hip.y });
    const hang = aHangSpec(GRAB3);
    for (const l of ['lF', 'lB'] as const) {
      const a = rel(stand, l);
      const b = rel(hang, l);
      s[l] = { to: add(s.hip, lerp(a.x, b.x, t), lerp(a.y, b.y, t)), bend: 'plus' };
    }
    const { ankle, shin } = ankleGrip(heroBody(f), LOW3);
    s.aF = { to: lerpPt(stand.aF.to, ankle, t), bend: 'back' };
    s.aB = { to: lerpPt(stand.aB.to, shin, t), bend: 'back' };
    return solve(s);
  }
  if (f < KICK) return solve(aHangSpec(f));
  // kicked off: drops onto his feet, falls back onto his backside, props himself up on straight arms
  const from = aHangSpec(KICK);
  const land = KICK + 4;
  const drop = BOTTOM - from.lF.to.y;
  const sitX = from.hip.x - 50;
  const R = 126;
  const shoulderOf = (q: Spec) => add(q.hip, Math.sin((q.lean * Math.PI) / 180) * 205 * 0.86 * K, -Math.cos((q.lean * Math.PI) / 180) * 205 * 0.86 * K);
  const armAt = (q: Spec, deg: number): Pt => add(shoulderOf(q), R * Math.sin((deg * Math.PI) / 180), R * Math.cos((deg * Math.PI) / 180));
  const θ0 = 172;
  const θ1 = 360 - (Math.acos(105 / R) * 180) / Math.PI;
  if (f < land) {
    const t = lin(f, KICK, land);
    const s: Spec = { ...from, hip: add(from.hip, 0, drop * t * t), lF: { to: add(from.lF.to, 0, drop * t * t), bend: 'plus' }, lB: { to: add(from.lB.to, 0, drop * t * t), bend: 'plus' } };
    s.aF = { to: armAt(s, θ0), bend: 'minus' };
    s.aB = { to: armAt(s, θ0 - 8), bend: 'minus' };
    return solve(s);
  }
  const hit: Spec = { ...from, hip: add(from.hip, 0, drop), lF: { to: { x: from.lF.to.x, y: BOTTOM }, bend: 'plus' }, lB: { to: { x: from.lB.to.x, y: BOTTOM }, bend: 'plus' } };
  const sit: Spec = {
    hip: { x: sitX, y: BOTTOM - 13 },
    lean: -26,
    head: f > THINKS - 6 ? lerp(-6, -32, ease(f, THINKS - 6, THINKS)) : -6,
    facing: 1,
    k: K,
    lF: { to: { x: sitX + 140, y: BOTTOM }, bend: 'plus' },
    lB: { to: { x: sitX + 124, y: BOTTOM }, bend: 'plus' },
    aF: hit.aF,
    aB: hit.aB,
  };
  const t = ease(f, land, land + 9);
  const s = mixSpec(hit, sit, t);
  const θ = lerp(θ0, θ1, t);
  s.aF = { to: armAt(s, θ), bend: 'minus' };
  s.aB = { to: armAt(s, θ - 8 * (1 - t) + 6 * t), bend: 'minus' };
  return solve(s);
}

// ---------------------------------------------------------------- the crowd at the bottom
export const B_X = -68;
export const C_X = -205;
export const D_X = -350; // the youngest - he only watches

export function crowdPose(who: 'B' | 'C' | 'D', f: number): Pose {
  let p = breathe({ ...CROSSED, head: who === 'D' ? 10 : -18 }, f + (who === 'B' ? 5 : who === 'C' ? 11 : 17));
  if (who === 'B') {
    p = mixPose(p, mockPose(f + 3), ease(f, FALL1[1], FALL1[1] + 4) * (1 - ease(f, FALL1[1] + 22, FALL1[1] + 28)));
    p = mixPose(p, REACH_UP, ease(f, GRAB2 - 10, GRAB2 - 2) * (1 - ease(f, FALL2[0], FALL2[0] + 6)));
    p = mixPose(p, mockPose(f + 1), ease(f, FALL2[1], FALL2[1] + 4) * (1 - ease(f, FALL2[1] + 18, FALL2[1] + 24)));
    p = mixPose(p, REACH_UP, ease(f, GRAB3 - 6, GRAB3) * (1 - ease(f, KICK, KICK + 6)));
  }
  // B and C: a fist shaken up at him when he climbs again and when he gets out
  const fist = (g: number): Pose => ({ ...STAND, lean: -7, head: -26, armFront: [150 + 14 * Math.sin(g / 1.7), 75 + 15 * Math.sin(g / 1.7)], armBack: [28, 60] });
  const shake = (a: number, b: number) => ease(f, a, a + 4) * (1 - ease(f, b - 5, b));
  if (who === 'C') {
    p = mixPose(p, mockPose(f + 7), shake(FALL1[1] + 1, FALL1[1] + 24));
    p = mixPose(p, fist(f), Math.max(shake(CLIMB3[0], GRAB3), shake(OUT - 6, REACH[0])));
  }
  if (who === 'B') p = mixPose(p, fist(f + 4), Math.max(shake(CLIMB3[0] + 8, GRAB3 - 6), shake(THINKS, REACH[0] + 10)));
  if (who === 'C') p = mixPose(p, { ...STAND, lean: -6, head: -24, armFront: [80, 10], armBack: [10, 20] }, ease(f, CLIMB2[0] + 14, CLIMB2[0] + 20) * (1 - ease(f, CLIMB2[0] + 40, CLIMB2[0] + 46)));
  if (who === 'D') p = mixPose(p, { ...STAND, head: -38, lean: -4, armFront: [24, 20], armBack: [8, 14] }, ease(f, REACH[1] + 6, REACH[1] + 18));
  if (who === 'D') p = mixPose(p, { ...STAND, head: -40, lean: -6, armFront: [150, 10], armBack: [8, 14] }, ease(f, REACH[1] + 34, REACH[1] + 46));
  return p;
}

// ---------------------------------------------------------------- R1, the one who reaches down
const R1_BACK: Pt = { x: 505, y: KNEEL_Y };
export const R1_STAND_X = 660;
export function r1Body(f: number): { body: Body; on: number } {
  const on = ease(f, HELLO - 12, HELLO - 6);
  if (f < PULL[0]) {
    const prone = proneSpec(r1ShX(f), mHand(f), lerp(-42, 20, ease(f, HELLO - 2, HELLO + 4)));
    // the second arm swings down with the first, hangs by the wall, then closes over his hand too
    const sx = r1ShX(f);
    const a = (lerp(-8, 89, ease(f, HELLO - 3, HELLO + 5)) * Math.PI) / 180;
    const hangB = { x: sx - REACH_R * Math.cos(a) + 2, y: R1_SH.y + REACH_R * Math.sin(a) };
    const on2 = ease(f, HOLD + 1, HOLD + 6);
    const m = mHand(f);
    const over = { x: m.x + 5, y: m.y - 4 };
    const dd = Math.hypot(over.x - sx, over.y - R1_SH.y);
    const onHand = { x: sx + ((over.x - sx) * REACH_R) / dd, y: R1_SH.y + ((over.y - R1_SH.y) * REACH_R) / dd };
    prone.aB = { to: lerpPt(hangB, onHand, on2), bend: 'minus' };
    return { body: solve(prone), on };
  }
  if (f < PA) {
    // hauls him up with both hands while getting up onto the knees
    const t = ease(f, PULL[0], PA);
    const s = withKnees(mixSpec(proneSpec(R1_SH.x, mHand(f), 34), kneelSpec(R1_KNEEL, R1_HAUL_LEAN, -1, [M1, M1], 10), t));
    const h = r1HaulHip(t);
    s.hip = h.hip;
    s.lean = h.lean;
    Object.assign(s, withKnees(s));
    s.aF = { to: mHand(f), bend: 'minus' };
    const sh = r1HaulShoulder(t);
    const m = mHand(f);
    const ang = Math.atan2(m.y - sh.y, m.x - sh.x) - 0.06;
    s.aB = { to: { x: sh.x + Math.cos(ang) * (REACH_R - 0.5), y: sh.y + Math.sin(ang) * (REACH_R - 0.5) }, bend: 'minus' };
    return { body: solve(s), on };
  }
  // lets go once he holds the edge, gets up onto the knees, hands on the thighs
  const thighs = (hip: Pt): [Pt, Pt] => [add(hip, -3, 14), add(hip, 3, 16)];
  const rest = kneelSpec(R1_BACK, 0, -1, thighs(R1_BACK), 16);
  const pulling = withKnees(kneelSpec(R1_KNEEL, R1_HAUL_LEAN, -1, [mHand(PA), add(mHand(PA), 6, -5)], 10));
  if (f < OUT) {
    const t = ease(f, PA, PA + 9);
    const s = withKnees(mixSpec(pulling, rest, t));
    s.aF = { to: lerpPt(mHand(PA), rest.aF.to, ease(f, PA, PA + 6)), bend: 'minus' };
    s.aB = { to: lerpPt(add(mHand(PA), 6, -5), rest.aB.to, ease(f, PA, PA + 6)), bend: 'minus' };
    return { body: solve(s), on };
  }
  // stands up, then steps back to give him room
  const standAt = (x: number) => specOf(x, RIM, breathe(STAND0, f + 4), -1, K);
  if (f < OUT + 14) {
    const t = ease(f, OUT + 2, OUT + 14);
    const s = mixSpec(rest, standAt(R1_BACK.x), t);
    if (t < 0.5) {
      s.lF = kneeLeg(s.hip, -1);
      s.lB = kneeLeg(s.hip, -1, 5);
    }
    return { body: solve(s), on };
  }
  const x = lerp(R1_BACK.x, R1_STAND_X, ease(f, OUT + 16, OUT + 34));
  const moving = ease(f, OUT + 16, OUT + 19) * (1 - ease(f, OUT + 31, OUT + 34));
  let p = breathe(STAND0, f + 4);
  const pump = Math.abs(Math.sin(f / 2.4));
  p = mixPose(p, { ...STAND0, lean: -4, head: -14, armFront: [165 + 12 * pump, 20 + 20 * pump], armBack: [20, 30] }, ease(f, OUT + 34, OUT + 39) * (1 - ease(f, OUT + 50, OUT + 56)));
  p = mixPose(p, { ...STAND0, lean: 22, head: 28, armFront: [18, 16], armBack: [10, 14] }, ease(f, REACH[0] + 2, REACH[1]));
  return { body: bodyOf(x, RIM, walk(p, x, moving), -1), on };
}

// ---------------------------------------------------------------- the friends on top
/** Run in from the right, cheer when he is out, then lean over the edge with him. */
export function friendBody(i: number, x0: number, f: number): Body {
  const arrive = OUT + 6 + i * 4;
  const x = lerp(1180 + i * 90, x0, ease(f, arrive, arrive + 20));
  const moving = ease(f, arrive, arrive + 2) * (1 - ease(f, arrive + 17, arrive + 20));
  let p = breathe(STAND0, f + 7 * i);
  // cheering: both arms up, pumping
  const pump = Math.abs(Math.sin((f - arrive) / 2.4 + i));
  const cheer: Pose = { ...STAND0, lean: -4, head: -16, armFront: [160 + 14 * pump, 18 + 20 * pump], armBack: [150 + 14 * pump, 24 + 20 * pump] };
  p = mixPose(p, cheer, ease(f, arrive + 16, arrive + 21) * (1 - ease(f, arrive + 36, arrive + 42)));
  // with him at the edge: leaning forward, looking down into the pit, one hand out
  const over: Pose = { ...STAND0, lean: 20, head: 26, armFront: [i === 0 ? 70 : 20, i === 0 ? 10 : 18], armBack: [10, 14] };
  p = mixPose(p, over, ease(f, REACH[0] + 4 + i * 3, REACH[1] + i * 3));
  return bodyOf(x, RIM, walk(p, x, moving), -1);
}
