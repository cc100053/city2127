// Phase 3 surroundings (nine-question siting, 2026-12-03): street trees round two fixed rotation lots whose edges read as bare
// lawn from their headline shots. They stand for every option on the lot, so they are fixed city, not part of a lot fade.
//   Q08 south recycling lot: a double ring of trees just outside the 188 m lot, broken where the lot's walks meet the city.
//   Q07 east office forecourt: an avenue of trees round the shared 62 × 55 m platform, open on the north footway link.
import type { Object3D } from 'three';
import { plantCanopy } from './coastalCanopy.ts';
import { LOTS, POD_TOWER, podTowerAt } from './layout.ts';

const rand = (k: number) => { const v = Math.sin(k * 91.7 + 47.3) * 24634.6345; return v - Math.floor(v); };
type Tree = { position: number[]; scale: number; type: string };
/** coastalCanopy takes [x, −z, height]. */
const tree = (x: number, z: number, k: number, scale = .7): Tree =>
  ({ position: [x, -z, 0], scale: scale * (.85 + rand(k) * .3), type: 'broadleaf' });

export function q08RingTrees() {
  const { x, z, size } = LOTS['south-cycle'], out: Tree[] = [];
  let k = 0;
  for (const radius of [size / 2 + 6, size / 2 + 13]) {
    const count = Math.floor(2 * Math.PI * radius / 9);
    for (let i = 0; i < count; i++, k++) {
      const a = (i + (radius > size / 2 + 8 ? .5 : 0)) / count * Math.PI * 2;
      // Gaps on the four lot axes (its walks and service road).
      if ([0, 1, 2, 3].some(q => Math.abs(Math.atan2(Math.sin(a - q * Math.PI / 2), Math.cos(a - q * Math.PI / 2))) < 11 / radius)) continue;
      out.push(tree(x + Math.cos(a) * radius, z + Math.sin(a) * radius, k, .8));
    }
  }
  return out;
}

export function q07AvenueTrees() {
  const { halfWidth, halfDepth } = POD_TOWER, out: Tree[] = [], edge = 3.5;
  let k = 100;
  const add = (u: number, v: number) => { const [px, , pz] = podTowerAt(u, 0, v); out.push(tree(px, pz, k++, .65)); };
  for (let v = -halfDepth; v <= halfDepth + .1; v += 7.5) for (const u of [-halfWidth - edge, halfWidth + edge]) add(u, v);
  for (let u = -halfWidth + 3; u <= halfWidth - 3 + .1; u += 7.5) {
    add(u, -halfDepth - edge);
    if (Math.abs(u) > 8) add(u, halfDepth + edge);
  }
  return out;
}

export function plantSiteSurrounds(scene: Object3D) {
  plantCanopy(scene, { instances: [...q08RingTrees(), ...q07AvenueTrees()], seedOffset: 7000, allowOutsideDistrict: true });
}
