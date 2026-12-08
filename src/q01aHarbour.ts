// Q01-A sky-port tower's harbour apron (surroundings-27, 2026-12-08; target and prompt: artifacts/surroundings-27). The quay used to end in
// a railed square corner across the shore walk. Now its land end is one paved slope, cut along the shore: it starts on the waterfront
// promenade, crosses the water slit, the revetment and the tidal walk, and rises at 1:14.5 to the station paving, so the way from the
// promenade to the tower door has no step, wall or rail in it. Its paving courses run parallel to the shore.
// The one future idea is mobility: three pod berths lie flush in the paving and people step straight into a sky pod from the pavement,
// behind a low curved glass wind screen. The pods are the tower's own (cloned from its GLB).
// World metres at the pivot site (measured 2026-12-08); the group undoes the lot's move, which `moveToLot` then applies.
import * as T from 'three';
import { bake, box, paint, trail, trim } from './cityRig.ts';
import { drapedPolygon, offsetPath, resample, ribbon, sector, skirt, type P2 } from './drapedGround.ts';
import { northShore, Q01_QUAY } from './layout.ts';
import { lotMatrix } from './lotPlacement.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { pedestrians } from './mobility.ts';
import { addRotationMotion, keyed } from './rotationMotion.ts';
import { routeWalkers, type Route } from './routeWalkers.ts';

const TOP = Q01_QUAY.y, BOTTOM = -3;
const shore = northShore.filter(([x]) => x < -400);
/** Metres seaward of the shore line (the revetment's sea edge); negative inland. */
export function shoreOffset(x: number, z: number) {
  let best = Infinity, side = 1;
  for (let i = 1; i < shore.length; i++) {
    const [a, b] = [shore[i - 1], shore[i]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    const u = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l ** 2)), d = Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
    if (d < best) { best = d; side = (-(x - a[0]) * dz + (z - a[1]) * dx) / l < 0 ? -1 : 1; }
  }
  return best * side;
}
/** The apron's section by shore offset: the promenade (−0.19 m) at −11 m, level over the revetment (0.12) and the walk's lit rim (0.11),
 *  then the slope up to the station paving. */
const SECTION = [[-11, -.17], [-5.2, .15], [6, .15], [30, TOP]] as const;
export function q01aGround(x: number, z: number) {
  const s = shoreOffset(x, z);
  if (s <= SECTION[0][0]) return SECTION[0][1];
  for (let i = 1; i < SECTION.length; i++) if (s < SECTION[i][0]) {
    const [[a, ya], [b, yb]] = [SECTION[i - 1], SECTION[i]];
    return ya + (yb - ya) * (s - a) / (b - a);
  }
  return TOP;
}
/** The apron meets the shore between these two points of the shore line. */
const EAST: P2 = [-414, -29.5], WEST: P2 = [-445.5, -9.77];
const line: P2[] = [EAST, shore[1], shore[2], WEST];
export const along = (d: number) => offsetPath(line, -d); // + seaward (the line runs east to west)
const [eastRim, westRim] = [along(6)[0], along(6)[3]];
/** A smooth line through `points`. */
const curve = (points: readonly P2[], n = 28): P2[] => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getPoints(n).map(p => [p.x, p.z]);
/** Both sides sweep onto the shore walk, so the shore and not a square corner ends the quay: the east side flares along the walk, the
 *  west corner is rounded and steps down to the water. */
