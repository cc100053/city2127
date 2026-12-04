// Road audit A2 (2026-12-04): the city in SECTOR m squares, two fixed views per sector that carries road, and one labelled contact sheet.
// With a Vite DEV server up:  node --experimental-strip-types scripts/roadSweep.ts [cityUrl]   (default $CITY2127_URL or http://127.0.0.1:5173/)
// Reads ~/city2127-evidence/road-audit/road-geometry.json (scripts/roadAudit.ts writes it; read fresh when absent), renders into
// ~/city2127-evidence/road-audit/sweep/, and publishes artifacts/road-audit/contact-sheet.jpg plus sectors.json (ids, centres, poses).
// Views, the same for every sector: `top` straight down from 200 m, north up, 42° lens, near plane 170 m (only the 30 m above the
// ground shows, so decks, the ring and tower tops do not hide the streets); `street` 3 m above the road point nearest the sector centre,
// looking north and 10° down, 60° lens.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, newCityPage } from './capture.mjs';
import { evidenceDir } from './evidence.mjs';
import { index, type Mesh } from './roadAuditCore.ts';
import { AUDIT_QUERY, readScene } from './roadAudit.ts';

export const SECTOR = 150;
/** Sectors with less road surface than this (m², 4 m lattice) are left out. */
const MIN_ROAD = 200;

/** Sector id: row letter from the north (z −450 → A), column number from the west (x −600 → 1). */
export const sectorId = (col: number, row: number) => `${String.fromCharCode(65 + row)}${col + 1}`;
const X0 = -600, Z0 = -450;

/** Sectors with road, each with its centre and the road point (y included) nearest that centre. */
export function sectors(meshes: Mesh[]) {
  const s = index(meshes.filter(m => m.kind === 'surface')), cells = new Map<string, { col: number; row: number; area: number; anchor: number[]; best: number; road: boolean }>();
  for (const i of s.list) for (let x = Math.ceil(i.minX / 4) * 4; x <= i.maxX; x += 4) for (let z = Math.ceil(i.minZ / 4) * 4; z <= i.maxZ; z += 4) {
    const y = s.heightOn(i.id, x, z); if (y === null) continue;
    const col = Math.floor((x - X0) / SECTOR), row = Math.floor((z - Z0) / SECTOR), id = sectorId(col, row);
    const c = cells.get(id) ?? { col, row, area: 0, anchor: [], best: Infinity, road: false };
    c.area += 16;
    const cx = X0 + (col + .5) * SECTOR, cz = Z0 + (row + .5) * SECTOR, d = Math.hypot(x - cx, z - cz), road = i.mesh.material === 'road';
    // Carriageway beats footway; then the nearest point to the centre.
    if ((road && !c.road) || (road === c.road && d < c.best)) { c.best = d; c.anchor = [x, y, z]; c.road = road; }
    cells.set(id, c);
  }
  return [...cells.entries()].filter(([, c]) => c.area >= MIN_ROAD).sort(([, a], [, b]) => a.row - b.row || a.col - b.col).map(([id, c]) => {
    const centre = [X0 + (c.col + .5) * SECTOR, Z0 + (c.row + .5) * SECTOR], [ax, ay, az] = c.anchor, eye = ay + 3;
    return {
      id, centre, roadArea: c.area,
      top: { position: [centre[0], 200, centre[1]], target: [centre[0], 0, centre[1]], fov: 42, near: 170, up: [0, 0, -1] },
      street: { position: [ax, eye, az], target: [ax, eye - 40 * Math.tan(10 * Math.PI / 180), az - 40], fov: 60, near: .5, up: [0, 1, 0] },
    };
  });
}

const isMain = process.argv[1]?.endsWith('roadSweep.ts');
if (isMain) {
  const city = process.argv.slice(2).find(a => !a.startsWith('--')) ?? process.env.CITY2127_URL ?? 'http://127.0.0.1:5173/';
  const geometry = join(evidenceDir('road-audit'), 'road-geometry.json');
  const meshes: Mesh[] = existsSync(geometry) ? JSON.parse(readFileSync(geometry, 'utf8')).meshes : (await readScene(city)).meshes;
  const list = sectors(meshes), out = evidenceDir('road-audit', 'sweep'), browser = await launchBrowser(), errors: string[] = [];
  console.log(`${list.length} sectors of ${SECTOR} m with road`);
  try {
    const page = await newCityPage(browser, { width: 960, height: 540 }, errors);
    await page.goto(new URL(AUDIT_QUERY, city).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('canvas')?.dataset.fps, null, { timeout: 120000 });
    await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
    await page.waitForTimeout(5000);
    for (const sector of list) for (const view of ['top', 'street'] as const) {
      const pose = sector[view];
      await page.evaluate(p => (window as unknown as { cityPose: (...a: unknown[]) => void }).cityPose(p.position, p.target, p.fov, p.near, p.up), pose);
      await page.waitForTimeout(1500); // a shadow redraw and the lot fades at the new pose
      await page.screenshot({ path: join(out, `${sector.id}-${view}.jpg`), type: 'jpeg', quality: 85 });
    }
    // Contact sheet: four sectors a row, each its id and centre over the top and street views.
    const cell = (s: (typeof list)[number]) => `<figure><figcaption><b>${s.id}</b> centre (${s.centre[0]}, ${s.centre[1]}) · road ≈${s.roadArea} m²</figcaption><div class="pair"><img src="file://${out}/${s.id}-top.jpg"><img src="file://${out}/${s.id}-street.jpg"></div></figure>`;
    const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;background:#f2f3f1;font:14px/1.3 "IBM Plex Mono",ui-monospace,monospace;color:#1f2a2c}
h1{font:600 20px system-ui;margin:0 0 4px}p{margin:0 0 12px;color:#55615f}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
figure{margin:0;background:#fff;border:1px solid #d5dbd9;border-radius:6px;padding:6px}figcaption{margin:0 0 4px;font-size:13px}b{font-size:15px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:4px}img{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;border-radius:3px}</style>
<h1>Road audit sector sweep</h1><p>${list.length} sectors × ${SECTOR} m with road (≥ ${MIN_ROAD} m²) · rows A… from z ${Z0} southward, columns 1… from x ${X0} eastward · left: top-down (north up, 0–30 m slice), right: street level (3 m, facing north) · ${AUDIT_QUERY} · ${execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()}</p>
<div class="grid">${list.map(cell).join('')}</div>`;
    writeFileSync(join(out, 'contact-sheet.html'), html);
    const sheet = await browser.newPage({ viewport: { width: 2400, height: 1000 }, deviceScaleFactor: 1 });
    await sheet.goto(`file://${out}/contact-sheet.html`); await sheet.waitForLoadState('load');
    await sheet.screenshot({ path: join(out, 'contact-sheet.png'), fullPage: true });
  } finally { await browser.close(); }
  writeFileSync('artifacts/road-audit/sectors.json', `${JSON.stringify({ sector: SECTOR, minRoad: MIN_ROAD, scene: AUDIT_QUERY, sectors: list }, null, 1)}\n`);
  execFileSync('node', ['scripts/publish-evidence.mjs', 'road-audit', join(out, 'contact-sheet.png')], { stdio: 'inherit' });
  if (errors.length) console.log('page errors:', errors);
}
