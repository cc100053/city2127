// 源 (Gen), Q05-A resident: his scene and its camera as pure functions of time (rex 2026-12-03, docs/RESIDENT_SCENE_PLAN.md #q05a-gen).
// A retired AC fitter, a regular on the tower's cool lawn. At noon he comes in off the hot paving outside the park, fanning himself
// with his straw hat (shot 1); he steps over the ice-blue rim light, his coat hem swings toward the tower (the louvres are drawing
// air), he stops fanning and puts the hat back on (shot 2); he sits on a bench in the tower's shade and opens his flask while kids
// chase between the cold seams and a pinwheel spins toward the louvres (shot 3); the camera rises to the crown and the heat plume
// (shot 4). He uses the lawn; he never tends the tower (P1, docs/SCENE_TASTE_LOG.md). Scene elements: E1 (the tower moved where an
// old man can sit at noon) and E4 (a park as a cooled room is ordinary to him).
// devGen.ts plays it on the Polyfork Professor through his own Walk / Idle clips (src/clipResident.ts) plus bone offsets.
import type { BoneOffsets, ClipMix } from './clipResident.ts';
import { act, clamp01, hold, ramp, sm } from './residentEase.ts';

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];
/** Tower axis (world x, z): the NE PARK lot, build_reverse_ac.py. Bearings are atan2(z − axis z, x − axis x) in degrees. */
export const AXIS: V2 = [-210, -135];
export const polar = (bearing: number, r: number): [number, number] => {
  const a = bearing * Math.PI / 180;
  return [AXIS[0] + r * Math.cos(a), AXIS[1] + r * Math.sin(a)];
};
const sub = (a: V2, b: V2): [number, number] => [a[0] - b[0], a[1] - b[1]];
const add = (a: V2, b: V2, k = 1): [number, number] => [a[0] + b[0] * k, a[1] + b[1] * k];
const norm = (a: V2): [number, number] => { const l = Math.hypot(a[0], a[1]); return [a[0] / l, a[1] / l]; };

/** Rings of the tower's ground (metres from the axis): the lawn's ice-blue rim light, the plinth edge, the outer paving. */
export const RIM = [22.5, 23.2] as const;
/** Walking surface height at radius r on the 45° line (measured: path 0.53, rim light 0.54, plinth 0.35, outer paving 0.43). */
export function groundAt(r: number) {
  if (r <= 22.6) return .53;
  if (r <= 23.1) return .54;
  if (r <= 23.5) return .54 - .14 * sm((r - 23.1) / .4);
  if (r <= 24.2) return .40;
  return .40 + .03 * sm((r - 24.2) / .3);
}

// His walk: along the outer paving toward the 45° path (a quarter turn about the tower, coming a little inward), a rounded corner,
// then in along the white path over the rim light. Arc length is tabulated once; position and heading are read by distance.
const IN: V2 = norm(sub(AXIS, polar(45, 1)));                                         // radial, toward the tower
const ALONG: V2 = [-Math.SQRT1_2, Math.SQRT1_2];                                         // the 45° tangent, bearing increasing
const APPROACH = norm(add([ALONG[0] * .94, ALONG[1] * .94], IN, .0));
const CORNER = polar(45, 25.0), CURVE = 1.1;
export const GEN_START = add(CORNER, APPROACH, -4.4);
const PATH: [number, number][] = [];
{
  const a = add(CORNER, APPROACH, -CURVE), b = add(CORNER, IN, CURVE), end = polar(45, 19);
  for (let i = 0; i <= 20; i++) PATH.push(add(GEN_START, sub(a, GEN_START), i / 20));
  for (let i = 1; i <= 24; i++) { const u = i / 24, w = 1 - u; PATH.push([w * w * a[0] + 2 * w * u * CORNER[0] + u * u * b[0], w * w * a[1] + 2 * w * u * CORNER[1] + u * u * b[1]]); }
  for (let i = 1; i <= 30; i++) PATH.push(add(b, sub(end, b), i / 30));
}
const LENGTH = PATH.reduce<number[]>((acc, p, i) => { acc.push(i ? acc[i - 1] + Math.hypot(p[0] - PATH[i - 1][0], p[1] - PATH[i - 1][1]) : 0); return acc; }, []);
/** Position and walking direction at distance s along the path. */
export function pathAt(s: number) {
  const d = Math.min(Math.max(s, 0), LENGTH[LENGTH.length - 1] - 1e-6);
  let i = 1;
  while (LENGTH[i] < d) i++;
  const u = (d - LENGTH[i - 1]) / (LENGTH[i] - LENGTH[i - 1]), p = PATH[i - 1], q = PATH[i];
  return { x: p[0] + (q[0] - p[0]) * u, z: p[1] + (q[1] - p[1]) * u, dir: norm(sub(q, p)) };
}
/** Distance along the path where he steps onto the rim light. */
export const S_RIM = (() => { for (let s = 0; ; s += .01) { const p = pathAt(s); if (Math.hypot(p.x - AXIS[0], p.z - AXIS[1]) < RIM[1] - .2) return s; } })();

