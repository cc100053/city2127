// 源 (Gen), Q05-A resident: his action and the camera beat as pure functions of time (minatoTimeline.ts is the pattern).
// The story (docs/handoffs/resident-gen.md): he walks in with his toolbox, kneels at the reverse-AC tower's louvres and wipes the
// dust off one bay; the cleaned intake pulls harder, a child's paper pinwheel spins up and he glances at it with a small smile; he
// stands and follows the amber heat up the glass core to the crown, a little wistful, as the camera rises and pulls back to the plume.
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

export const GEN_ACTION = 7.5;
/** Story beats (seconds of action). */
export const GEN_T = { arrive: 1, knelt: 1.8, setDown: 1.55, handoff: 1.75, wipe: [2, 3.7], spin: 3.6, smile: [4.05, 5.2], stand: [5.3, 6.3], look: [6.2, 7.3], wistful: 6.5 } as const;
export const HIPS_STAND = .80, HIPS_KNEEL = .43, WALK_FROM = 1.8;

// Body channels. Walk 0–1 s, kneel 1–1.8 s, wipe 2–3.7 s, glance 4–5.2 s, stand 5.3–6.3 s, look up 6.2–7.3 s.
const K = {
  /** Added to the kneel heading: he walks in facing his way (55° to his right of it) and turns in as he arrives. */
  turn: [[0, 45], [.7, 45], [1.2, 0]],
  hips: [[0, HIPS_STAND], [1, HIPS_STAND], [1.8, HIPS_KNEEL], [5.3, HIPS_KNEEL], [6.3, HIPS_STAND]],
  upperLegL: [[1, 0], [1.8, -104], [5.3, -104], [6.3, 0]],
  lowerLegL: [[1, 0], [1.8, 104], [5.3, 104], [6.3, 0]],
  upperLegR: [[1, 0], [1.8, 4], [5.3, 4], [6.3, 0]],
  lowerLegR: [[1, 0], [1.8, 105], [5.3, 105], [6.3, 0]],
  torsoX: [[0, 4], [1, 4], [1.6, 24], [2.1, 10], [3.7, 10], [4.1, 6], [5.2, 6], [5.8, 14], [6.3, 2], [6.6, 0], [7.2, -7]],
  torsoZ: [[1.9, 0], [2.2, 14], [3.6, 14], [4, 0]],
  torsoY: [[1.9, 0], [2.2, -18], [3.6, -18], [4.05, 26], [5.15, 26], [5.6, 0]],
  headX: [[0, 6], [1, 8], [1.6, 4], [2.1, -12], [3.7, -12], [4, -6], [5.2, -6], [6.2, -2], [7.1, -40]],
  headY: [[1.9, 0], [2.2, 10], [3.6, 10], [4.05, 50], [5.15, 50], [5.6, 0], [6.4, 0], [7.2, -34]],
  // right arm: carries the toolbox, sets it down (1.2–1.55), meets the left hand for the cloth (1.75), wipes sideways (2–3.7)
  upperArmRX: [[1, 0], [1.4, -34], [1.55, -30], [1.75, -42], [2.05, 4], [3.65, 4], [4, -24], [5.2, -24], [5.8, -6], [6.4, 0]],
  upperArmRZ: [[0, -4], [1, -4], [1.4, -6], [1.75, 12], [2.05, -78], [3.65, -78], [4, -10], [5.2, -10], [6, -4]],
  lowerArmRX: [[1, 0], [1.4, -20], [1.75, -58], [2.05, -18], [3.65, -18], [4, -48], [5.2, -48], [6, -6]],
  // left arm: carries the cloth, holds it out to the right hand (1.75), then rests on the left knee
  upperArmLX: [[1, 0], [1.5, -20], [1.75, -42], [2.05, -32], [5.2, -32], [5.8, -6], [6.4, 0]],
  upperArmLZ: [[1, 3], [1.5, 3], [1.75, -14], [2.05, 2], [5.4, 2], [6, 3]],
  lowerArmLX: [[1, 0], [1.75, -58], [2.05, -38], [5.2, -38], [6, -4]],
} satisfies Record<string, Keys>;

