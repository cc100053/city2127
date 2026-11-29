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

/** Stage Q (docs/handoffs/resident-shino.md): world x, z on the NE PARK lot; heights come from the ground under each point at load. */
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
  bench: [-215.9, 1.0, -143.0] as V3,
  key: [-214.21, 1.3, -141.12] as V3,                       // her side of the pair: 0.6 her, 0.4 Haru
  fov: [40, 30] as const,
  push: .3,
};

/** Action length (s), fixed: the hero returns ≈ 8.1 + 1.5 + SHINO_DURATION + 1.5 s after a result (handoff, time budget). */
export const SHINO_DURATION = 8;
export const SHINO_CAPTION = '七十年ぶりの雪。街の電気を、いちばん使う冬。';
export const SHINO_CAPTION_FROM = 4;
/** Beat seconds: she stands, walks in, the hat comes off, snow on her hair, the palm, the melt and the drop. */
export const SHINO_BEATS = {
  stand: [1.0, 2.0], walk: [1.9, 4.3], hat: [4.2, 5.2], hatSwap: 4.75, hairSnow: [4.7, 6.2], palm: [5.4, 6.4],
  palmSnow: [5.6, 6.3], melt: [6.6, 7.4], drop: [7.05, 7.65],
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
  const toHaru = key(t, 5.3, 6.0) * (1 - .4 * key(t, 7.4, 8.0));

  // Gestures (0 rest, 1 pose).
  const hatLift = hold(t, [B.hat[0], B.hatSwap], [B.hatSwap, B.hatSwap + .3], u => overshoot(u, .6)); // hand up to the brim and back down
  const hatAtChest = key(t, B.hatSwap, B.hat[1] + .2) * (1 - key(t, 5.3, 5.9) * .55);    // then it hangs lower at her side
  const hatOn = t < B.hatSwap;
  const skyward = hold(t, [4.6, 5.3], [5.5, 6.0], u => overshoot(u, .8));                 // face lifted into the snow
  const palm = hold(t, [B.palm[0], B.palm[1]], [7.6, 8.2], u => overshoot(u, .9));         // right palm out between them
  const bend = .5 * hold(t, [5.6, 6.4], [7.5, 8.2]);                                       // she bends a little toward Haru
  const watch = 1 - key(t, B.walk[0], B.walk[0] + .6);                                     // seated, she watches him run in
  const hairSnow = key(t, B.hairSnow[0], B.hairSnow[1], u => u);
  const palmSnow = key(t, B.palmSnow[0], B.palmSnow[1]) * (1 - key(t, B.melt[0], B.melt[1], u => u));
  const drop = t < B.drop[0] ? -1 : key(t, B.drop[0], B.drop[1], u => u * u);             // -1 hidden, 0 at the palm, 1 in the snow
  const mouth: 'calm' | 'smile' | 'wistful' = t < 1.2 || (t >= 4.9 && t < 6.7) ? 'smile' : t >= 6.7 ? 'wistful' : 'calm';

  // Haru: beside the bench, dashes into the snow, spins with his arms up, comes back to her side and looks up at her hand.
  const run = walk(t, .2, 1.8, dist(HARU_START, HARU_RUN), HARU_STRIDE * 1.3);
  const back = walk(t, 3.4, 4.9, dist(HARU_RUN, HARU_SPOT), HARU_STRIDE);
  const hx = back.u > 0 ? mix(HARU_RUN[0], HARU_SPOT[0], back.u) : mix(HARU_START[0], HARU_RUN[0], run.u);
  const hz = back.u > 0 ? mix(HARU_RUN[1], HARU_SPOT[1], back.u) : mix(HARU_START[1], HARU_RUN[1], run.u);
  const play = hold(t, [1.8, 2.2], [3.1, 3.5]);                                            // arms up, catching snow
  const spin = 2 * Math.PI * key(t, 1.9, 3.3);                                             // one happy turn in the snow
  const haruMoving = Math.max(run.moving, back.moving);
  const haruPhase = back.u > 0 ? back.phase : run.phase;
  const haruLook = hold(t, [5.7, 6.3], [7.6, 8.2]);                                        // looks up at her palm
  const haru = { x: hx, z: hz, runU: run.u, backU: back.u, moving: haruMoving, phase: haruPhase, play, spin, look: haruLook, running: run.moving > 0, back: back.u > 0 };

  // Camera: holds on the bench, pans with her walk to the snow edge, then eases in and narrows.
  const pan = key(t, 1.5, 3.9);
  const ease = key(t, 4.0, SHINO_DURATION, u => u * (2 - u));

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