/** Scene seconds: shot cuts, the walk, the hat, the bench. */
export const GEN_SCENE = 18;
export const GEN_CUTS = [4.5, 8, 13] as const;
export type GenShot = 'hot' | 'cross' | 'bench' | 'rise';
/** His walking speed (m/s) and the Professor's Walk stride: metres per clip cycle (1.333 s), measured from the stance foot. */
export const WALK_SPEED = .8, GEN_STRIDE = 1.36, WALK_CLIP = 1.333;
/** He steps onto the rim light at RIM_T; he slows from STOP[0] and stands at STOP[1]. */
export const RIM_T = 5.9, STOP = [6.5, 7.2] as const;
const S0 = S_RIM - WALK_SPEED * RIM_T;
/** Distance walked at scene second t (constant speed, then an even slow-down to a stop). */
export function walked(t: number) {
  const c = Math.min(t, STOP[1]);
  if (c <= STOP[0]) return S0 + WALK_SPEED * c;
  const u = (c - STOP[0]) / (STOP[1] - STOP[0]);
  return S0 + WALK_SPEED * (STOP[0] + (STOP[1] - STOP[0]) * (u - u * u / 2));
}
export const GEN_T = { fan: [0, 6.2], hatOn: [6.45, 7.0, 7.45], face: [7.3, 7.9], sit: [8.35, 9.3], open: [9.5, 10.6], sip: [10.8, 11.5, 12.1], sigh: [12.2, 13.0] } as const;

/** The bench at 67.5° (r 13.45, its back to the tower): his seat is the half away from the tower model's scale figure, which
 *  stands at the bench's other end; the seat top, and the lawn under his feet. */
export const BENCH = { bearing: 67.5, r: 13.45, side: .42, seat: .95, lawn: .48 } as const;
export const SEAT: V2 = add(polar(BENCH.bearing, BENCH.r), [-Math.sin(BENCH.bearing * Math.PI / 180), Math.cos(BENCH.bearing * Math.PI / 180)], BENCH.side);
/** Polyfork Professor (scale 1): hips height standing, and how far the hips drop and slide back to sit on a 0.47 m seat. */
export const HIPS_UP = .91, SIT_DROP = .40, SIT_BACK = .35;

const yawTo = (d: V2) => Math.atan2(d[0], d[1]);

