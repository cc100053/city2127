// Q02-C fusion plant (src/fusionPlant.ts): the 3.6 s pulse cycle and the GLB's glow nodes. The gaps light in order from the halls to
// the chamber, the flash follows, then the current runs down the conduits, and the tube rests dark at the end of every cycle.
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { currentLevel, flashLevel, FUSION_CYCLE, gapLevel, pulseX } from '../src/fusionPlant.ts';
import { AUTHORED_LOTS as LOTS, FUSION_PLANT } from '../src/layout.ts'; // authored frame: the pivot moves the lot (src/lotPlacement.ts)
import { fusionGround } from '../src/fusionSurroundings.ts';

assert.equal(FUSION_CYCLE, 3.6);
assert.equal(pulseX(0), 57); assert.ok(Math.abs(pulseX(1.4)! - 3) < 1e-9); assert.equal(pulseX(2), null);
// Ease-in: the pulse covers less ground in the first half than the second.
assert.ok(57 - pulseX(.7)! < pulseX(.7)! - 3);
// Outer gaps light before inner ones; each gap peaks as the pulse reaches it.
const peak = (x: number) => { let best = 0, at = 0; for (let t = 0; t <= 2; t += .005) { const l = gapLevel(x, t); if (l > best) { best = l; at = t; } } return { best, at }; };
const outer = peak(51.6), inner = peak(22.8);
assert.ok(outer.best > .95 && inner.best > .95, 'every gap lights fully');
assert.ok(outer.at < inner.at, 'outer gap first');
// Flash: up from 1.4 s, peak by 1.55 s, gone by 2.15 s; seams follow it.
assert.equal(flashLevel(1.39), 0); assert.ok(flashLevel(1.55) > .99); assert.equal(flashLevel(2.2), 0);
// Current: runs from the insulator (v 0) to the ground (v 1) over 1.6–2.8 s.
const lit = (v: number) => { for (let t = 1.6; t <= 2.8; t += .01) if (currentLevel(v, t) > .9) return t; return Infinity; };
assert.ok(lit(.05) < lit(.5) && lit(.5) < lit(.95), 'current scrolls down');
// Rest: 2.8–3.6 s is dark everywhere.
for (let t = 2.85; t < FUSION_CYCLE; t += .05) {
  assert.equal(flashLevel(t), 0); assert.equal(currentLevel(.5, t), 0);
  for (const x of [22.8, 37.2, 51.6]) assert.ok(gapLevel(x, t) < 1e-6, `gap ${x} dark at ${t.toFixed(2)}`);
}

// The GLB keeps the five runtime nodes the motion drives.
const glb = readFileSync(new URL('../asset/models/q02c-fusion-pulse-2127/q02c-fusion-pulse-2127.glb', import.meta.url));
const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
const names = new Set(json.nodes.map((n: { name: string }) => n.name));
for (const name of ['q02c_pulse_w', 'q02c_pulse_e', 'q02c_gaps', 'q02c_flash', 'q02c_current']) assert.ok(names.has(name), `${name} in the GLB`);

// The deck stands at the plant's base. At the 2027→2127 pivot site (flat shore, ground re-sampled 2026-12-05) it is a kerbed terrace
// all round, within the 1.8 m kerb depth so no gap shows under it.
for (const x of [-67, 0, 67]) assert.ok(fusionGround(x, 0) > -1.6 && fusionGround(x, 0) < -.5, `yard on a low kerbed terrace at x ${x}`);
assert.deepEqual([LOTS['q02-fusion-south'].x, LOTS['q02-fusion-south'].z], [FUSION_PLANT.x, FUSION_PLANT.z]);
console.log('fusion plant: cycle, glow nodes and deck OK');