/** Body pose at `time` seconds of action (clamped to 0..GEN_ACTION). */
export function genPose(time: number) {
  const t = Math.min(GEN_ACTION, Math.max(0, time));
  const d = -WALK_FROM * (1 - clamp01(t / GEN_T.arrive)) ** 2; // eases out onto the kneel spot
  const stride = Math.sin(((d + WALK_FROM) / .62) * Math.PI) * (1 - sm((t - .8) / .2)); // a step per 0.62 m, settling as he arrives
  const wipe = t > GEN_T.wipe[0] && t < GEN_T.wipe[1] ? Math.sin((t - GEN_T.wipe[0]) * Math.PI * 2 * 1.6) * sm((t - GEN_T.wipe[0]) / .25) * (1 - sm((t - GEN_T.wipe[1] + .25) / .25)) : 0;
  return {
    t,
    /** Metres short of the kneel spot along the walk-in (negative = still walking in). */
    walk: d,
    turn: key(K.turn, t),
    hips: key(K.hips, t) + Math.abs(stride) * .02,
    upperLegL: key(K.upperLegL, t) + stride * 22, lowerLegL: key(K.lowerLegL, t) + Math.max(0, stride) * 24,
    upperLegR: key(K.upperLegR, t) - stride * 22, lowerLegR: key(K.lowerLegR, t) + Math.max(0, -stride) * 24,
    torso: [key(K.torsoX, t), key(K.torsoY, t), key(K.torsoZ, t)] as const,
    head: [key(K.headX, t), key(K.headY, t), 0] as const,
    upperArmR: [key(K.upperArmRX, t) + wipe * 12 - stride * 8, 0, key(K.upperArmRZ, t) + wipe * 7] as const,
    lowerArmR: [key(K.lowerArmRX, t) - wipe * 10, 0, 0] as const,
    upperArmL: [key(K.upperArmLX, t) + stride * 14, 0, key(K.upperArmLZ, t)] as const,
    lowerArmL: [key(K.lowerArmLX, t), 0, 0] as const,
    /** The toolbox leaves the right hand for the ground; its lid opens as he lets go. */
    toolboxDown: t >= GEN_T.setDown, lid: -100 * sm((t - GEN_T.setDown) / .35),
    /** The cloth passes from the left hand to the right at the hand-off. */
    clothRight: t >= GEN_T.handoff,
    /** Dust left on the bay: 1 dusty .. 0 clean, cleared from the right edge as the strokes go. */
    dust: 1 - sm((t - GEN_T.wipe[0] - .1) / (GEN_T.wipe[1] - GEN_T.wipe[0] - .3)),
    mouth: (t >= GEN_T.wistful ? 'wistful' : t >= GEN_T.smile[0] && t < GEN_T.smile[1] ? 'smile' : 'neutral') as 'neutral' | 'smile' | 'wistful',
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

// Camera beat after the headline building change (seconds `u` since it ended): move to Gen (MOVE), the action (GEN_ACTION), and from
// RISE_AT seconds into the action the camera rises and pulls back over the trees to the crown and plume (RISE), holds there (HOLD), then
// returns to the headline shot (BACK). blend: 0 headline .. 1 the resident path; path: 0 at s045 .. 1 at the plume end pose.
export const GEN_MOVE = 1.5, RISE_AT = 6, GEN_RISE = 4, GEN_HOLD = 1.5, GEN_BACK = 1.5;
export const GEN_BEAT = GEN_MOVE + RISE_AT + GEN_RISE + GEN_HOLD + GEN_BACK;
export const CAPTION_FROM = GEN_MOVE + 5, CAPTION_TO = GEN_MOVE + RISE_AT + GEN_RISE + GEN_HOLD;
export function genBeat(u: number) {
  const back = GEN_BEAT - GEN_BACK;
  return {
    blend: u < back ? sm(u / GEN_MOVE) : 1 - sm((u - back) / GEN_BACK),
    action: Math.min(GEN_ACTION, Math.max(0, u - GEN_MOVE)),
    path: sm((u - GEN_MOVE - RISE_AT) / GEN_RISE),
    caption: u >= CAPTION_FROM && u < CAPTION_TO,
    done: u >= GEN_BEAT,
  };
}

/** Camera poses (world metres): the s045 shot, the rise over the trees and the plume end pose e25h (handoff 拉遠終點勘察). */
export const GEN_SHOTS = {
  s045: { position: [-202.99, 1.62, -125.28], target: [-204.05, 1.12, -128.36], fov: 50 },
  a1: { position: [-200.9, 6, -121.7], target: [-210, 55, -135], fov: 53 },
  a2: { position: [-197.0, 9, -117.8], target: [-210, 50, -135], fov: 55 },
  e25h: { position: [-194.4, 9, -115.2], target: [-210, 48, -135], fov: 55 },
} as const;
type V3 = readonly [number, number, number];
const lerp3 = (a: V3, b: V3, w: number): [number, number, number] => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
/** Pose along s045 -> a1 -> a2 -> e25h at path 0..1: piecewise in thirds, smoothed inside each third (continuous, rising first). */
export function genPath(path: number) {
  const legs = [GEN_SHOTS.s045, GEN_SHOTS.a1, GEN_SHOTS.a2, GEN_SHOTS.e25h], x = clamp01(path) * 3, i = Math.min(2, Math.floor(x)), w = x - i;
  const a = legs[i], b = legs[i + 1];
  // Catmull-Rom-ish blend of positions keeps the speed continuous at a1 and a2; targets and fov blend linearly per leg.
  const p0 = legs[Math.max(0, i - 1)].position, p3 = legs[Math.min(3, i + 2)].position, w2 = w * w, w3 = w2 * w;
  const position = [0, 1, 2].map(k => .5 * ((2 * a.position[k]) + (-p0[k] + b.position[k]) * w + (2 * p0[k] - 5 * a.position[k] + 4 * b.position[k] - p3[k]) * w2
    + (-p0[k] + 3 * a.position[k] - 3 * b.position[k] + p3[k]) * w3)) as [number, number, number];
  return { position, target: lerp3(a.target, b.target, w), fov: a.fov + (b.fov - a.fov) * w };
}