const EAST_SWEEP = curve([[-415, -58], [-414.2, -50.5], [-411.2, -43.6], [-405.8, -38.2]]);
const WEST_SWEEP = resample(curve([westRim, [-456.5, -18.6], [-464.5, -22.6], [-471.4, -27.2], [-475, -35]], 40), .8);
/** The apron's outline: sea end, east side, along the promenade, west side. */
export const Q01A_OUTLINE: P2[] = [[-475, -110], [-415, -110], ...EAST_SWEEP, eastRim, ...along(-11), ...WEST_SWEEP];
/** The sea steps outside WEST_SWEEP: level treads 0.3 m apart that run out into the slope, 5.6 m deep in the middle and nothing at the ends. */
const TREADS = 5, tread = (k: number) => TOP - .3 * k, stepGround = (k: number) => (x: number, z: number) => Math.min(q01aGround(x, z), tread(k));
const stepLine = (k: number): P2[] => WEST_SWEEP.map((p, i) => {
  const a = WEST_SWEEP[Math.max(0, i - 1)], b = WEST_SWEEP[Math.min(WEST_SWEEP.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = i / (WEST_SWEEP.length - 1);
  const out = 5.6 * k / TREADS * Math.sin(Math.PI * t) ** .6;
  return [p[0] + (b[1] - a[1]) / l * out, p[1] - (b[0] - a[0]) / l * out];
});
export const Q01A_BERTHS: readonly P2[] = [[-467.4, -66], [-467.4, -51.5], [-467.4, -37]];
export const Q01A_DOOR: P2 = [-445, -73.2];
/** Planted seat beds [x, z, yaw of the long side from +z, length, width]. Two flank the way from the promenade to the door, three give the berths their
 *  waiting seats, three line the east rail. */
export const Q01A_BEDS: readonly (readonly [number, number, number, number, number])[] = [
  [-431.5, -59, -.16, 15, 3.4], [-428.6, -44.2, -.16, 10, 3.4], [-456.6, -58.8, 0, 9.5, 2.4], [-456.6, -44.2, 0, 9.5, 2.4],
  [-456.6, -30.4, 0, 8, 2.4],
  [-418.6, -94, 0, 13, 2.2], [-418.6, -76, 0, 13, 2.2], [-418.6, -58, 0, 13, 2.2]];
export const Q01A_ROUTES: Route[] = [
  { path: [[-424.5, -12.5], [-432, -24], [-438.5, -38], [-442.6, -55], [-443.6, -71.5]], count: 12 }, // promenade → door
  { path: [[-439, -6.5], [-444.5, -19], [-449.5, -34], [-451, -50], [-449.5, -70.5]], count: 8 }, // promenade, past the berths → door
  { path: [[-440, -66], [-424.2, -70], [-423.4, -106]], count: 5 }, // door → the east sea walk
  { path: [[-452.5, -66.5], [-460.4, -68.6], [-465.5, -74.5], [-470.5, -80], [-470.5, -105]], count: 4 }, // door → the west sea rail
];
const deckStone = paint('#cbc5b8', .78), wall = paint('#b9b4a8', .86), kerb = paint('#efece4', .6), timber = paint('#b08359', .75), planting = paint('#7f9b6d', .95);
const over = (m: T.MeshStandardMaterial | T.MeshBasicMaterial, k: number) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2 * k, polygonOffsetUnits: -2 * k, depthWrite: false });
const course = over(paint('#a59e90', .8), 1), wayStone = over(paint('#f1ede3', .7), 2), pad = over(paint('#8f9798', .6), 2), inlay = over(paint('#f7f5ef', .5), 3);
const guide = over(trail.clone(), 3); guide.color.set('#4da3ff').multiplyScalar(1.6);
const berthLight = over(new T.MeshStandardMaterial({ color: '#dff7f4', emissive: '#4fd6c8', emissiveIntensity: .7, roughness: .4 }), 3);
const screen = new T.MeshStandardMaterial({ color: '#7fc4cc', roughness: .08, metalness: .2, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false });

const ground = q01aGround;
/** A handrail along `path`, on the ground. */
function rail(kit: T.Object3D, path: readonly P2[], q01aGround: (x: number, z: number) => number = ground) {
  const line = resample(path, 2.4);
  line.forEach(([x, z], i) => {
    const y = q01aGround(x, z);
    box(kit, [.08, 1.05, .08], [x, y + .52, z], trim, 0);
    if (!i) return;
    const [px, pz] = line[i - 1], py = q01aGround(px, pz), run = Math.hypot(x - px, z - pz), g = new T.Group();
    g.position.set((x + px) / 2, (y + py) / 2, (z + pz) / 2); g.rotation.order = 'YZX'; g.rotation.y = -Math.atan2(z - pz, x - px); g.rotation.z = Math.atan2(y - py, run); kit.add(g);
    box(g, [Math.hypot(run, y - py) + .04, .08, .1], [0, 1.05, 0], trim, 0); box(g, [Math.hypot(run, y - py) + .04, .05, .05], [0, .55, 0], trim, 0);
  });
}

