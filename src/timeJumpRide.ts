// 2027→2127 sample, part (d): the 18 s 4D ride out of HAL223 (route v2, rex 2026-12-05: every stretch passes fixed city, none of the
// 27 rotation lots, so it reads the same whatever the guest chose; a theme-park flight, banking into its turns; map
// ~/city2127-evidence/tj-camera/route/route-draft.jpg). Out of the window the camera dives south down Fuji's west face, swings east
// under its south front and skims the DiverCity tower (0–4 s), hangs east of Fuji looking back at it as the wave comes on (4–6.5 s),
// drops onto the giant loop and shoots through its centre (6.5–9.5 s), plunges low over the north park and the shore guideway
// (9.5–12.5 s), climbs onto the sky ring and runs along its outer rim (12.5–16 s), then peels off to hero (16–18 s).
// ponytail: the train and airship (createRideTraffic) belong to the v1 route; they stay hidden until their own polish round.
import * as T from 'three';
import { HERO_SETTLED_POSITION, HERO_TARGET } from './heroCamera.ts';

export const RIDE = 18;
type Key = readonly [number, number, number, number];
const up = new T.Vector3(0, 1, 0);

/** Kept for the traffic's own round: where the train meets the camera and where the airship crosses (unused by route v2). */
export const TRAIN = { meet: 6.5, speed: 32, cars: 6, gap: 10 } as const;
export const AIRSHIP = { meet: 9.25, at: [-256, 19] as const, y: 105, heading: [.87, .5] as const, speed: 16 } as const;

// rex 2026-12-05, no jump cut at the glass: the ride starts where the venue's route leaves the camera at the crossing (the host's
// cityShot at CROSS_WINDOW, measured): its position, drift, gaze, turn and fov; the dive takes over from there in about a second.
// ponytail: measured from opening/holoCamera.js's route; re-measure if that route changes.
const EXIT = { at: [-51, 143, 59.8], velocity: [-3, 0, 0], yaw: T.MathUtils.degToRad(-66.9), turn: T.MathUtils.degToRad(82), fov: 64 } as const;
const HAND_OVER = 1;
const WINDOW: Key = [0, ...EXIT.at]; // just out of HAL223's pane (voteJourney.ts HAL223_WINDOW)
/** Fuji's body, which the hang looks back at. */
const FUJI = new T.Vector3(35, 95, 50);
/** The giant loop (ring-body-2127): its centre and the way through it (east to west, across its plane). */
export const LOOP = { centre: [94, 97, -194] as const, through: [-.92, 0, -.39] as const };
const loopKey = (t: number, s: number, y: number): Key => [t, LOOP.centre[0] + LOOP.through[0] * s, y, LOOP.centre[2] + LOOP.through[2] * s];
/** The sky ring's outer rim, which the run follows 20 m out (sky-ring-architecture: centre (−40, −40), outer r ≈ 358, deck 225–258 m). */
const RING = { x: -40, z: -40, r: 378, y: 243 };
const rimKey = (t: number, deg: number): Key => { const a = T.MathUtils.degToRad(deg); return [t, RING.x + RING.r * Math.cos(a), RING.y, RING.z + RING.r * Math.sin(a)]; };
// Clearances from the city's top-down height maps for all three option sets (~/city2127-evidence/tj-camera/route/heights-*.json).
const KEYS: Key[] = [
  // Down Fuji's west face (~20 m off), over the skyway block south of it (121 m), down to the open strip south of Fuji and east past
  // the DiverCity tower's north-west corner.
  WINDOW, [1.1, -88, 135, 128], [2, -72, 142, 185], [2.8, -20, 86, 232], [3.6, 95, 68, 215], [4.4, 190, 86, 132],
  // The hang: slow, east of Fuji, the gaze back on it while the wave comes out of it toward the camera.
  [5.4, 230, 108, 68], [6.4, 248, 130, -12],
  // Over the block east of the loop (129 m), down onto the loop's axis, through its centre, out the far side.
  loopKey(7.5, -140, 152), loopKey(8.2, -70, 112), loopKey(8.9, 0, 97), loopKey(9.6, 75, 92),
  // The plunge: down over the north park inside the shore guideway, then up over it (82 m) toward the ring.
  [10.5, -60, 60, -238], [11.4, -150, 50, -228], [12.3, -245, 114, -205],
  // Up under the ring's deck and out past its rim (deck bottom ≈ 225 m), then the run along its outer edge northward.
  [13.3, -345, 172, -150], [13.9, -405, 198, -85], rimKey(14.6, 183), rimKey(15.1, 192), rimKey(15.55, 200.5), rimKey(16, 209),
  [16.9, -470, 236, -430],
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
    if (j === KEYS.length - 1) return 0;
    const a = k(j - 1), b = k(j + 1);
    return (b[axis + 1] - a[axis + 1]) / Math.max(1e-3, b[0] - a[0]) * dt;
  };
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  return out.set(...([0, 1, 2].map(a => h00 * p0[a] + h10 * tangent(i, a) + h01 * p1[a] + h11 * tangent(i + 1, a)) as [number, number, number]));
}

