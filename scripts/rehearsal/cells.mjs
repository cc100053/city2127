// The rehearsal matrix cells. Each returns { pass, notes, ... }.
import { sleep, SURVEY, ROOT, REPO } from './rig.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { spawn, execSync } from 'node:child_process';

// Coverage: each question's next option in turn, so 27 options come round over the runs (kept across processes).
const COV = `${ROOT}/coverage.json`;
const cov = existsSync(COV) ? JSON.parse(readFileSync(COV, 'utf8')) : {};
export const rotate = qid => { const n = cov[qid] ?? 0; return n % 3; };
const record = answered => { for (const a of answered) { const q = a.slice(0, 3); cov[q] = (cov[q] ?? 0) + 1; (cov.seen ??= []).includes(a) || cov.seen.push(a); } writeFileSync(COV, JSON.stringify(cov, null, 1)); };

/** Seconds the gate stood open, from the polled timeline (first waiting → first not waiting after it). */
function gateFromTimeline(dir) {
  let open = null;
  for (const l of readFileSync(`${dir}/timeline.jsonl`, 'utf8').trim().split('\n')) {
    const d = JSON.parse(l), w = d.journey?.phase?.waiting;
    if (w === true && open === null) open = d.t;
    if (open !== null && w !== true && d.t !== undefined) return d.t - open;
  }
  return NaN;
}
const phase = async x => (await x.state()).journey?.phase ?? null;
async function untilStop(x, stop, arrived = true, timeout = 120_000) {
  return x.k.waitFor(async () => { const p = await phase(x); return p?.phase === 'tour' && (p.stop > stop || p.stop === stop && (!arrived || p.arrived)) || p?.phase === 'ending'; }, `stop ${stop + 1}`, timeout);
}
async function untilPhase(x, name, timeout = 200_000) { return x.k.waitFor(async () => (await phase(x))?.phase === name, name, timeout); }

/** Answer four on the iPad. */
async function answerFour(x, picks) {
  const answered = [];
  for (let i = 0; i < 4; i++) answered.push(await x.k.answer(Array.isArray(picks) ? picks[i] : picks));
  x.c.log(`answered ${answered.join(' ')}`);
  return answered;
}

/** One guest end to end. `picks`: 4 card indices or a function of the question id; `tourMode`: 'idle' | 'next';
 *  `gate`: 'idle' | 'grab' | 'early' | 'twice' | 'pan'; `during(stage)`: a hook at 'ride', 'stop1', 'gate'. */
export async function journey(x, { picks = rotate, tourMode = 'idle', gate = 'idle', during = async () => {} } = {}) {
  const { k, c, state, tour } = x;
  await c.shot('idle');
  await k.register(); c.log('registered');
  await c.shot('question1');
  const answered = await answerFour(x, picks);
  await k.send(); c.log('sent');
  const subject = (await state()).subject;
  record(answered);
  await sleep(9000); await c.shot('ride');
  await during('ride');
  let seen = 0;
  for (let i = 0; i < 4; i++) {
    await untilStop(x, i, true, 120_000);
    const p = await phase(x);
    if (p?.phase !== 'tour') break;
    seen = Math.max(seen, p.stop + 1);
    if (p.stop > i) { c.log(`stop ${i + 1} passed while busy`); i = p.stop; }
    await sleep(1500); await c.shot(`stop${i + 1}`);
    if (i === 0) await during('stop1');
    if (tourMode === 'next') { await sleep(3000); await tour({ guestSessionId: subject, command: 'next' }); }
  }
  c.log(`stops seen ${seen}`);
  await untilPhase(x, 'ending', 60_000);
  if (gate === 'early') { await k.gateGrab(); c.log('grab during the fly-back'); }
  let gateOpen = null;
  await k.waitFor(async () => { const p = await phase(x); if (p?.waiting) gateOpen ??= c.t(); return p?.waiting === true || p?.phase !== 'ending'; }, 'gate open', 10_000).catch(() => c.log('gate never seen open'));
  gateOpen ??= c.t();
  if (gate === 'grab' || gate === 'twice' || gate === 'pan' || gate === 'linger' || gate === 'walk') await k.palm();
  await sleep(800); await c.shot('gate');
  await during('gate');
  if (gate === 'pan') { for (const p of [-1, -.5, 0, .5, 1, .5, 0]) { await k.gatePan(p); await sleep(1000); } await c.shot('gate-pan'); await k.gateGrab(); c.log('pan then grab'); }
  if (gate === 'grab' || gate === 'twice') { await sleep(3800); await k.gateGrab(); c.log('grab'); }
  if (gate === 'twice') { await sleep(700); await k.gateGrab(); c.log('grab again'); }
  if (gate === 'linger') {
    // rex 2026-12-11: no cap; the guest keeps a hand up and pans for 100 s, past the old 15 s cap and the 60 s no-hand rule.
    for (let s = 0; s < 100; s += 2) { await k.gatePan(Math.sin(s / 6)); await sleep(2000); if (s === 30 || s === 90) await c.shot(`gate-linger-${s}s`); }
    await k.gateGrab(); c.log('lingered 100 s, then grab');
  }
  if (gate === 'walk') { await sleep(2000); await k.release(); c.log('hand gone at the gate'); await sleep(30_000); await c.shot('gate-walked-30s'); }
  await k.waitFor(async () => (await phase(x))?.waiting !== true, 'gate released', 90_000);
  await k.release();
  await sleep(1200);
  const gateHeldS = gateFromTimeline(c.dir);
  c.log(`gate held ${gateHeldS.toFixed(1)}s`);
  await sleep(3000); await c.shot('wave-back');
  const clean = await x.waitClean(x.rig, 90);
  await sleep(2500); await c.shot('back-2027');
  return { answered, seen, gateHeldS, clean, subject };
}

