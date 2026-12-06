// 2027→2127 sample, part (d): the 18 s 4D ride out of HAL223 (route C, rex 2026-12-06: every stretch passes fixed city, none of the
// 27 rotation lots; a theme-park flight that always travels forward, its gaze a camera operator's, one subject at a time, each held
// ≥ 2.5 s, panning at most ~110°/s, no shake). Out of the glass it turns right on one smooth swell of speed and dives in behind and
// left of a train heading north-east on the guideway (0–2.5 s), chases it (2.5–5.2 s) with the Fuji TV sphere coming up on the right
// (≈4.5–7 s), climbs onto the giant loop's axis east-north-east, under the arch, the loop filling the frame (7–10 s), through its
// centre (10 s), makes one long left turn up to the sky ring's north transfer berth at deck height (11–14 s) and spirals out round
// the city into hero (14–18 s).
import * as T from 'three';
import { HERO_SETTLED_POSITION, HERO_TARGET } from './heroCamera.ts';
import { guidewayTracks } from './layout.ts';

export const RIDE = 18;
type Key = readonly [number, number, number, number];
const up = new T.Vector3(0, 1, 0);

// rex 2026-12-05, no jump cut at the glass: the ride starts where the venue's route leaves the camera at the crossing (the host's
// cityShot at CROSS_WINDOW with the time jump's right-hand turn, holoRoomShot side −1, measured): its position, drift, gaze, turn
// and fov; the dive takes over from there in about a second.
// ponytail: measured from opening/holoCamera.js's route; re-measure if that route changes.
const EXIT = { at: [-51, 143, 59.8], velocity: [-3, 0, 0], yaw: T.MathUtils.degToRad(-113.1), turn: T.MathUtils.degToRad(-82), fov: 64 } as const;
const HAND_OVER = 1;
const WINDOW: Key = [0, ...EXIT.at]; // just out of HAL223's pane (voteJourney.ts HAL223_WINDOW)

// Track 1 of the guideway carries trains south-west → north-east, the way the ride runs; the camera flies `SIDE` m to the left of
// it (north-west, so a look back right at Fuji has the train in front of it) and `LIFT` m above.
const track = new T.CatmullRomCurve3(guidewayTracks[1].map(p => new T.Vector3(...p)));
const trackLength = track.getLength();
const nearest = (x: number, z: number) => {
  let best = 0, gap = Infinity;
  for (let i = 0; i <= 2000; i++) {
    const p = track.getPointAt(i / 2000), d = Math.hypot(p.x - x, p.z - z);
    if (d < gap) { gap = d; best = i / 2000; }
  }
  return best * trackLength;
};
/** Point `side` m to the right of travel (+s) and `lift` m above the track at arc length `s`. */
function onTrack(s: number, side: number, lift: number, out = new T.Vector3()) {
  const u = T.MathUtils.clamp(s / trackLength, 0, 1), tangent = track.getTangentAt(u);
  const right = new T.Vector3().crossVectors(tangent, up).normalize();
  return out.copy(track.getPointAt(u)).addScaledVector(right, side).addScaledVector(up, lift);
}
const RUN = [2.5, 5.2] as const, S_IN = nearest(-140, 15), S_OUT = nearest(-50, -45), SIDE = -26, LIFT = 26;
const camS = (t: number) => S_IN + (S_OUT - S_IN) * (t - RUN[0]) / (RUN[1] - RUN[0]);
const trackKey = (t: number): Key => { const p = onTrack(camS(t), SIDE, LIFT); return [t, p.x, p.y, p.z]; };
/** The train: its lead car draws level with the camera at `meet` s; cars every `gap` m behind it. */
export const TRAIN = { meet: 9.2, speed: 31, cars: 6, gap: 10 } as const;
export const trainLead = (t: number) => camS(TRAIN.meet) + TRAIN.speed * (t - TRAIN.meet);
export const trainCar = (t: number, car: number, out = new T.Vector3()) => onTrack(trainLead(t) - car * TRAIN.gap, 0, 0, out);
/** Kept for the traffic's own round: where the airship crosses (unused by route v3). */
export const AIRSHIP = { meet: 9.25, at: [-256, 19] as const, y: 105, heading: [.87, .5] as const, speed: 16 } as const;

