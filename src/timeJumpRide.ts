// 2027→2127 sample, part (d): the 14 s 4D ride out of HAL223 (pivot P1, route approved by rex 2026-12-05, sketch
// ~/city2127-evidence/timejump/d0/route-sketch.png; the guideway run moved, see below). Out of the window the camera dives past Q03
// and threads between the round tower and the spire west of Fuji (0–5 s), runs north up the open west stretch of the guideway as a
// train shoots out of the megastructure's tunnel head-on and dodges it with a 15° roll (5–7.5 s), pulls up over the megastructure's
// terraces and stops hard as an airship crosses ahead (8–10 s), then climbs to hero, where the guest's four pillars light (10–14 s).
// The sketch's north-east run lay inside the megastructure (the guideway tunnels under it from z 150 to 40), so the run uses the open
// stretch south of the tunnel mouth instead. The train and the airship run on this clock, not the city's, so every guest's ride
// brushes past them the same way. Pure in t: the host seeks it frame by frame.
import * as T from 'three';
import { guidewayTracks } from './layout.ts';
import { HERO_SETTLED_POSITION, HERO_TARGET } from './heroCamera.ts';

export const RIDE = 14;
type Key = readonly [number, number, number, number];

// Track 0 carries trains north-east → south-west; the camera flies it the other way, `SIDE` m off its centre line, `LIFT` m above.
const track = new T.CatmullRomCurve3(guidewayTracks[0].map(p => new T.Vector3(...p)));
const trackLength = track.getLength();
const nearest = (x: number, z: number) => {
  let best = 0, gap = Infinity;
  for (let i = 0; i <= 2000; i++) {
    const p = track.getPointAt(i / 2000), d = Math.hypot(p.x - x, p.z - z);
    if (d < gap) { gap = d; best = i / 2000; }
  }
  return best * trackLength;
};
const S_IN = nearest(-270, 372), S_OUT = nearest(-346, 205), SIDE = 2, LIFT = 7.3;
const up = new T.Vector3(0, 1, 0);
/** Point `side` m to the right of travel (+s) and `lift` m above the track at arc length `s`. */
function onTrack(s: number, side: number, lift: number, out = new T.Vector3()) {
  const u = T.MathUtils.clamp(s / trackLength, 0, 1), tangent = track.getTangentAt(u);
  const right = new T.Vector3().crossVectors(tangent, up).normalize();
  return out.copy(track.getPointAt(u)).addScaledVector(right, side).addScaledVector(up, lift);
}
const RUN = [5, 7.4] as const;
const camS = (t: number) => S_IN + (S_OUT - S_IN) * (t - RUN[0]) / (RUN[1] - RUN[0]);
const trackKey = (t: number): Key => { const p = onTrack(camS(t), SIDE, LIFT); return [t, p.x, p.y, p.z]; };

/** The train meets the camera head-on at MEET s; cars every GAP m behind its lead. */
export const TRAIN = { meet: 6.5, speed: 32, cars: 6, gap: 10 } as const;
/** The airship crosses the stopped camera's view left to right at `y`, passing `at` [x, z] at `meet` s. */
export const AIRSHIP = { meet: 9.25, at: [-256, 19] as const, y: 105, heading: [.87, .5] as const, speed: 16 } as const;

// rex 2026-12-05, no jump cut at the glass: the ride starts where the venue's route leaves the camera at the crossing (the host's
// cityShot at CROSS_WINDOW, measured): its position, drift, gaze, turn and fov; the dive takes over from there in about a second.
// ponytail: measured from opening/holoCamera.js's route; re-measure if that route changes.
const EXIT = { at: [-51, 143, 59.8], velocity: [-3, 0, 0], yaw: T.MathUtils.degToRad(-66.9), turn: T.MathUtils.degToRad(82), fov: 64 } as const;
const HAND_OVER = 1;
const WINDOW: Key = [0, ...EXIT.at]; // just out of HAL223's pane (voteJourney.ts HAL223_WINDOW)
const KEYS: Key[] = [
  // P4 (2026-12-05): the dive passed 2–4 m over the round drone-port tower's roof (−124, 156; r 16 m, top 52 m); it now threads the
  // gap west of the tower, between it and the tall block at x ≈ −205 (tests/timeJump.test.ts pins the clearance).
  WINDOW, [1, -80, 100, 106], [2, -140, 70, 132], [2.6, -163, 52, 170], [3.2, -166, 38, 222], [4.1, -200, 28, 318],
  trackKey(5), trackKey(5.6), trackKey(6.2), trackKey(6.8), trackKey(7.4),
  // Up over the megastructure's terraces, then the hard stop: two keys a twentieth of a second and half a metre apart, then a near
  // hold while the airship passes.
  [7.9, -335, 48, 150], [8.5, -310, 78, 105], [8.95, -297, 84, 90], [9, -296.5, 84.2, 89.4], [9.8, -296, 84.6, 88.9],
  [10.6, -310, 110, 40], [11.5, -370, 150, -90], [12.5, -480, 195, -300], [13.3, -580, 220, -480],
  [RIDE, ...HERO_SETTLED_POSITION],
];

