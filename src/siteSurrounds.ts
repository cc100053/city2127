// Phase 3 surroundings (nine-question siting, 2026-12-03; R2 after the coordinator's review: roads and infrastructure, not only
// trees). Gemini targets: ~/city2127-evidence/siting/phase3-r2/gen/. Everything here is built from a small street-furniture kit
// (lamps, benches, kiosks, planters, charging posts, drone pads, shelters, signs) and dropped onto whatever ground it stands on.
//   Q08 south recycling lot: a ring street round the 188 m lot (two lanes, kerbs, cycle lane, lamps), four spurs out to the block
//     grid on the lot axes with painted crossings, a bus shelter, and two rings of street trees. Fixed for all three options.
//     Q08-B's own forecourt is src/q08bYard.ts.
//   Q07 east office forecourt: avenue trees round the platform; a café kiosk, tables, benches, bike racks, charging posts, a drone
//     pad and office workers in the bands the three towers leave free, 6 m clear of the Q07-A cable anchors; a shuttle stop.
//   Q06-C island: lamp-lit avenues, benches, a shuttle shelter at the pier and a railed sea wall (C only).
import * as T from 'three';
import { accelerate } from './fastRaycast.ts';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bake, box, dark, sign, trim } from './cityRig.ts';
import { plantCanopy } from './coastalCanopy.ts';
import { AUTHORED_LOTS as LOTS, POD_TOWER, podTowerAt, URBAN_FILL } from './layout.ts';
import { movePoint, moveToLot } from './lotPlacement.ts';
import { q04Court } from './q04Court.ts';
import { inQ07Bed, Q07_PITS, q07Level, q07Local } from './q07Ground.ts';
import { BACKDROP_RUNS } from './roadRepair.ts';
import { crowdLife, familyPodFleet, pedestrians } from './mobility.ts';
import { fountain, raisedBeds } from './parkKit.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { laneFlow } from './laneTraffic.ts';
import { walkLife } from './walkLife.ts';

const rand = (k: number) => { const v = Math.sin(k * 91.7 + 47.3) * 24634.6345; return v - Math.floor(v); };
type Tree = { position: number[]; scale: number; type: string };

// ---- kit -------------------------------------------------------------------------------------------------------------------
// Dark asphalt-ceramic, as in the Gemini targets: the road must read against the pale lawns and plazas.
const road = new T.MeshStandardMaterial({ color: '#5d6166', roughness: .8 });
const kerbStone = new T.MeshStandardMaterial({ color: '#efede6', roughness: .6 });
const cycle = new T.MeshStandardMaterial({ color: '#8fbf9a', roughness: .8 });
const paint = new T.MeshStandardMaterial({ color: '#fbfaf5', roughness: .5 });
const lampHead = new T.MeshStandardMaterial({ color: '#fff6e0', emissive: '#ffe2a8', emissiveIntensity: .6, roughness: .4 });
const charge = new T.MeshStandardMaterial({ color: '#dff7f4', emissive: '#4fd6c8', emissiveIntensity: .9, roughness: .4 });
const glass = new T.MeshStandardMaterial({ color: '#cfe7ea', roughness: .1, transparent: true, opacity: .4, depthWrite: false });
const awning = new T.MeshStandardMaterial({ color: '#e7a774', roughness: .7 });
const timber = new T.MeshStandardMaterial({ color: '#a8774f', roughness: .7 });
const soil = new T.MeshStandardMaterial({ color: '#5d6b45', roughness: 1 });
const lawnGrass = typeof document === 'undefined' ? null : new T.TextureLoader().load(new URL('../asset/textures/coastal-grass.png', import.meta.url).href);
if (lawnGrass) { lawnGrass.colorSpace = T.SRGBColorSpace; lawnGrass.wrapS = lawnGrass.wrapT = T.RepeatWrapping; lawnGrass.anisotropy = 8; }
/** The city's lawn (odaibaScene `landscape`: coastal-grass at 32 m a tile, tinted #c6d0ae) for a site's own lawn mesh; give it uvs of
 *  world x, z / 32 so it tiles with the ground round it. */
export const cityLawn = new T.MeshStandardMaterial({ color: '#c6d0ae', map: lawnGrass, roughness: .95, name: 'city-lawn' });
for (const [m, k] of [[road, 1], [cycle, 2], [paint, 3]] as const) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -4 * k; }

