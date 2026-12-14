// What the 4D ride flies close to (rex 2026-12-11, sound round 4: a close building pass, the tunnel, must sound). Loads the time-jump
// sample in headless Chrome (the DEV server on :5180, as opening/record.mjs), seeks the ride every `--step` s and measures, from the
// ride's camera (src/timeJumpRide.ts ridePose), the nearest drawn surface by rays square to the travel (the city's DEV cityRaycaster).
// Per sample: [ride s, nearest hit m beside or above (not the floor, not the train) (null: none within 150 m), its screen side −1…1, how many of the seven side/up rays hit within 40 m
// (a tunnel or ring round the camera), the hit's name]; `--out` writes it as opening/ridePasses.js (screenSound's pass-bys and tunnel).
//   node --experimental-strip-types scripts/ridePasses.mjs [--step=.1] [--out=opening/ridePasses.js]
import { writeFileSync } from 'node:fs';
import { launchBrowser } from './capture.mjs';
import { ridePose, RIDE } from '../src/timeJumpRide.ts';
import { sampleLog } from './soundTrack.mjs';
import { waveCover } from '../opening/screenSound.js';

const args = process.argv.slice(2), flag = (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d;
const step = Number(flag('step', .1)), origin = process.env.CITY2127_OPENING_URL ?? 'http://127.0.0.1:5180';
const { TJ } = await sampleLog({});
const browser = await launchBrowser(), page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', e => console.error('pageerror:', e.message));
await page.goto(`${origin}/opening/?timejump&capture&fresh`);
await page.waitForFunction(() => document.getElementById('veil').classList.contains('gone'), null, { timeout: 180000 });
const rows = [];
for (let t = 0; t <= RIDE + 1e-6; t += step) {
  const pose = ridePose(t);
  await page.evaluate(s => window.openingSeek(s), TJ.cross + t);
  await page.waitForTimeout(60);
  const a = ridePose(t + .05).position, b = ridePose(t - .05).position;
  rows.push([+t.toFixed(2), ...await page.evaluate(({ p, aim, v, gone }) => {
    const w = document.getElementById('city').contentWindow, scene = w.cityScene, rc = w.cityRaycaster;
    const norm = x => { const l = Math.hypot(...x) || 1; return x.map(c => c / l); }, cross = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    const fwd = norm(v), side = norm(cross(fwd, [0, 1, 0])), up = cross(side, fwd), gazeRight = norm([-(aim[2] - p[2]), 0, aim[0] - p[0]]);
    const shown = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    let best = { d: Infinity, pan: 0, name: '' }, around = 0, rays = 0;
    // Eight rays square to the travel (the sides, up, down and between), and two ahead-and-aside.
    const dirs = [];
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; dirs.push(side.map((c, i) => c * Math.cos(a) + up[i] * Math.sin(a))); }
    dirs.push(norm(fwd.map((c, i) => c + side[i])), norm(fwd.map((c, i) => c - side[i])));
    rc.far = 150;
    // Past the wave the 2027 city is dissolved in its shader (still `visible`): only 2127 and what both share counts; the wave's
    // own shell is light, not a surface.
    const wave = o => { for (let q = o; q; q = q.parent) if (q.name === 'timejump-wave') return true; return false; };
    const old = o => { for (let q = o; q; q = q.parent) if (/^(z27|Z27_|FUJI27)|2027/.test(q.name)) return true; return false; };
    const meshes = []; scene.traverse(o => { if (o.isMesh && !o.isSprite && shown(o) && !wave(o) && !(gone && old(o))) meshes.push(o); });
    dirs.forEach((d, k) => {
      rc.ray.origin.set(...p); rc.ray.direction.set(...d);
      const hit = rc.intersectObjects(meshes, false).find(h => h.distance > 1.5 && !(h.object.material?.transparent && h.object.material.opacity < .3));
      if (k < 8) { rays++; if (hit && hit.distance < 40 && k !== 6) around++; }
      // The floor under the camera and the ride's own train (its sound is rideTrain) are not structures flown past.
      if (hit && (k === 5 || k === 6 || k === 7 || (hit.object.name + ' ' + hit.object.parent?.name).match(/(^| )train_/))) return;
      if (hit && hit.distance < best.d) best = { d: hit.distance, pan: Math.max(-1, Math.min(1, d[0] * gazeRight[0] + d[2] * gazeRight[2])), name: hit.object.name || hit.object.parent?.name || '' };
    });
    return [Number.isFinite(best.d) ? +best.d.toFixed(1) : null, +best.pan.toFixed(2), around, best.name.slice(0, 24)];
  }, { p: pose.position, aim: pose.target, v: [a[0] - b[0], a[1] - b[1], a[2] - b[2]], gone: t >= waveCover() })]);
}
await browser.close();
if (flag('out')) writeFileSync(flag('out'), `// Baked by scripts/ridePasses.mjs (${new Date().toISOString().slice(0, 10)}, the sample's answers): what the ride flies close to,
// every ${step} s of ride time: [ride s, nearest surface m or null, screen side, side/up rays hitting within 40 m, name].
// ponytail: baked with the sample's four models; a guest's own may stand differently near the route. Re-bake when the ride or the city changes.
export const RIDE_PASSES = { step: ${step}, rows: ${JSON.stringify(rows)} };
`);
console.log(rows.map(r => r.join(' ')).join('\n'));