export function q01aHarbour(station: T.Object3D) {
  const root = new T.Group(), kit = new T.Group(), y = q01aGround;
  root.name = 'q01-quay';
  const lay = (poly: readonly P2[], material: T.Material, lift = 0, step = 1.5) => { const m = new T.Mesh(drapedPolygon(poly, y, lift, step), material); m.receiveShadow = true; kit.add(m); };
  lay(Q01A_OUTLINE, deckStone);
  kit.add(new T.Mesh(skirt(Q01A_OUTLINE, y, BOTTOM, true), wall));
  // The shore walk runs up onto the apron and off it again: a short ramp on the walk at each side.
  for (const [end, dir] of [[EAST, [.963, -.268]], [WEST, [-.68, .733]]] as const) {
    const n = end === EAST ? [-.268, -.963] : [-.733, -.68], at = (s: number, t: number): P2 => [end[0] + n[0] * s + dir[0] * t, end[1] + n[1] * s + dir[1] * t];
    const ramp = [at(.55, -.05), at(4.8, -.05), at(4.8, 3), at(.55, 3)], h = (x: number, z: number) => { const t = (x - end[0]) * dir[0] + (z - end[1]) * dir[1]; return .15 - .19 * Math.min(1, Math.max(0, t / 3)); };
    const m = new T.Mesh(drapedPolygon(ramp, h, 0, 1), deckStone); m.receiveShadow = true; kit.add(m, new T.Mesh(skirt(ramp, h, -.5, true), wall));
  }
  // Paving courses parallel to the shore, carried across the whole quay.
  const inside = (p: P2) => { let hit = false; for (let i = 0, j = Q01A_OUTLINE.length - 1; i < Q01A_OUTLINE.length; j = i++) { const a = Q01A_OUTLINE[i], b = Q01A_OUTLINE[j]; if (a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit; } return hit; };
  const wide: P2[] = [[-396, -35.5], [-414, -29.5], shore[1], shore[2], shore[3], shore[4], [-484, 13]];
  for (const s of [-6.5, -.5, ...Array.from({ length: 14 }, (_, i) => 12 + 6 * i)]) {
    // Far out the courses ease into long arcs: the shore's corners fade with distance.
    const ease = Math.min(1, s / 60), base = wide.map(([x, z]): P2 => [x, z * (1 - ease) + ease * (-35.5 + (x + 396) * -.55)]);
    let run: P2[] = [];
    const flush = () => { if (run.length > 2) lay(ribbon(run, .3), course, .03); run = []; };
    for (const p of resample(curve(offsetPath(base, -s), 80), 1)) { const tower = p[0] > -462.5 && p[0] < -427.5 && p[1] < -73.5; if (inside(p) && !tower) run.push(p); else flush(); }
    flush();
  }
  // Where the apron meets the waterfront walk: a flush kerb with a dark drain line, so its land edge reads from the air.
  lay(ribbon(along(-10.5), .9), course, .03, .8); lay(ribbon(along(-9.7), .45), inlay, .035, .8);
  // The way to the door: a pale walk with the shore's light line, which leaves the walk's lit rim on both sides and joins into one.
  const rim = along(5.05), fork: P2 = [-439.5, -41];
  lay(ribbon(curve([[-432.6, -28], [-435.6, -33.5], fork, [-443.6, -58], Q01A_DOOR]), 5.2), wayStone, .04);
  lay(ribbon(rim, .34), guide, .05, .8);
  for (const from of [rim[0], rim[3]] as const) {
    const lead: P2 = from === rim[0] ? [-424, -33.5] : [-442.5, -22.5];
    lay(ribbon(curve([from, lead, fork]), .3), guide, .052, .8);
  }
  lay(ribbon(curve([fork, [-443.6, -58], [Q01A_DOOR[0], -73.6]]), .3), guide, .054, .8);
  // Pod berths, flush: a grey pad with a white ring and a fine light ring; the glass wind screen stands on its sea side.
  for (const [bx, bz] of Q01A_BERTHS) {
    lay(sector(bx, bz, 0, 5.6), pad, .04); lay(sector(bx, bz, 4.5, 4.9, 0, Math.PI), inlay, .05, 1); lay(sector(bx, bz, 4.5, 4.9, Math.PI, Math.PI * 2), inlay, .05, 1);
    lay(sector(bx, bz, 5.35, 5.5, 0, Math.PI), berthLight, .05, 1); lay(sector(bx, bz, 5.35, 5.5, Math.PI, Math.PI * 2), berthLight, .05, 1);
    const pane = new T.Mesh(new T.CylinderGeometry(6.2, 6.2, 2.3, 40, 1, true, Math.PI * 1.5 - 1.05, 2.1), screen); pane.position.set(bx, TOP + 1.22, bz); pane.renderOrder = 2; root.add(pane);
    for (const h of [.06, 2.38]) { const r = new T.Mesh(new T.TorusGeometry(6.2, .05, 6, 40, 2.1), trim); r.rotation.set(Math.PI / 2, 0, Math.PI - 1.05); r.position.set(bx, TOP + h, bz); kit.add(r); }
    for (let i = 0; i <= 6; i++) { const a = Math.PI - 1.05 + i * .35; box(kit, [.07, 2.36, .07], [bx + Math.cos(a) * 6.2, TOP + 1.18, bz + Math.sin(a) * 6.2], trim, 0); }
  }
  // Planted seat beds, level on the slope: a stone body down into the paving, a timber seat along both long sides.
  const trees: Tree[] = [], people: Person[] = [], seated: [number, number, number, number][] = [];
  Q01A_BEDS.forEach(([x, z, yaw, length, width], k) => {
    const ends = [-1, 1].map(s => y(x + Math.sin(yaw) * s * length / 2, z + Math.cos(yaw) * s * length / 2)), top = Math.max(...ends) + .5, deep = top - Math.min(...ends) + .3;
    const g = new T.Group(); g.position.set(x, top, z); g.rotation.y = yaw; kit.add(g);
    box(g, [width, deep, length], [0, -deep / 2, 0], kerb, .05); box(g, [width - .5, .06, length - .5], [0, .02, 0], planting, 0);
    for (const side of [-1, 1]) { box(g, [.5, deep - .12, length - .6], [side * (width / 2 + .22), -deep / 2 - .06, 0], kerb, .03); box(g, [.54, .08, length - .6], [side * (width / 2 + .22), -.08, 0], timber, .02); }
    for (let i = 0, n = Math.round(length / 4.4); i < n; i++) {
      const d = (i - (n - 1) / 2) * length / n, tx = x + Math.sin(yaw) * d, tz = z + Math.cos(yaw) * d;
      trees.push({ x: tx, y: top, z: tz, h: (k > 4 ? 5.2 : 6.6) + (k * 7 + i * 3) % 4 * .35, crown: (k > 4 ? 1.35 : 1.8) + (k + i) % 3 * .15, form: 'round' });
    }
    // Berth side (−x) of the three waiting beds and a few places on the others.
    if (k >= 2 && k <= 4) for (const d of [-3.3, -2.3, 1.2, 3.1]) seated.push([x - width / 2 - .3, top - .04, z + d, -Math.PI / 2]);
    else for (const d of [-2.6, 1.8]) seated.push([x - Math.cos(yaw) * (width / 2 + .3) + Math.sin(yaw) * d, top - .04, z + Math.sin(yaw) * (width / 2 + .3) + Math.cos(yaw) * d, yaw - Math.PI / 2]);
  });
  rail(kit, [[-474.7, -36], [-474.7, -109.7], [-415.3, -109.7], [-415.3, -58], ...offsetPath(EAST_SWEEP, -.3).slice(1, -2)]);
  // The sea steps: each tread a stone band with a timber edge to sit on, people looking out over the bay.
  for (let k = 1; k <= TREADS; k++) {
    const inner = stepLine(k - 1), outer = stepLine(k), h = stepGround(k), above = k > 1 ? stepGround(k - 1) : y;
    const m = new T.Mesh(drapedPolygon([...inner, ...[...outer].reverse()], h, 0, 1), deckStone); m.receiveShadow = true; kit.add(m);
    // Risers only where there is a step: the line from the corner to where this tread meets the slope.
    const from = inner.findIndex(([x, z]) => above(x, z) - tread(k) > .01);
    if (from >= 0) kit.add(new T.Mesh(skirt(inner.slice(from), above, tread(k) - .1, false), wall));
    if (k === TREADS) kit.add(new T.Mesh(skirt(outer, h, BOTTOM, false), wall));
    for (let i = 1; i < inner.length; i++) {
      const [a, b] = [inner[i - 1], inner[i]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, top = above(x, z);
      if (top - tread(k) < .16) continue; // the tread has run out into the slope
      const g = new T.Group(), yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]); g.position.set(x, top, z); g.rotation.y = yaw; kit.add(g);
      box(g, [Math.hypot(b[0] - a[0], b[1] - a[1]) + .05, .08, .46], [0, .03, 0], timber, 0);
      if ((i * 7 + k * 5) % 9 < 2) seated.push([x, top + .07, z, yaw + Math.PI]);
    }
  }
  rail(kit, [...stepLine(TREADS)].slice(3), stepGround(TREADS));
  for (const z of [-102, -84, -66, -48]) kit.add(placeObject('lamp', -416.4, y(-416.4, z), z, Math.PI, 0, { label: '' }));
  for (const z of [-102, -88]) kit.add(placeObject('lamp', -473.6, y(-473.6, z), z, 0, 0, { label: '' }));
  // Layers lie on the deck as paint does: drawn after it in order, casting nothing and leaving its depth alone (else the ambient occlusion dots their edges).
  const layers: T.Material[] = [deckStone, course, wayStone, pad, inlay, guide, berthLight];
  for (const mesh of bake(kit)) { const k = layers.indexOf(mesh.material as T.Material); if (k >= 0) { mesh.castShadow = false; mesh.renderOrder = k / 10; } root.add(mesh); }
  plantTrees(root, trees);
  for (const [x, z, yaw] of [[-449.4, -71.6, 2.6], [-450.6, -70.4, 1.2], [-438.2, -71.2, -2.4], [-420.5, -107, Math.PI], [-432, -107.3, Math.PI], [-433.1, -107.2, 3], [-458, -107.4, Math.PI], [-472.6, -92, -1.5], [-472.5, -93.2, -1.7]]) people.push({ x, y: y(x, z), z, yaw, walk: false });
  placePeople(root, people);
  const sitters = pedestrians(root, seated.length, 'q01a-seated-people'), pose = new T.Object3D();
  seated.forEach(([x, sy, z, yaw], i) => { pose.position.set(x, sy - .58 * 1.05, z); pose.rotation.set(0, yaw, 0); pose.scale.setScalar(1.05); sitters.set(i, pose); sitters.gait(i, 0, 0, 1); sitters.social(i, Math.sin(i * 2.3) * .5, 0); });
  sitters.flush();
  addRotationMotion(root, routeWalkers(root, Q01A_ROUTES, y, 'q01-walkers'));
  podService(root, station);
  root.applyMatrix4(lotMatrix('q01').invert());
  return root;
}

