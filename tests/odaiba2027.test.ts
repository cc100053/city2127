// The team's 2027 city as the time jump draws it (src/odaiba2027.ts): tree and lamp sizes, and windows that follow the hour.
import assert from './assert.ts';
import * as T from 'three';
import { emptyHeight, exitGlass, glow2027, ODAIBA_2027_CITY } from '../src/odaiba2027.ts';
import { isSharedRoot } from '../src/timeJump.ts';
import { DECK_TOP, edge, landing, landingWidth } from '../src/roadEdges27.ts';
import streets from '../src/transit27/streets.json' with { type: 'json' };
import { rainbowBridge } from '../src/layout.ts';
import { EARTH } from '../src/bayContext.ts';
import { boatPoses2027 } from '../src/movers2027.ts';
import { existsSync, readFileSync } from 'node:fs';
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

// R5: the 2027 far view (odaiba2027_backdrop.glb, loaded into z27-exhibition) has no Rainbow Bridge of its own, the shared
// bay context draws it; and it follows the bay's earth curve, so its clusters stand on the sea instead of floating over it.
{
  const glb = readFileSync(new URL('../asset/models/odaiba2027/odaiba2027_backdrop.glb', import.meta.url));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString());
  const bin = glb.subarray(28 + glb.readUInt32LE(12));
  const position = json.accessors[json.meshes[0].primitives[0].attributes.POSITION];
  const view = json.bufferViews[position.bufferView];
  const xyz = new Float32Array(bin.buffer, bin.byteOffset + (view.byteOffset ?? 0) + (position.byteOffset ?? 0), position.count * 3);
  const [sx, sz] = rainbowBridge.shibaura, [dx, dz] = rainbowBridge.daiba, span = Math.hypot(dx - sx, dz - sz);
  const ux = (dx - sx) / span, uz = (dz - sz) / span;
  const band = new Map<number, number>();
  let onBridge = 0;
  for (let i = 0; i < position.count; i++) {
    const x = xyz[i * 3], y = xyz[i * 3 + 1], z = xyz[i * 3 + 2];
    const along = (x - sx) * ux + (z - sz) * uz, across = Math.abs((x - sx) * -uz + (z - sz) * ux);
    if (across < 40 && along > -600 && along < span + 600 && y < 140) onBridge++;
    const d = Math.hypot(x, z), fall = Math.max(d - EARTH.plate, 0) ** 2 / (2 * EARTH.radius), k = Math.floor(d / 500);
    if (d > 2500) band.set(k, Math.min(band.get(k) ?? Infinity, y + fall));
  }
  assert.equal(onBridge, 0, 'no second Rainbow Bridge in the 2027 far view');
  assert.ok(band.size > 4 && [...band.values()].every(low => low < 2), 'far clusters sit on the curved sea, not above it');
  // Container cranes: a leg's foot is a small quad at sea level (y 0); each stands on the 2027 city's own ground or on a quay (top 1.5 m).
  const list = json.accessors[json.meshes[0].primitives[0].indices], at = json.bufferViews[list.bufferView];
  const index = new Uint16Array(bin.buffer.slice(bin.byteOffset + (at.byteOffset ?? 0), bin.byteOffset + (at.byteOffset ?? 0) + list.count * 2));
  const level = (i: number) => xyz[i * 3 + 1] + Math.max(Math.hypot(xyz[i * 3], xyz[i * 3 + 2]) - EARTH.plate, 0) ** 2 / (2 * EARTH.radius);
  const quay: number[][] = [], feet = new Set<string>();
  for (let i = 0; i < index.length; i += 3) {
    const t = [...index.subarray(i, i + 3)], p = t.map(v => [xyz[v * 3], xyz[v * 3 + 2]]);
    if (!p.every(([x, z]) => x > -700 && x < 700 && z > 1000 && z < 2800)) continue;
    if (t.every(v => Math.abs(level(v) - 1.5) < .01)) quay.push(p.flat());
    else for (const v of t) if (Math.abs(level(v)) < .3) feet.add(`${Math.round(xyz[v * 3])},${Math.round(xyz[v * 3 + 2])}`);
  }
  const inside = ([ax, az, bx, bz, cx, cz]: number[], x: number, z: number) => {
    const s = [(bx - ax) * (z - az) - (bz - az) * (x - ax), (cx - bx) * (z - bz) - (cz - bz) * (x - bx), (ax - cx) * (z - cz) - (az - cz) * (x - cx)];
    return s.every(v => v >= 0) || s.every(v => v <= 0);
  };
  const onQuay = (x: number, z: number) => quay.some(t => inside(t, x, z));
  // The Aomi ground runs from the Telecom Center (z 1150) to the plate's south end (z 1337).
  const onAomi = (x: number, z: number) => x > 440 && x < 510 && z > 1150 && z < 1337;
  const standing = [...feet].map(f => f.split(',').map(Number));
  assert.ok(standing.length >= 44, 'eleven cranes, four legs each');
  assert.deepEqual(standing.filter(([x, z]) => !onQuay(x, z) && !onAomi(x, z)), [], 'no container crane stands in open water');
  for (let t = 0; t < 900; t += 5) for (const boat of boatPoses2027(t)) for (const [dx, dz] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]])
    assert.ok(!onQuay(boat.x + dx, boat.z + dz), 'the crane quay keeps clear of the 2027 boats');
}
// The fly-out's window glass fades on its own: the material it shares with the city's other glass stays whole.
const shared = new T.MeshPhysicalMaterial({ transparent: true, opacity: .24 }), city = new T.Group(), pane = new T.Mesh(new T.BufferGeometry(), shared);
pane.name = 'FUJI27_HAL223_glass'; city.add(pane, new T.Mesh(new T.BufferGeometry(), shared));
const fade = exitGlass([city]), own = pane.material as T.Material;
fade(0); assert.ok(own !== shared && !own.visible && own.opacity === 0 && shared.visible && shared.opacity === .24, 'only the exit glass goes');
fade(1); assert.ok(own.visible && own.opacity === .24, 'and comes back whole');
console.log('odaiba2027: ok');
