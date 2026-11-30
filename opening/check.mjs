// Desktop regression for the standalone opening: start Vite on 5180 and place the sample .spz in opening/samples/.
import assert from '../tests/assert.ts';
import { launchBrowser } from '../scripts/capture.mjs';

const base = 'http://127.0.0.1:5180/opening/';
const browser = await launchBrowser();
const viewport = { width: 1600, height: 900 };
const sample = '?splat=./samples/painted_bedroom.spz';
const room = page => page.locator('#roomToggle');
const ready = page => page.waitForFunction(() => document.querySelector('#veil')?.classList.contains('gone'), null, { timeout: 180000 });
const modeIs = (page, mode) => page.waitForFunction(mode => document.querySelector('#roomToggle').dataset.room === mode, mode);
const after = (page, time) => page.waitForFunction(t => Number(document.querySelector('#room').dataset.time) >= t, time);
const open = (page, query) => page.goto(base + query, { waitUntil: 'domcontentloaded' });
const errors = [];
async function newPage() {
  const page = await browser.newPage({ viewport });
  page.on('pageerror', error => errors.push(`${page.url()}: ${error.message}`));
  page.on('console', msg => { if (msg.type() === 'error' && /THREE\.|WebGL/.test(msg.text())) errors.push(msg.text()); });
  return page;
}
async function fps(page) {
  return page.evaluate(() => new Promise(resolve => {
    window.openingPlay();
    let start, count = 0;
    const frame = now => {
      const t = Number(document.querySelector('#room').dataset.time);
      if (t >= .5) {
        start ??= now;
        if (t >= 6.8) { resolve(Number((count * 1000 / (now - start)).toFixed(2))); return; }
        count++;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));
}

try {
  let page = await newPage();
  const scans = [];
  page.on('request', request => { if (/alignment.*\.json|\.(spz|ply)(?:$|\?)/.test(request.url())) scans.push(request.url()); });
  await page.addInitScript(() => localStorage.setItem('city2127.opening.alignment', JSON.stringify({ path: { dist: 999 }, city: { fly: 2 } })));
  await open(page, '?room=holo&capture');
  await ready(page);
  await modeIs(page, 'holo');
  assert.deepEqual(scans, []);
  assert.match(await page.locator('#status').textContent(), /富士ビルの窓に配置しました/);
  const geometry = await page.evaluate(async () => {
    const { roomShot } = await import('/opening/opening.js');
    const { buildHoloRoom, HOLO_ALIGNMENT } = await import('/opening/holoRoom.js');
    const { obstacles, lineCount } = buildHoloRoom(HOLO_ALIGNMENT).userData;
    let minClearance = Infinity;
    for (let i = 0; i <= 7000; i++) {
      const p = roomShot(i / 1000).pos.toArray();
      for (const { min, max } of obstacles) {
        minClearance = Math.min(minClearance, Math.hypot(...p.map((v, j) => Math.max(0, min[j] - v, v - max[j]))));
      }
    }
    const { cityShot } = await import('/opening/opening.js');
    const { HERO_SETTLED_POSITION, HERO_TARGET } = await import('/src/heroCamera.ts');
    const frames = Array.from({ length: 346 }, (_, i) => cityShot(i / 30));
    const directions = frames.map(pose => pose.aim.clone().sub(pose.pos));
    const rates = directions.slice(1).map((direction, i) => direction.angleTo(directions[i]) * 30 * 180 / Math.PI);
    const lateral = frames.slice(173, 211).map(pose => pose.dir.x);
    const windowPoint = window.openingFujiHit([35, 150, 10], [-365, 150, 10]).point;
    const before = cityShot(7).pos.sub(cityShot(6.999).pos);
    const after = cityShot(7.001).pos.sub(cityShot(7).pos);
    return {
      lineCount, minClearance, start: roomShot(0).pos.toArray(), exit: roomShot(7).pos.toArray(),
      indoorRate: Math.max(...rates.slice(0, 210)), outdoorRate: Math.max(...rates.slice(210)),
      windowAxis: lateral.every((x, i) => x < 1e-8 && (i === 0 || x >= lateral[i - 1] - 1e-8)),
      crossingVelocityGap: before.distanceTo(after) * 1000,
      wideThroughTurn: frames[283].fov === frames[210].fov,
      lookBack: [8.7, 8.9, 9].map(t => {
        const { pos, aim } = cityShot(t);
        const aperture = pos.clone().fromArray(windowPoint);
        return aim.sub(pos).angleTo(aperture.sub(pos)) * 180 / Math.PI;
      }),
      heroFov: frames.at(-1).fov,
      hero: cityShot(11.5).pos.toArray(), heroTarget: cityShot(11.5).aim.toArray(),
      expectedHero: HERO_SETTLED_POSITION, expectedTarget: HERO_TARGET,
      cityFly: window.openingConfig().city.fly,
    };
  });
  assert.equal(geometry.cityFly, 4.5);
  assert.deepEqual(geometry.start, [.8, -.9, 8.6]);
  assert.ok(geometry.lineCount <= 10_000);
  assert.ok(geometry.minClearance >= .8, `clearance ${geometry.minClearance} m`);
  assert.ok(Math.hypot(...geometry.exit) < .03, `7 s exit ${geometry.exit}`);
  assert.deepEqual(geometry.hero, geometry.expectedHero);
  assert.deepEqual(geometry.heroTarget, geometry.expectedTarget);
  assert.equal(geometry.heroFov, 42);
  assert.ok(geometry.indoorRate < 90, `indoor turn ${geometry.indoorRate}°/s`);
  assert.ok(geometry.outdoorRate < 75, `outdoor turn ${geometry.outdoorRate}°/s`);
  assert.ok(geometry.windowAxis, 'window approach overshot its yaw axis');
  assert.ok(geometry.crossingVelocityGap < .25, `velocity step at glass ${geometry.crossingVelocityGap} m/s`);
  assert.ok(geometry.wideThroughTurn, 'FOV tightened during the main exterior turn');
  assert.ok(geometry.lookBack[0] < 22 && geometry.lookBack.slice(1).every(angle => angle < 6), `window angles ${geometry.lookBack}`);
  const exterior = await page.evaluate(async () => {
    const city = document.querySelector('#city').contentWindow;
    const root = city.cityScene.getObjectByName('holo-opening-exterior');
    const shuttle = root.getObjectByName('holo-opening-shuttle');
    const guide = root.getObjectByName('holo-opening-window-a');
    const at = () => ({ root: root.visible, shuttle: shuttle.visible, guide: guide.visible,
      position: shuttle.position.toArray(), sign: guide.getObjectByName('holo-opening-floor-sign').material.opacity });
    const seek = async t => ({ camera: await window.openingSeek(t), ...at() });
    const early = await seek(7.53);
    const cue = await seek(8.9);
    const off = await seek(11.5);
    const indoor = await seek(2.1);
    const repeat = [await seek(7.53), await seek(8.9)];
    window.openingPlay();
    await new Promise(resolve => {
      const frame = () => {
        const t = Number(document.querySelector('#room').dataset.time);
        if (t >= 7.53) { resolve(); return; }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    const live = at();
    const time = Number(document.querySelector('#room').dataset.time);
    return { early, cue, off, indoor, repeat, live, sameTimeSeek: await seek(time),
      neighbours: guide.children.filter(child => child.name === 'holo-opening-neighbour').length };
  });
  assert.ok(exterior.early.root && exterior.early.shuttle && !exterior.early.guide);
  assert.ok(exterior.cue.root && !exterior.cue.shuttle && exterior.cue.guide && exterior.cue.sign === 1);
  assert.ok(!exterior.off.root && !exterior.indoor.root);
  assert.equal(exterior.neighbours, 3);
  assert.deepEqual(exterior.repeat, [exterior.early, exterior.cue]);
  assert.ok(exterior.live.shuttle && !exterior.live.guide);
  assert.ok(Math.abs(exterior.live.position[0] - exterior.sameTimeSeek.position[0]) < .2, 'live/seek shuttle did not match at the same time');
  console.log(`Motion at 30 fps: ${geometry.indoorRate.toFixed(1)}°/s indoors and ${geometry.outdoorRate.toFixed(1)}°/s outdoors; window axis, crossing velocity, FOV timing, shuttle then three neighbouring panes and guide, and deterministic playback/seek passed.`);
  console.log(`Full room without scan/alignment requests; ${geometry.lineCount} lines, ${geometry.minClearance.toFixed(3)} m clearance, ${geometry.exit[2].toFixed(3)} m at 7 s, hero at 11.5 s.`);
  await page.close();

  page = await newPage();
  await open(page, sample + '&fresh&capture');
  await ready(page);
  await modeIs(page, 'scan');
  await page.evaluate(() => window.openingSeek(3.2));
  await page.evaluate(() => {
    const frame = document.querySelector('#city').contentWindow;
    const cityPose = frame.cityPose;
    window.roomPoses = [];
    frame.cityPose = (position, target, fov) => {
      window.roomPoses.push({ position, target, fov });
      cityPose(position, target, fov);
    };
  });
  await page.keyboard.press('h');
  await modeIs(page, 'holo');
  await page.waitForTimeout(650);
  const continuous = await page.evaluate(() => {
    let largest = 0;
    for (let i = 1; i < window.roomPoses.length; i++) {
      const a = window.roomPoses[i - 1].position, b = window.roomPoses[i].position;
      largest = Math.max(largest, Math.hypot(...a.map((v, j) => v - b[j])));
    }
    return { largest, samples: window.roomPoses.length, time: Number(document.querySelector('#room').dataset.time) };
  });
  assert.ok(continuous.samples > 8);
  assert.ok(continuous.largest < .75, `switch moved ${continuous.largest} m in one frame`);
  assert.equal(continuous.time, 3.2);
  await page.mouse.move(720, 426);
  await page.waitForFunction(() => document.querySelector('#roomToggle').classList.contains('shown'));
  await room(page).click();
  await modeIs(page, 'scan');
  await page.waitForFunction(() => !document.querySelector('#roomToggle').classList.contains('shown'), null, { timeout: 5000 });

  await page.evaluate(() => window.openingSeek(8.5));
  const flight = await page.evaluate(() => window.roomPoses.at(-1));
  await page.keyboard.press('h');
  await modeIs(page, 'holo');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.deepEqual(await page.evaluate(() => window.roomPoses.at(-1)), flight);
  assert.equal(await page.evaluate(() => document.querySelector('#city').contentWindow.cityScene
    .getObjectByName('holo-opening-exterior')?.visible), false);
  await page.keyboard.press('h');
  await modeIs(page, 'scan');
  await page.evaluate(() => window.openingPlay());
  await after(page, 3.4);
  await page.keyboard.press('h');
  await modeIs(page, 'holo');
  await after(page, 4.5);
  await page.keyboard.press('h');
  await modeIs(page, 'scan');
  await after(page, 11.5);
  console.log('H and Japanese button switch both ways; pointer idle hides button; seek/playback retains time and lands.');

  const scanFps = [], holoFps = [];
  for (let i = 0; i < 2; i++) {
    scanFps.push(await fps(page));
    await page.keyboard.press('h');
    await modeIs(page, 'holo');
    holoFps.push(await fps(page));
    await page.keyboard.press('h');
    await modeIs(page, 'scan');
  }
  const environment = await page.evaluate(() => {
    const gl = document.querySelector('#room').getContext('webgl2');
    const id = gl.getExtension('WEBGL_debug_renderer_info');
    return { userAgent: navigator.userAgent, renderer: id && gl.getParameter(id.UNMASKED_RENDERER_WEBGL), dpr: devicePixelRatio };
  });
  console.log('Opening rAF FPS (0.5–6.8 s, city active)', { scanFps, holoFps, viewport, ...environment });
  await page.close();

  // These branches need the cityPose contract, while the live city is already covered above.
  const mockCity = async (page, alignment) => {
    await page.route(url => url.pathname === '/opening/alignment.json', route => route.fulfill({
      json: { city: { anchor: 'hero' }, ...alignment },
    }));
    await page.route(url => url.pathname === '/opening/check-city', route => route.fulfill({
      contentType: 'text/html',
      body: '<div id="app"><canvas data-fps="60"></canvas></div><script>window.cityPose = () => {}</script>',
    }));
  };

  page = await newPage();
  await mockCity(page);
  await open(page, '?splat=./samples/none.spz&fresh&city=/opening/check-city');
  await ready(page);
  await modeIs(page, 'holo');
  assert.match(await page.locator('#status').textContent(), /スキャンなし：ホロで再生/);
  await after(page, 1);
  await page.evaluate(() => {
    delete document.querySelector('#city').contentWindow.cityPose;
    document.querySelector('#room').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
  });
  await page.waitForFunction(() => document.querySelector('#room').style.display === 'none');
  assert.match(await page.locator('#status').textContent(), /WebGL コンテキスト喪失/);
  await page.close();

  page = await newPage();
  await mockCity(page, { timeoutSec: .13 });
  await page.route('**/samples/delayed.spz', async route => {
    await new Promise(resolve => setTimeout(resolve, 1000));
    await route.fulfill({ status: 404 });
  });
  await open(page, '?splat=./samples/delayed.spz&fresh&city=/opening/check-city');
  await ready(page);
  await modeIs(page, 'holo');
  assert.match(await page.locator('#status').textContent(), /timeout 0\.13s/);
  await page.close();

  page = await newPage();
  await page.addInitScript(() => {
    const timeout = window.setTimeout;
    window.setTimeout = (callback, delay, ...args) => timeout(callback, delay === 180000 ? 300 : delay, ...args);
  });
  await page.route(url => url.pathname === '/missing-city', route => route.fulfill({ contentType: 'text/html', body: '<html></html>' }));
  await open(page, '?room=holo&city=/missing-city');
  await ready(page);
  assert.match(await page.locator('#status').textContent(), /cityPose/);
  assert.equal(await room(page).isDisabled(), true);
  await page.close();
  assert.deepEqual(errors, []);
  console.log('Missing scan, scan timeout, lost WebGL, and missing cityPose passed.');
} finally {
  await browser.close();
}
