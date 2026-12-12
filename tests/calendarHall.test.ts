// Q09-A calendar hall runtime (src/calendarHall.ts): the wall opening clock, chains re-laid from the drums to the wall lugs, the
// bake split, and the audience that walks in from queues outside and fills each stand once its wall is down.
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { InstancedMesh, Mesh, Scene, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { along, audienceWalks, calendarHallBakes, chainEnds, DOOR, HALL_WALLS, hallSeats, prepareCalendarHall, QUEUE, WALK, WALL_OPEN, wallOpening } from '../src/calendarHall.ts';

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

// Walk-in from outside (rex 2026-12-12): every walk starts in a queue outside the hall at its own door's steps, on the plaza, apart
// from every other; goes up the steps and through the door within its 2 m width; waits on the floor in its own place; climbs only
// once its stand is down, after everyone of a higher row in its column, no steeper than the treads; and ends on its seat.
// On the stop (src/tourBeat.ts BEAT_AT Q09A 3: the 10 s stay runs 3…13 s on the hall's clock, the longest 3…23 s) the queues are
// still outside as the camera arrives (hall clock 0), about two thirds sit within the stay and nearly all by the longest.
const walks = audienceWalks(seats);
seats.forEach((seat, k) => {
  const { outside, inside, climbAt, outsideLength } = walks[k], first = outside[0], last = inside[inside.length - 1], s = seat.wall === 'sea' ? -1 : 1;
  assert.ok(first.y === 0 && Math.abs(first.x) > QUEUE.foot && Math.sign(first.x) === Math.sign(seat.x), `queues outside ${first.toArray()}`);
  assert.ok(Math.abs(Math.abs(outside[3].z) - DOOR.z) < .9 && outside[3].y === DOOR.floor, 'through the door');
  assert.ok(Math.abs(last.x - seat.x) < 1e-9 && Math.abs(last.y - (2.2 + .38 * seat.row)) < 1e-9 && Math.abs(last.z - seat.z) < .5, 'ends at its seat');
  assert.ok([...outside.slice(1), ...inside].every(p => Math.sign(p.z) === s), 'stays on its own side');
  assert.ok(climbAt >= HALL_WALLS[seat.wall][1] && climbAt >= WALK.start + outsideLength / WALK.speed, 'climbs once down and arrived');
  const [foot, top] = inside.slice(-2);
  assert.ok(top.y - foot.y <= Math.hypot(top.z - foot.z, top.x - foot.x) * .38 / .816 + 1e-6, 'climbs no steeper than the treads');
  const higher = seats.findIndex((o, j) => o.wall === seat.wall && Math.round(o.x / .55) === Math.round(seat.x / .55) && o.row > seat.row && walks[j].climbAt > climbAt + .5);
  assert.ok(higher < 0, 'no one climbs past someone seated below');
});
const places = [...walks.map(w => w.outside[0]), ...walks.map(w => w.inside[0])];
for (let a = 0; a < places.length; a++) for (let b = a + 1; b < places.length; b++) assert.ok(places[a].distanceTo(places[b]) > .5, 'one place each, outside and on the floor');
const seatedBy = (t: number) => walks.filter(w => (t - w.climbAt) * WALK.speed >= w.insideLength).length;
const outsideAt = (t: number) => walks.filter(w => (t - WALK.start) * WALK.speed < w.outsideLength - 9).length;
assert.ok(seatedBy(13) > seats.length * .6 && seatedBy(23) > seats.length * .97, `seated by the stop's end ${seatedBy(13)} / ${seats.length}, by its longest ${seatedBy(23)}`);
assert.ok(outsideAt(0) > seats.length * .2 && seatedBy(3) === 0, `outside as the camera arrives ${outsideAt(0)}`);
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
