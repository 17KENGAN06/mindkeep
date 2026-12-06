import { AbsoluteFill, Img, staticFile } from 'remotion';
import { BRAND } from './Dopamine';
import { Figure, STAND, figureGeometry, type Pose } from './Figure';
import { display } from './GlassUI';
import { GREY, MINT, MintGlow } from './Mint';
import { MUTED, TEXT, mono } from './MoodPost';
import { armOnto, placeHip, solve } from './PitStory';

// Facebook group cover, 1640x856: the whole idea of the group in one picture.
// An endless staircase of days. Everyone on it is at a different day, and everyone pulls the next
// one up: Mint (day 365) pulls Grey (day 30), and Grey, mid-step, reaches back for a newcomer (day 1).
// Built to survive Facebook's recompression: flat fills, no grain, big type, key content centred.

type Pt = { x: number; y: number };
export const FB_W = 1640;
export const FB_H = 856;

const K = 0.44; // figure scale
const S = K / 0.5; // the scene was laid out at K 0.5; offsets scale with the figures
const GROUND = 722;
const STEP_X = 760;
const STEP_W = 110 * S;
const RISE = 62 * S;
const STEPS = 9;
const stepTop = (i: number) => GROUND - RISE * (i + 1);
const stepLeft = (i: number) => STEP_X + STEP_W * i;

// the newcomer on step 0, Grey stepping from step 1 to step 2, Mint on step 3
const NEW_X = stepLeft(0) + 62 * S;
const NEW_FLOOR = stepTop(0);
const G_BACK: Pt = { x: stepLeft(1) + 85 * S, y: stepTop(1) };
const G_FRONT: Pt = { x: stepLeft(2) + 40 * S, y: stepTop(2) };
const MINT_X = stepLeft(3) + 72 * S;
const MINT_FLOOR = stepTop(3);

const NEWCOMER = { color: '#7d8794', light: '#9aa3ae', dark: '#545c67' };

/** Screen point <-> unscaled figure space of a figure scaled by K about `anchor`. */
const toFig = (anchor: Pt, p: Pt): Pt => ({ x: anchor.x + (p.x - anchor.x) / K, y: anchor.y + (p.y - anchor.y) / K });
const toScreen = (anchor: Pt, p: Pt): Pt => ({ x: anchor.x + (p.x - anchor.x) * K, y: anchor.y + (p.y - anchor.y) * K });
const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

function scene() {
  // Grey mid-step, solved in figure space around his back foot
  const A = G_BACK;
  const hip = toFig(A, { x: G_BACK.x + 28 * S, y: G_BACK.y - 124 * S });
  const legs = { fB: A, fF: toFig(A, G_FRONT), hB: { x: hip.x - 80, y: hip.y }, hF: { x: hip.x + 80, y: hip.y } };
  const base = solve(hip, 12, -22, legs, 1);
  const gPlace = placeHip(base, hip, 1);
  const gShFig = figureGeometry(gPlace.x, gPlace.floor, base, 1).shoulder;
  const gSh = toScreen(A, gShFig);

  // Mint leans in from the step above
  const M = { x: MINT_X, y: MINT_FLOOR };
  const mBase: Pose = { ...STAND, lean: 18, head: 12, legBack: [-14, 10], legFront: [6, 8] };
  const mShFig = figureGeometry(MINT_X, MINT_FLOOR, mBase, -1).shoulder;

  // the newcomer at the foot of the stairs, reaching up
  const N = { x: NEW_X, y: NEW_FLOOR };
  const nBase: Pose = { ...STAND, lean: 6, head: -24 };
  const nShFig = figureGeometry(NEW_X, NEW_FLOOR, nBase, 1).shoulder;
  const nSh = toScreen(N, nShFig);

  // grip 1: Grey reaches forward, in front of his face, and Mint takes the hand
  const up = { x: gSh.x + 96 * S, y: gSh.y - 44 * S };
  // grip 2: Grey's other hand reaches back down to the newcomer
  const down = lerp(nSh, gSh, 0.44);

  const grey: Pose = { ...base, armFront: armOnto(gShFig, toFig(A, up), 1, base.lean), armBack: armOnto(gShFig, toFig(A, down), 1, base.lean) };
  const mint: Pose = { ...mBase, armFront: armOnto(mShFig, toFig(M, up), -1, mBase.lean), armBack: [-34, 40] };
  const newcomer: Pose = { ...nBase, armFront: armOnto(nShFig, toFig(N, down), 1, nBase.lean), armBack: [-6, 14] };

  const heads = {
    newcomer: toScreen(N, figureGeometry(NEW_X, NEW_FLOOR, newcomer, 1).head),
    grey: toScreen(A, figureGeometry(gPlace.x, gPlace.floor, grey, 1).head),
    mint: toScreen(M, figureGeometry(MINT_X, MINT_FLOOR, mint, -1).head),
  };
  return { grey, gPlace, mint, newcomer, heads };
}

