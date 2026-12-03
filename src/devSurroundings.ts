// DEV-only surroundings calibration (owner task, 2026-12-03): three systematic surroundings variants per model, so the owner's picks
// can be distilled into review principles. `?rotation&nopanel&jump=Q04:A&calib=q04a:v2` (v0 = main as is). Nothing here ships: main.ts
// imports it only under import.meta.env.DEV with `calib`. The building, its scale and its placement are never touched; every variant
// only adds to the ground between the building and its road, and only where the topmost ground is open lawn or the model's own plaza.
// Levels per dimension (same definitions for all three models; docs: artifacts/surroundings-calibration/report.md):
//   D1 ground   v1 crisp 2.5 m stone band + one flush paved threshold     v2 wide textured apron, bollard edge, tactile strips     v3 no hard paving, meadow to the rim, stepping stones and a timber deck
//   D2 density  v1 ≤ 10 objects                                           v2 ≈ 60 objects (stalls, café, racks, chargers, shelter)  v3 ≈ 15 quiet objects (benches, low bollard lights)
//   D3 green    v1 none / one strict row of clipped trees                 v2 planter trees set in the paving                       v3 groves, shrub bands, flower meadow
//   D4 activity v1 passing through                                        v2 gathering and waiting (Q08: working)                  v3 lingering and resting
// After building, a computed check (window.__calibReport) measures every object's base against the ground under its footprint and
// tests its box against every other solid mesh nearby (building, roads, kerbs, existing furniture, trees, the other new objects).
import * as T from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import { box, dark, trim } from './cityRig.ts';
import { plantShrubs } from './coastalCanopy.ts';
import { pedestrians } from './mobility.ts';
import { bench, chargingPost, dronePad, kiosk, shelter, signPost, stall, streetLamp } from './siteSurrounds.ts';

type Site = {
  key: string; model: string; x: number; z: number;
  /** Building ground edge and zone edge (metres from the centre). */
  r0: number; r1: number;
  /** Entrance side as a bearing range (radians, x = cos, z = sin) and the threshold's bearing. */
  front: [number, number]; door: number;
  /** The model's own plaza counts as ground between these heights (Q08-A). */
  plaza?: [number, number];
  /** Q08: the forecourt is a working yard rather than a gathering place. */
  work?: boolean;
  label: string;
};
const deg = (d: number) => d * Math.PI / 180;
export const CALIB_SITES: Record<string, Site> = {
  // Q04-A: the landward (east) side is the shared Q04 road, which the Q03-B road task reworks next, so the calibration zone is the
  // open seaward lawn and the waterfront promenade is the 'road' it meets.
  q04a: { key: 'q04a', model: 'q04a-suspended-pod-tower', x: -520, z: 184, r0: 45.5, r1: 76, front: [deg(118), deg(252)], door: deg(185), label: '一人部屋の塔' },
  // Q05-A: the south park path (park-south-access) comes in on bearing 150°.
  q05a: { key: 'q05a', model: 'q05a-reverse-ac-2127', x: -210, z: -135, r0: 28.5, r1: 62, front: [deg(100), deg(205)], door: deg(150), label: '逆向き冷房塔' },
  // Q08-A: the lot's plaza (GLB, y 1.3) and the planted band inside the ring street; the threshold meets the west spur's crossing.
  q08a: { key: 'q08a', model: 'q10a-solar-furnace-nocrown', x: 240, z: 405, r0: 64, r1: 93.5, front: [deg(-135), deg(-45)], door: deg(-90), plaza: [1.2, 1.4], work: true, label: '光の炉' },
};

// ---- materials (kit colours; new ones only for ground finishes) ------------------------------------------------------------
const stoneBand = new T.MeshStandardMaterial({ color: '#a9aeae', roughness: .62, name: 'calib-stone' });
const seamDark = new T.MeshStandardMaterial({ color: '#f6f5f0', roughness: .6, name: 'calib-seam' });
const warmPave = new T.MeshStandardMaterial({ color: '#c99f7c', roughness: .78, name: 'calib-warm-paving' });
const tactile = new T.MeshStandardMaterial({ color: '#e6c25a', roughness: .7, name: 'calib-tactile' });
const deckWood = new T.MeshStandardMaterial({ color: '#b08359', roughness: .75, name: 'calib-deck' });
const stepStone = new T.MeshStandardMaterial({ color: '#e3ded3', roughness: .7, name: 'calib-step' });
const meadow = new T.MeshStandardMaterial({ color: '#8fb36f', roughness: .95, name: 'calib-meadow' });
const kerb = new T.MeshStandardMaterial({ color: '#f4f2ec', roughness: .55, name: 'calib-kerb' });
const crate = ['#d98e5f', '#6f9fb8', '#e3c46b', '#8bb58a'].map(color => new T.MeshStandardMaterial({ color, roughness: .7 }));
const parasol = ['#e98f7f', '#f1c86a', '#7fb7d9'].map(color => new T.MeshStandardMaterial({ color, roughness: .7 }));
const lowLight = new T.MeshStandardMaterial({ color: '#fff6e0', emissive: '#ffe2a8', emissiveIntensity: .5, roughness: .4 });
for (const [m, k] of [[stoneBand, 1], [warmPave, 1], [meadow, 1], [seamDark, 2], [tactile, 2]] as const) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2 * k; }