/** Ground under (x, z): the first hit on `ground` from above, else `fallback`. */
function dropper(ground: T.Object3D[], fallback = 0) {
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), from = new T.Vector3();
  accelerate(...ground);
  return (x: number, z: number) => {
    ray.set(from.set(x, 80, z), down);
    return ray.intersectObjects(ground, true).find(hit => hit.object.visible !== false)?.point.y ?? fallback;
  };
}
const place = (root: T.Object3D, x: number, y: number, z: number, yaw = 0) => {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; root.add(g); return g;
};
export function streetLamp(g: T.Group) {
  box(g, [.18, 6, .18], [0, 3, 0], trim, .04);
  box(g, [1.6, .14, .22], [.7, 6, 0], trim, .04);
  box(g, [.7, .12, .36], [1.3, 5.9, 0], lampHead, .04);
}
export function bench(g: T.Group, w = 2.4) {
  for (const x of [-w / 2 + .3, w / 2 - .3]) box(g, [.12, .42, .5], [x, .21, 0], dark, .03);
  box(g, [w, .1, .55], [0, .45, 0], timber, .04);
  box(g, [w, .4, .08], [0, .72, -.25], timber, .03);
}
export function kiosk(g: T.Group) {
  box(g, [3.2, 2.6, 2.4], [0, 1.3, 0], kerbStone, .1);
  box(g, [2.8, 1.2, .06], [0, 1.5, 1.21], glass, 0);
  box(g, [3.8, .12, 1.4], [0, 2.75, 1.5], awning, .04);
  box(g, [3.4, .3, 2.6], [0, 2.75, 0], trim, .06);
}
export function planterTree(g: T.Group, trees: Tree[], at: T.Vector3, k: number) {
  const pot = new T.Mesh(new T.CylinderGeometry(1.4, 1.5, .6, 16), kerbStone); pot.position.y = .3; g.add(pot);
  const top = new T.Mesh(new T.CylinderGeometry(1.25, 1.25, .04, 16), soil); top.position.y = .58; g.add(top);
  trees.push({ position: [at.x, -at.z, at.y + .55], scale: .45 + rand(k) * .1, type: 'broadleaf' });
}
export function chargingPost(g: T.Group) {
  box(g, [.32, 1.4, .26], [0, .7, 0], kerbStone, .06);
  box(g, [.2, .5, .02], [0, 1.05, .14], charge, .01);
}
export function dronePad(g: T.Group) {
  const pad = new T.Mesh(new T.CylinderGeometry(2.6, 2.8, .2, 32), kerbStone); pad.position.y = .1; g.add(pad);
  const ring = new T.Mesh(new T.TorusGeometry(2.1, .07, 6, 40), charge); ring.rotation.x = Math.PI / 2; ring.position.y = .22; g.add(ring);
  box(g, [1.2, .03, .2], [0, .22, 0], paint, 0); box(g, [.2, .03, 1.2], [0, .22, 0], paint, 0);
  box(g, [.9, 1, .7], [3.3, .5, 0], kerbStone, .08);
  box(g, [.6, .2, .02], [3.3, .8, .36], charge, .01);
}
export function shelter(g: T.Group, label?: string) {
  for (const x of [-2.4, 2.4]) box(g, [.14, 2.8, .14], [x, 1.4, -.7], trim, .03);
  box(g, [5.4, .16, 2.2], [0, 2.9, 0], trim, .06);
  box(g, [5, 2, .05], [0, 1.4, -.85], glass, 0);
  bench(place(g, 0, 0, -.4), 3.6);
  box(g, [.5, 2.4, .1], [2.9, 1.2, .4], dark, .03);
  box(g, [.36, .5, .02], [2.9, 2, .46], charge, .01);
  if (label && typeof document !== 'undefined') sign(g, { windows: [], signs: [], random: () => 0 }, label, 0, 3.4, .3, 2.4, .55, '#2f4a52', '#eef7f3');
}
export function signPost(g: T.Group, label: string) {
  box(g, [.24, 2.2, .24], [0, 1.1, 0], dark, .04);
  if (typeof document !== 'undefined') sign(g, { windows: [], signs: [], random: () => 0 }, label, 0, 2.3, .14, 1.8, .5, '#2f4a52', '#eef7f3');
}
const busBody = new T.MeshStandardMaterial({ color: '#f4f6f4', roughness: .45 });
const busGlass = new T.MeshStandardMaterial({ color: '#4d7d8c', roughness: .2 });
const stalls = ['#e98f7f', '#f1c86a', '#7fb7d9', '#9fd08f'].map(color => new T.MeshStandardMaterial({ color, roughness: .7 }));
/** A 10 m autonomous shuttle bus (white, dark glazing band, teal roof light). */
export function shuttle(g: T.Group) {
  box(g, [2.5, 2.7, 10], [0, 1.65, 0], busBody, .5);
  box(g, [2.56, 1, 9.2], [0, 2.1, 0], busGlass, .3);
  box(g, [1.2, .12, 3], [0, 3.05, 0], charge, .05);
}
/** Market stall with a coloured awning (`k` picks the colour). */
export function stall(g: T.Group, k: number) {
  box(g, [2.4, 1, 1.4], [0, .5, 0], kerbStone, .06);
  for (const x of [-1.1, 1.1]) box(g, [.08, 2.4, .08], [x, 1.2, .6], trim, .02);
  box(g, [2.8, .14, 2], [0, 2.45, .2], stalls[k % stalls.length], .04);
}
/** A flat two-lane ring road (kerbs, dashed centre line) of centre radius `ring`, in `root`'s frame at height `y`. */
function ringRoad(root: T.Group, cx: number, cz: number, y: number, ring: number, half: number, cycleLane = false) {
  const flat = (geometry: T.BufferGeometry, material: T.Material, lift: number) => {
    const m = new T.Mesh(geometry.rotateX(-Math.PI / 2), material); m.position.set(cx, y + lift, cz); m.receiveShadow = true; root.add(m);
  };
  flat(new T.RingGeometry(ring - half, ring + half, 160), road, 0);
  if (cycleLane) flat(new T.RingGeometry(ring + half - 1.7, ring + half, 160), cycle, .01);
  for (const r of [ring - half - .25, ring + half + .25]) {
    if (!cycleLane || r < ring) { const k = new T.Mesh(new T.TorusGeometry(r, .18, 4, 160), kerbStone); k.rotation.x = Math.PI / 2; k.position.set(cx, y + .05, cz); root.add(k); continue; }
    // Living-city R2: the outer kerb opens where a street joins on a lot axis (the spurs, and the ④ run's 24 m street on one of them), so
    // the street drives into the ring instead of stopping at a kerb; the opening spans that street with its footways (12 m each side).
    const open = 12.5 / r;
    for (const a of Q08_STREET.axes) {
      const k = new T.Mesh(new T.TorusGeometry(r, .18, 4, 40, Math.PI / 2 - 2 * open), kerbStone);
      k.rotation.set(Math.PI / 2, 0, a + open); k.position.set(cx, y + .05, cz); root.add(k);
    }
  }
  const dashes = Math.round(ring * .64);
  for (let i = 0; i < dashes; i++) {
    const a = i / dashes * Math.PI * 2 + .02, g = place(root, cx + Math.cos(a) * (ring - (cycleLane ? .6 : 0)), y + .02, cz + Math.sin(a) * (ring - (cycleLane ? .6 : 0)), -a);
    box(g, [.14, .02, 3.2], [0, 0, 0], paint, 0);
  }
}

/** Shuttles driving a ring lane at 6 m/s (src/rotationMotion.ts: city clock, still under reduced motion). Kept out of the
 *  static batch; returned for the caller to add after `finish`. */
function shuttleLoop(cx: number, cz: number, y: number, lane: number, starts: readonly number[]) {
  const fleet = new T.Group(); fleet.name = 'shuttle-loop';
  const buses = starts.map(a => { const g = place(fleet, cx + Math.cos(a) * lane, y, cz + Math.sin(a) * lane, -a); shuttle(g); return g; });
  addRotationMotion(fleet, now => buses.forEach((bus, i) => {
    const a = starts[i] + now * 6 / lane;
    bus.position.set(cx + Math.cos(a) * lane, y, cz + Math.sin(a) * lane); bus.rotation.y = -a;
  }));
  return fleet;
}

/** Living-city P2-1 (pods in use): the Q08 ring's shuttles serve the stop at `stop` (angle): `count` buses, evenly spaced in time,
 *  each lap brakes over BRAKE m into the stop, dwells STOP_DWELL s with the doors open, then pulls away (1.5 m/s²) back up to 6 m/s.
 *  `at(now)` is the queue clock: seconds since the latest bus opened its doors, and the period between buses. City clock. */
const BRAKE = 12, STOP_DWELL = 10;
function stoppingShuttles(cx: number, cz: number, y: number, lane: number, stop: number, count: number) {
  const fleet = new T.Group(); fleet.name = 'shuttle-loop';
  const length = 2 * Math.PI * lane, cruise = (length - 2 * BRAKE) / 6, lap = cruise + 8 + STOP_DWELL, period = lap / count;
  // Distance from the stop at τ s after departure: accelerate 4 s, cruise, brake 4 s, dwell.
  const along = (tau: number) => tau < 4 ? .75 * tau * tau : tau < 4 + cruise ? BRAKE + 6 * (tau - 4) : tau < 8 + cruise ? (u => length - BRAKE + 6 * u - .75 * u * u)(tau - 4 - cruise) : 0;
  const buses = Array.from({ length: count }, () => { const g = new T.Group(); shuttle(g); fleet.add(g); return g; });
  addRotationMotion(fleet, now => buses.forEach((bus, i) => {
    const tau = ((now + i * period) % lap + lap) % lap, a = stop + along(tau) / lane;
    bus.position.set(cx + Math.cos(a) * lane, y, cz + Math.sin(a) * lane); bus.rotation.y = -a;
  }));
  // A bus opens its doors when its τ reaches lap − STOP_DWELL; bus i does so at now = lap − STOP_DWELL − i·period (mod lap).
  return { fleet, period, at: (now: number) => (((now + STOP_DWELL - lap) % period) + period) % period };
}

/** The riders at a stop (`spots`, facing the kerb): while a bus dwells they walk `toBus` m out to its door one after another and step
 *  in (fading as they board); after it leaves, new riders stroll in along the footway from `arrive` (world offset) one by one and wait,
 *  looking along the ring for the next bus. */
function stopRiders(root: T.Object3D, spots: [T.Vector3, number][], toBus: number, arrive: T.Vector3, queue: (now: number) => number, period: number) {
  const crowd = pedestrians(root, spots.length, 'q08-stop-riders'), pose = new T.Object3D(), p = new T.Vector3();
  const motion = (now: number) => {
    const q = queue(now);
    spots.forEach(([spot, yaw], i) => {
      const out = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), board = 1.5 + i * 1.8, comes = STOP_DWELL + 4 + i * (period - STOP_DWELL - 10) / spots.length;
      let shown = 1, walking = false, face = yaw, look = 0;
      if (q >= board && q < STOP_DWELL) { const u = Math.min(1, (q - board) / 2.2); p.copy(spot).addScaledVector(out, toBus * u); walking = u < 1; shown = 1 - T.MathUtils.smoothstep(q - board, 1.8, 2.4); }
      else if (q >= STOP_DWELL && q < comes) { shown = 0; p.copy(spot); }
      else if (q >= comes && q < comes + 5) { const u = (q - comes) / 5; p.copy(spot).addScaledVector(arrive, 1 - u); walking = true; face = Math.atan2(-arrive.x, -arrive.z); shown = Math.min(1, u * 4); }
      else { p.copy(spot); look = .6 * Math.sin(now * .3 + i * 1.3); }
      pose.position.copy(p); pose.rotation.set(0, face, 0); pose.scale.setScalar(1.05 * shown); crowd.set(i, pose);
      crowd.gait(i, walking ? now * 6.5 + i : 0, walking ? .45 : 0); crowd.social(i, look, 0);
    });
    crowd.flush();
  };
  motion(0); addRotationMotion(root, motion);
}

