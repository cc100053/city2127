// 志乃 (Shino), 81, the Q05-C snow-cloud fountain's resident: her DEV resident beat as pure functions of beat seconds (the Aoi and
// Itsuki pattern). One continuous camera on the south-west snow edge: she sits on a bench on the frost ring, her grandson Haru
// dashes into the snow; she stands, walks slowly in, takes off her straw hat and lets the snow settle on her white hair, then
// shows Haru a pinch of snow in her palm; it melts and one drop falls back into the snow. The same action at night, darker.
// src/devShino.ts maps the result onto the rigs, the set, the light and the camera.
import { breathe, hold, overshoot, smooth } from './aoiTimeline.ts';

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const key = (t: number, from: number, to: number, curve: (u: number) => number = smooth) => {
  const u = (t - from) / (to - from);
  return u <= 0 ? 0 : u >= 1 ? 1 : curve(u);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

/** Stage Q (docs/handoffs/archive/resident-shino.md): world x, z on the NE PARK lot; heights come from the ground under each point at load. */
export const SHINO_BENCH: V2 = [-216.77, -143.67];
/** The bench faces east-ish, between the snowfield's centre and the camera, so she sits three-quarters to the lens. */
export const SHINO_BENCH_YAW = 1.39;
/** Where she stops at the snow edge (r 8.0 m, -127°), and Haru's place beside her (r 6.6 m, -120°). */
export const SHINO_SPOT: V2 = [-214.81, -141.39];
export const HARU_SPOT: V2 = [-213.3, -140.72];
/** Haru's run: from beside the bench, deep into the falling snow (r 5.6 m, -114°), then back to his place beside her. */
export const HARU_START: V2 = [-216.1, -142.75];
export const HARU_RUN: V2 = [-212.28, -140.12];
/** One camera, on the frost ring at r 11.5 m, -104°: it holds on the bench, pans with her into the snow and eases in. */
export const SHINO_CAMERA = {
  position: [-212.78, 1.35, -146.16] as V3,
  bench: [-216.3, 1.0, -143.3] as V3,
  key: [-214.3, 1.72, -141.16] as V3,                        // her side of the pair: 0.6 her, 0.4 Haru
  fov: [34, 28] as const,
  push: .26,
};

/** Action length (s), fixed. The beat starts SHINO_EARLY s before the building change ends (the cloud is all but formed), flies
 *  from the close-up down to the bench in SHINO_MOVE s while she sits (the action clock starts SHINO_LEAD s in), and hands the
 *  camera back to the 2 s fly-out: the hero returns changeEnd − SHINO_EARLY + SHINO_BEAT + 2 ≈ 16.9 s after a result. */
export const SHINO_DURATION = 7.2;
export const SHINO_MOVE = 1.6, SHINO_LEAD = .8, SHINO_EARLY = 1.2;
export const SHINO_BEAT = SHINO_LEAD + SHINO_DURATION;
export const SHINO_CAPTION = '七十年ぶりの雪。街の電気を、いちばん使う冬。';
export const SHINO_CAPTION_FROM = 3.2;
/** Beat seconds: she stands, walks in, the hat comes off, snow on her hair, the palm, the melt and the drop. */
export const SHINO_BEATS = {
  stand: [0.9, 1.8], walk: [1.71, 3.87], hat: [3.78, 4.68], hatSwap: 4.275, hairSnow: [4.23, 5.58], palm: [4.86, 5.76],
  palmSnow: [5.04, 5.67], melt: [5.94, 6.66], drop: [6.345, 6.885],
} as const;
/** Seated, her hips sit this far below standing (m): the bench seat is ≈ 0.45 m. */
export const SHINO_SIT_DROP = .29;
export const SHINO_STRIDE = .9;
export const HARU_STRIDE = 1.1;

const dist = (a: V2, b: V2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Walk progress along `length` metres between beat seconds: eased start and stop, the step phase locked to the distance. */
function walk(t: number, from: number, to: number, length: number, stride: number) {
  const u = key(t, from, to);
  const moving = t > from && t < to ? Math.sin(Math.PI * clamp01((t - from) / (to - from))) ** .5 : 0;
  return { u, moving, phase: 2 * Math.PI * u * length / stride };
}

/** Joint channels (radians unless noted) and set state at beat second `t`; 0 is the rest pose for every channel. */
export function shinoPose(t: number, night = false) {
  t = Math.min(Math.max(t, 0), SHINO_DURATION);
  const B = SHINO_BEATS;
  const breath = breathe(t, 4.2), drift = breathe(t, 6.3);

  // Her: seated → standing (a small forward lean as she pushes up, then upright) → the slow walk to the snow edge.
  const stand = key(t, B.stand[0], B.stand[1]);
  const push = Math.sin(Math.PI * stand) * (stand > 0 && stand < 1 ? 1 : 0);
  const w = walk(t, B.walk[0], B.walk[1], dist(SHINO_BENCH, SHINO_SPOT), SHINO_STRIDE);
  const x = mix(SHINO_BENCH[0], SHINO_SPOT[0], w.u), z = mix(SHINO_BENCH[1], SHINO_SPOT[1], w.u);
  const sit = 1 - stand;
  const gait = Math.sin(w.phase) * w.moving;
  const legs = { swing: .3 * gait, knee: .35 * Math.max(0, Math.sin(w.phase + Math.PI / 2)) * w.moving };
  const bob = .015 * Math.abs(Math.sin(w.phase)) * w.moving;
  const lean = .35 * push + .1 * w.moving;
  // Facing: the bench direction while seated, the walk while walking, then three-quarters between the camera and Haru.
  const heading = w.moving;
  const toHaru = key(t, 4.77, 5.4) * (1 - .4 * key(t, 6.66, 7.2));

  // Gestures (0 rest, 1 pose).
  const hatLift = hold(t, [B.hat[0], B.hatSwap], [B.hatSwap, B.hatSwap + .27], u => overshoot(u, .6)); // hand up to the brim and back down
  const hatAtChest = key(t, B.hatSwap, B.hat[1] + .2) * (1 - key(t, 4.77, 5.31) * .55);    // then it hangs lower at her side
  const hatOn = t < B.hatSwap;
  const skyward = hold(t, [4.14, 4.77], [4.95, 5.4], u => overshoot(u, .8));                 // face lifted into the snow
  const palm = hold(t, [B.palm[0], B.palm[1]], [6.84, 7.38], u => overshoot(u, .9));         // right palm out between them
  const bend = .5 * hold(t, [5.04, 5.76], [6.75, 7.38]);                                       // she bends a little toward Haru
  const watch = 1 - key(t, B.walk[0], B.walk[0] + .6);                                     // seated, she watches him run in
  const hairSnow = key(t, B.hairSnow[0], B.hairSnow[1], u => u);
  const palmSnow = key(t, B.palmSnow[0], B.palmSnow[1]) * (1 - key(t, B.melt[0], B.melt[1], u => u));
  const drop = t < B.drop[0] ? -1 : key(t, B.drop[0], B.drop[1], u => u * u);             // -1 hidden, 0 at the palm, 1 in the snow
  const mouth: 'calm' | 'smile' | 'wistful' = t < 1.08 || (t >= 4.41 && t < 6.03) ? 'smile' : t >= 6.03 ? 'wistful' : 'calm';

  // Haru: beside the bench, dashes into the snow, spins with his arms up, comes back to her side and looks up at her hand.
  const run = walk(t, .18, 1.62, dist(HARU_START, HARU_RUN), HARU_STRIDE * 1.3);
  const back = walk(t, 3.06, 4.41, dist(HARU_RUN, HARU_SPOT), HARU_STRIDE);
  const hx = back.u > 0 ? mix(HARU_RUN[0], HARU_SPOT[0], back.u) : mix(HARU_START[0], HARU_RUN[0], run.u);
  const hz = back.u > 0 ? mix(HARU_RUN[1], HARU_SPOT[1], back.u) : mix(HARU_START[1], HARU_RUN[1], run.u);
  const play = hold(t, [1.62, 1.98], [2.79, 3.15]);                                            // arms up, catching snow
  const spin = 2 * Math.PI * key(t, 1.71, 2.97);                                             // one happy turn in the snow
  const haruMoving = Math.max(run.moving, back.moving);
  const haruPhase = back.u > 0 ? back.phase : run.phase;
  const haruLook = hold(t, [5.13, 5.67], [6.84, 7.38]);                                        // looks up at her palm
  const haru = { x: hx, z: hz, runU: run.u, backU: back.u, moving: haruMoving, phase: haruPhase, play, spin, look: haruLook, running: run.moving > 0, back: back.u > 0 };

  // Camera: holds on the bench, pans with her walk to the snow edge, then eases in and narrows.
  const pan = key(t, 1.35, 3.51);
  const ease = key(t, 3.6, SHINO_DURATION, u => u * (2 - u));

  return {
    t, x, z, sit, stand, push, lean, bob, legs, heading, toHaru, breath, drift, watch,
    hatLift, hatAtChest, hatOn, skyward, palm, bend, hairSnow, palmSnow, drop, mouth,
    haru, pan, ease, caption: t >= SHINO_CAPTION_FROM, night, done: t >= SHINO_DURATION,
  };
}
export type ShinoPose = ReturnType<typeof shinoPose>;

/** Camera at beat second `t`: position eased toward the target by `push`, the target panned from the bench to the snow edge. */
export function shinoCamera(t: number) {
  const p = shinoPose(t);
  const C = SHINO_CAMERA;
  const target = C.bench.map((b, i) => mix(b, C.key[i], p.pan)) as unknown as V3;
  const position = C.position.map((c, i) => mix(c, target[i], C.push * p.ease)) as unknown as V3;
  return { position, target, fov: mix(C.fov[0], C.fov[1], p.ease) };
}

type Pose = { position: V3; target: V3; fov: number };
const LOT: readonly [number, number] = [-210, -135];
const polar = (r: number, deg: number, y: number): V3 => [LOT[0] + r * Math.cos(deg * Math.PI / 180), y, LOT[1] + r * Math.sin(deg * Math.PI / 180)];
/** Move-in waypoints (r from the fountain's axis, bearing, height): out past the snow column (r ≤ 9.5 m, up to the ring at
 *  19.5 m) and above the surround's trees (r 24–34 m), then a low glide in over the plinth's planting (≤ 1.2 m) to the bench. */
export const SHINO_MOVE_VIA = [polar(34, -114, 25), polar(19, -105, 4.6)] as const;
/** The ending crane (last SHINO_RISE s of the beat): up and back over the channel, so the 2 s fly-out to hero starts above the
 *  trees and planting instead of skimming them. */
export const SHINO_RISE = 1.2;
export const SHINO_EXIT: Pose = { position: polar(15.5, -108, 8.5), target: [-213.6, 1.8, -140.6], fov: 40 };
const cubic = (a: V3, b: V3, c: V3, d: V3, s: number) =>
  [0, 1, 2].map(i => (1 - s) ** 3 * a[i] + 3 * (1 - s) ** 2 * s * b[i] + 3 * (1 - s) * s * s * c[i] + s ** 3 * d[i]) as unknown as V3;
/** Camera at beat second `u` (the action runs from SHINO_LEAD): from the close-up pose `from` it flies the waypoints into the bench
 *  framing, follows `shinoCamera`, and cranes up to SHINO_EXIT in the last SHINO_RISE s. Continuous throughout. */
export function shinoBeatCamera(u: number, from: Pose): Pose {
  const to = shinoCamera(Math.max(0, u - SHINO_LEAD));
  if (u < SHINO_MOVE) {
    const s = smooth(clamp01(u / SHINO_MOVE));
    const position = cubic(from.position, SHINO_MOVE_VIA[0], SHINO_MOVE_VIA[1], to.position, s);
    const target = from.target.map((v, i) => mix(v, to.target[i], smooth(s))) as unknown as V3;
    return { position, target, fov: mix(from.fov, to.fov, s) };
  }
  const r = smooth(clamp01((u - (SHINO_BEAT - SHINO_RISE)) / SHINO_RISE));
  if (r <= 0) return to;
  return { position: to.position.map((v, i) => mix(v, SHINO_EXIT.position[i], r)) as unknown as V3,
    target: to.target.map((v, i) => mix(v, SHINO_EXIT.target[i], r)) as unknown as V3, fov: mix(to.fov, SHINO_EXIT.fov, r) };
}
