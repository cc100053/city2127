import assert from 'node:assert/strict';
import { Grab, handOpenness } from '../src/ui/hand/handGrab.ts';
import { HandPointer, type Landmark } from '../src/ui/hand/handPointer.ts';
import { synthHand } from '../src/ui/hand/handPose.ts';
import { TUNE_DEFAULTS } from '../src/ui/hand/ui/tune.ts';

const W = 1000, H = 800, MS = 33;
/** A hand closed by `curl` (0 = flat palm, 1 = fist) with its palm centre at (x, y). */
const hand = (x: number, y: number, curl: number): Landmark[] => {
  const open = synthHand(x, y, 'palm'), fist = synthHand(x, y, 'rest');
  return open.map((p, i) => ({ x: p.x + (fist[i].x - p.x) * curl, y: p.y + (fist[i].y - p.y) * curl }));
};
/** Feeds one hand (or none) per 33 ms result and collects the confirmed grabs. */
function rig() {
  const grab = new Grab(TUNE_DEFAULTS), pointer = new HandPointer({ anchor: 'palm', grab, predictMs: 0 });
  const r = {
    grab, pointer, t: 0, grabs: [] as { x: number; y: number }[],
    feed(lm?: Landmark[], n = 1) { for (let i = 0; i < n; i++) { r.t += MS; const up = pointer.update(lm ? [lm] : [], r.t, W, H); if (up.grabAt) r.grabs.push(up.grabAt); } return r; },
    /** Closes from flat to fist in `n` results, moving by (dx, dy) over the way. */
    close(x: number, y: number, n: number, dx = 0, dy = 0) { for (let i = 1; i <= n; i++) r.feed(hand(x + dx * i / n, y + dy * i / n, i / n)); return r; },
  };
  return r;
}
const palm = hand(0.5, 0.5, 0), fist = hand(0.5, 0.5, 1);

// Openness: pointing is not a grab; one loose finger does not prevent one.
assert.ok(handOpenness(palm) > 1.3 && handOpenness(fist) < 0.9);
const withFinger = (tip: number) => fist.map((p, i) => i <= tip && i > tip - 3 ? palm[i] : p);
assert.ok(handOpenness(withFinger(8)) > 1.15, 'index out = pointing');
assert.ok(handOpenness(withFinger(20)) < 1, 'a loose little finger is still a grab');

// Open palm, then a fist: exactly one grab, however long it is held; opening and closing again gives the next one.
let r = rig().feed(palm, 10);
assert.equal(r.grab.state, 'open');
r.close(0.5, 0.5, 6).feed(fist, 60);
assert.equal(r.grabs.length, 1); assert.equal(r.grab.state, 'closed');
r.feed(palm, 1).feed(fist, 5);
assert.equal(r.grabs.length, 1, 'one open-looking result inside a hold neither releases nor re-fires');
r.feed(palm, 6).close(0.5, 0.5, 6).feed(fist, 5);
assert.equal(r.grabs.length, 2);

// A loose grab counts; a half-closed hand ends as rest.
r = rig().feed(palm, 10); r.feed(hand(0.5, 0.5, 0.8), 6);
assert.ok(handOpenness(hand(0.5, 0.5, 0.8)) > handOpenness(fist)); assert.equal(r.grabs.length, 1, 'loose fist');
const half = Array.from({ length: 101 }, (_, i) => hand(0.5, 0.5, i / 100)).find(h => handOpenness(h) < 1.1)!;
r = rig().feed(palm, 10).feed(half, 40);
assert.equal(r.grabs.length, 0); assert.equal(r.grab.state, 'rest', 'half closed too long = rest');

// A fist that was never an open palm is rest, and so is one right after a glimpse of a palm.
r = rig().feed(fist, 30); assert.equal(r.grabs.length, 0); assert.equal(r.grab.state, 'rest');
r = rig().feed(palm, 2).feed(fist, 30); assert.equal(r.grabs.length, 0);
// A one-result fist is tracker noise.
r = rig().feed(palm, 10).feed(fist, 1).feed(palm, 10); assert.equal(r.grabs.length, 0); assert.equal(r.grab.state, 'open');

// A hand going away while it closes: lowered, moved aside, or out of the picture.
r = rig().feed(palm, 10).close(0.5, 0.5, 8, 0, 0.3).feed(hand(0.5, 0.8, 1), 20);
assert.equal(r.grabs.length, 0, 'lowered'); assert.equal(r.grab.state, 'rest');
r = rig().feed(palm, 10).close(0.5, 0.5, 8, 0.3, 0).feed(hand(0.8, 0.5, 1), 20);
assert.equal(r.grabs.length, 0, 'moved aside');
r = rig().feed(palm, 10).close(0.5, 0.5, 5).feed(undefined, 30);
assert.equal(r.grabs.length, 0, 'lost'); assert.equal(r.pointer.present, false);

// The cursor stands where the open palm pointed, although the palm drifts as it closes and while it holds.
r = rig().feed(palm, 20);
const before = r.pointer.cursorAt(r.t)!;
r.close(0.5, 0.5, 6, 0.03, 0.05).feed(hand(0.53, 0.55, 1), 10);
assert.equal(r.grabs.length, 1);
assert.ok(Math.hypot(r.grabs[0].x - before.x, r.grabs[0].y - before.y) < 1, 'selects where the palm pointed');
assert.deepEqual(r.pointer.cursorAt(r.t), r.grabs[0], 'frozen while held');

// The tracker drops the hand for a moment: the grab goes on (paused: blind) and does not fire again; a long gap ends it.
r.feed(undefined, 6);
assert.ok(r.pointer.present && r.pointer.blind); assert.deepEqual(r.pointer.cursorAt(r.t), r.grabs[0]);
r.feed(hand(0.53, 0.55, 1), 10);
assert.equal(r.pointer.blind, false); assert.equal(r.grab.state, 'closed'); assert.equal(r.grabs.length, 1);
r.feed(undefined, 15); assert.equal(r.pointer.present, false);
r.feed(hand(0.53, 0.55, 1), 20); assert.equal(r.grabs.length, 1, 'a fist coming back after a long gap selects nothing');
// Dropped just while it closed: the fist still has to be seen for the confirm time.
r = rig().feed(palm, 10).feed(undefined, 4); assert.equal(r.grabs.length, 0);
r.feed(fist, 2); assert.equal(r.grabs.length, 0); r.feed(fist, 4); assert.equal(r.grabs.length, 1);
// Another hand's fist selects nothing.
r = rig().feed(hand(0.75, 0.5, 0), 10).feed(hand(0.3, 0.5, 1), 20); assert.equal(r.grabs.length, 0);

// The lowest buttons (camera y 0.8) can be grabbed although the hand dips a little.
r = rig().feed(hand(0.5, 0.8, 0), 10).close(0.5, 0.8, 6, 0, 0.07).feed(hand(0.5, 0.87, 1), 10);
assert.equal(r.grabs.length, 1);
console.log('handGrab tests passed');