const rand = (k: number) => { const v = Math.sin(k * 78.233 + 12.9898) * 43758.5453; return v - Math.floor(v); };

// ---- ground probe ----------------------------------------------------------------------------------------------------------
const shown = (o: T.Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
type Hit = { y: number; ok: boolean; what: string };

class Ground {
  private ray = new T.Raycaster();
  private meshes: T.Mesh[] = [];
  constructor(private scene: T.Object3D, private site: Site, private modelRoot: T.Object3D) { this.refresh(); }
  refresh() {
    const { x, z, r1 } = this.site, sphere = new T.Sphere();
    this.meshes = [];
    this.scene.updateMatrixWorld(true);
    this.scene.traverse(o => {
      if (!(o instanceof T.Mesh) || o instanceof T.InstancedMesh || !shown(o)) return;
      // Our own objects are never ground; our ground finishes are.
      if (!o.name.startsWith('calib-ground')) for (let p: T.Object3D | null = o.parent; p; p = p.parent) if (p.name === 'calib-variant') return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      sphere.copy(o.geometry.boundingSphere!).applyMatrix4(o.matrixWorld);
      if (Math.hypot(sphere.center.x - x, sphere.center.z - z) - sphere.radius < r1 + 15) this.meshes.push(o);
    });
    // Thousands of probes per variant: BVH raycasts on these meshes only (DEV; the scene's own raycast stays untouched).
    for (const m of this.meshes) { (m.geometry as any).boundsTree ??= new MeshBVH(m.geometry); m.raycast = acceleratedRaycast; }
    (this.ray as any).firstHitOnly = true;
  }
  /** The topmost surface under (x, z) below 30 m; ok when it is open lawn, the model's plaza, or a calibration ground finish. */
  at(px: number, pz: number): Hit {
    this.ray.set(new T.Vector3(px, 30, pz), new T.Vector3(0, -1, 0));
    const hit = this.ray.intersectObjects(this.meshes, false)[0];
    if (!hit) return { y: 0, ok: false, what: 'none' };
    const o = hit.object, name = o.name || o.parent?.name || '';
    const plaza = this.site.plaza;
    let inModel = false; for (let p: T.Object3D | null = o; p; p = p.parent) if (p === this.modelRoot) inModel = true;
    const ok = /^(TERRAIN|PHASE03C_LANDSCAPE)/.test(name) || /^calib-ground/.test(name) ||
      (!!plaza && inModel && hit.point.y >= plaza[0] && hit.point.y <= plaza[1] && (hit.face?.normal ? hit.face.normal.clone().transformDirection(o.matrixWorld).y > .97 : false));
    return { y: hit.point.y, ok, what: name };
  }
}

// ---- solids: everything a new object must not cut into --------------------------------------------------------------------
/** Every visible solid near the site that is not ground: meshes (tested exactly with a BVH) and instanced meshes (per instance,
 *  as an upright cylinder inscribed in the instance box, which fits trees, plinths, figures and shrubs). Our own variant is left out. */
class Solids {
  meshes: { mesh: T.Mesh; box: T.Box3; bvh?: MeshBVH; inModel: boolean }[] = [];
  circles: { name: string; x: number; z: number; r: number; y0: number; y1: number }[] = [];
  constructor(scene: T.Object3D, private site: Site, modelRoot: T.Object3D, private ours: T.Object3D) {
    scene.updateMatrixWorld(true);
    const zone = new T.Box3(new T.Vector3(site.x - site.r1 - 8, -5, site.z - site.r1 - 8), new T.Vector3(site.x + site.r1 + 8, 90, site.z + site.r1 + 8));
    scene.traverse(o => {
      if (!(o instanceof T.Mesh) || !shown(o)) return;
      for (let p: T.Object3D | null = o; p; p = p.parent) if (p === ours) return;
      if (/^(TERRAIN|PHASE03C_LANDSCAPE|WATER)/.test(o.name) || o.name.startsWith('calib-ground')) return;
      if (o instanceof T.InstancedMesh) {
        const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
        const m = new T.Matrix4();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m); const b = g.boundingBox!.clone().applyMatrix4(m).applyMatrix4(o.matrixWorld);
          if (b.isEmpty() || !b.intersectsBox(zone) || b.max.y - b.min.y < .05) continue;
          const c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3());
          this.circles.push({ name: o.name || o.parent?.name || 'instanced', x: c.x, z: c.z, r: Math.min(s.x, s.z) / 2, y0: b.min.y, y1: b.max.y });
        }
        return;
      }
      const b = new T.Box3().setFromObject(o);
      if (!b.intersectsBox(zone)) return;
      let inModel = false; for (let p: T.Object3D | null = o; p; p = p.parent) if (p === modelRoot) inModel = true;
      this.meshes.push({ mesh: o, box: b, inModel });
    });
  }
  /** Names of every solid that `b` (world box) cuts. */
  hits(b: T.Box3) {
    const out: string[] = [], inv = new T.Matrix4(), local = new T.Box3(), identity = new T.Matrix4();
    for (const s of this.meshes) {
      if (!s.box.intersectsBox(b)) continue;
      s.bvh ??= new MeshBVH(s.mesh.geometry);
      inv.copy(s.mesh.matrixWorld).invert(); local.copy(b).applyMatrix4(inv);
      if (s.bvh.intersectsBox(local, identity)) out.push(`${s.mesh.name || s.mesh.parent?.name || 'mesh'}${s.inModel ? ' (building)' : ''}`);
    }
    for (const c of this.circles) {
      if (c.y1 < b.min.y || c.y0 > b.max.y) continue;
      const dx = Math.max(b.min.x - c.x, 0, c.x - b.max.x), dz = Math.max(b.min.z - c.z, 0, c.z - b.max.z);
      if (dx * dx + dz * dz < c.r * c.r) out.push(c.name);
    }
    return out;
  }
}
/** An object's world box from 4 cm above its base (so standing on the ground is not cutting it), shrunk 2 cm. */
function standBox(o: T.Object3D, base: number) {
  o.updateMatrixWorld(true);
  const b = new T.Box3().setFromObject(o); b.min.y = Math.max(b.min.y, base + .04); b.expandByScalar(-.02); return b;
}
const trunkBox = (x: number, y: number, z: number, h: number) => new T.Box3(new T.Vector3(x - .3, y + .04, z - .3), new T.Vector3(x + .3, y + h * .45, z + .3));
const figureBox = (x: number, y: number, z: number) => new T.Box3(new T.Vector3(x - .22, y + .04, z - .22), new T.Vector3(x + .22, y + 1.7, z + .22));

