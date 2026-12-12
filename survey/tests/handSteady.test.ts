// Steadier hand reading (handSteady.ts, rex 2026-12-12): 3D finger curl, hands cut by the picture's edge, a held cursor through short
// dropouts, far-away hands ignored, and a fist that must read as one for several results in a row. STEADY_OFF keeps the old reading
// (tests/handGrab.test.ts runs that one).
import assert from 'node:assert/strict';
import { Grab, handOpenness } from '../src/ui/hand/handGrab.ts';
import { HandPointer, OneEuro, zoneToScreen, type Landmark } from '../src/ui/hand/handPointer.ts';
import { synthHand } from '../src/ui/hand/handPose.ts';
import { HandCount, STEADY_OFF, edgeCut, palmSize, type Steady } from '../src/ui/hand/handSteady.ts';
import { TUNE_DEFAULTS } from '../src/ui/hand/ui/tune.ts';

const W = 1000, H = 800, MS = 33;
const ON: Steady = { depth: true, edge: 0.01, top: 0.3, gapMs: 300, holdOpen: true, minSize: 0.025, fistFrames: 3 };
const hand = (x: number, y: number, curl: number): Landmark[] => {
  const open = synthHand(x, y, 'palm'), fist = synthHand(x, y, 'rest');
  return open.map((p, i) => ({ x: p.x + (fist[i].x - p.x) * curl, y: p.y + (fist[i].y - p.y) * curl, z: 0 }));
};
/** The hand shrunk by `k` round its palm centre (a person farther away). */
const shrink = (lm: Landmark[], k: number) => { const cx = (lm[5].x + lm[9].x) / 2, cy = (lm[5].y + lm[9].y) / 2; return lm.map(p => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k, z: 0 })); };
function rig(steady: Steady, tune = TUNE_DEFAULTS) {
  const grab = new Grab(tune, () => steady), pointer = new HandPointer({ anchor: 'palm', grab, predictMs: 0, steady: () => steady });
  const r = {
    grab, pointer, t: 0, grabs: 0, present: [] as boolean[],
    feed(lm?: Landmark[], n = 1, world?: Landmark[]) {
      for (let i = 0; i < n; i++) {
        r.t += MS;
        const up = pointer.update(lm ? [lm] : [], r.t, W, H, 640, 480, 0, 0, lm && world ? [world] : undefined);
        if (up.grabAt) r.grabs++;
        r.present.push(pointer.present);
      }
      return r;
    },
  };
  return r;
}
const palm = hand(0.5, 0.5, 0), fist = hand(0.5, 0.5, 1);

// Helpers.
assert.ok(edgeCut(hand(0.95, 0.5, 0), 0), 'little finger past the right edge');
assert.ok(!edgeCut(palm, 0.01));
assert.ok(edgeCut(palm, -1) === false && !edgeCut(hand(0.95, 0.5, 0), -1), 'negative margin: no check');
assert.ok(Math.abs(palmSize(palm, 640, 480) - Math.hypot(0.0075 * 640, 0.16 * 480) / 480) < 1e-9);

// 3D curl: a flat hand whose picture looks curled (turned edge-on, fingers at the lens) is still open with `depth`, a fist without it.
const looksCurled = hand(0.5, 0.5, 0.8), flatWorld = palm.map(p => ({ x: p.x, y: p.y, z: 0 }));
assert.ok(handOpenness(looksCurled) < 1 && handOpenness(looksCurled, 640, 480, flatWorld) > 1.3);
let r = rig(ON).feed(palm, 10, flatWorld).feed(looksCurled, 20, flatWorld);
assert.equal(r.grabs, 0, 'depth: the world landmarks say open'); assert.equal(r.grab.state, 'open');
r = rig({ ...ON, depth: false }).feed(palm, 10, flatWorld).feed(looksCurled, 20, flatWorld);
assert.equal(r.grabs, 1, 'flat reading: the same picture is a grab');
// A real fist reads as a fist in 3D as well.
r = rig(ON).feed(palm, 10, flatWorld).feed(fist, 10, fist);
assert.equal(r.grabs, 1);

// A hand cut by the picture's edge steers but never grabs; whole again, it grabs.
const cutPalm = hand(0.95, 0.5, 0), cutFist = hand(0.95, 0.5, 1);
r = rig(ON).feed(cutPalm, 10).feed(cutFist, 20);
assert.equal(r.grabs, 0, 'cut hand: no grab'); assert.ok(r.grab.cut);
r = rig(STEADY_OFF).feed(cutPalm, 10).feed(cutFist, 20);
assert.equal(r.grabs, 1, 'old reading: the cut hand grabs');
r = rig(ON).feed(cutPalm, 5).feed(palm, 10).feed(fist, 10);
assert.equal(r.grabs, 1, 'moved fully into the picture: grabs');
assert.ok(r.present.slice(0, 5).every(Boolean), 'a cut open palm still has the cursor');

