// Owner-picked surroundings for three rotation models (rex, 2026-12-03; artifacts/surroundings-calibration/principles.md):
// Q04-A V2 lived-in, Q05-A V3 green-heavy, Q08-A V1 minimal. Each layout was generated once by src/devSurroundings.ts in the model's
// own jump state, passed its computed grounding and clipping check, and was baked into src/lotSurroundingsData.ts (ground heights,
// object poses), so a load does no raycasting and is identical every time. The group hangs under the model's root and so shows and
// hides with it. Regenerate after moving anything near these lots: node scripts/surroundingsCapture.mjs <site> <variant> --bake.
// ponytail: a baked layout does not see later changes to its neighbourhood; the bake's check is the only collision test.
import * as T from 'three';
import { bake, box, dark, paint, trim } from './cityRig.ts';
import { plantShrubs } from './coastalCanopy.ts';
import { pedestrians } from './mobility.ts';
import { walkLife } from './walkLife.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { bench, chargingPost, cityLawn as gardenLawn, dronePad, kiosk, shelter, signPost, stall, streetLamp } from './siteSurrounds.ts';
import { LOT_SURROUNDINGS } from './lotSurroundingsData.ts';

export const rand = (k: number) => { const v = Math.sin(k * 78.233 + 12.9898) * 43758.5453; return v - Math.floor(v); };

// ---- materials (kit colours; new ones only for ground finishes) ------------------------------------------------------------
const stoneBand = new T.MeshStandardMaterial({ color: '#a9aeae', roughness: .62, name: 'surround-stone' });
const seamLight = new T.MeshStandardMaterial({ color: '#f6f5f0', roughness: .6, name: 'surround-seam' });
const warmPave = new T.MeshStandardMaterial({ color: '#c99f7c', roughness: .78, name: 'surround-warm-paving' });
const tactile = new T.MeshStandardMaterial({ color: '#e6c25a', roughness: .7, name: 'surround-tactile' });
const deckWood = new T.MeshStandardMaterial({ color: '#b08359', roughness: .75, name: 'surround-deck' });
const stepStone = new T.MeshStandardMaterial({ color: '#e3ded3', roughness: .7, name: 'surround-step' });
const meadow = new T.MeshStandardMaterial({ color: '#8fb36f', roughness: .95, name: 'surround-meadow' });
const kerb = new T.MeshStandardMaterial({ color: '#f4f2ec', roughness: .55, name: 'surround-kerb' });
const crate = ['#d98e5f', '#6f9fb8', '#e3c46b', '#8bb58a'].map(color => new T.MeshStandardMaterial({ color, roughness: .7 }));
const parasol = ['#e98f7f', '#f1c86a', '#7fb7d9'].map(color => new T.MeshStandardMaterial({ color, roughness: .7 }));
const lowLight = new T.MeshStandardMaterial({ color: '#fff6e0', emissive: '#ffe2a8', emissiveIntensity: .5, roughness: .4 });
for (const [m, k] of [[stoneBand, 1], [warmPave, 1], [meadow, 1], [seamLight, 2], [tactile, 2]] as const) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2 * k; }
export const FINISHES = { stoneBand, seamLight, warmPave, tactile, meadow } as const;
export type FinishMaterial = keyof typeof FINISHES;

// ---- draped ground finishes -------------------------------------------------------------------------------------------------
/** A finish draped over the ground: a polar patch [a0, a1] × [r0, r1] round (x, z), or a straight strip along bearing a0 from r0 to
 *  r1, `half` wide. `ys` holds the ground height (cm) at each grid vertex and `ok` (one 0/1 per vertex) whether that ground may
 *  carry the finish; cells with any blocked corner are left out. */
export type FinishSpec = { name: string; mat: FinishMaterial; x: number; z: number; a0: number; a1: number; r0: number; r1: number;
  half?: number; lift: number; step: number; shift?: [number, number]; ys: number[]; ok: string };
