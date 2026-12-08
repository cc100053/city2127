// Q08-B material bank's works forecourt (surroundings-27, 2026-12-08; target and prompt: artifacts/surroundings-27). The bank's plaza was a
// sharp-cornered sheet 0.8 m above the lawn that touched no street. The forecourt now fills the front half of the ring: level at the bank,
// falling 1:22 to the ring street's inner kerb, with a footway along the kerb, crossings on the street and a walk round the back lawn.
// The one future idea is material: the ground is laid from the bank's own stock. A band of paving runs from each colour of the drawer wall
// to the street (metal plate, cloth, glass, wood, resin), so the wall reads on into the ground and leads people to it. Knee-high carts
// bring worn chairs up the metal band to the intake tubes while their owners stroll beside them; at the other end the finished tables and
// benches stand out on the paving, in use.
// Metres in the GLB's frame: origin the lot centre, +z the front, x along the drawer wall, y 0 the bank's own floor (0.95 m in the world).
import * as T from 'three';
import { bake, box, dark, paint } from './cityRig.ts';
import { plantCanopy } from './coastalCanopy.ts';
import { drapedPolygon, ribbon, sector, skirt, type P2 } from './drapedGround.ts';
import { AUTHORED_LOTS as LOTS } from './layout.ts';
import { placePeople, type Person } from './lotSurroundings.ts';
import { pedestrians } from './mobility.ts';
import { NEW_LOT_MODELS } from './newRotationLots.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeLoop, routeWalkers, type Route } from './routeWalkers.ts';
import { cityLawn } from './siteSurrounds.ts';

const FLOOR = NEW_LOT_MODELS.Q08.B.y, { PI } = Math;
/** World heights measured at the pivot site: the ring's lawn, its carriageway, and the top of its inner kerb. */
const LAWN = .11 - FLOOR, ROAD = .14 - FLOOR, KERB = .35 - FLOOR;
/** Inner kerb radius (Q08_STREET ring 101, half 4.2) and the radius where the forecourt starts to fall (the bridge lift's foot stands at 82). */
const EDGE = 96.6, LEVEL = 82.5, SIDE = -2.5;
/** The bank's front floor edge: the facade's arc (R 185 m) 10.9 m out. */
export const bankFront = (x: number) => 10.9 + 185 - Math.sqrt(185 ** 2 - x ** 2);
export function q08bGround(x: number, z: number) {
  if (z < SIDE) return LAWN + .05;
  const r = Math.hypot(x, z), out = Math.min(1, Math.max(0, (r - LEVEL) / (EDGE - LEVEL))), side = Math.abs(x) > 50 ? Math.min(1, Math.max(0, (9 - z) / (9 - SIDE))) : 0;
  return Math.min(KERB * out, (LAWN + .05) * side);
}
/** The bands, left to right as the drawers stand: centre x, colour, chip colours, joint spacing along the band. */
export const Q08B_BANDS = [
  { name: 'metal', x: -25, color: '#5b636a', chips: ['#79838a', '#4a5258'], joint: 2.4 },
  { name: 'cloth', x: -14.6, color: '#97897a', chips: ['#b5a794', '#a08582'], joint: 5 },
  { name: 'glass', x: -4, color: '#8a9f9b', chips: ['#a9bdb8', '#738a86'], joint: 5 },
  { name: 'wood', x: 7.4, color: '#74593f', chips: [], joint: 3.2 },
  { name: 'resin', x: 19.8, color: '#58705f', chips: ['#76907d', '#48604f'], joint: 5 },
] as const;
export const Q08B_BAND = 7.2, Q08B_DOOR: P2 = [-15.5, 10.9];
const FOOTWAY = 88.2, footEnd = (x: number) => Math.sqrt(FOOTWAY ** 2 - x ** 2);
/** Crossings over the ring street: the lot axes, and one beside the shuttle stop (on the outer kerb at bearing 3π/4). */
export const Q08B_CROSSINGS = [0, PI / 2, PI, -PI / 2, PI * .75 - .13] as const;
/** Street-row places q08Streets leaves bare (read off its trees in the running scene, 2026-12-08). */
const GAPS = new Set([38, 39, 40, 41, 45, 46, 47]);
/** Finished furniture: [x, z, yaw, band whose stock its top is made of]. */
export const Q08B_TABLES: readonly (readonly [number, number, number, number])[] = [[34, 34, .2, 3], [42.5, 37.5, .35, 2], [36.5, 45, .2, 1], [45.5, 48.5, .4, 3], [38, 56, .25, 4], [53, 41, .5, 0]];
export const Q08B_CART: P2[] = [[-25, 85.5], [-25, 43], [-28, 37.5], [-33.4, 34.6]];
export const Q08B_ROUTES: Route[] = [
  { path: [[-58.5, 72.5], [-46, 78.5], [-17, 74], [-15.2, 40], [-15.4, 13.5]], count: 11 }, // shuttle-stop crossing → cloth band → the door
  { path: [[0, 94], [-3.2, 80], [-4, 52], [-4, 27], [-9, 18.5]], count: 7 }, // front crossing → glass band → the window
  { path: [[93, 6], [72, 22], [58, 30], [29, 27.5], [14, 20]], count: 7 }, // east crossing → the tables → the pickup window
  { path: [[71.9, -4], [62, -36.2], [36, -62.3], [0, -72], [-36, -62.3], [-62, -36.2], [-71.9, -4]], count: 6 }, // the back walk
  { path: [[84, 37.4], [68, 62], [46, 80], [10, 91.5], [-22, 89.5]], count: 8 }, // along the footway
];
const layer = (color: string, k: number, roughness = .75) => Object.assign(paint(color, roughness), { polygonOffset: true, polygonOffsetFactor: -2 * k, polygonOffsetUnits: -2 * k, depthWrite: false });
const yard = paint('#aeaaa0', .85), wall = paint('#bdb8ad', .8), footway = layer('#c6c1b6', 1), seam = layer('#8b877c', 2), soil = layer('#6b6a4c', 3), white = layer('#fbfaf5', 3, .5), tread = layer('#3f3a33', 3);
const bands = Q08B_BANDS.map(b => layer(b.color, 2)), chips = Q08B_BANDS.map(b => b.chips.map(c => layer(c, 3)));
const doorLight = Object.assign(new T.MeshStandardMaterial({ color: '#fff6e0', emissive: '#ffe2a8', emissiveIntensity: .5, roughness: .5 }), { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, depthWrite: false });
const frame = paint('#f1efe9', .4), tops = Q08B_BANDS.map(b => paint(b.color, .6)), oldWood = ['#8a6a4d', '#6f7f86', '#9a8f7c'].map(c => paint(c, .9)), cushion = paint('#a9807a', .95);
const cartLight = new T.MeshStandardMaterial({ color: '#dff7f4', emissive: '#4fd6c8', emissiveIntensity: .8, roughness: .4 });
const rand = (k: number) => { const v = Math.sin(k * 63.7 + 11.9) * 35791.137; return v - Math.floor(v); };

