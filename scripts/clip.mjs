// One short, frame-exact clip of the time-jump journey for evidence (rex 2026-12-11: record only the part being judged, with its sound).
//   npm run clip -- <task/name> --at=<part> [--answers=Q01A,Q05B,Q07C,Q09A] [--sound[=track]] [--draft] [--pad=1]
//     [--range=from,to] (journey seconds instead of --at) [--size=1600x900] [--fps=30] [--max-mb=19] [--query=&extra=1] [--list]
// Parts come from the page itself (opening.js openingSegments): all idle arrive answer flyout ride reveal hero stop1..stop4 back gate
// ending, and each tour stop under its model id (Q05B: that building's stop; the tool puts it among the answers if it is not there).
// Writes ~/city2127-evidence/<task>/<name>.mp4 (kept under --max-mb, default 19 MB for the project folder), <name>-sheet.jpg (a still
// every 0.5 s) and <name>.json (URL, commit, range, timings). It starts its own Vite on a free port and stops it; CITY2127_OPENING_URL
// uses a running server instead. Frames are stepped (openingSeek, city clock pinned), so speed does not change the picture, and the
// sound is the page's own log swept from journey 0 (openingSoundSweep) and rendered offline (scripts/soundTrack.mjs) under the frames.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchBrowser } from './capture.mjs';
import { contactSheet, frameTimes } from './beatReel.mjs';
import { evidenceDir } from './evidence.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const USAGE = 'usage: npm run clip -- <task/name> (--at=<part> | --range=from,to | --list) [--answers=Q01A,…] [--sound[=track]] [--draft] [--pad=s] [--size=WxH] [--fps=n] [--max-mb=n] [--query=&k=v]';

export function parseArgs(argv) {
  const o = { at: null, range: null, answers: null, sound: false, track: 1, draft: false, pad: 1, width: 1600, height: 900, fps: 30, maxMb: 19, query: '', list: false }, rest = [];
  for (const arg of argv) {
    const i = arg.indexOf('='), key = i < 0 ? arg : arg.slice(0, i), value = i < 0 ? undefined : arg.slice(i + 1);
    if (key === '--at') o.at = value;
    else if (key === '--range') o.range = value.split(',').map(Number);
    else if (key === '--answers') o.answers = value.toUpperCase().split(',');
    else if (key === '--sound') { o.sound = true; if (value !== undefined) o.track = Number(value); }
    else if (key === '--draft') o.draft = true;
    else if (key === '--pad') o.pad = Number(value);
    else if (key === '--size') [o.width, o.height] = value.split('x').map(Number);
    else if (key === '--fps') o.fps = Number(value);
    else if (key === '--max-mb') o.maxMb = Number(value);
    else if (key === '--query') o.query = value.replace(/^[?&]/, '');
    else if (key === '--list') o.list = true;
    else if (arg.startsWith('--')) throw new Error(`unknown option ${arg}\n${USAGE}`);
    else rest.push(arg);
  }
  // Draft: a quick look at half size and 15 fps (a quarter of the pixels, half the frames).
  if (o.draft) Object.assign(o, { width: 960, height: 540, fps: 15 });
  const [name] = rest;
  const ok = rest.length === 1 && name.includes('/') && !name.startsWith('/') && !name.split('/').includes('..')
    && (o.list || (o.at ? !o.range : o.range?.length === 2 && o.range[1] > o.range[0]))
    && [o.width, o.height].every(n => Number.isInteger(n) && n > 0 && n % 2 === 0) && Number.isInteger(o.fps) && o.fps > 0
    && o.pad >= 0 && o.maxMb > 1 && [0, 1, 2, 3].includes(o.track) && (o.answers ?? []).every(a => /^Q0[1-9][ABC]$/.test(a));
  if (!ok) throw new Error(USAGE);
  // A model id as the part: that building must be among the guest's four answers (the sample's default four otherwise).
  const answers = o.answers ?? ['Q01A', 'Q05B', 'Q07C', 'Q09A'];
  if (/^Q0[1-9][ABC]$/i.test(o.at ?? '')) {
    o.at = o.at.toUpperCase();
    if (!answers.includes(o.at)) {
      const same = answers.findIndex(a => a.slice(0, 3) === o.at.slice(0, 3));
      answers.splice(same >= 0 ? same : answers.length - 1, 1, o.at);
    }
  }
  o.answers = answers;
  return { opts: o, job: { dir: dirname(name), name: basename(name) } };
}

