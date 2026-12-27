// R6: the 2027 land follows the line of the 2127 shore. Reads the delivered GLBs and applies the load-time fits.
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import assert from './assert.ts';
import { fitBoardwalk } from '../src/boardwalk27.ts';
import { groundAt, Ground } from '../src/city2027Map.ts';
import { inPolygon } from '../src/overlapCut.ts';
import { personPoses2027, walks2027 } from '../src/movers2027.ts';
import { cleared27, coastLine, fitShore, offshore27 } from '../src/shore27.ts';

const loader = new GLTFLoader().register(parser => ({ name: 'plain', loadMaterial: (i: number) => Promise.resolve(new T.MeshBasicMaterial({ name: parser.json.materials[i].name, side: T.DoubleSide })) }));
const meshes: T.Mesh[] = [], proxies: T.Object3D[] = [], tints: number[] = [];
for (const zone of ['core', 'mid']) {
  const data = readFileSync(new URL(`../asset/models/odaiba2027/odaiba2027_${zone}.glb`, import.meta.url));
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, '');
  fitBoardwalk(scene); fitShore(scene); scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (/^(TREE|LAMP|PROP)27_/.test(o.name)) proxies.push(o);
    if (!(o instanceof T.Mesh) || !/_ground|_roads|_shore/.test(o.name)) return;
    o.geometry.computeBoundingBox(); meshes.push(o);
    if (/_ground_3$/.test(o.name)) { const c = o.geometry.attributes.color; for (let i = 0; i < c.count; i++) if (c.getX(i) > .98 && c.getY(i) > .98 && c.getZ(i) < .85) tints.push(i); }
  });
}
const ray = new T.Raycaster(undefined, undefined, 0, 4), down = new T.Vector3(0, -1, 0);
/** Height of the 2027 ground at (x, z); undefined over the sea (its level is about −0.8). */
function land(x: number, z: number) {
  ray.set(new T.Vector3(x, 3.2, z), down);
  return ray.intersectObjects(meshes.filter(({ geometry: { boundingBox: b } }) => b!.min.x <= x && b!.max.x >= x && b!.min.z <= z && b!.max.z >= z), false)[0]?.point.y;
}
/** Points `d` metres inland of the shared line. */
function* along(from: number, to: number, d: number, axis: 0 | 1, pick: (x: number, z: number) => boolean) {
  for (let i = 1; i < coastLine.length; i++) for (const u of [.25, .75]) {
    const [a, b] = [coastLine[i - 1], coastLine[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = T.MathUtils.lerp(a[0], b[0], u), z = T.MathUtils.lerp(a[1], b[1], u);
    if ((axis ? z : x) < from || (axis ? z : x) > to || !pick(x, z)) continue;
    yield [x + (b[1] - a[1]) / l * d, z - (b[0] - a[0]) / l * d] as const;
  }
}
function shore(name: string, points: () => Iterable<readonly [number, number]>, on: boolean) {
  let n = 0; const bad: string[] = [];
  for (const [x, z] of points()) { n++; if ((land(x, z) !== undefined) !== on) bad.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
  assert.ok(n > 8, `${name}: ${n} points`); assert.equal(bad.length, 0, `${name}: ${on ? 'water' : 'land'} at ${bad.slice(0, 6).join(' ')}`);
}
// A and C: sea outside the line, land inside it. D: a quay out to it.
const north = (_: number, z: number) => z < -330;
shore('A outside', () => along(36, 690, -2.5, 0, north), false);
shore('A and C inside', () => along(36, 690, 2, 0, north), true);
shore('C east inside', () => along(-500, -112, 2, 1, x => x > 600), true);
shore('D inside', () => along(170, 1328, 2, 1, x => x > 600), true);
shore('D middle', () => along(170, 1328, 12, 1, x => x > 600), true);
shore('D outside', () => along(200, 1328, -2.5, 1, x => x > 600), false);
for (const [x, z] of [[60, -520], [200, -500], [260, -500], [100, -440]]) assert.ok(offshore27(x, z) && land(x, z) === undefined && groundAt(x, z) === Ground.Water, `A: old lawn at ${x},${z}`);
// F: no open slit between the boardwalk and its sea wall, across the whole gap.
const slit: string[] = [];
for (let z = 278; z < 520; z += 4) for (let x = -601; x < -586; x += .5) if (land(x, z) === undefined && land(x - 1.6, z) !== undefined) slit.push(`${x},${z}`);
assert.equal(slit.length, 0, `F: water at ${slit.slice(0, 6).join(' ')}`);
// No seam at the Arena's two ends, under the trimmed lawn or at the core / mid join.
for (let x = 690.5; x < 709; x += 1.5) for (const z of [-108.1, -107.9, 165.4, 165.7, 599.9, 600.1]) assert.ok(land(x, z) !== undefined, `open seam at ${x},${z}`);
assert.equal(tints.length, 0, 'the yellow-green band is back');
// Nothing is planted on the cut (the loader drops what `cleared27` names), nobody walks there.
assert.ok(proxies.some(o => { const p = o.getWorldPosition(new T.Vector3()); return cleared27(p.x, p.z); }), 'the filter no longer meets any tree or bench');
const cut: [number, number][] = [[18, -365], [18, -536], [380, -536], [300, -482], [200, -443], [100, -406]];
const walks = walks2027();
for (let t = 0; t < 600; t += 5) for (const p of personPoses2027(t, walks)) {
  if (p.scale < .1) continue;
  assert.ok(!inPolygon(p.x, p.z, cut), `someone on the cut lawn at ${p.x.toFixed(0)},${p.z.toFixed(0)}, t ${t}`);
}
console.log('shore27: ok');
