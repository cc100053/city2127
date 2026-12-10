// The guest as a resident through the time jump (rex 2026-12-07): where the figure is and what it does at sample time t. Visitor →
// resident: it flies a way of its own before the camera, lands first at the first building and faces us (no waving, rex 2026-12-09), then joins the people at the other three and
// stays at the fourth. Pure in time like the camera (opening/tourCamera.js), so the recorder can seek and an early 次へ never jumps.
// The figure itself is src/guestFigure.ts, its places src/guestAnchors.ts, its feel constants survey/src/shared/showTuning.ts (`guest.*`).
import * as T from 'three';
import { DWELL_MIN_S } from '../survey/src/shared/timeJump.ts';
import { tuned } from '../survey/src/shared/showTuning.ts';
import { GUEST_ANCHORS, type GuestAct, type GuestAnchor } from './guestAnchors.ts';

export type CameraAt = { pos: T.Vector3; aim: T.Vector3; fov?: number };
type Stop = { question: string; option: string; aim: T.Vector3 };
type Plan = { stops: { arrive: number; leave: number }[]; back: number };
export type GuestFrame = {
  position: [number, number, number]; scale: number;
  /** Heading of its way (radians, atan2(x, z)) and its climb; `roll` about that way (+ its left side down), then `lean` from upright head first into it. */
  yaw: number; climb: number; roll: number; lean: number;
  /** What its body does in the air: `trail` how far the legs are behind the roll, `glance` where the head turns (radians, + left), `surge` −1 falling back to 1 shooting ahead. */
  trail: number; glance: number; surge: number;
  /** 1 in the air, 0 on the ground. */
  fly: number;
  act: GuestAct;
  /** 1 while it stands and faces the lens in the first stop's close-up, arms down; its own act waits. */
  facing: number;
  /** Seconds of the figure's own motion, and metres walked (its steps keep to the ground). */
  time: number; walked: number;
  /** Residents beside the figure at this stop (position, yaw); they only exist with it. */
  crowd: { position: [number, number, number]; yaw: number; scale: number }[];
  /** `guest.model`, read on the host page (the city's frame has its own copy of the tuning): 1 the chibi, 0 the Polyfork resident. */
  model: number;
};

/** Head size. The first is the default, rex's pick (2026-12-08). */
export const GUEST_STYLES = { build: ['soft', 'natural', 'toy'] } as const;
export type GuestStyle = { [K in keyof typeof GUEST_STYLES]: typeof GUEST_STYLES[K][number] };

const { clamp, degToRad, lerp, smoothstep, smootherstep } = T.MathUtils;
const UP = new T.Vector3(0, 1, 0), HEIGHT = 1.72;
/** The flying figure's middle distance from the lens (m), where `guest.size` is its size. It is drawn smaller instead of further out: at true size it would fly 30 m ahead,
 *  inside the buildings the camera passes. The one deliberate exception to nearCamera.ts's clear space. */
const AHEAD = 9;
/** Seconds of the camera's dive onto the standing figure. */
const DIVE = 2.4;
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const heading = (v: T.Vector3) => Math.atan2(v.x, v.z);
export const anchorOf = (stop?: Stop): GuestAnchor | undefined => stop && GUEST_ANCHORS[stop.question + stop.option];

/**
 * Its own way through the ride (rex 2026-12-08: at one distance and one angle it looked like a sticker on the lens): [ride s, right and up
 * of its place (half frame heights), m from the lens, its heading off its course (°, + left)].
 */
