// Surroundings calibration captures (DEV, owner 2026-12-03): for each site and variant, the two fixed angles with the UI hidden and
// the computed grounding check (src/devSurroundings.ts) saved beside them. One browser per job: a long batch crashed headless Chrome.
// node scripts/surroundingsCapture.mjs [--size=1920x1080] <site|all> [v0,v1,v2,v3] [--lift=0.5] [--bake]
// --bake: also writes the passing layout into src/lotSurroundingsData.ts as that model's surroundings (src/lotSurroundings.ts).
// Images go to $CITY2127_EVIDENCE_ROOT/surroundings-calibration/<site>/<variant>-<angle>.jpg; checks to <variant>-check.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { launchBrowser, newCityPage } from './capture.mjs';
import { evidenceDir } from './evidence.mjs';

/** Fixed angles per site: [camera x, y, z, target x, y, z, fov]. Same angles for every variant of a site. */
export const ANGLES = {
  // Q04-A: on the waterfront promenade where the threshold meets it, and high over the bay to the south-west.
  q04a: { model: 'q04a-suspended-pod-tower', jump: 'Q04:A', eye: [-482.7, 1.8, 168.6, -410, 12, 175, 55], three: [-540, 60, 210, -418, 4, 173, 42] }, // pivot site (+110, −9)
  // Q05-A: on the south park path coming in, and high from the south-east.
  q05a: { model: 'q05a-reverse-ac-2127', jump: 'Q05:A', eye: [-268.9, 1.8, -101, -210, 12, -135, 55], three: [-251, 50, -22, -212, 4, -130, 42] },
  // Q08-A: on the west spur at the ring street crossing, and high from the north-west.
  q08a: { model: 'q10a-solar-furnace-nocrown', jump: 'Q08:A', eye: [577, 2, -363, 577, 12, -251, 55], three: [692, 70, -347, 577, 4, -256, 42] }, // pivot site on the backdrop grid node (2026-12-05)
};

const args = process.argv.slice(2), opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')));
const [which = 'all', variants = 'v0,v1,v2,v3'] = args.filter(a => !a.startsWith('--'));
const [width, height] = (opt.size ?? '1920x1080').split('x').map(Number);
const base = process.env.CITY2127_URL ?? 'http://127.0.0.1:5191/';
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], { encoding: 'utf8' }).trim() !== '';

/** Replaces one model's entry in src/lotSurroundingsData.ts (one JSON line per model, so diffs stay per model). */
function bake(model, plan) {
  const file = 'src/lotSurroundingsData.ts', src = readFileSync(file, 'utf8');
  const head = src.slice(0, src.indexOf('export const LOT_SURROUNDINGS'));
  const entries = Object.fromEntries([...src.matchAll(/^  '([^']+)': (.*),$/gm)].map(m => [m[1], m[2]]));
  entries[model] = JSON.stringify(plan);
  const body = Object.keys(entries).sort().map(k => `  '${k}': ${entries[k]},`).join('\n');
  writeFileSync(file, `${head}export const LOT_SURROUNDINGS: Record<string, SurroundPlan> = {\n${body}\n};\n`);
  console.log(`baked ${model} (${(entries[model].length / 1024).toFixed(0)} KB)`);
}

for (const site of which === 'all' ? Object.keys(ANGLES) : which.split(',')) {
  const a = ANGLES[site], dir = evidenceDir(`surroundings-calibration/${site}`);
  for (const variant of variants.split(',')) {
    let check = null;
    for (const angle of ['eye', 'three']) {
      const [cx, cy, cz, tx, ty, tz, fov] = a[angle];
      const url = `${base}?rotation&nopanel&hour=12&reviewTime=20&jump=${a.jump}&calib=${site}:${variant}${opt.lift ? `&calibLift=${opt.lift}` : ''}&shot=free&pose=${[cx, cy, cz, tx, ty, tz].join(',')}&fov=${fov}`;
      const browser = await launchBrowser(), errors = [];
      try {
        const page = await newCityPage(browser, { width, height }, errors);
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps && document.body.dataset.calib === 'ready', null, { timeout: 180000 });
        await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
        await page.waitForTimeout(4000);
        const name = `${variant}-${angle}${opt.lift ? '-lift' : ''}.jpg`;
        await page.screenshot({ path: join(dir, name), type: 'jpeg', quality: 88 });
        check ??= await page.evaluate(() => window.__calibReport);
        if ('bake' in opt && angle === 'eye') {
          if (!check?.pass) throw new Error(`${site} ${variant} failed its check; not baked`);
          bake(a.model, await page.evaluate(() => window.__calibPlan));
        }
        console.log(`${site} ${variant} ${angle}  ${check?.pass ? 'PASS' : 'FAIL'}  objects ${check?.objects} trees ${check?.trees} people ${check?.people} skipped ${check?.skipped}${errors.length ? `  errors: ${errors.join(' | ')}` : ''}`);
      } finally { await browser.close(); }
    }
    writeFileSync(join(dir, `${variant}-check${opt.lift ? '-lift' : ''}.json`), `${JSON.stringify({ site, variant, commit, dirty, angles: a, ...check }, null, 1)}\n`);
  }
}