function finish(root: T.Group, trees: Tree[], people: [T.Vector3, number][], name: string, seed: number, forbid?: (x: number, z: number) => boolean) {
  const parts = bake(root, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent);
  root.add(...parts);
  if (trees.length) plantCanopy(root, { instances: trees, seedOffset: seed, allowOutsideDistrict: true });
  if (people.length) {
    const crowd = pedestrians(root, people.length, `${name}-residents`);
    addRotationMotion(root, walkLife(crowd, people.map(([p, yaw]) => ({ x: p.x, y: p.y, z: p.z, yaw })), 1.05, { room: root, forbid }));
  }
  root.name = name;
  return root;
}

// ---- Q04-C shared floors ---------------------------------------------------------------------------------------------------
/** Q04-C's motion (2026-12-03): the residence has no outside mechanism (its two lifts run inside a closed shaft that faces away
 *  from the headline camera), so what it does is shown by its residents: per storey two sit at the shared dining tables and four
 *  walk the front half of the open floor past them, each at their own pace, turning at the ends. Built in `model`'s frame (the
 *  GLB: y up, floors at 6, 11 … 26 m, the dining side towards −Blender Y = +z), the arc 224°–316° (Blender bearings) at r 15–17.1 m,
 *  clear of the tables and chairs (r ≤ 14.2), the sofa and tree seat (216°, 324°) and the columns (r ≥ 20). Returns the motion. */
export function q04cResidents(model: T.Object3D) {
  // Sitters use the GLB's own chairs, facing their table; they drop .08 m onto the seat like the promenade benches' sitters.
  const floors = [6, 11, 16, 21, 26], perFloor = 6, count = floors.length * perFloor, crowd = pedestrians(model, count, 'q04c-residents');
  const pose = new T.Object3D(), a0 = 224 * Math.PI / 180, a1 = 316 * Math.PI / 180, at = new T.Vector3();
  model.updateMatrixWorld(true);
  const seats = floors.flatMap((_, f) => [`L${f + 1}_CHAIR_T1E${1 + f % 4}`, `L${f + 1}_CHAIR_T2W${2 + (f * 3) % 4}`].map(name => {
    const chair = model.getObjectByName(name);
    if (!chair) return undefined;
    const local = model.worldToLocal(chair.getWorldPosition(at.clone())), table = Math.sign(local.x) * 5;
    return { position: local.setY(local.y - .08), yaw: Math.atan2(table - local.x, 0) };
  }));
  const walkers = floors.flatMap((y, f) => Array.from({ length: perFloor - 2 }, (_, j) => {
    const i = f * perFloor + j;
    return { y: y + .03, r: 15 + j * .7, speed: .9 + rand(i + 900) * .45, phase: rand(i + 950) * 2 };
  }));
  seats.forEach((seat, k) => {
    if (!seat) return;
    pose.position.copy(seat.position);
    pose.rotation.set(0, seat.yaw, 0);
    crowd.set(walkers.length + k, pose);
    crowd.gait(walkers.length + k, 0, 0, 1);
  });
  const motion = (now: number) => {
    walkers.forEach(({ y, r, speed, phase }, i) => {
      const span = r * (a1 - a0), u = (now * speed / span + phase) % 2, back = u > 1, k = back ? 2 - u : u;
      const a = a0 + (a1 - a0) * k, dir = back ? -1 : 1;
      pose.position.set(r * Math.cos(a), y, -r * Math.sin(a));
      // Tangent of the walk in model x–z (Blender bearing a, z = −Y), the figure looks along its local +z.
      pose.rotation.set(0, Math.atan2(-Math.sin(a) * dir, -Math.cos(a) * dir), 0);
      crowd.set(i, pose);
      crowd.gait(i, now * speed * 6.5 + i, .45);
    });
    seats.forEach((seat, k) => crowd.social(walkers.length + k, .3 * Math.sin(now * .5 + k), 0));
    crowd.flush();
  };
  motion(0);
  return motion;
}

/** Q06-B floating civic hall (rex 2026-12-11, 「水が上がっても、中ではいつもの一日が続く」): everyday life on board, riding with the
 *  float so the tide lifts them too (children of the GLB's FLOAT node, after the bake). Model frame of build_floating_civic.py, read
 *  in three.js as (x, z_up, −y): deck walkers between the ground-floor glass (r 33.4) and the deck planters (36.4); on terraces 1–4 a
 *  few walk a short arc and a few stand at the rail looking out; behind the glass, two stand at each café table (the furniture()
 *  ring at glass − 2.2 m), on the 45° diagonals 1 m out so they clear the chairs whichever way the set turns. */
export function q06bResidents(model: T.Object3D) {
  const float = model.getObjectByName('FLOAT');
  if (!float) return undefined;
  const TIERS = [35, 31, 27, 22.5, 17], RAD = Math.PI / 180, floor = (k: number) => 4 + 4.2 * k;
  const glass = (k: number, b: number) => k === 0 ? TIERS[0] - 1.6 : TIERS[k] - (1.2 + 2 * (.5 + .5 * Math.sin((3 * b + [40, 95, 150, 210][k - 1]) * RAD)) ** 1.5);
  const local = (r: number, b: number, y: number) => new T.Vector3(r * Math.cos(b * RAD), y, -r * Math.sin(b * RAD));
  // The figure looks along its local +z: outward at bearing b is (cos b, −sin b) in x–z.
  const outward = (b: number) => Math.atan2(Math.cos(b * RAD), -Math.sin(b * RAD));
  // Walkers pace an arc and back: [terrace, radius, from, to (bearings)]. The deck keeps clear of the bridge seat (270) and pillars.
  const arcs: [number, number, number, number][] = [
    [0, 34.9, 280, 315], [0, 34.9, 285, 312], [0, 35.1, 230, 262], [0, 34.8, 200, 225], [0, 35, 320, 350], [0, 35.2, 140, 178],
    [1, 32.4, 250, 290], [1, 32.4, 300, 330], [2, 28.4, 240, 280], [2, 28.4, 290, 320], [3, 24.15, 255, 300], [4, 19.15, 265, 300],
  ];
  const watchers: [number, number][] = [[1, 262], [1, 268], [1, 318], [2, 254], [2, 300], [3, 280], [3, 286], [4, 290], [0, 296], [0, 244]];
  const tables: [number, number][] = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < 10; i++) {
    const b = i * 36 + 8 + 11 * k, r = glass(k, b) - 2.2;
    if (r < 10 || (k === 0 && Math.abs(((b - 270 + 540) % 360) - 180) < 22) || (i + k) % 5 % 3 !== 1) continue;
    tables.push([k, b]);
  }
  const still = [
    ...watchers.map(([k, b]) => { const r = k ? (TIERS[k - 1] - 1.9 + glass(k, b)) / 2 + .9 : 36; return { at: local(r, b, floor(k) + .02), yaw: outward(b) }; }),
    ...tables.flatMap(([k, b]) => {
      const centre = local(glass(k, b) - 2.2, b, floor(k) + .02);
      return [45, 225].map(d => { const a = (b + d) * RAD, at = centre.clone().add(new T.Vector3(Math.cos(a) * .7, 0, -Math.sin(a) * .7)); return { at, yaw: Math.atan2(centre.x - at.x, centre.z - at.z) }; });
    }),
  ];
  const crowd = pedestrians(float, arcs.length + still.length, 'q06b-residents'), pose = new T.Object3D();
  pose.scale.setScalar(1.05);
  still.forEach(({ at, yaw }, i) => { pose.position.copy(at); pose.rotation.set(0, yaw, 0); crowd.set(arcs.length + i, pose); crowd.gait(arcs.length + i, 0, 0); });
  const motion = (now: number) => {
    arcs.forEach(([k, r, b0, b1], i) => {
      const speed = .8 + rand(i + 610) * .4, span = r * (b1 - b0) * RAD, u = (now * speed / span + rand(i + 640) * 2) % 2, back = u > 1;
      const b = b0 + (b1 - b0) * (back ? 2 - u : u), dir = back ? -1 : 1;
      pose.position.copy(local(r, b, floor(k) + .02));
      // Tangent of increasing bearing in three's x–z is (−sin b, −cos b).
      pose.rotation.set(0, Math.atan2(-Math.sin(b * RAD) * dir, -Math.cos(b * RAD) * dir), 0);
      crowd.set(i, pose);
      crowd.gait(i, now * speed * 6.5 + i, .45);
    });
    still.forEach((_, j) => crowd.social(arcs.length + j, .35 * Math.sin(now * .6 + j * 1.7), 0));
    crowd.flush();
  };
  motion(0);
  return motion;
}

