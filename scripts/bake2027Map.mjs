// Bakes the 2027 city's plan map (water / land / footway / road) from the team's whole-city GLBs, for the 2027 movers
// (src/movers2027.ts: boat routes stay on water, cars on road, people on footways) and their test. Re-run whenever a 2027 GLB changes:
//   npm run dev -- --port 5180   (then)   node scripts/bake2027Map.mjs [--url=http://127.0.0.1:5180] [--shot=<preview.png>]
// Top-down orthographic render of the z27 roots and the shared far bay, each surface coloured by class (the topmost surface wins;
// trees, lamps, street furniture and every instanced mesh are left out so they do not hide a road), read back at CELL metres per pixel and run-length encoded.
import { writeFileSync } from 'node:fs';
import { planLines } from './planLines.mjs';

const args = process.argv.slice(2), flag = n => args.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const base = flag('url') ?? 'http://127.0.0.1:5180', out = new URL('../asset/models/odaiba2027/city2027-map.json', import.meta.url);
/** Plan window (world metres, x right, z down the map) and cell size. */
const X0 = -1600, Z0 = -1200, SPAN = 3200, CELL = 2, N = SPAN / CELL;
const { launchBrowser } = await import('./capture.mjs');
const browser = await launchBrowser(), page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', e => console.log('pageerror:', e.message));
await page.goto(`${base}/opening/?timejump&answers=Q01A,Q05B,Q07C,Q09A&dwell=4&capture&fresh`);
await page.waitForFunction(() => document.getElementById('veil').classList.contains('gone'), null, { timeout: 300000 });
await page.evaluate(() => window.openingSeek(0));
const result = await page.evaluate(async ([X0, Z0, SPAN, N, shot]) => {
  const w = [...document.querySelectorAll('iframe')].map(f => f.contentWindow).find(w => w?.cityScene);
  const T = await import('/node_modules/.vite/deps/three.js');
  const scene = w.cityScene, renderer = w.cityRenderer;
  const roots = scene.children.filter(c => /^z27-city-/.test(c.name) || c.name === 'bay-context');
  if (roots.filter(r => /^z27-city-/.test(r.name)).length !== 3) throw Error('the three 2027 city GLBs are not loaded');
  // Pass 1 (land): every surface above the sea plane (y −1.2) is land. The road meshes (`*_roads`) lie at ground level: pass 2 (road)
  // draws their asphalt and its paint alone, pass 3 (footway) their stone, slabs and tactile strips (kerbs and pavements lie over much
  // of the asphalt, so each gets its own pass), both below 3 m. Pass 4 (plaza) draws every other paved surface (slabs, paving, tactile,
  // boards, the deck walks and links) below 20 m. A cell is water or land from pass 1, then road, footway or plaza, in that order.
  // Passes 5 and 6 draw the height of the road meshes and of the plazas (0.1 m steps from −2 m), so movers stand on them; pass 7 the
  // height of the Yurikamome guideway (`*_transit` above 4 m), for its trains.
  const roadMesh = mesh => /_roads/.test(mesh.name);
  const classOf = (pass, mesh, material) => {
    const m = material?.name ?? '';
    if (pass === 1) return 1;
    if (pass === 5) return classOf(2, mesh, material) || classOf(3, mesh, material) ? 5 : 0;
    if (pass === 6) return classOf(4, mesh, material) ? 5 : 0;
    if (pass === 7) return /_transit/.test(mesh.name) ? 5 : 0;
    if (pass === 4) return !roadMesh(mesh) && (/paving|slabs|tactile|boards/.test(m) || /_decks|_links/.test(mesh.name)) ? 4 : 0;
    if (!roadMesh(mesh)) return 0;
    const road = /asphalt|paint/.test(m);
    return pass === 2 ? (road ? 3 : 0) : road ? 0 : 2;
  };
  const shader = (k, top) => new T.ShaderMaterial({ side: T.DoubleSide,
    vertexShader: `varying float vY;void main(){vec3 transformed=position;\n#ifdef USE_INSTANCING\nvec4 w=modelMatrix*instanceMatrix*vec4(transformed,1.);\n#else\nvec4 w=modelMatrix*vec4(transformed,1.);\n#endif\nvY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying float vY;void main(){if(vY<-1.||vY>${top.toFixed(1)})discard;gl_FragColor=${k === 5 ? 'vec4(clamp((vY+2.)*10./255.,0.,1.),0.,0.,1.)' : `vec4(${['0.,0.,0.,0.', '1.,0.,0.,1.', '0.,1.,0.,1.', '0.,0.,1.,1.', '1.,1.,1.,1.'][k]})`};}` });
  const all = top => [0, 1, 2, 3, 4, 5].map(k => shader(k, top));
  const sets = { 1: all(1e4), 2: all(3), 3: all(3), 4: all(20), 5: all(3), 6: all(20), 7: all(23.5) };
  // The paving passes draw nothing else (a colourless surface that wrote depth would still hide the paving under it).
  for (const pass of [2, 3, 4, 5, 6, 7]) { sets[pass][0].colorWrite = false; sets[pass][0].depthWrite = false; }
  const shown = new Map();
  for (const c of scene.children) { shown.set(c, c.visible); c.visible = roots.includes(c); }
  const own = new Map(), hidden = new Map();
  for (const root of roots) root.traverse(o => {
    if (o !== root && (/TREE|LAMP|tree|lamp|furniture|LOT27/.test(o.name) || o.isInstancedMesh)) { hidden.set(o, o.visible); o.visible = false; return; }
    if (o.isMesh) own.set(o, o.material);
  });
  const cam = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 4000);
  cam.position.set(X0 + SPAN / 2, 2000, Z0 + SPAN / 2); cam.up.set(0, 0, -1); cam.lookAt(X0 + SPAN / 2, 0, Z0 + SPAN / 2); cam.updateMatrixWorld();
  const target = new T.WebGLRenderTarget(N, N), bg = scene.background, fog = scene.fog;
  scene.background = null; scene.fog = null;
  const passes = {};
  for (const pass of [1, 2, 3, 4, 5, 6, 7]) {
    for (const [o, material] of own) o.material = Array.isArray(material) ? material.map(m => sets[pass][classOf(pass, o, m)]) : sets[pass][classOf(pass, o, material)];
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
    passes[pass] = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(target, 0, 0, N, N, passes[pass]);
  }
  scene.background = bg; scene.fog = fog;
  for (const [o, material] of own) o.material = material;
  for (const [o, v] of hidden) o.visible = v;
  for (const [c, v] of shown) c.visible = v;
  target.dispose();
  // Rows top (z0) to bottom; the render target's row 0 is the bottom of the image.
  const grid = new Uint8Array(N * N);
  for (let row = 0; row < N; row++) for (let col = 0; col < N; col++) {
    const i = ((N - 1 - row) * N + col) * 4, land = passes[1][i] > 127, road = passes[2][i + 2] > 127, foot = passes[3][i + 1] > 127, plaza = passes[4][i] > 127;
    grid[row * N + col] = !land ? 0 : road ? 3 : foot ? 2 : plaza ? 4 : 1;
  }
  // Run-length: [class, count] pairs over the row-major grid.
  const runs = []; let last = grid[0], count = 0;
  for (const v of grid) { if (v === last) count++; else { runs.push(last, count); last = v; count = 1; } }
  runs.push(last, count);
  let preview = null;
  if (shot) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = N; const g = canvas.getContext('2d'), image = g.createImageData(N, N);
    const colors = [[12, 30, 60], [120, 140, 110], [230, 220, 190], [60, 60, 70], [200, 150, 120]];
    grid.forEach((v, i) => image.data.set([...colors[v], 255], i * 4)); g.putImageData(image, 0, 0); preview = canvas.toDataURL('image/png');
  }
  const counts = [0, 0, 0, 0, 0]; grid.forEach(v => counts[v]++);
  const heights = [5, 6, 7].map(pass => { const h = new Uint8Array(N * N); for (let row = 0; row < N; row++) for (let col = 0; col < N; col++) h[row * N + col] = passes[pass][((N - 1 - row) * N + col) * 4]; return Array.from(h); });
  return { runs, counts, preview, heights };
}, [X0, Z0, SPAN, N, !!flag('shot')]);
if (result.preview) writeFileSync(flag('shot'), Buffer.from(result.preview.split(',')[1], 'base64'));
console.log('cells by class (water, land, footway, road, plaza):', result.counts.join(', '), '; runs', result.runs.length / 2);
await browser.close();
const { runs } = result, [roadHeight, plazaHeight, railHeight] = result.heights;