// ---- placement --------------------------------------------------------------------------------------------------------------
type Placed = { name: string; root: T.Object3D; half: [number, number]; base: number; x: number; z: number; yaw: number };
type Tree = { x: number; y: number; z: number; h: number; crown: number; form: 'round' | 'clipped' | 'columnar'; planter?: boolean };
type Person = { x: number; y: number; z: number; yaw: number; walk: boolean };

class Layout {
  placed: Placed[] = [];
  trees: Tree[] = [];
  people: Person[] = [];
  shrubs: [number, number, number, number, number][] = [];
  flowers: [number, number, number, number][] = [];
  skipped = 0;
  root = new T.Group();
  solids!: Solids;
  constructor(public site: Site, public ground: Ground, private scene: T.Object3D, private modelRoot: T.Object3D) { this.root.name = 'calib-variant'; }
  /** Call after the ground finishes are down: they become ground, everything else nearby becomes a solid. */
  ready() { this.ground.refresh(); this.solids = new Solids(this.scene, this.site, this.modelRoot, this.root); }
  polar(a: number, r: number) { return [this.site.x + Math.cos(a) * r, this.site.z + Math.sin(a) * r] as const; }
  /** Footprint test: centre and four corners on allowed ground within 8 cm of each other; returns the mean ground height. */
  footprint(x: number, z: number, yaw: number, hx: number, hz: number) {
    const c = Math.cos(yaw), s = Math.sin(yaw), ys: number[] = [];
    for (const [u, v] of [[0, 0], [hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz]]) {
      const h = this.ground.at(x + u * c + v * s, z - u * s + v * c);
      if (!h.ok) return null;
      ys.push(h.y);
    }
    if (Math.max(...ys) - Math.min(...ys) > .08) return null;
    return ys.reduce((a, b) => a + b) / ys.length;
  }
  private boxes: T.Box3[] = [];
  private free(b: T.Box3) { return !this.solids.hits(b).length && this.boxes.every(o => !o.intersectsBox(b)); }
  /** Places a kit object at (x, z) facing yaw; skipped (and counted) when its footprint is not open, flat ground or it would cut
   *  into anything (building, road kerbs, furniture, trees, figures, the other new objects). */
  put(name: string, x: number, z: number, yaw: number, half: [number, number], build: (g: T.Group) => void) {
    const y = this.footprint(x, z, yaw, half[0], half[1]);
    if (y === null) { this.skipped++; return false; }
    const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = yaw; g.name = `calib-${name}`;
    build(g); this.root.add(g);
    const b = standBox(g, y);
    if (!this.free(b)) { this.root.remove(g); this.skipped++; return false; }
    this.boxes.push(b);
    this.placed.push({ name, root: g, half, base: y, x, z, yaw });
    return true;
  }
  putPolar(name: string, a: number, r: number, half: [number, number], build: (g: T.Group) => void, turn = 0) {
    const [x, z] = this.polar(a, r);
    // Faces the building (local +z towards the centre) unless turned.
    return this.put(name, x, z, Math.atan2(this.site.x - x, this.site.z - z) + turn, half, build);
  }
  tree(x: number, z: number, h: number, crown: number, form: Tree['form']) {
    const y = this.footprint(x, z, 0, .5, .5);
    if (y === null) { this.skipped++; return false; }
    const b = trunkBox(x, y, z, h);
    // Crowns may touch each other; trunks keep clear of everything and other crowns' trunks.
    if (!this.free(b) || this.trees.some(t => Math.hypot(t.x - x, t.z - z) < 1.4)) { this.skipped++; return false; }
    this.boxes.push(b);
    this.trees.push({ x, y, z, h, crown, form }); return true;
  }
  person(x: number, z: number, yaw: number, walk = false) {
    const y = this.footprint(x, z, yaw, .25, .25);
    if (y === null) return false;
    const b = figureBox(x, y, z);
    if (!this.free(b)) return false;
    this.boxes.push(b);
    this.people.push({ x, y, z, yaw, walk }); return true;
  }
  shrub(x: number, z: number, r: number, h: number) {
    const y = this.footprint(x, z, 0, r * .7, r * .7);
    if (y === null) return false;
    const b = new T.Box3(new T.Vector3(x - r * .7, y + .04, z - r * .7), new T.Vector3(x + r * .7, y + h, z + r * .7));
    if (!this.free(b)) return false;
    this.boxes.push(b);
    this.shrubs.push([x, y, z, r, h]); return true;
  }
  /** Tries `make` with fresh random draws until `want` of them succeed or `tries` run out; returns how many succeeded. */
  scatter(want: number, tries: number, seed: number, make: (k: number) => boolean) {
    let got = 0; for (let k = 0; k < tries && got < want; k++) if (make(seed + k * 7)) got++; return got;
  }
}

