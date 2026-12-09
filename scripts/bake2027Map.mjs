// Bakes the 2027 city's plan map (water / land / footway / road) from the team's whole-city GLBs, for the 2027 movers
// (src/movers2027.ts: boat routes stay on water, cars on road, people on footways) and their test. Re-run whenever a 2027 GLB changes:
//   npm run dev -- --port 5180   (then)   node scripts/bake2027Map.mjs [--url=http://127.0.0.1:5180] [--shot=<preview.png>]
// Top-down orthographic render of the z27 roots and the shared far bay, each surface coloured by class (the topmost surface wins;
// trees, lamps, street furniture and every instanced mesh are left out so they do not hide a road), read back at CELL metres per pixel and run-length encoded.
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './capture.mjs';

const args = process.argv.slice(2), flag = n => args.find(a => a.startsWith(`--${n}=`))?.split('=').slice(1).join('=');
const base = flag('url') ?? 'http://127.0.0.1:5180', out = new URL('../asset/models/odaiba2027/city2027-map.json', import.meta.url);
/** Plan window (world metres, x right, z down the map) and cell size. */
const X0 = -1600, Z0 = -1200, SPAN = 3200, CELL = 2, N = SPAN / CELL;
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
  // Pass 1 (land): every surface above the sea plane (y −1.2) is land. Pass 2 (road): asphalt and its paint alone, below 3 m so the
  // elevated deck walks do not count; the road meshes' stone kerbs and footways lie over much of the asphalt, so each paving gets its
  // own pass. Pass 3 (footway): the road meshes' stone, slabs and tactile strips and the paved plazas, below 3 m. A cell is water or land
  // from pass 1, then road where pass 2 drew, else footway where pass 3 drew.
  const paved = (mesh, m) => /_roads|_asphalt|_paving|_tactile/.test(mesh.name) || /asphalt|paving|tactile/.test(m);
  const classOf = (pass, mesh, material) => {
    const m = material?.name ?? '';
    if (pass === 1) return 1;
    if (!paved(mesh, m)) return 0;
    const road = /asphalt|paint/.test(m);
    return pass === 2 ? (road ? 3 : 0) : road ? 0 : 2;
  };
  const shader = (k, top) => new T.ShaderMaterial({ side: T.DoubleSide,
    vertexShader: `varying float vY;void main(){vec3 transformed=position;\n#ifdef USE_INSTANCING\nvec4 w=modelMatrix*instanceMatrix*vec4(transformed,1.);\n#else\nvec4 w=modelMatrix*vec4(transformed,1.);\n#endif\nvY=w.y;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying float vY;void main(){if(vY<-1.||vY>${top.toFixed(1)})discard;gl_FragColor=vec4(${k === 0 ? '0.,0.,0.,0.' : k === 1 ? '1.,0.,0.,1.' : k === 2 ? '0.,1.,0.,1.' : '0.,0.,1.,1.'});}` });
  const sets = { 1: [0, 1, 2, 3].map(k => shader(k, 1e4)), 2: [0, 1, 2, 3].map(k => shader(k, 3)), 3: [0, 1, 2, 3].map(k => shader(k, 3)) };
  // The paving passes draw nothing else (a colourless surface that wrote depth would still hide the paving under it).
  for (const pass of [2, 3]) { sets[pass][0].colorWrite = false; sets[pass][0].depthWrite = false; }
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
  for (const pass of [1, 2, 3]) {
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
    const i = ((N - 1 - row) * N + col) * 4, land = passes[1][i] > 127, road = passes[2][i + 2] > 127, foot = passes[3][i + 1] > 127;
    grid[row * N + col] = !land ? 0 : road ? 3 : foot ? 2 : 1;
  }
  // Run-length: [class, count] pairs over the row-major grid.
  const runs = []; let last = grid[0], count = 0;
  for (const v of grid) { if (v === last) count++; else { runs.push(last, count); last = v; count = 1; } }
  runs.push(last, count);
  let preview = null;
  if (shot) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = N; const g = canvas.getContext('2d'), image = g.createImageData(N, N);
    const colors = [[12, 30, 60], [120, 140, 110], [230, 220, 190], [60, 60, 70]];
    grid.forEach((v, i) => image.data.set([...colors[v], 255], i * 4)); g.putImageData(image, 0, 0); preview = canvas.toDataURL('image/png');
  }
  const counts = [0, 0, 0, 0]; grid.forEach(v => counts[v]++);
  return { runs, counts, preview };
}, [X0, Z0, SPAN, N, !!flag('shot')]);
writeFileSync(out, JSON.stringify({ about: '2027 plan map baked by scripts/bake2027Map.mjs from the odaiba2027 GLBs: classes 0 water, 1 land, 2 footway, 3 road; row-major from (x0, z0), runs of [class, count]',
  x0: X0, z0: Z0, cell: CELL, size: N, runs: result.runs }) + '\n');
if (result.preview) writeFileSync(flag('shot'), Buffer.from(result.preview.split(',')[1], 'base64'));
console.log('cells by class (water, land, footway, road):', result.counts.join(', '), '; runs', result.runs.length / 2);
await browser.close();