const WAY: readonly (readonly [number, number, number, number, number])[] = [
  // Out of the glass close by, then off ahead, low over the track. (The vote lights are drawn over everything: it keeps under or over them.)
  [.5, 0, -.15, 6.5, 0], [1.6, 0, -.15, 6.5, 0], [2.8, -.1, -.28, 9, -12], [3.8, -.2, -.22, 11.5, 14],
  // Across the frame under the Fuji TV sphere and back.
  [5, -.86, .02, 8, -16], [6, -.45, -.06, 7, 10], [7, .1, .26, 9, -14],
  // The ride hangs before the giant loop: it hovers against the sky in it, half turned; then first through it.
  [8, .06, .46, 7.4, -42], [9.3, -.04, .42, 7.2, -30], [10, -.1, .36, 9, -10], [10.6, -.22, .3, 12, 0],
  // Over the bay, where it rolls once (SPIN).
  [11.6, -.72, .2, 10, 8], [12.5, -.5, .16, 8.5, 0],
  // The camera looks back at the city and backs away from it: far off at first, it comes flying after us, turned in from its
  // course to the lens; then it brakes, hovers and turns to the city.
  [13.3, .1, .34, 12.5, -12], [13.9, -.1, .4, 12.5, -28], [14.7, .3, .3, 9.5, -34], [15.6, .02, .2, 6, -46], [16.3, .1, .08, 5.6, -40], [17.8, .07, -.03, 8, 0], [19.6, .07, -.03, 8.6, 0],
  [21.6, 0, 0, AHEAD, 0],
];
const SPIN = [11.4, 13.1] as const;
/** WAY's column `c` at ride time e, a monotone cubic: it never shoots past a key. */
function way(e: number, c: 1 | 2 | 3 | 4) {
  const last = WAY.length - 1;
  if (e <= WAY[0][0]) return WAY[0][c];
  if (e >= WAY[last][0]) return WAY[last][c];
  const i = WAY.findIndex(([at]) => at > e) - 1, h = WAY[i + 1][0] - WAY[i][0], u = (e - WAY[i][0]) / h;
  const chord = (n: number) => (WAY[n + 1][c] - WAY[n][c]) / (WAY[n + 1][0] - WAY[n][0]);
  const slope = (n: number) => { if (n === 0 || n === last) return 0; const p = chord(n - 1), q = chord(n); return p * q <= 0 ? 0 : 2 * p * q / (p + q); };
  return (2 * u ** 3 - 3 * u ** 2 + 1) * WAY[i][c] + (u ** 3 - 2 * u ** 2 + u) * h * slope(i) + (3 * u ** 2 - 2 * u ** 3) * WAY[i + 1][c] + (u ** 3 - u ** 2) * h * slope(i + 1);
}
const gaze = ({ pos, aim }: CameraAt) => aim.clone().sub(pos).normalize();
const STEP = .25;

/** Where the figure's middle flies and how its body lies in the air. The frame it keeps its place in is the camera's of a moment ago, so it
 *  swings out in every turn. It faces the way the camera travels, not the way it looks (rex 2026-12-08: where the camera backs off the city
 *  the figure was dragged backwards), and its body answers the turns in order: head, shoulders, legs. The camera ahead is known while it
 *  flies: a stay's end (次へ) finds it on the ground. */
function flight(t: number, cross: number, camera: (t: number) => CameraAt) {
  const e = t - cross, roam = tuned('guest.roam'), bob = tuned('guest.bob'), course = [-3, -2, -1, 0, 1, 2, 3].map(k => camera(t + k * STEP)), now = course[3];
  const seen = gaze(now), ahead = gaze(camera(t - tuned('guest.lag'))), off = ahead.angleTo(seen), most = degToRad(14);
  // A whip of the camera may not throw the figure out of the frame: the trail is at most 14°.
  if (off > most) ahead.lerp(seen, 1 - most / off).normalize();
  const right = new T.Vector3().crossVectors(ahead, UP).normalize(), up = new T.Vector3().crossVectors(right, ahead);
  const half = Math.tan(degToRad((now.fov ?? 42) / 2)), far = lerp(AHEAD, way(e, 3), Math.min(roam, 1));
  // It comes up from below the frame as the camera leaves the glass.
  const rise = smootherstep(e, .5, 2.2);
  const x = tuned('guest.x') * 1.2 + roam * way(e, 1) + bob * (.03 * Math.sin(t * .83) + .015 * Math.sin(t * 1.9 + 1));
  const y = lerp(-1.5, tuned('guest.y') + roam * way(e, 2), rise) + bob * (.03 * Math.sin(t * 1.27) + .015 * Math.sin(t * 2.6));
  const position = now.pos.clone().addScaledVector(ahead, far).addScaledVector(right, x * half * far).addScaledVector(up, y * half * far);
  // Fast it lies in the air along its course, slow it hangs upright and looks where we look; weighed over 1.25 s, so it tips forward before the camera takes off.
  const fast = [1, 2, 3, 2, 1].reduce((sum, w, k) => sum + w / 9 * smoothstep(course[k + 1].pos.distanceTo(course[k + 2].pos) / STEP, 14, 46), 0);
  const lean = degToRad(lerp(12, 80, fast)), prone = Math.sin(lean);
  const travel = (k: number) => course[k + 1].pos.clone().sub(course[k - 1].pos).divideScalar(2 * STEP);
  /** The body's heading at sample k: its course, and the slower the camera the more where it looks. A sum of both, so it comes round in one turn. */
  const faces = (k: number) => { const v = travel(k); return heading(v.addScaledVector(gaze(course[k]), 25 * Math.exp(-((v.length() / 40) ** 2)))) + degToRad(roam * way(e + (k - 3) * STEP, 4)); };
  const yaw = faces(3), towards = Math.cos(yaw - heading(seen)), us = smoothstep(-towards, .2, .7), drift = (c: 1 | 2 | 3, at = e) => roam * (way(at + .12, c) - way(at - .12, c)) / .24;
  // Into the turn: its course's, and its own across the frame.
  const roll = (k: number) => 1.05 * Math.tanh(turn(faces(k - 1), faces(k + 1)) / (2 * STEP) * .8 - drift(1, e + (k - 3) * STEP) * .7 * towards) * fast;
  const late = roll(2), lies = (late + 2 * roll(3) + roll(4)) / 4, spin = e > SPIN[0] && e < SPIN[1] ? roam && 2 * Math.PI * smootherstep(e, ...SPIN) : 0;
  // Its head leads the turn; flying at us, it looks at us and lies less flat, its face and chest to the lens.
  const lead = turn(yaw, faces(4)) * 1.6, meet = turn(yaw, heading(seen) + Math.PI) * .8;
  return {
    position, scale: tuned('guest.size') * 2 * half * AHEAD / HEIGHT, yaw,
    climb: (Math.asin(clamp(lerp(ahead.y, travel(3).normalize().y, fast), -1, 1)) * .65 + Math.atan(drift(2) * .6)) * prone, roll: lies + spin, lean: lean - degToRad(24) * us * fast,
    trail: lies - late, glance: clamp(lerp(lead, meet, us), -.7, .7), surge: clamp(drift(3) * towards / 4, -1, 1),
  };
}
const BODY = new T.Object3D(), TIP = new T.Quaternion(), X = new T.Vector3(1, 0, 0);
/** The figure's turn in the world. */
export function attitude({ yaw, climb, roll, lean }: Pick<GuestFrame, 'yaw' | 'climb' | 'roll' | 'lean'>, out = new T.Quaternion()) {
  BODY.rotation.set(-climb, yaw, -roll, 'YXZ');
  return out.copy(BODY.quaternion).multiply(TIP.setFromAxisAngle(X, lean));
}
const STILL = { climb: 0, roll: 0, lean: 0, trail: 0, glance: 0, surge: 0 };

