// 2127 street kit (road redesign, owner targets 2026-11-04 in ~/city2127-evidence/road-design/gen): A, the light-guided shared avenue
// (avenue-A.jpg) and B, the maglev guide-channel boulevard (boulevard-B.jpg). Each street is built from a centreline and a cross-section
// of bands in metres left of the route (`n`, up × tangent). `streetNetwork` lays A on the street-car U route (road redesign stage 1) and B on
// the ④ boulevard (stage 2); `waterGarden` adds the stage 3 court pool and canal.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bake, box, dark, leaf, nightLit, paint, sign, trim } from './cityRig.ts';
import { glowTexture } from './glowTexture.ts';
import { hash, plantCanopy } from './coastalCanopy.ts';
import { pedestrians, routes, waterways } from './mobility.ts';
import { BOULEVARD, changeSites, CIVIC, civicAt, DRAWER_HOUSING, EVENT_SHELF_FRONTAGE, PARK_SOUTH_DRIVE, PARK_SOUTH_LANDING, POD_TOWER, podTowerAt, STREET_KIT, WATER } from './layout.ts';
import { HULL, RING } from './megaFootprints.ts';
import { depthIn, drapedPolygon, skirt, type P2 } from './drapedGround.ts';
import { apronLevel, laneApron } from './laneApron.ts';
import { q07Apron } from './q07Ground.ts';

/** Large pale ceramic panels: a 256 px tile with fine seams on two edges, repeated per panel in metres through the strip's uv. */
function panelTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!; g.fillStyle = '#f3f1eb'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#c9c6bd'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Large pale paving slabs (2.4 m squares through the strip's uv): 256 px tile, 2 px joints on two edges. */
function footTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!; g.fillStyle = '#e8e3d8'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#d2ccbf'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Named as the environment's finishes: the kit's ground joins the environment, so paving, doorway and clearance checks treat it as street.
const ceramic = new T.MeshStandardMaterial({ color: '#d3d2cd', roughness: .42, name: 'road' });
const footway = new T.MeshStandardMaterial({ color: '#ffffff', roughness: .7, name: 'sidewalk' });
const officePaving = footway.clone();
// Warm pale stone (phase 3): the earlier grey-teal read as a bare car park round the Q07 towers.
officePaving.color.set('#d4d2c8');
const metal = new T.MeshStandardMaterial({ color: '#f4f5f3', roughness: .22, metalness: .55 });
const channel = new T.MeshStandardMaterial({ color: '#9fb2c6', roughness: .35, metalness: .3 });
const channelWall = new T.MeshStandardMaterial({ color: '#6f8296', roughness: .5 });
// Cool white-blue technology light (CITY_MASTER_TASTE: low saturation); `updateStreetKit` raises it at night.
const seamLight = new T.MeshBasicMaterial({ color: new T.Color('#d8ecff') });
const railLight = new T.MeshBasicMaterial({ color: new T.Color('#bfe0ff') });
const bridgeLine = new T.MeshBasicMaterial({ color: new T.Color('#8cc4ff') }), riser = new T.MeshStandardMaterial({ color: '#b9c3cc', roughness: .6 }); // B's lines over the bright deck: bluer than the other lit lines, so they contrast
// Soft additive light: `halo` the pool over the shrubs under each emitter ring, `lineGlow` the band under every lit line, `bladePool` the pool under each lamp blade.
const glows = (opacity: number) => new T.MeshBasicMaterial({ color: '#cfe6ff', transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false });
const halo = glows(.6), lineGlow = glows(.3), bladePool = glows(0);
const crossing = new T.MeshStandardMaterial({ color: '#d6ecff', emissive: '#cfe8ff', emissiveIntensity: 1.6, roughness: .3 });
const bridgeDeck = crossing.clone(); bridgeDeck.color.set('#e8f4ff'); // B's light bridge: dimmer than the panels, so the lines laid over it stay readable
// Ground finishes sit centimetres apart (as odaibaScene's groundLayer): each later layer gets a stronger offset so it draws over the one below.
for (const [m, k] of [[ceramic, 1], [footway, 1], [metal, 2], [lineGlow, 2], [seamLight, 3], [railLight, 3], [bridgeLine, 3], [crossing, 4], [bridgeDeck, 2]] as const) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -4 * k; }
const avenueCeramic = ceramic.clone();
avenueCeramic.color.set('#e2d7c1');
const lightMaterials = [seamLight, railLight, bridgeLine], nightLine = new T.Color();
// Canvas textures are made on first build, and only with a DOM: node tests build the kit untextured.
const textured = () => { if (typeof document === 'undefined') return; ceramic.map ??= panelTexture(); avenueCeramic.map = ceramic.map; footway.map ??= footTexture(); const g = halo.map ?? glowTexture(); for (const m of [halo, lineGlow, bladePool]) m.map ??= g; };
export function updateStreetKit(dark: number) {
  // Day: pale blue (clearly lit on the ceramic) with a faint glow band; night: about 4x the blue, well above the bloom threshold, with a full glow band under each line.
  for (const m of lightMaterials) m.color.set(m === bridgeLine ? '#8cc4ff' : '#a9d3ff').multiplyScalar(m === bridgeLine ? 1.5 : 1.3).lerp(nightLine.set(m === seamLight ? '#7fc0ff' : '#74bbff').multiplyScalar(4), dark);
  crossing.emissiveIntensity = 1.6 + dark * 1.2; bridgeDeck.emissiveIntensity = 1 + dark * .3; halo.opacity = .6 + dark * .3; lineGlow.opacity = .3 + dark * .2; bladePool.opacity = dark * .9;
}

type Curve = T.Curve<T.Vector3>;
/** Ground height under the street (terrain varies 0–1 m); set per build, flat by default. */
let ground = (_x: number, _z: number) => 0;
/** Frame at `d` metres: point and left normal. */
const frame = (c: Curve, d: number, len: number) => { const u = T.MathUtils.clamp(d / len, 0, 1), p = c.getPointAt(u), t = c.getTangentAt(u); return { p, n: new T.Vector3(t.z, 0, -t.x), t }; };
/** Strip from offset a to b at height y above the curve over d0..d1 (uv in metres / `tile`), or with `h` a raised slab with its two long sides. */
function band(c: Curve, d0: number, d1: number, a: number | ((distance: number) => number), b: typeof a, y: number, h = 0, tile: [number, number] = [1, 1], groundAt = ground) {
  const len = c.getLength(), pos: number[] = [], uv: number[] = [], idx: number[] = [], steps = Math.max(2, Math.ceil((d1 - d0) / (typeof a === 'number' && typeof b === 'number' ? 2 : .6)));
  const faces: [typeof b, typeof b, number, number][] = [[a, b, y, y]]; // [from, to, y at from, y at to]
  if (h) faces.push([a, a, y - h, y], [b, b, y, y - h]);
  for (const [fa, fb, ya, yb] of faces) {
    const base = pos.length / 3;
    for (let i = 0; i <= steps; i++) {
      const d = d0 + (d1 - d0) * i / steps, { p, n } = frame(c, d, len);
      for (const [edge, yy] of [[fa, ya], [fb, yb]] as const) { const o = typeof edge === 'number' ? edge : edge(d); const x = p.x + n.x * o, z = p.z + n.z * o; pos.push(x, p.y + yy + groundAt(x, z), z); uv.push(d / tile[0], (o + (yy - y)) / tile[1]); }
    }
    for (let i = 0; i < steps; i++) { const k = base + i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index!.array.reverse(); g.computeVertexNormals(); } // strips face up whatever the route direction
  return g;
}
/** Soft light band (additive, `lineGlow`): uv runs across its width only, so the radial glow texture fades from the line outwards. */
function glowLine(c: Curve, d0: number, d1: number, a: number, b: number, y: number) {
  const g = band(c, d0, d1, a, b, y), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .5, i % 2); return g;
}
/** Vertical face across offsets a..b at `d` from y0 to y1, facing `dir` (+1 / -1) along the route (the end of a terrace run). */
function cap(c: Curve, d: number, a: number, b: number, y0: number, y1: number, dir: number) {
  const { p, n, t } = frame(c, d, c.getLength()), pos: number[] = [];
  for (const [o, yy] of [[a, y0], [b, y0], [a, y1], [b, y1]] as const) { const x = p.x + n.x * o, z = p.z + n.z * o; pos.push(x, yy + ground(x, z), z); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Array(8).fill(0), 2)); g.setIndex([0, 1, 2, 2, 1, 3]); g.computeVertexNormals();
  const nm = g.attributes.normal; if ((nm.getX(0) * t.x + nm.getZ(0) * t.z) * dir < 0) { g.index!.array.reverse(); g.computeVertexNormals(); }
  return g;
}
type Span = [number, number];
/** `parts` with the `avoid` ranges cut out; pieces shorter than `min` metres go. */
const cut = (parts: Span[], avoid: readonly (readonly [number, number])[], min: number) => avoid.reduce((ps, [f, t]) => ps.flatMap(([p, q]): Span[] => t <= p || f >= q ? [[p, q]] : [[p, f], [t, q]]).filter(([p, q]) => q - p >= min), parts);
/** Bed spans [centre, length] of up to `L` m every `L + gap` metres from d0 to d1 (on that grid from `grid`), cut around `avoid` (pieces under 8 m dropped). */
function spans(d0: number, d1: number, L: number, gap: number, avoid: readonly (readonly [number, number])[], grid = d0) {
  const out: Span[] = [];
  for (let s = grid + Math.ceil((d0 - grid) / (L + gap) - 1e-9) * (L + gap); s + 8 <= d1; s += L + gap) for (const [p, q] of cut([[s, Math.min(s + L, d1)]], avoid, 8)) out.push([(p + q) / 2, q - p]);
  return out;
}