function Stairs() {
  const pts: string[] = [`${STEP_X},${FB_H}`, `${STEP_X},${GROUND}`];
  for (let i = 0; i < STEPS; i++) pts.push(`${stepLeft(i)},${stepTop(i)}`, `${stepLeft(i) + STEP_W},${stepTop(i)}`);
  pts.push(`${FB_W},${stepTop(STEPS - 1)}`, `${FB_W},${FB_H}`);
  return (
    <>
      {/* rings around Mint, echoing the logo */}
      {[230, 330, 440, 560].map((r, i) => (
        <circle key={r} cx={1080} cy={422} r={r} fill="none" stroke="#fff" strokeWidth={2} opacity={0.075 - i * 0.015} />
      ))}
      <rect x={0} y={GROUND} width={FB_W} height={FB_H - GROUND} fill="#0b0e12" />
      <rect x={0} y={GROUND} width={STEP_X} height={3} fill="#2a313b" />
      <polygon points={pts.join(' ')} fill="#0f1318" />
      {Array.from({ length: STEPS }, (_, i) => (
        <g key={i}>
          <rect x={stepLeft(i)} y={stepTop(i)} width={4} height={RISE} fill="#1a1f26" />
          {/* tread edges get brighter the higher they go */}
          <rect x={stepLeft(i)} y={stepTop(i)} width={STEP_W} height={4} fill="#fff" opacity={0.16 + i * 0.05} />
        </g>
      ))}
    </>
  );
}

function DayLabel({ at, text, color, opacity = 1 }: { at: Pt; text: string; color: string; opacity?: number }) {
  return (
    <div style={{ position: 'absolute', left: at.x, top: at.y - 70, transform: 'translateX(-50%)', fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.22em', paddingLeft: '0.22em', color, opacity, whiteSpace: 'nowrap' }}>
      {text}
    </div>
  );
}

export function FacebookCover() {
  const { grey, gPlace, mint, newcomer, heads } = scene();
  const A = G_BACK;
  const scaled = (p: Pt) => `translate(${p.x} ${p.y}) scale(${K}) translate(${-p.x} ${-p.y})`;
  return (
    <AbsoluteFill style={{ background: '#06080b' }}>
      <svg width={FB_W} height={FB_H} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
        <Stairs />
        <g transform={scaled({ x: NEW_X, y: NEW_FLOOR })}>
          <ellipse cx={NEW_X} cy={NEW_FLOOR + 3} rx={70} ry={9} fill="#000" opacity={0.6} />
          <Figure id="fb-new" x={NEW_X} floor={NEW_FLOOR} pose={newcomer} facing={1} {...NEWCOMER} eyes="brow" mood="sad" />
        </g>
        <g transform={scaled(A)}>
          <ellipse cx={A.x} cy={A.y + 3} rx={60} ry={9} fill="#000" opacity={0.6} />
          <Figure id="fb-grey" x={gPlace.x} floor={gPlace.floor} pose={grey} facing={1} {...GREY} eyes="brow" mood="focused" />
        </g>
        <g transform={scaled({ x: MINT_X, y: MINT_FLOOR })}>
          <ellipse cx={MINT_X} cy={MINT_FLOOR + 3} rx={80} ry={10} fill="#000" opacity={0.6} />
          <MintGlow power={1.2}>
            <Figure id="fb-mint" x={MINT_X} floor={MINT_FLOOR} pose={mint} facing={-1} {...MINT} eyes="brow" mood="calm" />
          </MintGlow>
        </g>
      </svg>

      <DayLabel at={heads.newcomer} text="DAY 1" color={MUTED} opacity={0.85} />
      <DayLabel at={heads.grey} text="DAY 30" color={TEXT} />
      <DayLabel at={{ x: heads.mint.x, y: heads.mint.y }} text="DAY 365" color={BRAND} />

      {/* brand */}
      <div style={{ position: 'absolute', left: 150, top: 172, display: 'flex', alignItems: 'center', gap: 18 }}>
        <Img src={staticFile('logo.svg')} style={{ width: 60, height: 60, borderRadius: 15 }} />
        <span style={{ fontFamily: display, fontWeight: 600, fontSize: 36, color: TEXT, letterSpacing: '-0.01em' }}>Mindkeep</span>
        <span style={{ fontFamily: mono, fontWeight: 700, fontSize: 20, letterSpacing: '0.26em', color: '#76808c', marginLeft: 10 }}>COMMUNITY</span>
      </div>
      {/* headline */}
      <div style={{ position: 'absolute', left: 146, top: 260, fontFamily: display, fontWeight: 600, fontSize: 96, lineHeight: 1.0, letterSpacing: '-0.03em', color: TEXT }}>
        small steps.
        <br />
        <span style={{ color: MUTED }}>together.</span>
      </div>
      <div style={{ position: 'absolute', left: 150, top: 474, width: 560, fontFamily: display, fontWeight: 400, fontSize: 30, lineHeight: 1.35, color: '#b4bcc6' }}>
        build habits that stick.
        <br />
        and pull the next one up.
      </div>
      <div style={{ position: 'absolute', left: 150, top: 590, fontFamily: mono, fontWeight: 700, fontSize: 22, letterSpacing: '0.26em', color: '#76808c' }}>
        HABITS · FOCUS · EACH OTHER
      </div>
    </AbsoluteFill>
  );
}