/** `u` of the way from a to b as the lens sees it: by direction and by the ratio of the distances, so it never shoots past the camera. */
function between(lens: T.Vector3, a: T.Vector3, b: T.Vector3, u: number) {
  const from = a.clone().sub(lens), to = b.clone().sub(lens), far = from.length() ** (1 - u) * to.length() ** u;
  return from.normalize().lerp(to.normalize(), u).normalize().multiplyScalar(far).add(lens);
}

/** The figure standing (or strolling) at its place `held` s after the stop's arrival. */
function ground(anchor: GuestAnchor, held: number) {
  const at = new T.Vector3(...anchor.at), stroll = anchor.stroll, walked = stroll ? clamp((held - .8) * .8, 0, Math.hypot(...stroll)) : 0;
  if (stroll) { const l = Math.hypot(...stroll); at.x += stroll[0] / l * walked; at.z += stroll[1] / l * walked; }
  const walking = !!stroll && walked > 0 && walked < Math.hypot(...stroll);
  const look = Math.atan2(anchor.look[0] - at.x, anchor.look[1] - at.z);
  return { at, walked, act: walking ? 'stroll' as const : anchor.act, yaw: walking ? Math.atan2(stroll![0], stroll![1]) : look };
}

/** Standing people seen from far off are drawn larger, up to `guest.grow` ×: most close-ups stand 80–290 m off, where a true-size person is 1–2 % of the frame. */
function grown(at: T.Vector3, lens: CameraAt) {
  const size = HEIGHT / (2 * Math.tan(degToRad((lens.fov ?? 42) / 2)) * Math.max(1, at.distanceTo(lens.pos)));
  return clamp(tuned('guest.least') / size, 1, tuned('guest.grow'));
}

/**
 * The camera round the first arrival: it dives out of its flight `pose` onto the figure, then draws back out to the stop's own glide,
 * the figure shrinking into the scene, before the shortest stay is over. Undefined where the pose stays as it is.
 */