/** The clip's journey seconds: the part with `pad` s either side, inside the journey. */
export function clipRange(parts, opts) {
  const part = opts.range ?? parts[opts.at];
  if (!part) throw new Error(`no part "${opts.at}"; the page has: ${Object.keys(parts).join(' ')}`);
  const [start, end] = parts.all ?? [0, Infinity];
  return [Math.max(start, part[0] - (opts.range ? 0 : opts.pad)), Math.min(end, part[1] + (opts.range ? 0 : opts.pad))];
}

/** Video bit rate (bit/s) that keeps `seconds` of video with 192 kb/s sound under `maxMb` MB (8 % container headroom). */
export function videoRate(seconds, maxMb, sound) {
  return Math.max(500e3, Math.floor(maxMb * 8e6 * .92 / seconds - (sound ? 192e3 : 0)));
}

const freePort = () => new Promise((resolve, reject) => {
  const s = createServer().once('error', reject).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

async function startVite() {
  const port = await freePort();
  const vite = spawn(join(root, 'node_modules/.bin/vite'), ['--host', '127.0.0.1', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore', detached: true });
  const origin = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${origin}/opening/`)).ok) return { origin, stop: () => { try { process.kill(-vite.pid); } catch {} } }; } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  try { process.kill(-vite.pid); } catch {}
  throw new Error('Vite did not start');
}

if (process.argv[2] === '--self-test') {
  const { opts, job } = parseArgs(['tour/r1/q05b', '--at=q05b', '--sound']);
  assert.deepEqual(job, { dir: 'tour/r1', name: 'q05b' });
  assert.equal(opts.at, 'Q05B'); assert.deepEqual(opts.answers, ['Q01A', 'Q05B', 'Q07C', 'Q09A']); assert.equal(opts.track, 1);
  // A model not among the answers replaces the answer to its own question, or the last one.
  assert.deepEqual(parseArgs(['a/b', '--at=Q05C']).opts.answers, ['Q01A', 'Q05C', 'Q07C', 'Q09A']);
  assert.deepEqual(parseArgs(['a/b', '--at=Q03B']).opts.answers, ['Q01A', 'Q05B', 'Q07C', 'Q03B']);
  assert.deepEqual(parseArgs(['a/b', '--range=10,20', '--draft']).opts, { ...parseArgs(['a/b', '--range=10,20']).opts, draft: true, width: 960, height: 540, fps: 15 });
  for (const bad of [[], ['name'], ['a/b'], ['a/b', '--at=x', '--range=1,2'], ['a/b', '--range=3,2'], ['../a', '--at=x'], ['a/b', '--at=x', '--size=1599x900'], ['a/b', '--at=x', '--bogus']]) assert.throws(() => parseArgs(bad), bad.join(' '));
  const parts = { all: [0, 180], Q05B: [100, 110], gate: [170, 175] };
  assert.deepEqual(clipRange(parts, { at: 'Q05B', pad: 1 }), [99, 111]);
  assert.deepEqual(clipRange(parts, { at: 'gate', pad: 10 }), [160, 180]);
  assert.deepEqual(clipRange(parts, { range: [5, 9], pad: 1 }), [5, 9]);
  assert.throws(() => clipRange(parts, { at: 'nope', pad: 1 }), /gate/);
  // 12 s with sound under 19 MB: about 11.5 Mb/s of video; a whole journey still gets a usable rate.
  assert.equal(videoRate(12, 19, true), 11461333);
  assert.ok(videoRate(180, 19, true) > 500e3);
  console.log('clip self-test PASS');
} else if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { opts, job } = parseArgs(process.argv.slice(2));
  const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const source = { commit: git(['rev-parse', 'HEAD']), branch: git(['branch', '--show-current']), dirty: git(['status', '--porcelain', '--untracked-files=no']) !== '' };
  const t0 = Date.now(), times = {};
  const server = process.env.CITY2127_OPENING_URL ? { origin: process.env.CITY2127_OPENING_URL, stop() {} } : await startVite();
  const frames = mkdtempSync(join(tmpdir(), 'clip-frames-'));
  let browser;
  // A run stopped from outside (Ctrl-C, a tool timeout) still stops its Vite, which runs detached, and its Chrome.
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(signal, () => {
    server.stop(); rmSync(frames, { recursive: true, force: true });
    browser?.close().finally(() => process.exit(130));
    setTimeout(() => process.exit(130), 3000).unref();
  });
  try {
    browser = await launchBrowser();
    const page = await browser.newPage({ viewport: { width: opts.width, height: opts.height } }), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    // `mute`: the page fires and logs its cues without playing them (the clip's sound is rendered offline).
    const url = `${server.origin}/opening/?timejump&capture&fresh&mute&answers=${opts.answers.join(',')}${opts.query ? `&${opts.query}` : ''}`;
    await page.goto(url);
    await page.waitForFunction(() => document.getElementById('veil').classList.contains('gone'), null, { timeout: 180000 });
    times.load = (Date.now() - t0) / 1000;
    const parts = await page.evaluate(() => window.openingSegments());
    if (opts.list) { for (const [k, [a, b]] of Object.entries(parts)) console.log(`${k.padEnd(8)} ${a.toFixed(2)}–${b.toFixed(2)} s`); process.exitCode = 0; }
    else {
      const [from, to] = clipRange(parts, opts);
      const dir = evidenceDir(job.dir), mp4 = join(dir, `${job.name}.mp4`), sheetPath = join(dir, `${job.name}-sheet.jpg`);
      const log = opts.sound ? await page.evaluate(to => window.openingSoundSweep(to), to) : null;
      // The first seek builds the time-jump city (holograms, the 2027 side): let it settle before frame 0.
      await page.evaluate(t => window.openingSeek(t), from); await page.waitForTimeout(1500);
      const list = frameTimes(from, to, opts.fps), sheet = [], t1 = Date.now();
      for (const { i, t, sheet: onSheet } of list) {
        await page.evaluate(t => window.openingSeek(t), t);
        const file = join(frames, `f${String(i).padStart(5, '0')}.jpg`);
        await page.screenshot({ path: file, type: 'jpeg', quality: 90 });
        if (onSheet) sheet.push({ file, t });
      }
      times.frames = (Date.now() - t1) / 1000;
      await contactSheet(browser, sheet, sheetPath);
      const seconds = list.length / opts.fps, wav = join(frames, 'sound.wav');
      if (log) await (await import('./soundTrack.mjs')).renderSoundLog(log, { start: from, duration: seconds, out: wav, track: opts.track });
      const encode = rate => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(opts.fps), '-i', join(frames, 'f%05d.jpg'),
        ...log ? ['-i', wav] : [], '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', String(rate), '-bufsize', String(rate),
        '-pix_fmt', 'yuv420p', ...log ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : [], '-movflags', '+faststart', mp4]);
      let rate = videoRate(seconds, opts.maxMb, !!log);
      encode(rate);
      while (statSync(mp4).size > opts.maxMb * 1e6 && rate > 300e3) encode(rate = Math.floor(rate * .75));
      const mb = statSync(mp4).size / 1e6;
      times.total = (Date.now() - t0) / 1000;
      writeFileSync(join(dir, `${job.name}.json`), `${JSON.stringify({
        url, ...source, part: opts.at ?? 'range', from, to, fps: opts.fps, frames: list.length, viewport: { width: opts.width, height: opts.height },
        sound: log ? { track: opts.track, cues: log.length } : null, mb: +mb.toFixed(2), videoRate: rate, seconds: times,
        clock: 'journey clock stepped by openingSeek; city clock pinned to 20 + t (cityClock)', pageErrors: [...new Set(errors)], capturedAt: new Date().toISOString(),
      }, null, 1)}\n`);
      console.log(`${mp4}  ${opts.at ?? 'range'} ${from.toFixed(2)}–${to.toFixed(2)} s, ${list.length} frames, ${mb.toFixed(1)} MB, ${times.total.toFixed(0)} s (load ${times.load.toFixed(0)} s, frames ${times.frames.toFixed(0)} s)${source.dirty ? '  (uncommitted changes)' : ''}\n${sheetPath}`);
      if (errors.length) console.log(`page errors:\n${[...new Set(errors)].join('\n')}`);
    }
  } finally {
    await browser?.close();
    server.stop();
    rmSync(frames, { recursive: true, force: true });
  }
}