/** A planting bed: inner size, soil height over `at`'s point, and `at(s, q)` the point `s` m along and `q` m across from its middle. `kind`: the trees it takes. */
type Bed = { l: number; w: number; top: number; at: (s: number, q: number) => T.Vector3; kind: 'broadleaf' | 'columnar' | 'none' };
/** Stadium planter (length l, width w, wall h tall from `base`) at frame `f` with offset `o`: white rim wall and a sunken bed (soil 0.08 m under the rim top). */
function planter(f: ReturnType<typeof frame>, o: number, l: number, w: number, kind: Bed['kind'], base = 0, h = .6) {
  const r = w / 2, rim = .45, outer = new T.Shape(), inner = new T.Path();
  outer.absarc(l / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false); outer.absarc(-l / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  inner.absarc(l / 2 - r, 0, r - rim, -Math.PI / 2, Math.PI / 2, false); inner.absarc(-l / 2 + r, 0, r - rim, Math.PI / 2, Math.PI * 1.5, false);
  outer.holes.push(inner);
  const yaw = Math.atan2(f.t.x, f.t.z), centre = f.p.clone().addScaledVector(f.n, o), g0 = ground(centre.x, centre.z), place = (g: T.BufferGeometry, up: number) => g.rotateX(-Math.PI / 2).rotateY(yaw - Math.PI / 2).translate(centre.x, g0 + base + up, centre.z);
  const along = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), across = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const wall = place(new T.ExtrudeGeometry(outer, { depth: h, bevelEnabled: false, curveSegments: 10 }), 0), soil = place(new T.ShapeGeometry(new T.Shape(inner.getPoints(10)), 10), h - .08);
  return { wall, soil, bed: { l, w: w - 2 * rim, top: h - .08, kind, at: (s: number, q: number) => centre.clone().addScaledVector(along, s).addScaledVector(across, q).setY(g0 + base) } satisfies Bed };
}
/** The same bed as one continuous run along the route from d0 to d1 (offset o, width w, standing on `base`): rim walls, end caps and soil. */
function run(c: Curve, d0: number, d1: number, o: number, w: number, base: number, kind: Bed['kind'], h = .6) {
  const len = c.getLength(), lo = o - w / 2, hi = o + w / 2, r = .45, top = base + h, mid = (d0 + d1) / 2;
  const walls = [band(c, d0, d1, lo, lo + r, top, h), band(c, d0, d1, hi - r, hi, top, h), band(c, d0, d0 + r, lo, hi, top, h), band(c, d1 - r, d1, lo, hi, top, h)];
  const at = (s: number, q: number) => { const { p, n } = frame(c, mid + s, len), x = p.x + n.x * (o + q), z = p.z + n.z * (o + q); return new T.Vector3(x, base + ground(x, z), z); };
  return { walls, soil: band(c, d0 + r, d1 - r, lo + r, hi - r, top - .08), bed: { l: d1 - d0, w: w - 2 * r, top: h - .08, kind, at } satisfies Bed };
}

// Leafy plants: a faceted bush (3 lumpy lobes), a broad-leaf clump (7 flat leaves fanned from one point), one slim cypress (an elongated icosahedron on a short trunk).
const bushGeometry = () => {
  const g = mergeGeometries([[-.3, 0, 0], [.3, .05, .1], [0, .25, -.2]].map(([x, y, z]) => new T.IcosahedronGeometry(.5, 0).translate(x, y, z)));
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getX(i) * 12.9 + p.getY(i) * 78.2 + p.getZ(i) * 37.7; p.setXYZ(i, p.getX(i) * (1 + (hash(k) - .5) * .24), p.getY(i) * (1 + (hash(k + 1) - .5) * .24), p.getZ(i) * (1 + (hash(k + 2) - .5) * .24)); } // same vertex, same jitter: faces stay closed
  g.scale(1, .75, 1).translate(0, .3, 0).computeVertexNormals(); return g;
};
const clumpGeometry = () => mergeGeometries(Array.from({ length: 7 }, (_, k) => new T.OctahedronGeometry(.35).scale(1, .18, .5).translate(.3, .05, 0).rotateZ(.44 + hash(k) * .34).rotateY(k * Math.PI * 2 / 7 + hash(k + 9) * .3)));
const foliage = () => new T.MeshStandardMaterial({ color: '#ffffff', roughness: .9, side: T.DoubleSide });
/** Dense leafy fill for every bed: rows every 0.85 m, plants every 0.65 m (60% bushes, 40% broad-leaf clumps, 0.7–1.5 m, mounded toward the bed's middle, four greens),
 * plus its trees (coastalCanopy broadleaf batch, and one cypress batch here: one draw per shape for the street). */
const BLOOMS = ['#e9a7bd', '#c8a2d8', '#f1d47c', '#b9a3e3', '#e98f7f'];
/** `blooms`: the share of plants (0–1) that flower, in a soft pink, lilac, yellow, lavender and coral mix; `spacing` scales the planting grid. */
function plantBeds(root: T.Object3D, beds: Bed[], { allowOutsideDistrict = false, tint = '#ffffff' as T.ColorRepresentation, plantScale = 1, blooms = 0, spacing = 1 } = {}) {
  const plants: [T.Vector3, number, number][] = [], crowns: { position: number[]; scale: number; type: string }[] = [], cypress: T.Vector3[] = [];
  beds.forEach((b, k) => {
    const rows = Math.max(2, Math.round(b.w / (.85 * spacing)));
    const ins = b.kind === 'broadleaf' ? 1 : .5; // A's beds keep their rim top clear of the plants
    let i = 0;
    for (let s = -b.l / 2 + .4; s <= b.l / 2 - .4 + 1e-3; s += .65 * spacing, i++) for (let r = 0; r < rows; r++) {
      const j = i * 3 + r * 17 + k * 29, q = -b.w / 2 + ins + r * (b.w - 2 * ins) / (rows - 1) + (hash(j + 1) - .5) * .4;
      const p = b.at(s + (hash(j + 2) - .5) * .4, q); p.y += b.top;
      plants.push([p, plantScale * (.7 + hash(j + 3) * .8) * (1 + .45 * (1 - Math.abs(q) / (b.w / 2))), hash(j + 4)]);
    }
    if (b.kind === 'broadleaf') for (const s of b.l < 12 ? [0] : [-.3 * b.l, 0]) { const p = b.at(s, 0); crowns.push({ position: [p.x, -p.z, p.y + b.top], scale: .42 + hash(k + s) * .1, type: 'broadleaf' }); }
    if (b.kind === 'columnar') for (let s = -b.l / 2 + 3; s < b.l / 2; s += 6) { const p = b.at(s, 0); p.y += b.top; cypress.push(p); }
  });
  if (crowns.length) plantCanopy(root, { instances: crowns, allowOutsideDistrict });
  const d = new T.Object3D(), color = new T.Color();
  for (const [name, geometry, pick] of [['street-bushes', bushGeometry(), (h: number) => h < .6], ['street-leaves', clumpGeometry(), (h: number) => h >= .6]] as const) {
    const set = plants.filter(([, , h]) => pick(h)); if (!set.length) continue;
    const material = foliage(); material.color.set(tint);
    const m = new T.InstancedMesh(geometry, material, set.length); m.name = name; m.castShadow = m.receiveShadow = true;
    set.forEach(([p, size, h], i) => { d.position.copy(p); d.rotation.set(0, hash(i + 5) * 6.3, 0); d.scale.setScalar(size); d.updateMatrix(); m.setMatrixAt(i, d.matrix); if (hash(i * 11 + 3) < blooms) m.setColorAt(i, color.set(BLOOMS[Math.floor(hash(i * 5 + 1) * BLOOMS.length)]));
      else m.setColorAt(i, color.setHSL(.24 + hash(i * 7 + 2) * .08, .4 + hash(i + 8) * .15, [.24, .31, .37, .42][Math.floor(hash(i * 3 + h) * 4)])); });
    root.add(m);
  }
  if (cypress.length) {
    const crown = new T.IcosahedronGeometry(.9, 1).scale(1, 3.4, 1), trunk = new T.CylinderGeometry(.1, .17, 1.4, 6);
    const tops = new T.InstancedMesh(crown, foliage(), cypress.length), stems = new T.InstancedMesh(trunk, new T.MeshStandardMaterial({ color: '#776957', roughness: 1 }), cypress.length);
    cypress.forEach((p, i) => {
      d.rotation.set(0, i, 0); d.scale.setScalar(.9 + hash(i + 1) * .2); d.position.set(p.x, p.y + 1 + 3.06 * d.scale.y, p.z); d.updateMatrix(); tops.setMatrixAt(i, d.matrix);
      d.scale.set(1, 1, 1); d.position.set(p.x, p.y + .7, p.z); d.updateMatrix(); stems.setMatrixAt(i, d.matrix); tops.setColorAt(i, color.setHSL(i % 2 ? .3 : .27, .42, i % 2 ? .24 : .3));
    });
    tops.name = 'street-cypress'; stems.name = 'street-cypress-trunks'; tops.castShadow = stems.castShadow = tops.receiveShadow = true; root.add(tops, stems);
  }
}
const mesh = (geometries: T.BufferGeometry[], material: T.Material, name: string, shadow = true): T.Object3D => {
  if (!geometries.length) return new T.Group();
  // Extrusions are not indexed, bands are: merge them all unindexed when mixed.
  const m = new T.Mesh(mergeGeometries(geometries.some(g => !g.index) ? geometries.map(g => g.index ? g.toNonIndexed() : g) : geometries), material); geometries.forEach(g => g.dispose()); m.name = name; m.receiveShadow = shadow; m.castShadow = shadow && !(material instanceof T.MeshBasicMaterial); return m;
};

/** A verge: [from, to, reach] runs (metres along the route, paving reach beyond the carriageway edge) and the spans its planters keep clear of. */
export type Verge = { reach: readonly (readonly [number, number, number])[]; gaps: readonly (readonly [number, number])[] };
/** Section A: kerbless ceramic carriageway (lit seams at both edges and the lane line, a flush 0.15 m white metal edge), large pale paving footways level with it,
 * stadium bioswale planters directly at both edges where a verge reaches far enough (dense bushes, leaf clumps and trees), white emitter rings over them,
 * light-panel crossings. `carriage` [left, right] offsets, `left`/`right` the verges beyond each edge, `crossings` in metres along. */