// Fingers past the top (a hand raised to the top row, rex 2026-12-12): the wrist and knuckles are inside, so the hand is not cut; the
// fingertips outside read as straight, and once the hand closes they are back inside and the fist counts.
const highPalm = hand(0.5, 0.12, 0), highFist = hand(0.5, 0.12, 1);
assert.ok(highPalm[12].y < 0 && !edgeCut(highPalm, 0.01), 'tips above the picture, knuckles inside: not cut');
r = rig(ON).feed(highPalm, 10).feed(highFist, 10);
assert.equal(r.grabs, 1, 'top row: the grab works'); assert.ok(!r.grab.cut);
// A fist guessed for fingertips outside the picture (MediaPipe's 3D says curled) is not a fist.
const guessed = fist.map((p, i) => [8, 12, 16, 20].includes(i) ? { ...p, y: -0.02 } : p);
assert.ok(handOpenness(guessed, 640, 480, fist, 0.01) > 1.15 && handOpenness(guessed, 640, 480, fist) < 1);
r = rig(ON).feed(palm, 10, flatWorld).feed(guessed, 20, fist);
assert.equal(r.grabs, 0, 'guessed fingertips never grab');
r = rig({ ...ON, edge: -1 }).feed(palm, 10, flatWorld).feed(guessed, 20, fist);
assert.equal(r.grabs, 1, 'edge check off: the guess is believed');
// The cursor's top: a palm at `top` reaches the screen's top, the bottom stays at 0.8; without `top` the zone is as before.
assert.deepEqual(zoneToScreen({ x: 0.5, y: 0.3 }, 1000, 800, 0.6, 0.3), { x: 500, y: 0 });
assert.equal(zoneToScreen({ x: 0.5, y: 0.8 }, 1000, 800, 0.6, 0.3).y, 800);
assert.ok(Math.abs(zoneToScreen({ x: 0.5, y: 0.55 }, 1000, 800, 0.6, 0.3).y - 400) < 1e-6);
assert.deepEqual(zoneToScreen({ x: 0.5, y: 0.3 }, 1000, 800, 0.6), zoneToScreen({ x: 0.5, y: 0.3 }, 1000, 800));
r = rig(ON).feed(hand(0.5, 0.3, 0), 10);
assert.ok(r.pointer.cursorAt(r.t)!.y < 1, 'ON: palm at 0.3 is the top');
r = rig(STEADY_OFF).feed(hand(0.5, 0.3, 0), 10);
assert.ok(Math.abs(r.pointer.cursorAt(r.t)!.y - 800 / 6) < 1, 'old reading: palm at 0.3 is a sixth down');

// Auto hand count: two while a far hand is seen, back to one 3 s after the last one.
const count = new HandCount();
assert.equal(count.update([palm], 0, 640, 480, ON.minSize), 1);
assert.equal(count.update([shrink(palm, 0.1)], 100, 640, 480, ON.minSize), 2, 'far hand: look for two');
assert.equal(count.update([palm, shrink(palm, 0.1)], 1000, 640, 480, ON.minSize), 2);
assert.equal(count.update([palm], 3900, 640, 480, ON.minSize), 2, 'still within 3 s');
assert.equal(count.update([palm], 4100, 640, 480, ON.minSize), 1, 'none for 3 s: back to one');
assert.equal(new HandCount().update([shrink(palm, 0.1)], 0, 640, 480, 0), 1, 'minSize 0: never');

// A fist must last `fistFrames` results: two noisy fist results (even past the confirm time) are not a grab.
const quick = { ...TUNE_DEFAULTS, grabConfirmMs: 0 };
r = rig(ON, quick).feed(palm, 10).feed(fist, 2).feed(palm, 10);
assert.equal(r.grabs, 0, 'two results');
r = rig(STEADY_OFF, quick).feed(palm, 10).feed(fist, 2).feed(palm, 10);
assert.equal(r.grabs, 1, 'old reading: one result past the time is enough');
r = rig(ON, quick).feed(palm, 10).feed(fist, 3);
assert.equal(r.grabs, 1, 'three results');

// A short dropout keeps the open palm's cursor (blind, so holds do not fill); a long one drops it.
r = rig(ON).feed(palm, 10).feed(undefined, 6);
assert.ok(r.pointer.present && r.pointer.blind, 'gap of 200 ms: cursor kept, blind');
r.feed(palm, 1); assert.ok(r.pointer.present && !r.pointer.blind); assert.equal(r.grab.state, 'open', 'back in control at once');
r.feed(undefined, 12); assert.ok(!r.pointer.present, 'gap of 400 ms: gone');
r = rig(STEADY_OFF).feed(palm, 10).feed(undefined, 1);
assert.ok(!r.pointer.present, 'old reading: an open palm drops its cursor at once');
// The gap length follows the knob.
r = rig({ ...ON, gapMs: 100 }).feed(palm, 10).feed(undefined, 4);
assert.ok(!r.pointer.present);

// Far-away hands are ignored; the guest's own hand is not.
const far = shrink(palm, 0.1);
assert.ok(palmSize(far, 640, 480) < ON.minSize && palmSize(palm, 640, 480) > ON.minSize);
r = rig(ON).feed(far, 10);
assert.ok(r.present.every(p => !p), 'a far hand never takes the cursor');
r = rig(STEADY_OFF).feed(far, 10);
assert.ok(r.present.at(-1), 'old reading: it does');
// With two hands in view, the far one is dropped before the choice (its world landmarks with it).
const grab2 = new Grab(TUNE_DEFAULTS, () => ON), two = new HandPointer({ anchor: 'palm', grab: grab2, predictMs: 0, steady: () => ON });
let t = 0;
for (let i = 0; i < 10; i++) { t += MS; two.update([far, palm], t, W, H, 640, 480, 0, 0, [far, flatWorld]); }
assert.ok(two.present); assert.equal(grab2.state, 'open');

// Smoothing can be changed live.
const e = new OneEuro(1, 0); e.filter(0, 0); const a = e.filter(10, 0.033);
const e2 = new OneEuro(1, 0); e2.filter(0, 0); e2.set(0.2, 0); const b = e2.filter(10, 0.033);
assert.ok(b < a, 'lower cutoff = calmer');

console.log('handSteady tests passed');