/** Non-uniform Catmull-Rom (Hermite with time-scaled tangents) through KEYS. */
function path(t: number, out = new T.Vector3()) {
  t = T.MathUtils.clamp(t, 0, RIDE);
  let i = 0;
  while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
  const k = (j: number) => KEYS[T.MathUtils.clamp(j, 0, KEYS.length - 1)];
  const [t0, ...p0] = k(i), [t1, ...p1] = k(i + 1), dt = t1 - t0, u = (t - t0) / dt;
  const tangent = (j: number, axis: number) => {
    if (j === 0) return EXIT.velocity[axis] * dt;
    const a = k(j - 1), b = k(j + 1);
    return (b[axis + 1] - a[axis + 1]) / Math.max(1e-3, b[0] - a[0]) * dt;
  };
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  return out.set(...([0, 1, 2].map(a => h00 * p0[a] + h10 * tangent(i, a) + h01 * p1[a] + h11 * tangent(i + 1, a)) as [number, number, number]));
}

const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
const bump = (a: number, b: number, x: number) => smooth(a, (a + b) / 2, x) * (1 - smooth((a + b) / 2, b, x));
/** The airship's centre at ride time t. */
export function airshipAt(t: number, out = new T.Vector3()) {
  const d = (t - AIRSHIP.meet) * AIRSHIP.speed;
  return out.set(AIRSHIP.at[0] + AIRSHIP.heading[0] * d, AIRSHIP.y, AIRSHIP.at[1] + AIRSHIP.heading[1] * d);
}
/** Arc length of the train's lead car at ride time t (it runs +s, toward the south-west). */
export const trainLead = (t: number) => camS(TRAIN.meet) + TRAIN.speed * (t - TRAIN.meet);
export const trainCar = (t: number, car: number, out = new T.Vector3()) => onTrack(trainLead(t) - car * TRAIN.gap, 0, 0, out);

export type RidePose = { position: [number, number, number]; target: [number, number, number]; up: [number, number, number]; fov: number;
  /** 0–1: the jolts (dodge, stop) for the host's dark edges; the run's speed for its speed lines. */ jolt: number; speed: number };

/** The course without the jolts, dodge or gaze swings: where the camera is at t and the way it travels (unit). */
export function rideCourse(t: number) {
  const position = path(t), ahead = path(t + .6).sub(path(t - .3));
  if (ahead.lengthSq() < 1) ahead.set(1, 0, -.75);
  return { position, ahead: ahead.normalize() };
}

/** The camera at ride time t. */
export function ridePose(t: number): RidePose {
  const position = path(t), ahead = path(t + .6).sub(path(t - .3));
  if (ahead.lengthSq() < 1) ahead.set(1, 0, -.75);
  // Keep the gaze within ~22° below the horizon on the dive, so the weave reads as passing buildings, not a view of the ground.
  ahead.normalize();
  if (ahead.y < -.38) { const flat = Math.hypot(ahead.x, ahead.z) || 1, k = Math.sqrt(1 - .38 ** 2) / flat; ahead.set(ahead.x * k, -.38, ahead.z * k); }
  // Out of the glass the gaze carries on the venue route's level turn, easing off as it meets the dive's heading.
  const handOver = smooth(0, HAND_OVER, t);
  if (handOver < 1) {
    const u = Math.min(t, HAND_OVER), yaw = EXIT.yaw + EXIT.turn * u * (1 - u / (2 * HAND_OVER)), level = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    ahead.copy(level.lerp(ahead, handOver).normalize());
  }
  const look = position.clone().addScaledVector(ahead, 60);
  // The dodge: up and to the right of travel as the train passes, rolled 15°.
  const dodge = bump(6, 7.1, t), forward = ahead.clone(), right = new T.Vector3().crossVectors(forward, up).normalize();
  position.addScaledVector(right, 9 * dodge).addScaledVector(up, 3.5 * dodge);
  // At the stop the gaze swings to the airship; then it turns back to hero's aim, so the climb is a pull-back over the city.
  look.lerp(airshipAt(t), smooth(8.3, 8.9, t) * (1 - smooth(9.9, 10.8, t)));
  look.lerp(new T.Vector3(...HERO_TARGET), smooth(9.8, 12, t));
  // Shake: a light buzz while it runs, a hard jolt at the dodge and at the stop; none on arrival.
  const speed = smooth(.3, 1.2, t) * (1 - smooth(8.2, 9, t)) + smooth(10, 11, t) * (1 - smooth(12.4, 13.8, t)) * .6;
  const jolt = bump(6.3, 6.75, t) + .8 * bump(8.9, 9.3, t);
  const amp = .12 * speed + 1.1 * jolt;
  const n = (f: number, p: number) => Math.sin(t * f + p) * .6 + Math.sin(t * f * 2.3 + p * 1.7) * .4;
  position.x += amp * n(37, .3); position.y += amp * n(43, 1.1); position.z += amp * n(31, 2.2);
  const roll = T.MathUtils.degToRad(15) * dodge + T.MathUtils.degToRad(2) * jolt * n(29, .7);
  const view = look.clone().sub(position).normalize(), tilt = up.clone().applyAxisAngle(view, -roll);
  const fov = T.MathUtils.lerp(EXIT.fov, 56, smooth(0, 1.2, t)) + (42 - 56) * smooth(11, 13.8, t);
  return { position: position.toArray(), target: look.toArray(), up: tilt.toArray(), fov, jolt: Math.min(1, jolt), speed };
}

