// Run against npm run dev with node --experimental-strip-types tests/fujiVertical.browser.mjs.
// Exercise the iframe and the real 2027 city without a survey server or a guest.
import assert from './assert.ts';
import { launchBrowser, newCityPage } from '../scripts/capture.mjs';
import { ARRIVAL_CROSS, ARRIVAL_LAND, FUJI_EXIT } from '../opening/holoCamera.js';

const base = process.env.CITY2127_URL ?? 'http://127.0.0.1:5173/';
const browser = await launchBrowser();
const errors = [];
async function verifyFallback() {
  const page = await newCityPage(browser, { width: 800, height: 450 }, errors);
  let failed = false, restored = false;
  await page.route('**/src/fujiVertical.ts*', route => {
    failed = true;
    return route.abort();
  });
  page.on('response', response => {
    if (new URL(response.url()).pathname.endsWith('/fuji-civic-facade.glb')) restored = response.ok();
  });
  await page.goto(new URL('/?fuji=vertical&hour=12&reviewTime=20&quality=low', base).href,
    { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.cityScene?.getObjectByName('fuji-civic-chassis'), null, { timeout: 180000 });
  assert.ok(failed && restored, 'B3 import failed and classic facade loaded');
  const buildings = await page.evaluate(() => window.cityScene.children
    .filter(o => o.name === 'fuji-civic-chassis').map(o => o.userData.fuji ?? 'classic'));
  assert.deepEqual(buildings, ['classic']);
  await page.close();
  console.log('Fuji B3 fallback PASS');
}

async function open(query) {
  const page = await newCityPage(browser, { width: 800, height: 450 }, errors);
  // Keep the test isolated from any survey session running on the same machine.
  await page.routeWebSocket('**/ws', () => {});
  await page.goto(new URL('/opening/?capture&fresh&mute&quality=low&fuji=vertical&' + query, base).href,
    { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#veil.gone', { state: 'attached', timeout: 240000 });
  const child = page.frames().find(f => f.parentFrame() === page.mainFrame() && new URL(f.url()).searchParams.get('fuji') === 'vertical');
  assert.ok(child, 'opening forwards the B3 selection to the city');
  const faces = await child.evaluate(() => window.cityScene.children.filter(o => o.name === 'fuji-civic-chassis').map(o => o.userData.fuji));
  assert.deepEqual(faces, ['vertical']);
  return { page, child };
}

async function verifyOpening() {
  const arrival = await open('arrival');
  const hit = await arrival.page.evaluate(({ point, outward }) =>
    window.openingFujiHit(point, point.map((x, i) => x + outward[i] * 4)), FUJI_EXIT);
  assert.ok(hit?.glass && hit.normal[0] < -.99 && Math.abs(hit.distance - 4) < .02);
  for (const t of [ARRIVAL_CROSS - .25, ARRIVAL_CROSS, ARRIVAL_LAND]) {
    const pose = await arrival.page.evaluate(t => window.openingSeek(t), t);
    assert.ok(pose.every(Number.isFinite));
    if (t === ARRIVAL_CROSS) assert.ok(Math.abs(pose[0] - FUJI_EXIT.point[0]) < .02);
    else assert.equal(pose[0] < FUJI_EXIT.point[0], t < ARRIVAL_CROSS);
    console.log('arrival', t, pose);
  }
  await arrival.page.close();

  const { page, child } = await open('screen&timejump');
  const segments = await page.evaluate(() => window.openingSegments());
  const travel = segments.ride[0] - segments.flyout[0];
  // Pin the live clock before changing stage. The screen uses milliseconds from each handoff.
  await page.evaluate(() => window.openingLiveAt(0));
  let clock = 0;
  for (const [stage, times] of [
    ['fly-in', [5.2, 8]],
    ['journey', [travel - .1, travel + 8, segments.hero[0] - segments.flyout[0], segments.all[1] - segments.flyout[0]]],
    ['city', [0]],
  ]) {
    await page.evaluate(stage => window.openingLiveStage(stage), stage);
    const start = clock;
    for (const seconds of times) {
      clock = start + seconds * 1000;
      await page.evaluate(ms => window.openingLiveAt(ms), clock);
      const state = await child.evaluate(() => {
        const scene = window.cityScene;
        const next = scene.getObjectByName('fuji-civic-chassis');
        const past = scene.getObjectByName('z27-city-fuji');
        const layers = new Set();
        next.traverse(o => { if (o.isMesh) layers.add(o.layers.isEnabled(0)); });
        return { past: past?.visible, layers: [...layers] };
      });
      console.log(stage, seconds, state);
      const future = stage === 'journey' && seconds > travel && seconds < segments.all[1] - segments.flyout[0];
      assert.deepEqual(state, { past: !future, layers: [future] });
    }
  }
  await page.close();
  console.log('Fuji B3 opening and return PASS');
}

try {
  await verifyFallback();
  if (!process.argv.includes('--fallback-only')) await verifyOpening();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
