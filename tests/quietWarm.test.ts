// After a reload mid-journey the screen warms the models it skipped out of sight (src/quietWarm.ts, rex 2026-12-11): in the order
// given, a pick ahead of the rest, each mesh whole and as its cut clone, each texture once, nothing left on a clone.
import assert from './assert.ts';
import * as T from 'three';
import { createQuietWarm } from '../src/quietWarm.ts';
import { cutMaterial } from '../src/timeJumpCut.ts';
import { journeyModels, QUIET_MS, quietOrder, quietStart, quietWarmStage } from '../opening/screenRejoin.js';

const map = new T.Texture(), env = new T.Texture(), shared = new T.MeshStandardMaterial({ map, envMap: env });
function model(name: string, meshes: number, hidden = false) {
  const root = new T.Group();
  root.name = name; root.visible = !hidden;
  for (let i = 0; i < meshes; i++) root.add(Object.assign(new T.Mesh(new T.BoxGeometry(), i ? new T.MeshStandardMaterial() : shared), { name: `${name}-${i}` }));
  return root;
}
const a = model('q01a', 10, true), b = model('q02b', 3, true), c = model('q05c', 2);
const glow = new T.Points(new T.BufferGeometry(), new T.ShaderMaterial());
glow.name = 'q05c-glow'; c.add(glow);

const compiled: { name: string; key: string }[][] = [], uploads: T.Texture[] = [];
let clock = 0;
const warm = createQuietWarm({
  compile: items => { clock++; compiled.push(items.map(o => ({ name: o.name, key: [(o as T.Mesh).material].flat().map(m => m.customProgramCacheKey()).join() }))); },
  upload: texture => uploads.push(texture),
  now: () => clock,
});
warm.add([a, b, c]);
assert.equal(warm.left, 16, 'every drawable under the roots, hidden ones included (lotRuntime hides the models it does not show)');
warm.add([a]);
assert.equal(warm.left, 16, 'a root queued twice is queued once');
assert.equal(warm.step(0), 16, 'no budget: only the count');

// The guest picks Q05-C: its model goes ahead of all.
warm.add([c], true);
const left = warm.step(1);
assert.equal(left, 8, 'one batch of eight, then the budget is spent');
assert.deepEqual(compiled[0].slice(0, 4).map(i => i.name), ['q05c-0', 'q05c-1', 'q05c-glow', 'q01a-0'], 'the pick first, then the queue as it was');
assert.deepEqual(compiled[1].slice(0, 3).map(i => i.name), ['q05c-0', 'q05c-1', 'q01a-0'], 'then the cuttable meshes again, as their cut clones');
assert.ok(compiled[1].every(i => i.key.endsWith('|tjcut1')), 'compiled on the 2127 side clone');
assert.ok(c.children.every(m => !(m as T.Mesh & { material: T.Material }).material.customProgramCacheKey().includes('tjcut')), 'each mesh back on its own material');
assert.ok(uploads.includes(map) && !uploads.includes(env), 'the map uploads; the environment stays with the frame\'s PMREM');

// Then the order given: Q01's model before Q02's, in batches while the budget lasts.
clock = 0;
const timed = createQuietWarm({ compile: () => { clock += 2; }, upload: () => {}, now: () => clock });
timed.add([a, b]);
assert.equal(timed.step(QUIET_MS), 13 - 8, 'a batch of eight, then the budget is spent (two compiles of 2 ms)');
compiled.length = 0;
assert.equal(warm.step(Infinity), 0, 'the rest');
const order = compiled.filter((_, i) => i % 2 === 0).flatMap(batch => batch.map(i => i.name));
assert.deepEqual(order, [...a.children, ...b.children].slice(5).map(o => o.name), 'the rest of Q01\'s model, then Q02\'s');
assert.equal(uploads.filter(t => t === map).length, 1, 'a shared texture uploads once');
warm.add([c], true);
assert.equal(warm.left, 0, 'a pick already warmed is not queued again');