const verdict = (j, extra = {}) => ({ pass: j.clean.ok && j.seen === 4 && (extra.pass ?? true), notes: `${j.answered.join(' ')}; stops ${j.seen}; gate ${j.gateHeldS.toFixed(1)}s; clean ${j.clean.ok}${extra.notes ? '; ' + extra.notes : ''}`, detail: j });

/** A walk-away before sending: the iPad must end the draft by itself and the screen go back to 2027. */
async function walkAway(x, answers) {
  const { k, c, state } = x;
  await k.register();
  for (let i = 0; i < answers; i++) await k.answer(rotate);
  await k.release();
  c.log(`walked away after ${answers} answers`); await c.shot('walked-away');
  const t0 = c.t();
  let warnAt = null;
  const clean = await (async () => {
    for (const end = Date.now() + 150_000; Date.now() < end; await sleep(1000)) {
      if (warnAt === null && await x.rig.ipad.evaluate(() => !!document.querySelector('.guest-notice--warn, .p2-warn.is-shown, [class*=warn]:not([hidden])')).catch(() => false)) { warnAt = c.t() - t0; await c.shot('warning'); }
      const s = await state();
      if (s.stage === 'city' && !s.subject && await k.screen() === 'welcome') return { ok: true, after: c.t() - t0 };
    }
    return { ok: false, s: await state() };
  })();
  await sleep(2000); await c.shot('after');
  return { pass: clean.ok && clean.after < 100, notes: `back to 2027 after ${clean.after?.toFixed(1)}s (warning ${warnAt?.toFixed(1)}s)`, clean };
}

async function surveyRestart(x) {
  const pid = Number(readFileSync(`${ROOT}/survey.pid`, 'utf8'));
  try { process.kill(pid, 'SIGTERM'); } catch { /* gone */ }
  await sleep(1500);
  const E = ROOT;
  const child = spawn(process.execPath, ['--experimental-strip-types', 'src/server/server.ts'], {
    cwd: `${REPO}survey`, detached: true, stdio: ['ignore', 'ignore', 'ignore'],
    env: { ...process.env, SURVEY_TIMEJUMP: '1', SURVEY_QUESTIONS: 'src/survey/questions.rotation.v1.json', SURVEY_DB_PATH: `${E}/db/survey.sqlite`, SURVEY_CONSOLE_PIN: '2127', SURVEY_DEV_HAND: '1' },
  });
  child.unref();
  writeFileSync(`${E}/survey.pid`, String(child.pid));
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`${SURVEY}/api/health`)).ok) return; } catch { /* starting */ } await sleep(200); }
  throw new Error('survey server did not come back');
}

