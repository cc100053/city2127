import assert from './assert.ts';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene, Vector3 } from 'three';
import { createAnswerHolos } from '../src/answerHolo.ts';
import { cutUniforms } from '../src/timeJumpCut.ts';
import { HOLOGRAMS } from '../survey/src/shared/hologram.ts';
import { printDirection, answeringFor, cutsOf, cutTimes, LOT, lotAt, PICK_FLASH, printAt, SAMPLE_PICKS, sinceCut } from '../opening/answerBuild.js';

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
// Buried piles, below-water hulls and elevated buildings must not change which part of 2027 is cut.
cutUniforms.tjRadius.value = 0;
for (const [id, x, z, low, surface] of [
  ['Q06A', -406, 269, -15.888, 0], ['Q01C', -1300, -900, -17.84, -1.2], ['Q06A', -406, 269, 5, 0],
] as const) {
  const scene = new Scene(), model = new Group();
  model.name = HOLOGRAMS[id].root;
  const material = new MeshBasicMaterial();
  material.name = 'concrete';
  const mesh = new Mesh(new BoxGeometry(10, 40 - low, 10), material);
  mesh.position.set(x, (40 + low) / 2, z);
  model.add(mesh); scene.add(model);
  let cuts: readonly (readonly number[])[] = [];
  const holos = createAnswerHolos(scene, list => { cuts = list; });
  const [site] = holos.set([{ id, print: .5, level: 1 }]);
  assert.equal(site.base, Math.max(surface, low));
  assert.deepEqual(cuts[0], [site.centre[0], site.centre[2], site.radius * 1.1]);
  const ghost = holos.fx.getObjectByName('answer-holo-' + id)!;
  assert.equal(ghost.children[1].position.y, surface + .4);
  assert.ok(Math.abs(ghost.children[2].position.y - (site.base + site.top) / 2) < .001);
  assert.equal(mesh.position.y, (40 + low) / 2);
  // The lot stays clear while any of its circle is still 2027, and is given back once the wave has passed it all.
  const away = Math.hypot(site.centre[0], site.centre[2]);
  cutUniforms.tjRadius.value = away + 1; holos.set([{ id, print: 1, level: 1 }]);
  assert.equal(cuts.length, 1, 'half passed: still clear');
  cutUniforms.tjRadius.value = away + site.radius * 1.1 + 1; holos.set([{ id, print: 1, level: 1 }]);
  assert.equal(cuts.length, 0, 'passed: given back');
  cutUniforms.tjRadius.value = 0;
  holos.set([]);
  assert.equal(cuts.length, 0);
}
for (const id of Object.keys(HOLOGRAMS)) {
  const dir = printDirection(new Vector3(-56.6, -14, 62), id);
  assert.ok(dir.y > .4 && Math.abs(dir.length() - 1) < 1e-6, id);
  if (id === 'Q07A') assert.ok(dir.x === 0 && dir.z > 0);
  else assert.ok(Math.abs(dir.x / dir.z + 56.6 / 62) < 1e-6);
}
console.log('answerBuild: ok');