// ---- draped ground finishes -------------------------------------------------------------------------------------------------
/** A finish draped 3 cm over allowed ground across the polar patch [a0, a1] × [r0, r1]; cells with any blocked corner are left out. */
function drape(ground: Ground, site: Site, a0: number, a1: number, r0: number, r1: number, material: T.Material, name: string, lift = .03, step = 1.2) {
  const na = Math.max(1, Math.ceil(Math.abs(a1 - a0) * (r0 + r1) / 2 / step)), nr = Math.max(1, Math.ceil((r1 - r0) / step));
  const pos: number[] = [], idx: number[] = [], ok: boolean[] = [];
  for (let i = 0; i <= na; i++) for (let j = 0; j <= nr; j++) {
    const a = a0 + (a1 - a0) * i / na, r = r0 + (r1 - r0) * j / nr, x = site.x + Math.cos(a) * r, z = site.z + Math.sin(a) * r, h = ground.at(x, z);
    pos.push(x, h.y + lift, z); ok.push(h.ok);
  }
  for (let i = 0; i < na; i++) for (let j = 0; j < nr; j++) {
    const k = i * (nr + 1) + j, q = [k, k + 1, k + nr + 1, k + nr + 2];
    if (q.every(v => ok[v])) idx.push(k, k + nr + 1, k + 1, k + 1, k + nr + 1, k + nr + 2);
  }
  return finishGeometry(pos, idx, material, name);
}
/** A straight band from polar (a, r0) to (a, r1), `half` wide, draped the same way. */
function strip(ground: Ground, site: Site, a: number, r0: number, r1: number, half: number, material: T.Material, name: string, lift = .03, step = 1) {
  const n = Math.max(1, Math.ceil((r1 - r0) / step)), m = Math.max(1, Math.ceil(2 * half / step)), pos: number[] = [], idx: number[] = [], ok: boolean[] = [];
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const r = r0 + (r1 - r0) * i / n, t = -half + 2 * half * j / m, x = site.x + c * r - s * t, z = site.z + s * r + c * t, h = ground.at(x, z);
    pos.push(x, h.y + lift, z); ok.push(h.ok);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const k = i * (m + 1) + j, q = [k, k + 1, k + m + 1, k + m + 2];
    if (q.every(v => ok[v])) idx.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1);
  }
  return finishGeometry(pos, idx, material, name);
}
function finishGeometry(pos: number[], idx: number[], material: T.Material, name: string) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal;
  if (n.count && idx.length && n.getY(idx[0]) < 0) { (g.index!.array as Uint32Array | Uint16Array).reverse(); g.computeVertexNormals(); }
  const mesh = new T.Mesh(g, material); mesh.name = `calib-ground-${name}`; mesh.receiveShadow = true;
  return mesh;
}

// ---- small props not in the kit -----------------------------------------------------------------------------------------------
function bollard(g: T.Group, lit = false) {
  box(g, [.22, .9, .22], [0, .45, 0], dark, .05);
  if (lit) box(g, [.26, .14, .26], [0, .92, 0], lowLight, .04);
}
function cafeSet(g: T.Group, k: number) {
  const top = new T.Mesh(new T.CylinderGeometry(.6, .6, .06, 14), trim); top.position.y = .75; g.add(top);
  box(g, [.1, .75, .1], [0, .37, 0], dark, .02);
  for (const a of [0, Math.PI]) box(g, [.42, .45, .42], [Math.sin(a) * .9, .22, Math.cos(a) * .9], trim, .05);
  box(g, [.06, 2.3, .06], [0, 1.15, 0], dark, .01);
  const shade = new T.Mesh(new T.ConeGeometry(1.5, .5, 12), parasol[k % parasol.length]); shade.position.y = 2.45; g.add(shade);
}
function bikeRack(g: T.Group) { for (const x of [-1.2, -.4, .4, 1.2]) box(g, [.08, .8, 1.6], [x, .4, 0], dark, .02); }
function crateStack(g: T.Group, k: number) {
  box(g, [1.2, .9, 1.2], [0, .45, 0], crate[k % 4], .06); box(g, [1.2, .9, 1.2], [.1, 1.35, .05], crate[(k + 1) % 4], .06);
}
function cart(g: T.Group, k: number) {
  box(g, [1.6, .5, 2.6], [0, .55, 0], trim, .15); box(g, [1.5, .7, 1.4], [0, 1.15, -.4], crate[k % 4], .08);
  for (const [x, z] of [[-.7, -1], [.7, -1], [-.7, 1], [.7, 1]]) { const w = new T.Mesh(new T.CylinderGeometry(.3, .3, .2, 12), dark); w.rotation.z = Math.PI / 2; w.position.set(x, .3, z); g.add(w); }
}
function loadingDock(g: T.Group) {
  box(g, [6, .12, 4], [0, .06, 0], seamDark, .02);
  for (const x of [-3, 3]) box(g, [.14, 3, .14], [x, 1.5, -1.8], trim, .03);
  box(g, [6.6, .16, 4.4], [0, 3.05, 0], trim, .05);
}
function deck(g: T.Group, w: number, d: number) { box(g, [w, .18, d], [0, .09, 0], deckWood, .03); }
function pergola(g: T.Group) {
  for (const x of [-2.4, 2.4]) for (const z of [-1.4, 1.4]) box(g, [.16, 2.8, .16], [x, 1.4, z], deckWood, .03);
  for (let x = -2.6; x <= 2.61; x += .65) box(g, [.12, .14, 3.4], [x, 2.85, 0], deckWood, .02);
}
function lowLamp(g: T.Group) { box(g, [.16, .8, .16], [0, .4, 0], dark, .04); box(g, [.26, .26, .26], [0, .9, 0], lowLight, .06); }
function slimLamp(g: T.Group) { box(g, [.14, 5, .14], [0, 2.5, 0], trim, .03); box(g, [.5, .12, .5], [0, 5, 0], lowLight, .04); }

