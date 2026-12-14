// 源 (Gen), Q05-A resident: his action and the camera beat as pure functions of time (minatoTimeline.ts is the pattern).
// The story (docs/handoffs/archive/resident-gen.md): a retired AC fitter walks in with his flask, kneels at the reverse-AC tower's louvres
// and holds his towel up to the intake to feel the draw; the tower's own maintenance drone drops in and blows the dust film off the
// bay (he is never the fixer: docs/BUILDING_STORIES.md rule 7), the cleaned intake pulls the towel flat, a child's paper pinwheel
// spins up and he glances at it with a small smile; he stands and follows the amber heat up the glass core to the crown, a little
// wistful, as the camera rises and pulls back to the plume. (Coordinator-requested 2026-12-03, awaiting rex; it replaced his wiping.)
// Joint angles are degrees in three.js node space (gen.glb, rest pose all zero): rx < 0 swings a limb forward, rx > 0 leans the torso
// or head forward (down); rz < 0 raises the right arm sideways, rz > 0 the left; torso rz > 0 bends toward his right; ry > 0 turns left.

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const sm = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
type Keys = readonly (readonly [number, number])[];
/** Smoothstep between [time, value] keys; holds the first and last value. */
export function key(keys: Keys, t: number) {
  const i = keys.findIndex(k => k[0] > t);
  if (i < 0) return keys[keys.length - 1][1];
  if (i === 0) return keys[0][1];
  const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
  return v0 + (v1 - v0) * sm((t - t0) / (t1 - t0));
}

export const GEN_ACTION = 8.6;
/** Story beats (seconds of action). `offer`: the towel held up to the intake; `drone`: the maintenance drone in, clearing, out;
 *  `clear`: the dust film blown off. Night swaps the glance at the child for his headlamp following the drone away, and a small nod. */
export const GEN_T = { arrive: 1, knelt: 1.9, setDown: 1.55, handoff: 1.75, offer: [2, 3.7], drone: [1.7, 2.45, 3.6, 4.7], clear: [2.5, 3.45], spin: 3.6, smile: [4.05, 5.2], nightSmile: [5.05, 5.5],
  stand: [5.3, 6.35], turn: [6, 6.9], look: [6.6, 7.55], wistful: 6.9, lookHold: [7, GEN_ACTION] } as const;
export const HIPS_STAND = .80, HIPS_KNEEL = .43, WALK_FROM = 1.8;
/** He turns to face the tower axis once he stands (heading + TURN_TOWER; negative turns him clockwise seen from above, toward the louvre
 *  on his right), so the look up the glass core reads from behind his right shoulder. */
export const TURN_TOWER = -130;

