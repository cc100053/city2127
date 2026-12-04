// Road audit A3 pin store (2026-12-04): artifacts/road-audit/pins.json, its export pins.md and the pin screenshots in pins/.
// The DEV pin tool (src/devPins.ts) saves through the Vite middleware in vite.config.ts, which calls this module. One pin = one small task.
//   node scripts/roadPins.mjs resolve <number> <commit-or-branch>   mark a pin fixed (it stops rendering by default) and re-export
//   node scripts/roadPins.mjs reopen <number>                       clear that mark
//   node scripts/roadPins.mjs export                                rewrite pins.md from pins.json
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PIN_DIR = 'artifacts/road-audit';

export function readPins(dir = PIN_DIR) {
  const file = join(dir, 'pins.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { pins: [] };
}

export function pinsMarkdown({ pins }) {
  const esc = t => String(t ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const at = p => `${p.point.map(v => v.toFixed(1)).join(', ')}`;
  return ['# Road audit pins', '', `${pins.filter(p => !p.resolved).length} open, ${pins.filter(p => p.resolved).length} resolved. One pin = one small task. Resolve with \`node scripts/roadPins.mjs resolve <n> <commit-or-branch>\`.`, '',
    '| # | x, y, z | note | screenshot | status |', '|---|---|---|---|---|',
    ...pins.map(p => `| ${p.number} | ${at(p)} | ${esc(p.note)} | [${p.screenshot}](${p.screenshot.replace(`${PIN_DIR}/`, '')}) | ${p.resolved ? `resolved: ${esc(p.resolved.fix)} (${p.resolved.at.slice(0, 10)})` : 'open'} |`), ''].join('\n');
}

function save(store, dir) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'pins.json'), `${JSON.stringify(store, null, 1)}\n`);
  writeFileSync(join(dir, 'pins.md'), pinsMarkdown(store));
  return store;
}

const vec = (v, n = 3) => Array.isArray(v) && v.length === n && v.every(Number.isFinite) ? v.map(x => +x.toFixed(3)) : null;

/** A new pin from the page: numbered after the highest so far, screenshot (JPEG data URL) saved as pins/pin-NNN.jpg. */
export function addPin(body, dir = PIN_DIR) {
  const point = vec(body.point), position = vec(body.camera?.position), direction = vec(body.camera?.direction);
  if (!point || !position || !direction) throw new Error('pin needs point, camera.position and camera.direction');
  const store = readPins(dir), number = store.pins.reduce((n, p) => Math.max(n, p.number), 0) + 1;
  const screenshot = `${PIN_DIR}/pins/pin-${String(number).padStart(3, '0')}.jpg`;
  const jpeg = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(body.image ?? '');
  if (jpeg) { mkdirSync(join(dir, 'pins'), { recursive: true }); writeFileSync(join(dir, 'pins', `pin-${String(number).padStart(3, '0')}.jpg`), Buffer.from(jpeg[1], 'base64')); }
  const pin = { number, point, camera: { position, direction }, screenshot, note: '', url: String(body.url ?? ''), createdAt: new Date().toISOString(), resolved: null };
  store.pins.push(pin); save(store, dir);
  return pin;
}

function update(dir, number, change) {
  const store = readPins(dir), pin = store.pins.find(p => p.number === Number(number));
  if (!pin) throw new Error(`no pin ${number}`);
  change(pin); save(store, dir);
  return pin;
}
export const setNote = (number, note, dir = PIN_DIR) => update(dir, number, p => { p.note = String(note).slice(0, 300); });
export const resolvePin = (number, fix, dir = PIN_DIR) => update(dir, number, p => { if (!fix) throw new Error('resolve needs a commit or branch'); p.resolved = { fix: String(fix), at: new Date().toISOString() }; });
export const reopenPin = (number, dir = PIN_DIR) => update(dir, number, p => { p.resolved = null; });

/** Vite dev middleware: GET pins, POST a pin, POST a note. Writes only inside PIN_DIR. */
export function pinMiddleware(dir = PIN_DIR) {
  return (req, res, next) => {
    if (!req.url?.startsWith('/__road-audit/pins')) return next();
    const reply = (code, data) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(data)); };
    if (req.method === 'GET') return reply(200, readPins(dir));
    let raw = '';
    req.on('data', chunk => { raw += chunk; if (raw.length > 8e6) req.destroy(); });
    req.on('end', () => {
      try {
        const body = JSON.parse(raw || '{}');
        if (req.url === '/__road-audit/pins/note') return reply(200, setNote(body.number, body.note ?? '', dir));
        if (req.url === '/__road-audit/pins') return reply(200, addPin(body, dir));
        reply(404, { error: 'unknown pin route' });
      } catch (error) { reply(400, { error: error.message }); }
    });
  };
}

const isMain = import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain && process.argv[2] === '--self-test') {
  const dir = mkdtempSync(join(tmpdir(), 'pins-'));
  const body = { point: [1, 0, 2], camera: { position: [0, 10, 20], direction: [0, -.4, -.9] }, image: 'data:image/jpeg;base64,/9j/', url: '?rotation' };
  assert.equal(addPin(body, dir).number, 1);
  assert.equal(addPin(body, dir).number, 2);
  assert.ok(existsSync(join(dir, 'pins', 'pin-002.jpg')));
  setNote(2, 'kerb | step', dir); resolvePin(1, 'claude/fix-kerb', dir);
  const md = readFileSync(join(dir, 'pins.md'), 'utf8');
  assert.match(md, /\| 1 \| 1\.0, 0\.0, 2\.0 \| {2}\| \[artifacts\/road-audit\/pins\/pin-001\.jpg\]\(pins\/pin-001\.jpg\) \| resolved: claude\/fix-kerb/);
  assert.match(md, /\| 2 \| .* \| kerb \\\| step \| .* \| open \|/);
  assert.equal(reopenPin(1, dir).resolved, null);
  assert.throws(() => addPin({ point: [1, 2] }, dir));
  assert.throws(() => resolvePin(9, 'x', dir));
  console.log('road pins self-test PASS');
} else if (isMain) {
  const [command, number, fix] = process.argv.slice(2);
  if (command === 'resolve') console.log(resolvePin(number, fix));
  else if (command === 'reopen') console.log(reopenPin(number));
  else if (command === 'export') { save(readPins(), PIN_DIR); console.log(`${PIN_DIR}/pins.md`); }
  else { console.error('usage: node scripts/roadPins.mjs resolve <n> <commit-or-branch> | reopen <n> | export | --self-test'); process.exit(1); }
}
