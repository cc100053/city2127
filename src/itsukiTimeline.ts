// 樹 (Itsuki), a regular under the Q05-B giant leaf: her scene as pure functions of scene seconds (rex 2026-12-03,
// docs/RESIDENT_SCENE_PLAN.md #q05b-itsuki). She brings a drink in a net bag, hooks it on the chilling cord that hangs from the
// lowest leaf's tip into its mist curtain (the way people once cooled a watermelon in a river), waits on the bench wall under the
// leaf watching the veins' light rise and ebb, then takes the bottle back beaded with water, holds it to her cheek and drinks. She
// is not selling anything and fixes nothing (P1). Scene elements: E1 (her afternoon drink is chilled by a plant) and E4 (a leaf
// that sweats cold mist is ordinary to her; the cord is a neighbourhood habit, not a show).
// src/devItsuki.ts plays it on the Polyfork Barista through her own Walk / Idle clips (src/clipResident.ts) plus bone offsets.
import type { BoneOffsets, ClipMix } from './clipResident.ts';
import { act, hold, ramp, sm } from './residentEase.ts';

type V2 = readonly [number, number];
type V3 = readonly [number, number, number];
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

/** The lowest leaf's drooping tip (world, measured on the accepted leaf GLB). */
export const ITSUKI_TIP: V3 = [-233.67, 2.52, -129.41];
/** The chilling cord: from the leaf tip down into the mist, a ring at its foot (world). The bottle hangs below the ring. */
export const ITSUKI_HOOK: V3 = [-233.62, 1.58, -129.33];
/** Where she stands to hook and unhook it (x, z; the ground is found at load), camera-left of the cord. */
export const ITSUKI_HANG_SPOT: V2 = [-234.02, -129.92];
/** She walks in along the outer walk from off the tip camera's left. */
export const ITSUKI_ENTER: V2 = [-235.29, -135.21];
/** The bench wall under the leaf (r 13.6 round the plant, seat top 1.37; build_breathing_leaf.py WALL_R): her seat, facing the plant. */
export const LEAF_AXIS: V2 = [-210, -135];
export const WALL_SEAT = { bearing: 166, r: 13.55, top: 1.37 } as const;
export const ITSUKI_SEAT: V2 = (() => { const a = WALL_SEAT.bearing * Math.PI / 180; return [LEAF_AXIS[0] + WALL_SEAT.r * Math.cos(a), LEAF_AXIS[1] + WALL_SEAT.r * Math.sin(a)]; })();

export const ITSUKI_SCENE = 19;
export const ITSUKI_CUTS = [4, 9, 13, 15] as const;
export type ItsukiShot = 'tip' | 'hang' | 'wait' | 'veins' | 'insert' | 'drink';
/** Inside the wait, once her head is up, a cutaway onto the leaf's top face (the veins are drawn there only): what she is watching. */
export const ITSUKI_VEINS = 10.8;
export const ITSUKI_CAPTION = '葉が汗をかくから涼しい。育つのに、十二年かかった。';
export const ITSUKI_CAPTION_FROM = ITSUKI_CUTS[3];
/** Sunset for a night result (rex 2026-12-03: the mist still falls). */
export const ITSUKI_HOUR = 17.4;
/** Barista Walk stride (metres per 1.333 s clip cycle at scale 0.95) and her pace. */
export const ITSUKI_STRIDE = 1.3, WALK_CLIP = 1.333, ITSUKI_SPEED = 1.15;
const WALK_FROM: V2 = [mix(ITSUKI_ENTER[0], ITSUKI_HANG_SPOT[0], .22), mix(ITSUKI_ENTER[1], ITSUKI_HANG_SPOT[1], .22)];
const WALK_LEN = Math.hypot(ITSUKI_HANG_SPOT[0] - WALK_FROM[0], ITSUKI_HANG_SPOT[1] - WALK_FROM[1]);
/** Walk: constant pace, an even slow-down over the last SLOW seconds; arrives at ARRIVE. */
const ARRIVE = 3.7, SLOW = .7;
export function itsukiWalked(t: number) {
  const v = WALK_LEN / (ARRIVE - SLOW / 2), c = Math.min(t, ARRIVE);
  if (c <= ARRIVE - SLOW) return v * c;
  const u = (c - (ARRIVE - SLOW)) / SLOW;
  return v * (ARRIVE - SLOW) + v * SLOW * (u - u * u / 2);
}
export const ITSUKI_T = { hook: [4.3, 5.2, 5.45, 6.0], palm: [6.3, 6.9, 7.9, 8.5], look: [9.5, 10.3, 12.2, 12.9], unhook: [15.05, 15.7, 15.9, 16.35], cheek: [16.2, 16.6, 17.6, 17.95], drink: [17.5, 17.95, 18.5, 18.9] } as const;
/** Bottle chill 0..1 (beads of water form) while it hangs in the mist. */
export const CHILL = [5.6, 12.5] as const;