// Body channels. Walk 0–1 s, kneel 1–1.9 s, towel held to the intake 2–3.7 s, glance (night: headlamp check) 3.7–5.4 s, stand 5.3–6.35 s, turn to the tower
// 6–6.9 s, look up 6.6–7.55 s, hold to 8.6 s. Kneel, stand and turns carry a small counter-move first and pass the pose before settling.
const S = HIPS_STAND, KN = HIPS_KNEEL;
const K = {
  /** Added to the kneel heading: he walks in facing his way (135° to the right of the kneel heading), pivots in, later turns to the tower. */
  turn: [[0, -135], [.55, -135], [1.25, 0], [6, 0], [6.1, 4], [6.7, TURN_TOWER - 5], [6.95, TURN_TOWER]],
  hips: [[0, S], [1, S], [1.12, S + .02], [1.7, KN - .012], [1.9, KN], [5.3, KN], [5.45, KN - .015], [6.1, S + .015], [6.35, S]],
  upperLegL: [[1, 0], [1.7, -108], [1.9, -104], [5.35, -104], [6.2, 2], [6.4, 0]],
  lowerLegL: [[1, 0], [1.7, 108], [1.9, 104], [5.35, 104], [6.2, -2], [6.4, 0]],
  upperLegR: [[1, 0], [1.8, 4], [5.35, 4], [6.3, 0]],
  lowerLegR: [[1, 0], [1.7, 108], [1.9, 105], [5.35, 105], [6.3, 0]],
  torsoX: [[0, 4], [1, 4], [1.15, 0], [1.6, 26], [2.1, 10], [3.7, 10], [4.1, 6], [5.2, 6], [5.4, 16], [6.2, -2], [6.4, 0], [7.4, -8]],
  torsoZ: [[1.9, 0], [2.2, 14], [3.6, 14], [4, 0]],
  torsoY: [[1.9, 0], [2.2, -18], [3.6, -18], [3.75, -22], [4.05, 30], [4.3, 26], [5.15, 26], [5.6, 0]],
  torsoYNight: [[1.9, 0], [2.2, -18], [3.6, -18], [4, -24], [5.2, -24], [5.6, 0]],
  headX: [[0, 6], [1, 8], [1.6, 4], [2.1, -12], [3.7, -12], [4, -6], [5.2, -6], [6.2, -2], [6.6, 2], [7.35, -48], [7.6, -44]],
  headXNight: [[0, 6], [1, 8], [1.6, 4], [2.1, -12], [3.7, -12], [3.9, -4], [4.9, -4], [5.02, 9], [5.18, -2], [5.3, 4], [5.45, 0], [6.2, -2], [6.6, 2], [7.35, -48], [7.6, -44]],
  headY: [[1.9, 0], [2.2, 10], [3.6, 10], [3.75, 4], [4.05, 56], [4.3, 50], [5.15, 50], [5.6, 0], [6.6, 0], [7.3, -16]],
  /** Night: the headlamp sweeps the cleaned bay twice (head to his right, toward the louvre), then he nods. */
  headYNight: [[1.9, 0], [2.2, 10], [3.6, 10], [4, -34], [4.35, -14], [4.7, -34], [4.95, -24], [5.6, 0], [6.6, 0], [7.3, -16]],
  // right arm: carries the flask, reaches down and sets it on the ground (1.2–1.55), meets the left hand for the towel (1.75), holds it out to the intake (2–3.7)
  upperArmRX: [[1, 0], [1.4, -34], [1.55, -30], [1.75, -42], [2.05, 4], [3.65, 4], [4, -24], [5.2, -24], [5.8, -6], [6.4, 0]],
  upperArmRZ: [[0, -4], [1, -4], [1.4, -6], [1.75, 12], [2.05, -78], [3.65, -78], [4, -10], [5.2, -10], [6, -4]],
  lowerArmRX: [[1, 0], [1.4, -20], [1.75, -58], [2.05, -18], [3.65, -18], [4, -48], [5.2, -48], [6, -6]],
  // left arm: carries the cloth, holds it out to the right hand (1.75), then rests on the left knee
  upperArmLX: [[1, 0], [1.5, -20], [1.75, -42], [2.05, -32], [5.2, -32], [5.8, -6], [6.4, 0]],
  upperArmLZ: [[1, 3], [1.5, 3], [1.75, -14], [2.05, 2], [5.4, 2], [6, 3]],
  lowerArmLX: [[1, 0], [1.75, -58], [2.05, -38], [5.2, -38], [6, -4]],
} satisfies Record<string, Keys>;