/** A worn four-legged chair, seat at 0.45 m, facing +z. */
function wornChair(g: T.Object3D, k: number) {
  const wood = oldWood[k % 3];
  for (const x of [-.2, .2]) { box(g, [.05, .45, .05], [x, .22, .2], wood, 0); box(g, [.05, .95, .05], [x, .47, -.2], wood, 0); }
  box(g, [.48, .05, .46], [0, .45, 0], wood, 0); box(g, [.44, .06, .4], [0, .5, .01], k % 2 ? cushion : wood, 0);
  for (const y of [.68, .86]) box(g, [.42, .07, .03], [0, y, -.2], wood, 0);
}
/** A knee-high flat cart, 1.5 × 0.9 m, deck at 0.38 m, travelling +z. */
function flatCart(g: T.Object3D) {
  box(g, [.9, .16, 1.5], [0, .3, 0], frame, .05); box(g, [.82, .02, 1.4], [0, .39, 0], dark, 0); box(g, [.7, .05, .03], [0, .3, .76], cartLight, 0);
  for (const x of [-.38, .38]) for (const z of [-.5, .5]) { const w = new T.Mesh(new T.CylinderGeometry(.15, .15, .09, 12).rotateZ(PI / 2), dark); w.position.set(x, .15, z); g.add(w); }
}
/** A table made by the bank, 2.2 × 0.9 m, with a bench on each side; plank tops in the colours of its stock. */
function bankTable(g: T.Object3D, k: number) {
  for (const [x, w, y] of [[0, .9, .74], [-.95, .42, .45], [.95, .42, .45]] as const) {
    const planks = Math.round(w / .15);
    for (let i = 0; i < planks; i++) box(g, [.135, .05, 2.2], [x + (i - (planks - 1) / 2) * .15, y, 0], tops[i % 3 === 1 ? k : 3], 0);
    for (const z of [-.8, .8]) { box(g, [w * .8, y - .03, .06], [x, (y - .03) / 2, z], frame, .02); }
  }
}