/** The grid of a finish, as (x, z) per vertex in the order `ys` and `ok` use, with its cell counts. */
export function finishGrid(s: Omit<FinishSpec, 'ys' | 'ok'>) {
  const xz: [number, number][] = [];
  if (s.half === undefined) {
    const na = Math.max(1, Math.ceil(Math.abs(s.a1 - s.a0) * (s.r0 + s.r1) / 2 / s.step)), nr = Math.max(1, Math.ceil((s.r1 - s.r0) / s.step));
    for (let i = 0; i <= na; i++) for (let j = 0; j <= nr; j++) {
      const a = s.a0 + (s.a1 - s.a0) * i / na, r = s.r0 + (s.r1 - s.r0) * j / nr;
      xz.push([s.x + Math.cos(a) * r, s.z + Math.sin(a) * r]);
    }
    return { xz, n: na, m: nr, flip: false };
  }
  const n = Math.max(1, Math.ceil((s.r1 - s.r0) / s.step)), m = Math.max(1, Math.ceil(2 * s.half / s.step)), c = Math.cos(s.a0), sn = Math.sin(s.a0);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const r = s.r0 + (s.r1 - s.r0) * i / n, t = -s.half + 2 * s.half * j / m;
    xz.push([s.x + c * r - sn * t, s.z + sn * r + c * t]);
  }
  return { xz, n, m, flip: true };
}
export function finishMesh(s: FinishSpec) {
  const { xz, n, m, flip } = finishGrid(s), pos: number[] = [], idx: number[] = [], [sx, sz] = s.shift ?? [0, 0];
  xz.forEach(([x, z], v) => pos.push(x + sx, s.ys[v] / 100 + s.lift, z + sz));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const k = i * (m + 1) + j;
    if (![k, k + 1, k + m + 1, k + m + 2].every(v => s.ok[v] === '1')) continue;
    if (flip) idx.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1); else idx.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const nrm = g.attributes.normal;
  if (nrm.count && idx.length && nrm.getY(idx[0]) < 0) { (g.index!.array as Uint32Array | Uint16Array).reverse(); g.computeVertexNormals(); }
  const mesh = new T.Mesh(g, FINISHES[s.mat]); mesh.name = `surround-ground-${s.name}`; mesh.receiveShadow = true;
  return mesh;
}