// ---- Q08 streets (fixed) ---------------------------------------------------------------------------------------------------
/** Ring street centre radius, half width, and the four spur bearings (the lot axes). */
export const Q08_STREET = { ring: 101, half: 4.2, axes: [0, Math.PI / 2, Math.PI, Math.PI * 1.5] } as const;

/** The backdrop grid the moved lot sits on (src/lotPlacement.ts q08: centre on a street node, axes on its streets): street centrelines
 * every `pitch` metres along the lot's authored x and z from its centre, and the half width of a street with its footways. */
const Q08_GRID = { pitch: URBAN_FILL.backdrop.pitch, street: 6.5 } as const;
/** True where authored-frame offset (u, v) from the lot centre lies on a backdrop street. */
const onQ08Street = (u: number, v: number) => [u, v].some((d, k) => Math.abs(d - Math.round(d / Q08_GRID.pitch[k]) * Q08_GRID.pitch[k]) < Q08_GRID.street);
/** Bearings (authored, x–z) where backdrop streets meet the ring's outer kerb: the four lot axes and each grid street crossing it. */
export function q08Junctions(r: number) {
  const out: { a: number; along: number }[] = [];
  Q08_GRID.pitch.forEach((p, k) => {
    for (let d = -Math.floor(r / p) * p; d <= r; d += p) {
      const w = Math.sqrt(r * r - d * d);
      for (const t of [-w, w]) {
        const [u, v] = k ? [t, d] : [d, t];
        if (!out.some(j => Math.abs(Math.atan2(Math.sin(j.a - Math.atan2(v, u)), Math.cos(j.a - Math.atan2(v, u)))) < .01)) out.push({ a: Math.atan2(v, u), along: k ? 0 : Math.PI / 2 });
      }
    }
  });
  return out;
}

export function q08Streets(ground: T.Object3D[]) {
  // Laid out in the authored frame and moved with the lot (2027→2127 pivot), but ground is probed where the lot now stands. The move sets
  // the ring on a node of the backdrop street grid with the lot axes on its streets (rex 2026-12-05: no road may stop short of the ring),
  // so the painted backdrop streets and the ④ boulevard (src/roadRepair.ts BACKDROP_RUNS) all run up to the ring's outer kerb.
  const { x: cx, z: cz } = LOTS['south-cycle'], { ring, half, axes } = Q08_STREET, drop = dropper(ground, .05);
  const y = (x: number, z: number) => drop(...movePoint('q08', x, z));
  const root = new T.Group(), trees: Tree[] = [], people: [T.Vector3, number][] = [];
  // Ground under the whole ring, both kerbs, so no arc of it sinks into a rise of the new site.
  const yRing = Math.max(...Array.from({ length: 72 }, (_, i) => i / 72 * Math.PI * 2).flatMap(a => [ring - half, ring + half].map(r => y(cx + Math.cos(a) * r, cz + Math.sin(a) * r)))) + .04;
  ringRoad(root, cx, cz, yRing, ring, half, true);
  // Inside the ring one round lawn (rex 2026-12-05): the moved lot stands on the backdrop city grid, whose park blocks and streets the
  // plaza and ring cut into hard wedges. The lawn runs from under each option's plaza out to the inner kerb, a few centimetres over the
  // ground it covers, and four paved paths cross it on the lot axes from the plaza gates to the zebras.
  const lawn = new T.RingGeometry(.5, ring - half - .4, 160, 24).rotateX(-Math.PI / 2), lp = lawn.attributes.position, luv = lawn.attributes.uv;
  for (let i = 0; i < lp.count; i++) {
    const x = cx + lp.getX(i), z = cz + lp.getZ(i);
    lp.setY(i, Math.max(y(x, z) + .03, yRing - .03)); luv.setXY(i, x / 32, z / 32);
  }
  lawn.computeVertexNormals();
  const lawnMesh = new T.Mesh(lawn, cityLawn); lawnMesh.position.set(cx, 0, cz); lawnMesh.receiveShadow = true; root.add(lawnMesh);
  for (const a of axes) {
    const from = 70, to = ring - half - .3, at = (from + to) / 2;
    box(place(root, cx + Math.cos(a) * at, yRing, cz + Math.sin(a) * at, Math.atan2(Math.cos(a), Math.sin(a))), [5, .08, to - from], [0, 0, 0], kerbStone, .01);
  }
  // A zebra where each street meets the ring, across that street. (The stripes over the ring itself belong to each option's surroundings, src/q08Ring.ts.)
  const zebra = (x: number, z: number, along: number) => {
    const zeb = place(root, x, yRing + .03, z, Math.atan2(Math.cos(along), Math.sin(along)) + Math.PI / 2);
    for (let k = -3; k <= 3; k++) box(zeb, [.55, .02, 2.8], [k * 1.15, 0, 0], paint, 0);
  };
  for (const { a, along } of q08Junctions(ring + half + 2.5)) zebra(cx + Math.cos(a) * (ring + half + 2.5), cz + Math.sin(a) * (ring + half + 2.5), along);
  const crossers: { c: number; s: number; n: number }[] = [];
  axes.forEach((a, n) => {
    const c = Math.cos(a), s = Math.sin(a), yaw = Math.atan2(c, s);
    // Lamps flank each axis street.
    for (const d of [ring + 8, ring + 22]) for (const side of [-1, 1]) {
      const px = cx + c * d - s * side * (half + 2.6), pz = cz + s * d + c * side * (half + 2.6);
      streetLamp(place(root, px, y(px, pz), pz, yaw + (side > 0 ? Math.PI : 0) + Math.PI / 2));
    }
    crossers.push({ c, s, n });
  });
  // Lamps round the outer kerb, a bus shelter on the camera (north-east) side, street trees inside and outside the ring.
  for (let i = 0; i < 28; i++) {
    const a = (i + .5) / 28 * Math.PI * 2;
    const r = ring + half + 1.4, px = cx + Math.cos(a) * r, pz = cz + Math.sin(a) * r;
    if (onQ08Street(px - cx, pz - cz)) continue;
    streetLamp(place(root, px, yRing, pz, -a + Math.PI));
  }
  // Shuttles drive the outer lane.
  const stopA = -Math.PI / 4, sr = ring + half + 3.2, buses = stoppingShuttles(cx, cz, yRing, ring + 1.6, stopA, 4), fleet = buses.fleet;
  shelter(place(root, cx + Math.cos(stopA) * sr, yRing, cz + Math.sin(stopA) * sr, Math.atan2(-Math.cos(stopA), -Math.sin(stopA))), '資源循環広場前');
  // Riders wait between the shelter and the kerb and board each bus at its door (bus side 1.25 m off its lane, ring + 1.6).
  const riders: [T.Vector3, number][] = [];
  for (let k = 0; k < 4; k++) {
    const a = stopA + (k - 1.5) * .025, r = sr - 1.4;
    riders.push([new T.Vector3(cx + Math.cos(a) * r, yRing, cz + Math.sin(a) * r), Math.atan2(-Math.cos(a), -Math.sin(a))]);
  }
  const arrive = new T.Vector3(-Math.sin(stopA), 0, Math.cos(stopA)).multiplyScalar(-7);
  const stop = new T.Group(); stop.name = 'q08-stop';
  stopRiders(stop, riders, sr - 1.4 - (ring + 1.6 + 1.25), arrive, buses.at, buses.period);
  let k = 0;
  for (const radius of [ring - half - 3.5, ring + half + 5.5]) {
    const count = Math.floor(2 * Math.PI * radius / 10);
    for (let i = 0; i < count; i++, k++) {
      const a = (i + .5) / count * Math.PI * 2;
      const px = cx + Math.cos(a) * radius, pz = cz + Math.sin(a) * radius;
      if (axes.some(q => Math.abs(Math.atan2(Math.sin(a - q), Math.cos(a - q))) < 12 / radius) || (radius > ring && onQ08Street(px - cx, pz - cz)) ||
        Math.abs(Math.atan2(Math.sin(a - stopA), Math.cos(a - stopA))) < 7 / radius) continue;
      trees.push({ position: [px, -pz, yRing], scale: .75 * (.85 + rand(k) * .3), type: 'broadleaf' });
    }
  }
  return finish(root, trees, people, 'q08-streets', 7000).add(zebraCrossers(cx, cz, yRing + .03, ring + half + 2.5, crossers),fleet, stop, ringCyclists(cx, cz, yRing + .01, ring + half - .85));
}