export function avenueStreet(c: Curve, d0: number, d1: number, carriage: [number, number], left: Verge, right: Verge, crossings: readonly number[] = [], groundAt = ground) {
  textured(); ground = groundAt; const root = new T.Group(); root.name = 'street-avenue';
  const [a, b] = carriage, y = .235, mid = (a + b) / 2, len = c.getLength(), W = 5;
  const flat: T.BufferGeometry[] = [band(c, d0, d1, a, b, y, 0, [3, (b - a) / 2])], paving: T.BufferGeometry[] = [], metalG: T.BufferGeometry[] = [], seams: T.BufferGeometry[] = [], glows: T.BufferGeometry[] = [];
  for (const o of [a + .2, mid, b - .2]) { seams.push(band(c, d0, d1, o - .09, o + .09, y + .006)); glows.push(glowLine(c, d0, d1, o - .35, o + .35, y + .004)); }
  const beds: Bed[] = [], walls: T.BufferGeometry[] = [], soil: T.BufferGeometry[] = [], rings: T.BufferGeometry[] = [], pools: T.BufferGeometry[] = [];
  const clear = crossings.map((x): Span => [x - 6, x + 6]);
  for (const [e, s, verge] of [[a, -1, left], [b, 1, right]] as const) {
    metalG.push(band(c, d0, d1, e, e + s * .15, y + .004));
    for (const [f, t, reach] of verge.reach) {
      const p = Math.max(f, d0), q = Math.min(t, d1); if (q - p < 1) continue;
      paving.push(band(c, p, q, e + s * .15, e + s * reach, y - .002, 0, [2.4, 2.4]));
      if (reach < W + .35 + 1) continue;
      for (const [d, l] of spans(p, q, 20, 5, [...clear, ...verge.gaps], d0 + 4)) { // one grid for both verges: beds pair across the street
        const { wall, soil: bedSoil, bed } = planter(frame(c, d, len), e + s * (.35 + W / 2), l, W, 'broadleaf'); beds.push(bed); walls.push(wall); soil.push(bedSoil);
        if (l < 12) continue;
        // One emitter ring per planter over its crossing-side end: white metal hoop 2.6 m over the bed, lit seam on its top inner edge, a pool of glow just over the shrub tops.
        const at = bed.at(l / 2 - 2.8, 0), top = at.y + bed.top;
        rings.push(new T.TorusGeometry(2.4, .28, 8, 48).rotateX(Math.PI / 2).translate(at.x, top + 2.6, at.z));
        seams.push(new T.TorusGeometry(2.2, .12, 6, 48).rotateX(Math.PI / 2).translate(at.x, top + 2.7, at.z));
        pools.push(new T.PlaneGeometry(6, 6).rotateX(-Math.PI / 2).translate(at.x, top + 2.1, at.z));
      }
    }
  }
  // Light-panel crossings: two rows of square panels (about 1.3 m), 0.3 m apart, the outer ones 0.1 m from the carriageway edges.
  const panels: T.BufferGeometry[] = [], n = Math.round((b - a - .2 + .3) / 1.6), pw = (b - a - .2 - (n - 1) * .3) / n;
  for (const d of crossings) for (let i = 0; i < n; i++) for (const k of [-1, 1]) panels.push(band(c, d + k * (pw + .3) / 2 - pw / 2, d + k * (pw + .3) / 2 + pw / 2, a + .1 + i * (pw + .3), a + .1 + i * (pw + .3) + pw, y + .012));
  root.add(mesh(flat, avenueCeramic, 'street-ceramic', false), mesh(metalG, metal, 'street-edge'), mesh(seams, seamLight, 'street-seams', false), mesh(glows, lineGlow, 'street-line-glow', false), mesh(paving, footway, 'street-footway', false),
    mesh(panels, crossing, 'street-crossing', false), mesh(walls, trim, 'street-planters'), mesh(soil, leaf, 'street-beds'), mesh(rings, metal, 'street-rings'), mesh(pools, halo, 'street-ring-glow', false));
  plantBeds(root, beds);
  return root;
}

