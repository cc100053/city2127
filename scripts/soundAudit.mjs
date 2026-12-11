// Sound audit (sound polish rounds, 2026-12-12; Claude cannot listen, so it measures). Renders the time-jump sample's whole sound
// for seven answer sets that together visit all 27 models, and prints per phase: integrated loudness (LUFS), true peak (dBTP) and the
// mono fold-down's loudness change (a negative jump = cancellation), plus each tour stop's own sound (sfx bus alone, RMS over the stay
// after the card) so a silent or swappable stop shows. Writes `<out>/audit.json` and the WAVs; `--cues` also writes each set's cue list.
//   node --experimental-strip-types scripts/soundAudit.mjs <out-dir> [--sets=0,3] [--track=1] [--round=1|2]
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderSoundLog, sampleLog } from './soundTrack.mjs';
import { REVEAL_RIDE } from '../opening/screenSound.js';

const args = process.argv.slice(2), flag = (name, d) => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? d;
const out = args.find(a => !a.startsWith('--'));
if (!out) throw new Error('usage: soundAudit.mjs <out-dir> [--sets=0,1] [--track=1]');
mkdirSync(out, { recursive: true });
const track = Number(flag('track', 1)), round = Number(flag('round', 2));

/** Seven sets of four answers (four different questions each) that together cover the 27 models. */
export const AUDIT_SETS = (() => {
  const ids = ['A', 'B', 'C'].flatMap(o => Array.from({ length: 9 }, (_, q) => `Q0${q + 1}${o}`)), sets = [];
  for (let i = 0; i < ids.length; i += 4) sets.push(ids.slice(i, i + 4));
  sets[sets.length - 1].push('Q01A');
  return sets;
})();