// ---- trees, people ---------------------------------------------------------------------------------------------------------
const GREENS: [number, number, number][] = [[.27, .36, .36], [.25, .4, .42], [.29, .32, .32]];
function plantTrees(root: T.Object3D, trees: Tree[]) {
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
      const [h, sa, l] = t.form === 'clipped' ? [.28, .34, .34] : GREENS[(i + j) % 3];
      crowns.setColorAt(i * 3 + j, c.setHSL(h + rand(i * 3 + j) * .02, sa, l + rand(i + j * 7) * .06));
    }
  });
  crowns.name = 'calib-tree-crowns'; trunks.name = 'calib-tree-trunks';
  crowns.castShadow = trunks.castShadow = true; crowns.receiveShadow = true;
  root.add(crowns, trunks);
}
function plantFlowers(root: T.Object3D, dots: [number, number, number, number][]) {
  if (!dots.length) return;
  const colours = ['#f2d7e2', '#f6e48a', '#ffffff', '#c9b8ec', '#f3a98c'].map(v => new T.Color(v));
  const mesh = new T.InstancedMesh(new T.SphereGeometry(.09, 6, 3).scale(1, .55, 1), new T.MeshStandardMaterial({ color: '#ffffff', roughness: .8 }), dots.length), d = new T.Object3D();
  dots.forEach(([x, y, z, k], i) => { d.position.set(x, y + .12, z); d.scale.setScalar(.8 + rand(i) * .5); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, colours[k % colours.length]); });
  mesh.name = 'calib-flowers'; root.add(mesh);
}
function placePeople(root: T.Object3D, people: Person[]) {
  if (!people.length) return;
  const crowd = pedestrians(root, people.length, 'calib-people'), pose = new T.Object3D();
  people.forEach((p, i) => { pose.position.set(p.x, p.y, p.z); pose.rotation.set(0, p.yaw, 0); pose.scale.setScalar(1.05); crowd.set(i, pose); crowd.gait(i, p.walk ? i * 1.7 : 0, p.walk ? .45 : 0); });
  crowd.flush();
}

// ---- the three variants ------------------------------------------------------------------------------------------------------
const span = (s: Site) => { let [a0, a1] = s.front; if (a1 < a0) a1 += Math.PI * 2; return [a0, a1] as const; };
const label = (g: T.Group, text: string) => signPost(g, text);
const across = (a: number) => [-Math.sin(a), Math.cos(a)] as const;

/** V1 minimal and clean. D1 crisp grey band + one flush threshold with white seams; D2 ≤ 10 objects; D3 one strict row of clipped
 *  trees; D4 passing through. */
function v1(L: Layout) {
  const { site, ground, root } = L, [ux, uz] = across(site.door);
  root.add(drape(ground, site, 0, Math.PI * 2, site.r0, site.r0 + 3, stoneBand, 'band', .03, 1.4));
  root.add(strip(ground, site, site.door, site.r0 - 1, site.r1, 3, stoneBand, 'threshold'));
  for (const t of [-3.15, 3.15]) { const seam = strip(ground, site, site.door, site.r0 + 2.5, site.r1, .12, seamDark, 'seam', .045, .8); seam.position.set(ux * t, 0, uz * t); root.add(seam); }
  L.ready();
  for (let r = site.r0 + 6; r < site.r1 - 2; r += 7) for (const side of [-1, 1]) { const [x, z] = L.polar(site.door, r); L.tree(x + ux * side * 6.5, z + uz * side * 6.5, 5, 1.4, 'clipped'); }
  let lamps = 0;
  for (let r = site.r0 + 9.5; r < site.r1 - 1 && lamps < 6; r += 14) for (const side of [-1, 1]) {
    const [x, z] = L.polar(site.door, r); if (L.put('slim-lamp', x + ux * side * 4.4, z + uz * side * 4.4, site.door, [.2, .2], slimLamp)) lamps++;
  }
  for (const r of [site.r1 - 4, site.r1 - 8, site.r0 + 6]) { const [x, z] = L.polar(site.door, r); if (L.put('sign', x + ux * 4.6, z + uz * 4.6, Math.atan2(site.x - x, site.z - z) + Math.PI, [.4, .2], g => label(g, `${site.label}  ↑`))) break; }
  L.scatter(8, 60, 11, k => {
    const r = site.r0 + 3 + rand(k) * (site.r1 - site.r0 - 5), t = (rand(k + 1) - .5) * 4.4, [x, z] = L.polar(site.door, r);
    return L.person(x + ux * t, z + uz * t, Math.atan2(Math.cos(site.door), Math.sin(site.door)) + (k % 2 ? 0 : Math.PI), true);
  });
}

