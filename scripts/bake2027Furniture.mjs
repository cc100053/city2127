// Bakes where the 2027 Odaiba traffic signals, signs and street furniture stand (src/streetFurniture27.ts draws them), from the road
// paint the team modelled: every zebra crossing and stop line on the 2027 road meshes is found in top-down masks (scripts/street27Detect.mjs),
// crossings are grouped into junctions, and each junction with enough crossings and stop lines gets signals on its own corners.
//   npm run dev   (then)   node scripts/bake2027Furniture.mjs [--url=http://127.0.0.1:5173] [--cache=<dir>]
// Re-run after a 2027 GLB delivery, then `npm test` (tests/streetFurniture27.test.ts checks the result against the plan map).
// `--cache` keeps the rendered masks (one file per tile) so the layout step can be re-run without the browser.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crossings, mergeBands } from './street27Detect.mjs';
import { applyFeet, applyLamps, finishGantries, footTargets, gantryProbes, layoutFurniture } from './street27Layout.mjs';

const args = process.argv.slice(2), flag = n => args.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const base = flag('url') ?? 'http://127.0.0.1:5173', cache = flag('cache');
const out = new URL('../asset/models/odaiba2027/furniture27.json', import.meta.url);
/** Tiles: SPAN metres at N cells, every STEP metres over the 2027 road meshes (x −620…740, z −560…1260). */
const SPAN = 120, N = 800, STEP = 100, X = [-620, 740], Z = [-560, 1260];
const tiles = [];
for (let x = X[0] + SPAN / 2; x <= X[1]; x += STEP) for (let z = Z[0] + SPAN / 2; z <= Z[1]; z += STEP) tiles.push([x, z]);

