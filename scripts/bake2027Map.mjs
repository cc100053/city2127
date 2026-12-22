// node scripts/bake2027Map.mjs [--shot=preview.png]
// Sample the exhibition meshes in world metres, without a server, textures, shaders or an active camera.
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bayContext } from '../src/bayContext.ts';
import { fitTrench } from '../src/trench27.ts';
import { fitShore, shorePath, SHORE_WALKS } from '../src/shore27.ts';
import { hotelStrip, hotelWalk, clearHotelJunction } from '../src/roadEdges27.ts';
import { cityAsset, mapSources27 } from './mapSources27.mjs';
import { buildPaths } from '../src/transit27/track.js';
import { Ground } from '../src/transit27/city.js';
import railPlan from '../src/transit27/rail.json' with { type: 'json' };
import { planLines } from './planLines.mjs';

const out = new URL('../asset/models/odaiba2027/city2027-map.json', import.meta.url);
const X0 = -1600, Z0 = -1200, CELL = 2, N = 1600;
const grid = new Uint8Array(N * N);
// Decimetres above -10 m. Zero means no sample. Keep the trench separate even below a surface road.
const layer = () => new Uint16Array(N * N);
// `apron` is asphalt off the carriageways (forecourts, bus pools, an isolated car park): kept clear of walks, never driven.
const road = layer(), apron = layer(), trench = layer(), foot = layer(), plaza = layer();
// The shared shore (src/shore27.ts): paving it adds, and the delivered paths it takes away. The walks are traced on the paving as
// delivered, so every other walk keeps its line and its place in the crowd's order; SHORE_WALKS then moves the three that lost their ground.
const shore = layer(), delivered = layer();
const girders = [];
// One bit per 1 m quadrant of a 2 m cell. Asphalt often continues underneath a raised median.
const islands = new Uint8Array(N * N);
const loader = new GLTFLoader().register(parser => ({
  name: 'planMaterials',
  loadMaterial: i => Promise.resolve(new T.MeshBasicMaterial({ name: parser.json.materials[i].name })),
}));

function surface(name, material) {
  // Every exhibition lane runs on a `_roads` or `_underpass` mesh. Asphalt elsewhere is a lot, forecourt or bus pool, not a street.
  if (material === 'z27_road' || material === 'z27_asphalt') return /_underpass/.test(name) ? trench : /_roads/.test(name) ? road : apron;
  if (/_shore/.test(name)) return material === 'z27_deck' ? shore : null;
  if (/_viaduct|_daiba_slabs/.test(name)) return null;
  // Paint also occurs on buildings. It never authorises traffic without asphalt underneath.
  // Kerbs, median slabs, retaining walls and the little pier islands are not paths.
  if (/_pier_islands|_wall_strips|_underpass/.test(name)) return null;
  if (/_roads/.test(name)) return /^(z27_(pave|granite|deck)|tp27_tactile)$/.test(material) ? foot : null;
  return /^(z27_(pave|granite|deck|slabs|boards)|tp27_(tactile|paving))$/.test(material) ? plaza : null;
}

