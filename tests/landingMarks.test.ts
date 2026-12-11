import assert from './assert.ts';
import { burst, passTime, popScale, ringAt, ringOf, RING_REACH, RING_S, WAVE_RING } from '../opening/landingMarks.js';

// The flash only starts at the landing and fades away.
assert.equal(burst(9.9, 10), 0);
assert.equal(burst(10, 10), 1);
assert.ok(burst(10.3, 10) < .4 && burst(11.5, 10) < .01);

// A ring grows out from the lot and fades, then is gone.
assert.equal(ringAt(9.99, 10), null);
const first = ringAt(10, 10)!;
assert.equal(first.radius, 6);
assert.equal(first.opacity, 1);
const late = ringAt(10 + RING_S * .9, 10)!;
assert.ok(late.radius > 60 && late.radius <= RING_REACH && late.opacity < .02);
assert.equal(ringAt(10 + RING_S + .01, 10), null);

// The number pops big and settles to its own size.
assert.equal(popScale(9, 10), 0);
assert.ok(Math.abs(popScale(10, 10) - 1.7) < 1e-9);
assert.ok(popScale(11.5, 10) < 1.01);

// The first time a growing wave reaches a distance; never, if it doesn't.
const radius = (t: number) => 100 * t;
assert.ok(Math.abs(passTime(250, radius, 0, 5)! - 2.5) < .03);
assert.equal(passTime(900, radius, 0, 5), null);

// The landing ring (the orb's colour) wins over the wave's white one.
assert.deepEqual(ringOf(5, 5, null, '#48c8ff'), { ...ringAt(5, 5)!, color: WAVE_RING });
assert.equal(ringOf(5, 5, 4.5, '#48c8ff')!.color, '#48c8ff');
assert.equal(ringOf(9, 5, 4.5, '#48c8ff'), null);
assert.equal(ringOf(9, null, null, '#48c8ff'), null);

console.log('landingMarks ok');