// Street centre lines (the road and its pavements as one corridor) with each street's median width across that corridor, and walk
// lines (pavements and plazas). src/movers2027.ts drives the cars on the left of each street and walks people along the walks.
const grid = new Uint8Array(N * N);
for (let i = 0, at = 0; i < runs.length; i += 2) { grid.fill(runs[i], at, at + runs[i + 1]); at += runs[i + 1]; }
const frame = { x0: X0, z0: Z0, cell: CELL };
const inside = (classes, x, z) => { const c = Math.floor((x - X0) / CELL), r = Math.floor((z - Z0) / CELL); return c >= 0 && r >= 0 && c < N && r < N && classes.includes(grid[r * N + c]); };
const across = (classes, line) => {
  const widths = [];
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], len = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / len, nz = (bx - ax) / len;
    for (let d = 4; d < len - 4; d += 12) {
      const x = ax + (bx - ax) * d / len, z = az + (bz - az) * d / len; let w = 0;
      for (const side of [1, -1]) { let k = 0; while (k < 30 && inside(classes, x + nx * side * (k + .5), z + nz * side * (k + .5))) k += .5; w += k; }
      widths.push(w);
    }
  }
  widths.sort((a, b) => a - b);
  return Math.round(widths[Math.floor(widths.length / 2)] ?? 0);
};
const lines = (classes, options) => planLines(grid.map(v => (classes.includes(v) ? 1 : 0)), N, N, frame, options);
// Each line is cut into steps of 10 m or less, each point with the paving's height there: its own cell's, else the nearest drawn
// within 2 cells (a walk on a pavement reads the road meshes, one on a plaza or deck the plazas).
const heightAt = (layers, x, z) => {
  const c = Math.floor((x - X0) / CELL), r = Math.floor((z - Z0) / CELL), g = grid[r * N + c];
  const layer = layers.length > 1 && g !== 2 && g !== 3 ? layers[1] : layers[0];
  for (let ring = 0; ring <= 2; ring++) for (let dr = -ring; dr <= ring; dr++) for (let dc = -ring; dc <= ring; dc++) {
    if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
    const v = layer[(r + dr) * N + c + dc] ?? 0;
    if (v) return Math.round((v / 10 - 2) * 10) / 10;
  }
  return 0;
};
const step = (p, layers) => p.flatMap(([x, z], i) => {
  if (!i) return [[x, z, heightAt(layers, x, z)]];
  const [px, pz] = p[i - 1], n = Math.ceil(Math.hypot(x - px, z - pz) / 10);
  return Array.from({ length: n }, (_, k) => { const u = (k + 1) / n, a = Math.round((px + (x - px) * u) * 10) / 10, b = Math.round((pz + (z - pz) * u) * 10) / 10; return [a, b, heightAt(layers, a, b)]; });
});
const streets = lines([2, 3], { fill: 2, min: 60 }).map(p => ({ w: across([2, 3], p), p: step(p, [roadHeight]) }));
const walks = lines([2, 4], { fill: 1, min: 40 }).map(p => ({ w: across([2, 4], p), p: step(p, [roadHeight, plazaHeight]) }));
// The guideway's deck: cells where it stands above 4 m (its piers and the ground below are lower).
const railMask = railHeight.map(v => (v / 10 - 2 > 4 ? 1 : 0));
// A station roof over the deck or a pier under a junction reads too high or low: the height is the median of the 9 points round each.
const median = p => p.map((q, i) => { const ys = p.slice(Math.max(0, i - 4), i + 5).map(v => v[2]).sort((a, b) => a - b); return [q[0], q[1], ys[ys.length >> 1]]; });
const rails = planLines(railMask, N, N, frame, { fill: 2, min: 150, turn: .7 }).map(p => ({ w: 0, p: median(step(p, [railHeight])) }));
writeFileSync(out, JSON.stringify({ about: '2027 plan map baked by scripts/bake2027Map.mjs from the odaiba2027 GLBs: classes 0 water, 1 land, 2 footway (pavements of the roads), 3 road, 4 plaza (other paving and the deck walks); row-major from (x0, z0), runs of [class, count]; streets, walks and rails (the Yurikamome guideway): centre lines [x, z, y] (y the paving height) with median width w (m)',
  x0: X0, z0: Z0, cell: CELL, size: N, runs, streets, walks, rails }) + '\n');
const total = list => Math.round(list.reduce((s, { p }) => s + p.reduce((t, q, i) => (i ? t + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), 0));
console.log(`streets ${streets.length} (${total(streets)} m), walks ${walks.length} (${total(walks)} m), rails ${rails.length} (${total(rails)} m)`);
