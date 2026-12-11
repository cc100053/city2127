// Q09-A calendar hall runtime (src/calendarHall.ts): the wall opening clock, chains re-laid from the drums to the wall lugs, the
// bake split, and the seated audience that fills each stand once its wall is down.
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { InstancedMesh, Mesh, Scene, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { along, calendarHallBakes, chainEnds, entryPath, HALL_WALLS, hallSeats, prepareCalendarHall, WALK, WALL_OPEN, wallOpening } from '../src/calendarHall.ts';

// Clock: both walls upright at the start, the sea wall first, both down by the end of the front window; −Infinity is open.
assert.deepEqual(wallOpening(0), { sea: 0, front: 0 });
assert.deepEqual(wallOpening(Infinity), { sea: 1, front: 1 });
assert.ok(wallOpening(3).sea > .4 && wallOpening(3).sea < .6 && wallOpening(1.8).front === 0, 'sea wall leads the front wall');
assert.deepEqual(wallOpening(HALL_WALLS.front[1]), { sea: 1, front: 1 });
// Live C→A: the hall's fade starts 2 s after the change at 5.12 s, so the front wall is down before the 13 s fly-out.
assert.ok(5.12 + 2 + HALL_WALLS.front[1] < 13, 'walls down before the headline fly-out');

// Seats: about 400 on the sea stand and 200 on the front stand, on the stands and clear of the aisles.
const seats = hallSeats(), sea = seats.filter(s => s.wall === 'sea'), front = seats.filter(s => s.wall === 'front');
assert.ok(sea.length > 330 && sea.length < 470 && front.length > 150 && front.length < 260, `seats ${sea.length} / ${front.length}`);
assert.ok(seats.every(s => Math.abs(s.x) < 17.6 && Math.abs(Math.abs(s.x) - 9) > .7), 'inside the end railings, out of the aisles');
assert.ok(sea.every(s => s.z < -6 && s.yaw === 0) && front.every(s => s.z > 6 && s.yaw === Math.PI), 'each stand faces the stage');

// Walk-in (rex 2026-12-11): every path starts out of sight (under the floor or behind an end tower), ends on the seat's own tread,
// never climbs more than one tread per 0.816 m, and is short enough to sit within 15 s of the stand settling.
for (const seat of seats) {
  const path = entryPath(seat), first = path[0], last = path[path.length - 1], s = seat.wall === 'sea' ? -1 : 1;
  assert.ok(first.y < 1 || Math.abs(first.x) > 20, `starts hidden ${first.toArray()}`);
  assert.ok(Math.abs(last.x - seat.x) < 1e-9 && Math.abs(last.y - (2.2 + .38 * seat.row)) < 1e-9 && Math.abs(last.z - seat.z) < .5, 'ends at its seat');
  const length = path.reduce((sum, p, i) => i ? sum + p.distanceTo(path[i - 1]) : 0, 0);
  assert.ok(length / (WALK.speed * .85) + WALK.spread + WALK.sit < 15, `seat row ${seat.row} x ${seat.x.toFixed(1)}: ${length.toFixed(1)} m`);
  assert.ok(Math.sign(path[path.length - 2].z) === s, 'stays on its own side');
}
const probe = new Vector3();
assert.ok(Math.abs(along([new Vector3(), new Vector3(0, 0, 2)], 1, probe)) < 1e-9 && probe.z === 1, 'heading +z is yaw 0');

const bytes = readFileSync(new URL('../asset/models/q08a-calendar-hall-2127/q08a-calendar-hall-2127.glb', import.meta.url));
const model = (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
// The open chain in the GLB runs from the drum's lower edge to the lug: chainEnds matches it at the open angle.
const glbChain = model.getObjectByName('q08a_chain_ne') as Mesh;
glbChain.geometry.computeBoundingBox();
const glbEnd = glbChain.position.clone().add(new Vector3(glbChain.geometry.boundingBox!.min.x, glbChain.geometry.boundingBox!.min.y, glbChain.geometry.boundingBox!.min.z));
const { start, end } = chainEnds(1, 'sea', 1);
assert.ok(start.distanceTo(glbChain.position) < .01, 'chain starts at the drum lower edge');
assert.ok(end.distanceTo(glbEnd) < .3, `open chain end ${end.toArray()} ~ GLB ${glbEnd.toArray()}`);
assert.ok(Math.abs((model.getObjectByName('q08a_wall_n')!.rotation.x) + WALL_OPEN) < 1e-3, 'GLB exported open at 65°');

const scene = new Scene();
scene.add(model);
const motion = prepareCalendarHall(model, scene);
assert.ok(motion, 'every runtime node is in the GLB');
assert.equal(model.getObjectByName('q08a_chain_link'), undefined, 'link template removed');
assert.equal(model.getObjectByName('q08a_chain_ne'), undefined, 'chain meshes replaced by the instanced links');
assert.equal(model.getObjectByName('q08a_streamer_ne')?.parent, model, 'streamers ride their chain from the model root');
let baked = 0, kept = 0;
model.traverse(o => { if (o instanceof Mesh && !(o instanceof InstancedMesh)) calendarHallBakes(o) ? baked++ : kept++; });
assert.ok(baked > 10 && kept > 10, `bake split ${baked} / ${kept}`);
const wallPart = model.getObjectByName('q08a_wall_n')!; let wallMesh: Mesh | undefined;
wallPart.traverse(o => { if (o instanceof Mesh) wallMesh ??= o; });
assert.equal(calendarHallBakes(wallMesh!), false, 'walls stay movable');

const links = model.getObjectByName('q08a_chain_links') as InstancedMesh, crowd = scene.getObjectByName('q08a-audience')!;
motion!(0, { level: 1, openAt: 0 }, false);
assert.ok(Math.abs(wallPart.rotation.x) < 1e-9, 'arrives closed');
const closed = links.count;
assert.ok(crowd.visible, 'the crowd group shows with the hall');
motion!(10, { level: 1, openAt: 0 }, false);
assert.ok(Math.abs(wallPart.rotation.x + WALL_OPEN) < 1e-9 && Math.abs(model.getObjectByName('q08a_wall_s')!.rotation.x - WALL_OPEN) < 1e-9, 'both walls down');
assert.ok(links.count > closed + 40, `chains pay out: ${closed} → ${links.count} links`);
assert.ok(Math.abs(model.getObjectByName('q08a_drum_ne')!.rotation.x) < 1e-9, 'drums at their open angle');
assert.ok(Math.abs(model.getObjectByName('q08a_counterweight_e')!.position.y - 4.5) < 1e-9, 'counterweights down');
motion!(10, { level: .5, openAt: 0 }, false);
assert.equal(crowd.visible, false, 'no people while the hall fades');
motion!(10, { level: 0, openAt: -Infinity }, true);
assert.equal(crowd.visible, false);

console.log('calendar hall tests passed');
