// Frame-by-frame capture of the opening into an MP4 (needs the DEV server on :5180 and ffmpeg).
//   node opening/record.mjs <out.mp4> [page query] [--config='{"scan":{"rotX":0}}'] [--marks='{"left":[x,z],"right":[x,z],"look":[x,z]}']
//     [--range=from,to] (seconds; only that part of the timeline) [--size=1280x720]; CITY2127_OPENING_URL overrides the server's origin
//     [--sound[=track]] (time jump: the page's sound log rendered offline under the frames, scripts/soundTrack.mjs; track 0 synth, 1, 2 CC0 BGM)
// e.g. node opening/record.mjs ~/city2127-evidence/splat-opening/take1.mp4 '?splat=./samples/venue.spz' --marks='{"left":[-0.8,5],"right":[-1.5,5],"look":[1,0]}'
// Frames are seeked deterministically (openingSeek), so the result does not depend on machine speed.
// For a short evidence clip of one part (a stop, the gate, the reveal) with a contact sheet, use scripts/clip.mjs (`npm run clip`).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchBrowser } from '../scripts/capture.mjs';

const args = process.argv.slice(2), flag = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const [out, query = ''] = args.filter(a => !a.startsWith('--'));
if (!out) throw new Error('usage: node opening/record.mjs <out.mp4> [page query] [--config=json] [--marks=json]');
const config = flag('config'), marks = flag('marks'), range = flag('range')?.split(',').map(Number), fps = 30;
const sound = args.some(a => a === '--sound' || a.startsWith('--sound=')), track = Number(flag('sound') ?? 1);
const [width, height] = (flag('size') ?? '1600x900').split('x').map(Number), size = { width, height };
const origin = process.env.CITY2127_OPENING_URL ?? 'http://127.0.0.1:5180';
const frames = mkdtempSync(join(tmpdir(), 'opening-frames-')), t0 = Date.now();

const browser = await launchBrowser();
const page = await browser.newPage({ viewport: size });
page.on('pageerror', e => console.log('pageerror:', e.message));
page.on('console', m => { if (m.text().startsWith('[opening]')) console.log(m.text()); });
const sep = query.startsWith('?') ? '&' : '?';
await page.goto(`${origin}/opening/${query || '?'}${sep}capture&fresh`);
await page.waitForFunction(() => document.getElementById('veil').classList.contains('gone'), null, { timeout: 180000 });
if (config) await page.evaluate(c => window.openingConfig(JSON.parse(c)), config);
if (marks) await page.evaluate(m => window.openingMarks(JSON.parse(m)), marks);
const duration = await page.evaluate(() => window.openingDuration());
const [from, to] = range ?? [0, duration];
// The sound log is swept from journey 0 (openingSoundSweep): a --range from mid-journey keeps the BGM's place and the beds.
const sweptLog = sound ? await page.evaluate(to => window.openingSoundSweep?.(to) ?? null, to + 2.5) : null;
await page.evaluate(t => window.openingSeek(t), from); await page.waitForTimeout(1500);
// No wait after a seek: it already waits two frames, and a frame 120 ms later is the same picture (fast-recording, 2026-12-12).
for (let i = 0; i <= Math.round((to - from) * fps); i++) {
  await page.evaluate(t => window.openingSeek(t), from + i / fps);
  await page.screenshot({ path: join(frames, `f${String(i).padStart(4, '0')}.jpg`), quality: 88 });
}
const soundLog = sound ? sweptLog ?? await page.evaluate(() => window.openingSoundLog ?? []) : null;
await browser.close();
// The frames hold 0.5 s before and 2.5 s after the timeline (tpad): the sound starts 0.5 s in and runs to the end.
const wav = join(frames, 'sound.wav');
if (soundLog) await (await import('../scripts/soundTrack.mjs')).renderSoundLog(soundLog, { start: from, duration: to - from + 2.5, out: wav, track });
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(fps), '-i', join(frames, 'f%04d.jpg'),
  ...soundLog ? ['-itsoffset', '0.5', '-i', wav] : [],
  '-vf', 'tpad=stop_mode=clone:stop_duration=2.5:start_mode=clone:start_duration=0.5,format=yuv420p',
  '-c:v', 'libx264', '-crf', '20', ...soundLog ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : [], '-movflags', '+faststart', out]);
rmSync(frames, { recursive: true });
console.log(`${out} (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
