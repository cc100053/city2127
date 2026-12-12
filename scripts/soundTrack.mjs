// Offline sound for recordings (rex 2026-12-11: evidence needs sound). Renders a page's sound log (opening/screenSound.js
// window.openingSoundLog, journey seconds) with the same cues, beds, BGM and CC0 files as the live page, in headless Chrome's
// OfflineAudioContext, and writes a WAV.
//   node scripts/soundTrack.mjs --sample <out.wav> [--picks=3,8.5,14,19.5] [--dwells=10,10,10,10] [--gate=3] [--track=1]
//     the time-jump sample's whole journey from the same pure cue lists the page uses (no WebGL needed): a listening check
//   import { renderSoundLog } from './soundTrack.mjs' (opening/record.mjs --sound muxes it under the frames)
import { build } from 'esbuild';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { SAMPLE_FILES, BGM_FILES, scoreTrack, facilityFile } = await import('../survey/src/shared/sound.ts');
const SAMPLES = { ...SAMPLE_FILES, 'amb-tidal': 'amb-tidal.mp3', 'amb-quay': 'amb-quay.mp3', 'amb-2027': 'amb-2027.mp3', 'amb-sea': 'amb-sea.mp3', 'amb-park': 'amb-park.mp3' };


async function browser() {
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (existsSync(mac)) return (await import('./capture.mjs')).launchBrowser();
  // Elsewhere (a cloud check): the machine's own Playwright, which resolves from anywhere through require.
  const { chromium } = createRequire(import.meta.url)('playwright');
  return chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
}

/** Renders `log` from journey second `start` for `duration` s into a 48 kHz stereo WAV at `out`. */
export async function renderSoundLog(log, { start = 0, duration, out, mix = {}, track = 1 }) {
  const bundle = await build({ entryPoints: [join(root, 'survey/src/shared/sound.ts')], bundle: true, write: false, format: 'iife', globalName: 'citySound', target: 'es2022' });
  const bgm = BGM_FILES[scoreTrack(track, log.find(e => e.era !== undefined)?.classic)];
  const files = { ...SAMPLES, ...bgm ? { bgm } : {} };
  for (const e of log) {
    if (e.name !== 'facility') continue;
    const file = facilityFile(e.o.facility);
    if (file) files[e.o.facility] = file;
  }
  const data = Object.fromEntries(Object.entries(files).map(([k, f]) => [k, readFileSync(join(root, 'asset/sound', f)).toString('base64')]));
  const b = await browser(), page = await b.newPage();
  page.on('pageerror', e => console.log('pageerror:', e.message));
  await page.setContent('<!doctype html><title>sound</title>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const wav = await page.evaluate(async ({ log, start, duration, data, mix }) => {
    const S = globalThis.citySound, rate = 48000, ac = new OfflineAudioContext(2, Math.ceil(duration * rate), rate);
    for (const [name, b64] of Object.entries(data)) {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      S.setSample(ac, name, await ac.decodeAudioData(bytes.buffer));
    }
    S.renderLog(ac, log, start, { on: true, volume: .8, bgm: .5, amb: .6, ...mix });
    const buf = await ac.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1);
    const pcm = new Int16Array(L.length * 2);
    let peak = 0;
    for (let i = 0; i < L.length; i++) { peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
    let s = ''; const u8 = new Uint8Array(pcm.buffer);
    for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768));
    return { b64: btoa(s), peak, rate };
  }, { log, start, duration, data, mix: { track, ...mix } });
  await b.close();
  const pcm = Buffer.from(wav.b64, 'base64'), head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22); head.writeUInt32LE(wav.rate, 24); head.writeUInt32LE(wav.rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
  writeFileSync(out, Buffer.concat([head, pcm]));
  return { peak: wav.peak };
}

/** The time-jump sample's sound log, from the page's own cue lists and timings (opening.js TJ / tourPlan with the sample's URL):
 *  `answers` in the page's answer order (its default `?answers`), `tour` the stops in the city's tour order for them. */
