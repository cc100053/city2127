// P3 performance baseline for the time jump (pivot, 2026-12-05): triangles, draw calls, GPU memory objects, JS heap and frame times
// at 2027 hero, 2127 hero and the ride's busiest frames, so the 2027 GLBs can be budgeted (plan: ≈ 1 M triangles, 60 MB) and the run
// repeated on the venue PC.  npm run dev -- --port 5180   (then)   node scripts/perfBaseline.mjs [out.json] [--size=1920x1080] [--scale=0.75] [--quality=low|medium] [--shots=<dir>] [--headed]
// --shots saves one JPEG of each state (after its timing run), for comparing presets.
// Frame times come from requestAnimationFrame over 6 s per state; renderer.info counts every pass of one frame (shadow map, AO
// prepass, scene). Headless Chrome may run on a software or throttled GPU: the result records the GPU string, so judge FPS on the venue PC.
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

// The same Playwright as scripts/capture.mjs (CITY2127_PLAYWRIGHT_PATH overrides).
const { chromium } = await import(pathToFileURL(process.env.CITY2127_PLAYWRIGHT_PATH ?? '/opt/homebrew/lib/node_modules/@playwright/cli/node_modules/playwright/index.mjs').href);

const args = process.argv.slice(2), flag = n => args.find(a => a.startsWith(`--${n}`))?.split('=')[1];
const out = args.find(a => !a.startsWith('--')), [width, height] = (flag('size') ?? '1920x1080').split('x').map(Number);
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: !args.includes('--headed'), args: ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('pageerror', e => console.log('pageerror:', e.message));
await page.goto(`${process.env.CITY2127_OPENING_URL ?? 'http://127.0.0.1:5180'}/?rotation&nopanel&venue&hour=12${flag('scale') ? `&scale=${flag('scale')}` : ''}${flag('quality') ? `&quality=${flag('quality')}` : ''}&jump=Q01:A,Q02:A,Q03:A,Q04:A,Q05:B,Q06:A,Q07:C,Q08:A,Q09:A`);
await page.waitForFunction(() => typeof window.cityTimeJump === 'function' && window.cityRenderer, null, { timeout: 120000 });
const gpu = await page.evaluate(() => {
  const gl = window.cityRenderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
});
await page.evaluate(() => window.cityTimeJump(0, 1));
// The 2027 sites and the ride's models: 26-29 s on an M1 Mac (2026-12-27), longer on a slower one, so wait for them, not for a fixed time.
const loading = Date.now();
if (!await page.evaluate(limit => Promise.race([window.cityTimeJumpRideReady().then(() => true), new Promise(done => setTimeout(() => done(false), limit))]), 180000)) {
  await browser.close();
  throw new Error('The 2027 sites and ride models did not finish loading within 180 s; nothing was measured.');
}
console.log(`loaded after ${((Date.now() - loading) / 1000).toFixed(1)} s`);
await page.waitForTimeout(8000); // first draws and shader compiles

const STATES = [
  { name: '2027 hero', radius: 0, grey: .6 },
  { name: '2127 hero', radius: 5000, grey: 0 },
  // The ride's low run over the plaza and its pass along the megastructure: the most geometry close to the camera.
  { name: 'ride t=4 (wave crossing)', radius: 470, grey: 1, ride: 4 },
  { name: 'ride t=7 (guideway run)', radius: 850, grey: 1, ride: 7 },
  { name: 'ride t=11 (climb)', radius: 2300, grey: 1, ride: 11 },
];
const rows = [];
for (const state of STATES) {
  rows.push(await page.evaluate(async state => {
    const w = window, r = w.cityRenderer;
    const pose = () => { w.cityTimeJump(state.radius, state.grey); if (state.ride !== undefined) { const p = w.cityTimeJumpRide(state.ride); w.cityPose(p.position, p.target, p.fov, 2, p.up); } else { w.cityTimeJumpRide(null); w.cityRelease?.(); } };
    pose();
    await new Promise(done => setTimeout(done, 3000));
    pose();
    r.info.autoReset = false; r.info.reset();
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const frame = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    r.info.reset();
    await new Promise(done => requestAnimationFrame(done));
    const one = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    r.info.autoReset = true;
    const times = []; let last = performance.now();
    await new Promise(done => { const end = last + 6000; const tick = now => { times.push(now - last); last = now; if (now < end) { pose(); requestAnimationFrame(tick); } else done(); }; requestAnimationFrame(tick); });
    times.sort((a, b) => a - b);
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    return { state: state.name, drawCallsPerFrame: one.calls, trianglesPerFrame: one.triangles, twoFrames: frame,
      geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length,
      jsHeapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1048576), fps: +(1000 / mean).toFixed(1),
      frameMsP50: +times[Math.floor(times.length * .5)].toFixed(1), frameMsP95: +times[Math.floor(times.length * .95)].toFixed(1) };
  }, state));
  if (flag('shots')) { mkdirSync(flag('shots'), { recursive: true }); await page.screenshot({ path: `${flag('shots')}/${state.name.replace(/[^a-z0-9]+/gi, '-').replace(/-$/, '')}.jpg`, quality: 88 }); }
  console.log(JSON.stringify(rows.at(-1)));
}
const result = { date: new Date().toISOString(), size: `${width}x${height}`, scale: Number(flag('scale') ?? 1), quality: flag('quality') ?? 'full', gpu, headless: !args.includes('--headed'), rows };
if (out) writeFileSync(out, JSON.stringify(result, null, 2));
console.log('gpu:', gpu);
await browser.close();