/** Living-city movers round 2 (rex 2026-12-06: people cross streets): at each axis street's zebra, `d` m out from the ring centre, a
 *  party of one to three waits at the kerb looking both ways, crosses the 8 m carriageway on the zebra (1.2–1.4 m/s), walks on along
 *  the far footway away from the ring, stops a while, comes back, waits and crosses home. Each axis keeps its own rhythm. City clock. */
const ZEBRA_KERB = 5.3, ZEBRA_ON = 7;
function zebraCrossers(cx: number, cz: number, y: number, d: number, axes: { c: number; s: number; n: number }[]) {
  const group = new T.Group(); group.name = 'q08-zebra';
  const party = axes.map(({ n }) => 1 + Math.floor(rand(n * 9 + 900) * 3)), total = party.reduce((a, b) => a + b, 0);
  const crowd = pedestrians(group, total, 'q08-crossers'), pose = new T.Object3D();
  const motion = (now: number) => {
    let i = 0;
    axes.forEach(({ c, s, n }, k) => {
      // Across the street is (−s, c); along it, away from the ring, is (c, s).
      const speed = 1.2 + .2 * rand(n + 910), cross = 2 * ZEBRA_KERB / speed, walk = ZEBRA_ON / speed, wait = 4 + 5 * rand(n + 920), stay = 6 + 8 * rand(n + 930);
      const half = wait + cross + walk + stay + walk, cycle = 2 * half, t0 = T.MathUtils.euclideanModulo(now + cycle * rand(n + 940), cycle);
      const home = t0 < half ? 1 : -1, t = t0 < half ? t0 : t0 - half;
      for (let m = 0; m < party[k]; m++, i++) {
        // `D` m out along the axis street, `A` m across it (+ is (−s, c)); members a step apart along the zebra, the later ones 0.35 s behind.
        const u = Math.max(0, t - m * .35), D0 = d + (m - (party[k] - 1) / 2) * .75, toFar = Math.atan2(home * s, -home * c), toHome = Math.atan2(-home * s, home * c);
        let D = D0, A = home * ZEBRA_KERB, face = toFar, walking = false, look = 0;
        if (u < wait) look = .8 * Math.sin(u * 1.6 + m); // both ways before stepping out
        else if (u < wait + cross) { A = home * (ZEBRA_KERB - (u - wait) * speed); walking = true; }
        else if (u < wait + cross + walk) { A = -A; D = D0 + (u - wait - cross) * speed; face = Math.atan2(c, s); walking = true; }
        else if (u < wait + cross + walk + stay) { A = -A; D = D0 + ZEBRA_ON; face = toHome; look = .6 * Math.sin(now * .5 + m); }
        else { const back = (u - wait - cross - walk - stay) * speed; A = -A; D = D0 + Math.max(0, ZEBRA_ON - back); walking = back < ZEBRA_ON; face = walking ? Math.atan2(-c, -s) : toHome; }
        pose.position.set(cx + c * D - s * A, y, cz + s * D + c * A); pose.rotation.set(0, face, 0); pose.scale.setScalar(1.05); crowd.set(i, pose);
        crowd.gait(i, walking ? now * speed * 5.6 + i : 0, walking ? .45 : 0); crowd.social(i, look, 0);
      }
    });
    crowd.flush();
  };
  motion(0); addRotationMotion(group, motion);
  return group;
}

/** Living-city P2-7: riders on the Q08 ring's cycle lane (radius `lane`), the shuttles' way round, at 3.8–5.4 m/s on their own
 *  gaps; each sits on a light city bike (two wheels, frame, bar), thighs half raised and legs turning with the wheels. City clock. */
function ringCyclists(cx: number, cz: number, y: number, lane: number) {
  const count = 7, group = new T.Group(); group.name = 'q08-cyclists';
  const frame = new T.MeshStandardMaterial({ color: '#2f3a40', roughness: .5, metalness: .4 });
  const wheel = (z: number) => new T.TorusGeometry(.33, .03, 5, 18).rotateY(Math.PI / 2).translate(0, .34, z);
  const bar = (size: [number, number, number], at: [number, number, number], tilt = 0) => new T.BoxGeometry(...size).rotateX(tilt).translate(...at);
  const geometry = mergeGeometries([wheel(.52), wheel(-.52), bar([.05, .05, 1.04], [0, .5, 0], -.12), bar([.04, .5, .04], [0, .6, -.22], .25),
    bar([.04, .55, .04], [0, .66, .44], -.2), bar([.5, .03, .03], [0, .95, .38]), bar([.14, .04, .24], [0, .87, -.3])].map(g => g.index ? g.toNonIndexed() : g));
  const bikes = new T.InstancedMesh(geometry, frame, count); bikes.name = 'q08-cycles'; bikes.instanceMatrix.setUsage(T.DynamicDrawUsage); group.add(bikes);
  const riders = pedestrians(group, count, 'q08-cyclist-riders'), pose = new T.Object3D(), rider = new T.Object3D();
  // Living-city movers round 2 (rex 2026-12-06): riders drift faster and slower on their own rhythm, and one closing on a slower rider
  // swings out a metre toward the ring's centre to pass and back in after, instead of riding through them.
  const speeds = Array.from({ length: count }, (_, i) => 3.8 + 1.6 * rand(i + 820)), starts = Array.from({ length: count }, (_, i) => (i + .5 * rand(i + 840)) / count * Math.PI * 2);
  const surge = Array.from({ length: count }, (_, i) => [2 * Math.PI / (20 + 25 * rand(i + 860)), 6.28 * rand(i + 880)]);
  const along = (i: number, t: number) => starts[i] * lane + speeds[i] * t + 6 * Math.sin(t * surge[i][0] + surge[i][1]);
  const pace = (i: number, t: number) => speeds[i] + 6 * surge[i][0] * Math.cos(t * surge[i][0] + surge[i][1]);
  const motion = (now: number) => {
    const at = speeds.map((_, i) => along(i, now)), wrap = 2 * Math.PI * lane;
    for (let i = 0; i < count; i++) {
      // Out while within 6 m behind to 4 m ahead of a slower rider, eased so the swing takes ~2 s.
      let out = 0;
      for (let j = 0; j < count; j++) {
        if (j === i || pace(j, now) >= pace(i, now)) continue;
        const d = ((at[i] - at[j]) % wrap + wrap * 1.5) % wrap - wrap / 2;
        out = Math.max(out, 1 - T.MathUtils.smoothstep(d < 0 ? -d : d * 1.5, 3, 6));
      }
      const r = lane - out, a = at[i] / lane, yaw = Math.atan2(-Math.sin(a), Math.cos(a));
      pose.position.set(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r); pose.rotation.set(0, yaw, 0); pose.updateMatrix(); bikes.setMatrixAt(i, pose.matrix);
      rider.position.copy(pose.position).add(new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)).multiplyScalar(-.18)); rider.position.y = y + .34;
      rider.rotation.set(.12, yaw, 0); riders.set(i, rider); riders.gait(i, at[i] / .34, .7, .55); riders.social(i, 0, 0);
    }
    bikes.instanceMatrix.needsUpdate = true; riders.flush();
  };
  motion(0); addRotationMotion(group, motion);
  return group;
}

