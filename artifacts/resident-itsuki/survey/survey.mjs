// Resident-itsuki survey: loads ?rotation&jump=Q05:B, then pins a free pose via window.cityPose after the rotation snapshot
// (a ?shot=free in the URL is cleared by the snapshot's returnHome). UI hidden. Env: POSES (name -> [pos3, target3, fov?]), ONLY, W/H viewport. Usage: node survey.mjs <worktree> <outDir> [--probe]
import { join } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [wt, out] = process.argv.slice(2), probe = process.argv.includes('--probe');
const { launchBrowser, newCityPage } = await import(join(wt, 'scripts/capture.mjs'));
const base = 'http://127.0.0.1:5187/?rotation&nopanel&jump=Q05:B';
const poses = {
  c1: [-241.5, 2.1, -127.6, -231, 2.0, -130],
  c2: [-225.9, 2.1, -131.2, -234, 2.2, -129.4],
  c3: [-235.5, 2.1, -137.2, -233.5, 2.2, -129.4],
  c4: [-231.9, 2.1, -121.6, -233.7, 2.2, -129.4],
  c5: [-240.9, 2.1, -134.8, -232, 2.0, -129.5],
  c6: [-238.1, 2.1, -123.3, -232, 2.0, -129.5],
  c7: [-237.0, 3.0, -145.0, -224, 3.5, -131],
  c8: [-240.0, 4.0, -155.0, -226, 4.0, -131],
};
if (process.env.POSES) Object.assign(poses, JSON.parse(process.env.POSES));
const only = process.env.ONLY?.split(',');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
mkdirSync(out, { recursive: true });
const browser = await launchBrowser(), errors = [], log = [];
try {
  const page = await newCityPage(browser, { width: +(process.env.W || 1600), height: +(process.env.H || 900) }, errors);
  const shoot = async (name, hour, pose, shot) => {
    const before = errors.length;
    await page.goto(`${base}&hour=${hour}${shot ? `&shot=${shot}` : ''}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps, null, { timeout: 90000 });
    await page.waitForTimeout(1500);
    if (pose) await page.evaluate(p => window.cityPose(p.slice(0, 3), p.slice(3, 6), p[6] ?? 50), pose);
    else await page.evaluate(s => window.cityShot(s), shot);
    await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
    await page.waitForTimeout(9000);
    const cam = await page.evaluate(() => ({ pos: window.cityCamera.position.toArray().map(v => +v.toFixed(2)), fov: window.cityCamera.fov, hour: document.querySelector('canvas').dataset.hour }));
    await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 85 });
    const entry = { name, url: page.url(), pose, ...cam, commit, pageErrors: errors.slice(before) };
    log.push(entry); console.log(JSON.stringify(entry));
  };
  if (probe) {
    await page.goto(`${base}&hour=12`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => {
      const res = [], m = new window.cityScene.matrixWorld.constructor(), cx = -210, cz = -135;
      window.cityScene.traverse(o => {
        if (!o.isInstancedMesh) return;
        const scales = [];
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
          const e = m.elements, x = e[12], z = e[14], s = Math.hypot(e[0], e[1], e[2]);
          if (s > 1e-4 && Math.hypot(x - cx, z - cz) < 45) scales.push(+s.toFixed(3));
        }
        if (scales.length) res.push({ name: o.name || o.parent?.name, n: scales.length, min: Math.min(...scales), max: Math.max(...scales) });
      });
      return res;
    });
    console.log(JSON.stringify(r, null, 1));
  } else {
    if (!only || only.includes('context')) await shoot('context', 12, null, 'q05:leaf');
    for (const [hour, suffix] of [[12, ''], [21, '-night']]) for (const [k, p] of Object.entries(poses)) if (!only || only.includes(k + suffix)) await shoot(k + suffix, hour, p);
  }
} finally { await browser.close(); }
writeFileSync(join(out, `log-${Date.now()}.json`), JSON.stringify(log, null, 1));
if (errors.length) console.log('page errors:', [...new Set(errors)]);