/** Gen at scene second `time` (clamped to 0..GEN_SCENE). */
export function genPose(time: number) {
  const t = Math.min(GEN_SCENE, Math.max(0, time));
  const shot: GenShot = t < GEN_CUTS[0] ? 'hot' : t < GEN_CUTS[1] ? 'cross' : t < GEN_CUTS[2] ? 'bench' : 'rise';
  const atBench = t >= GEN_CUTS[1];
  const breath = Math.sin(t * Math.PI * 2 / 4.2), drift = Math.sin(t * Math.PI * 2 / 6.7 + 1);
  const offsets: BoneOffsets = {};
  const o = (name: string, x: number, y = 0, z = 0) => { const p = offsets[name] ?? [0, 0, 0]; offsets[name] = [p[0] + x, p[1] + y, p[2] + z]; };
  let x: number, z: number, yaw: number, clips: ClipMix, hipsLift: [number, number, number] = [0, 0, 0], ground: number;
  let fan = 0, hatToHead = 0, hem = 0, open = 0, sip = 0, sit = 0, faceTurn = 0;
  if (!atBench) {
    const s = walked(t), p = pathAt(s);
    x = p.x; z = p.z; yaw = yawTo(p.dir);
    ground = groundAt(Math.hypot(x - AXIS[0], z - AXIS[1]));
    const walk = 1 - ramp(t, STOP[0] + .2, STOP[1] + .15);
    clips = { Walk: [(s - S0) / GEN_STRIDE * WALK_CLIP, walk], Idle: [t, 1 - walk] };
    // The straw hat: fanned in his left hand (a quick flick of the wrist, slowing as the heat lets go), then up and onto his head.
    fan = hold(t, GEN_T.fan[0] - 1, GEN_T.fan[0], GEN_T.fan[1] - .5, GEN_T.fan[1]);
    const flick = Math.sin(t * Math.PI * 2 * 2.4) * fan * (1 - .5 * ramp(t, RIM_T - .3, RIM_T + .3));
    o('LeftArm', -58 * fan, 0, 22 * fan); o('LeftForeArm', -78 * fan + 6 * flick, 0, 0); o('LeftHand', 0, 26 * flick, -12 * fan);
    // the hat goes up and on: the arm lifts past the head (anticipation down first), sets it, comes down
    const lift = act((t - GEN_T.hatOn[0]) / (GEN_T.hatOn[1] - GEN_T.hatOn[0]), .1, .06) * (1 - ramp(t, GEN_T.hatOn[2], GEN_T.hatOn[2] + .5));
    o('LeftArm', -70 * lift, 0, 52 * lift); o('LeftForeArm', -105 * lift, 0, 0); o('Head', 6 * lift, 0, 0);
    hatToHead = ramp(t, GEN_T.hatOn[1] - .08, GEN_T.hatOn[1] + .12);
    // The coat hem: still on the hot paving, drawn toward the tower once he is over the rim light.
    hem = ramp(t, RIM_T - .15, RIM_T + .45);
    // He turns his face to the lens as he stands in the cool (the cross camera is on his left).
    faceTurn = ramp(t, GEN_T.face[0], GEN_T.face[1]);
    o('Head', -4 * faceTurn + 1.5 * drift, 38 * faceTurn, 0); o('Spine2', 0, 10 * faceTurn, 0);
    // the heat: a slight forward stoop on the hot paving, straighter in the cool
    o('Spine1', 6 * (1 - hem) + .8 * breath, 0, 0);
  } else {
    // At the bench (shot 3 opens on him turned with his back to it): he sits, opens the flask, sips, sighs. The park's benches
    // all have their backs to the tower, so he sits in its shade with the tower behind him, facing the hot street he came from.
    [x, z] = SEAT;
    const out = norm(sub(SEAT, AXIS));
    yaw = yawTo(out);
    ground = BENCH.lawn;
    clips = { Idle: [t, 1] };
    sit = act((t - GEN_T.sit[0]) / (GEN_T.sit[1] - GEN_T.sit[0]), .05, .04);
    const lean = Math.sin(Math.PI * clamp01((t - GEN_T.sit[0]) / (GEN_T.sit[1] - GEN_T.sit[0])));
    // he starts standing a step in front of the seat and lowers onto it, leaning forward on the way down
    x += out[0] * SIT_BACK * (1 - clamp01(sit)); z += out[1] * SIT_BACK * (1 - clamp01(sit));
    hipsLift = [0, -SIT_DROP * sit, 0];
    o('LeftUpLeg', -86 * sit, 0, 4 * sit); o('RightUpLeg', -86 * sit, 0, -4 * sit);
    o('LeftLeg', 84 * sit); o('RightLeg', 84 * sit);
    o('LeftFoot', 4 * sit); o('RightFoot', 4 * sit);
    o('Spine', 22 * lean - 4 * clamp01(sit) + .8 * breath);
    // the flask: held on his right thigh, left hand twists the cap off; a sip; then a long breath out, shoulders dropping
    open = ramp(t, GEN_T.open[0] + .3, GEN_T.open[1]);
    const hands = hold(t, GEN_T.open[0] - .3, GEN_T.open[0] + .2, GEN_T.sip[2], GEN_T.sip[2] + .5);
    o('RightArm', -30 * hands * sit, 0, 8 * hands); o('RightForeArm', -62 * hands * sit);
    sip = hold(t, GEN_T.sip[0], GEN_T.sip[1], GEN_T.sip[2] - .15, GEN_T.sip[2] + .3);
    o('Head', -14 * sip, 0, 0);
    const sigh = hold(t, GEN_T.sigh[0], GEN_T.sigh[0] + .5, GEN_T.sigh[1] + 1.5, GEN_T.sigh[1] + 3);
    o('Spine1', -8 * sigh, 0, 0); o('Head', -10 * sigh + 1.5 * drift + 6 * (1 - sigh) * hands, 8 * drift * (1 - sit), 0);
    o('LeftShoulder', 0, 0, -6 * sigh); o('RightShoulder', 0, 0, 6 * sigh);
    // hands on the knees once he sits, and in the sigh
    o('LeftArm', -24 * sit * (1 - hands), 0, 4 * sit); o('LeftForeArm', -40 * sit * (1 - hands));
    hatToHead = 1;
  }
  return {
    t, shot, x, z, yaw, ground, clips, offsets, hipsLift, sit,
    /** The hat: 0 in his left hand .. 1 on his head. `fan` 0..1 while he fans with it. */
    hatToHead, fan,
    /** The coat hem's pull toward the tower (0 hot paving .. 1 over the rim light and on the lawn). */
    hem: atBench ? .35 : hem,
    /** Flask: `open` 0 capped .. 1 cap off; `sip` 0..1 the flask at his mouth; `flaskReach` the left hand on the cap (0..1). */
    open, sip, flaskReach: atBench ? hold(t, GEN_T.open[0], GEN_T.open[0] + .35, GEN_T.open[1] - .1, GEN_T.open[1] + .3) : 0,
    /** Beat-local exposure lift on the hot paving (shot 1): the sun-white ground. */
    hot: shot === 'hot' ? 1 : shot === 'cross' ? 1 - ramp(t, RIM_T - .2, RIM_T + .8) : 0,
  };
}
export type GenPose = ReturnType<typeof genPose>;