function lampBlade() {
  // Lamp blade: a tapering crescent 9 m tall (1.1 m at the foot, 0.25 m at the tip, 0.7 m deep) curving hard over the top third to lean 2.6 m over the carriageway, lit tube along its inner edge.
  const blade = new T.Shape(); blade.moveTo(-.55, 0); blade.bezierCurveTo(-.5, 4.6, .1, 7.5, 2.7, 9); blade.lineTo(2.58, 8.78); blade.bezierCurveTo(.85, 6.6, .55, 4.2, .55, 0); blade.closePath();
  const bladeG = new T.ExtrudeGeometry(blade, { depth: .7, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -.35);
  const bladeStrip = new T.TubeGeometry(new T.CubicBezierCurve3(new T.Vector3(.5, .2, 0), new T.Vector3(.5, 4.2, 0), new T.Vector3(.8, 6.6, 0), new T.Vector3(2.58, 8.78, 0)), 24, .12, 5);
  return [bladeG, bladeStrip];
}

/** Section B (24 m): planted median (slim cypresses over dense bushes and leaf clumps) between two 7 m ceramic carriageways, each with one recessed guide channel
 * (0.18 m deep, two lit lines on its floor, lit lines at the carriageway edges); footways on 0.45 m terraces edged with a lit lip and a continuous planter band; curved
 * white lamp blades every 20 m along the terrace edges; flush light-bridge crossings (4 m deep) that the terraces step down to. `gaps`: spans [from, to]
 * the median planter and the terrace planter bands leave open (a mast or strut foot standing there). */
export function boulevardStreet(c: Curve, d0: number, d1: number, crossings: readonly number[] = [], groundAt = ground, gaps: { median: readonly (readonly [number, number])[]; terraces: readonly (readonly [number, number])[] } = { median: [], terraces: [] }) {
  textured(); ground = groundAt; const root = new T.Group(); root.name = 'street-boulevard';
  const y = .235, step = .45, len = c.getLength(), flat: T.BufferGeometry[] = [], paving: T.BufferGeometry[] = [], channels: T.BufferGeometry[] = [], chWalls: T.BufferGeometry[] = [], risers: T.BufferGeometry[] = [], bLines: T.BufferGeometry[] = [], rails: T.BufferGeometry[] = [], seams: T.BufferGeometry[] = [], glows: T.BufferGeometry[] = [];
  const walls: T.BufferGeometry[] = [], soil: T.BufferGeometry[] = [], blades: T.BufferGeometry[] = [], pools: T.BufferGeometry[] = [], deck: T.BufferGeometry[] = [], beds: Bed[] = [];
  const [bladeG, bladeStrip] = lampBlade();
  const bridges = crossings.map((x): Span => [x - 2, x + 2]), runs = cut([[d0, d1]], bridges, 1);
  for (const s of [-1, 1]) {
    // `B`: strip from offset a to b on this side (route range f..t); `G`: glow band (0.7 m, or `w`) centred on offset o.
    const B = (a: number, b: number, yy: number, h = 0, tile: [number, number] = [1, 1], f = d0, t = d1) => band(c, f, t, Math.min(s * a, s * b), Math.max(s * a, s * b), yy, h, tile);
    const G = (o: number, yy: number, f = d0, t = d1, w = .7) => glowLine(c, f, t, Math.min(s * (o - w / 2), s * (o + w / 2)), Math.max(s * (o - w / 2), s * (o + w / 2)), yy);
    flat.push(B(1.5, 3.85, y, 0, [3, 1.75]), B(6.15, 8.5, y, 0, [3, 1.75]));
    channels.push(B(3.85, 6.15, y - .18)); chWalls.push(B(3.84, 3.85, y, .18), B(6.15, 6.16, y, .18)); // recessed floor and its two walls
    for (const o of [4.25, 5.75]) { rails.push(B(o - .09, o + .09, y - .16)); glows.push(G(o, y - .17)); }
    for (const o of [1.65, 8.35]) { seams.push(B(o - .09, o + .09, y + .006)); glows.push(G(o, y + .004)); }
    // Terrace runs between the bridges: 0.45 m step with a darker riser face and a lit lip (top seam and a lit strip on the riser), stone footway, one continuous planter band at the outer edge.
    for (const [p, q] of runs) {
      paving.push(B(8.5, 13, y + step, step + .6, [2.4, 2.4], p, q)); // sides reach 0.6 m under the carriageway: the outer face meets lawn down to −0.35 risers.push(B(8.49, 8.5, y + step, step, [1, 1], p, q)); seams.push(B(8.5, 8.7, y + step + .003, 0, [1, 1], p, q), B(8.46, 8.47, y + step - .04, .08, [1, 1], p, q)); glows.push(G(8.6, y + step + .004, p, q), G(8, y + .004, p, q, 1));
      if (p > d0) paving.push(cap(c, p, s * 8.5, s * 13, y, y + step, -1)); if (q < d1) paving.push(cap(c, q, s * 8.5, s * 13, y, y + step, 1));
    }
    for (const [p, q] of cut([[d0, d1]], [...bridges.map(([f, t]): Span => [f - 2, t + 2]), ...gaps.terraces], 6)) { const r = run(c, p, q, s * 11.8, 2.4, y + step, 'none'); walls.push(...r.walls); soil.push(r.soil); beds.push(r.bed); }
    // Lamp blades every 20 m at the carriageway side of the planter, with a light pool under each tip.
    for (let d = d0 + 6; d < d1 - 4; d += 20) {
      if (bridges.some(([f, t]) => d > f - 3 && d < t + 3)) continue;
      const f = frame(c, d, len), at = f.p.clone().addScaledVector(f.n, s * 9.7), top = y + step + ground(at.x, at.z), yaw = Math.atan2(s * f.n.z, -s * f.n.x); // shape +x (the lean) faces the carriageway, -s × n
      blades.push(bladeG.clone().rotateY(yaw).translate(at.x, top, at.z)); seams.push(bladeStrip.clone().rotateY(yaw).translate(at.x, top, at.z));
      const tip = at.clone().addScaledVector(f.n, -s * 2.6); pools.push(new T.PlaneGeometry(7, 7).rotateX(-Math.PI / 2).translate(tip.x, top + .02, tip.z));
    }
  }
  // Median: paved strip with one continuous raised planter run (cut only at the bridges); slim cypresses every 6 m.
  paving.push(band(c, d0, d1, -1.5, 1.5, y, 0, [2.4, 2.4]));
  for (const [p, q] of cut([[d0, d1]], [...bridges.map(([f, t]): Span => [f - 1.5, t + 1.5]), ...gaps.median], 6)) { const r = run(c, p, q, 0, 3, y, 'columnar', .55); walls.push(...r.walls); soil.push(r.soil); beds.push(r.bed); }
  // Light bridges: a pale deck at carriageway level across the whole street and both terraces, lit seams along its two edges; channel and edge lines run on over it.
  for (const [f, t] of bridges) {
    deck.push(band(c, f, t, -13, 13, y + .012));
    for (const e of [f, t]) { bLines.push(band(c, e - .07, e + .07, -13, 13, y + .018)); glows.push(glowLine(c, e - .35, e + .35, -13, 13, y + .014)); }
    for (const s of [-1, 1]) {
      for (const o of [4.25, 5.75, 1.65, 8.35]) { bLines.push(band(c, f, t, Math.min(s * (o - .09), s * (o + .09)), Math.max(s * (o - .09), s * (o + .09)), y + .02)); glows.push(glowLine(c, f, t, s * o - .35, s * o + .35, y + .016)); }
    }
  }
  root.add(mesh(flat, ceramic, 'boulevard-ceramic', false), mesh(channels, channel, 'boulevard-channels', false), mesh(chWalls, channelWall, 'boulevard-channel-walls', false), mesh(risers, riser, 'boulevard-risers'), mesh(bLines, bridgeLine, 'boulevard-bridge-lines', false), mesh(rails, railLight, 'boulevard-rails', false), mesh(seams, seamLight, 'boulevard-seams', false),
    mesh(glows, lineGlow, 'boulevard-line-glow', false), mesh(paving, footway, 'boulevard-terraces'), mesh(walls, trim, 'boulevard-planters'), mesh(soil, leaf, 'boulevard-beds'), mesh(blades, metal, 'boulevard-blades'),
    mesh(pools, bladePool, 'boulevard-blade-glow', false), mesh(deck, bridgeDeck, 'boulevard-bridge', false));
  plantBeds(root, beds);
  // 700 m of dense bushes and leaf clumps in the shadow pass cost about 12 fps at the hero pose by day (fps.sh, 2026-11-04); in their beds their own shadows hardly read, the cypresses keep theirs.
  for (const name of ['street-bushes', 'street-leaves']) root.getObjectByName(name)!.castShadow = false;
  return root;
}

// Stage 3 water: dark still water (the old shader ponds' finish), a 1 m white coping 0.35 m over it, a lit seam along the coping's inner edge.
const pool = new T.MeshStandardMaterial({ color: '#3c6f86', roughness: .06, metalness: .35, name: 'pool-water' });
/** Stadium outline, `l` × `w`, centred on the origin, long axis on x. */
const stadium = (l: number, w: number, path: T.Path = new T.Shape()) => { const r = w / 2; path.absarc(l / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false); path.absarc(-l / 2 + r, 0, r, Math.PI / 2, Math.PI * 1.5, false); return path; };
/** The court pool under the Fuji frame and the canal beside ④ (`WATER`). The ground finishes there are cut away (odaibaScene `waterGLSL`). */
export function waterGarden() {
  ground = () => 0;
  const { pool: P, canal: C, coping: k, bridge } = WATER, top = .05, water = top - .35, deep = .6, root = new T.Group(); root.name = 'water-garden';
  const stone: T.BufferGeometry[] = [], walls: T.BufferGeometry[] = [], surface: T.BufferGeometry[] = [], seams: T.BufferGeometry[] = [], deck: T.BufferGeometry[] = [];
  // Pool: one coping ring extruded `deep` down from its top (its inner face is the pool wall), the water, a 0.12 m lit ring inside the coping.
  const ring = (l: number, w: number, inset: number) => { const s = stadium(l, w) as T.Shape; s.holes.push(stadium(l - 2 * inset, w - 2 * inset, new T.Path())); return s; };
  const flat = (g: T.BufferGeometry, y: number) => g.rotateX(-Math.PI / 2).translate(P.x, y, P.z);
  stone.push(flat(new T.ExtrudeGeometry(ring(P.length, P.width, k), { depth: deep, bevelEnabled: false, curveSegments: 24 }), top - deep));
  surface.push(flat(new T.ShapeGeometry(stadium(P.length - 2 * k, P.width - 2 * k) as T.Shape, 24), water));
  seams.push(flat(new T.ShapeGeometry(ring(P.length - 2 * k, P.width - 2 * k, .12), 24), top + .004));
  // Canal: along the straight ④ segment it follows (`line` runs one coping width past each end); copings as slabs with both faces, the end ones with a wall toward the water.
  const { a, b, u, len } = waterways(), line = new T.LineCurve3(a.clone().addScaledVector(u, -k), b.clone().addScaledVector(u, k)), L = len + 2 * k, lo = C.offset - C.width / 2, hi = C.offset + C.width / 2;
  stone.push(band(line, 0, L, lo - k, lo, top, deep), band(line, 0, L, hi, hi + k, top, deep), band(line, 0, k, lo, hi, top, deep), band(line, L - k, L, lo, hi, top, deep));
  walls.push(cap(line, k, lo, hi, water, top, 1), cap(line, L - k, lo, hi, water, top, -1));
  surface.push(band(line, k, L - k, lo, hi, water));
  seams.push(band(line, k, L - k, lo - .12, lo, top + .004), band(line, k, L - k, hi, hi + .12, top + .004));
  // ④'s light bridge carries on from its north-west terrace edge over the canal to the lawn beyond: a lit deck on a white slab whose faces reach the lawn
  // (over the canal only a 0.25 m fascia, so it reads as a span, not a weir).
  const boulevard = routes().streets[1], end = hi + k + 1, f = bridge - 2, t = bridge + 2;
  stone.push(band(boulevard, f, t, 13, end, .24, .6));
  for (const [e, dir] of [[f, -1], [t, 1]]) for (const [p, q, y0] of [[13, lo - k, -.35], [lo - k, hi + k, 0], [hi + k, end, -.35]]) stone.push(cap(boulevard, e, p, q, y0, .24, dir));
  deck.push(band(boulevard, f, t, 13, end, .247));
  for (const e of [f, t]) seams.push(band(boulevard, e - .07, e + .07, 13, end, .265));
  const w = mesh(surface, pool, 'water-garden-water', false); w.receiveShadow = false; // the lawn's shadow caster stands over it (it is only cut in the colour pass)
  root.add(w, mesh(stone, trim, 'water-garden-coping'), mesh(walls, riser, 'water-garden-walls'), mesh(seams, seamLight, 'water-garden-seams', false), mesh(deck, bridgeDeck, 'water-garden-bridge', false));
  return root;
}

/** NW access uses the open north verge on avenue ①; the pedestrian branch doubles back to the raised hub threshold. */
function automationHubAccess(avenue: Curve, environment: T.Object3D) {
  const { p, n } = frame(avenue, 940, avenue.getLength());
  const mouth = p.addScaledVector(n, 3.48).setY(.237);
  const curve = (points: [number, number, number][]) =>
    new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
  const { x, z, scale } = changeSites.nw;
  const spur = curve([mouth.toArray(), [72, .23, -284], [71, .08, -292], [72, -.17, z + 1], [72, -.17, z - 2]]);
  const walk = curve([[72, -.166, z], [73, -.23, -315], [71, -.25, -332],
    [65, -.25, -340], [45, -.27, -341], [28, -.27, -340], [17, -.185, -338]]);
  // The low plinth reaches x=64 and covers the last 6.9 m of the landing. The shared plinth ends at x=57.1.
  const ramp = new T.LineCurve3(new T.Vector3(65, -.245, -340), new T.Vector3(66, 3.585, -304.02));
  const landing = new T.LineCurve3(new T.Vector3(67.54, 3.59, -302.55), new T.Vector3(x + 4.7 * scale - .08, 3.59, -302.55));
  const pave = (path: Curve, half: number, depth: number, tile: [number, number]) =>
    band(path, 0, path.getLength(), -half, half, 0, depth, tile);
  environment.add(mesh([pave(spur, 1.9, .44, [3, 1.75])], ceramic, 'automation-hub-spur'),
    mesh([pave(walk, 1.55, .22, [2.4, 2.4])], footway, 'automation-hub-walk'),
    mesh([pave(ramp, 1.55, 4, [2.4, 2.4])], footway, 'automation-hub-ramp'),
    mesh([pave(landing, 1.55, 4, [2.4, 2.4])], footway, 'automation-hub-landing'));
  const guides = [-1.45, 1.45].map(offset => band(spur, 1, spur.getLength() - .7, offset - .06, offset + .06, .013));
  return mesh(guides, seamLight, 'automation-hub-guide-lines', false);
}

/** A continuous loading street around the housing. */
function drawerHousingAccess(avenue: Curve, environment: T.Object3D) {
  const { x, z, avenue: distance } = DRAWER_HOUSING;
  const { p, n } = frame(avenue, distance, avenue.getLength());
  const mouth = p.clone().addScaledVector(n, 2.8).setY(.237);
  const path = (...points: T.Vector3[]) => new T.CatmullRomCurve3(points);
  const at = (dx: number, y: number, dz: number) => new T.Vector3(x + dx, y, z + dz);
  const loop: Curve[] = [];
  const point = (x: number, z: number) => at(x, .034, z);
  const straight = (x0: number, z0: number, x1: number, z1: number) =>
    loop.push(new T.LineCurve3(point(x0, z0), point(x1, z1)));
  const turn = (x0: number, z0: number, x1: number, z1: number, x2: number, z2: number, x3: number, z3: number) =>
    loop.push(new T.CubicBezierCurve3(point(x0, z0), point(x1, z1), point(x2, z2), point(x3, z3)));
  // Split at the corners so the ceramic stays straight under both loading axes.
  straight(28, -12.5, -24, -12.5);
  turn(-24, -12.5, -29.5, -12.5, -34, -8, -34, -2);
  straight(-34, -2, -34, 9);
  turn(-34, 9, -34, 14.5, -29.5, 19, -24, 19);
  straight(-24, 19, 24, 19);
  turn(24, 19, 29.5, 19, 34, 14.5, 34, 9);
  straight(34, 9, 34, -6.5);
  turn(34, -6.5, 34, -9.8, 31.3, -12.5, 28, -12.5);
  // Keep the verified approach west of the concentration pod at (-103, 17).
  const drive = path(mouth, at(-20, .23, -75), at(-20, .20, -64), at(-18, .15, -50),
    at(-23, .085, -37), at(-31, .045, -27), at(-34, .034, -17), at(-34, .034, -2));
  const panels = (c: Curve) => band(c, 0, c.getLength(), -3.1, 3.1, 0, .45, [3, STREET_KIT.half]);
  environment.add(mesh([panels(drive), ...loop.map(panels)], avenueCeramic, 'drawer-housing-drive', false));

  // The block paving climbs to the lane on every side and lies level with it inside the loop (src/laneApron.ts); it ends at the avenue's verge.
  const points = (c: Curve, n: number) => c.getPoints(n).map(q => [q.x, q.y, q.z] as const), ring = loop.flatMap(c => points(c, 12)), inside = ring.map(q => [q[0], q[2]] as const);
  const rise = apronLevel([points(drive, 60), ring], 3.1), road = avenue.getPoints(400).filter(q => Math.hypot(q.x - x, q.z - z) < 140);
  const verge = (px: number, pz: number) => Math.min(...road.map(q => Math.hypot(q.x - px, q.z - pz))) - STREET_KIT.half - 9;
  const level = (px: number, pz: number) => Math.max(rise(px, pz), depthIn(inside as P2[], px, pz) > 0 ? 0 : -1);
  environment.add(laneApron([[x - 46, z - 82], [x + 46, z - 82], [x + 46, z + 32], [x - 46, z + 32]], level, verge));

  const approach = drive.getLength();
  const lit = [[drive, .8, approach - 1], ...loop.map(c => [c, 0, c.getLength()] as const)] as const;
  const lines = lit.map(([c, start, end]) => band(c, start, end, -.075, .075, .012));
  const pools = lit.map(([c, start, end]) => glowLine(c, start, end, -.27, .27, .008));
  const edging = channelWall.clone();
  edging.polygonOffset = metal.polygonOffset;
  edging.polygonOffsetFactor = metal.polygonOffsetFactor;
  edging.polygonOffsetUnits = metal.polygonOffsetUnits;
  const rim = (c: Curve, o: number, start = 0, end = c.getLength()) => band(c, start, end, o - .075, o + .075, .009);
  const rims = [
    rim(drive, -2.99, .8, approach), rim(drive, 2.99, .8, approach - 17),
    ...loop.flatMap((c, i) => i === 1 ? [rim(c, 2.99), rim(c, -2.99, 0, 5.5)] : [rim(c, -2.99), rim(c, 2.99)]),
  ];
  const root = new T.Group(); root.name = 'drawer-housing-frontage';
  root.add(mesh(lines, seamLight, 'drawer-housing-guides', false),
    mesh(rims, edging, 'drawer-housing-edging', false), mesh(pools, lineGlow, 'drawer-housing-line-glow', false));
  return root;
}

/** Retain link ③'s connection to the fixed park surround after the tower moves. */
function parkSouthDrive(avenue: Curve, environment: T.Object3D) {
  const { x, z, avenue: distance } = PARK_SOUTH_DRIVE;
  const { p, n } = frame(avenue, distance, avenue.getLength());
  const at = (dx: number, dz: number, y = .2) => new T.Vector3(x + dx, y, z + dz);
  const mouth = p.addScaledVector(n, STREET_KIT.half - .55).setY(.237);
  const drive = new T.CatmullRomCurve3([mouth, at(39, -3.5, .237), at(34, -13, .234),
    at(29, -22, .2), at(22, -25, .18), at(14, -25, .18), at(-14, -25, .18)]);
  const length = drive.getLength();
  environment.add(
    mesh([band(drive, 0, length, -3.1, 3.1, 0, .25, [3, STREET_KIT.half])], avenueCeramic, 'park-south-drive', false),
    mesh([band(drive, 0, length, 3.1, 5.7, .007, 0, [2.4, 2.4])], footway, 'park-south-walk', false),
  );
  // The drive stopped square on the lawn 5-9 m short of the seaside walk. A landing in the footway stone closes the gap, level with both ends.
  const { z0, z1 } = PARK_SOUTH_LANDING, end = x - 14, walk = routes().promenades[1];
  const edge = Array.from({ length: 401 }, (_, i) => { const u = i / 400, q = walk.getPointAt(u), t = walk.getTangentAt(u); return [q.x + t.z * 3.3, q.z - t.x * 3.3] as P2; });
  const shore = (z: number) => { const i = edge.findIndex(q => q[1] >= z), [ax, az] = edge[i - 1], [bx, bz] = edge[i]; return ax + (bx - ax) * (z - az) / (bz - az); };
  const steps = Array.from({ length: 9 }, (_, i) => z0 + (z1 - z0) * i / 8);
  const level = (px: number, pz: number) => .187 + (.012 - .187) * Math.min(1, Math.max(0, (end - px) / (end - shore(pz))));
  const landing = drapedPolygon([[end, z0], [end, z1], ...steps.map(v => [shore(v), v] as P2).reverse()], level, 0, 1.2), at3 = landing.getAttribute('position');
  landing.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: at3.count }, (_, i) => [at3.getX(i) / 2.4, at3.getZ(i) / 2.4]).flat(), 2));
  environment.add(mesh([landing], footway, 'park-south-landing', false));
  const sides = [z0, z1].map(v => skirt([[end, v], [shore(v), v]], level, -.5));
  const guide = band(drive, 1.5, length - 1, -.075, .075, .012);
  const glow = glowLine(drive, 1.5, length - 1, -.27, .27, .008);
  const root = new T.Group(); root.name = 'park-south-access';
  // Cars stop here: a row of low posts across the end of the carriageway.
  const posts = Array.from({ length: 4 }, (_, i) => new T.CylinderGeometry(.11, .13, .8, 10).translate(end - .6, level(end - .6, z0 + 1) + .4, z0 + .9 + i * 1.5));
  root.add(mesh(sides, trim, 'park-south-landing-sides', false), mesh(posts, trim, 'park-south-posts'), mesh([guide], seamLight, 'park-south-guide', false), mesh([glow], lineGlow, 'park-south-glow', false));
  return root;
}

