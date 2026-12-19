// The team's 2027 city as the time jump draws it (src/odaiba2027.ts): tree and lamp sizes, and windows that follow the hour.
import assert from './assert.ts';
import * as T from 'three';
import { emptyHeight, exitGlass, glow2027, ODAIBA_2027_CITY } from '../src/odaiba2027.ts';
import { isSharedRoot } from '../src/timeJump.ts';
import { DECK_TOP, edge, landing, landingWidth } from '../src/roadEdges27.ts';
import streets from '../src/transit27/streets.json' with { type: 'json' };
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

assert.ok(ODAIBA_2027_CITY.every(part => existsSync(fileURLToPath(part.url)) && isSharedRoot(part.name)), 'the three GLBs are there and stay off the 2127 side');
assert.equal(emptyHeight('TREE27_round.012', { height_m: 6.2 }, 1.4), 6.2);
assert.equal(emptyHeight('TREE27_columnar.001', {}, 2), 22);
assert.equal(emptyHeight('LAMP27_bollard', {}, 1), 1);
assert.ok(glow2027('z27_block_WIN', 0) < .05 && glow2027('z27_block_WIN', 1) === 1, 'windows are dark at noon and lit at night');
assert.ok(glow2027('mp27_signs_WIN', 0) > glow2027('z27_block_WIN', 0), 'signs still read by day');

// The Rainbow Bridge ramp runs into the street lengthways, at its width and under its surface.
const lanes = streets.routes.map(row => row[1] as number[][]).filter(p => p.some(([x, y]) => Math.hypot(x - 598.3, y - 339.2) < 5));
assert.equal(lanes.length, 2, 'the ramp ends between two lanes');
const end = landing[landing.length - 1], before = landing[landing.length - 2], ramp = end.clone().sub(before).setY(0).normalize();
for (const lane of lanes) {
  const i = lane.findIndex(([x, y]) => Math.hypot(x - 598.3, y - 339.2) < 5), [a, b] = [lane[i], lane[i + 1]];
  const along = Math.hypot(b[0] - a[0], b[1] - a[1]);
  assert.ok(Math.abs((ramp.x * (b[0] - a[0]) - ramp.z * (b[1] - a[1])) / along) > .99, 'ramp and lane share a direction');
  assert.ok(end.y + DECK_TOP < a[2], 'the ramp ends under the street surface');
}
assert.ok(landingWidth(0) < 7 && landingWidth(200) === 20, 'four lanes narrow to the street');
// Keep left: each lane of the hotel bend lies on the left of its own heading; the car parks stay full.
for (let t = .05; t < 1; t += .1) {
  const c = edge(t, 0), ahead = edge(Math.min(1, t + .01), 0).sub(c), off = edge(t, 1.76).sub(c);
  assert.ok(ahead.z * off.x - ahead.x * off.z > 0, 'hotel bend keeps left');
}
assert.equal(streets.park.length, 1329);
// The fly-out's window glass fades on its own: the material it shares with the city's other glass stays whole.
const shared = new T.MeshPhysicalMaterial({ transparent: true, opacity: .24 }), city = new T.Group(), pane = new T.Mesh(new T.BufferGeometry(), shared);
pane.name = 'FUJI27_HAL223_glass'; city.add(pane, new T.Mesh(new T.BufferGeometry(), shared));
const fade = exitGlass([city]), own = pane.material as T.Material;
fade(0); assert.ok(own !== shared && !own.visible && own.opacity === 0 && shared.visible && shared.opacity === .24, 'only the exit glass goes');
fade(1); assert.ok(own.visible && own.opacity === .24, 'and comes back whole');
console.log('odaiba2027: ok');