// ---- Q07 forecourt (fixed) -------------------------------------------------------------------------------------------------

export function q07Forecourt() {
  const { yaw: siteYaw } = POD_TOWER, root = new T.Group(), trees: Tree[] = [], people: [T.Vector3, number][] = [];
  const at = (u: number, v: number, top = q07Level(u, v) + .01) => { const [x, , z] = podTowerAt(u, 0, v); return new T.Vector3(x, top, z); };
  const put = (u: number, v: number, turn = 0) => { const p = at(u, v); return place(root, p.x, p.y, p.z, siteYaw + turn); };
  let k = 100;
  // Avenue trees round the platform in their pits (src/q07Ground.ts), open on the footway link.
  // plantCanopy drops ground trees on the district's old swale lines, so they are listed far out and high up and the grove is set back (as in src/q08bYard.ts).
  const grove = new T.Group(); grove.name = 'q07-pit-trees'; grove.position.set(5000, -10, 0);
  plantCanopy(grove, { instances: Q07_PITS.map(([u, v]) => { const p = at(u, v); return { position: [p.x - 5000, -p.z, p.y + 10], scale: .65 * (.85 + rand(k++) * .3), type: 'broadleaf' }; }), seedOffset: 7200, allowOutsideDistrict: true });
  // Bikes and chargers at the corners; what stands on the rest of the stone is each building's own (src/q07Courts.ts).
  for (const u of [24, 25.3, 26.6, 27.9]) box(put(u, 25.6), [.08, .8, 1.6], [0, .4, 0], dark, .02);
  for (const u of [-27.5, -25.8, -24.1]) chargingPost(put(u, 25.8, Math.PI));
  // Back band: a delivery pad.
  dronePad(put(0, -23.6));
  // Shuttle stop where the link meets the boulevard footway.
  shelter(put(7.5, 35, Math.PI), 'オフィス街');
  const workers: [number, number, number][] = [[26.5, 24, 1.6], [-25, 24.2, -.6], [-2.2, -19.6, .4], [7.4, 33.8, 0], [8.6, 33.6, .3]];
  for (const [u, v, turn] of workers) people.push([at(u, v), siteYaw + turn]);
  finish(root, trees, people, 'q07-forecourt', 7240, (x, z) => inQ07Bed(...q07Local(x, z))).add(grove);
  return root;
}

// ---- Q06-C island (C only) -------------------------------------------------------------------------------------------------
/** Built in the vortex model's own frame (origin at the island centre). */
export function q06cIsland(model: T.Object3D) {
  const y = dropper([model], .1), root = new T.Group(), people: [T.Vector3, number][] = [];
  model.updateMatrixWorld(true);
  const local = (x: number, z: number) => { const w = model.localToWorld(new T.Vector3(x, 0, z)); return y(w.x, w.z) - model.position.y; };
  for (const [ax, az] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) for (let d = 70; d <= 132; d += 15) for (const side of [-1, 1]) {
    const x = ax * d + az * side * 7.5, z = az * d - ax * side * 7.5;
    streetLamp(place(root, x, local(x, z), z, Math.atan2(-az * side, ax * side)));
    if (d % 30 === 10) bench(place(root, x + az * side * 1.5, local(x, z), z - ax * side * 1.5, Math.atan2(az * -side, -ax * -side)));
  }
  // Railed sea wall round the island edge.
  for (let i = 0; i < 180; i++) {
    const a = i / 180 * Math.PI * 2, x = Math.cos(a) * 138.5, z = Math.sin(a) * 138.5;
    if (Math.abs(z) < 4 || Math.abs(x) < 4) continue;
    box(place(root, x, local(x, z), z, -a), [.1, 1.1, .1], [0, .55, 0], trim, .02);
    box(place(root, x, local(x, z), z, -a), [.08, .08, 4.9], [0, 1.08, 0], trim, .02);
  }
  for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = ax * 126 + az * 10, z = az * 126 - ax * 10;
    shelter(place(root, x, local(x, z), z, Math.atan2(-az, ax) + Math.PI / 2), '渦の発電所前');
  }
  // Two shuttle rings (round the podium and inside the sea wall), with shuttles, as the target's island district.
  const ringY = (r: number) => Math.max(...[0, 1, 2, 3].map(q => local(Math.cos(q * Math.PI / 2 + .4) * r, Math.sin(q * Math.PI / 2 + .4) * r))) + .05;
  const fleets: T.Group[] = [];
  for (const [r, buses] of [[70, [.5, 2.4, 4.3]], [123, [1.1, 3, 5.2]]] as const) {
    const ry = ringY(r);
    ringRoad(root, 0, 0, ry, r, 4);
    fleets.push(shuttleLoop(0, 0, ry, r + 1.6, buses));
  }
  // Market stalls and picnic groups on the four lawns.
  for (let q = 0; q < 4; q++) for (let n = 0; n < 3; n++) {
    const a = q * Math.PI / 2 + Math.PI / 4 + (n - 1) * .2, r = 92 + n * 5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    stall(place(root, x, local(x, z), z, -a - Math.PI / 2), q * 3 + n);
    for (let p = 0; p < 4; p++) {
      const pa = a + (rand(q * 40 + n * 7 + p) - .5) * .12, pr = r + 4 + rand(q * 30 + p) * 8, px = Math.cos(pa) * pr, pz = Math.sin(pa) * pr;
      people.push([new T.Vector3(px, local(px, pz), pz), rand(q + n + p * 3) * Math.PI * 2]);
    }
  }
  for (let i = 0; i < 18; i++) {
    const axis = i % 4, d = 75 + rand(i) * 55, off = (rand(i + 9) - .5) * 9;
    const [ax, az] = [[1, 0], [0, 1], [-1, 0], [0, -1]][axis], x = ax * d + az * off, z = az * d - ax * off;
    people.push([new T.Vector3(x, local(x, z), z), rand(i + 30) * Math.PI * 2]);
  }
  // Ferry pier on the island's south-east shore (towards the headline camera, clear of the shore bridge on the east axis): a
  // 17 m deck on piles, a shelter at its root and a moored ferry that rides the swell.
  const centre = model.getWorldPosition(new T.Vector3()), bearing = .3;
  const tip = model.worldToLocal(centre.clone().add(new T.Vector3(Math.cos(bearing), 0, Math.sin(bearing)).multiplyScalar(140)));
  const out = Math.atan2(tip.x, tip.z), water = -.7 - model.position.y + .1, deckY = water + 1.3;
  const pier = place(root, tip.x, 0, tip.z, out);
  box(pier, [4, .35, 18], [0, deckY, 8.5], kerbStone, .06);
  for (const side of [-1.9, 1.9]) {
    box(pier, [.1, .9, 18], [side, deckY + .6, 8.5], trim, .02);
    for (let d = 1; d < 18; d += 4) box(pier, [.45, 3, .45], [side, deckY - 1.6, d], kerbStone, .05);
  }
  shelter(place(pier, 0, local(tip.x, tip.z), -3, Math.PI), '渦の島  フェリー');
  // The ferry stays out of the static batch: its own group on the same frame, added after `finish`.
  const mooring = new T.Group(); mooring.position.copy(pier.position); mooring.rotation.copy(pier.rotation);
  const ferry = place(mooring, 5.6, water, 11, 0);
  const hull = new T.Group(); ferry.add(hull);
  box(hull, [4.6, 1.6, 15], [0, .5, 0], busBody, .6);
  box(hull, [4.7, .35, 15.1], [0, .55, 0], busGlass, .1);
  box(hull, [3.6, 1.8, 7], [0, 2.2, -1], busBody, .4);
  box(hull, [3.7, .8, 6.6], [0, 2.4, -1], busGlass, .2);
  box(hull, [1.2, .1, 2.4], [0, 3.15, -1], charge, .04);
  root.updateMatrixWorld(true); // root is not parented yet, so this is the model's own frame
  for (let i = 0; i < 6; i++) people.push([pier.localToWorld(new T.Vector3((rand(i + 300) - .5) * 2.6, deckY + .18, 4 + i * 2.2)), rand(i + 310) * 6.3]);
  addRotationMotion(ferry, now => { hull.position.y = .12 * Math.sin(now * 1.1); hull.rotation.z = .015 * Math.sin(now * .8); });
  return finish(root, [], people, 'q06c-island-life', 7600).add(...fleets, mooring);
}