/** Shared Q07 platform and lit pedestrian link to the north footway of boulevard ④'s east extension. */
function podTowerAccess(environment: T.Object3D) {
  const { y, halfWidth, halfDepth, walkHalfWidth, walkEnd, walkY } = POD_TOWER;
  const at = (u: number, v: number, height = y) => new T.Vector3(...podTowerAt(u, height, v));
  const pad = new T.LineCurve3(at(0, -halfDepth), at(0, halfDepth));
  const walk = new T.LineCurve3(at(0, halfDepth), at(0, walkEnd, walkY));
  const tile: [number, number] = [2.4, 2.4], edgeDepth = .2;
  const platform = band(pad, 0, pad.getLength(), -halfWidth, halfWidth, 0, edgeDepth, tile);
  const ends = [
    cap(pad, 0, -halfWidth, halfWidth, y - edgeDepth, y, -1),
    cap(pad, pad.getLength(), -halfWidth, -walkHalfWidth, y - edgeDepth, y, 1),
    cap(pad, pad.getLength(), walkHalfWidth, halfWidth, y - edgeDepth, y, 1),
  ];
  const walkLength = walk.getLength();
  officePaving.map = footway.map;
  environment.add(
    mesh([platform, ...ends], officePaving, 'pod-tower-forecourt', false),
    mesh([band(walk, 0, walkLength, -walkHalfWidth, walkHalfWidth, 0, .55, tile)], officePaving, 'pod-tower-walk', false),
    ...q07Apron(officePaving),
  );
  const arrival = new T.LineCurve3(at(0, 23), at(0, halfDepth));
  const lit = [arrival, walk].flatMap(curve => [-2.45, 2.45].map(offset => ({ curve, offset })));
  const planterFrame = new T.LineCurve3(at(-26, 0), at(26, 0));
  const beds = [-22, 22].flatMap(v => [-23, 23].map(u =>
    planter({ ...frame(planterFrame, 26, 52), p: at(u, v) }, 0, 8.5, 2.8, 'broadleaf', 0, .48)));
  const root = new T.Group(); root.name = 'pod-tower-access';
  root.add(mesh(lit.map(({ curve, offset }) => band(curve, 0, curve.getLength() - .35, offset - .05, offset + .05, .012)), seamLight, 'pod-tower-guides', false),
    mesh(lit.map(({ curve, offset }) => glowLine(curve, 0, curve.getLength() - .35, offset - .17, offset + .17, .01)), lineGlow, 'pod-tower-line-glow', false),
    mesh(beds.map(bed => bed.wall), trim, 'pod-tower-planters'),
    mesh(beds.map(bed => bed.soil), leaf, 'pod-tower-beds'));
  plantBeds(root, beds.map(bed => bed.bed));
  return root;
}

const westHomesPath = (...points: [number, number, number][]) =>
  new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)), false, 'centripetal');
const westHomesPlatformY = .032;
const westHomesCeramic = avenueCeramic.clone();
westHomesCeramic.color.set('#ada69a');
const westHomesPaving = footway.clone();
westHomesPaving.color.set('#aab4b5');
// The west tip overlaps the surveyed promenade (top −.19 m). The branch stays north of the
// 86 m lot and approaches the shared east platform along its long axis.
const westHomesBranch = westHomesPath([-592.8, -.175, 132], [-575, -.238, 132], [-550, -.245, 126],
  [-528, -.245, 124], [-509, -.231, 127], [-493, -.165, 134], [-479, -.071, 143],
  [-470, .015, 151], [-469, westHomesPlatformY - .006, 157]);