export async function sampleLog({ picks = [3, 8.5, 14, 19.5], dwells = [10, 10, 10, 10], gate = 3, answers = ['Q01A', 'Q05B', 'Q07C', 'Q09A'], tour = ['Q07C', 'Q09A', 'Q05B', 'Q01A'], track = 1, round = 2 } = {}) {
  const { answeringFor, cutsOf, lotAt } = await import('../opening/answerBuild.js');
  const { ARRIVAL_LAND, ARRIVAL_ROOM_TIME, CROSS_WINDOW } = await import('../opening/holoCamera.js');
  const { journeyPlan, RIDE_S, GATE_FLY_S, ENDING_S } = await import('../survey/src/shared/timeJump.ts');
  const { orbLanding } = await import('../src/timeJumpOrbs.ts');
  const { CARD_S } = await import('../opening/tourShots.js');
  const { answerCues, GLASS_LEAD, journeyCues, mixAt, waveCover } = await import('../opening/screenSound.js');
  const { waveBack } = await import('../src/timeJumpWave.ts');
  const { WAVE_ORIGIN } = await import('../src/timeJump.ts');
  const { HERO_SETTLED_POSITION } = await import('../src/heroCamera.ts');
  const { keyOf, noteOf } = await import('../survey/src/shared/sound.ts');
  const pre = 2, arrive = pre, inVenue = arrive + ARRIVAL_LAND, exit = inVenue + answeringFor(picks), cross = exit + CROSS_WINDOW - ARRIVAL_ROOM_TIME, hero = cross + RIDE_S;
  const TJ = { pre, arrive, inVenue, exit, cross, hero };
  const p = journeyPlan(dwells, [], { release: gate, hold: null }), at = s => exit + s;
  const plan = { start: at(p.start), stops: p.stops.map(s => ({ arrive: at(s.arrive), leave: at(s.leave) })), back: at(p.back), gate: at(p.gate), release: at(p.release), end: at(p.end) };
  const ending = { fly: GATE_FLY_S, lines: [5.6, 6.5], end: ENDING_S };
  const notes = answers.map((id, i) => noteOf(id.slice(0, 3), id[3], i, keyOf(track))), cuts = cutsOf(picks);
  const { ARRIVAL_CROSS } = await import('../opening/holoCamera.js');
  const log = [{ t: arrive, name: 'flyIn', o: { lead: ARRIVAL_CROSS - GLASS_LEAD } }];
  for (const c of answerCues(cuts, notes)) log.push({ t: inVenue + c.at, name: c.name, o: c.o ?? {} });
  for (const c of journeyCues({ TJ, plan, ending, cardS: CARD_S, landing: orbLanding, notes: tour.map(id => notes[answers.indexOf(id)]), ids: tour, round })) log.push({ t: c.at, name: c.name, o: c.o ?? {} });
  // The beds and BGM, sampled every 0.1 s as the page would see them.
  let last = '';
  for (let t = 0; t <= plan.end + 2; t += .1) {
    const v = t - inVenue, lot = lotAt(v, cuts), onLot = !!lot;
    // The wave over the camera (opening.js soundFrame): the ride's own camera, then hero for the ending.
    const far = Math.hypot(HERO_SETTLED_POSITION[0] - WAVE_ORIGIN.x, HERO_SETTLED_POSITION[2] - WAVE_ORIGIN.z);
    const in2127 = t >= cross + waveCover() && (t < plan.back || waveBack(Math.max(0, t - plan.release) + ending.fly - 3) > far);
    const m = mixAt({ stage: 'journey', t, TJ, onLot, lot: lot && answers[lot.index], in2127, round }), key = `${m.era}|${m.bgm}`;
    if (key !== last) { last = key; log.push({ t, classic: round === 1, era: m.era, bgm: m.bgm, bright: m.bright }); }
  }
  return { log: log.sort((a, b) => a.t - b.t), duration: plan.end + 3, TJ, plan };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const out = args.find(a => !a.startsWith('--'));
  if (!args.includes('--sample') || !out) throw new Error('usage: node --experimental-strip-types scripts/soundTrack.mjs --sample <out.wav> [--picks=] [--dwells=] [--gate=] [--track=0|1|2]');
  const list = name => flag(name)?.split(',').map(Number);
  const { log, duration, TJ, plan } = await sampleLog({ picks: list('picks'), dwells: list('dwells'), gate: Number(flag('gate') ?? 3), track: Number(flag('track') ?? 1) });
  const { peak } = await renderSoundLog(log, { duration, out, track: Number(flag('track') ?? 1) });
  writeFileSync(out.replace(/\.wav$/, '.cues.json'), JSON.stringify({ TJ, plan, log }, null, 1));
  console.log(`${out}: ${duration.toFixed(1)} s, peak ${peak.toFixed(3)}`);
}
