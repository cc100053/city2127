// Rehearsal rig: one big screen page, one iPad page (hand mode, DEV synthetic hand), the staff console polled as the honest
// state. Every cell writes a timeline (jsonl), screenshots and a verdict to evidence/<cell>/.
// DEV-ONLY, a scratch database: see README.md here. Uses an existing Playwright installation (CITY2127_PLAYWRIGHT_PATH, as
// survey/tests/handGuest.browser.mjs) and the installed Chrome (CITY2127_CHROME_PATH).
import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

if (!process.env.CITY2127_PLAYWRIGHT_PATH) throw new Error('Set CITY2127_PLAYWRIGHT_PATH to the installed Playwright index.mjs');
const { chromium } = await import(pathToFileURL(process.env.CITY2127_PLAYWRIGHT_PATH).href);
/** Evidence root (outside Git): cells/, coverage.json, survey.pid. */
export const ROOT = process.env.REHEARSAL_DIR ?? join(process.env.CITY2127_EVIDENCE_ROOT ?? join(homedir(), 'city2127-evidence'), 'rehearsal');
export const EV = join(ROOT, 'cells');
export const REPO = fileURLToPath(new URL('../..', import.meta.url));
export const SURVEY = 'http://127.0.0.1:8787', CITY = 'http://127.0.0.1:5173';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const CHROME = process.env.CITY2127_CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

let token;
export async function consoleApi(path, body) {
  if (!token) token = (await (await fetch(`${SURVEY}/api/console/sign-in`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pin: '2127' }) })).json()).data.token;
  const r = await fetch(`${SURVEY}/api/console/${path}`, body ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-console-token': token }, body: JSON.stringify(body) } : { headers: { 'x-console-token': token } });
  const j = await r.json();
  if (r.status === 403) { token = undefined; return consoleApi(path, body); }
  return j;
}
export const state = async () => { try { return (await consoleApi('state')).data; } catch (e) { return { down: String(e) }; } };
export async function tour(body) {
  const r = await fetch(`${SURVEY}/api/tour`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}

export async function launch() {
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  return browser;
}

/** The big screen: boots once (≈80 s headless), errors collected. */
export async function openScreen(browser, rig) {
  const ctx = rig.screenCtx ??= await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = rig.screen = await ctx.newPage();
  rig.screenErrors = [];
  page.on('pageerror', e => rig.screenErrors.push(`[pageerror] ${e.message}`.slice(0, 300)));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource|ERR_CONNECTION_REFUSED/.test(m.text())) rig.screenErrors.push(`[console.error] ${m.text()}`.slice(0, 300)); });
  const t0 = Date.now();
  await page.goto(`${CITY}/opening/?screen&timejump&quality=low`);
  await bootScreen(rig, t0);
}
export async function bootScreen(rig, t0 = Date.now()) {
  for (let i = 0; i < 300; i++) {
    if (await rig.screen.evaluate(() => document.querySelector('#veil')?.classList.contains('gone')).catch(() => false)) break;
    await sleep(1000);
  }
  rig.screenBootS = (Date.now() - t0) / 1000;
  return rig.screenBootS;
}

/** The iPad: hand mode with the DEV synthetic hand, its own context (so it can go offline alone). */
export async function openIpad(browser, rig, query = '') {
  const ctx = rig.ipadCtx ??= await browser.newContext({ viewport: { width: 1180, height: 820 } });
  const page = rig.ipad ??= await ctx.newPage();
  rig.ipadErrors = [];
  if (!rig.ipadHooked) { rig.ipadHooked = true; page.on('pageerror', e => rig.ipadErrors.push(`[pageerror] ${e.message}`.slice(0, 300))); }
  await page.goto(`${SURVEY}/guest?hand&dev-hand${query}`);
  await page.waitForFunction(() => '__handDev' in window, null, { timeout: 30_000 });
}

