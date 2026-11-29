// 樹 beat frames: loads ?rotation&nopanel&jump=Q05:B&itsuki, holds the beat at each time with cityItsukiSeek and saves a JPEG.
// Usage: node frames.mjs <worktree> <outDir> <times comma list> [night] [WxH]
import { join } from 'node:path';
import { mkdirSync, writeFileSync } from 'node:fs';
const [wt, out, list, mode = 'day', size = '1600x900'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const night = mode === 'night';
const { launchBrowser, newCityPage } = await import(join(wt, 'scripts/capture.mjs'));
mkdirSync(out, { recursive: true });
const browser = await launchBrowser(), errors = [], log = [];
try {
  const page = await newCityPage(browser, { width, height }, errors);
  await page.goto(`http://127.0.0.1:5187/?rotation&nopanel&jump=Q05:B&itsuki&itsukiNoCaption&hour=${night ? 21 : 12}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps && window.cityItsukiSeek, null, { timeout: 120000 });
  await page.waitForTimeout(4000);
  await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
  for (const t of list.split(',').map(Number)) {
    await page.evaluate(([t, n]) => window.cityItsukiSeek(t, n), [t, night]);
    await page.waitForTimeout(t === Number(list.split(',')[0]) ? 4000 : 700);
    const name = `${night ? 'n' : 'd'}${String(t.toFixed(1)).padStart(4, '0')}`;
    await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 85 });
    log.push({ t, state: await page.evaluate(() => window.cityItsuki()) });
  }
} finally { await browser.close(); }
writeFileSync(join(out, `frames-${night ? 'night' : 'day'}.json`), JSON.stringify({ log, errors }, null, 1));
console.log(JSON.stringify({ n: log.length, errors: [...new Set(errors)].slice(0, 5) }));
