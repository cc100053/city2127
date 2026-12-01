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
  await open(page, '?arrival&capture');
  await ready(page);
  await modeIs(page, 'holo');
  const arrival = await page.evaluate(async () => {
    const city = document.querySelector('#city').contentWindow;
    const portal = () => {
      const state = {};
      city.cityScene.traverse(o => { if (/^holo-opening-(window|halo)$/.test(o.name)) state[o.name] = o.visible; });
      return state;
    };
    const at = async t => {
      const position = await window.openingSeek(t);
      return { position, room: Number(document.querySelector('#room').style.opacity), portal: portal() };
    };
    const { cityShot } = await import('/opening/opening.js');
    const camera = await import('/opening/holoCamera.js');
    const { holoArrivalShot, ARRIVAL_PUSH, ARRIVAL_CROSS, ARRIVAL_LAND, FUJI_EXIT } = camera;
    const { buildHoloRoom, HOLO_ALIGNMENT } = await import('/opening/holoRoom.js');
    const { HERO_SETTLED_POSITION, HERO_TARGET } = await import('/src/heroCamera.ts');
    // The page's own three.js build, as Vite serves it to holoCamera.js.
    const source = await (await fetch('/opening/holoCamera.js')).text();
    const THREE = await import(source.match(/from "([^"]*three[^"]*)"/)[1]);
    const outward = new THREE.Vector3(...FUJI_EXIT.outward);
    const windowToCity = new THREE.Matrix4().makeRotationY(Math.atan2(-outward.x, -outward.z)).setPosition(...FUJI_EXIT.point);
    const route = {
      windowToCity, cityToWindow: windowToCity.clone().invert(),
      heroPos: new THREE.Vector3(...HERO_SETTLED_POSITION), heroAim: new THREE.Vector3(...HERO_TARGET),
    };
    const shot = t => holoArrivalShot(t, route);
    // Indoors: the same 0.8 m rule as R5, against the booths, tables and columns.
    const { obstacles } = buildHoloRoom(HOLO_ALIGNMENT).userData;
    let clearance = Infinity;
    for (let t = ARRIVAL_CROSS - .1; t <= ARRIVAL_LAND; t += .001) {
      const p = shot(t).local.toArray();
      if (p[2] < .05) continue;
      for (const { min, max } of obstacles) clearance = Math.min(clearance, Math.hypot(...p.map((v, j) => Math.max(0, min[j] - v, v - max[j]))));
    }
    // Outdoors: the only city surface the camera passes through is the target glass.
    const meshes = [];
    city.cityScene.traverse(o => { if (o.isMesh && o.visible && !o.name.startsWith('holo-opening')) meshes.push(o); });
    const crossings = [];
    let previous = shot(ARRIVAL_PUSH).pos;
    for (let t = ARRIVAL_PUSH + 1 / 240; t <= ARRIVAL_CROSS + .05; t += 1 / 240) {
      const next = shot(t).pos, step = next.clone().sub(previous), length = step.length();
      const hit = new THREE.Raycaster(previous, step.normalize(), 0, length).intersectObjects(meshes, false)[0];
      if (hit) crossings.push({ name: hit.object.name, glass: hit.object.material.transparent, local: hit.point.applyMatrix4(route.cityToWindow).toArray() });
      previous = next;
    }
    // One-sided speeds either side of the glass: the push and the indoor ease-out must meet without a step.
    const speed = (t, dt) => shot(t + dt).pos.distanceTo(shot(t).pos) / Math.abs(dt);
    return {
      r5Eye: cityShot(.6).pos.toArray(), clearance, crossings,
      glassSpeed: [speed(ARRIVAL_CROSS, -.002), speed(ARRIVAL_CROSS, .002)],
      hold: await at(.3),
      hero: await at(0),
      push: await at(1),
      approach: await at(2.5),
      inside: await at(3),
      settled: await at(ARRIVAL_LAND),
      end: await at(window.openingDuration()),
      repeat: await at(2.5),
    };
  });
  assert.equal(arrival.hero.room, 0);
  assert.equal(arrival.hold.portal['holo-opening-halo'], true);
  assert.equal(arrival.push.portal['holo-opening-window'], true);
  assert.ok(Math.hypot(...arrival.approach.position.map((value, i) => value - arrival.hero.position[i])) > 100);
  assert.equal(arrival.approach.room, 0);
  assert.equal(arrival.inside.room, 1);
  assert.equal(arrival.inside.portal['holo-opening-window'], false);
  assert.ok(arrival.clearance >= .8, `arrival clearance ${arrival.clearance}`);
  assert.equal(arrival.crossings.length, 1);
  assert.ok(arrival.crossings[0].glass && Math.abs(arrival.crossings[0].local[2]) < .2, JSON.stringify(arrival.crossings));
  assert.ok(Math.abs(arrival.glassSpeed[0] - arrival.glassSpeed[1]) < arrival.glassSpeed[0] * .05, String(arrival.glassSpeed));
  assert.deepEqual(arrival.settled.position, arrival.end.position);
  assert.deepEqual(arrival.settled.position, arrival.r5Eye);
  assert.deepEqual(arrival.approach, arrival.repeat);
  // The room through the pane and the room canvas must meet at the same brightness as the camera crosses.
  const centreLuma = async t => {
    await page.evaluate(time => window.openingSeek(time), t);
    const shot = (await page.screenshot({ clip: { x: 400, y: 225, width: 800, height: 450 } })).toString('base64');
    return page.evaluate(async data => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let sum = 0;
      for (let i = 0; i < pixels.length; i += 4) sum += .2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2];
      return sum / (pixels.length / 4);
    }, shot);
  };
  const seam = [await centreLuma(2.74), await centreLuma(2.76)];
  assert.ok(Math.abs(seam[0] - seam[1]) < Math.max(seam[0], seam[1]) * .25, `glass seam luma ${seam}`);
  await page.evaluate(() => window.openingSeek(.3));
  await page.keyboard.press('Space');
  await after(page, 5);
  assert.equal(await page.locator('#room').evaluate(canvas => canvas.style.opacity), '1');
  await page.close();

  page = await newPage();
  await open(page, '?arrival');
  await ready(page);
  await after(page, 5);
  await page.close();
  console.log(`Arrival: lit pane, one-take push through the glass (${arrival.glassSpeed[0].toFixed(1)} m/s, luma ${seam.map(v => v.toFixed(1)).join('→')}), `
    + `${arrival.clearance.toFixed(3)} m indoor clearance, R5 eye-level landing, autoplay, deterministic seek and Space replay passed.`);

  page = await newPage();
  const scans = [];
  page.on('request', request => { if (/alignment.*\.json|\.(spz|ply)(?:$|\?)/.test(request.url())) scans.push(request.url()); });
  await page.addInitScript(() => localStorage.setItem('city2127.opening.alignment', JSON.stringify({ path: { dist: 999 }, city: { fly: 2 } })));
  await open(page, '?room=holo&capture');
  await ready(page);
  await modeIs(page, 'holo');
  assert.deepEqual(scans, []);
  assert.match(await page.locator('#status').textContent(), /富士ビルの窓に配置しました/);
  const geometry = await page.evaluate(async () => {
    const { roomShot, cityShot } = await import('/opening/opening.js');
    const { CROSS_WINDOW, FUJI_EXIT, HOLO_FLY, RECOGNIZE, PULL_BACK } = await import('/opening/holoCamera.js');
    const { buildHoloRoom, HOLO_ALIGNMENT } = await import('/opening/holoRoom.js');
    const { HERO_SETTLED_POSITION, HERO_TARGET } = await import('/src/heroCamera.ts');
    const { obstacles, lineCount } = buildHoloRoom(HOLO_ALIGNMENT).userData;
    let minClearance = Infinity;
    for (let i = 0; i <= 7000; i++) {
      const p = roomShot(i / 1000).pos.toArray();
      for (const { min, max } of obstacles) {
        minClearance = Math.min(minClearance, Math.hypot(...p.map((v, j) => Math.max(0, min[j] - v, v - max[j]))));
      }
    }
    const end = CROSS_WINDOW + HOLO_FLY;
    const camera = document.querySelector('#city').contentWindow.cityCamera.clone();
    function pose(t) {
      const { pos, aim, fov } = cityShot(t);
      camera.fov = fov;
      camera.position.copy(pos);
      camera.lookAt(aim);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      return { pos, rotation: camera.quaternion.clone(), fov };
    }
    const frames = Array.from({ length: Math.round(end * 30) + 1 }, (_, i) => pose(i / 30));
    const rates = frames.slice(1).map(({ rotation }, i) => rotation.angleTo(frames[i].rotation) * 30 * 180 / Math.PI);
    const windowPoint = FUJI_EXIT.point;
    const before = cityShot(7).pos.sub(cityShot(6.999).pos);
    const after = cityShot(7.001).pos.sub(cityShot(7).pos);
    // The small passage around the camera axis goes through the real pane, clear of the light panels behind it.
    const crossings = [];
    for (const y of [-.2, .2]) for (const z of [-.2, .2]) {
      const at = windowPoint.map((value, i) => value + [0, y, z][i]);
      for (const offset of [-4, 4]) crossings.push(window.openingFujiHit(at, [at[0] + offset, at[1], at[2]]));
    }
    const rails = [
      window.openingFujiHit([-51, 139.99, 60], [-56, 139.99, 60]),
      window.openingFujiHit([-51, 143, 58.36], [-56, 143, 58.36]),
    ];
    const recognition = [RECOGNIZE, (RECOGNIZE + PULL_BACK) / 2, PULL_BACK].map(t => {
      const { pos, fov } = pose(t);
      const aperture = pos.clone().fromArray(windowPoint);
      const project = world => {
        const ndc = aperture.clone().fromArray(world).project(camera);
        return [800 * (ndc.x + 1), 450 * (1 - ndc.y)];
      };
      const panes = [61.33, 55.38, 49.42].map(z => project([windowPoint[0], 144, z]));
      return { t, fov, distance: pos.distanceTo(aperture), panes };
    });
    return {
      lineCount, minClearance, start: roomShot(0).pos.toArray(), exit: cityShot(7).pos.toArray(), windowPoint, crossings, rails,
      indoorRate: Math.max(...rates.slice(0, 210)), outdoorRate: Math.max(...rates.slice(210)),
      crossingVelocityGap: before.distanceTo(after) * 1000, recognition,
      heroFov: frames.at(-1).fov, hero: cityShot(end).pos.toArray(), heroTarget: cityShot(end).aim.toArray(),
      expectedHero: HERO_SETTLED_POSITION, expectedTarget: HERO_TARGET, end,
    };
  });
  assert.equal(geometry.end, 12.5);
  assert.deepEqual(geometry.start, [.8, -.9, 8.6]);
  assert.ok(geometry.lineCount <= 10_000);
  assert.ok(geometry.minClearance >= .8, `clearance ${geometry.minClearance} m`);
  assert.ok(geometry.exit.every((n, i) => Math.abs(n - geometry.windowPoint[i]) < .02));
  assert.ok(geometry.crossings.every(hit => hit?.glass && Math.abs(hit.point[0] - geometry.windowPoint[0]) < .12),
    'the clear passage does not cross the original pane on both faces');
  assert.ok(geometry.rails.every(hit => hit && !hit.glass && hit.point[0] < geometry.windowPoint[0]),
    'the original sill and mullion are forward of the glazing');
  assert.deepEqual(geometry.hero, geometry.expectedHero);
  assert.deepEqual(geometry.heroTarget, geometry.expectedTarget);
  assert.equal(geometry.heroFov, 42);
  assert.ok(geometry.indoorRate < 90, `indoor turn ${geometry.indoorRate}°/s`);
  assert.ok(geometry.outdoorRate < 105, `outdoor turn ${geometry.outdoorRate}°/s`);
  assert.ok(geometry.crossingVelocityGap < .25, `velocity step at glass ${geometry.crossingVelocityGap} m/s`);
  for (const { distance, fov, panes } of geometry.recognition) {
    assert.ok(distance > 10 && distance < 18 && fov === 64);
    assert.ok(panes.every(([x, y]) => x > 0 && x < 1600 && y > 0 && y < 900));
    assert.ok(Math.max(...panes.map(([x]) => x)) - Math.min(...panes.map(([x]) => x)) > 280);
  }
  // At 4 s the target has only opened a sliver between two solid parts of the room.
  await page.evaluate(() => window.openingSeek(4));
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#veil')).opacity === '0');
  const glimpse = await page.screenshot({ clip: { x: 290, y: 250, width: 140, height: 160 } });
  const [sliver, wall] = await page.evaluate(async png => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const brightness = x => {
      const { data } = ctx.getImageData(x, 0, 12, image.height);
      return data.reduce((sum, value, i) => sum + (i % 4 === 3 ? 0 : value), 0) / (data.length * .75);
    };
    return [brightness(50), brightness(115)];
  }, glimpse.toString('base64'));
  assert.ok(sliver > 90 && wall < 45, `the first window sliver should show the city beside a solid wall (${sliver} / ${wall})`);
  const exterior = await page.evaluate(async () => {
    const city = document.querySelector('#city').contentWindow;
    const root = city.cityScene.getObjectByName('holo-opening-exterior');
    const shuttle = root.getObjectByName('holo-opening-shuttle');
    const pane = city.cityScene.getObjectByName('holo-opening-window');
    const canvas = document.querySelector('#room');
    const at = () => ({
      root: root.visible, position: shuttle.position.toArray(), pane: pane.visible,
      roomOpacity: canvas.style.opacity,
    });
    const seek = async t => ({ camera: await window.openingSeek(t), ...at() });
    const beforeCrossing = await seek(6.999);
    const lookingAway = await seek(7.2);
    const firstLookBack = await seek(7.53);
    const cue = await seek(8.7);
    const flyby = await seek(10.2);
    const off = await seek(12.5);
    const indoor = await seek(2.1);
    const repeat = [await seek(8.7), await seek(10.2)];
    window.openingPlay();
    const liveAt = time => new Promise(resolve => {
      const frame = () => {
        const t = Number(canvas.dataset.time);
        if (t >= time) { resolve({ t, ...at() }); return; }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    const live = await liveAt(10.2);
    const liveHero = await liveAt(12.5);
    return { beforeCrossing, lookingAway, firstLookBack, cue, flyby, off, indoor, repeat, live, liveHero,
      sameTimeSeek: await seek(live.t),
      props: root.children.map(child => child.name) };
  });
  assert.equal(exterior.beforeCrossing.roomOpacity, '1');
  assert.ok(!exterior.lookingAway.pane && exterior.lookingAway.roomOpacity === '0');
  assert.ok(!exterior.firstLookBack.root && exterior.firstLookBack.pane && exterior.firstLookBack.roomOpacity === '0');
  assert.ok(!exterior.cue.root && exterior.cue.pane);
  assert.ok(exterior.flyby.root && exterior.flyby.pane);
  assert.ok(!exterior.off.root && exterior.off.pane);
  assert.ok(!exterior.indoor.root && !exterior.indoor.pane && exterior.indoor.roomOpacity === '1');
  assert.deepEqual(exterior.props, ['holo-opening-shuttle']);
  assert.deepEqual(exterior.repeat, [exterior.cue, exterior.flyby]);
  assert.ok(exterior.live.root && exterior.live.pane && exterior.sameTimeSeek.pane);
  assert.ok(!exterior.liveHero.root && exterior.liveHero.pane);
  assert.ok(Math.abs(exterior.live.position[2] - exterior.sameTimeSeek.position[2]) < .2, 'live/seek shuttle did not match');
  console.log(`30 fps peak rotation: ${geometry.indoorRate.toFixed(1)}°/s indoors, ${geometry.outdoorRate.toFixed(1)}°/s outdoors. Original glass, sill, mullion, recognition framing, crossing velocity and live/seek passed.`);
  console.log(`Full room without scan/alignment requests; ${geometry.lineCount} lines, ${geometry.minClearance.toFixed(3)} m clearance, crossing at 7 s, hero at ${geometry.end} s.`);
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
    frame.cityPose = (position, target, fov, near) => {
      window.roomPoses.push({ position, target, fov, near });
      cityPose(position, target, fov, near);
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
  assert.ok(continuous.largest < 8, `switch moved ${continuous.largest} m in one frame`);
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
  await page.keyboard.press('h');
  await modeIs(page, 'holo');
  const windowInCity = () => page.evaluate(() => document.querySelector('#city').contentWindow.cityScene
    .getObjectByName('holo-opening-window')?.visible);
  await page.evaluate(() => window.openingSeek(8.7));
  assert.equal(await windowInCity(), true);
  await page.keyboard.press('h');
  await modeIs(page, 'scan');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await windowInCity(), true, 'switching after the crossing keeps the current flight and window view');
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