/** ffmpeg's EBU R128 of `wav` from `from` for `dur` s (its summary is on stderr): integrated LUFS and true peak. */
function r128(wav, from, dur, extra = '') {
  const s = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -ss ${from} -t ${dur} -i "${wav}" -af "${extra}ebur128=peak=true" -f null - 2>&1`], { encoding: 'utf8' });
  const tail = s.slice(s.lastIndexOf('Summary:'));
  const I = /I:\s+(-?[\d.]+|-inf)\s+LUFS/.exec(tail)?.[1], TP = /True peak:\s+Peak:\s+(-?[\d.]+|-inf)/.exec(tail)?.[1];
  return { I: I === undefined || I === '-inf' ? -70 : Number(I), TP: TP === undefined || TP === '-inf' ? -70 : Number(TP) };
}
/** Stereo loudness and true peak, and the mono fold-down's loudness change (0: none; a fully correlated sum measures 3 LU lower on one channel, so +3). */
const measure = (wav, from, dur) => { const st = r128(wav, from, dur), mono = r128(wav, from, dur, 'pan=mono|c0=0.5*c0+0.5*c1,'); return { lufs: st.I, tp: st.TP, mono: +(mono.I - st.I + 3).toFixed(1) }; };

/** Share (%) of a stretch's power below 120 Hz (a 4th-order Butterworth low-pass): what a hall PA or an iPad hardly plays. */
function lowShare(wav, from, to) {
  const pcm = readFileSync(wav).subarray(44), n = pcm.length / 4, rate = 48000, a = Math.max(0, Math.round(from * rate)), b = Math.min(n, Math.round(to * rate));
  const w = Math.tan(Math.PI * 120 / rate), stages = [0.7654, 1.8478].map(q2 => { const k = 1 / (1 + q2 * w + w * w); return { b0: w * w * k, a1: 2 * (w * w - 1) * k, a2: (1 - q2 * w + w * w) * k, x1: 0, x2: 0, y1: 0, y2: 0 }; });
  let all = 0, low = 0;
  for (let i = a; i < b; i++) {
    let x = (pcm.readInt16LE(4 * i) + pcm.readInt16LE(4 * i + 2)) / 65536; all += x * x;
    for (const f of stages) { const y = f.b0 * (x + 2 * f.x1 + f.x2) - f.a1 * f.y1 - f.a2 * f.y2; f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y; x = y; }
    low += x * x;
  }
  return all ? Math.round(100 * low / all) : 0;
}
function rms(wav, from, to) {
  const pcm = readFileSync(wav).subarray(44), n = pcm.length / 4, rate = 48000, a = Math.max(0, Math.round(from * rate)), b = Math.min(n, Math.round(to * rate));
  let sum = 0; for (let i = a; i < b; i++) { const l = pcm.readInt16LE(4 * i) / 32768, r = pcm.readInt16LE(4 * i + 2) / 32768; sum += (l * l + r * r) / 2; }
  return b > a ? +(10 * Math.log10(sum / (b - a) + 1e-12)).toFixed(1) : -120;
}

const { TOUR_ORDER } = await import('../survey/src/shared/timeJump.ts');
const { CARD_S } = await import('../opening/tourShots.js');
const which = flag('sets')?.split(',').map(Number) ?? AUDIT_SETS.map((_, i) => i);
const report = { track, round, sets: [] };
for (const k of which) {
  const answers = AUDIT_SETS[k], tour = [...answers].sort((a, b) => TOUR_ORDER.indexOf(a) - TOUR_ORDER.indexOf(b));
  const { log, duration, TJ, plan } = await sampleLog({ answers, tour, track, round });
  if (args.includes('--cues')) writeFileSync(join(out, `set${k}.cues.json`), JSON.stringify(log, null, 0));
  const wav = join(out, `set${k}.wav`), sfx = join(out, `set${k}-sfx.wav`);
  const { peak } = await renderSoundLog(log, { duration, out: wav, track });
  await renderSoundLog(log, { duration, out: sfx, track, mix: { solo: 'sfx' } });
  const phases = [
    ['idle', 0, TJ.arrive], ['fly-in', TJ.arrive, TJ.inVenue], ['venue', TJ.inVenue, TJ.exit], ['send', TJ.exit, TJ.cross],
    ['ride', TJ.cross, TJ.cross + REVEAL_RIDE - 1], ['reveal', TJ.cross + REVEAL_RIDE - 1, TJ.cross + REVEAL_RIDE + 4], ['pillars', TJ.cross + REVEAL_RIDE + 4, plan.start],
    ...plan.stops.map((s, i) => [`stop${i + 1}:${tour[i]}`, s.arrive - 3, s.leave]), ['back', plan.back, plan.gate], ['gate', plan.gate, plan.release], ['ending', plan.release, plan.end],
  ];
  const rows = phases.map(([name, a, b]) => ({ name, from: +a.toFixed(2), to: +b.toFixed(2), ...measure(wav, a, b - a) }));
  // Each stop's own sound: the sfx bus from just after the card's bell has decayed (card + 1.5 s) to the leave.
  const stops = plan.stops.map((s, i) => ({ id: tour[i], sfx: rms(sfx, s.arrive + CARD_S + 1.5, s.leave), early: rms(sfx, s.arrive, s.arrive + CARD_S), low: lowShare(sfx, s.arrive, s.leave) }));
  report.sets.push({ k, answers, tour, peak: +peak.toFixed(3), all: measure(wav, 0, duration), rows, stops });
  console.log(`set${k} ${answers.join(' ')} peak ${peak.toFixed(3)}`);
  for (const r of rows) console.log(`  ${r.name.padEnd(14)} ${String(r.lufs).padStart(6)} LUFS  ${String(r.tp).padStart(6)} dBTP  mono ${r.mono}`);
  for (const s of stops) console.log(`  stop ${s.id} sfx ${s.sfx} dB (first ${CARD_S} s ${s.early}), ${s.low} % under 120 Hz`);
}
writeFileSync(join(out, 'audit.json'), JSON.stringify(report, null, 1));