/** The Fuji TV sphere (layout.ts civicAt([-18, 100, 23])), which the race looks back at. */
const SPHERE = new T.Vector3(14, 135, 69);
/** The giant loop (ring-body-2127, megaFootprints RING): its centre and its axis (+s east-north-east); the ride dives through westward. */
export const LOOP = { centre: [95, 90, -195] as const, through: [.949, 0, -.315] as const };
const loopKey = (t: number, s: number, y: number): Key => [t, LOOP.centre[0] + LOOP.through[0] * s, y, LOOP.centre[2] + LOOP.through[2] * s];
/** The sky ring's north transfer berth (skyRing.ts skyRingGate(7): angle 270°, deck 250 m), passed at deck height. */
const BERTH = new T.Vector3(-40, 252, -394);
// Clearances from the city's top-down height maps for all three option sets (~/city2127-evidence/tj-camera/route/heights-*.json).
const KEYS: Key[] = [
  // Right out of the glass, round over Q03 and down behind the train, to its left.
  WINDOW, [1, -118, 112, 46], [1.8, -168, 66, 8],
  // The chase: behind and left of the train, slowly closing on it.
  trackKey(RUN[0]), trackKey(3.4), trackKey(4.3), trackKey(RUN[1]),
  // Off the track onto the loop's axis, climbing east-north-east with the Fuji TV sphere off the right shoulder (seen from here,
  // 75–90 m up, it shows clear of the frame and the towers), under the arch, slowing as the loop fills the frame, through its centre.
  loopKey(6.4, -195, 72), loopKey(8, -125, 84), loopKey(10, 0, 90), loopKey(10.6, 60, 100),
  // One long left turn over the north bay, up to the sky ring's north transfer berth, passed at deck height 100 m outside the ring,
  // then spiralling out round the city, the city held on the left, into hero.
  [11.3, 235, 128, -282], [12.1, 205, 175, -392], [12.9, 90, 222, -490], [13.8, -40, 246, -500],
  [14.8, -235, 246, -560], [15.8, -430, 240, -650], [16.9, -600, 234, -672], [RIDE, ...HERO_SETTLED_POSITION],
];

/** Non-uniform Catmull-Rom (Hermite with time-scaled tangents) through KEYS. */
function keyed(t: number, out = new T.Vector3()) {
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

// Out of the glass the keys alone surge from the room's 3 m/s to 100 m/s in half a second, ease off and surge again (rex 2026-12-06:
// a jump as the lights leave the window). Up to the chase the camera runs the same course on one smooth swell instead: from the
// room's pace, no kick (zero acceleration at the glass), up and back down to the chase's pace at RUN[0], the same distance covered.
const LAUNCH = (() => {
  const end = RUN[0], n = 2000, arc = new Float64Array(n + 1);
  for (let i = 1, prev = keyed(0); i <= n; i++) { const p = keyed(end * i / n); arc[i] = arc[i - 1] + p.distanceTo(prev); prev = p; }
  const length = arc[n], v0 = Math.hypot(...EXIT.velocity), v1 = keyed(end + .01).distanceTo(keyed(end - .01)) / .02;
  const swell = (length - v0 * end - (v1 - v0) * end / 2) / (end / 2);
  /** Distance along the course at t: v0, eased up to v1 (smoothstep), plus a sin² swell. */
  const covered = (t: number) => {
    const u = t / end;
    return v0 * t + (v1 - v0) * end * (u ** 3 - u ** 4 / 2) + swell * (t / 2 - end / (4 * Math.PI) * Math.sin(2 * Math.PI * u));
  };
  return { end, n, arc, covered };
})();
/** The course at t: KEYS, retimed from the glass to the chase by LAUNCH. */
function path(t: number, out = new T.Vector3()) {
  if (t <= 0 || t >= LAUNCH.end) return keyed(t, out);
  const s = LAUNCH.covered(t), { arc, n } = LAUNCH;
  let lo = 0, hi = n;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (arc[mid] < s) lo = mid; else hi = mid; }
  const u = (s - arc[lo]) / Math.max(1e-9, arc[hi] - arc[lo]);
  return keyed(LAUNCH.end * (lo + u) / n, out);
}

