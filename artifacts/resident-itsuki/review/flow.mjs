// 樹 review: the real DEV rotation flow in real time. Loads `?rotation&nopanel&itsuki&hour=H`, plays one guest choosing Q05-B
// (window.cityRotation, as the panel button does), and records the page with a CDP screencast for `seconds`; ffmpeg turns the
// timestamped frames into a constant 30 fps MP4. With `--interrupt=S` a second result (Q05-A) arrives S seconds in, to show
// the beat cancelling. Usage: node flow.mjs <worktree> <out.mp4> [--hour=12] [--seconds=52] [--interrupt=S]
import { join, dirname } from 'node:path';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [wt, out, ...flags] = process.argv.slice(2);
const opt = Object.fromEntries(flags.map(f => f.replace(/^--/, '').split('=')));
const hour = Number(opt.hour ?? 12), seconds = Number(opt.seconds ?? 52), interrupt = opt.interrupt ? Number(opt.interrupt) : null;
const { launchBrowser, newCityPage } = await import(join(wt, 'scripts/capture.mjs'));
const frames = join(dirname(out), `${out.split('/').pop()}-frames`);
rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });
const browser = await launchBrowser(), errors = [], shots = [], states = [];
try {
  const page = await newCityPage(browser, { width: 1600, height: 900 }, errors);
  await page.goto(`http://127.0.0.1:5187/?rotation&nopanel&itsuki&hour=${hour}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps && window.cityRotation && window.cityItsuki, null, { timeout: 120000 });
  await page.waitForTimeout(6000);
  const cdp = await page.context().newCDPSession(page);
  let n = 0;
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = join(frames, `${String(n++).padStart(5, '0')}.jpg`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    shots.push({ file, t: metadata.timestamp });
    await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1600, maxHeight: 900, everyNthFrame: 1 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.cityRotation('Q05', 'B'));
  const start = Date.now();
  while (Date.now() - start < seconds * 1000) {
    await page.waitForTimeout(1000);
    states.push({ s: Math.round((Date.now() - start) / 1000), ...(await page.evaluate(() => window.cityItsuki())) });
    if (interrupt !== null && Math.abs((Date.now() - start) / 1000 - interrupt) < .6) await page.evaluate(() => window.cityRotation('Q05', 'A'));
  }
  await cdp.send('Page.stopScreencast');
  await page.waitForTimeout(500);
} finally { await browser.close(); }
// Constant 30 fps: each frame lasts until the next one's timestamp.
const list = shots.map((s, i) => `file '${s.file}'\nduration ${Math.max(1 / 60, ((shots[i + 1]?.t ?? s.t + 1 / 30) - s.t)).toFixed(4)}`).join('\n');
writeFileSync(join(frames, 'list.txt'), `${list}\nfile '${shots.at(-1).file}'\n`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(frames, 'list.txt'), '-vf', 'fps=30,scale=1600:-2,format=yuv420p', '-c:v', 'libx264', '-crf', '20', '-preset', 'medium', '-movflags', '+faststart', out]);
const span = shots.length ? shots.at(-1).t - shots[0].t : 0;
writeFileSync(out.replace(/\.mp4$/, '.json'), JSON.stringify({ hour, seconds, interrupt, frames: shots.length, span, avgFps: +(shots.length / span).toFixed(1), errors: [...new Set(errors)], states }, null, 1));
rmSync(frames, { recursive: true, force: true });
console.log(JSON.stringify({ out, frames: shots.length, avgFps: +(shots.length / span).toFixed(1), errors: [...new Set(errors)].slice(0, 3) }));
