// node --experimental-strip-types review2027/check.mjs
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { outfits, resident } from './cast.js';

assert.equal(outfits.length, 7);
for (const [i, [name]] of outfits.entries()) {
  const { root, pose } = resident(i);
  for (const stride of [-1, -.5, 0, .5, 1]) {
    pose(stride);
    const bounds = new Box3().setFromObject(root, true);
    assert.ok(Math.abs(bounds.min.y) < .001, name + ' sole height');
    assert.ok(bounds.max.y > (i === 6 ? 1 : 1.44) && bounds.max.y < 1.7, name + ' height');
  }
}
console.log('2027 wardrobe: six adults and child have ground contact');