// ---- small props not in the kit -----------------------------------------------------------------------------------------------
function bollard(g: T.Group) { box(g, [.22, .9, .22], [0, .45, 0], dark, .05); }
function cafeSet(g: T.Group, k: number) {
  const top = new T.Mesh(new T.CylinderGeometry(.6, .6, .06, 14), trim); top.position.y = .75; g.add(top);
  box(g, [.1, .75, .1], [0, .37, 0], dark, .02);
  for (const a of [0, Math.PI]) box(g, [.42, .45, .42], [Math.sin(a) * .9, .22, Math.cos(a) * .9], trim, .05);
  box(g, [.06, 2.3, .06], [0, 1.15, 0], dark, .01);
  const shade = new T.Mesh(new T.ConeGeometry(1.5, .5, 12), parasol[k % parasol.length]); shade.position.y = 2.45; g.add(shade);
}
const bikeFrames = ['#d9dcd8', '#c8664a', '#4f8796', '#dba94a'].map(c => paint(c, .5));
/** Four bikes, each held by a low hoop. */
function bikeRack(g: T.Group) {
  [-1.2, -.4, .4, 1.2].forEach((x, i) => {
    const bike = new T.Group(), m = bikeFrames[i]; bike.position.x = x; bike.rotation.y = (i % 2) * Math.PI; g.add(bike);
    for (const z of [-.54, .54]) { const wheel = new T.Mesh(new T.TorusGeometry(.32, .035, 4, 14).rotateY(Math.PI / 2), dark); wheel.position.set(0, .35, z); bike.add(wheel); }
    const tube = (y0: number, z0: number, y1: number, z1: number) => { box(bike, [.06, .06, Math.hypot(y1 - y0, z1 - z0)], [0, (y0 + y1) / 2, (z0 + z1) / 2], m, 0).rotation.x = -Math.atan2(y1 - y0, z1 - z0); };
    tube(.35, -.54, .38, -.05); tube(.38, -.05, .82, -.22); tube(.38, -.05, .78, .38); tube(.35, .54, .98, .34); tube(.35, -.54, .74, -.2);
    box(bike, [.14, .06, .28], [0, .86, -.24], dark, 0); box(bike, [.5, .05, .05], [0, 1, .33], dark, 0);
    box(g, [.05, .5, .05], [x + .16, .25, .3], trim, 0); box(g, [.05, .5, .05], [x + .16, .25, -.1], trim, 0); box(g, [.05, .05, .45], [x + .16, .5, .1], trim, 0);
  });
}
function crateStack(g: T.Group, k: number) {
  box(g, [1.2, .9, 1.2], [0, .45, 0], crate[k % 4], .06); box(g, [1.2, .9, 1.2], [.1, 1.35, .05], crate[(k + 1) % 4], .06);
}
function cart(g: T.Group, k: number) {
  box(g, [1.6, .5, 2.6], [0, .55, 0], trim, .15); box(g, [1.5, .7, 1.4], [0, 1.15, -.4], crate[k % 4], .08);
  for (const [x, z] of [[-.7, -1], [.7, -1], [-.7, 1], [.7, 1]]) { const w = new T.Mesh(new T.CylinderGeometry(.3, .3, .2, 12), dark); w.rotation.z = Math.PI / 2; w.position.set(x, .3, z); g.add(w); }
}
function loadingDock(g: T.Group) {
  box(g, [6, .12, 4], [0, .06, 0], seamLight, .02);
  for (const x of [-3, 3]) box(g, [.14, 3, .14], [x, 1.5, -1.8], trim, .03);
  box(g, [6.6, .16, 4.4], [0, 3.05, 0], trim, .05);
}
function pergola(g: T.Group) {
  for (const x of [-2.4, 2.4]) for (const z of [-1.4, 1.4]) box(g, [.16, 2.8, .16], [x, 1.4, z], deckWood, .03);
  for (let x = -2.6; x <= 2.61; x += .65) box(g, [.12, .14, 3.4], [x, 2.85, 0], deckWood, .02);
}
function step(g: T.Group) { const m = new T.Mesh(new T.CylinderGeometry(.6, .62, .08, 10), stepStone); m.scale.set(1, 1, .75); m.position.y = .04; g.add(m); }
function planter(g: T.Group) { box(g, [2.6, .55, 2.6], [0, .27, 0], kerb, .08); box(g, [2.3, .05, 2.3], [0, .56, 0], meadow, 0); }
// Utility-yard props (first used by the Q02-C fusion plant, src/fusionSurroundings.ts).
const fenceMesh = new T.MeshStandardMaterial({ color: '#b6bfc2', roughness: .5, metalness: .3, transparent: true, opacity: .38, depthWrite: false, name: 'surround-fence-mesh' });
const metal = new T.MeshStandardMaterial({ color: '#d5d9d8', roughness: .4, metalness: .45, name: 'surround-metal' });
const fin = new T.MeshStandardMaterial({ color: '#8d979b', roughness: .45, metalness: .4, name: 'surround-fin' });
const beacon = new T.MeshStandardMaterial({ color: '#ffd28a', emissive: '#ffb347', emissiveIntensity: .7, roughness: .4, name: 'surround-beacon' });
/** One 3 m bay of a 2.2 m security fence along local x: a post at its −x end, top and foot rails and a see-through mesh. */
function fenceBay(g: T.Group) {
  box(g, [.12, 2.3, .12], [-1.5, 1.15, 0], dark, .03);
  for (const y of [.12, 2.18]) box(g, [3, .07, .07], [0, y, 0], dark, .02);
  box(g, [2.9, 2, .02], [0, 1.15, 0], fenceMesh, 0);
}
/** A pad-mounted transformer, 3 × 2.4 m: cooling fins both sides, three bushings on the roof (lit tips read at night). */
function transformer(g: T.Group) {
  box(g, [2.4, .2, 3.2], [0, .1, 0], kerb, .03);
  box(g, [1.8, 2.2, 2.6], [0, 1.3, 0], metal, .08);
  for (const x of [-1.05, 1.05]) for (let z = -1.05; z <= 1.06; z += .35) box(g, [.3, 1.8, .06], [x, 1.2, z], fin, 0);
  for (const z of [-.8, 0, .8]) {
    const b = new T.Mesh(new T.CylinderGeometry(.09, .16, 1.1, 8), trim); b.position.set(0, 2.95, z); g.add(b);
    box(g, [.16, .12, .16], [0, 3.55, z], dark, .02);
  }
}
/** A 5.2 m electric service van with a dark glazed cab at +z and an amber roof beacon. */
function serviceVan(g: T.Group) {
  box(g, [2, 2.1, 5.2], [0, 1.35, 0], trim, .25);
  box(g, [2.04, .8, 1.3], [0, 1.85, 2.05], dark, .12);
  box(g, [.5, .14, .3], [0, 2.47, 1.6], beacon, .04);
  for (const [x, z] of [[-.9, -1.7], [.9, -1.7], [-.9, 1.7], [.9, 1.7]]) { const w = new T.Mesh(new T.CylinderGeometry(.36, .36, .26, 14), dark); w.rotation.z = Math.PI / 2; w.position.set(x, .36, z); g.add(w); }
}
/** A 3.4 × 3 m gatehouse, glazed on its gate side (+x) and front (+z). */
function gatehouse(g: T.Group) {
  box(g, [3.4, 2.8, 3], [0, 1.4, 0], kerb, .08);
  box(g, [.06, 1.1, 2.4], [1.71, 1.65, 0], dark, 0); box(g, [2.8, 1.1, .06], [0, 1.65, 1.51], dark, 0);
  box(g, [3.9, .22, 3.5], [0, 2.91, 0], trim, .05);
}

