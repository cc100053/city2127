// Park kit (road audit, rex 2026-12-09; accepted look: the west bay park R7, road-fix-a/r7): raised lawn beds in a white kerb, round
// fountains and bench rings. Everything is built in a group's own x, z plane, y up from its origin; the caller places the group on the
// ground. Library entry: asset/models/LIBRARY.md, "Procedural street furniture".
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, trim } from './cityRig.ts';
import { placeObject } from './lotSurroundings.ts';
import { cityLawn } from './siteSurrounds.ts';

export type Ring = readonly (readonly [number, number])[];
export const parkWater = paint('#7fb6cc', .12, .2), parkRim = paint('#ecebe5', .6);
/** A bed's turf height over the paving, metres. */
export const BED_HEIGHT = .32;

export const parkMesh = (g: T.Object3D, geo: T.BufferGeometry, mat: T.Material, py: number) => { const m = new T.Mesh(geo, mat); m.position.y = py; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
/** Extrudes a plan shape (points in the group's x, z plane) `depth` high. */
export const slab = (sh: T.Shape, depth: number) => { const geo = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 24 }); geo.rotateX(Math.PI / 2); geo.translate(0, depth, 0); return geo; };

/** Raised lawn beds: each ring's turf `height` up inside a 0.3 m white kerb. One mesh for the turf (the city lawn, 32 m a tile), one for the kerbs. */
export function raisedBeds(g: T.Object3D, rings: readonly Ring[], height = BED_HEIGHT) {
  const turf = mergeGeometries(rings.map(r => slab(new T.Shape(r.map(([x, z]) => new T.Vector2(x, z))), height)));
  const uv = turf.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 32, uv.getY(i) / 32);
  parkMesh(g, turf, cityLawn, 0);
  const kerbs: T.BufferGeometry[] = [];
  for (const r of rings) r.forEach(([x0, z0], i) => { const [x1, z1] = r[(i + 1) % r.length], len = Math.hypot(x1 - x0, z1 - z0); if (len < .05) return;
    const k = new T.BoxGeometry(len + .3, height + .1, .3); k.rotateY(-Math.atan2(z1 - z0, x1 - x0)); k.translate((x0 + x1) / 2, (height + .1) / 2, (z0 + z1) / 2); kerbs.push(k.toNonIndexed()); });
  parkMesh(g, mergeGeometries(kerbs), parkRim, 0);
}

/** A round basin (radius r) with, if `tiers`, a pedestal and a raised bowl; built at the group origin. */
export function fountain(g: T.Object3D, r: number, tiers: boolean) {
  parkMesh(g, new T.CylinderGeometry(r, r + .2, .55, 40), parkRim, .275);
  parkMesh(g, new T.CylinderGeometry(r - .45, r - .45, .06, 40), parkWater, .57);
  if (!tiers) return;
  parkMesh(g, new T.CylinderGeometry(.55, .75, 1.6, 16), parkRim, 1.3);
  parkMesh(g, new T.CylinderGeometry(1.9, .5, .4, 24), parkRim, 2.2);
  parkMesh(g, new T.CylinderGeometry(1.7, 1.7, .05, 24), parkWater, 2.42);
  parkMesh(g, new T.CylinderGeometry(.18, .25, 1, 10), trim, 2.9);
}

/** Benches on a ring of radius r whose seats face its centre (`out`: face away). */
export function benchRing(g: T.Object3D, r: number, n: number, out = false, from = 0) {
  for (let k = 0; k < n; k++) { const t = from + k / n * Math.PI * 2 + Math.PI / n, f = out ? 1 : -1;
    g.add(placeObject('bench', Math.cos(t) * r, 0, Math.sin(t) * r, Math.atan2(f * Math.cos(t), f * Math.sin(t)), k, { label: '' })); }
}

/** Even-odd point test against one ring. */
export const inRing = (x: number, z: number, r: Ring) => {
  let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
  return c;
};
