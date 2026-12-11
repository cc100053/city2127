// The iPad's cues measured one by one (sound polish rounds, 2026-12-12): each rendered alone, 1.5 s apart, with its loudness (LUFS
// over its 1.5 s) and true peak, so the family stays level and quiet beside the hall. iPad cues reach no screen log, so this is how
// they are checked offline.   node --experimental-strip-types scripts/soundIpad.mjs <out.wav>
import { execFileSync } from 'node:child_process';
import { renderSoundLog } from './soundTrack.mjs';

const out = process.argv[2] ?? '/tmp/ipad.wav', note = 523.25;
const cues = [['palm'], ['scanStep', { step: 3, steps: 12 }], ['scanStep', { step: 11, steps: 12 }], ['scanLock'], ['scanRelease'], ['scanLost'], ['registered'],
  ['cardBuild'], ['hover'], ['pick', { note }], ['dock'], ['back'], ['holdTick', { step: 5, steps: 10 }], ['send', { notes: [note, note * 1.5, note * 2, note * 2.5] }],
  ['unlock', { note }], ['turnTick', { step: 0 }], ['turnTick', { step: 1 }], ['bound'], ['tourNext', { note }], ['grab'], ['grip']];
const log = cues.map(([name, o = {}], i) => ({ t: .2 + i * 1.5, name, o }));
await renderSoundLog(log, { duration: cues.length * 1.5 + 1, out, mix: { bgm: 0, amb: 0 } });
for (const [i, [name, o]] of cues.entries()) {
  const r = (hp) => {
    const s = execFileSync('sh', ['-c', `ffmpeg -hide_banner -nostats -ss ${i * 1.5} -t 1.5 -i "${out}" -af ${hp}ebur128=peak=true -f null - 2>&1`], { encoding: 'utf8' });
    const tail = s.slice(s.lastIndexOf('Summary:'));
    return [/I:\s+(-?[\d.]+|-inf)/.exec(tail)?.[1], /Peak:\s+(-?[\d.]+|-inf)/.exec(tail)?.[1]];
  };
  // The iPad's own speaker gives little below ~300 Hz: the same cue through a 300 Hz high-pass is what the guest hears from it.
  const [I, TP] = r(''), [small] = r('highpass=f=300:p=2,highpass=f=300:p=2,');
  console.log(`${(name + (o?.step !== undefined ? ` ${o.step}` : '')).padEnd(14)} ${String(I).padStart(6)} LUFS ${String(TP).padStart(6)} dBTP  iPad speaker ${String(small).padStart(6)} LUFS`);
}
