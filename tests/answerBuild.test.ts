import assert from './assert.ts';
import { answeringFor, cutsOf, cutTimes, LOT, lotAt, PICK_FLASH, printAt, SAMPLE_PICKS, sinceCut } from '../opening/answerBuild.js';

// The four sample picks each get their lot, in order, and the venue holds between them.
const cuts = cutsOf(SAMPLE_PICKS);
assert.deepEqual(cuts, SAMPLE_PICKS.map(p => p + PICK_FLASH));
assert.equal(lotAt(cuts[0] - .01, cuts), null);
assert.deepEqual(lotAt(cuts[0] + 1, cuts), { index: 0, e: 1 });
assert.equal(lotAt(cuts[0] + LOT + .01, cuts), null);
assert.equal(lotAt(cuts[3] + LOT - .01, cuts)?.index, 3);
// The send waits for the last cut back.
assert.ok(answeringFor(SAMPLE_PICKS) > cuts[3] + LOT);

// A quick pick cuts lot to lot: no cut back to the venue in between, and the later lot owns the screen.
const quick = cutsOf([1, 2.5]);
assert.equal(lotAt(quick[1] + .1, quick)?.index, 1);
assert.deepEqual(cutTimes(quick), [quick[0], quick[1], quick[1] + LOT]);
assert.ok(sinceCut(quick[0] + LOT + .01, quick) > .5, 'no flash for a cut back that never happens');
assert.ok(Math.abs(sinceCut(quick[1] + .1, quick) - .1) < 1e-9);

// The print: nothing until the ring lands, all of it at the end of the print, and past 1 while the line settles.
assert.equal(printAt(0), 0);
assert.equal(printAt(.3), 0);
assert.ok(Math.abs(printAt(2.8) - 1) < 1e-9);
assert.ok(printAt(LOT) > 1);
console.log('answerBuild: ok');
