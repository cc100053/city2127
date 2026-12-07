// The guest as a resident through the time jump (rex 2026-12-07): where the figure is and what it does at sample time t. Visitor →
// resident: it flies ahead of the camera, lands first at the first building and waves, then joins the people at the other three and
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
  /** Heading of the figure's front (radians, atan2(x, z)); `lean` tips it head first into the flight, `bank` into a turn. */
  yaw: number; lean: number; bank: number;
  /** 1 in the air, 0 on the ground. */
  fly: number;
  act: GuestAct; wave: number;
  /** Seconds of the figure's own motion, and metres walked (its steps keep to the ground). */
  time: number; walked: number;
  /** Residents beside the figure at this stop (position, yaw); they only exist with it. */
  crowd: { position: [number, number, number]; yaw: number; scale: number }[];
};

/** Looks awaiting rex's pick (2026-12-08): head size, flight pose, wave. The first of each is the default. */
export const GUEST_STYLES = { build: ['soft', 'natural', 'toy'], flight: ['glide', 'reach', 'float'], wave: ['big', 'both', 'small'] } as const;
export type GuestStyle = { [K in keyof typeof GUEST_STYLES]: typeof GUEST_STYLES[K][number] };

const { clamp, degToRad, lerp, smoothstep, smootherstep } = T.MathUtils;
const UP = new T.Vector3(0, 1, 0), HEIGHT = 1.72;
/** The flying figure's distance from the lens (m). It is drawn smaller instead of further out: at true size it would fly 30 m ahead,
 *  inside the buildings the camera passes. The one deliberate exception to nearCamera.ts's clear space. */
const AHEAD = 9;
/** Seconds of the camera's dive onto the waving figure. */
const DIVE = 2.4;
const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const heading = (v: T.Vector3) => Math.atan2(v.x, v.z);
export const anchorOf = (stop?: Stop): GuestAnchor | undefined => stop && GUEST_ANCHORS[stop.question + stop.option];

/** Where the figure flies: at its place in the frame, the frame being the camera's of a moment ago, so it trails through every turn. */
function flight(t: number, camera: (t: number) => CameraAt, since: number) {
  const now = camera(t), past = camera(t - tuned('guest.lag')), bob = tuned('guest.bob');
  const ahead = past.aim.clone().sub(past.pos).normalize(), right = new T.Vector3().crossVectors(ahead, UP).normalize(), up = new T.Vector3().crossVectors(right, ahead);
  const seen = now.aim.clone().sub(now.pos).normalize(), half = Math.tan(degToRad((now.fov ?? 42) / 2)) * AHEAD;
  // A whip of the camera may not throw the figure out of the frame: the trail is at most 14°.
  const off = ahead.angleTo(seen), most = degToRad(14);
  if (off > most) ahead.lerp(seen, 1 - most / off).normalize();
  // It comes up from below the frame as the camera leaves the glass.
  const rise = smootherstep(since, .5, 2.2);
  const x = tuned('guest.x') * 1.2 + bob * (.05 * Math.sin(t * .83) + .025 * Math.sin(t * 1.9 + 1)), y = lerp(-1.5, tuned('guest.y'), rise) + bob * (.045 * Math.sin(t * 1.27) + .02 * Math.sin(t * 2.6));
  const position = now.pos.clone().addScaledVector(ahead, AHEAD).addScaledVector(right, x * half).addScaledVector(up, y * half);
  const yaw = heading(ahead), later = turn(yaw, heading(seen));
  return { position, scale: tuned('guest.size') * 2 * half / HEIGHT, yaw, pitch: Math.asin(clamp(ahead.y, -1, 1)), bank: clamp(later * 2.2, -.6, .6) };
}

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
 * The camera round the first arrival: it dives out of its flight `pose` onto the waving figure, then draws back out to the stop's own glide,
 * the figure shrinking into the scene, before the shortest stay is over. Undefined where the pose stays as it is.
 */
export function waveCloseUp(stop: Stop | undefined, pose: CameraAt & { fov: number }, held: number): (CameraAt & { fov: number }) | undefined {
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
  const held = t - arrive, air = down < 1 ? flight(t, camera, t - cross) : null;
  const place = anchor && ground(anchor, held), waveEnd = tuned('guest.closeUp') + .5;
  const wave = i === 0 && anchor ? smoothstep(held, -.5, 0) * (1 - smoothstep(held, waveEnd, waveEnd + .6)) : 0;
  let yaw = place?.yaw ?? 0;
  if (place && wave > 0) { const lens = camera(Math.max(t, arrive)).pos; yaw += turn(yaw, Math.atan2(lens.x - place.at.x, lens.z - place.at.z)) * wave; }
  const scale = place ? grown(place.at, camera(t)) : 1;
  // No stay, no people beside it: they stand round the place from before the camera can see them until it has gone.
  const crowd = anchor && place ? (anchor.crowd ?? []).map(([dx, dz], n) => {
    const k = tuned('guest.crowd') / 1.9 * scale, x = anchor.at[0] + dx * k, z = anchor.at[2] + dz * k;
    return { scale, position: [x, anchor.at[1], z] as [number, number, number], yaw: anchor.act === 'talk' ? Math.atan2(place.at.x - x, place.at.z - z) : Math.atan2(anchor.look[0] - x, anchor.look[1] - z) + (n % 2 ? .5 : -.4) };
  }) : [];
  if (!air) return { position: place!.at.toArray(), scale, yaw, lean: 0, bank: 0, fly: 0, act: place!.act, wave, time: t, walked: place!.walked, crowd };
  if (!place || down <= 0) return { position: air.position.toArray(), scale: air.scale, yaw: air.yaw, lean: degToRad(62) - air.pitch * .8, bank: air.bank, fly: 1, act: 'gaze', wave: 0, time: t, walked: 0, crowd };
  // It stands up out of the flight over the last part of the way down.
  const fly = 1 - smoothstep(down, .35, .97);
  return {
    position: between(camera(t).pos, air.position, place.at, down).toArray(), scale: air.scale ** (1 - down) * scale ** down,
    yaw: air.yaw + turn(air.yaw, yaw) * (1 - fly), lean: (degToRad(62) - air.pitch * .8) * fly, bank: air.bank * fly, fly, act: place.act, wave, time: t, walked: place.walked, crowd,
  };
}