/** V2 lived-in and dense. D1 one wide warm apron over the whole front, tactile strip and bollard edge; D2 ≈ 60 objects; D3 trees in
 *  planters set in the paving; D4 gathering and waiting (Q08: working). */
function v2(L: Layout) {
  const { site, ground, root } = L, [a0, a1] = span(site), width = a1 - a0;
  const depth = Math.min(18, site.r1 - site.r0 - 1.5), outer = site.r0 + depth;
  root.add(drape(ground, site, a0, a1, site.r0, outer, warmPave, 'apron', .03, 1.2));
  root.add(drape(ground, site, a0, a1, outer - 1.2, outer - .6, tactile, 'tactile', .045, .6));
  root.add(strip(ground, site, site.door, outer - .5, site.r1, 3.5, warmPave, 'threshold'));
  L.ready();
  const onApron = (k: number, from = .08, to = .92) => { const a = a0 + width * (from + (to - from) * rand(k)), r = site.r0 + 2 + rand(k + 1) * (depth - 4); return [a, r] as const; };
  for (let a = a0 + .015; a < a1; a += 2.6 / outer) L.putPolar('bollard', a, outer + .25, [.15, .15], g => bollard(g));
  L.scatter(10, 80, 100, k => {
    const [a, r] = onApron(k), [x, z] = L.polar(a, r);
    if (!L.put('planter', x, z, 0, [1.35, 1.35], g => { box(g, [2.6, .55, 2.6], [0, .27, 0], kerb, .08); box(g, [2.3, .05, 2.3], [0, .56, 0], meadow, 0); })) return false;
    L.trees.push({ x, y: L.placed.at(-1)!.base + .58, z, h: 6, crown: 1.9, form: 'round', planter: true }); return true;
  });
  const lot = (want: number, name: string, half: [number, number], build: (g: T.Group, k: number) => void, seed: number, from = .05, to = .95, turn = 0) =>
    L.scatter(want, want * 12, seed, k => { const [a, r] = onApron(k, from, to); return L.putPolar(name, a, r, half, g => build(g, k), turn); });
  if (site.work) {
    lot(6, 'cart', [.9, 1.4], cart, 200, .05, .5);
    lot(10, 'crates', [.7, .7], crateStack, 300, .45, .95);
    lot(2, 'dock', [3.4, 2.3], loadingDock, 400, .2, .8);
    lot(3, 'kiosk', [1.9, 1.6], kiosk, 500);
    lot(4, 'bench', [1.3, .4], g => bench(g), 600);
  } else {
    lot(8, 'stall', [1.5, 1.1], stall, 200, .05, .55);
    lot(9, 'cafe', [1.6, 1.6], cafeSet, 300, .5, .95);
    lot(3, 'kiosk', [1.9, 1.6], kiosk, 400);
    lot(10, 'bench', [1.3, .4], g => bench(g), 500);
  }
  lot(3, 'bike-rack', [1.4, .9], bikeRack, 700, .02, .25);
  lot(5, 'charger', [.22, .2], chargingPost, 800, .75, .98);
  lot(1, 'drone-pad', [3.6, 3], dronePad, 900, .6, .95);
  L.scatter(1, 30, 1000, k => L.putPolar('shelter', site.door + (rand(k) - .5) * 14 / outer, outer - 2.4, [2.8, 1.2], g => shelter(g, site.label), Math.PI));
  L.scatter(2, 30, 1100, k => L.putPolar('sign', a0 + width * rand(k), outer - 1.6, [.3, .2], g => label(g, site.work ? '回収・搬入口' : `${site.label}  ひろば`), Math.PI));
  L.scatter(6, 60, 1200, k => L.putPolar('lamp', a0 + width * rand(k), site.r0 + 3 + rand(k + 1) * (depth - 5), [.3, .3], streetLamp));
  L.scatter(90, 600, 1300, k => { const [a, r] = onApron(k, .02, .98), [x, z] = L.polar(a, r); return L.person(x, z, rand(k + 2) * Math.PI * 2, k % 3 === 0); });
}

/** V3 green-heavy. D1 no hard paving: meadow to the building's edge, stepping stones, a timber deck; D2 ≈ 15 quiet objects; D3 groves,
 *  shrub bands and a flower meadow; D4 lingering and resting. */
