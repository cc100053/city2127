import assert from './assert.ts';
import { Color, NormalBlending, Vector3 } from 'three';
import { cameraV2 } from '../opening/cameraV2.js';
import { cometTails, CROSS_WINDOW, TAIL, TAIL_S, tailPoint, trailBeat, voteLightState } from '../opening/voteLights.js';
import { ORB_COLORS, ORB_STOP } from '../src/timeJumpOrbs.ts';

const route = cameraV2('A-fast');
for (const at of [0, .1, 2, 7.8, 11.35, 16.2]) {
  const lagged = trailBeat(at, TAIL_S, route);
  assert.equal(lagged, at < TAIL_S ? at - TAIL_S : route.rideBeat(at - TAIL_S));
  assert.equal(trailBeat(at, TAIL_S), at - TAIL_S);
}
assert.ok(Math.abs(trailBeat(11.35, TAIL_S, route) - (route.rideBeat(11.35) - TAIL_S)) > .1);

const colors = ORB_STOP.map(stop => ORB_COLORS[stop]), eye = new Vector3();
const tails = cometTails(4), { geometry, material } = tails.mesh;
const { position, offset, tint } = geometry.attributes;
const path = Array.from({ length: TAIL + 1 }, (_, k) => {
  const t = CROSS_WINDOW + trailBeat(0, k / TAIL * TAIL_S, route);
  return voteLightState(t, null, { colors }).map(({ pos, size, color }) => ({ pos, color, ...tailPoint(k, size, 1) }));
});
tails.update(path, eye);
assert.equal(material.blending, NormalBlending);
assert.equal(material.depthWrite, false);
assert.equal(geometry.index.count, 4 * TAIL * 6);
const vector = (attr, i) => new Vector3().fromBufferAttribute(attr, i);
for (let i = 0; i < 4; i++) {
  const base = i * (TAIL + 1) * 2;
  assert.ok(vector(tint, base).distanceTo(new Vector3(...new Color(colors[i]).toArray())) < 1e-6);
  assert.equal(tint.getW(base), 0, 'the flat end fades under its sprite');
  assert.ok(tint.getW(base + 2 * 10) > tint.getW(base + 2 * TAIL));
  for (let k = 0; k <= TAIL; k++) {
    const n = base + 2 * k;
    assert.ok(vector(position, n).distanceTo(path[k][i].pos) < 1e-6);
    assert.ok(vector(offset, n).add(vector(offset, n + 1)).length() < 1e-6);
    if (!k) continue;
    assert.ok(vector(offset, n).length() < vector(offset, n - 2).length());
    assert.ok(vector(offset, n).dot(vector(offset, n - 2)) >= -1e-8);
    assert.ok(tint.getW(n) <= path[k][i].level * 1.35 + 1e-6);
    const start = (i * TAIL + k - 1) * 6;
    assert.deepEqual([...geometry.index.array.slice(start, start + 6)], [n - 2, n - 1, n, n - 1, n + 1, n]);
  }
}
// Seeking from the landed state must not leave a stale orientation or a ghost at the pillar.
const edges = offset.array.slice();
tails.update(path.map(row => row.map(point => ({ ...point, pos: eye, level: 0 }))), eye);
assert.ok(offset.array.every(Number.isFinite));
assert.ok(tint.array.every((v, i) => i % 4 !== 3 || v === 0));
tails.update(path, eye);
assert.deepEqual(offset.array, edges);
console.log('orb trails: A-fast timing, glass handoff, four connected tapered ribbons and seek reset checked');