/** Every placeable object by name: (group, seed k, the building's sign name, working yard). */
export type Lot = { label: string; work?: boolean };
export const KIT: Record<string, (g: T.Group, k: number, lot: Lot) => void> = {
  'slim-lamp': g => { box(g, [.14, 5, .14], [0, 2.5, 0], trim, .03); box(g, [.5, .12, .5], [0, 5, 0], lowLight, .04); },
  'way-sign': (g, _k, lot) => signPost(g, `${lot.label}  ↑`),
  sign: (g, _k, lot) => signPost(g, lot.work ? '回収・搬入口' : `${lot.label}  ひろば`),
  bollard, planter, cart, crates: crateStack, dock: loadingDock, kiosk: g => kiosk(g), bench: g => bench(g), stall, cafe: cafeSet,
  'bike-rack': bikeRack, charger: g => chargingPost(g), 'drone-pad': g => dronePad(g), shelter: (g, _k, lot) => shelter(g, lot.label),
  'fence-bay': fenceBay, transformer, 'service-van': serviceVan, gatehouse,
  lamp: g => streetLamp(g), step, deck: g => box(g, [8, .18, 5], [0, .09, 0], deckWood, .03), pergola,
  'low-light': g => { box(g, [.16, .8, .16], [0, .4, 0], dark, .04); box(g, [.26, .26, .26], [0, .9, 0], lowLight, .06); },
  // A 12 × 3 m raised planting bed (0.55 m) with a timber seat ledge along both long sides; trees stand in it at y + 0.55.
  'seat-bed': g => {
    box(g, [12, .55, 3], [0, .275, 0], kerb, .08); box(g, [11.7, .04, 2.7], [0, .57, 0], meadow, 0);
    for (const z of [-1.75, 1.75]) { box(g, [11.4, .35, .46], [0, .175, z], kerb, .03); box(g, [11.4, .1, .5], [0, .4, z], deckWood, .03); }
  },
  // A station gate canopy: a 10 × 22 m roof 4.2 m up on four slim corner columns (the middle stays clear for the door axis), with a
  // lit band along its front (+x) edge.
  canopy: g => {
    for (const x of [-4.2, 4.2]) for (const z of [-10, 10]) box(g, [.28, 4.2, .28], [x, 2.1, z], trim, .05);
    box(g, [10, .32, 22], [0, 4.36, 0], trim, .08); box(g, [.18, .12, 21], [4.95, 4.18, 0], lowLight, .02);
  },
};
export function placeObject(name: string, x: number, y: number, z: number, yaw: number, k: number, lot: Lot) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; g.name = `surround-${name}`;
  KIT[name](g, k, lot);
  return g;
}