function v3(L: Layout) {
  const { site, ground, root } = L, [a0, a1] = span(site), width = a1 - a0, [ux, uz] = across(site.door);
  root.add(drape(ground, site, 0, Math.PI * 2, site.r0, site.r1 - .5, meadow, 'meadow', .025, 1.6));
  L.ready();
  for (let r = site.r0 + 1.4, k = 0; r < site.r1 - 1; r += 1.5, k++) {
    const t = Math.sin(k * .7) * 1.6, [x, z] = L.polar(site.door, r);
    L.put('step', x + ux * t, z + uz * t, site.door + rand(k) * .3, [.55, .4], g => { const m = new T.Mesh(new T.CylinderGeometry(.6, .62, .08, 10), stepStone); m.scale.set(1, 1, .75); m.position.y = .04; g.add(m); });
  }
  L.scatter(1, 30, 50, k => L.putPolar('deck', site.door + (8 + rand(k) * 6) / site.r0, site.r0 + 5 + rand(k + 1) * 6, [4, 2.5], g => deck(g, 8, 5)));
  L.scatter(1, 30, 60, k => L.putPolar('pergola', site.door - (8 + rand(k) * 8) / site.r0, site.r0 + 5 + rand(k + 1) * 8, [2.7, 1.7], pergola, Math.PI / 2));
  L.scatter(7, 80, 70, k => L.putPolar('bench', a0 + width * rand(k), site.r0 + 6 + rand(k + 1) * (site.r1 - site.r0 - 9), [1.3, .4], g => bench(g), Math.PI));
  for (let r = site.r0 + 4; r < site.r1 - 2; r += 7) for (const side of [-1, 1]) { const [x, z] = L.polar(site.door, r); L.put('low-light', x + ux * side * 3, z + uz * side * 3, 0, [.15, .15], lowLamp); }
  // Groves all round (the door's stone line stays open), each ringed by shrubs; then loose trees between them.
  let k = 0;
  L.scatter(20, 140, 200, g => {
    const a = rand(g) * Math.PI * 2, r = site.r0 + 5 + rand(g + 1) * (site.r1 - site.r0 - 8), [gx, gz] = L.polar(a, r);
    if (Math.abs(Math.atan2(Math.sin(a - site.door), Math.cos(a - site.door))) * r < 7 || !ground.at(gx, gz).ok) return false;
    let n = 0;
    for (let t = 0; t < 9; t++, k++) { const ta = rand(k + 300) * Math.PI * 2, tr = 1 + rand(k + 310) * 5; if (L.tree(gx + Math.cos(ta) * tr, gz + Math.sin(ta) * tr, 6 + rand(k + 320) * 5, 1.9 + rand(k + 330) * 1.4, k % 6 === 0 ? 'columnar' : 'round')) n++; }
    for (let t = 0; t < 12; t++, k++) { const ta = rand(k + 400) * Math.PI * 2, tr = 5.5 + rand(k + 410) * 3; L.shrub(gx + Math.cos(ta) * tr, gz + Math.sin(ta) * tr, 1.1 + rand(k) * .6, .9 + rand(k + 1) * .5); }
    return n >= 3;
  });
  L.scatter(40, 400, 2000, q => { const a = rand(q) * Math.PI * 2, r = site.r0 + 3 + rand(q + 1) * (site.r1 - site.r0 - 5), [x, z] = L.polar(a, r);
    if (Math.abs(Math.atan2(Math.sin(a - site.door), Math.cos(a - site.door))) * r < 5) return false;
    return L.shrub(x, z, .9 + rand(q + 2) * .5, .7 + rand(q + 3) * .4); });
  for (let i = 0; i < 900; i++) {
    const a = rand(i + 600) * Math.PI * 2, r = site.r0 + 1 + rand(i + 700) * (site.r1 - site.r0 - 2), [x, z] = L.polar(a, r), h = ground.at(x, z);
    if (h.ok && /calib-ground-meadow/.test(h.what) && L.trees.every(t => Math.hypot(t.x - x, t.z - z) > .6) && L.placed.every(p => Math.hypot(p.x - x, p.z - z) > Math.hypot(...p.half) + .2)) L.flowers.push([x, h.y, z, i]);
  }
  // Small groups standing together in the glades in front, a few strolling the stones.
  L.scatter(12, 120, 900, q => {
    const a = a0 + width * rand(q), r = site.r0 + 4 + rand(q + 1) * (site.r1 - site.r0 - 7), [gx, gz] = L.polar(a, r);
    let n = 0; for (let p = 0; p < 3; p++) if (L.person(gx + Math.cos(p * 2.1) * 1.1, gz + Math.sin(p * 2.1) * 1.1, p * 2.1 + Math.PI * 1.5)) n++;
    return n > 1;
  });
  L.scatter(6, 40, 950, q => { const [x, z] = L.polar(site.door, site.r0 + 3 + rand(q) * (site.r1 - site.r0 - 5)); return L.person(x - ux * 1.3, z - uz * 1.3, Math.atan2(Math.cos(site.door), Math.sin(site.door)), true); });
}

// ---- computed self-check ----------------------------------------------------------------------------------------------------
type Check = { variant: string; site: string; objects: number; trees: number; shrubs: number; people: number; flowers: number; skipped: number;
  counts: Record<string, number>; worstGap: number; floating: string[]; sunk: string[]; clipping: string[]; pass: boolean };

/** Remeasures everything from scratch (fresh ground and solids, our variant excluded): footprint gaps, and each object's box against
 *  every solid nearby and against the other new objects. Independent of the placement-time tests that built the variant. */
