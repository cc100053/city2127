// P3 alignment kit for the 2027 scene team (pivot, 2026-12-05): a top-down base map of the 2127 city with every rotation lot, the
// hero camera and the 2027 sites already wired, plus the lot coordinates as JSON and CSV in both frames.
//   npm run dev -- --port 5180   (then)   node --experimental-strip-types scripts/alignmentMap.mjs <out dir>
// Frames: three.js world (x east, y up, z south) and the odaiba-masterplan / Blender frame the 2027 GLBs are built in
// (X east, Y north, Z up; Fuji TV control point = 0): X = x, Y = −z. A 2027 GLB with world positions in its vertices loads at identity.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './capture.mjs';
import { AUTHORED_LOTS, LOTS, LOT_MOVE_OF } from '../src/layout.ts';
import { LOT_MOVES } from '../src/lotPlacement.ts';
import { HERO_POSITION, HERO_TARGET } from '../src/heroCamera.ts';

const out = process.argv[2];
if (!out) throw new Error('usage: node --experimental-strip-types scripts/alignmentMap.mjs <out dir>');
mkdirSync(out, { recursive: true });

/** Rotation lot id → the question and options it carries (EXHIBITION_SPEC rotation matrix; the retired farm lot is left out). */
const LOT_QUESTION = {
  'east-bay-station': 'Q01 A/B/C', 'q02-west-sea': 'Q02-A', 'q02-bay-flower': 'Q02-B', 'q02-fusion-south': 'Q02-C',
  'drawer-housing': 'Q03 A/B/C', 'west-homes': 'Q04 A/B/C', 'ne-park': 'Q05 A/B/C', 'q06-land-refuge': 'Q06-A',
  'q06-floating-civic': 'Q06-B', 'storm-island': 'Q06-C', 'pod-tower': 'Q07 A/B/C', 'south-cycle': 'Q08 A/B/C', 'q09-event': 'Q09 A/B/C',
};
const r1 = v => Math.round(v * 10) / 10;
const lots = Object.entries(LOT_QUESTION).map(([id, question]) => {
  const lot = LOTS[id], move = LOT_MOVE_OF[id];
  return { id, question, sea: lot.sea, radius_m: r1(lot.size / 2), three: { x: r1(lot.x), z: r1(lot.z) }, masterplan: { X: r1(lot.x), Y: r1(-lot.z) },
    yaw_deg: move ? r1(LOT_MOVES[move].yaw * 180 / Math.PI) : 0, authored: { x: AUTHORED_LOTS[id].x, z: AUTHORED_LOTS[id].z } };
});
const hero = { position: HERO_POSITION, target: HERO_TARGET, fov_deg: 42, aspect: '16:9' };
writeFileSync(join(out, 'lots.json'), JSON.stringify({ frames: 'three.js (x east, y up, z south); masterplan X = x, Y = -z (Z up)', hero, lots }, null, 2));
writeFileSync(join(out, 'lots.csv'), ['id,question,sea,radius_m,x,z,masterplan_X,masterplan_Y,yaw_deg',
  ...lots.map(l => [l.id, l.question, l.sea, l.radius_m, l.three.x, l.three.z, l.masterplan.X, l.masterplan.Y, l.yaw_deg].join(','))].join('\n') + '\n');