export function q08bYard() {
  const root = new T.Group(), kit = new T.Group(), y = q08bGround, rim = Math.asin(SIDE / EDGE);
  root.name = 'q08b-forecourt';
  const lay = (poly: readonly P2[], m: T.Material, lift = 0, step = 2) => { const mesh = new T.Mesh(drapedPolygon(poly, y, lift, step), m); mesh.receiveShadow = true; kit.add(mesh); };
  // The forecourt: the ring's inner kerb from side to side, then in along the bank's two ends and its front floor edge (tucked 0.3 m under it).
  const arc = sector(0, 0, 0, EDGE, rim, PI - rim).slice(0, -1), front: P2[] = Array.from({ length: 34 }, (_, i) => { const x = -49.5 + 3 * i; return [x, bankFront(x) - .3]; });
  const outline: P2[] = [...arc, [-49.8, SIDE], ...front, [49.8, SIDE]];
  lay(outline, yard, -.012);
  kit.add(new T.Mesh(skirt([[arc[0][0], arc[0][1]], [49.8, SIDE]], y, LAWN - .3, false, -.012), wall), new T.Mesh(skirt([[-49.8, SIDE], arc[arc.length - 1]], y, LAWN - .3, false, -.012), wall));
  // West of the intake the ground is lawn on the same slope, between the walk from the west crossing and the footway.
  // Its edge swings round the intake and turns into the footway's own curve, with a pale kerb, so it ends as a bed and not as a cut.
  const nose = 2.36, side = new T.CatmullRomCurve3(([[-54, 5], [-56.6, 18], [-57.6, 32], [-56.6, 46], [-55.6, 55], [-57.2, 61.6], [Math.cos(nose) * FOOTWAY, Math.sin(nose) * FOOTWAY]] as P2[]).map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getPoints(48).map((p): P2 => [p.x, p.z]);
  const lawnEdge: P2[] = [...side.slice(0, -1), ...sector(0, 0, 0, FOOTWAY, nose, PI - Math.asin(5 / FOOTWAY)).slice(0, -1)];
  const onLawn = (x: number, z: number) => { let hit = false; for (let i = 0, j = lawnEdge.length - 1; i < lawnEdge.length; j = i++) { const [ax, az] = lawnEdge[i], [bx, bz] = lawnEdge[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit; } return hit; };
  lay(ribbon(side, .5), footway, .04, 1);
  const lawn = new T.Mesh(drapedPolygon(lawnEdge, y, .03, 2), cityLawn); lawn.receiveShadow = true; root.add(lawn);
  // Fine joints concentric with the street, then the footway along its kerb.
  for (let r = 32; r < FOOTWAY; r += 8) {
    let a0 = NaN;
    for (let a = 0; a <= PI + .011; a += .01) {
      const x = Math.cos(a) * r, z = Math.sin(a) * r, open = a <= PI && !(x < -50 && z < 5) && !onLawn(x, z) && (Math.abs(x) > 50.5 || z > bankFront(Math.min(50, Math.abs(x))) + .2);
      if (open && Number.isNaN(a0)) a0 = a;
      if (!open && !Number.isNaN(a0)) { if (a - a0 > .03) lay(sector(0, 0, r - .06, r + .06, a0, a - .01), seam, .01); a0 = NaN; }
    }
  }
  lay(sector(0, 0, FOOTWAY, EDGE, rim, PI / 2), footway, .01); lay(sector(0, 0, FOOTWAY, EDGE, PI / 2, PI - rim), footway, .01);
  // The bands of stock, drawer wall to footway.
  Q08B_BANDS.forEach((b, k) => {
    const x0 = b.x - Q08B_BAND / 2, x1 = b.x + Q08B_BAND / 2, start = (x: number) => bankFront(x) + .05;
    const far: P2[] = Array.from({ length: 5 }, (_, i) => { const x = x1 - Q08B_BAND * i / 4; return [x, footEnd(x)]; });
    lay([[x0, start(x0)], [b.x, start(b.x)], [x1, start(x1)], ...far], bands[k], .02);
    const z1 = Math.min(footEnd(x0), footEnd(x1));
    if (b.name === 'wood') for (let x = x0 + .45; x < x1 - .1; x += .45) lay(ribbon([[x, start(x) + .1], [x, footEnd(x) - .1]], .035), tread, .03, 6); // planks run with the band
    for (let z = start(b.x) + b.joint; z < z1 - .6; z += b.joint) if (b.name !== 'wood') lay(ribbon([[x0 + .05, z], [x1 - .05, z]], .05), tread, .03, 8);
    // Terrazzo: crushed stock set in the paving.
    b.chips.forEach((_, c) => {
      const pos: number[] = [], nor: number[] = [];
      for (let i = 0; i < 900; i++) {
        const s = k * 1000 + c * 500 + i, cx = x0 + .3 + rand(s) * (Q08B_BAND - .6), cz = start(cx) + .4 + rand(s + .3) * (z1 - start(cx) - .9), size = .05 + rand(s + .6) * .13, turn = rand(s + .9) * PI;
        const corner = (q: number) => [cx + Math.cos(turn + q * PI / 2) * size * (q % 2 ? .6 : 1), y(cx, cz) + .03, cz + Math.sin(turn + q * PI / 2) * size * (q % 2 ? .6 : 1)];
        pos.push(...corner(0), ...corner(2), ...corner(1), ...corner(0), ...corner(3), ...corner(2)); for (let q = 0; q < 6; q++) nor.push(0, 1, 0);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      const mesh = new T.Mesh(g, chips[k][c]); mesh.receiveShadow = true; kit.add(mesh);
    });
  });
  // The door's band carries a warm light line down each side, flush.
  for (const side of [-1, 1]) { const x = Q08B_BANDS[1].x + side * (Q08B_BAND / 2 + .16); lay(ribbon([[x, bankFront(x) + .1], [x, footEnd(x)]], .14), doorLight, .03, 4); }
  // The back walk: from one end of the forecourt round the lawn to the other, met by the axis path from the street.
  for (const [a0, a1] of [[PI - rim, PI * 1.5], [PI * 1.5, PI * 2 + rim]] as const) { const m = new T.Mesh(drapedPolygon(sector(0, 0, 70, 74, a0, a1), () => LAWN + .07, 0, 4), yard); m.receiveShadow = true; kit.add(m); }
  // Crossings: stripes over the carriageway and cycle lane, and a dropped kerb at the forecourt's edge.
  for (const a of Q08B_CROSSINGS) {
    const at = (r: number, t: number): P2 => [Math.cos(a) * r - Math.sin(a) * t, Math.sin(a) * r + Math.cos(a) * t];
    for (let r = 98.4; r < 105; r += 1.05) { const m = new T.Mesh(drapedPolygon([at(r, -2), at(r + .55, -2), at(r + .55, 2), at(r, 2)], () => ROAD + .035, 0, 5), white); kit.add(m); }
    const ramp = [at(96.2, -2), at(98.1, -2), at(98.1, 2), at(96.2, 2)], h = (x: number, z: number) => KERB + .015 + (ROAD + .02 - KERB - .015) * Math.min(1, Math.max(0, (x * Math.cos(a) + z * Math.sin(a) - 96.8) / 1.3));
    if (a !== -PI / 2) kit.add(new T.Mesh(drapedPolygon(ramp, h, 0, .5), yard), new T.Mesh(skirt(ramp, h, ROAD - .1, true), wall));
  }
  // Finished furniture in use, shaded by a short row of trees.
  const seated: [number, number, number, number][] = [], people: Person[] = [], trees: P2[] = [];
  Q08B_TABLES.forEach(([x, z, yaw, k], i) => {
    const g = new T.Group(); g.position.set(x, y(x, z), z); g.rotation.y = yaw; kit.add(g); bankTable(g, k);
    const at = (lx: number, lz: number): P2 => [x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, z - Math.sin(yaw) * lx + Math.cos(yaw) * lz];
    for (const [side, lz] of [[-1, -.5], [-1, .45], [1, -.1], [1, .7]] as const) if (rand(i * 9 + lz * 3 + side) > .22) { const [px, pz] = at(side * .95, lz); seated.push([px, y(x, z) + .475, pz, yaw - side * PI / 2]); }
  });
  for (const [x, z] of [[50, 31], [54, 50], [47, 57.5], [31, 52]] as const) { lay(sector(x, z, 0, 1.1, 0, PI * 2, .5), soil, .02, 1); trees.push([x, z]); }
  // The street row inside the kerb (58 places at 10 m): q08Streets fills most of them; its planting rule leaves GAPS bare here, so the yard
  // plants those, and every tree stands in a pit in the paving. The front axis and the way in from the stop's crossing stay open.
  for (let i = 29; i < 57; i++) {
    const a = (i + .5) / 58 * PI * 2 - PI, x = Math.cos(a) * 93.3, z = Math.sin(a) * 93.3;
    if (Math.abs(i - 43) < 2 || i === 48 || i === 50 || i === 29) continue;
    lay(sector(x, z, 0, 1, 0, PI * 2, .5), soil, .02, 1);
    if (GAPS.has(i)) trees.push([x, z]);
  }
  // The drop-off on the footway: worn chairs waiting for a cart, their owners beside them.
  [[-28.6, 84.2, 2.6], [-30.2, 83.4, 3.4], [-31.4, 84.6, 2.2], [-21.4, 85.4, 3.6]].forEach(([x, z, yaw], k) => { const g = new T.Group(); g.position.set(x, y(x, z), z); g.rotation.y = yaw; kit.add(g); wornChair(g, k); });
  for (const [x, z, yaw] of [[-29.4, 85.6, 2.9], [-31.2, 82, .4], [-20.6, 84, -2.6], [-12.4, 21.5, 2.9], [-11.3, 20.6, -1.8], [24, 22.5, 3], [25.3, 22.2, 3.3], [40, 30.5, 1.2], [41.3, 31.2, -2], [-36.4, 36.2, 2.8], [-41.5, 35.6, 3.2]]) people.push({ x, y: y(x, z), z, yaw, walk: false });
  const layers = [yard, footway, seam, ...bands, ...chips.flat(), tread, soil, white, doorLight] as T.Material[];
  for (const mesh of bake(kit)) { const k = layers.indexOf(mesh.material as T.Material); if (k >= 0) { mesh.castShadow = false; mesh.renderOrder = k / 100; } root.add(mesh); }
  // plantCanopy reads world coordinates for the district's own clearances, so the trees are listed far out and high up, and the grove set back.
  const grove = new T.Group(); grove.position.set(5000, -10, 0); root.add(grove);
  plantCanopy(grove, { instances: trees.map(([x, z], i) => ({ position: [x - 5000, -z, y(x, z) + 10], scale: .68 + rand(i) * .2, type: 'broadleaf' })), seedOffset: 7400, allowOutsideDistrict: true });
  placePeople(root, people);
  const sitters = pedestrians(root, seated.length, 'q08b-seated-people'), pose = new T.Object3D();
  seated.forEach(([x, sy, z, yaw], i) => { pose.position.set(x, sy - .58 * 1.05, z); pose.rotation.set(0, yaw, 0); pose.scale.setScalar(1.05); sitters.set(i, pose); sitters.gait(i, 0, 0, 1); sitters.social(i, Math.sin(i * 1.7) * .6, 0); });
  sitters.flush();
  addRotationMotion(root, routeWalkers(root, Q08B_ROUTES, y, 'q08b-walkers'));
  carts(root);
  root.position.set(LOTS['south-cycle'].x, FLOOR, LOTS['south-cycle'].z); root.rotation.y = PI;
  return root;
}

/** Five carts on the metal band at a stroll: up one lane with a chair, back down the other empty; each loaded one has its owner beside it. */
function carts(root: T.Object3D) {
  const loop = routeLoop(Q08B_CART), COUNT = 5, PACE = .95, half = loop.total / 2;
  const units = Array.from({ length: COUNT }, (_, i) => {
    const g = new T.Group(), load = new T.Group(), body = new T.Group(); flatCart(body); wornChair(load, i); load.position.set(0, .4, 0);
    g.name = `q08b-cart-${i}`; g.add(...bake(body)); load.add(...bake(load)); g.add(load); root.add(g); return { g, load };
  });
  const owners = pedestrians(root, COUNT, 'q08b-cart-owners'), pose = new T.Object3D();
  const motion = (now: number) => {
    units.forEach(({ g, load }, i) => {
      const s = T.MathUtils.euclideanModulo(now * PACE + i * loop.total / COUNT, loop.total), p = loop.at(s), up = s < half;
      g.position.set(p.x, q08bGround(p.x, p.z) + .02, p.z); g.rotation.y = p.yaw; load.visible = up;
      // The owner walks a step to the cart's right, and leaves it at the intake.
      const ox = p.x - Math.cos(p.yaw) * 1.15, oz = p.z + Math.sin(p.yaw) * 1.15;
      pose.position.set(ox, q08bGround(ox, oz) + .02, oz); pose.rotation.set(0, p.yaw, 0); pose.scale.setScalar(1.05 * (up ? Math.min(1, s / 1.5, (half - s) / 1.5) : 0));
      owners.set(i, pose); owners.gait(i, now * PACE * 6.5 + i, .4); owners.social(i, .35 * Math.sin(now * .6 + i), 0);
    });
    owners.flush();
  };
  motion(0); addRotationMotion(root, motion);
}