const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
const bump = (a: number, b: number, x: number) => smooth(a, (a + b) / 2, x) * (1 - smooth((a + b) / 2, b, x));
/** Kept for the traffic's own round (v1 positions). */
export function airshipAt(t: number, out = new T.Vector3()) {
  const d = (t - AIRSHIP.meet) * AIRSHIP.speed;
  return out.set(AIRSHIP.at[0] + AIRSHIP.heading[0] * d, AIRSHIP.y, AIRSHIP.at[1] + AIRSHIP.heading[1] * d);
}

export type RidePose = { position: [number, number, number]; target: [number, number, number]; up: [number, number, number]; fov: number;
  /** 0–1: the jolts for the host's dark edges; the run's speed for its speed lines. */ jolt: number; speed: number };

/** The course without the jolts or gaze swings: where the camera is at t and the way it travels (unit). */
export function rideCourse(t: number) {
  const position = path(t), ahead = path(t + .6).sub(path(t - .3));
  if (ahead.lengthSq() < 1) ahead.set(1, 0, -.75);
  return { position, ahead: ahead.normalize() };
}
const velocity = (t: number) => path(t + .05).sub(path(t - .05)).divideScalar(.1);

/** The camera at ride time t. */
export function ridePose(t: number): RidePose {
  const position = path(t), ahead = path(t + .6).sub(path(t - .3));
  if (ahead.lengthSq() < 1) ahead.set(1, 0, -.75);
  // Keep the gaze within ~25° below and ~8° above the horizon, so dives read as passing buildings, not the ground, and climbs as
  // the city falling away, not the sky.
  ahead.normalize();
  const pitch = T.MathUtils.clamp(ahead.y, -.42, .14);
  if (pitch !== ahead.y) { const flat = Math.hypot(ahead.x, ahead.z) || 1, k = Math.sqrt(1 - pitch ** 2) / flat; ahead.set(ahead.x * k, pitch, ahead.z * k); }
  // Out of the glass the gaze carries on the venue route's level turn, easing off as it meets the dive's heading.
  const handOver = smooth(0, HAND_OVER, t);
  if (handOver < 1) {
    const u = Math.min(t, HAND_OVER), yaw = EXIT.yaw + EXIT.turn * u * (1 - u / (2 * HAND_OVER)), level = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    ahead.copy(level.lerp(ahead, handOver).normalize());
  }
  const look = position.clone().addScaledVector(ahead, 60);
  // The hang looks back at Fuji (rex 2026-12-05); the end turns to hero's aim, so the last stretch settles onto hero.
  look.lerp(FUJI, smooth(3.9, 4.8, t) * (1 - smooth(5.9, 6.9, t)));
  look.lerp(new T.Vector3(...HERO_TARGET), smooth(15.8, 17.6, t));
  // Bank into the turns like a ride vehicle: roll with the sideways pull, up to 14°, none on arrival.
  const v = velocity(t), flat = v.clone().setY(0), pull = (at: number) => velocity(at + .1).sub(velocity(at - .1)).divideScalar(.2);
  // The sideways pull averaged over ±0.3 s, so the roll leans into a turn and comes back out of it instead of twitching.
  const a = pull(t - .3).add(pull(t)).add(pull(t + .3)).divideScalar(3);
  const side = flat.lengthSq() > 1 ? new T.Vector3().crossVectors(flat.normalize(), up).dot(a) : 0;
  const bank = T.MathUtils.clamp(Math.atan(side / 9.8) * .12, -.24, .24) * smooth(0, 1.2, t) * (1 - smooth(16.6, 17.8, t));
  // Shake: a buzz with the speed, a kick through the loop and at the bottom of the plunge.
  const speed = T.MathUtils.clamp((v.length() - 35) / 90, 0, 1) * (1 - smooth(16.8, 17.8, t));
  const jolt = bump(8.6, 9.3, t) + .7 * bump(11.1, 11.8, t);
  const amp = .1 * speed + .9 * jolt;
  const n = (f: number, p: number) => Math.sin(t * f + p) * .6 + Math.sin(t * f * 2.3 + p * 1.7) * .4;
  position.x += amp * n(37, .3); position.y += amp * n(43, 1.1); position.z += amp * n(31, 2.2);
  const roll = bank + T.MathUtils.degToRad(2) * jolt * n(29, .7);
  const view = look.clone().sub(position).normalize(), tilt = up.clone().applyAxisAngle(view, roll);
  const fov = T.MathUtils.lerp(EXIT.fov, 58, smooth(0, 1.2, t)) + 6 * bump(7.6, 10, t) + (42 - 58) * smooth(15.6, 17.8, t);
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
  return {
    /** Settles once both models are in (or failed). */
    ready,
    set(t: number | null) {
      // Route v2: the train and the airship sit out until their own round (rex 2026-12-05: the next to polish).
      root.visible = false;
      hideDrones(t !== null);
    },
  };
}