// ---- Backdrop runs (living-city R1) ---------------------------------------------------------------------------------------
/** The streets ④ runs on as beyond the district (src/roadRepair.ts BACKDROP_RUNS) were bare grey slabs: they take the Q08 street kit
 *  that they lead into, a dark carriageway with white edge and lane lines, kerbs at the footway step, lamps every 30 m on both kerbs
 *  and street trees in pits between them; a turning circle gets its kerb ring and a centre island of trees. World frame (not moved). */
export function backdropRunStreets() {
  const root = new T.Group(), trees: Tree[] = [];
  BACKDROP_RUNS.forEach(([[x0, z0], [ux, uz], length, half, footway, circle], n) => {
    const at = (along: number, across: number) => [x0 + ux * along - uz * across, z0 + uz * along + ux * across] as const, yaw = Math.atan2(ux, uz);
    const strip = (along: number, across: number, la: number, lb: number, h: number, y: number, m: T.Material) => { const [x, z] = at(along, across); box(place(root, x, y, z, yaw), [lb, h, la], [0, h / 2, 0], m, 0); };
    // The short link onto the farm walk (half width ≤ 6) meets a footpath, not a road: it is paved as a walk, without lines.
    const walk = half <= 6;
    strip(length / 2, 0, length, 2 * half, .002, .02, walk ? kerbStone : road);
    for (const e of [-1, 1]) {
      if (!walk) strip(length / 2, e * (half - .45), length, .16, .002, .025, paint); // edge line
      strip(length / 2, e * (half + .1), length, .22, .13, .02, kerbStone); // kerb at the footway step
    }
    if (!walk) for (let d = 4; d < length - 4; d += 9) for (const o of [-half / 2, half / 2]) strip(d, o, 3.2, .14, .002, .025, paint);
    if (half > 6) for (const o of [-.15, .15]) strip(length / 2, o, length - 8, .12, .002, .025, paint); // double centre line between the two carriageways
    for (let d = 10, i = 0; d < length - 6; d += 15, i++) for (const side of [-1, 1]) {
      if (i % 2 === 0) { const [x, z] = at(d, side * (half + .55)); streetLamp(place(root, x, .14, z, Math.atan2(side * ux, side * uz))); }
      else { const [x, z] = at(d, side * (half + footway - 1.1)); box(place(root, x, .14, z), [1.6, .03, 1.6], [0, .015, 0], soil, 0); trees.push({ position: [x, -z, .15], scale: .5 + rand(n * 97 + i * 3 + side) * .12, type: 'broadleaf' }); }
    }
    if (!walk && !circle && n === 1) runGardens(root, trees, at, [ux, uz], length, half + footway, strip);
    if (!circle) return;
    const [cx, cz] = at(length, 0), r = half + footway + 3 - footway;
    const kerb = new T.Mesh(new T.TorusGeometry(r + .1, .18, 4, 64), kerbStone); kerb.rotation.x = Math.PI / 2; kerb.position.set(cx, .1, cz); root.add(kerb);
    const disc = new T.Mesh(new T.CircleGeometry(r, 48).rotateX(-Math.PI / 2), road); disc.position.set(cx, .05, cz); disc.receiveShadow = true; root.add(disc); // over the run's own grey disc
    const island = new T.Mesh(new T.CylinderGeometry(r - 7.5, r - 7.3, .2, 40), kerbStone); island.position.set(cx, .15, cz); root.add(island);
    const bed = new T.Mesh(new T.CylinderGeometry(r - 8, r - 8, .04, 40), soil); bed.position.set(cx, .27, cz); root.add(bed);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, q = k ? (r - 8) * .55 : 0; trees.push({ position: [cx + Math.cos(a) * q, -(cz + Math.sin(a) * q), .29], scale: .55, type: 'broadleaf' }); }
  });
  return finish(root, trees, [], 'backdrop-run-streets', 7700).add(backdropRunTraffic());
}

/** Road audit D (rex 2026-12-09, target road-fix-b/gen/pin7-1.jpg): the south-west run, now running on to the next street, is lined with
 *  raised lawn beds and trees past its footways, small basins between them, and zebras where it meets the streets at both ends. */
function runGardens(root: T.Object3D, trees: Tree[], at: (along: number, across: number) => readonly [number, number], [ux, uz]: readonly [number, number], length: number,
  edge: number, strip: (along: number, across: number, la: number, lb: number, h: number, y: number, m: T.Material) => void) {
  const g = new T.Group(), [x0, z0] = at(0, 0); g.position.set(x0, .02, z0); g.rotation.y = Math.atan2(-uz, ux); g.name = 'run-gardens'; root.add(g);
  const rings: [number, number][][] = [];
  for (const side of [-1, 1]) for (const [a, b] of [[8, 34], [44, 68], [78, length - 8]]) {
    const near = side * (edge + 1), far = side * (edge + 7);
    rings.push([[a, near], [b, near], [b - 3, far], [a + 3, far]]);
    for (let d = a + 4, k = 0; d < b - 2; d += 7, k++) { const [x, z] = at(d, side * (edge + 4 + (k % 2 ? 1 : -1))); trees.push({ position: [x, -z, .34], scale: .5 + rand(d + side) * .15, type: 'broadleaf' }); }
  }
  raisedBeds(g, rings);
  for (const side of [-1, 1]) for (const d of [39, 73]) { const f = new T.Group(); f.position.set(d, 0, side * (edge + 4)); g.add(f); fountain(f, 1.6, false); }
  for (const along of [2.5, length - 2.5]) for (let w = -edge + 3.6; w <= edge - 3.6; w += 1.5) strip(along, w, 3, .7, .002, .026, paint);
}

