// Guest character scan: the cues from drawn pictures with a known segmentation, and the vote. Photographs are judged outside the suite
// (docs/handoffs/guest-hologram-console.md).
import assert from 'node:assert/strict';
import { PART, readCues, voteLook, type Picture } from '../src/ui/scanLook.ts';

const W = 128, H = 128;
type Paint = [part: number, rgb: [number, number, number], x0: number, x1: number, y0: number, y1: number];
function draw(...paint: Paint[]): Picture {
  const pixels = new Uint8ClampedArray(W * H * 4).fill(128), parts = new Uint8Array(W * H);
  for (const [part, rgb, x0, x1, y0, y1] of paint) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { parts[y * W + x] = part; pixels.set(rgb, (y * W + x) * 4); }
  return { width: W, height: H, pixels, parts };
}
const skin: [number, number, number] = [205, 165, 140], dark: [number, number, number] = [35, 30, 30], red: [number, number, number] = [190, 30, 40];
const crown: Paint = [PART.hair, dark, 46, 82, 24, 42], face: Paint = [PART.face, skin, 48, 80, 38, 78], top: Paint = [PART.clothes, red, 24, 104, 84, 128];
const channels = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));

const plain = readCues(draw(crown, face, top))!;
assert.equal(plain.hair, 'short'); assert.equal(plain.tone, 'dark'); assert.equal(plain.glasses, false); assert.equal(plain.mask, false);
const [r, g, b] = channels(plain.top!);
assert.ok(r > 2 * g && r > 2 * b, `a red top stays red: ${plain.top}`);
assert.equal(readCues(draw([PART.hair, dark, 38, 90, 24, 110], face, top))!.hair, 'long');
const capped = readCues(draw([PART.other, [40, 60, 150], 44, 84, 14, 42], face, top))!, [cr, cg, cb] = channels(capped.cap!);
assert.equal(capped.hair, 'covered'); assert.ok(cb > cr + 40 && cb > cg, `a blue cap reads blue: ${capped.cap}`);
assert.equal(plain.cap, undefined, 'no cap colour without a cap');
assert.equal(readCues(draw(crown, face, [PART.other, dark, 50, 78, 50, 55], top))!.glasses, true, 'a rim with skin above and below');
// A fine frame under a fringe (rex's iPad, 2026-12-09): a thin line over both eyes with hair, not skin, above it.
const fringe: Paint = [PART.hair, dark, 48, 80, 38, 47];
assert.equal(readCues(draw(crown, face, fringe, [PART.other, dark, 50, 78, 52, 53], top))!.glasses, true, 'a thin frame under a fringe');
assert.equal(readCues(draw(crown, face, fringe, top))!.glasses, false, 'a fringe alone is no frame');
assert.equal(readCues(draw(crown, face, fringe, [PART.other, dark, 50, 60, 52, 53], top))!.glasses, false, 'a speck over one eye is no frame');
const masked = readCues(draw(crown, [PART.face, skin, 48, 80, 38, 60], [PART.other, [240, 240, 240], 48, 80, 60, 80], top))!;
assert.equal(masked.mask, true); assert.equal(masked.glasses, false, "a mask's edge is no rim");
// A deep green in a dim hall reads green, not black (rex's iPad, 2026-12-09); black cloth stays black.
const [gr, gg, gb] = channels(readCues(draw(crown, face, [PART.clothes, [30, 44, 34], 24, 104, 84, 128]))!.top!);
assert.ok(gg > gr * 1.2 && gg > gb * 1.1, `a deep green top stays green: ${[gr, gg, gb]}`);
const [kr, kg, kb] = channels(readCues(draw(crown, face, [PART.clothes, [27, 27, 29], 24, 104, 84, 128]))!.top!);
assert.ok(Math.max(kr, kg, kb) - Math.min(kr, kg, kb) < 4 && kr < 60, `a black top stays black: ${[kr, kg, kb]}`);
// The nearest person, not the one behind; nobody; a face without a visible top.
const two = readCues(draw(crown, face, top, [PART.face, skin, 4, 14, 20, 32], [PART.clothes, [20, 60, 200], 0, 20, 34, 70]))!;
assert.equal(two.top, plain.top);
// Two guests side by side (rex 2026-12-09): the one whose hand works the iPad, not simply the larger face.
const pair = draw([PART.hair, dark, 8, 40, 24, 42], [PART.face, skin, 10, 38, 38, 74], [PART.clothes, [20, 60, 200], 0, 46, 80, 128], crown, face, [PART.clothes, red, 46, 104, 84, 128]);
const blue = (c: string) => channels(c)[2] > channels(c)[0];
assert.ok(blue(readCues({ ...pair, hand: { x: 24 / W, y: .8 } })!.top!), 'the hand under the left guest picks the blue top');
assert.ok(!blue(readCues({ ...pair, hand: { x: 70 / W, y: .8 } })!.top!), 'the hand under the right guest picks the red top');
assert.ok(!blue(readCues(pair)!.top!), 'no hand: the larger face');
assert.equal(readCues(draw()), undefined);
assert.equal(readCues(draw([PART.face, skin, 60, 66, 60, 67])), undefined, 'a face far away is not the guest');
assert.equal(readCues(draw(crown, face))!.top, undefined);

// Votes: no top colour, no look; one odd picture does not win; an accessory needs two thirds.
assert.equal(voteLook([]), undefined);
assert.equal(voteLook([{ glasses: true, mask: false, hair: 'long' }]), undefined);
const seen = { top: '#c02030', hair: 'long' as const, tone: 'brown' as const, glasses: true, mask: false };
assert.deepEqual(voteLook([seen, { ...seen, top: '#be2232' }, { top: '#2040c0', hair: 'short', glasses: false, mask: true }])?.hair, 'long');
assert.ok(channels(voteLook([seen, { ...seen, top: '#be2232' }, { ...seen, top: '#2040c0' }])!.top)[0] > 150);
assert.equal(voteLook([seen, seen, { ...seen, glasses: false }])!.glasses, true);
assert.equal(voteLook([seen, { ...seen, glasses: false }])!.glasses, false);
console.log('guestLook tests passed');