const westHomesPlatform = new T.LineCurve3(new T.Vector3(-469, westHomesPlatformY, 155.5),
  new T.Vector3(-469, westHomesPlatformY, 192));
export const WEST_HOMES_ACCESS = 'west-homes-access';
export const westHomesAccessSpans = [
  { curve: westHomesBranch, halfWidth: 3.1, name: 'west-homes-branch' },
  { curve: westHomesPlatform, halfWidth: 4.6, name: 'west-homes-platform' },
];
export const westHomesAccessSamples = westHomesAccessSpans.flatMap(({ curve }) =>
  curve.getSpacedPoints(Math.ceil(curve.getLength())));
/** Leave room for the full backdrop grove plinth and crowns beyond the paving edge. */
export const westHomesGroveClearance = (x: number, z: number) =>
  westHomesAccessSamples.some(p => Math.hypot(x - p.x, z - p.z) < 25);

function westHomesAccess() {
  westHomesCeramic.map = avenueCeramic.map;
  westHomesPaving.map = footway.map;
  const [branch, platform] = westHomesAccessSpans;
  const paving = ({ curve, halfWidth }: typeof branch) =>
    band(curve, 0, curve.getLength(), -halfWidth, halfWidth, 0, .4, [2.4, 2.4]);
  const edge = (curve: Curve, offset: number, start: number, end: number) => [
    band(curve, start, end, offset - .055, offset + .055, .012),
    glowLine(curve, start, end, offset - .19, offset + .19, .01),
  ];
  const lights = [-2.73, 2.73].map(offset => edge(branch.curve, offset, 1.4, branch.curve.getLength() - 3));
  lights.push(edge(platform.curve, 4.15, 1, platform.curve.getLength() - 1));
  const root = new T.Group();
  root.name = WEST_HOMES_ACCESS;
  root.add(mesh([paving(branch)], westHomesCeramic, branch.name, false),
    mesh([paving(platform)], westHomesPaving, platform.name, false),
    mesh(lights.map(([guide]) => guide), seamLight, 'west-homes-guides', false),
    mesh(lights.map(([, glow]) => glow), lineGlow, 'west-homes-guide-glow', false),
    westHomesVerge());
  return root;
}

function westHomesVerge() {
  const [branch, platform] = westHomesAccessSpans;
  const verge = new T.Group();
  verge.name = 'west-homes-verge';
  const aprons: T.BufferGeometry[] = [], beds: ReturnType<typeof planter>[] = [];

  // The north-side bays follow the pedestrian branch, opening back onto the lawn between beds.
  for (const [from, to] of [[17, 35], [46, 68], [80, 103]]) {
    aprons.push(band(branch.curve, from, to, branch.halfWidth, 9, .004, .28, [2.4, 2.4]));
    const f = frame(branch.curve, (from + to) / 2, branch.curve.getLength());
    beds.push(planter(f, 6.7, to - from - 5, 3.25, 'broadleaf', f.p.y - .06, .42));
  }

  // An east-facing apron opens towards the neighbouring court. Keep both the western housing
  // entries and the southern departure for the Q06-A walk clear.
  aprons.push(band(platform.curve, 3, 30, platform.halfWidth, 13.2, .004, .42, [2.4, 2.4]));
  for (const [distance, length] of [[10, 9], [23, 10]]) {
    const f = frame(platform.curve, distance, platform.curve.getLength());
    beds.push(planter(f, 10.9, length, 3.5, 'none', f.p.y - .065, .42));
  }

  // Two low planting beds mark the outer edge of the housing lawn facing the waterfront.
  const lawnEdge = new T.LineCurve3(new T.Vector3(-574, -.39, 162), new T.Vector3(-566, -.39, 218));
  for (const [distance, length, width] of [[16, 18, 5.4], [39, 15, 4.2]]) {
    const f = frame(lawnEdge, distance, lawnEdge.getLength());
    beds.push(planter(f, 0, length, width, 'broadleaf', f.p.y, .48));
  }

  const paving = mesh(aprons, footway, 'west-homes-aprons', false);
  paving.receiveShadow = true;
  verge.add(paving, mesh(beds.map(bed => bed.wall), trim, 'west-homes-planter-rims'),
    mesh(beds.map(bed => bed.soil), leaf, 'west-homes-planting'));
  plantBeds(verge, beds.map(bed => bed.bed), { allowOutsideDistrict: true });
  return verge;
}

type CivicWalkEdge = (distance: number) => number;
type WalkPosition = readonly [distance: number, offset: number];
/** Seats turn to face the walk's centre line. */
type WalkSeat = { at: WalkPosition; width: number; back?: boolean };
type CivicWalk = {
  edge: readonly [negative: CivicWalkEdge, positive: CivicWalkEdge];
  planting: readonly { span: Span; side: -1 | 1; width: number }[];
  /** Planted verges on the lawn just outside the paving: [from, to] m along, the side, their depth and a street tree every `trees` m (0 none). */
  belts: readonly { span: Span; side: -1 | 1; width: number; trees: number; treeScale?: number }[];
  seats: readonly WalkSeat[];
  /** Green pergolas, each centred over a seat pocket. */
  shades: readonly WalkPosition[];
  /** Signs face people arriving from the walk's start. */
  signs: readonly { at: WalkPosition; label: string }[];
  residents: readonly { at: WalkPosition; yaw: number }[];
};
const walkPaving = paint('#d7dce6', .82);
const vergeSoil = paint('#66734b', .95);
const walkRoof = paint('#afbaa6', .65);
const walkKerb = paint('#8e959a', .7);
// Warm timber, as the target's pergolas: reads against the pale paving and the green roof garden.
const pergolaFrame = paint('#a8774f', .7);
const seatTop = paint('#9c7962', .76);
const walkGuide = nightLit(new T.MeshStandardMaterial({
  color: '#e7ded0', emissive: '#ffe4b5', emissiveIntensity: .22, roughness: .5,
}), 2.4, '#ffe4b5');
// Kerb lines and bollard heads: the night wayfinding, read from the wide shot (R6), so brighter than the seat guides.
const kerbLight = nightLit(new T.MeshStandardMaterial({
  color: '#f1e6d2', emissive: '#ffd99c', emissiveIntensity: .3, roughness: .45,
}), 6, '#ffd08a');
const atGrade = () => 0;

/** Ceramic seat with optional back, a warm contact surface and a light recessed under the front. */
function civicSeat(root: T.Group, { width, back }: WalkSeat) {
  for (const x of [-width / 2 + .48, width / 2 - .48]) box(root, [.28, .42, .58], [x, .21, 0], trim, .07);
  box(root, [width, .17, .8], [0, .42, 0], trim, .08);
  box(root, [width - .14, .09, .67], [0, .526, 0], seatTop, .043);
  box(root, [width - .3, .038, .028], [0, .394, .399], walkGuide, .009);
  if (back) {
    for (const x of [-width / 2 + .48, width / 2 - .48]) box(root, [.09, .48, .11], [x, .66, -.3], dark, .027);
    box(root, [width - .24, .34, .12], [0, .82, -.33], seatTop, .055);
  }
}

/** A planted pergola over a seat pocket: four slim posts, two beams and a slatted roof carrying a green roof garden
 *  whose leaves trail over both long edges (`plants` collects its planting bed in the walk's own space). */
function civicPergola(root: T.Group, plants: Bed[]) {
  const [w, d, h] = [8.4, 3.5, 3.15];
  for (const x of [-w / 2 + .3, w / 2 - .3]) for (const z of [-d / 2 + .2, d / 2 - .2]) {
    box(root, [.18, h, .18], [x, h / 2, z], pergolaFrame, .05);
    box(root, [.42, .06, .42], [x, .03, z], trim, .02);
  }
  for (const z of [-d / 2 + .2, d / 2 - .2]) box(root, [w, .26, .2], [0, h + .1, z], pergolaFrame, .05);
  for (let x = -w / 2 + .35; x <= w / 2 - .3; x += .7) box(root, [.09, .12, d + .5], [x, h + .29, 0], pergolaFrame, .02);
  box(root, [w - .5, .05, .09], [0, h - .06, d / 2 - .2], walkGuide, .02);
  root.updateMatrixWorld(true);
  const top = h + .3, local = new T.Vector3();
  plants.push({
    l: w - .4, w: d - .4, top: 0, kind: 'none',
    at: (sx, q) => root.localToWorld(local.set(sx, top + (Math.abs(q) > d / 2 - .6 ? -.2 : 0), q)).clone(),
  });
}

