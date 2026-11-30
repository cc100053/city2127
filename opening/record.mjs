// Frame-by-frame capture of the opening (needs the DEV server on :5180): node opening/record.mjs <frames-dir>, then ffmpeg -framerate 30 -i <dir>/f%04d.jpg.
import { launchBrowser } from '../scripts/capture.mjs';
const [out, w, h] = [process.argv[2], 1600, 900];
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('pageerror', e => console.log('pageerror:', e.message));
await page.goto('http://127.0.0.1:5180/opening/?capture&fresh');
await page.waitForFunction(() => document.getElementById('veil').classList.contains('gone'), null, { timeout: 120000 });
await page.evaluate(() => window.openingSeek(0)); await page.waitForTimeout(1500);
const fps = 30, total = 10 * fps;
for (let i = 0; i <= total; i++) {
  await page.evaluate(t => window.openingSeek(t), i / fps);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${out}/f${String(i).padStart(4, '0')}.jpg`, quality: 88 });
}
await browser.close();