/** The ground berths at work, 36 s a round: the middle pod waits with its rider beside it; the north pod comes in over the bay, sets
 *  down, a resident steps in from the pavement and it lifts off again; the south berth runs half a round later. City clock. */
function podService(root: T.Object3D, station: T.Object3D) {
  const own = station.getObjectByName('q12a_pod_wait_1');
  if (!own) return;
  const pods = Q01A_BERTHS.map(([x, z], i) => { const pod = own.clone(true); pod.name = `q01a-berth-pod-${i}`; pod.position.set(x, TOP - .1, z); pod.rotation.set(0, Math.PI / 2, 0); pod.scale.setScalar(1); root.add(pod); return pod; });
  const ROUND = 36, height = keyed([[0, 1], [7, 0], [23, 0], [31, 1], [ROUND, 1]]), out = keyed([[0, 1], [5.5, 0], [25, 0], [34, 1], [ROUND, 1]]);
  const riders = pedestrians(root, 6, 'q01a-riders'), pose = new T.Object3D();
  const motion = (now: number) => {
    pods.forEach((pod, i) => {
      const [x, z] = Q01A_BERTHS[i], t = i === 1 ? 15 : T.MathUtils.euclideanModulo(now + (i ? ROUND / 2 : 0) - 8, ROUND);
      if (i !== 1) { pod.position.set(x - 70 * out(t), TOP - .1 + 34 * height(t), z - 12 * out(t)); pod.visible = t > .6 && t < 33.4; }
      // Two riders a pod: they wait at the pad's edge and walk the last 3.4 m to the cabin once it is down.
      for (let k = 0; k < 2; k++) {
        const go = i === 1 ? 0 : T.MathUtils.clamp((t - 10 - k * 2.4) / 3, 0, 1), back = i === 1 ? 1 : T.MathUtils.clamp((t - 27 - k) / 3, 0, 1), gone = go >= 1 && back <= 0;
        const px = x + 5.9 - 3.4 * go * (back > 0 ? 0 : 1) + (back > 0 && back < 1 ? 2.4 * (1 - back) : 0);
        pose.position.set(px, TOP, z - .5 + k * 1.1); pose.rotation.set(0, -Math.PI / 2, 0); pose.scale.setScalar(gone ? 0 : 1.05);
        const walking = go > 0 && go < 1 || back > 0 && back < 1;
        riders.set(i * 2 + k, pose); riders.gait(i * 2 + k, walking ? now * 7 + k : 0, walking ? .45 : 0); riders.social(i * 2 + k, walking ? 0 : .5 * Math.sin(now * .4 + i + k), 0);
      }
    });
    riders.flush();
  };
  motion(0); addRotationMotion(root, motion);
}
