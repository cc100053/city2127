// Run against npm run dev: node tests/streetFurniture27.browser.mjs (CITY2127_URL, CITY2127_CHROME, CITY2127_PLAYWRIGHT_PATH as for capture).
// The 2027 road furniture against the meshes of the 2027 city (BVH rays, src/fastRaycast.ts), the checks tests/streetFurniture27.test.ts
// cannot make without them:
//   floating / buried  every pole, post and street light stands on the surface under it (within 0.3 m)
//   through structures nothing between a pole's foot and its top (a building, the guideway deck, a footbridge, a canopy)
//   arms and boards    no signal arm, sign arm or gantry beam runs into a structure along its length
//   carriageway        no foot stands on asphalt (the road meshes' material), except the gantry posts in the expressway cutting
import assert from './assert.ts';
import { launchBrowser, newCityPage } from '../scripts/capture.mjs';
import { writeFileSync } from 'node:fs';

const base = process.env.CITY2127_URL ?? 'http://127.0.0.1:5173/';
const browser = await launchBrowser(), errors = [];
const page = await newCityPage(browser, { width: 640, height: 360 }, errors);
await page.goto(new URL('/?hour=12', base).href, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps, null, { timeout: 300000 });
await page.evaluate(() => window.cityTimeJump(0, 0));
await page.waitForFunction(() => window.cityScene?.getObjectByName('z27-street-furniture'), null, { timeout: 300000 });

const report = await page.evaluate(async () => {
  const T = await import('/node_modules/.vite/deps/three.js');
  const { accelerate } = await import('/src/fastRaycast.ts');
  const scene = window.cityScene, roots = ['z27-city-core', 'z27-city-mid', 'z27-city-fuji'].map(n => scene.getObjectByName(n));
  accelerate(...roots);
  const ray = new T.Raycaster(), m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
  const solid = h => h.object.visible !== false && !h.object.isInstancedMesh && !/glass|water|sea|WIN$/i.test([h.object.material].flat()[0]?.name ?? '');
  const cast = (from, dir, far) => { ray.set(from, dir); ray.far = far; return ray.intersectObjects(roots, true).filter(solid)[0]; };
  const up = new T.Vector3(0, 1, 0), down = new T.Vector3(0, -1, 0);
  // Every upright: [mesh name, unit height (m at scale 1)].
  const uprights = [['JP_SIGNAL_POLE', 1], ['JP_SIGN_POST', 1], ['JP_SIGN_POST_TALL', 1], ['JP_STREETLIGHT_SINGLE', 10], ['JP_STREETLIGHT_DOUBLE', 10],
    ['JP_STREETLIGHT_WALKWAY', 4.5], ['JP_STREETLIGHT_GARDEN', .9]];
  const out = { checked: 0, floating: [], buried: [], through: [], onAsphalt: [], arms: [] };
  for (const [name, unit] of uprights) {
    const mesh = scene.getObjectByName(name); if (!mesh) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); m.decompose(p, q, s);
      const height = unit * s.y, at = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), name];
      out.checked++;
      const below = cast(p.clone().setY(p.y + .6), down, 3);
      if (!below || below.distance > .9) out.floating.push([...at, below ? +(below.distance - .6).toFixed(2) : null]);
      else if (below.distance < .3) out.buried.push([...at, +(below.distance - .6).toFixed(2)]);
      const mat = below ? [below.object.material].flat()[0]?.name ?? '' : '';
      if (below && /road|asphalt/i.test(mat) && !/paint|mark/i.test(mat)) out.onAsphalt.push([...at, mat]);
      const above = cast(p.clone().setY(p.y + .4), up, Math.max(.2, height - .4));
      if (above) out.through.push([...at, above.object.name, +(above.distance + .4).toFixed(2)]);
    }
  }
  // Arms (unit +x, scaled by length) and the gantry beams: a ray along each.
  for (const name of ['JP_SIGNAL_ARM', 'JP_SIGN_ARM', 'JP_SIGN_EXPRESSWAY_GANTRY']) {
    const mesh = scene.getObjectByName(name); if (!mesh) continue;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); m.decompose(p, q, s);
      const dir = new T.Vector3(1, 0, 0).applyQuaternion(q), from = p.clone().addScaledVector(dir, .3);
      // A beam that ends on the cutting's wall tops touches them at its very ends: the middle must be clear.
      const end = name === 'JP_SIGN_EXPRESSWAY_GANTRY' ? .6 : 0;
      const hit = cast(from.clone().addScaledVector(dir, end), dir, Math.max(.1, s.x - .3 - 2 * end));
      out.checked++;
      if (hit) out.arms.push([+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2), name, hit.object.name, +hit.distance.toFixed(2)]);
    }
  }
  return out;
});
if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(report));
assert.deepEqual(errors, [], 'no page errors');
assert.ok(report.checked > 500, `checked ${report.checked} parts`);
for (const key of ['floating', 'buried', 'through', 'onAsphalt', 'arms']) assert.equal(report[key].length, 0, `${key}: ${JSON.stringify(report[key].slice(0, 8))}`);
console.log(`streetFurniture27 browser: ${report.checked} parts clear`);
await browser.close();
