// Run after survey build with CITY2127_PLAYWRIGHT_PATH pointing at Playwright's index.mjs.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { createContext, createSurveyServer } from '../src/server/server.ts';

const { chromium } = await import(pathToFileURL(process.env.CITY2127_PLAYWRIGHT_PATH));
const root = fileURLToPath(new URL('..', import.meta.url));
const ctx = createContext({ dbPath: ':memory:', questionsPath: join(root, 'src/survey/questions.rotation.v1.json') });
const { server, realtime } = createSurveyServer({ ctx, timeJump: true, staticDir: join(root, 'dist') });
const browser = await chromium.launch({ executablePath: process.env.CITY2127_CHROME_PATH });
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/guest';
  const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const shot = async name => {
    const dir = process.env.HAND_SHOTS_DIR;
    if (dir) {
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: join(dir, name + '.png') });
    }
  };
  await page.addInitScript(() => {
    window.cameraRequests = 0;
    navigator.mediaDevices.getUserMedia = async () => { window.cameraRequests++; throw new Error('Camera unavailable'); };
  });
  await page.goto(url + '?station=A&hand&dev-hand');
  await page.waitForFunction(() => !!window.__handDev);
  assert.deepEqual([...new URL(page.url()).searchParams.keys()], ['hand', 'dev-hand']);
  await page.goto(url + '?debug');
  await page.locator('[data-auto-action=start]').waitFor();
  assert.equal(await page.locator('.holo').count(), 0);
  await page.goto(url + '?station=B');
  assert.equal(page.url(), url);
  await page.locator('.holo--touch .p1-touch').waitFor();
  assert.equal(await page.locator('.p1-priv').isVisible(), false);
  await shot('welcome');
  await page.locator('.p1-touch').tap();
  for (let i = 1; i <= 4; i++) {
    await page.locator('.p2-eyebrow').filter({ hasText: '質問 ' + i + ' / 4' }).waitFor();
    await page.waitForTimeout(1400); // Allow the card read lock to expire.
    if (i === 1) await shot('question');
    await page.locator('.p2-card').first().tap();
  }
  const send = page.locator('.hx-submit:not(.is-locked)');
  await send.waitFor();
  assert.match(await send.innerText(), /長押し/);
  await shot('review');
  await send.hover();
  await page.mouse.down();
  try {
    await page.waitForFunction(() => ['result', 'tour'].includes(document.querySelector('#app')?.dataset.screen));
  } finally {
    await page.mouse.up();
  }
  await page.locator('.tr-next').waitFor({ timeout: 60000 });
  for (let i = 0; i < 4; i++) {
    const number = '①②③④'[i] + '／4';
    const stop = page.locator('.hx-tour').filter({ hasText: number });
    await stop.waitFor();
    const next = stop.locator('.tr-next:not(.is-locked)');
    await next.waitFor();
    assert.match(await next.innerText(), /タッチ/);
    console.log('Tour', number);
    await next.tap();
    await next.waitFor({ state: 'hidden' });
  }
  await page.locator('.te-idle').filter({ hasText: 'タッチ' }).waitFor();
  await shot('return');
  await page.locator('.te-release').tap();
  await page.locator('.te-card').first().waitFor();
  assert.equal(await page.locator('.te-card').count(), 4);
  await page.locator('.p1-touch').waitFor({ timeout: 60000 });
  assert.equal(await page.evaluate(() => window.cameraRequests), 0);
  assert.deepEqual(errors, []);
  console.log('PASS Time Jump single guest, four answers, four stops, return and reset without camera');
} finally {
  await browser.close();
  realtime.close();
  server.closeAllConnections();
  server.close();
  ctx.db.close();
}