/** Body pose at `time` seconds of action (clamped to 0..GEN_ACTION); `night` swaps the glance for the headlamp check. */
export function genPose(time: number, night = false) {
  const t = Math.min(GEN_ACTION, Math.max(0, time));
  const d = -WALK_FROM * (1 - clamp01(t / GEN_T.arrive)) ** 2; // eases out onto the kneel spot
  const stride = Math.sin(((d + WALK_FROM) / .62) * Math.PI) * (1 - sm((t - .8) / .2)); // a step per 0.62 m, settling as he arrives
  // The intake tugs the held towel: a small tremor while the arm is out, so the hand reads as holding against a draw, not wiping.
  const wipe = t > GEN_T.offer[0] && t < GEN_T.offer[1] ? .15 * Math.sin((t - GEN_T.offer[0]) * Math.PI * 2 * 3.1) * sm((t - GEN_T.offer[0]) / .25) * (1 - sm((t - GEN_T.offer[1] + .25) / .25)) : 0;
  const [dIn, dHover, dOff, dGone] = GEN_T.drone;
  const smile = night ? GEN_T.nightSmile : GEN_T.smile;
  return {
    t,
    /** Metres short of the kneel spot along the walk-in (negative = still walking in). */
    walk: d,
    turn: key(K.turn, t),
    hips: key(K.hips, t) + Math.abs(stride) * .02,
    upperLegL: key(K.upperLegL, t) + stride * 22, lowerLegL: key(K.lowerLegL, t) + Math.max(0, stride) * 24,
    upperLegR: key(K.upperLegR, t) - stride * 22, lowerLegR: key(K.lowerLegR, t) + Math.max(0, -stride) * 24,
    torso: [key(K.torsoX, t), key(night ? K.torsoYNight : K.torsoY, t), key(K.torsoZ, t)] as const,
    head: [key(night ? K.headXNight : K.headX, t), key(night ? K.headYNight : K.headY, t), 0] as const,
    upperArmR: [key(K.upperArmRX, t) + wipe * 12 - stride * 8, 0, key(K.upperArmRZ, t) + wipe * 7] as const,
    lowerArmR: [key(K.lowerArmRX, t) - wipe * 10, 0, 0] as const,
    upperArmL: [key(K.upperArmLX, t) + stride * 14, 0, key(K.upperArmLZ, t)] as const,
    lowerArmL: [key(K.lowerArmLX, t), 0, 0] as const,
    /** Flask: 0 in the right hand .. 1 on the ground; it travels with the reach-down (1.3–1.55 s) instead of jumping. */
    flask: sm((t - GEN_T.setDown + .25) / .25),
    /** Towel: 0 in the left hand .. 1 in the right, passed while the hands meet (1.62–1.8 s). */
    cloth: sm((t - GEN_T.handoff + .13) / .18),
    /** How hard the intake draws the held towel toward the bay: a little while dusty, flat against it once clean, let go as he stands. */
    pull: .35 * sm((t - 2.05) / .35) + .65 * sm((t - GEN_T.clear[1] + .1) / .3) - sm((t - 5.2) / .35),
    /** Maintenance drone: `come` 0 high above the bay .. 1 hovering at it, `go` 0 .. 1 climbing away. */
    drone: { come: sm((t - dIn) / (dHover - dIn)), go: sm((t - dOff) / (dGone - dOff)), shown: t > dIn - .05 && t < dGone },
    /** Dust left on the bay: 1 dusty .. 0 clean, blown off from the right edge as the drone passes. */
    dust: 1 - sm((t - GEN_T.clear[0]) / (GEN_T.clear[1] - GEN_T.clear[0])),
    mouth: (t >= GEN_T.wistful ? 'wistful' : t >= smile[0] && t < smile[1] ? 'smile' : 'neutral') as 'neutral' | 'smile' | 'wistful',
  };
}
export type GenPose = ReturnType<typeof genPose>;

/** The child's pinwheel: spin rate (rad/s) ramps up once the bay is clean (the intake pulls harder); `angle` integrates it exactly. */
const SPIN_MAX = 14, SPIN_UP = .7;
export function pinwheelAngle(time: number) {
  const t = Math.max(0, time - GEN_T.spin);
  // rate = SPIN_MAX * u^2 for u = t / SPIN_UP < 1, then SPIN_MAX: integral SPIN_MAX * SPIN_UP * u^3 / 3, then linear.
  return t < SPIN_UP ? SPIN_MAX * SPIN_UP * (t / SPIN_UP) ** 3 / 3 : SPIN_MAX * SPIN_UP / 3 + SPIN_MAX * (t - SPIN_UP);
}
/** The child: holds the pinwheel up, bounces and looks up at it once it spins. */
export function kidPose(time: number) {
  const t = Math.min(GEN_ACTION, Math.max(0, time)), joy = sm((t - GEN_T.spin - .4) / .4) * (1 - sm((t - 6.4) / .6));
  return {
    bounce: Math.abs(Math.sin((t - GEN_T.spin) * Math.PI * 2.2)) * .045 * joy,
    armR: -150 + 10 * joy * Math.sin(t * 9), armL: -20 - 70 * joy,
    head: [-18 * sm((t - GEN_T.spin) / .5), 12 - 30 * sm((t - 4.2) / .6), 0] as const,
    spin: pinwheelAngle(t),
  };
}

