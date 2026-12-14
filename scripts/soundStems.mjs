// Sound stems for checks (rex 2026-12-11: sound must match the picture; Claude cannot listen, so it measures). Renders the time-jump
// sample's sound (scripts/soundTrack.mjs sampleLog) once per bus (sfx dry, reverb return, ambience, BGM) and prints each bus's RMS
// (dBFS) every `--step` seconds of video time (v = journey + 0.5, as the recordings).
//   node --experimental-strip-types scripts/soundStems.mjs [--from=85] [--to=97] [--step=.5] [--track=1] [--log=page-log.json]
//   --log: a page's window.openingSoundLog (JSON) instead of the sample's own. --only=rideWind,reveal: those cues alone (beds and BGM stay).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { renderSoundLog, sampleLog } from './soundTrack.mjs';

const args = process.argv.slice(2), flag = (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d;
const track = Number(flag('track', 1)), step = Number(flag('step', .5));
const sample = await sampleLog({ track });
const only = flag('only')?.split(','), full = flag('log') ? JSON.parse(readFileSync(flag('log'), 'utf8')) : sample.log, duration = sample.duration;
const log = only ? full.filter(e => !e.name || e.name === 'bgmSync' || only.includes(e.name)) : full;
const from = Number(flag('from', 0)), to = Number(flag('to', duration + .5));
const dir = mkdtempSync(join(tmpdir(), 'stems-')), rows = {};
for (const solo of ['sfx', 'verb', 'amb', 'bgm', 'all']) {
  const out = join(dir, `${solo}.wav`);
  await renderSoundLog(log, { duration, out, track, mix: solo === 'all' ? {} : { solo } });
  const pcm = readFileSync(out).subarray(44), n = pcm.length / 4, rate = 48000;
  rows[solo] = [];
  for (let v = from; v < to; v += step) {
    const a = Math.max(0, Math.round((v - .5) * rate)), b = Math.min(n, Math.round((v - .5 + step) * rate));
    let sum = 0; for (let i = a; i < b; i++) { const l = pcm.readInt16LE(4 * i) / 32768, r = pcm.readInt16LE(4 * i + 2) / 32768; sum += (l * l + r * r) / 2; }
    rows[solo].push(b > a ? 10 * Math.log10(sum / (b - a) + 1e-12) : -120);
  }
}
rmSync(dir, { recursive: true });
console.log('v      ' + Object.keys(rows).map(k => k.padStart(6)).join(''));
rows.sfx.forEach((_, i) => console.log((from + i * step).toFixed(1).padEnd(7) + Object.values(rows).map(r => r[i].toFixed(1).padStart(6)).join('')));