// Barycentric height at each cell centre. Sample asphalt at 1 m to keep thin diagonal lanes continuous
// on the 2 m map. That also keeps walk lines about a metre clear of the kerb. Other layers retain the original grid centres used by the authored walking routes.
function raster(mesh, target) {
  const { index, attributes: { position } } = mesh.geometry;
  const vertex = (v, i) => v.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  const driving = target === road || target === apron || target === trench || target === islands, step = driving ? 1 : CELL;
  const top = driving ? 3 : 20;
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    vertex(a, i); vertex(b, i + 1); vertex(c, i + 2);
    const dx = b.x - a.x, dz = b.z - a.z, ex = c.x - a.x, ez = c.z - a.z, det = dx * ez - dz * ex;
    if (Math.abs(det) < 1e-8) continue;
    const dy = b.y - a.y, ey = c.y - a.y;
    const flat = Math.hypot(dy * ez - dz * ey, dx * ey - dy * ex) <= Math.abs(det);
    const x0 = Math.max(X0, Math.floor(Math.min(a.x,b.x,c.x) / step) * step);
    const z0 = Math.max(Z0, Math.floor(Math.min(a.z,b.z,c.z) / step) * step);
    const x1 = Math.min(X0 + N * CELL, Math.max(a.x,b.x,c.x)), z1 = Math.min(Z0 + N * CELL, Math.max(a.z,b.z,c.z));
    for (let z = z0 + step / 2; z <= z1; z += step) for (let x = x0 + step / 2; x <= x1; x += step) {
      const u = ((x - a.x) * ez - (z - a.z) * ex) / det, v = (dx * (z - a.z) - dz * (x - a.x)) / det;
      if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
      const y = a.y + u * dy + v * ey, k = Math.floor((z - Z0) / CELL) * N + Math.floor((x - X0) / CELL);
      if (target === islands) {
        if (flat && y >= -1 && y <= top) islands[k] |= 1 << (Math.floor(x - X0) % 2 + 2 * (Math.floor(z - Z0) % 2));
        continue;
      }
      if (y >= -1 && target !== delivered) grid[k] = 1;
      if (target && flat && y >= (driving ? -9 : -1) && y <= top) target[k] = Math.max(target[k], 100 + Math.round(y * 10));
    }
  }
}
function draw(root) {
  root.updateMatrixWorld(true);
  root.traverse(o => {
    // The rotation lots (LOT27_*) are placeholders for the guest's buildings, never streets or walks.
    if (!o.isMesh || o.isInstancedMesh || /TREE|LAMP|tree|lamp|furniture|LOT27/.test(o.name)) return;
    if (/_viaduct|_daiba_stone/.test(o.name) && o.material.name === 'z27_stone') girders.push(o);
    raster(o, surface(o.name, o.material.name));
    if (o.material.name === 'z27_lawn' && /_roads/.test(o.name)) raster(o, islands);
  });
}
draw(bayContext());
for (const zone of ['core','mid','fuji','detail']) {
  const data = readFileSync(cityAsset(zone));
  const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
  if (zone === 'core') fitTrench(scene);
  if (zone === 'core' || zone === 'detail') clearHotelJunction(scene);
  if (zone === 'core') { scene.updateMatrixWorld(true); raster(scene.getObjectByName('Z27_A_roads_1'), delivered); }
  if (zone === 'core' || zone === 'mid') fitShore(scene);
  draw(scene);
}
raster(new T.Mesh(hotelStrip()), road);
// Asphalt at grade outranks paving. The trench does not: footbridges, decks and pavements over the cut stay walkable.
const sidewalk = hotelWalk(), hotel = layer();
raster(new T.Mesh(sidewalk), hotel);
const walkHeight = layer();
for (let i = 0; i < grid.length; i++) {
  if (!road[i]) islands[i] = 0;
  walkHeight[i] = hotel[i] || foot[i] || plaza[i];
  if (road[i] || apron[i]) grid[i] = 3;
  else if (hotel[i] || foot[i]) grid[i] = 2;
  else if (plaza[i]) grid[i] = 4;
  else if (trench[i]) grid[i] = 3;
}
const asDelivered = grid.map((v, i) => delivered[i] && v < 2 ? 2 : v), walkDelivered = walkHeight.map((v, i) => v || delivered[i]);
for (let i = 0; i < grid.length; i++) if (shore[i] && grid[i] < 2) { grid[i] = 2; walkHeight[i] = shore[i]; }
function encode(values) {
  const runs = [];
  for (let start = 0, end; start < values.length; start = end) {
    end = start + 1;
    while (end < values.length && values[end] === values[start]) end++;
    runs.push(values[start], end - start);
  }
  return runs;
}
const runs = encode(grid);
if (!road.some(Boolean) || !trench.some(Boolean) || !walkHeight.some(Boolean) || !girders.length) {
  throw Error('Missing 2027 paving or guideway. Check the GLB materials and object names before rebaking.');
}
const shot = process.argv.find(a => a.startsWith('--shot='))?.slice(7);
if (shot) {
  const { launchBrowser } = await import('./capture.mjs');
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    const preview = await page.evaluate(({ N, grid }) => {
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = N; const g = canvas.getContext('2d'), image = g.createImageData(N, N);
      const colors = [[12, 30, 60], [120, 140, 110], [230, 220, 190], [60, 60, 70], [200, 150, 120]];
      grid.forEach((v, i) => image.data.set([...colors[v], 255], i * 4)); g.putImageData(image, 0, 0); return canvas.toDataURL('image/png');
    }, { N, grid: Array.from(grid) });
    writeFileSync(shot, Buffer.from(preview.split(',')[1], 'base64'));
  } finally { await browser.close(); }
}
const frame = { x0: X0, z0: Z0, cell: CELL };
const inside = (classes, x, z, plan = grid) => { const c = Math.floor((x - X0) / CELL), r = Math.floor((z - Z0) / CELL); return c >= 0 && r >= 0 && c < N && r < N && classes.includes(plan[r * N + c]); };
const across = (classes, line, plan = grid) => {
  const widths = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
    for (let d = 4; d < len - 4; d += 12) {
      const x = ax + (bx - ax) * d / len, z = az + (bz - az) * d / len; let w = 0;
      for (const side of [1, -1]) { let k = 0; while (k < 30 && inside(classes, x + nx * side * (k + .5), z + nz * side * (k + .5), plan)) k += .5; w += k; }
      widths.push(w);
    }
  }
  widths.sort((a, b) => a - b);
  return Math.round(widths[Math.floor(widths.length / 2)] ?? 0);
};
const lines = (classes, options, plan = grid) => planLines(plan.map(v => (classes.includes(v) ? 1 : 0)), N, N, frame, options);
// Each line is cut into steps of 10 m or less, each point with the paving's height there: its own cell's, else the nearest drawn
// within 2 cells of the same surface class.
const heightAt = (layer, x, z) => {
  const c = Math.floor((x - X0) / CELL), r = Math.floor((z - Z0) / CELL);
  for (let ring = 0; ring <= 2; ring++) for (let dr = -ring; dr <= ring; dr++) for (let dc = -ring; dc <= ring; dc++) {
    if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring || c + dc < 0 || c + dc >= N) continue;
    const v = layer[(r + dr) * N + c + dc] ?? 0;
    if (v) return (v - 100) / 10;
  }
  return 0;
};
const step = (p, layer) => p.flatMap(([x, z], i) => {
  if (!i) return [[x, z, heightAt(layer, x, z)]];
  const [px, pz] = p[i - 1], n = Math.ceil(Math.hypot(x - px, z - pz) / 10);
  return Array.from({ length: n }, (_, k) => { const u = (k + 1) / n, a = Math.round((px + (x - px) * u) * 10) / 10, b = Math.round((pz + (z - pz) * u) * 10) / 10; return [a, b, heightAt(layer, a, b)]; });
});
// Street lines stay at grade, as before the trench was baked: the exhibition lanes already cover the cut, and a line that
// stepped from the surface into it would drop 6 m at once (and pull the surface U-turns' heights down with it).
const surfaceGrid = asDelivered.map((v, i) => (v === 3 && !road[i] ? 1 : v));
const streets = lines([2, 3], { fill: 2, min: 60 }, surfaceGrid).map(p => ({ w: across([2, 3], p, surfaceGrid), p: step(p, road) }));
// Trace only GLB paving. A two-metre grid cannot follow the narrow hotel walk through
// the bend. Append its surveyed centre separately so the GLB crowd keeps its slot order.
const mask = asDelivered.map((v,i) => !hotel[i] && (v === 2 || v === 4) ? 1 : 0);
const walks = planLines(mask, N, N, frame, { fill: 1, min: 40 }).map(p => ({ w: across([2, 4], p, asDelivered), p: step(p, walkDelivered) }));
const shoreCurve = new T.CatmullRomCurve3([...shorePath].reverse().map(([x, z]) => new T.Vector3(x, 0, z)));
for (const { start, from, to, joins } of SHORE_WALKS) {
  const walk = walks.find(({ p }) => Math.hypot(p[0][0] - start[0], p[0][1] - start[1]) < 1);
  if (!walk) throw Error(`No traced walk starts at ${start}`);
  const n = Math.round(shoreCurve.getLength() * (to - from) / 10);
  const p = Array.from({ length: n + 1 }, (_, i) => shoreCurve.getPointAt(from + (to - from) * i / n)).map(({ x, z }) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]);
  if (!joins) walk.w = 3; // the last one ends on the old two-metre path
  walk.p = [...p.map(([x, z]) => [x, z, heightAt(walkHeight, x, z)]), ...joins ? walk.p.slice(walk.p.findIndex(([x]) => x > p.at(-1)[0] + 6)) : []];
}
const path = sidewalk.getAttribute('position');
walks.push({ surveyed: true, w: 2.6, p: Array.from({length: path.count / 2}, (_, i) => {
  const centre = axis => Math.round((path.getComponent(2*i,axis) + path.getComponent(2*i+1,axis))*50)/100;
  return [centre(0), centre(2), centre(1)];
}) });
// Open plaza strips missed by the skeleton of the two-metre mask. Surveyed
// against the topmost GLB paving, with 1.5 m clear on either side. Append
// after the existing walks to preserve the crowd's deterministic slot order.
const plazas = [
  // Waterfront
  [[173.84,-209.61,0.12],[239.59,-253.92,0.12]],
  [[121.41,-175.28,0.12],[150.39,-194.82,0.12]],
  [[-38.59,-189.28,0.02],[-2.91,-213.32,0.05]],
  [[-182.59,-93.28,0.08],[-140.31,-121.82,0.03]],
  // Central plazas
  [[49.23,-76.56,0.07],[85.37,-8.54,0.03]],
  [[28.57,-59.06,0.07],[53.09,-28.79,0.07]],
  [[25.13,216.52,0.19],[38.87,165.28,0.09]],
  [[99.44,266.76,0.27],[137.36,246.54,0.26]],
  // Tokyo Teleport
  [[469.28,-128.59,0.25],[497.82,-86.31,0.25]],
  [[473.41,28.72,0.25],[509.09,4.68,0.25]],
  // Hotel forecourts
  [[-316.52,62.87,0.07],[-269.18,50.23,0.1]],
  [[-304.5,37,0.06],[-261.5,37,0.1]],
  [[-372.52,140.87,0.07],[-330.98,129.73,0.1]],
  [[-322.5,177,0.47],[-293.5,177,0.32]],
  // Southern port
  [[434.67,1075.83,0.53],[482.99,1043.28,0.6]],
  [[433.41,1028.72,1.14],[467.39,1005.78,1.14]],
  [[467.48,1144.87,0.43],[500.83,1135.96,0.43]],
  [[439.43,996.67,1.14],[460.79,982.28,1.14]],
  [[499.42,1034.72,0.48],[523.49,1018.48,0.47]],
];
for (const [a,b] of plazas) {
  const mid = a.map((v,i) => (v + b[i]) / 2);
  walks.push({ surveyed: true, w: 4, p: [a,mid,b] });
}
// The grid trace follows the roof across stations and the platform between the
// two girders. Follow the same two horizontal alignments as transit27 instead.
// Ground takes Blender coordinates (north positive) and samples the stone
// running surface, excluding the painted roof, glass, slabs and concourse.
const { S, N: north } = buildPaths(railPlan);
const rails = [S, north].map(path => {
  const samples = [];
  // One sample per metre, centred inside the open ends of the mesh.
  const stride = Math.round(1 / path.ds);
  for (let i = stride / 2; i < path.n - 1; i += stride) samples.push({ x: path.x[i], y: path.y[i] });
  const deck = new Ground(girders, samples, 2);
  const p = samples.map(({ x, y }) => {
    const hit = deck.heightAt(x, y, Infinity);
    if (!hit) throw Error(`Missing guideway at ${x}, ${y}`);
    return [x, -y, hit.z].map(v => Math.round(v * 1000) / 1000);
  });
  return { surveyed: true, w: 0, p };
});
writeFileSync(out, JSON.stringify({ about: '2027 plan map baked by scripts/bake2027Map.mjs from the odaiba2027 GLBs: classes 0 water, 1 land, 2 footway (pavements of the roads), 3 road, 4 plaza (other paving and the deck walks); row-major from (x0, z0), runs of [class, count]; islands stores grass over road as four bits per cell (row-major, 1 m quadrants); road, trench and walk are runs of [height in dm above -10 m (0 absent), count]; streets, walks and rails (the Yurikamome guideway): centre lines [x, z, y] (y the paving height) with median width w (m)',
  x0: X0, z0: Z0, cell: CELL, size: N, sources: mapSources27(), runs, road: encode(road), islands: encode(islands), trench: encode(trench), walk: encode(walkHeight), streets, walks, rails }) + '\n');
const total = list => Math.round(list.reduce((s, { p }) => s + p.reduce((t, q, i) => (i ? t + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), 0));
console.log(`streets ${streets.length} (${total(streets)} m), walks ${walks.length} (${total(walks)} m), rails ${rails.length} (${total(rails)} m)`);