async function render() {
  const { launchBrowser } = await import('./capture.mjs');
  const browser = await launchBrowser(), page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => console.log('pageerror:', e.message));
  await page.goto(`${base}/?hour=12`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps, null, { timeout: 300000 });
  await page.evaluate(() => window.cityTimeJump(0, 0));
  await page.waitForFunction(() => ['z27-city-core', 'z27-city-mid', 'z27-city-fuji'].every(n => window.cityScene?.getObjectByName(n)), null, { timeout: 300000 });
  // Road meshes only, each surface by class: asphalt 1, paint 2, kerb and footway paving 3. Nothing below −1.5 m (the motorway trench)
  // or above 4 m (decks, the guideway) is drawn, so every junction under the guideway reads as it is painted.
  await page.evaluate(async () => {
    const T = await import('/node_modules/.vite/deps/three.js');
    const scene = window.cityScene, roots = ['z27-city-core', 'z27-city-mid', 'z27-city-fuji'].map(n => scene.getObjectByName(n));
    const isRoad = n => /_roads|_aprons|_fuji_forecourt|_teleport_asphalt|_teleport_paving|_wall_strips|_pier_islands|_lot7|_asphalt|_paint$/.test(n);
    const shader = c => new T.ShaderMaterial({ side: T.DoubleSide,
      vertexShader: 'varying float vY;void main(){vec4 w=modelMatrix*vec4(position,1.);vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying float vY;void main(){if(vY<-1.5||vY>4.)discard;gl_FragColor=vec4(${c});}` });
    const M = { 1: shader('1.,0.,0.,1.'), 2: shader('0.,1.,0.,1.'), 3: shader('0.,0.,1.,1.'), 0: shader('0.,0.,0.,1.') };
    const classOf = (mesh, material) => {
      const n = material?.name ?? '';
      if (!isRoad(mesh.name)) return 0;
      if (/paint|mark/.test(n)) return 2;
      if (/road|asphalt/.test(n)) return 1;
      return /stone|slabs|pave|granite|tactile|deck/.test(n) ? 3 : 0;
    };
    const own = new Map(), hidden = new Map(), shown = new Map();
    for (const c of scene.children) { shown.set(c, c.visible); c.visible = roots.includes(c); }
    for (const root of roots) root.traverse(o => {
      if (o !== root && (o.isInstancedMesh || /TREE|LAMP|tree|lamp/.test(o.name))) { hidden.set(o, o.visible); o.visible = false; return; }
      if (o.isMesh) own.set(o, o.material);
    });
    window.bakeMasks = { T, scene, own, hidden, shown, M, classOf, target: null };
  });
  const masks = [];
  for (const [x, z] of tiles) {
    const data = await page.evaluate(([x, z, SPAN, N]) => {
      const { T, scene, own, M, classOf } = window.bakeMasks, renderer = window.cityRenderer;
      for (const [o, m] of own) o.material = Array.isArray(m) ? m.map(k => M[classOf(o, k)]) : M[classOf(o, m)];
      const target = window.bakeMasks.target ??= new T.WebGLRenderTarget(N, N);
      const cam = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 400);
      cam.position.set(x, 200, z); cam.up.set(0, 0, -1); cam.lookAt(x, 0, z); cam.updateMatrixWorld();
      const bg = scene.background, fog = scene.fog; scene.background = null; scene.fog = null;
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      scene.background = bg; scene.fog = fog;
      for (const [o, m] of own) o.material = m;
      const px = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
      const cells = new Uint8Array(N * N); let any = false;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const i = ((N - 1 - r) * N + c) * 4, v = px[i] > 127 ? 1 : px[i + 1] > 127 ? 2 : px[i + 2] > 127 ? 3 : 0;
        cells[r * N + c] = v + 48; if (v === 1 || v === 2) any = true;
      }
      if (!any) return null;
      let s = ''; for (let i = 0; i < cells.length; i += 8192) s += String.fromCharCode(...cells.subarray(i, i + 8192));
      // Height of the same surfaces in centimetres (+200 cm, two bytes), every fourth cell: poles stand on the paving.
      const H = window.bakeMasks.height ??= new T.ShaderMaterial({ side: T.DoubleSide,
        vertexShader: 'varying float vY;void main(){vec4 w=modelMatrix*vec4(position,1.);vY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: 'varying float vY;void main(){if(vY<-1.5||vY>4.)discard;float v=floor((vY+2.)*100.+.5);gl_FragColor=vec4(floor(v/256.)/255.,mod(v,256.)/255.,0.,1.);}' });
      for (const [o, m] of own) o.material = Array.isArray(m) ? m.map(k => classOf(o, k) ? H : M[0]) : classOf(o, m) ? H : M[0];
      scene.background = null; scene.fog = null;
      renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      scene.background = bg; scene.fog = fog;
      for (const [o, m] of own) o.material = m;
      renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
      const h = [];
      for (let r = 0; r < N; r += 4) for (let c = 0; c < N; c += 4) { const i = ((N - 1 - r) * N + c) * 4; h.push(px[i + 3] > 127 ? px[i] * 256 + px[i + 1] - 200 : -9999); }
      return { data: s, heights: h };
    }, [x, z, SPAN, N]);
    if (data) masks.push({ x, z, span: SPAN, n: N, ...data });
  }
  await page.evaluate(() => { const { hidden, shown } = window.bakeMasks; for (const [o, v] of hidden) o.visible = v; for (const [c, v] of shown) c.visible = v; });
  await browser.close();
  return masks;
}

let masks;
if (cache && existsSync(cache) && readdirSync(cache).length) masks = readdirSync(cache).filter(f => /^tile\d+\.json$/.test(f)).map(f => JSON.parse(readFileSync(join(cache, f), 'utf8')));
else {
  masks = await render();
  if (cache) { mkdirSync(cache, { recursive: true }); masks.forEach((m, i) => writeFileSync(join(cache, `tile${String(i).padStart(3, '0')}.json`), JSON.stringify(m))); }
}
console.log(`road tiles ${masks.length} of ${tiles.length}`);
// A band is kept from the tile it lies most inside (overlaps double-count otherwise).
const bands = mergeBands(masks.flatMap(m => crossings(m).filter(b => Math.abs(b.x - m.x) < SPAN / 2 - 8 && Math.abs(b.z - m.z) < SPAN / 2 - 8)));
console.log(`crossings ${bands.length}, stop lines ${bands.reduce((a, b) => a + b.stops.length, 0)}`);
// Lanes of the 2027 traffic (src/transit27/streets.json rows: bus flag, points [x, north, height]) as world [x, y, z].
const streets = JSON.parse(readFileSync(new URL('../src/transit27/streets.json', import.meta.url), 'utf8'));
const lanes = streets.routes.map(([bus, points]) => ({ bus: !!bus, points: points.map(([x, n, y]) => [x, y, -n]) }));
const layout = layoutFurniture(bands, masks, lanes);
// Mesh probes (BVH rays on the 2027 city meshes, in the browser): the expressway cutting's open stretches (sky, cached with the masks),
// then every foot the layout stands on (signal poles, sign posts, bus stops, gantry posts) and the GLB's lamp Empties: the surface under
// each, its material, and what lies overhead within the item's height. Feet on asphalt or under a structure move to the nearest clear
// point within 2.1 m or are left out; lamps snap to the surface, or are left out on asphalt or inside a building (furniture27.json lamps).
const { launchBrowser } = await import('./capture.mjs');
const browser = await launchBrowser(), page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.goto(`${base}/?hour=12`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps, null, { timeout: 300000 });
await page.evaluate(() => window.cityTimeJump(0, 0));
await page.waitForFunction(() => ['z27-city-core', 'z27-city-mid', 'z27-city-fuji'].every(n => window.cityScene?.getObjectByName(n)), null, { timeout: 300000 });
await page.evaluate(async () => {
  const T = await import('/node_modules/.vite/deps/three.js');
  const { accelerate } = await import('/src/fastRaycast.ts');
  const roots = ['z27-city-core', 'z27-city-mid', 'z27-city-fuji'].map(n => window.cityScene.getObjectByName(n));
  accelerate(...roots);
  const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), up = new T.Vector3(0, 1, 0), from = new T.Vector3();
  const solid = h => h.object.visible !== false && !h.object.isInstancedMesh && !/glass|water|sea|WIN$/i.test([h.object.material].flat()[0]?.name ?? '');
  const first = (dir, far) => { ray.far = far; return ray.intersectObjects(roots, true).filter(solid)[0]; };
  /** [x, fromY, z, height] → [surface y, its material, overhead clearance (m above the surface) or −1]. */
  window.bakeProbe = points => points.map(([x, y, z, height]) => {
    ray.set(from.set(x, y, z), down); const hit = first(down, 9);
    if (!hit) return [null, '', -1];
    ray.set(from.set(x, hit.point.y + .3, z), up); const over = height > 0 ? first(up, height) : null;
    return [Math.round(hit.point.y * 100) / 100, [hit.object.material].flat()[0]?.name ?? '', over ? Math.round((over.distance + .3) * 100) / 100 : -1];
  });
  window.bakeLamps = () => roots.flatMap(r => (r.userData.lamps27 ?? []).map(l => [l.position.x, l.position.y, l.position.z, l.height, l.kind]));
});
const probe = points => page.evaluate(points => window.bakeProbe(points), points);
const probePoints = layout.gantryCandidates.flatMap(gantryProbes), skyFile = cache && join(cache, 'sky.json');
let sky = skyFile && existsSync(skyFile) ? JSON.parse(readFileSync(skyFile, 'utf8')) : null;
if (!sky || sky.length !== probePoints.length) {
  sky = (await probe(probePoints.map(([x, z]) => [x, 1.5, z, 0]))).map(r => r[0] ?? -99);
  if (skyFile) writeFileSync(skyFile, JSON.stringify(sky));
}
const skyAt = new Map(probePoints.map((p, i) => [p.join(), sky[i]]));
finishGantries(layout, (x, z) => skyAt.get([x, z].join()) ?? 0);
// Feet: each target and a ring round it (0.7, 1.4, 2.1 m, eight ways); the first clear one wins.
const targets = footTargets(layout), RING = [[0, 0], ...[.7, 1.4, 2.1].flatMap(r => [...Array(8)].map((_, k) => [Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r]))];
const feet = await probe(targets.flatMap(t => RING.map(([dx, dz]) => [t.x + dx, t.y + 1.5, t.z + dz, t.height])));
const lampList = await page.evaluate(() => window.bakeLamps());
const lampProbe = await probe(lampList.map(([x, y, z, height]) => [x, y + 1.2, z, height]));
await browser.close();
applyFeet(layout, targets, targets.map((_, i) => RING.map(([dx, dz], k) => ({ dx, dz, hit: feet[i * RING.length + k] }))));
applyLamps(layout, lampList, lampProbe);
writeFileSync(out, `${JSON.stringify(layout)}\n`);
console.log(layout.summary);