export function ipadKit(rig) {
  const page = () => rig.ipad;
  const ev = (fn, arg) => page().evaluate(fn, arg);
  const k = {
    hold: (p, pose = 'palm') => ev(([x, y, pose]) => window.__handDev.hold(x, y, { pose }), [p.x, p.y, pose]),
    release: () => ev(() => window.__handDev.release()),
    hs: () => ev(() => window.__handDev.state()),
    holo: async () => (await k.hs()).holo ?? {},
    screen: () => ev(() => document.querySelector('#app')?.dataset.screen),
    fromStage: (x, y) => ev(([x, y]) => window.__handDev.fromStage(x, y), [x, y]),
    center: sel => ev(s => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel),
    async grabAt(p) { await k.hold(p, 'palm'); await sleep(400); await k.hold(p, 'rest'); await sleep(250); await k.hold(p, 'palm'); },
    async waitFor(check, what, timeout = 8000) {
      for (const end = Date.now() + timeout; Date.now() < end; await sleep(100)) { try { if (await check()) return true; } catch { /* page busy */ } }
      throw new Error(`timed out waiting for ${what}`);
    },
    /** 住民登録: open palm on the ring until the scan is ready, then close the hand. */
    async register() {
      await k.waitFor(async () => (await k.holo()).page === 'register' && (await k.holo()).phase === 'idle', 'register idle', 20_000);
      const ring = await k.fromStage(320, 410);
      await k.hold(ring, 'palm');
      await k.waitFor(async () => (await k.holo()).phase === 'ready', 'scan ready', 15_000);
      await k.hold(ring, 'rest'); await sleep(200);
      await k.waitFor(async () => (await k.holo()).phase === 'registered' || (await k.screen()) === 'question', 'registered', 4000);
      await k.hold(ring, 'palm'); await sleep(300); await k.release();
      await k.waitFor(async () => (await k.screen()) === 'question' && (await k.holo()).page === 'question', 'first question', 10_000);
    },
    /** One question: grab card `i` (0 A, 1 B, 2 C; a function of the question id picks it). Returns question id + option. */
    async answer(i) {
      const before = await ev(() => document.querySelector('#app h1')?.textContent ?? '');
      const qid = await ev(() => document.querySelector('.guest-choice input')?.dataset.questionId);
      if (typeof i === 'function') i = i(qid);
      await k.waitFor(async () => (await k.holo()).locked === false, 'read lock end', 4000);
      const p = await k.center(`.p2-card[data-i="${i}"]`);
      await k.grabAt(p);
      await k.waitFor(async () => (await k.screen()) === 'review' || (await ev(() => document.querySelector('#app h1')?.textContent ?? '')) !== before, 'next question', 6000);
      await k.release();
      return qid + 'ABC'[i];
    },
    async send() {
      await k.waitFor(async () => (await k.screen()) === 'review' && (await k.holo()).page === 'review', 'review', 8000);
      await k.waitFor(async () => (await k.holo()).locked === false, 'review built', 8000);
      const at = await k.center('.hx-submit');
      await k.hold(at, 'palm'); await sleep(300); await k.hold(at, 'rest');
      await k.waitFor(async () => (await k.holo()).sending === true || (await k.holo()).page === 'lookup', 'send lock', 5000);
      await k.hold(at, 'palm'); await k.release();
      await k.waitFor(async () => (await k.holo()).page === 'lookup', 'look-up', 15_000);
    },
    /** A real synthetic grab at the gate (palm in the middle, then a fist). */
    async gateGrab() {
      const mid = { x: 590, y: 410 };
      await k.hold(mid, 'palm'); await sleep(500); await k.hold(mid, 'rest'); await sleep(900); await k.hold(mid, 'palm');
    },
    palm: () => k.hold({ x: 590, y: 410 }, 'palm'),
    async gatePan(x) { await k.hold({ x: 590 + x * 450, y: 410 }, 'palm'); },
  };
  return k;
}

/** One cell: a folder, a timeline poller (console state + iPad hand state every second), screenshots, a verdict. */
export function cell(name, rig) {
  const dir = join(EV, name); mkdirSync(dir, { recursive: true });
  const line = obj => appendFileSync(join(dir, 'timeline.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...obj }) + '\n');
  let polling = true;
  const t0 = Date.now();
  (async () => {
    while (polling) {
      const s = await state();
      let hand; try { hand = await rig.ipad?.evaluate(() => window.__handDev?.state()); } catch { hand = 'n/a'; }
      line({ t: Math.round((Date.now() - t0) / 100) / 10, stage: s.stage, subject: s.subject ? s.subject.slice(0, 8) : null, journey: s.journey && { phase: s.journey.phase, endIn: s.journey.endIn, leaveIn: s.journey.leaveIn }, guest: s.guest, fps: s.screen?.fps, hand: hand && typeof hand === 'object' ? { screen: hand.screen, page: hand.holo?.page, gate: hand.holo?.gate } : hand });
      await sleep(1000);
    }
  })();
  let n = 0;
  return {
    dir, t: () => (Date.now() - t0) / 1000,
    log: (msg) => { console.log(`[${name} ${((Date.now() - t0) / 1000).toFixed(1)}s] ${msg}`); line({ note: msg }); },
    async shot(label, which = 'both') {
      n++;
      const tag = String(n).padStart(2, '0') + '-' + label;
      if (which !== 'ipad' && rig.screen) await rig.screen.screenshot({ path: join(dir, tag + '-screen.png') }).catch(() => {});
      if (which !== 'screen' && rig.ipad) await rig.ipad.screenshot({ path: join(dir, tag + '-ipad.png') }).catch(() => {});
    },
    done(verdict) { polling = false; writeFileSync(join(dir, 'verdict.json'), JSON.stringify({ name, seconds: (Date.now() - t0) / 1000, ...verdict }, null, 2)); console.log(`[${name}] ${verdict.pass ? 'PASS' : 'FAIL'} ${verdict.notes ?? ''}`); },
  };
}

/** Clean between guests: stage city, nobody on, iPad on welcome/register, no journey. */
export async function waitClean(rig, timeoutS = 240) {
  const k = ipadKit(rig);
  for (const end = Date.now() + timeoutS * 1000; Date.now() < end; await sleep(1000)) {
    const s = await state();
    const screen = await k.screen().catch(() => '?');
    if (s.stage === 'city' && !s.subject && !s.journey && (screen === 'welcome')) return { ok: true, s };
  }
  return { ok: false, s: await state(), screen: await k.screen().catch(() => '?') };
}
/** Seconds until the journey ends (console). */
export async function endIn() { const s = await state(); return s.journey?.endIn ?? null; }