const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
const bump = (a: number, b: number, x: number) => smooth(a, (a + b) / 2, x) * (1 - smooth((a + b) / 2, b, x));
/** Kept for the traffic's own round (v1 positions). */
export function airshipAt(t: number, out = new T.Vector3()) {
  const d = (t - AIRSHIP.meet) * AIRSHIP.speed;
  return out.set(AIRSHIP.at[0] + AIRSHIP.heading[0] * d, AIRSHIP.y, AIRSHIP.at[1] + AIRSHIP.heading[1] * d);
}

export type RidePose = { position: [number, number, number]; target: [number, number, number]; up: [number, number, number]; fov: number;
  /** 0–1: the run's speed, for the host's speed lines. */ speed: number };

/** The course without the gaze swings: where the camera is at t and the way it travels (unit). */
export function rideCourse(t: number) {
  const position = path(t), ahead = path(t + .6).sub(path(t - .3));
  if (ahead.lengthSq() < 1) ahead.set(1, 0, -.75);
  return { position, ahead: ahead.normalize() };
}
const velocity = (t: number) => path(t + .05).sub(path(t - .05)).divideScalar(.1);

/** The travel direction a little ahead, its pitch kept within ~25° below and ~8° above the horizon (dives read as passing buildings,
 *  climbs as the city falling away, not the sky: at most 2° up). */
function aheadGaze(t: number) {
  const ahead = path(t + 1.4).sub(path(t - .4)).normalize();
  const pitch = T.MathUtils.clamp(ahead.y, -.42, .04), flat = Math.hypot(ahead.x, ahead.z) || 1, k = Math.sqrt(1 - pitch ** 2) / flat;
  return ahead.set(ahead.x * k, pitch, ahead.z * k);
}
/** Out of the glass: the venue route's level turn, carried on. */
function exitGaze(t: number) {
  const u = Math.min(t, HAND_OVER), yaw = EXIT.yaw + EXIT.turn * u * (1 - u / (2 * HAND_OVER));
  return new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
}
const smoother = (x: number) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Great-circle blend of two unit directions. */
function slerpDir(a: T.Vector3, b: T.Vector3, u: number) {
  const angle = a.angleTo(b);
  if (angle < 1e-4) return a.clone();
  const s = Math.sin(angle);
  return a.clone().multiplyScalar(Math.sin((1 - u) * angle) / s).addScaledVector(b, Math.sin(u * angle) / s).normalize();
}
type Subject = 'exit' | 'ahead' | 'hero' | keyof typeof SUBJECTS;
const SUBJECTS = {
  train: (t: number) => trainCar(t, 0),
  sphere: () => SPHERE,
  loop: () => new T.Vector3(...LOOP.centre),
  berth: () => BERTH,
};
/** [time, subject]: held between two equal subjects, handed over between two different ones. */
const AIMS: readonly (readonly [number, Subject])[] = [
  [0, 'exit'], [2.8, 'train'], [3.9, 'train'], [5.3, 'sphere'], [6.3, 'sphere'], [7.6, 'loop'], [9.5, 'loop'], [9.85, 'ahead'], [10.2, 'ahead'],
  [12, 'berth'], [13.1, 'berth'], [15.2, 'hero'], [RIDE, 'hero'],
];