// ---- trees, flowers, people ---------------------------------------------------------------------------------------------------
export type Tree = { x: number; y: number; z: number; h: number; crown: number; form: 'round' | 'clipped' | 'columnar'; planter?: boolean; /** Crown hue, saturation, lightness for a tree in season. */ tint?: readonly [number, number, number] };
export type Person = { x: number; y: number; z: number; yaw: number; walk: boolean };
const GREENS: [number, number, number][] = [[.27, .36, .36], [.25, .4, .42], [.29, .32, .32]];
export function plantTrees(root: T.Object3D, trees: Tree[]) {
  if (!trees.length) return;
  const crownGeo = new T.IcosahedronGeometry(1, 1), trunkGeo = new T.CylinderGeometry(.16, .26, 1, 6).translate(0, .5, 0);
  const crowns = new T.InstancedMesh(crownGeo, new T.MeshStandardMaterial({ color: '#ffffff', roughness: .9, flatShading: true }), trees.length * 3);
  const trunks = new T.InstancedMesh(trunkGeo, new T.MeshStandardMaterial({ color: '#776957', roughness: 1 }), trees.length);
  const d = new T.Object3D(), c = new T.Color();
  trees.forEach((t, i) => {
    const trunkH = t.form === 'columnar' ? t.h * .3 : t.h * .45;
    d.position.set(t.x, t.y, t.z); d.rotation.set(0, 0, 0); d.scale.set(1, trunkH + .3, 1); d.updateMatrix(); trunks.setMatrixAt(i, d.matrix);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.1 + i, off = t.form === 'clipped' ? 0 : t.crown * .35;
      const ry = t.form === 'columnar' ? (t.h - trunkH) * .5 : t.crown * .8;
      d.position.set(t.x + Math.cos(a) * off, t.y + trunkH + ry * (t.form === 'columnar' ? 1 : .9) + (j === 2 && t.form !== 'clipped' ? t.crown * .4 : 0), t.z + Math.sin(a) * off);
      const s = t.form === 'clipped' ? t.crown : t.crown * (j === 2 ? .8 : .95);
      d.scale.set(s, t.form === 'columnar' ? ry : s * .85, s); d.rotation.set(.2 * j, a, 0); d.updateMatrix();
      crowns.setMatrixAt(i * 3 + j, d.matrix);
      const [h, sa, l] = t.tint ?? (t.form === 'clipped' ? [.28, .34, .34] : GREENS[(i + j) % 3]);
      crowns.setColorAt(i * 3 + j, c.setHSL(h + rand(i * 3 + j) * .02, sa, l + rand(i + j * 7) * .06));
    }
  });
  crowns.name = 'surround-tree-crowns'; trunks.name = 'surround-tree-trunks';
  crowns.castShadow = trunks.castShadow = true; crowns.receiveShadow = true;
  root.add(crowns, trunks);
}
export function plantFlowers(root: T.Object3D, dots: [number, number, number, number][]) {
  if (!dots.length) return;
  const colours = ['#f2d7e2', '#f6e48a', '#ffffff', '#c9b8ec', '#f3a98c'].map(v => new T.Color(v));
  const mesh = new T.InstancedMesh(new T.SphereGeometry(.09, 6, 3).scale(1, .55, 1), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .8 }), dots.length), d = new T.Object3D();
  dots.forEach(([x, y, z, k], i) => { d.position.set(x, y + .12, z); d.scale.setScalar(.8 + rand(i) * .5); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, colours[k % colours.length]); });
  mesh.name = 'surround-flowers'; root.add(mesh);
}
/** `share`: how many of them wander between the spots (walkLife); 0 where everyone has something to do at their own place. */
export function placePeople(root: T.Object3D, people: Person[], share?: number, forbid?: (x: number, z: number) => boolean) {
  if (!people.length) return;
  const crowd = pedestrians(root, people.length, 'surround-people');
  addRotationMotion(root, walkLife(crowd, people, 1.05, { room: root, share, forbid }));
}

// ---- baked plans -----------------------------------------------------------------------------------------------------------------
/** A baked layout. Objects are [name, x, y, z, yaw, k]; shrubs [x, y, z, r, h]; flowers [x, y, z, k]. */
export type SurroundPlan = { site: string; variant: string; lot: Lot; finishes: FinishSpec[]; objects: [string, number, number, number, number, number][];
  trees: Tree[]; shrubs: [number, number, number, number, number][]; flowers: [number, number, number, number][]; people: Person[] };