// The children: two chase each other across the lawn, one past the lens in front of the bench and one behind it (Run clip, phase from distance),
// the third stands at the frame's edge holding a pinwheel up toward the louvres; it spins steadily in the drawn air.
/** Kid Run stride: metres per clip cycle (0.933 s). */
export const KID_STRIDE = 1.55, RUN_CLIP = .933, KID_SPEED = 2.2;
export const GEN_KIDS = [
  { from: polar(84, 15.0), to: polar(44, 15.2), start: 8.7 },
  { from: polar(88, 11.6), to: polar(42, 11.4), start: 9.25 },
] as const;
export const PINWHEEL_KID = { at: polar(76, 12.0) } as const;
export function kidPose(time: number, i: number) {
  const k = GEN_KIDS[i], len = Math.hypot(k.to[0] - k.from[0], k.to[1] - k.from[1]);
  const s = Math.min(len, Math.max(0, (time - k.start) * KID_SPEED)), u = s / len;
  const d = norm(sub(k.to, k.from));
  return { x: k.from[0] + (k.to[0] - k.from[0]) * u, z: k.from[1] + (k.to[1] - k.from[1]) * u, yaw: yawTo(d),
    clips: (s < len ? { Run: [s / KID_STRIDE * RUN_CLIP, 1] } : { Idle: [time, 1] }) as ClipMix, shown: time >= k.start && s < len };
}
/** Pinwheel angle (rad): a steady spin in the louvres' draw, with a little flutter. */
export const pinwheelAngle = (time: number) => 9 * time + .4 * Math.sin(time * 3.1);

/** Shot cameras (world metres). hot: low, long lens on the outer paving ahead of him, the tower stacked beside and behind him; cross: eye height on his
 *  left, tracking; bench: a low medium on the bench at 67.5°, from the street side with the tower behind him; then a cut to lift, low in the clear
 *  lane between the tree crowns at 42.5–50° (the trees round his bench overhang to 4 m, their tops reach 10 m), rising lift → a1 → a2 → e25h, the surveyed end (docs/handoffs/resident-gen.md). */