const yawTo = (d: V2) => Math.atan2(d[0], d[1]);

export function itsukiPose(time: number) {
  const t = Math.min(ITSUKI_SCENE, Math.max(0, time));
  const shot: ItsukiShot = t < ITSUKI_CUTS[0] ? 'tip' : t < ITSUKI_CUTS[1] ? 'hang' : t < ITSUKI_CUTS[2] ? (t < ITSUKI_VEINS ? 'wait' : 'veins') : t < ITSUKI_CUTS[3] ? 'insert' : 'drink';
  const breath = Math.sin(t * Math.PI * 2 / 4), drift = Math.sin(t * Math.PI * 2 / 6.7 + .5);
  const offsets: BoneOffsets = {};
  const o = (name: string, x: number, y = 0, z = 0) => { const p = offsets[name] ?? [0, 0, 0]; offsets[name] = [p[0] + x, p[1] + y, p[2] + z]; };
  let x: number, z: number, yaw: number, clips: ClipMix, place: 'walk' | 'cord' | 'wall';
  let hipsLift: [number, number, number] = [0, 0, 0];
  // reach weights (devItsuki solves them on the bones): the bag to the ring, the left palm under the dripping bottle, bottle to cheek / mouth
  let hookReach = 0, palmReach = 0, cheek = 0, drink = 0, tiptoe = 0;
  const toCord = yawTo([ITSUKI_HOOK[0] - ITSUKI_HANG_SPOT[0], ITSUKI_HOOK[2] - ITSUKI_HANG_SPOT[1]]);
  if (t < ITSUKI_CUTS[1] || t >= ITSUKI_CUTS[3]) {
    place = t < ITSUKI_CUTS[0] ? 'walk' : 'cord';
    const s = itsukiWalked(t), d: V2 = [(ITSUKI_HANG_SPOT[0] - WALK_FROM[0]) / WALK_LEN, (ITSUKI_HANG_SPOT[1] - WALK_FROM[1]) / WALK_LEN];
    const back = t >= ITSUKI_CUTS[3];
    x = back ? ITSUKI_HANG_SPOT[0] : WALK_FROM[0] + d[0] * s;
    z = back ? ITSUKI_HANG_SPOT[1] : WALK_FROM[1] + d[1] * s;
    const walk = back ? 0 : 1 - ramp(t, ARRIVE - .35, ARRIVE + .1);
    clips = { Walk: [s / ITSUKI_STRIDE * WALK_CLIP, walk], Idle: [t, 1 - walk] };
    // she turns from her walking line to the cord as she arrives
    yaw = back ? toCord : yawTo(d) + Math.atan2(Math.sin(toCord - yawTo(d)), Math.cos(toCord - yawTo(d))) * ramp(t, ARRIVE - .5, ARRIVE + .4);
    if (!back) {
      // Shot 2: up on her toes, the net bag up onto the ring; then her left palm under the bottle, the cool water running off it.
      hookReach = act((t - ITSUKI_T.hook[0]) / (ITSUKI_T.hook[1] - ITSUKI_T.hook[0]), .1, .03) * (1 - ramp(t, ITSUKI_T.hook[2], ITSUKI_T.hook[3]));
      tiptoe = hold(t, ITSUKI_T.hook[0] + .2, ITSUKI_T.hook[1], ITSUKI_T.hook[2], ITSUKI_T.hook[3]);
      palmReach = hold(t, ITSUKI_T.palm[0], ITSUKI_T.palm[1], ITSUKI_T.palm[2], ITSUKI_T.palm[3]);
      // she watches the bottle, then glances off toward the bench wall (the cut lands on the glance)
      o('Head', -16 * hold(t, ITSUKI_T.hook[0], ITSUKI_T.hook[1], ITSUKI_T.palm[2], ITSUKI_T.palm[3]) + 1.5 * drift, -30 * ramp(t, 8.5, 9.0), 0);
    } else {
      // Shot 5: the bottle off the ring, to her cheek (eyes closed), then a drink, the camera tilting up to the leaf's tip.
      hookReach = act((t - ITSUKI_T.unhook[0]) / (ITSUKI_T.unhook[1] - ITSUKI_T.unhook[0]), .08, .03) * (1 - ramp(t, ITSUKI_T.unhook[2], ITSUKI_T.unhook[3]));
      tiptoe = hold(t, ITSUKI_T.unhook[0] + .2, ITSUKI_T.unhook[1], ITSUKI_T.unhook[2], ITSUKI_T.unhook[3]);
      cheek = hold(t, ITSUKI_T.cheek[0], ITSUKI_T.cheek[1], ITSUKI_T.cheek[2], ITSUKI_T.cheek[3]);
      drink = hold(t, ITSUKI_T.drink[0], ITSUKI_T.drink[1], ITSUKI_T.drink[2], ITSUKI_T.drink[3]);
      o('Head', -22 * drink - 10 * hold(t, ITSUKI_T.unhook[0], ITSUKI_T.unhook[1], ITSUKI_T.unhook[2], ITSUKI_T.unhook[3]) + 1.5 * drift, 0, 10 * cheek);
      o('Spine1', -5 * drink);
    }
    o('LeftFoot', 22 * tiptoe); o('RightFoot', 22 * tiptoe);
    o('Spine', .8 * breath);
  } else {
    // Shots 3 and 4: on the bench wall under the leaf, facing the plant, feet dangling; she looks up at the veins' light.
    place = 'wall';
    [x, z] = ITSUKI_SEAT;
    yaw = yawTo([LEAF_AXIS[0] - x, LEAF_AXIS[1] - z]);
    clips = { Idle: [t, 1] };
    hipsLift = [0, .08, -.12];
    const swing = Math.sin(t * Math.PI * 2 / 1.9);
    o('LeftUpLeg', -84, 0, 3); o('RightUpLeg', -84, 0, -3);
    o('LeftLeg', 70 + 8 * swing); o('RightLeg', 70 - 8 * swing);
    o('Spine', -4 + .8 * breath);
    // hands on the wall top beside her
    o('LeftArm', -14, 0, 10); o('RightArm', -14, 0, -10); o('LeftForeArm', -20); o('RightForeArm', -20);
    const look = act((t - ITSUKI_T.look[0]) / (ITSUKI_T.look[1] - ITSUKI_T.look[0]), .08, .05) * (1 - ramp(t, ITSUKI_T.look[2], ITSUKI_T.look[3]));
    o('Head', -38 * look + 1.5 * drift, 8 * look, 4 * Math.sin(t * Math.PI * 2 / 4) * look);
    o('Spine2', -6 * look);
  }
  // The bottle: in the bag in her right hand, on the ring from the hook, back in her hand from the unhook.
  const onRing = t >= ITSUKI_T.hook[1] + .1 && t < ITSUKI_T.unhook[1] + .1;
  const chill = ramp(t, CHILL[0], CHILL[1]);
  return {
    t, shot, place, x, z, yaw, clips, offsets, hipsLift, hookReach, palmReach, cheek, drink, tiptoe, onRing, chill,
    /** Water running off the bottle (0..1): it falls while the bottle hangs in the mist. */
    run: onRing ? 1 : ramp(t, ITSUKI_T.unhook[1], ITSUKI_T.unhook[1] + .1) * (1 - ramp(t, ITSUKI_T.unhook[1] + .2, ITSUKI_T.unhook[1] + 1.2)),
    /** Her eyes close against the cold bottle. */
    eyesShut: cheek > .6,
    caption: t >= ITSUKI_CAPTION_FROM,
    done: t >= ITSUKI_SCENE,
  };
}
export type ItsukiPose = ReturnType<typeof itsukiPose>;