function selfCheck(scene: T.Object3D, L: Layout, variant: string, modelRoot: T.Object3D): Check {
  const { site } = L, floating: string[] = [], sunk: string[] = [], clipping: string[] = [];
  const ground = new Ground(scene, site, modelRoot), solids = new Solids(scene, site, modelRoot, L.root);
  let worstGap = 0;
  const gapAt = (label: string, x: number, z: number, base: number, yaw: number, hx: number, hz: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [u, v] of [[0, 0], [hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz]]) {
      const h = ground.at(x + u * c + v * s, z - u * s + v * c), gap = base - h.y;
      if (!h.ok) { clipping.push(`${label} stands on ${h.what}`); continue; }
      worstGap = Math.max(worstGap, Math.abs(gap));
      if (gap > .06) floating.push(`${label} +${gap.toFixed(2)} m`);
      else if (gap < -.06) sunk.push(`${label} ${gap.toFixed(2)} m`);
    }
  };
  L.placed.forEach((p, i) => gapAt(`${p.name}#${i}`, p.x, p.z, p.root.position.y, p.yaw, p.half[0], p.half[1]));
  // A planter tree stands on its planter's soil (.58 m), so it is measured against the planter, not the ground.
  L.trees.forEach((t, i) => {
    if (!t.planter) { gapAt(`tree#${i}`, t.x, t.z, t.y, 0, .25, .25); return; }
    const pot = L.placed.find(p => p.name === 'planter' && Math.hypot(p.x - t.x, p.z - t.z) < .01), gap = pot ? t.y - (pot.root.position.y + .58) : 9;
    if (Math.abs(gap) > .02) floating.push(`tree#${i} off its planter by ${gap.toFixed(2)} m`);
  });
  L.people.forEach((p, i) => gapAt(`person#${i}`, p.x, p.z, p.y, 0, .15, .15));
  L.shrubs.forEach(([x, y, z], i) => gapAt(`shrub#${i}`, x, z, y, 0, .2, .2));
  const boxes = L.placed.map(p => standBox(p.root, p.root.position.y));
  const trunks = L.trees.filter(t => !t.planter).map(t => trunkBox(t.x, t.y, t.z, t.h));
  const figures = L.people.map(p => figureBox(p.x, p.y, p.z));
  boxes.forEach((b, i) => solids.hits(b).forEach(n => clipping.push(`${L.placed[i].name}#${i} × ${n}`)));
  trunks.forEach((b, i) => solids.hits(b).forEach(n => clipping.push(`tree#${i} × ${n}`)));
  figures.forEach((b, i) => solids.hits(b).forEach(n => clipping.push(`person#${i} × ${n}`)));
  const ours = [...boxes.map((b, i) => [`${L.placed[i].name}#${i}`, b] as const), ...trunks.map((b, i) => [`tree#${i}`, b] as const), ...figures.map((b, i) => [`person#${i}`, b] as const)];
  ours.forEach(([n, b], i) => ours.forEach(([m, c], j) => { if (j > i && b.intersectsBox(c)) clipping.push(`${n} × ${m}`); }));
  const counts: Record<string, number> = {};
  for (const p of L.placed) counts[p.name] = (counts[p.name] ?? 0) + 1;
  return { variant, site: site.key, objects: L.placed.length, trees: L.trees.length, shrubs: L.shrubs.length, people: L.people.length, flowers: L.flowers.length,
    skipped: L.skipped, counts, worstGap: +worstGap.toFixed(3), floating, sunk, clipping, pass: !floating.length && !sunk.length && !clipping.length };
}

// ---- entry -------------------------------------------------------------------------------------------------------------------
/** `param` is `<site>:<v0|v1|v2|v3>`; `lift` raises the first object by that many metres (proves the check can fail). */
export async function startSurroundingsCalibration(scene: T.Object3D, param: string, lift = 0) {
  const [key, variant] = param.split(':'), site = CALIB_SITES[key];
  const done = (report: unknown) => { Object.assign(window, { __calibReport: report }); document.body.dataset.calib = 'ready'; };
  if (!site || !/^v[0-3]$/.test(variant)) { done({ error: `unknown calib ${param}` }); return; }
  // Wait for the rotation model to show and the district ground to exist.
  let modelRoot: T.Object3D | undefined;
  for (let t = 0; t < 600; t++) {
    modelRoot = scene.getObjectByName(site.model);
    let terrain = false; scene.traverse(o => { if (!terrain && /^TERRAIN/.test(o.name)) terrain = true; });
    if (modelRoot && shown(modelRoot) && terrain) break;
    await new Promise(r => setTimeout(r, 200));
  }
  if (!modelRoot) { done({ error: `${site.model} never loaded` }); return; }
  await new Promise(r => setTimeout(r, 1500));
  const L = new Layout(site, new Ground(scene, site, modelRoot), scene, modelRoot);
  scene.add(L.root);
  if (variant === 'v1') v1(L); else if (variant === 'v2') v2(L); else if (variant === 'v3') v3(L); else L.ready();
  plantTrees(L.root, L.trees);
  if (L.shrubs.length) plantShrubs(L.root, L.shrubs);
  plantFlowers(L.root, L.flowers);
  placePeople(L.root, L.people);
  if (lift && L.placed[0]) L.placed[0].root.position.y += lift;
  done(selfCheck(scene, L, variant, modelRoot));
}