export function arrivalCloseUp(stop: Stop | undefined, pose: CameraAt & { fov: number }, held: number): (CameraAt & { fov: number }) | undefined {
  const anchor = anchorOf(stop);
  if (!anchor) return undefined;
  const hold = tuned('guest.closeUp'), u = held < 0 ? 1 - smootherstep(held, -DIVE, 0) : smootherstep(held, hold, Math.min(DWELL_MIN_S, hold + tuned('guest.widen')));
  if (u >= 1) return undefined;
  const chest = new T.Vector3(anchor.at[0], anchor.at[1] + 1.2, anchor.at[2]), far = pose.pos.clone().sub(chest), away = far.length();
  // Near the figure the lens comes down to just over its eye level; `side` turns it round the figure where the building stands elsewhere.
  const level = Math.atan2(far.y, Math.hypot(far.x, far.z)), low = clamp(level, degToRad(4), degToRad(9)), near = tuned('guest.near');
  const yaw = heading(far) + degToRad(anchor.side ?? 0) * (1 - u), pitch = lerp(low, level, u), reach = near ** (1 - u) * away ** u;
  const pos = new T.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(reach).add(chest);
  // The figure stands left of the middle: the stop's card is at the lower right.
  const beside = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(near * .2);
  const close = chest.clone().add(beside); close.y += near * .06;
  return { pos, aim: close.lerp(pose.aim, clamp((reach - near) / (away - near), 0, 1)), fov: lerp(42, pose.fov, u) };
}

/** The figure at t, or null where it is not in the picture. `cross`: the camera leaves the glass; `camera`: the host's camera at any time. */
export function guestAt(t: number, cross: number, plan: Plan, stops: readonly Stop[], camera: (t: number) => CameraAt): GuestFrame | null {
  if (!tuned('guest.on') || t < cross + .4 || stops.length < 4) return null;
  let i = plan.stops.findIndex((s, n) => t < (plan.stops[n + 1] ? s.leave + 1.5 : Infinity));
  if (i < 0) i = 3;
  const anchor = anchorOf(stops[i]), { arrive, leave } = plan.stops[i], lead = tuned('guest.lead') + (i ? 0 : .5);
  const down = anchor ? smootherstep(t, arrive - lead, arrive + (i ? .4 : -.15)) * (i < 3 ? 1 - smootherstep(t, leave, leave + 1.4) : 1) : 0;
  const held = t - arrive, air = down < 1 ? flight(t, cross, camera) : null;
  const faced = tuned('guest.closeUp') + .5, facing = i === 0 && anchor ? smoothstep(held, -.5, 0) * (1 - smoothstep(held, faced, faced + .6)) : 0;
  // At the first stop it walks off as it turns from us, not before: standing, it would slide.
  const place = anchor && ground(anchor, i ? held : held - faced + .8);
  let yaw = place?.yaw ?? 0;
  if (place && facing > 0) { const lens = camera(Math.max(t, arrive)).pos; yaw += turn(yaw, Math.atan2(lens.x - place.at.x, lens.z - place.at.z)) * facing; }
  const scale = place ? grown(place.at, camera(t)) : 1;
  // No stay, no people beside it: they stand round the place from before the camera can see them until it has gone.
  const crowd = anchor && place ? (anchor.crowd ?? []).map(([dx, dz], n) => {
    const k = tuned('guest.crowd') / 1.9 * scale, x = anchor.at[0] + dx * k, z = anchor.at[2] + dz * k;
    return { scale, position: [x, anchor.at[1], z] as [number, number, number], yaw: anchor.act === 'talk' ? Math.atan2(place.at.x - x, place.at.z - z) : Math.atan2(anchor.look[0] - x, anchor.look[1] - z) + (n % 2 ? .5 : -.4) };
  }) : [];
  if (!air) return { position: place!.at.toArray(), scale, yaw, ...STILL, fly: 0, act: place!.act, facing, time: t, walked: place!.walked, crowd, model: tuned('guest.model') };
  // It stands up out of the flight over the last part of the way down.
  const aloft = !place || down <= 0, fly = aloft ? 1 : 1 - smoothstep(down, .35, .97), size = aloft ? air.scale : air.scale ** (1 - down) * scale ** down;
  // Taking off it turns first, one way round, to the heading it has once in the air, however the camera swings meanwhile.
  const off = leave + .82, rising = !aloft && held > 0, out = rising && t < off ? flight(off, cross, camera).yaw : air.yaw;
  const body = { yaw: aloft ? air.yaw : out + turn(out, yaw) * (1 - (rising ? smoothstep(t, leave, off) : fly)), climb: air.climb * fly, roll: air.roll * fly, lean: air.lean * fly, trail: air.trail * fly, glance: air.glance * fly, surge: air.surge * fly };
  // It flies by its middle and lands on its feet.
  const rise = new T.Vector3(0, HEIGHT * .55 * size, 0).applyQuaternion(attitude(body));
  const feet = (aloft ? air.position : between(camera(t).pos, air.position, place.at.clone().add(rise), down)).sub(rise);
  if (!aloft) feet.y = Math.max(feet.y, place.at.y);
  return { position: feet.toArray(), scale: size, ...body, fly, act: aloft ? 'gaze' : place.act, facing: aloft ? 0 : facing, time: t, walked: aloft ? 0 : place.walked, crowd, model: tuned('guest.model') };
}