export const cells = {
  // ---- happy paths and coverage ----
  async happyA(x) { return verdict(await journey(x, { picks: [0, 0, 0, 0], gate: 'grab' })); },
  async sameTwice(x) { return verdict(await journey(x, { picks: [0, 0, 0, 0], gate: 'grab' }), { notes: 'same answers as happyA' }); },
  async cov1(x) { return verdict(await journey(x, { gate: 'idle' })); },
  async cov2(x) { return verdict(await journey(x, { tourMode: 'next', gate: 'pan' })); },
  async cov3(x) { return verdict(await journey(x, { gate: 'grab' })); },
  async cov4(x) { return verdict(await journey(x, { gate: 'idle' })); },
  async cov5(x) { return verdict(await journey(x, { tourMode: 'next', gate: 'grab' })); },
  async cov6(x) { return verdict(await journey(x, { gate: 'idle' })); },
  async cov7(x) { return verdict(await journey(x, { gate: 'grab' })); },

  // ---- the gate ----
  async gateEarly(x) { return verdict(await journey(x, { gate: 'early' })); },
  async gateTwice(x) { return verdict(await journey(x, { gate: 'twice' })); },

  async gateLinger(x) { const j = await journey(x, { gate: 'linger' }); return verdict(j, { pass: j.gateHeldS > 100, notes: 'hand up for 100 s at the gate' }); },
  async gateWalk(x) { const j = await journey(x, { gate: 'walk' }); return verdict(j, { pass: j.gateHeldS > 58 && j.gateHeldS < 75, notes: 'hand gone at the gate: back after ~60 s' }); },
  // rex 2026-12-11: a hand in front of the camera for six minutes while answering is never cut off (the old 5-minute reservation).
  async answerLong(x) {
    const { k, c, state } = x;
    await k.register(); await k.answer(rotate);
    c.log('hand up on question 2 for 6 min');
    for (let s = 0; s < 360; s += 3) {
      await k.hold({ x: 590 + 120 * Math.sin(s / 10), y: 120 }, 'palm'); await sleep(3000);
      if (s % 60 === 0) { const st = await state(); c.log(`${s}s screen ${await k.screen()} stage ${st.stage} subject ${!!st.subject}`); }
      if (s === 330) await c.shot('after-5.5-min');
    }
    const still = await k.screen() === 'question' && !!(await state()).subject;
    c.log(`after 6 min: ${await k.screen()}`);
    await k.release();
    for (let i = 0; i < 3; i++) await k.answer(rotate);
    await k.send();
    const clean = await x.waitClean(x.rig, 400);
    return { pass: still && clean.ok, notes: `still answering after 6 min with a hand up: ${still}; journey clean ${clean.ok}` };
  },

  // ---- walk away ----
  async walkQ0(x) { return walkAway(x, 0); },
  async walkQ2(x) { return walkAway(x, 2); },
  async walkReview(x) { return walkAway(x, 4); },

  // ---- iPad off the network ----
  async ipadOfflineQ(x) {
    const { k, c, state } = x;
    await k.register(); await k.answer(rotate);
    await x.rig.ipadCtx.setOffline(true); c.log('iPad offline (question 2)'); await c.shot('offline');
    const t0 = c.t();
    await k.waitFor(async () => (await state()).stage === 'city' && !(await state()).subject, 'screen back to 2027', 130_000);
    const released = c.t() - t0; c.log(`screen released after ${released.toFixed(1)}s`); await c.shot('released');
    await sleep(3000);
    await x.rig.ipadCtx.setOffline(false); c.log('iPad online');
    const clean = await x.waitClean(x.rig, 30);
    await c.shot('online');
    return { pass: clean.ok && released < 110, notes: `screen released ${released.toFixed(1)}s after going offline; iPad clean ${clean.ok}`, clean };
  },
  async ipadOfflineTour(x) {
    return verdict(await journey(x, { during: async at => {
      if (at !== 'stop1') return;
      await x.rig.ipadCtx.setOffline(true); x.c.log('iPad offline at stop 1'); await sleep(20_000); await x.c.shot('offline-20s');
      await x.rig.ipadCtx.setOffline(false); x.c.log('iPad online');
    } }));
  },
  async ipadOfflineGate(x) {
    return verdict(await journey(x, { during: async at => {
      if (at !== 'gate') return;
      await x.rig.ipadCtx.setOffline(true); x.c.log('iPad offline at the gate'); await sleep(14_000); await x.c.shot('offline-gate');
      await x.rig.ipadCtx.setOffline(false); x.c.log('iPad online');
    } }));
  },

  // ---- iPad reload ----
  async ipadReloadQ(x) {
    const { k, c } = x;
    await k.register(); await k.answer(rotate); await k.answer(rotate);
    await x.rig.ipad.reload(); c.log('iPad reloaded at question 3');
    await x.rig.ipad.waitForFunction(() => '__handDev' in window, null, { timeout: 30_000 });
    await sleep(2500); await c.shot('after-reload');
    const screen = await k.screen();
    c.log(`after reload: ${screen}`);
    if (screen !== 'question') { const clean = await x.waitClean(x.rig, 120); return { pass: false, notes: `after reload on ${screen}, clean ${clean.ok}` }; }
    for (let i = 0; i < 2; i++) await k.answer(rotate);
    await k.send(); c.log('sent after reload');
    const clean = await x.waitClean(x.rig, 240);
    await c.shot('end');
    return { pass: clean.ok, notes: `draft kept over reload; journey ran; clean ${clean.ok}` };
  },
  async ipadReloadRide(x) { return verdict(await journey(x, { during: async at => { if (at === 'ride') { await x.rig.ipad.reload(); x.c.log('iPad reloaded in the ride'); await sleep(4000); await x.c.shot('reloaded'); x.c.log(`iPad on ${await x.k.screen()}`); } } })); },
  async ipadReloadTour(x) { return verdict(await journey(x, { during: async at => { if (at === 'stop1') { await x.rig.ipad.reload(); x.c.log('iPad reloaded at stop 1'); await sleep(4000); await x.c.shot('reloaded'); x.c.log(`iPad on ${await x.k.screen()}`); } } })); },
  async ipadReloadGate(x) { return verdict(await journey(x, { during: async at => { if (at === 'gate') { await x.rig.ipad.reload(); x.c.log('iPad reloaded at the gate'); await sleep(3000); await x.c.shot('reloaded'); x.c.log(`iPad on ${await x.k.screen()}`); } } })); },

  // ---- big screen ----
  async screenReloadTour(x) {
    let rejoin;
    const j = await journey(x, { during: async at => {
      if (at !== 'stop1') return;
      const t0 = Date.now(); await x.rig.screen.reload(); await x.bootScreen(x.rig, t0); rejoin = (Date.now() - t0) / 1000;
      x.c.log(`screen reloaded at stop 1, back after ${rejoin}s`); await sleep(1000); await x.c.shot('screen-rejoined');
    } });
    return verdict(j, { notes: `screen rejoined after ${rejoin}s` });
  },
  async screenOffline(x) {
    return verdict(await journey(x, { during: async at => {
      if (at !== 'stop1') return;
      await x.rig.screenCtx.setOffline(true); x.c.log('screen offline'); await sleep(1500); await x.c.shot('screen-offline');
      await sleep(5000); await x.rig.screenCtx.setOffline(false); x.c.log('screen online'); await sleep(3000); await x.c.shot('screen-online');
    } }));
  },

  // ---- staff phone ----
  async consoleIdle(x) {
    const { k, c, state, consoleApi } = x;
    await k.register(); await answerFour(x, rotate); await k.send();
    await untilStop(x, 0); await sleep(1000); await c.shot('stop1');
    const subject = (await state()).subject;
    const r = await consoleApi('command', { command: 'idle', subject }); c.log(`idle → ${JSON.stringify(r).slice(0, 120)}`);
    const t0 = c.t();
    const clean = await x.waitClean(x.rig, 30);
    c.log(`clean after ${(c.t() - t0).toFixed(1)}s`); await sleep(2000); await c.shot('after-idle');
    return { pass: clean.ok && c.t() - t0 < 10, notes: `2027 and welcome after ${(c.t() - t0).toFixed(1)}s` };
  },
  async consoleRestartSkip(x) {
    return verdict(await journey(x, { during: async at => {
      if (at !== 'stop1') return;
      const s = await x.state();
      await x.consoleApi('command', { command: 'skip', subject: s.subject, stop: 0 }); x.c.log('staff skip stop 1');
      await sleep(2000);
      await x.consoleApi('command', { command: 'restart', subject: s.subject }); x.c.log('staff restart'); await sleep(3000); await x.c.shot('restarted');
    } }));
  },
  async phoneClosed(x) {
    const ctx = await x.rig.screen.context().browser().newContext({ viewport: { width: 390, height: 844 } });
    const phone = await ctx.newPage();
    await phone.goto(`${SURVEY}/console`);
    await sleep(2000);
    const j = await journey(x, { during: async at => { if (at === 'stop1') { await ctx.close(); x.c.log('phone page closed'); } } });
    return verdict(j);
  },

  // ---- scan ----
  async scanNoCamera(x) {
    await x.rig.ipad.evaluate(() => window.__handDev.picture(null));
    const j = await journey(x, { gate: 'grab' });
    return verdict(j, { notes: 'no camera picture' });
  },
  async scanNonsense(x) {
    return verdict(await journey(x, { during: async at => {
      if (at !== 'ride') return;
      const s = await x.state();
      for (const look of [{ top: 'zz', hair: 99, glasses: 'maybe' }, { top: '#'.repeat(5000) }, null, 'x', { top: '000000', hair: 'long', cap: 'ff00ff', extra: { a: 1 } }]) {
        const r = await x.tour({ guestSessionId: s.subject, command: 'look', look }); x.c.log(`look ${JSON.stringify(look)?.slice(0, 40)} → ${r.ok ? 'ok' : r.error?.code}`);
      }
    } }));
  },

  // ---- restarts ----
  async rapid(x) {
    const a = await journey(x, { gate: 'grab' });
    x.c.log('second guest at once');
    const b = await journey(x, { gate: 'grab' });
    return { pass: a.clean.ok && b.clean.ok && a.seen === 4 && b.seen === 4, notes: `two guests back to back: ${a.answered.join(' ')} / ${b.answered.join(' ')}` };
  },
  async startDuringJourney(x) {
    // A palm while the last guest's journey runs: the iPad must show the lock and let the next guest in after it.
    return verdict(await journey(x, { during: async at => {
      if (at !== 'stop1') return;
      await x.rig.ipad.reload(); await x.rig.ipad.waitForFunction(() => '__handDev' in window);
      await sleep(3000); await x.c.shot('locked-start'); x.c.log(`after reload during journey: ${await x.k.screen()}`);
    } }));
  },
  async serverRestartTour(x) {
    return verdict(await journey(x, { during: async at => { if (at === 'stop1') { await surveyRestart(x); x.c.log('survey server restarted at stop 1'); await sleep(4000); await x.c.shot('after-restart'); } } }));
  },
  async serverRestartQ(x) {
    const { k, c } = x;
    await k.register(); await k.answer(rotate);
    await surveyRestart(x); c.log('survey server restarted at question 2'); await sleep(3000); await c.shot('after-restart');
    for (let i = 0; i < 3; i++) await k.answer(rotate);
    await k.send();
    const clean = await x.waitClean(x.rig, 240);
    return { pass: clean.ok, notes: `answers after a restart; clean ${clean.ok}` };
  },
  // A dropped screen socket (the survey server restarting) mid-tour: what the big screen shows in the gap.
  async socketBlip(x) {
    let frames = [];
    const j = await journey(x, { during: async at => {
      if (at !== 'stop1') return;
      const pid = Number(readFileSync(`${ROOT}/survey.pid`, 'utf8'));
      const restart = surveyRestart(x);
      for (let i = 0; i < 8; i++) { await sleep(400); await x.c.shot(`blip-${i}`, 'screen'); }
      await restart; x.c.log('server back');
      for (let i = 0; i < 4; i++) { await sleep(700); await x.c.shot(`after-${i}`, 'screen'); }
    } });
    return verdict(j);
  },
  // The guest character's cues while answering: nonsense from the iPad must be cleaned, never break the screen.
  async scanNonsense2(x) {
    const { k, c } = x;
    await k.register(); await k.answer(rotate);
    const id = await x.rig.ipad.evaluate(() => { for (const key of Object.keys(localStorage)) { try { const v = JSON.parse(localStorage.getItem(key)); if (v?.session?.session?.id) return v.session.session.id; } catch {} } return null; });
    for (const look of [{ top: 'zz', hair: 99, glasses: 'maybe' }, { top: '#'.repeat(5000) }, 'x', [1, 2], { top: '000000', hair: 'long', cap: 'ff00ff', extra: { a: 1 } }, { top: 'NaN', skin: -1, hair: 'mohawk' }]) {
      const r = await x.tour({ guestSessionId: id, command: 'look', look }); c.log(`look ${JSON.stringify(look)?.slice(0, 40)} → ${r.ok ? 'ok' : r.error?.code}`);
    }
    const cues = (await x.state()).look; c.log(`console look: ${JSON.stringify(cues)}`);
    for (let i = 0; i < 3; i++) await k.answer(rotate);
    await k.send();
    await untilStop(x, 0); await sleep(2000); await c.shot('guest-with-nonsense-look');
    const clean = await x.waitClean(x.rig, 200);
    return { pass: clean.ok, notes: `nonsense looks accepted as cleaned cues ${JSON.stringify(cues?.shown)}; clean ${clean.ok}` };
  },
  async screenReloadRide(x) {
    let rejoin;
    const j = await journey(x, { during: async at => {
      if (at !== 'ride') return;
      const t0 = Date.now(); await x.rig.screen.reload(); await x.bootScreen(x.rig, t0); rejoin = (Date.now() - t0) / 1000;
      x.c.log(`screen reloaded in the ride, back after ${rejoin}s`); await sleep(500); await x.c.shot('screen-rejoined');
    } });
    return verdict(j, { notes: `screen rejoined after ${rejoin}s` });
  },
  // The survey server down from stop 1 past the journey's end (a crash nobody restarts at once).
  async serverDownLong(x) {
    const { k, c, state } = x;
    await k.register(); await answerFour(x, rotate); await k.send();
    await untilStop(x, 0); await sleep(1500); await c.shot('stop1');
    const pid = Number(readFileSync(`${ROOT}/survey.pid`, 'utf8'));
    process.kill(pid, 'SIGTERM'); c.log('survey server down');
    for (let i = 0; i < 9; i++) { await sleep(8000); await c.shot(`down-${i * 8 + 8}s`); }
    await surveyRestart(x); c.log('survey server back');
    const clean = await x.waitClean(x.rig, 60);
    await sleep(2000); await c.shot('after');
    return { pass: clean.ok, notes: `screen played on while the server was down 75 s; clean ${clean.ok}` };
  },
  // Disable switches, live from the staff phone: guest character and hologram off, the journey must still complete.
  async switchesOff(x) {
    await x.consoleApi('tuning', { key: 'guest.on', value: 0 }); await x.consoleApi('tuning', { key: 'holo.on', value: 0 });
    x.c.log('guest.on 0, holo.on 0');
    try { return verdict(await journey(x, { gate: 'grab' }), { notes: 'guest.on=0 holo.on=0' }); }
    finally { await x.consoleApi('tuning', { reset: true }); x.c.log('tuning reset'); }
  },
  // Switches off while a journey runs (staff turning a module off mid-show).
  async switchesOffMid(x) {
    try {
      return verdict(await journey(x, { during: async at => {
        if (at !== 'stop1') return;
        await x.consoleApi('tuning', { key: 'guest.on', value: 0 }); await x.consoleApi('tuning', { key: 'holo.on', value: 0 }); x.c.log('switched off at stop 1');
        await sleep(1500); await x.c.shot('switched-off');
      } }));
    } finally { await x.consoleApi('tuning', { reset: true }); }
  },
  // Answer-build off (`&nobuild` on the big screen; needs a reload).
  async noBuild(x) {
    const t0 = Date.now(); await x.rig.screen.goto('http://127.0.0.1:5173/opening/?screen&timejump&quality=low&nobuild'); await x.bootScreen(x.rig, t0);
    x.c.log(`screen with nobuild booted in ${(Date.now() - t0) / 1000}s`);
    try { return verdict(await journey(x, { gate: 'grab' }), { notes: 'nobuild' }); }
    finally { const t1 = Date.now(); await x.rig.screen.goto('http://127.0.0.1:5173/opening/?screen&timejump&quality=low'); await x.bootScreen(x.rig, t1); }
  },
};