// Map extent (three.js metres) and a near-orthographic camera straight above it, north up.
const X0 = -900, X1 = 950, Z0 = -700, Z1 = 620, W = 2560, H = 1440, ALT = 4000;
const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, halfH = Math.max((Z1 - Z0) / 2, (X1 - X0) / 2 * H / W);
const fov = 2 * Math.atan(halfH / ALT) * 180 / Math.PI;
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', e => console.log('pageerror:', e.message));
await page.goto('http://127.0.0.1:5180/?rotation&nopanel&venue&hour=12&jump=Q01:A,Q02:A,Q03:A,Q04:A,Q05:A,Q06:A,Q07:A,Q08:A,Q09:A');
await page.waitForFunction(() => typeof window.cityTimeJump === 'function', null, { timeout: 120000 });
// Everything 2127, then the 2027 sites shown too (they are what the 2027 team's work joins).
await page.evaluate(() => window.cityTimeJump(5000, 0));
await page.waitForTimeout(25000);
// A plan, not a view: no fog, and the sky ring (250 m up) would hide the ground it circles.
await page.evaluate(([p, t, fov]) => {
  const scene = window.cityScene;
  // The city's loop sets the fog every frame (removing it stops the loop), so its density is pinned at 0.
  if (scene.fog) Object.defineProperty(scene.fog, 'density', { get: () => 0, set() {} });
  for (const root of scene.children) if (/^sky-ring|^regional-air|^air-|^floaters$/.test(root.name)) root.visible = false;
  window.cityPose(p, t, fov, 50, [0, 0, -1]);
}, [[cx, ALT, cz], [cx, 0, cz], fov]);
await page.waitForTimeout(3000);
await page.evaluate(({ lots, hero, X0, X1, Z0, Z1 }) => {
  const canvas = document.querySelector('canvas');
  for (const el of document.body.children) if (!el.contains(canvas)) el.style.visibility = 'hidden';
  const scene = window.cityScene, camera = window.cityCamera;
  for (const name of ['z27-teleport', 'z27-daiba-station', 'z27-marine-park', 'z27-arena']) { const r = scene.getObjectByName(name); if (r) { r.visible = true; r.scale.y = 1; } }
  camera.updateMatrixWorld(true);
  const v = camera.position.clone();
  const px = (x, z) => { v.set(x, 0, z).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  const svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style="position:fixed;inset:0;z-index:99;font:600 15px system-ui,sans-serif">'];
  const text = (x, y, s, fill = '#fff', anchor = 'start', size = 15) => svg.push(`<text x="${x}" y="${y}" fill="${fill}" text-anchor="${anchor}" font-size="${size}" stroke="#000" stroke-width="3" paint-order="stroke">${s}</text>`);
  // 100 m grid, labelled every 200 m in both frames.
  for (let x = Math.ceil(X0 / 100) * 100; x <= X1; x += 100) { const [a, b] = [px(x, Z0), px(x, Z1)]; svg.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-opacity="${x % 200 ? .15 : .35}"/>`); if (!(x % 200)) text(a[0] + 3, innerHeight - 8, `x ${x}`, '#ffe9a8', 'start', 13); }
  for (let z = Math.ceil(Z0 / 100) * 100; z <= Z1; z += 100) { const [a, b] = [px(X0, z), px(X1, z)]; svg.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#fff" stroke-opacity="${z % 200 ? .15 : .35}"/>`); if (!(z % 200)) text(6, a[1] - 3, `z ${z} / Y ${-z}`, '#ffe9a8', 'start', 13); }
  // Fuji TV control point and the axes.
  const [ox, oy] = px(0, 0);
  svg.push(`<circle cx="${ox}" cy="${oy}" r="7" fill="#ff4d4d" stroke="#000"/>`); text(ox + 10, oy - 8, 'Fuji TV (0, 0)', '#ff9d9d');
  const [ax, ay] = px(120, 0), [nx, ny] = px(0, -120);
  svg.push(`<line x1="${ox}" y1="${oy}" x2="${ax}" y2="${ay}" stroke="#ff4d4d" stroke-width="3"/><line x1="${ox}" y1="${oy}" x2="${nx}" y2="${ny}" stroke="#4dff88" stroke-width="3"/>`);
  text(ax + 4, ay + 5, '+x = +X east', '#ff9d9d'); text(nx + 6, ny, 'north: −z = +Y', '#9dffbb');
  // Hero camera and its view centre.
  const [hx, hy] = px(hero.position[0], hero.position[2]), [tx, ty] = px(hero.target[0], hero.target[2]);
  svg.push(`<line x1="${hx}" y1="${hy}" x2="${tx}" y2="${ty}" stroke="#7fd3ff" stroke-width="3" stroke-dasharray="10 6"/><circle cx="${hx}" cy="${hy}" r="9" fill="#7fd3ff" stroke="#000"/>`);
  for (const side of [-1, 1]) { const dx = hero.target[0] - hero.position[0], dz = hero.target[2] - hero.position[2], a = Math.atan2(dz, dx) + side * Math.atan(Math.tan(21 * Math.PI / 180) * 16 / 9), [fx, fy] = px(hero.position[0] + Math.cos(a) * 1400, hero.position[2] + Math.sin(a) * 1400); svg.push(`<line x1="${hx}" y1="${hy}" x2="${fx}" y2="${fy}" stroke="#7fd3ff" stroke-opacity=".6" stroke-width="2"/>`); }
  text(hx + 12, hy + 22, `HERO camera (${hero.position.join(', ')}) → (${hero.target.join(', ')}), fov 42°`, '#bfe9ff');
  // Lots.
  for (const lot of lots) {
    const [lx, ly] = px(lot.three.x, lot.three.z), [ex] = px(lot.three.x + lot.radius_m, lot.three.z), r = Math.abs(ex - lx);
    svg.push(`<circle cx="${lx}" cy="${ly}" r="${r}" fill="${lot.sea ? '#3fa9ff' : '#ffb03f'}" fill-opacity=".18" stroke="${lot.sea ? '#7fc8ff' : '#ffc46b'}" stroke-width="3"/>`);
    text(lx, ly - 4, lot.question, '#fff', 'middle', 17);
    text(lx, ly + 16, `(${lot.three.x}, ${lot.three.z}) · MP (${lot.masterplan.X}, ${lot.masterplan.Y}) · r ${lot.radius_m}`, '#ffe9a8', 'middle', 12);
  }
  // Scale bar.
  const [s0x, s0y] = px(X1 - 260, Z1 - 40), [s1x] = px(X1 - 60, Z1 - 40);
  svg.push(`<rect x="${s0x - 10}" y="${s0y - 34}" width="${s1x - s0x + 20}" height="46" fill="#000" fill-opacity=".5"/><line x1="${s0x}" y1="${s0y}" x2="${s1x}" y2="${s0y}" stroke="#fff" stroke-width="5"/>`);
  text((s0x + s1x) / 2, s0y - 10, '200 m', '#fff', 'middle', 16);
  text(16, 30, 'Odaiba 2127 · rotation lots (orange land, blue sea) · three.js (x, z) and masterplan MP (X, Y = −z) · metres', '#fff', 'start', 20);
  document.body.insertAdjacentHTML('beforeend', svg.join('') + '</svg>');
}, { lots, hero, X0, X1, Z0, Z1 });
await page.waitForTimeout(800);
await page.screenshot({ path: join(out, 'basemap.png') });
await browser.close();
console.log(`${out}: basemap.png, lots.json, lots.csv (fov ${fov.toFixed(2)}°)`);