/** A continuous pale walk with flush widenings, low planted edges, shade, and an arrival zone. The curve carries its surveyed grade. */
export function civicWalk(curve: Curve, { edge: [negative, positive], planting, belts, seats, shades, signs, residents }: CivicWalk) {
  textured();
  walkPaving.map = footway.map;
  const root = new T.Group(), furniture = new T.Group(), len = curve.getLength();
  furniture.name = 'civic-walk-furniture';
  const surface = band(curve, 0, len, negative, positive, 0, .54, [2.4, 2.4], atGrade);
  const paving = mesh([surface], walkPaving, 'civic-walk-paving', false);
  paving.receiveShadow = true;
  root.add(paving, furniture);
  const guides: T.BufferGeometry[] = [], soils: T.BufferGeometry[] = [];
  const offsetPoint = (d: number, o: number) => {
    const { p, n } = frame(curve, d, len);
    return p.addScaledVector(n, o);
  };
  const place = ([d, o]: WalkPosition, yaw: number) => {
    const group = new T.Group();
    group.position.copy(offsetPoint(d, o));
    group.rotation.y = yaw;
    furniture.add(group);
    return group;
  };
  const beds = planting.map(({ span: [start, end], side, width }): Bed => {
    const edge = side < 0 ? negative : positive;
    const middle = (start + end) * .5;
    const taper = (d: number) => .35 + .65 * T.MathUtils.smoothstep(Math.min(d - start, end - d), 0, 2.1);
    const bedEdge = (d: number) => edge(d) - .23 * side;
    const nearest = (d: number) => bedEdge(d) - width * side * taper(d);
    const lo = side < 0 ? bedEdge : nearest, hi = side < 0 ? nearest : bedEdge;
    soils.push(band(curve, start, end, lo, hi, .065, .07, [1, 1], atGrade));
    for (let d = start + 1.6; d + 1.2 < end; d += 4.8) {
      guides.push(band(curve, d, d + .85,
        s => nearest(s) - side * .28 - .045, s => nearest(s) - side * .28 + .045, .014, 0, [1, 1], atGrade));
    }
    return {
      l: end - start - 1.2, w: width, kind: 'none', top: .055,
      at: (s, q) => {
        const d = middle + s;
        return offsetPoint(d, bedEdge(d) + (q - side * width / 2) * taper(d));
      },
    };
  });
  const guideStrips = mesh(guides, walkGuide, 'civic-walk-guides', false);
  // Outer verges: deep mixed planting on the lawn against the paving edge, with street trees, so the walk reads as a planted street.
  const crowns: { position: number[]; scale: number; type: string }[] = [], verges: Bed[] = [];
  belts.forEach(({ span: [start, end], side, width, trees, treeScale = 1 }, k) => {
    const edge = side < 0 ? negative : positive, middle = (start + end) / 2;
    const taper = (d: number) => .3 + .7 * T.MathUtils.smoothstep(Math.min(d - start, end - d), 0, 3);
    // A 0.3 m grass strip separates the soil from the kerb; plant centres stand at least 1.3 m off the paving so they never lean over it.
    const inner = (d: number) => edge(d) + side * .3, outer = (d: number) => inner(d) + side * width * taper(d);
    soils.push(band(curve, start, end, side < 0 ? outer : inner, side < 0 ? inner : outer, .06, .08, [1, 1], atGrade));
    verges.push({
      l: end - start - 1, w: width, kind: 'none', top: .05,
      at: (s, q) => { const d = middle + s; return offsetPoint(d, inner(d) + side * (1 + (width / 2 - .5 + q) * taper(d))); },
    });
    if (trees) for (let d = start + trees * (.5 + .3 * hash(k)); d < end - 2; d += trees) {
      const p = offsetPoint(d, edge(d) + side * (.3 + width * .6 * taper(d)));
      crowns.push({ position: [p.x, -p.z, p.y + .05], scale: treeScale * (.6 + hash(k * 7 + d) * .18), type: 'broadleaf' });
    }
  });
  // Grey stone kerb lines both paving edges, as the street's finished border.
  const kerbs = [band(curve, 0, len, negative, s => negative(s) + .32, .03, .06, [1, 1], atGrade),
    band(curve, 0, len, s => positive(s) - .32, positive, .03, .06, [1, 1], atGrade)];
  // Night wayfinding: a warm line set into each kerb the whole way, brightened to 2.4 at night with the other guides.
  const kerbLines = mesh([band(curve, .5, len - .5, s => negative(s) + .06, s => negative(s) + .34, .075, 0, [1, 1], atGrade),
    band(curve, .5, len - .5, s => positive(s) - .34, s => positive(s) - .06, .075, 0, [1, 1], atGrade)], kerbLight, 'civic-walk-kerb-lights', false);
  root.add(mesh(soils, vergeSoil, 'civic-walk-beds'), mesh(kerbs, walkKerb, 'civic-walk-kerb', false), guideStrips, kerbLines);
  // Low bollard lamps stand in the verges (0.9 m into the soil) every 9 m, alternating sides.
  belts.forEach(({ span: [start, end], side }, k) => {
    const edge = side < 0 ? negative : positive;
    for (let d = start + 3 + 4.5 * (k % 2); d < end - 2; d += 9) {
      const lamp = place([d, edge(d) + side * 1.2], 0);
      box(lamp, [.18, .9, .18], [0, .45, 0], dark, .04);
      box(lamp, [.3, .3, .3], [0, 1.02, 0], kerbLight, .06);
    }
  });
  plantBeds(root, beds, { tint: '#afc4a7', plantScale: .82 });
  // Finer, denser planting (R6): many small plants read as a planted border, not a few big lumps.
  plantBeds(root, verges, { plantScale: .62, blooms: .14, spacing: .68 });
  if (crowns.length) plantCanopy(root, { instances: crowns, allowOutsideDistrict: true });

  for (const seat of seats) {
    const { n } = frame(curve, seat.at[0], len), face = n.multiplyScalar(-Math.sign(seat.at[1]));
    civicSeat(place(seat.at, Math.atan2(face.x, face.z)), seat);
  }
  const roofGarden: Bed[] = [];
  for (const shade of shades) {
    const { t } = frame(curve, shade[0], len);
    civicPergola(place(shade, Math.atan2(t.z, -t.x)), roofGarden);
  }
  for (const marker of signs) {
    const { t } = frame(curve, marker.at[0], len);
    const post = place(marker.at, Math.atan2(-t.x, -t.z));
    box(post, [.3, 1.78, .36], [0, .88, 0], dark, .13);
    box(post, [.076, 1.48, .045], [0, .83, .186], walkGuide, .015);
    if (typeof document !== 'undefined') {
      sign(post, { windows: [], signs: [], random: () => 0 }, marker.label, 0, 2.03, .1, 2.9, .69, '#344950', '#fff0d6');
    }
  }
  plantBeds(root, roofGarden, { plantScale: 1.15, blooms: .22 });
  const baked = bake(furniture);
  furniture.add(...baked);
  // Rotation takes ownership of the finishes to fade the lot. Read the current city clock
  // from the shared guide finish even when the lot's opacity is already settled.
  for (const [source, objects] of [[walkGuide, [guideStrips, ...baked.filter(part => part.material === walkGuide)]],
    [kerbLight, [kerbLines, ...baked.filter(part => part.material === kerbLight)]]] as const) {
    for (const object of objects) object.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
      if (material instanceof T.MeshStandardMaterial) material.emissiveIntensity = source.emissiveIntensity;
    };
  }

  const people = pedestrians(root, residents.length, 'civic-walk-residents');
  const pose = new T.Object3D();
  residents.forEach(({ at: [distance, offset], yaw }, i) => {
    pose.position.copy(offsetPoint(distance, offset));
    pose.rotation.y = yaw;
    pose.scale.setScalar(i % 3 === 0 ? 1.1 : 1.04);
    people.set(i, pose);
  });
  people.flush();
  return root;
}

// End on the exported walkable surface. A's diagonal walk crosses a raised perimeter
// kerb; B's paved tongue and C's gathering plaza meet the new paving at grade.
const WEST_HOMES_FRONTAGES = {
  A: westHomesPath([-471.8, westHomesPlatformY - .006, 159], [-480, .061, 157],
    [-487.5, .105, 153], [-491.1, .106, 155.1], [-494.35, -.012, 158.35], [-496.1, -.167, 160.1]),
  B: westHomesPath([-471.8, westHomesPlatformY - .006, 180], [-480, -.067, 182.5], [-490.3, -.166, 184]),
  C: new T.LineCurve3(new T.Vector3(-471.8, westHomesPlatformY - .006, 186.5), new T.Vector3(-480.7, -.167, 186.5)),
};

export function westHomesFrontage(option: keyof typeof WEST_HOMES_FRONTAGES) {
  // A survey snapshot can load the houses before the environment's street network.
  textured();
  westHomesPaving.map = footway.map;
  const walk = WEST_HOMES_FRONTAGES[option];
  const halfWidth = option === 'A' ? 2 : option === 'B' ? 3.8 : 2.6;
  return mesh([band(walk, 0, walk.getLength(), -halfWidth, halfWidth, 0, .3, [2.4, 2.4])],
    westHomesPaving, 'west-homes-frontage', false);
}

/** Entrance polish (owner 2026-11-20): paved forecourts where the three megastructures meet the ground, so each entrance, walkway landing and
 * street footway shares one floor instead of stopping on the lawn. Civic core: a half-round forecourt before the foyer steps (r 80 m, the court
 * pool stays clear behind) and a 10 m promenade (no planters: a Meter pod's disc reaches its east edge at (7, −58)) from the foyer door (local angle 1.95) to avenue ①'s outside footway (12.5 m off its centreline).
 * Ring: an apron on the plinth's west and plaza sides (the avenue passes its east corner, a Meter pavilion bay its plaza corner). Hull: a forecourt over the old self-assembling
 * building's ground in front of the shopfront storey, joined to ①'s footway. Planters break up the hull's floor. */