// A mesh drawn on its cut clone right now (the front is on it) is compiled as it is, never cloned again.
const cut = new T.Mesh(new T.BoxGeometry(), cutMaterial(new T.MeshStandardMaterial(), 1)), seen: string[] = [];
const once = createQuietWarm({ compile: items => seen.push(...items.map(o => (o as T.Mesh<T.BufferGeometry, T.Material>).material.customProgramCacheKey())), upload: () => {} });
once.add([cut]); once.step(Infinity);
assert.ok(seen.length === 1 && seen[0].endsWith('|tjcut1') && !seen[0].includes('tjcut1|'), 'one compile, on the clone it already draws');

// The screen's side: after rejoining a guest who answered Q05–Q08, the options their votes may have made the leaders come first,
// then the questions the next guest is likely drawn (after Q08 in turn: Q09, Q01, Q02, Q03 …), their own answers last.
const rejoined = { stops: [['Q05', 'B'], ['Q06', 'A'], ['Q07', 'C'], ['Q08', 'A']].map(([questionId, optionId]) => ({ questionId, optionId })) };
const ids = quietOrder(rejoined);
assert.equal(ids.length, 27, 'every option once');
assert.deepEqual(ids.slice(0, 8), ['Q05A', 'Q05C', 'Q06B', 'Q06C', 'Q07A', 'Q07B', 'Q08B', 'Q08C'], 'the leaders the rejoined guest may have changed');
assert.deepEqual(ids.slice(8, 20), ['Q09A', 'Q09B', 'Q09C', 'Q01A', 'Q01B', 'Q01C', 'Q02A', 'Q02B', 'Q02C', 'Q03A', 'Q03B', 'Q03C'], 'then the likely next draw');
assert.deepEqual(ids.slice(-4), ['Q05B', 'Q06A', 'Q07C', 'Q08A'], 'their own answers, warm already, last');
assert.deepEqual(quietOrder(null).slice(0, 3), ['Q01A', 'Q01B', 'Q01C'], 'nothing known: Q order');
assert.deepEqual(['city', 'fly-in', 'venue', 'journey', 'fly-back'].filter(quietWarmStage), ['city', 'venue'], 'idle and voting only');

// A normal live boot warms out of sight too (rex 2026-12-11); `&warm` keeps the old boot, and so does a page without the server.
assert.equal(quietStart({ live: true, full: false }), true, 'live boot: the idle city first, the models after');
assert.equal(quietStart({ live: true, full: true }), false, '&warm: all 27 before the veil');
assert.equal(quietStart({ live: false, full: false }), false, 'no server: nothing to wait for');
assert.deepEqual(quietOrder(null).slice(0, 12), ['Q01A', 'Q01B', 'Q01C', 'Q02A', 'Q02B', 'Q02C', 'Q03A', 'Q03B', 'Q03C', 'Q04A', 'Q04B', 'Q04C'],
  'a cold boot knows no journey: Q01–Q04 first, the draw of a run\'s first guest');

// A journey that starts before its turn came: its answers and the nine options on the ride warm at once, the rest stays queued.
const journey = { stops: [{ questionId: 'Q01', optionId: 'B' }, { questionId: 'Q02', optionId: 'A' }], shown: { Q01: 'B', Q02: 'A', Q03: 'C' } };
assert.deepEqual(journeyModels(journey), ['Q01B', 'Q02A', 'Q03C'], 'answers and the ride\'s options, once each');
assert.deepEqual(journeyModels(null), []);
const late = createQuietWarm({ compile: () => {}, upload: () => {} });
const first = model('q01b', 4, true), second = model('q02a', 3, true), rest = model('q09c', 5, true);
late.add([rest, first, second]);
late.step(0);
assert.equal(late.now([first, second]), 7, 'the guest\'s two models, whatever the budget');
assert.equal(late.left, 5, 'the others still wait for idle frames');
assert.equal(late.now([first]), 0, 'already warm: nothing again');
console.log('quietWarm: ok');