/** Cameras. tip: the surveyed s8 wide (she walks in); hang: a 3/4 front medium on her and the cord, the lawn behind; wait: low, inside
 *  the wall and off to her right, up at her and the leaf; veins: high outside the lowest leaf, down onto its glowing veins; insert: devItsuki frames the bottle with a long lens; drink: the hang camera, tilting up to the leaf's tip over her. */
export const ITSUKI_CAMERAS = {
  tip: { position: [-239.5, 2.1, -133] as V3, target: [-230, 2.0, -127.5] as V3, fov: 50 },
  hang: { position: [-235.6, 1.15, -126.9] as V3, target: [-233.82, 1.0, -129.62] as V3, fov: 50 },
  wait: { position: [-221.18, 1.3, -133.98] as V3, target: [-223.15, 2.15, -131.72] as V3, fov: 46 },
  veins: { position: [-233, 9, -136] as V3, target: [-223.5, 3.5, -131.5] as V3, fov: 50 },
  tilt: { target: [-233.8, 2.0, -129.6] as V3 },
} as const;
/** The veins' glow (multiple of the authored emissive) on scene time, so held reels show it too: the leaf's own breath, and in
 *  the cutaway one full swell of light that rises and ebbs. */
export function itsukiVeinGlow(time: number) {
  const swell = time > ITSUKI_VEINS && time < ITSUKI_CUTS[2] ? Math.sin(Math.PI * (time - ITSUKI_VEINS) / (ITSUKI_CUTS[2] - ITSUKI_VEINS)) ** 2 : 0;
  return .8 + .35 * Math.sin(time / 5 * Math.PI * 2) + 3.4 * swell;
}
export function itsukiCamera(time: number) {
  const t = Math.min(ITSUKI_SCENE, Math.max(0, time));
  const p = itsukiPose(t);
  const lerp = (a: V3, b: V3, w: number): [number, number, number] => [mix(a[0], b[0], w), mix(a[1], b[1], w), mix(a[2], b[2], w)];
  const push = (c: { position: V3; target: V3 }, u: number, k = .035) => lerp(c.position, c.target, k * sm(u));
  if (p.shot === 'tip') { const c = ITSUKI_CAMERAS.tip; return { position: push(c, t / ITSUKI_CUTS[0], .03), target: [...c.target] as [number, number, number], fov: c.fov, shot: p.shot }; }
  if (p.shot === 'hang') { const c = ITSUKI_CAMERAS.hang; const u = (t - ITSUKI_CUTS[0]) / (ITSUKI_CUTS[1] - ITSUKI_CUTS[0]);
    return { position: push(c, u), target: lerp(c.target, [c.target[0], 1.25, c.target[2]], hold(t, 4.2, 5.0, 6.0, 6.8)), fov: c.fov, shot: p.shot }; }
  if (p.shot === 'wait') { const c = ITSUKI_CAMERAS.wait; const u = (t - ITSUKI_CUTS[1]) / (ITSUKI_CUTS[2] - ITSUKI_CUTS[1]);
    return { position: push(c, u, .02), target: lerp(c.target, [c.target[0], c.target[1] + .12, c.target[2]], ramp(t, 9.6, 11.2)), fov: c.fov, shot: p.shot }; }
  if (p.shot === 'veins') { const c = ITSUKI_CAMERAS.veins; return { position: push(c, (t - ITSUKI_VEINS) / (ITSUKI_CUTS[2] - ITSUKI_VEINS), .05), target: [...c.target] as [number, number, number], fov: c.fov, shot: p.shot }; }
  if (p.shot === 'insert') return { position: [0, 0, 0] as [number, number, number], target: [0, 0, 0] as [number, number, number], fov: 14, shot: p.shot };
  // The tilt ends on her, the cord and the leaf's tip above her: any steeper and the lens looks straight into the bright mist veil.
  const c = ITSUKI_CAMERAS.hang, up = ramp(t, 16.4, ITSUKI_SCENE);
  return { position: lerp(push(c, (t - ITSUKI_CUTS[3]) / 4), [c.position[0] - .15, c.position[1] - .25, c.position[2] + .15], up),
    target: lerp([c.target[0], 1.15, c.target[2]], ITSUKI_CAMERAS.tilt.target, up), fov: c.fov + 7 * up, shot: p.shot };
}
