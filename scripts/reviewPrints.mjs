// node scripts/reviewPrints.mjs [evidence folder] — exercise the live screen without touching the survey database.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { createServer } from 'vite';
import { launchBrowser, newCityPage } from './capture.mjs';
import { evidenceDir } from './evidence.mjs';

const dir = evidenceDir(process.argv[2] ?? 'print-review');
const server = await createServer({ server: { host: '127.0.0.1', port: 5493, hmr: false } });
let browser;
try {
  await server.listen();
  browser = await launchBrowser();
  const errors = [], page = await newCityPage(browser, { width: 960, height: 540 }, errors);
  // Keep the screen's real message handler but never connect to a running exhibition.
  await page.addInitScript(() => {
    window.WebSocket = class {
      constructor() { window.screenSocket = this; }
    };
  });
  await page.goto(server.resolvedUrls.local[0] + 'opening/?screen&timejump&mute&fresh&capture', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#veil.gone', { state: 'attached', timeout: 240000 });
  await page.waitForFunction(() => !!window.screenSocket?.onmessage);
  await page.evaluate(async () => { await openingLiveAt(0); openingLiveStage('venue'); });
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#veil')).opacity === '0');
  for (const optionId of 'ABC') {
    for (let n = 1; n <= 9; n++) {
      const questionId = 'Q0' + n, id = questionId + optionId;
      await page.evaluate(async ({ questionId, optionId, id }) => {
        const socket = window.screenSocket;
        socket.onmessage({ data: JSON.stringify({ type: 'answer-pick', guestSessionId: id, index: 0, questionId, optionId }) });
        await openingLiveAt(performance.now() + 3600);
      }, { questionId, optionId, id });
      await page.waitForFunction(id => document.querySelector('#answerLabel').dataset.id === id, id);
      const [base, top, eye] = await page.evaluate(id => {
        const city = document.querySelector('iframe').contentWindow;
        const site = city.cityAnswerHoloSite(id);
        return [site.base, site.top, city.cityCamera.position.y];
      }, id);
      assert.ok(base >= -1.2 && top > base && eye > 0, id);
      await page.screenshot({ path: join(dir, id + '.jpg'), quality: 92 });
      console.log(id, base, top, eye);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