export function buildSurroundings(plan: SurroundPlan) {
  const root = new T.Group(); root.name = 'lot-surroundings';
  for (const f of plan.finishes) root.add(finishMesh(f));
  for (const [name, x, y, z, yaw, k] of plan.objects) root.add(placeObject(name, x, y, z, yaw, k, plan.lot));
  plantTrees(root, plan.trees);
  if (plan.shrubs.length) plantShrubs(root, plan.shrubs);
  plantFlowers(root, plan.flowers);
  placePeople(root, plan.people);
  return root;
}
/** Hangs the owner-picked surroundings of rotation model `modelId` (if it has any) under `parent`, in world coordinates whatever
 *  `parent`'s own transform, so they show, hide and fade with it. `edit` trims the baked plan where a site draws its own ground. */
export function addLotSurroundings(parent: T.Object3D, modelId: string, edit = (plan: SurroundPlan) => plan) {
  const plan = LOT_SURROUNDINGS[modelId];
  if (!plan) return;
  const group = buildSurroundings(edit(plan));
  parent.updateWorldMatrix(true, false);
  group.applyMatrix4(parent.matrixWorld.clone().invert());
  parent.add(group);
}

// ---- Q04-B residents' square (rex 2026-12-05) -----------------------------------------------------------------------------------
/** The square round the sky village's gardens (the gardens: src/q04Courts.ts). Authored metres round the authored lot centre (cx, cz);
 *  the lot moves it with the model. `ground` is the height at metres from the centre. */
export function q04bSquare(cx: number, cz: number, ground: (x: number, z: number) => number) {
  const root = new T.Group(), kit = new T.Group(), trees: Tree[] = [], lot: Lot = { label: '空中の村' };
  root.name = 'q04b-square';
  // The village square (rex 2026-12-05, option A of the moved-lot paving): the rest of the 86 m lot stays paved as the residents' square,
  // framed by raised seat beds with trees along its four edges (open on the three ways in), corner trees in planters, lamps, bike
  // racks by two path mouths and a café corner, all on the sampled ground.
  const E = 37, square: [string, number, number, number][] = [], F = (x: number, z: number) => ground(x - cx, z - cz);
  const tree = (x: number, z: number, up: number, h: number, crown: number) => trees.push({ x, y: F(x, z) + up, z, h, crown, form: 'round' });
  for (const side of [-1, 1]) {
    const beds = side < 0 ? [-17, 17] : [-17, 0, 17]; // the way from the neighbours' court comes in at the north
    for (const along of beds) square.push(['seat-bed', cx + along, cz + side * E, 0]);
    for (const along of [-21, 21]) square.push(['seat-bed', cx + side * E, cz + along, Math.PI / 2]);
    for (const along of [-1, 1]) {
      square.push(['planter', cx + side * E, cz + along * E, 0], ['slim-lamp', cx + side * (E - 4.5), cz + along * (E - 4.5), 0]);
      square.push(['bike-rack', cx + side * (E + 1), cz + along * 8.5, Math.PI / 2]);
    }
    for (const along of beds) for (const dx of [-4, 0, 4]) tree(cx + along + dx, cz + side * E, .5, 6.2 + rand(along + dx) * 1.2, 2.1);
    for (const along of [-21, 21]) for (const dz of [-4, 0, 4]) tree(cx + side * E, cz + along + dz, .5, 6.2 + rand(along * 3 + dz) * 1.2, 2.1);
    for (const along of [-1, 1]) tree(cx + side * E, cz + along * E, .5, 5.6, 1.9);
  }
  square.push(['cafe', cx + 29, cz - 29, Math.PI / 4], ['kiosk', cx - 30, cz + 30, -3 * Math.PI / 4]);
  square.forEach(([name, x, z, yaw], k) => kit.add(placeObject(name, x, F(x, z), z, yaw, 20 + k, lot)));
  root.add(...bake(kit));
  plantTrees(root, trees);
  const people: Person[] = [];
  // On the square: a few residents crossing and at the café corner.
  for (const [x, z, yaw, walk] of [[34, -2, 1.6, true], [-35, 3, -1.5, true], [26, -24, .8, false], [24, -27, 3.9, false], [-12, 33, 0, true], [10, -33, 3.1, true]] as const)
    people.push({ x: cx + x, y: F(cx + x, cz + z), z: cz + z, yaw, walk });
  placePeople(root, people);
  return root;
}
