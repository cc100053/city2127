// Studio residents in place of baked block figures (rex 2026-12-15, src/bakedPeople.ts): the five rebuilt GLBs carry no figure
// materials, and every spot their builders recorded is a sensible place to stand or sit.
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { BAKED_PEOPLE } from '../src/bakedPeopleSpots.ts';

// Only figures use skin; cloth roles also cover furniture (glass-room sofas in the pod tower).
const FIGURE = /_skin(_b)?$/;
const materials = (path: string) => {
  const glb = readFileSync(new URL(`../asset/models/${path}`, import.meta.url));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
  return (json.materials ?? []).map((m: { name?: string }) => m.name ?? '');
};

for (const id of Object.keys(BAKED_PEOPLE)) {
  const figures = materials(`${id}/${id}.glb`).filter((name: string) => FIGURE.test(name));
  assert.deepEqual(figures, [], `${id}.glb still bakes block figures`);
  const { stand, seat } = BAKED_PEOPLE[id];
  assert.ok(stand.length + seat.length > 0, `${id} has residents`);
  for (const s of stand) {
    assert.equal(s.length, 5);
    assert.ok(s.every(Number.isFinite) && s[4] > .5 && s[4] < 1.2, `${id} stand spot ${s}`);
  }
  for (const s of seat) assert.ok(s.length === 4 && s.every(Number.isFinite) && s[1] > .3, `${id} seat spot ${s}`);
}

// Q05-C keeps its story: children playing in the snow under the cloud, adults round them, people on the benches.
const snow = BAKED_PEOPLE['q05c-snow-cloud-2127'];
const children = snow.stand.filter(s => s[4] < .85);
assert.ok(children.length >= 10 && children.every(([x, , z]) => Math.hypot(x, z) < 7), 'children in the snow');
assert.ok(snow.stand.length - children.length >= 8 && snow.seat.length >= 2, 'adults and bench sitters round them');
console.log('bakedPeople: ok', Object.fromEntries(Object.entries(BAKED_PEOPLE).map(([id, p]) => [id, p.stand.length + p.seat.length])));