/** The camera at ride time t. */
export function ridePose(t: number): RidePose {
  const position = path(t), hero = new T.Vector3(...HERO_TARGET);
  // The gaze is a camera operator's, not a stack of head turns (rex 2026-12-06: v4's turns whipped and flipped): one subject at a
  // time, held, and an eased hand-over to the next over 0.9–1.9 s, so it never pans faster than about 90°/s.
  const toward = (at: T.Vector3) => at.clone().sub(position).normalize();
  let aim = 0; while (aim < AIMS.length - 1 && AIMS[aim + 1][0] <= t) aim++;
  const [t0, from] = AIMS[Math.max(0, aim)], [t1, to] = AIMS[Math.min(AIMS.length - 1, aim + 1)];
  const gaze = (subject: Subject) => subject === 'exit' ? exitGaze(t) : subject === 'ahead' ? aheadGaze(t) : toward(subject === 'hero' ? hero : SUBJECTS[subject](t));
  const ahead = from === to || t1 <= t0 ? gaze(from) : slerpDir(gaze(from), gaze(to), smoother((t - t0) / (t1 - t0)));
  const city = smooth(AIMS[AIMS.length - 2][0] - 1.8, AIMS[AIMS.length - 2][0], t);
  const look = position.clone().addScaledVector(ahead, T.MathUtils.lerp(60, position.distanceTo(hero), city));
  // Bank into the turns like a ride vehicle: roll with the sideways pull, up to 10°, none on arrival.
  const v = velocity(t), flat = v.clone().setY(0), pull = (at: number) => velocity(at + .1).sub(velocity(at - .1)).divideScalar(.2);
  // The sideways pull averaged over ±1.2 s (triangle weights), so the roll leans slowly into a whole turn and never flips between
  // the course's small S-bends (rex 2026-12-06: v5's ±8° flips at 13.5 and 15.5 s read as a crooked camera). At most 5°, and only
  // as much as the camera looks along its travel: a roll while looking sideways reads as a tilted horizon, not a lean.
  const a = new T.Vector3();
  for (let k = -4; k <= 4; k++) a.addScaledVector(pull(t + .3 * k), 5 - Math.abs(k));
  a.divideScalar(25);
  const side = flat.lengthSq() > 1 ? new T.Vector3().crossVectors(flat.normalize(), up).dot(a) : 0;
  const along = Math.max(0, ahead.dot(v.clone().normalize()));
  const bank = T.MathUtils.clamp(Math.atan(side / 9.8) * .08, -.087, .087) * along * smooth(0, 1.2, t) * (1 - smooth(15.8, 17.4, t));
  // No shake and no dark edges (rex 2026-12-06): only the speed, for the host's speed lines.
  const speed = T.MathUtils.clamp((v.length() - 35) / 90, 0, 1) * (1 - smooth(16.8, 17.8, t));
  const roll = bank;
  const view = look.clone().sub(position).normalize(), tilt = up.clone().applyAxisAngle(view, roll);
  const fov = T.MathUtils.lerp(EXIT.fov, 58, smooth(0, 1.2, t)) + 6 * bump(9.2, 11.2, t) + (42 - 58) * smooth(14.5, 17.8, t);
  return { position: position.toArray(), target: look.toArray(), up: tilt.toArray(), fov, speed };
}

/** The ride's own train (train-2127, wearing the guideway trains' materials) and airship (the Q09-C shelf's, standalone), shown only
 *  between `show` times; `set(t)` poses them, `set(null)` hides them. Browser only: both GLBs load on first use. */
export function createRideTraffic(scene: T.Scene) {
  const root = new T.Group();
  root.name = 'timejump-ride-traffic';
  root.visible = false;
  scene.add(root);
  const cars: T.Object3D[] = [];
  let ship: T.Object3D | undefined;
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
    if (airship) { ship = airship.root; root.add(ship); }
  })().catch(error => console.warn('timejump ride traffic: not loaded.', error));

  // The quad drones (automationKit quadFleet) read as four dark rings when the dive passes over them, their white bodies lost against
  // the pale plaza, and one hangs right on the route: the ride hides them (count 0) and gives them back afterwards.
  const drones = new Map<T.InstancedMesh, number>();
  const at = new T.Vector3(), next = new T.Vector3();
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
      // ponytail: the airship sits out (route v3 has no stop for it) until the traffic's own round.
      root.visible = t !== null;
      hideDrones(t !== null);
      if (t === null) return;
      cars.forEach((car, i) => {
        trainCar(t, i, at); trainCar(t + .05, i, next);
        car.visible = t < 8.5;
        car.position.copy(at);
        car.lookAt(next);
      });
      if (ship) ship.visible = false;
    },
  };
}