/** Camera poses (world metres): the s045 shot, the look-up from behind his shoulder, the rise over the trees, the plume end pose e25h. */
export const GEN_SHOTS = {
  s045: { position: [-202.99, 1.62, -125.28], target: [-204.05, 1.12, -128.36], fov: 50 },
  lookup: { position: [-201.34, 1.5, -127.18], target: [-208.41, 6.5, -133.2], fov: 64 },
  a1: { position: [-200.9, 6, -121.7], target: [-210, 55, -135], fov: 53 },
  a2: { position: [-197.0, 9, -117.8], target: [-210, 50, -135], fov: 55 },
  e25h: { position: [-194.4, 9, -115.2], target: [-210, 48, -135], fov: 55 },
} as const;

// Camera beat after the headline building change (seconds `u` since it ended): move to Gen (MOVE), the action (GEN_ACTION: s045 until
// LOOK_MOVE, a 0.9 s move behind his shoulder for the look up, held to the end of the action), then the rise and pull-back over the trees
// to the crown and plume (RISE), a hold there (HOLD) and the return to the headline shot (BACK). blend: 0 headline .. 1 the resident camera.
export const GEN_MOVE = 1.5, LOOK_MOVE = [6.1, 7] as const, GEN_RISE = 4, GEN_HOLD = 1.5, GEN_BACK = 1.5;
export const GEN_BEAT = GEN_MOVE + GEN_ACTION + GEN_RISE + GEN_HOLD + GEN_BACK;
export const CAPTION_FROM = GEN_MOVE + 5, CAPTION_TO = GEN_BEAT - GEN_BACK;
export function genBeat(u: number) {
  const back = GEN_BEAT - GEN_BACK;
  return {
    blend: u < back ? sm(u / GEN_MOVE) : 1 - sm((u - back) / GEN_BACK),
    action: Math.min(GEN_ACTION, Math.max(0, u - GEN_MOVE)),
    caption: u >= CAPTION_FROM && u < CAPTION_TO,
    done: u >= GEN_BEAT,
  };
}
type V3 = readonly [number, number, number];
const lerp3 = (a: V3, b: V3, w: number): [number, number, number] => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
/** Rise along lookup -> a1 -> a2 -> e25h at path 0..1: piecewise in thirds, Catmull-Rom positions (continuous speed at a1 and a2). */
export function genPath(path: number) {
  const legs = [GEN_SHOTS.lookup, GEN_SHOTS.a1, GEN_SHOTS.a2, GEN_SHOTS.e25h], x = clamp01(path) * 3, i = Math.min(2, Math.floor(x)), w = x - i;
  const a = legs[i], b = legs[i + 1];
  const p0 = legs[Math.max(0, i - 1)].position, p3 = legs[Math.min(3, i + 2)].position, w2 = w * w, w3 = w2 * w;
  const position = [0, 1, 2].map(k => .5 * ((2 * a.position[k]) + (-p0[k] + b.position[k]) * w + (2 * p0[k] - 5 * a.position[k] + 4 * b.position[k] - p3[k]) * w2
    + (-p0[k] + 3 * a.position[k] - 3 * b.position[k] + p3[k]) * w3)) as [number, number, number];
  return { position, target: lerp3(a.target, b.target, w), fov: a.fov + (b.fov - a.fov) * w };
}
/** The resident camera at beat second `u` (before blending with the headline camera): s045, the move to the look-up, the rise. */
export function genCamera(u: number) {
  const a = u - GEN_MOVE, s = GEN_SHOTS.s045, l = GEN_SHOTS.lookup;
  if (a < GEN_ACTION) {
    const w = sm((a - LOOK_MOVE[0]) / (LOOK_MOVE[1] - LOOK_MOVE[0]));
    return { position: lerp3(s.position, l.position, w), target: lerp3(s.target, l.target, w), fov: s.fov + (l.fov - s.fov) * w, shot: w < .5 ? 's045' : 'lookup' };
  }
  const p = sm((a - GEN_ACTION) / GEN_RISE);
  return { ...genPath(p), shot: p < 1 ? 'rise' : 'plume' };
}