export const GEN_SHOTS = {
  hot: { position: [polar(49, 31)[0], .95, polar(49, 31)[1]] as V3, fov: 34 }, // clear of the surround's scale figures
  bench: { position: [polar(75, 17.0)[0], .85, polar(75, 17.0)[1]] as V3, target: [polar(69.2, 13.2)[0], 1.25, polar(69.2, 13.2)[1]] as V3, fov: 33 },
  lift: { position: [polar(46, 14.6)[0], 1.5, polar(46, 14.6)[1]] as V3, target: [-210, 16, -135] as V3, fov: 44 },
  a1: { position: [polar(46.5, 17)[0], 4.8, polar(46.5, 17)[1]] as V3, target: [-210, 45, -135] as V3, fov: 45 },
  a2: { position: [polar(46.5, 21.5)[0], 8.3, polar(46.5, 21.5)[1]] as V3, target: [-210, 50, -135] as V3, fov: 48 },
  e25h: { position: [-194.4, 9, -115.2] as V3, target: [-210, 48, -135] as V3, fov: 55 },
} as const;
type Cam = { position: [number, number, number]; target: [number, number, number]; fov: number; shot: GenShot | 'plume' };
const lerp3 = (a: V3, b: V3, w: number): [number, number, number] => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
/** The rise at path 0..1: lift → a1 → a2 → e25h, Catmull-Rom positions (continuous speed at a1 and a2). */
export function genRise(path: number) {
  const legs = [GEN_SHOTS.lift, GEN_SHOTS.a1, GEN_SHOTS.a2, GEN_SHOTS.e25h], x = clamp01(path) * 3, i = Math.min(2, Math.floor(x)), w = x - i;
  const a = legs[i], b = legs[i + 1];
  const p0 = legs[Math.max(0, i - 1)].position, p3 = legs[Math.min(3, i + 2)].position, w2 = w * w, w3 = w2 * w;
  const position = [0, 1, 2].map(k => .5 * ((2 * a.position[k]) + (-p0[k] + b.position[k]) * w + (2 * p0[k] - 5 * a.position[k] + 4 * b.position[k] - p3[k]) * w2
    + (-p0[k] + 3 * a.position[k] - 3 * b.position[k] + p3[k]) * w3)) as [number, number, number];
  return { position, target: lerp3(a.target, b.target, sm(w)), fov: a.fov + (b.fov - a.fov) * w };
}
/** The camera at scene second t. */
export function genCamera(time: number): Cam {
  const t = Math.min(GEN_SCENE, Math.max(0, time));
  if (t < GEN_CUTS[0]) {
    // Shot 1: fixed, long lens, aimed at a point between him and the tower's waist that drifts with him (≤ 4 % push-in).
    const h = GEN_SHOTS.hot, p = pathAt(walked(t)), u = t / GEN_CUTS[0];
    const at: V3 = [p.x, groundAt(Math.hypot(p.x - AXIS[0], p.z - AXIS[1])) + 1.05, p.z];
    const position = lerp3(h.position, at, .03 * sm(u));
    return { position, target: lerp3(at, [AXIS[0], 9, AXIS[1]], .08), fov: h.fov, shot: 'hot' };
  }
  if (t < GEN_CUTS[1]) {
    // Shot 2: at eye height on his left, 3.4 m off the path, a little ahead; it tracks the path point and settles as he stops.
    const p = pathAt(walked(t)), left: V2 = [p.dir[1], -p.dir[0]];
    const c = add(add([p.x, p.z], left, 3.4), p.dir, .55);
    return { position: [c[0], 1.6 + .53, c[1]], target: [p.x + p.dir[0] * .25, .53 + 1.05, p.z + p.dir[1] * .25], fov: 44, shot: 'cross' };
  }
  const b = GEN_SHOTS.bench;
  if (t < GEN_CUTS[2]) {
    const u = (t - GEN_CUTS[1]) / (GEN_CUTS[2] - GEN_CUTS[1]);
    return { position: lerp3(b.position, b.target, .035 * sm(u)), target: [...b.target], fov: b.fov, shot: 'bench' };
  }
  const u = sm((t - GEN_CUTS[2]) / (GEN_SCENE - GEN_CUTS[2] - .4));
  return { ...genRise(u), shot: u < 1 ? 'rise' : 'plume' };
}

/** Beat around the scene (seconds `u` since the building change ended): the flight down from the headline camera (MOVE), the
 *  scene, the return (BACK). blend: 0 headline .. 1 the scene camera. The caption shows from the rise. */
export const GEN_MOVE = 1.5, GEN_BACK = 1.5;
export const GEN_BEAT = GEN_MOVE + GEN_SCENE + GEN_BACK;
export const CAPTION_FROM = GEN_MOVE + GEN_CUTS[2], CAPTION_TO = GEN_BEAT - GEN_BACK;
/** Noon for a night result (rex 2026-12-03). */
export const GEN_HOUR = 12;
export function genBeat(u: number) {
  const back = GEN_BEAT - GEN_BACK;
  return {
    blend: u < back ? sm(u / GEN_MOVE) : 1 - sm((u - back) / GEN_BACK),
    scene: Math.min(GEN_SCENE, Math.max(0, u - GEN_MOVE)),
    caption: u >= CAPTION_FROM && u < CAPTION_TO,
    done: u >= GEN_BEAT,
  };
}