/** The ride's own train (train-2127, wearing the guideway trains' materials) and airship (the Q09-C shelf's, standalone), shown only
 *  between `show` times; `set(t)` poses them, `set(null)` hides them. Browser only: both GLBs load on first use. */
export function createRideTraffic(scene: T.Scene) {
  const root = new T.Group();
  root.name = 'timejump-ride-traffic';
  root.visible = false;
  scene.add(root);
  const cars: T.Object3D[] = [];
  let ship: T.Object3D | undefined, fans: T.Object3D[] = [];
  const ready = (async () => {
    const [{ GLTFLoader }, { cityTrainRoles }, { standaloneAirship }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'),
      import('./mobility.ts'), import('./swEventHalls.ts')]);
    const loader = new GLTFLoader();
    const [train, shelf, roles] = await Promise.all([
      loader.loadAsync(new URL('../asset/models/train-2127/train-2127.glb', import.meta.url).href),
      loader.loadAsync(new URL('../asset/models/q08c-module-shelf-2127/q08c-module-shelf-2127.glb', import.meta.url).href),
      cityTrainRoles()]);
    train.scene.updateWorldMatrix(true, true);
    for (let car = 0; car < TRAIN.cars; car++) {
      const name = car === 0 ? 'train_lead' : car === TRAIN.cars - 1 ? 'train_tail' : 'train_mid';
      const source = train.scene.getObjectByName(name);
      if (!source) continue;
      const holder = new T.Group(), copy = source.clone(true);
      copy.position.set(0, 0, 0); copy.quaternion.identity();
      copy.traverse(object => {
        const mesh = object as T.Mesh;
        if (mesh.isMesh && roles && !Array.isArray(mesh.material) && roles[mesh.material.name]) mesh.material = roles[mesh.material.name];
      });
      holder.add(copy);
      root.add(holder);
      cars.push(holder);
    }
    const airship = standaloneAirship(shelf.scene);
    if (airship) { ship = airship.root; fans = airship.fans; root.add(ship); }
  })().catch(error => console.warn('timejump ride traffic: not loaded.', error));

  // The quad drones (automationKit quadFleet) read as four dark rings when the dive passes over them, their white bodies lost against
  // the pale plaza, and one hangs right on the route: the ride hides them (count 0) and gives them back afterwards.
  const drones = new Map<T.InstancedMesh, number>();
  function hideDrones(hide: boolean) {
    if (hide && !drones.size) scene.traverse(object => {
      if ((object as T.InstancedMesh).isInstancedMesh && /^(hub|automation-bay)-drones$/.test(object.name)) drones.set(object as T.InstancedMesh, (object as T.InstancedMesh).count);
    });
    if (!hide) { for (const [mesh, count] of drones) mesh.count = count; drones.clear(); return; }
    for (const mesh of drones.keys()) mesh.count = 0;
  }
  const at = new T.Vector3(), next = new T.Vector3();
  return {
    /** Settles once both models are in (or failed). */
    ready,
    set(t: number | null) {
      root.visible = t !== null;
      hideDrones(t !== null);
      if (t === null) return;
      cars.forEach((car, i) => {
        trainCar(t, i, at); trainCar(t + .05, i, next);
        car.visible = t > 4 && t < 9;
        car.position.copy(at);
        car.lookAt(next);
      });
      if (ship) {
        ship.visible = t > 7 && t < 12.5;
        airshipAt(t, ship.position);
        ship.rotation.set(0, Math.atan2(-AIRSHIP.heading[1], AIRSHIP.heading[0]), 0);
        fans.forEach((fan, i) => { fan.rotation.x = t * (i % 2 ? 9 : -9); });
      }
    },
  };
}
