// 2027→2127 sample, the guest's four vote lights out of the glass (rex 2026-12-05). Each light is one of the guest's four answers,
// in its own colour, all the same size. Through the low ride (0–8 s) they run 10–25 m ahead of the camera, spread over the middle
// third of the frame a little under its centre, weaving and trading places; at the airship's hard stop (8–10 s) they carry on a few
// metres and wait; they keep ahead of the camera as it climbs, and from 11.4 s they fan out, each to its own lot, and land as the camera settles on hero, where each
// lights that lot's pillar in its colour. Pure in ride time: the host seeks it frame by frame.
import * as T from 'three';
import { glowTexture } from './glowTexture.ts';
import { rideCourse, ridePose } from './timeJumpRide.ts';

/** Stop colours, ① to ④ (the tour's left-to-right order on hero). */
export const ORB_COLORS = ['#48c8ff', '#ffb347', '#ff6f9c', '#7ee081'] as const;
/** Ride time at which light `stop` (its stop, ① to ④) lands on its lot and lights the pillar. */
export const orbLanding = (stop: number) => 13.2 + .35 * stop;
/** World size of a light (m) and the least angle it keeps far away (rad), so it still reads on its way to a lot. */
const SIZE = 2.2, MIN_ANGLE = .05;
/** The room's light size at the glass (opening/voteLights.js, colours on), which the city's grows from as they join the formation. */
const ROOM_SIZE = .3;
const FAN = [11.4];
const join = (t: number) => T.MathUtils.smootherstep(t, 0, 1.1);

export type OrbSetup = {
  /** Each light's place (world) as the room hands it over at the glass, in the order the room draws them. */
  start: [number, number, number][];
  /** Lot centre of each light's stop ([x, y, z]; y the top it lands on) and the stop's index (① = 0). */
  lot: [number, number, number][]; stop: number[];
};

// Per light: base distance ahead (m) and its swing; place across (share of the distance; − left) and its swing; height (share).
// The across order matches the room's (opening/voteLights.js LIGHTS across: light 1 leftmost, then 0, 3, 2).
const FORM = [
  { ahead: [16, 4, .9], across: [-.09, .05, 1.1], up: [-.1, .03, 1.6] },
  { ahead: [21, 5, .7], across: [-.27, .04, .8], up: [-.06, .04, 1.3] },
  { ahead: [13, 3, 1.2], across: [.27, .05, 1], up: [-.13, .03, 1.9] },
  { ahead: [19, 5, .8], across: [.09, .06, 1.4], up: [-.15, .04, 1.2] },
] as const;
const PHASE = [0, 2.1, 4.2, 1.3];
/** Room light → its place left to right in the formation, which is also its stop on hero. */
export const ORB_STOP = [1, 0, 3, 2] as const;

const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
const bump = (a: number, b: number, x: number) => smooth(a, (a + b) / 2, x) * (1 - smooth((a + b) / 2, b, x));
const wave = ([base, swing, rate]: readonly number[], t: number, phase: number) => base + swing * Math.sin(rate * t + phase);
const worldUp = new T.Vector3(0, 1, 0);

/** Light i in the formation ahead of the camera at ride time t. */
function formation(i: number, t: number, out: T.Vector3) {
  const form = FORM[i], phase = PHASE[i], pose = ridePose(t);
  const look = new T.Vector3(...pose.target).sub(new T.Vector3(...pose.position)).normalize();
  const right = new T.Vector3().crossVectors(look, worldUp).normalize(), up = new T.Vector3().crossVectors(right, look);
  // At the hard stop the lights carry on a few metres before they wait.
  const ahead = wave(form.ahead, t, phase) + 9 * bump(8.7, 10.2, t);
  return out.copy(rideCourse(t).position).addScaledVector(look, ahead)
    .addScaledVector(right, ahead * wave(form.across, t, phase + 1)).addScaledVector(up, ahead * wave(form.up, t, phase + 2));
}

/** Place, brightness (0–1) and colour of each light at ride time t. */
export function orbState(t: number, setup: OrbSetup) {
  return setup.start.map((start, i) => {
    const pos = formation(i, t, new T.Vector3());
    // Out of the glass: from the room's hand-over, carried along with the camera, into the formation over the first second.
    const joined = join(t);
    if (joined < 1) pos.lerp(new T.Vector3(...start).add(rideCourse(t).position).sub(rideCourse(0).position), 1 - joined);
    const stop = setup.stop[i], land = orbLanding(stop), lot = new T.Vector3(...setup.lot[i]);
    let level = 1;
    if (t > FAN[0]) {
      // The fan-out: up out of the formation (which keeps pace with the camera), across high, then down onto the lot.
      // By now the camera faces the city it pulls back from, so out ahead is toward the lots.
      const from = pos.clone(), pose = ridePose(t), look = new T.Vector3(...pose.target).sub(new T.Vector3(...pose.position)).normalize();
      const curve = new T.CubicBezierCurve3(from, from.clone().addScaledVector(look, 120), lot.clone().setY(lot.y + 90), lot);
      pos.copy(curve.getPoint(T.MathUtils.smootherstep(t, FAN[0], land)));
      // On the lot the light hands over to its pillar.
      level = 1 - smooth(land, land + .5, t);
    }
    return { pos, level, color: ORB_COLORS[stop], size: T.MathUtils.lerp(ROOM_SIZE, SIZE, joined) };
  });
}

/** The four lights as sprites in the city; `set(t, setup)` places them for ride time t, `set(null)` hides them. */
export function createRideOrbs(scene: T.Scene) {
  const group = new T.Group();
  group.name = 'timejump-orbs';
  group.visible = false;
  const map = glowTexture();
  // Over the pale daylight city additive glow washes out, so the lights draw over it (as the portal's vote lights do by day), and
  // over the buildings too, so a light stays in sight on its way down onto a lot.
  const sprites = Array.from({ length: 4 }, () => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    sprite.renderOrder = 6;
    group.add(sprite);
    return sprite;
  });
  scene.add(group);
  return {
    group,
    set(t: number | null, setup: OrbSetup | null, camera: T.Camera) {
      group.visible = t !== null && !!setup;
      if (t === null || !setup) return;
      orbState(t, setup).forEach(({ pos, level, color, size }, i) => {
        const sprite = sprites[i];
        sprite.visible = level > .002;
        sprite.position.copy(pos);
        sprite.scale.setScalar(Math.max(size, camera.position.distanceTo(pos) * MIN_ANGLE * join(t)) * (1 + .08 * Math.sin(t * 4 + i)));
        sprite.material.color.set(color);
        sprite.material.opacity = level;
      });
    },
  };
}