export const FORECOURTS = {
  civic: { r: 80, door: CIVIC.door, half: 5, reach: 107.3 },
  // Ring-local [x0, x1, z0, z1] strips outside the plinth (x ±30, z ±25): west, and the plaza side short of the staffed-pavilion bay that stands
  // across the plinth's +x/+z corner (automationBays index 4, its west edge at x ≈ 3 here). The −z side stays lawn: DECKS' forecourt walks use it.
  // No planters here: the membrane housing site (45, −215) stands on the paving's west corner.
  ring: [[-38, -30, -25, 40], [-30, -5, 25, 40]],
  // Hull-local u, d (megastructures.ts `hull`): from u 50 east (11 m clear of the surveyed Hilton's east face, x −244, whose doorway walks the
  // landmark checks still sample) to ①'s outside footway edge, 12.5 m off its centreline, whatever its angle.
  hull: { u: 50, d: [-46, -3], kerb: 12.5 },
} as const;
function landmarkForecourts(avenue: Curve, environment: T.Object3D) {
  const y = CIVIC.foyerPavingY, tile: [number, number] = [2.4, 2.4], paving: T.BufferGeometry[] = [], beds: ReturnType<typeof planter>[] = [];
  const line = (a: T.Vector3, b: T.Vector3) => new T.LineCurve3(a, b);
  // The surveyed lawn rises up to ~1 m round the ring and hull, so their pads follow it: a 3 m grid, each vertex `y` over the landscape below.
  const lawn: T.Object3D[] = [], ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  environment.updateMatrixWorld(true);
  environment.traverse(o => { if (o instanceof T.Mesh && !Array.isArray(o.material) && o.material.name === 'landscape') lawn.push(o); });
  const lawnAt = (x: number, z: number) => { ray.set(new T.Vector3(x, 20, z), down); ray.far = 25; const h = ray.intersectObjects(lawn, false)[0]; return h && h.point.y < 3 ? Math.max(0, h.point.y) : 0; };
  /** Paving over corner(a, b) for a, b in 0..1, draped on the lawn. */
  const pad = (corner: (a: number, b: number) => T.Vector3, la: number, lb: number) => {
    const na = Math.max(1, Math.ceil(la / 3)), nb = Math.max(1, Math.ceil(lb / 3)), pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= na; i++) for (let j = 0; j <= nb; j++) { const p = corner(i / na, j / nb); pos.push(p.x, lawnAt(p.x, p.z) + y, p.z); uv.push(p.x / tile[0], p.z / tile[1]); }
    for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const k = i * (nb + 1) + j; idx.push(k, k + 1, k + nb + 1, k + 1, k + nb + 2, k + nb + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index!.array.reverse(); g.computeVertexNormals(); }
    return g;
  };
  // Civic: one outline (half disc plus the promenade tongue), so no two paving layers overlap.
  const { r, door, half, reach } = FORECOURTS.civic, C = civicAt([-8, 0, -2]), shape = new T.Shape(), d = Math.asin(half / r);
  const at = (rr: number, t: number, a = door) => [Math.cos(a) * rr - Math.sin(a) * t, Math.sin(a) * rr + Math.cos(a) * t] as const;
  shape.moveTo(0, -8);
  for (let a = -.1; a <= Math.PI + .1 + 1e-6; a += .04) {
    if (a > door - d && a - .04 <= door - d) for (const [rr, t] of [[r * Math.cos(d), -half], [reach, -half], [reach, half], [r * Math.cos(d), half]] as const) shape.lineTo(...at(rr, t));
    if (Math.abs(a - door) > d) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const disc = new T.ShapeGeometry(shape, 1).rotateX(-Math.PI / 2).translate(C[0], y, C[2]), uv = disc.attributes.uv, pos = disc.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / tile[0], pos.getZ(i) / tile[1]);
  paving.push(disc);
  // Flush inlays leave the promenade clear and carry the avenue's light to the foot of the foyer steps.
  const guideAt = (radius: number, across: number) => {
    const [x, z] = at(radius, across);
    return new T.Vector3(C[0] + x, y + .009, C[2] - z);
  };
  const guide = (r0: number, t0: number, r1: number, t1: number, width: number) => {
    const c = line(guideAt(r0, t0), guideAt(r1, t1));
    return band(c, 0, c.getLength(), -width / 2, width / 2, 0);
  };
  const foot = CIVIC.stepEdge * CIVIC.k + .16;
  const guides = [-2.4, 2.4].map(t => guide(reach - .65, t, foot, t, .24));
  for (const radius of [97, 88, 77]) for (const side of [-1, 1])
    guides.push(guide(radius + 1.65, side * 1.3, radius, 0, .29));
  // Ring: its local x runs (cos yaw, −sin yaw), z (sin yaw, cos yaw).
  const ring = (lx: number, lz: number) => new T.Vector3(RING.x + lx * Math.cos(RING.yaw) + lz * Math.sin(RING.yaw), 0, RING.z - lx * Math.sin(RING.yaw) + lz * Math.cos(RING.yaw));
  for (const [x0, x1, z0, z1] of FORECOURTS.ring) paving.push(pad((a, b) => ring(x0 + (x1 - x0) * a, z0 + (z1 - z0) * b), x1 - x0, z1 - z0));
  // Hull: u along its front base line, d back into it (megastructures.ts `hull`).
  const hull = (u: number, dd: number) => new T.Vector3(HULL.x + u * Math.cos(HULL.yaw) + dd * Math.sin(HULL.yaw), 0, HULL.z - u * Math.sin(HULL.yaw) + dd * Math.cos(HULL.yaw));
  const { u: u0, d: [d0, d1], kerb: edge } = FORECOURTS.hull, kerb = avenue.getSpacedPoints(Math.ceil(avenue.getLength()));
  const toAvenue = (p: T.Vector3) => Math.min(...kerb.map(q => Math.hypot(q.x - p.x, q.z - p.z)));
  const uEnd = (dd: number) => { let u: number = u0; while (u < 130 && toAvenue(hull(u + .25, dd)) > edge) u += .25; return u; }; // first reach of the footway
  const ends = new Map<number, number>(), endAt = (b: number) => { if (!ends.has(b)) ends.set(b, uEnd(d0 + (d1 - d0) * b)); return ends.get(b)!; };
  paving.push(pad((a, b) => hull(u0 + (endAt(b) - u0) * a, d0 + (d1 - d0) * b), endAt(.5) - u0, d1 - d0));
  const front = line(hull(u0, -30), hull(94, -30));
  for (const [s, o] of [[7, 0], [34, -6]] as const) { const f = frame(front, s, front.getLength()), c = f.p.clone().addScaledVector(f.n, o); beds.push(planter(f, o, 10, 2.4, 'broadleaf', lawnAt(c.x, c.z) + y)); }
  environment.add(mesh(paving, footway, 'landmark-forecourts', false));
  const root = new T.Group(); root.name = 'landmark-forecourts';
  root.add(mesh(beds.map(b => b.wall), trim, 'landmark-forecourt-planters'), mesh(beds.map(b => b.soil), leaf, 'landmark-forecourt-beds'));
  plantBeds(root, beds.map(b => b.bed));
  root.add(mesh(guides, seamLight, 'fuji-forecourt-guides', false));
  return root;
}

/** Fixed shared spur from ④'s light crossing to the two track landings and the lobby walk. */
function eventShelfAccess(boulevard: Curve, environment: T.Object3D) {
  const { x, z } = changeSites.sw;
  const { trackEnd, plinthEdge, tracks: [west, east] } = EVENT_SHELF_FRONTAGE;
  const { p, n } = frame(boulevard, WATER.bridge, boulevard.getLength());
  const at = (dx: number, dz: number, y: number) => new T.Vector3(x + dx, y, z + dz);
  const drive = new T.CatmullRomCurve3([
    p.clone().addScaledVector(n, -12.7).setY(.25), p.addScaledVector(n, -18).setY(.24),
    at(-65, -29, .21), at(-48, -32, .17), at(-30, -34, .13), at(west - 5.1, trackEnd - 1.6, .11),
  ]);
  const apron = new T.LineCurve3(at(west - 5.3, trackEnd - 1.65, .10), at(east + 5.3, trackEnd - 1.65, .10));
  const walk = new T.LineCurve3(at(0, trackEnd - .4, .111), at(0, plinthEdge + .2, .196));
  const pave = (c: Curve, half: number) => band(c, 0, c.getLength(), -half, half, 0, .18, [2.4, 2.4]);
  environment.add(
    mesh([pave(drive, 1.8)], avenueCeramic, 'event-shelf-drive', false),
    mesh([pave(apron, 1.75), pave(walk, 1.5)], footway, 'event-shelf-forecourt', false),
  );
  const length = drive.getLength();
  return mesh([
    band(drive, 1, length - .8, -.065, .065, .01),
    ...[-1.25, 1.25].map(offset => band(walk, .5, walk.getLength() - .6, offset - .05, offset + .05, .008)),
  ], seamLight, 'event-shelf-access-guides', false);
}

/** The kit along the street network: A on the U route (`STREET_KIT`), B on the ④ boulevard (`BOULEVARD`), and the stage 3 water (`waterGarden`). The ceramic, footways and terraces join
 * `environment` (it then stands on them); the planters, plants, rings, blades and lines come back for the scene. A's planters also keep 1.5 m
 * clear of every Yurikamome pier within the verges, found in the loaded environment. */
export function streetNetwork(environment: T.Object3D) {
  const [u, boulevard] = routes().streets, L = u.getLength(), K = STREET_KIT, samples = Array.from({ length: Math.ceil(L) + 1 }, (_, d) => frame(u, d, L));
  const hits: [number[], number[]] = [[], []], v = new T.Vector3();
  environment.updateMatrixWorld(true);
  environment.traverse(o => {
    if (!(o instanceof T.Mesh) || !o.name.startsWith('YURIKAMOME_PIERS')) return;
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (v.y > 4) continue;
      let best = 0, e = Infinity; samples.forEach((f, d) => { const q = (f.p.x - v.x) ** 2 + (f.p.z - v.z) ** 2; if (q < e) { e = q; best = d; } });
      const f = samples[best], off = (v.x - f.p.x) * f.n.x + (v.z - f.p.z) * f.n.z, side = off < 0 ? 0 : 1;
      if (Math.abs(off) < K.half + 12.5 && best > 0 && best < samples.length - 1) hits[side].push(best);
    }
  });
  // Pier spans per side: metres along that a pier's foot reaches, padded 1.5 m and merged.
  const piers = hits.map(ds => ds.sort((a, b) => a - b).reduce((out: Span[], d) => { const last = out.at(-1); if (last && d - 1.5 <= last[1]) last[1] = d + 1.5; else out.push([d - 1.5, d + 1.5]); return out; }, []));
  const root = new T.Group(); root.name = 'street-network';
  root.add(avenueStreet(u, K.from, L, [-K.half, K.half], { reach: K.inside, gaps: [...K.gaps.inside, ...piers[0]] }, { reach: K.outside, gaps: [...K.gaps.outside, ...piers[1]] }, K.crossings, () => 0),
    boulevardStreet(boulevard, 0, boulevard.getLength(), BOULEVARD.crossings, () => 0, BOULEVARD.gaps), waterGarden(), automationHubAccess(u, environment), drawerHousingAccess(u, environment), parkSouthDrive(u, environment), podTowerAccess(environment), westHomesAccess(), landmarkForecourts(u, environment), eventShelfAccess(boulevard, environment));
  for (const name of ['street-ceramic', 'street-footway', 'boulevard-ceramic', 'boulevard-terraces']) environment.add(root.getObjectByName(name)!);
  return root;
}