/** Living-city P2-5, round 2 (rex 2026-12-06: keep to lanes, no conveyor). Pods on the backdrop runs' carriageways (the runs with lanes;
 *  the farm-walk link is a walk). Each 18 m carriageway has two 4.5 m lanes each way, centres 2.25 and 6.75 m off the double centre
 *  line (the painted dashes sit at 4.5 m, between them). Japan keeps left: pods cruise in the kerb lane and pull out to the inner lane
 *  only to pass a slower one (src/laneTraffic.ts). The east run's two ways of travel fade out where it meets the Q08 ring and fade in
 *  coming back; on the south-west run both lanes funnel into the turning circle's single lane, go clockwise round it at ≤ 4.5 m/s
 *  (island on their right) and fan out again coming back. Each loop runs 40 m out of sight. City clock. */
const KERB_LANE = 6.75, LANE_STEP = 4.5, OUT_OF_SIGHT = 40, CIRCLE_R = 8.5, CIRCLE_SPEED = 4.5, FAN = 16;
export type RunLoop = { span: number; visible: number; place: (s: number, lat: number, out: T.Vector3) => number;
  limit?: (s: number) => number; merged?: (s: number) => boolean; stops?: number[] };
/** Lane coordinates of the kerb-side door (1.1 m out from the kerb lane's centre) and the footway's middle, for the east run's stops. */
const DOOR_LAT = -1.1 / LANE_STEP, FOOTWAY_LAT = -(9 + 1.6 - KERB_LANE) / LANE_STEP;
export function backdropRunLoops(): RunLoop[] {
  const loops: RunLoop[] = [];
  for (const [[x0, z0], [ux, uz], length, half, , circle] of BACKDROP_RUNS) {
    if (half <= 6) continue;
    const at = (along: number, across: number, out: T.Vector3) => out.set(x0 + ux * along - uz * across, .1, z0 + uz * along + ux * across);
    const across = (side: number, lat: number) => side * (KERB_LANE - LANE_STEP * lat);
    const fade = (d: number, end: number) => T.MathUtils.clamp(d / 12, 0, 1) * T.MathUtils.clamp((end - d) / 12, 0, 1);
    if (!circle) {
      // Outbound left of the axis (across −), inbound right of it.
      // A kerbside stop each way, 150 m out (outbound) and 120 m back from the ring (inbound), in view of the hero frame's right edge.
      for (const side of [-1, 1]) loops.push({ span: length + OUT_OF_SIGHT, visible: length, stops: length > 270 ? [side < 0 ? 150 : length - 120] : undefined,
        place: (s, lat, out) => { at(side < 0 ? s : length - s, across(side, lat), out); return s > length ? 0 : fade(s, length); } });
      continue;
    }
    // Out along the run to the circle's entry, clockwise round 300° of it, back along the run.
    const f0 = -150 * Math.PI / 180, entry = length + CIRCLE_R * Math.cos(f0), entryAcross = CIRCLE_R * Math.sin(f0);
    const arc = CIRCLE_R * 300 * Math.PI / 180, back = entry + arc, visible = back + entry;
    const blend = (lane: number, edge: number, u: number) => lane + (edge - lane) * T.MathUtils.smoothstep(u, 0, 1);
    loops.push({ span: visible + OUT_OF_SIGHT, visible,
      place: (s, lat, out) => {
        if (s < entry) at(s, blend(across(-1, lat), entryAcross, 1 - (entry - s) / FAN), out);
        else if (s < back) { const f = f0 + (s - entry) / CIRCLE_R; at(length + CIRCLE_R * Math.cos(f), CIRCLE_R * Math.sin(f), out); }
        else if (s < visible) at(entry - (s - back), blend(across(1, lat), -entryAcross, 1 - (s - back) / FAN), out);
        else return 0;
        return fade(s, visible);
      },
      limit: s => s > entry && s < back ? CIRCLE_SPEED : 20,
      merged: s => s > entry - FAN - 6 && s < back + FAN });
  }
  return loops;
}
export const runFlow = (loop: RunLoop, k: number) => laneFlow({ span: loop.span, count: Math.round(loop.span / 34), seed: 500 + 37 * k,
  speed: [6.5, 10], lanes: 2, limit: loop.limit, merged: loop.merged, stops: loop.stops, stopShare: .35 });
function backdropRunTraffic() {
  const flows = backdropRunLoops().map((loop, k) => ({ loop, flow: runFlow(loop, k) }));
  const group = new T.Group(); group.name = 'backdrop-run-traffic';
  const total = flows.reduce((n, f) => n + f.flow.cars.length, 0), pods = familyPodFleet(group, total, 'backdrop-run-pods');
  // One rider per pod: whenever a pod stands at a stop, someone gets out (three times in five) and walks off along the footway, or
  // someone walks up the footway and gets in. They use the pod (BUILDING_STORIES rule 7), nothing more.
  const riders = pedestrians(group, total, 'backdrop-run-riders'), walker = new T.Object3D(), q = new T.Vector3(), r = new T.Vector3();
  const pose = new T.Object3D(), p = new T.Vector3(), ahead = new T.Vector3(), last = Array.from({ length: total }, () => new T.Vector3(NaN, 0, 0)), yaw = new Float32Array(total);
  const motion = (now: number) => {
    let i = 0;
    for (const { loop, flow } of flows) for (const car of flow.step(now)) {
      const shown = loop.place(car.s, car.lat, p);
      // Heading from the ground actually covered since last frame (a lane change turns the pod); first frame: along the lane.
      if (p.distanceToSquared(last[i]) > .0025 && last[i].distanceToSquared(p) < 25) yaw[i] = Math.atan2(p.x - last[i].x, p.z - last[i].z);
      else if (!(last[i].distanceToSquared(p) < 25)) { loop.place((car.s + .5) % loop.span, car.lat, ahead); yaw[i] = Math.atan2(ahead.x - p.x, ahead.z - p.z); }
      last[i].copy(p);
      pose.position.copy(p); pose.rotation.set(0, yaw[i], 0); pose.scale.setScalar(shown); pods.set(i, pose);
      let seen = 0, stride = 0;
      if (car.stop >= 0 && car.stopped > 0) {
        const t = car.stopped, out = rand(i * 7 + Math.floor(car.s)) < .6, walk = (FOOTWAY_LAT - DOOR_LAT) * -LANE_STEP / 1.2;
        // Out: door → footway (`walk` s) → on along the footway, fading over the last 1.5 s. In: the reverse, fading in.
        const u = out ? t - 1.2 : car.dwell - 1.5 - t;
        if (u > 0) {
          const lat = DOOR_LAT + (FOOTWAY_LAT - DOOR_LAT) * Math.min(1, u / walk), on = Math.max(0, u - walk) * 1.2;
          loop.place(car.s + on, lat, q); loop.place(car.s + on + (u > walk ? .5 : 0), u > walk ? lat : DOOR_LAT, r);
          const toward = u > walk ? Math.atan2(r.x - q.x, r.z - q.z) : Math.atan2(q.x - r.x, q.z - r.z);
          walker.position.copy(q); walker.rotation.set(0, out ? toward : toward + Math.PI, 0);
          seen = Math.min(1, u / .4, out ? (car.dwell - t) / 1.5 : t / 1.5) * shown; stride = u * 1.2 * 5.6;
        }
      }
      walker.scale.setScalar(1.05 * Math.max(0, seen)); riders.set(i, walker); riders.gait(i, stride + i, seen > 0 ? .45 : 0); riders.social(i, 0, 0);
      i++;
    }
    pods.flush(); riders.flush();
  };
  motion(0); addRotationMotion(group, motion);
  return group;
}

/** Fixed surroundings, once the district ground has loaded. */
export function plantSiteSurrounds(scene: T.Object3D) {
  const ground: T.Object3D[] = [];
  scene.traverse(object => { if (object instanceof T.Mesh && /^TERRAIN/.test(object.name)) ground.push(object); });
  // The Q08 streets are laid out round the authored lot and move with it (2027→2127 pivot, src/lotPlacement.ts).
  scene.add(moveToLot(q08Streets(ground), 'q08'), q07Forecourt(), q04Court(dropper(ground)), backdropRunStreets());
}
