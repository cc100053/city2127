import * as T from 'three';
import assert from './assert.ts';
import { CROSS_WINDOW, FUJI_EXIT, holoArrivalShot } from '../opening/holoCamera.js';
import { HERO_SETTLED_POSITION, HERO_TARGET, heroSettledCamera } from '../src/heroCamera.ts';
import { cameraV2 } from '../opening/cameraV2.js';
import { ridePose } from '../src/timeJumpRide.ts';
import { routes, dockMotion, AIR_SCALE, wingedAirTaxiParts } from '../src/mobility.ts';
import { createTimeJump, WAVE_REACH } from '../src/timeJump.ts';
import { centre, radius, stationY, verticalStudy } from '../src/fujiVertical.ts';
import { talkGroups } from '../src/occupants.ts';
import { forumAperture } from '../src/fujiRooms.ts';
import { chrome, futureLight, trim } from '../src/cityRig.ts';
import { SPHERE_DOCK } from '../src/layout.ts';
import { guestAt } from '../src/guestJourney.ts';
import { ROTATION_SET } from '../src/devRotation.ts';
import { tourStops } from '../src/timeJumpTour.ts';
import { journeyPlan } from '../survey/src/shared/timeJump.ts';
import { voteLightHandoff } from '../opening/voteLights.js';
import { ORB_COLORS, ORB_STOP, orbState } from '../src/timeJumpOrbs.ts';
import { ARCH, inCivic } from '../src/megaFootprints.ts';

const shape = process.argv[2] ?? 'original';
if (shape !== 'A' && shape !== 'B' && shape !== 'original') throw new Error('Expected original, A or B');
const study = verticalStudy(false, shape);
const { lift } = study;
study.updateMatrixWorld();
// Sweep each rigid car in its own frame. The bounding box includes the roof,
// door bars and light strips. Test triangles, since a bent tube surrounds the car.
assert.equal(study.vehicles.length, 4);
const obstacles: { box: T.Box3; mesh: T.Mesh }[] = [];
for (const part of study.children) {
  if (study.vehicles.some(({ body }) => body === part)) continue;
  part.traverse(mesh => {
    if (mesh instanceof T.Mesh) obstacles.push({ box: new T.Box3().setFromObject(mesh, true), mesh });
  });
}
const swept: T.Box3[] = [];
for (const { body, path, place } of study.vehicles) {
  const copy = body.clone();
  copy.position.set(0, 0, 0);
  copy.quaternion.identity();
  const local = new T.Box3().setFromObject(copy, true);
  local.expandByScalar(0.06);
  const envelope = new T.Box3();
  const frame = new T.Matrix4(), transform = new T.Matrix4(), tri = new T.Triangle();
  const probe = new T.Object3D();
  const steps = Math.ceil(path.getLength() / 0.1);
  for (let i = 0; i <= steps; i++) {
    place(probe, i / steps);
    probe.updateMatrix();
    const world = local.clone().applyMatrix4(probe.matrix);
    envelope.union(world);
    frame.copy(probe.matrix).invert();
    for (const { box, mesh } of obstacles) {
      if (!box.intersectsBox(world)) continue;
      transform.multiplyMatrices(frame, mesh.matrixWorld);
      const { index, attributes } = mesh.geometry;
      const pos = attributes.position;
      for (let j = 0; j < (index?.count ?? pos.count); j += 3) {
        if (index) tri.setFromAttributeAndIndices(pos, index.getX(j), index.getX(j + 1), index.getX(j + 2));
        else tri.setFromAttributeAndIndices(pos, j, j + 1, j + 2);
        tri.a.applyMatrix4(transform);
        tri.b.applyMatrix4(transform);
        tri.c.applyMatrix4(transform);
        if (local.intersectsTriangle(tri)) assert.fail(body.name + ' at ' + probe.position.toArray() + ' hits ' + mesh.name);
      }
    }
  }
  for (const other of swept) assert.ok(!other.intersectsBox(envelope), 'independent vehicle corridors');
  swept.push(envelope);
}

const platforms = study.children.filter(o => o.name === 'platform');
assert.equal(platforms.length, 4);
for (const { body, path } of study.vehicles) {
  for (const t of [0, 1]) {
    const p = path.getPointAt(t);
    if (body.name === 'tube car') {
      assert.ok(Math.abs(path.getTangentAt(t).y) < 0.001, 'level stop');
      const hit = new T.Raycaster(p, new T.Vector3(0, -1, 0)).intersectObjects(platforms)[0];
      assert.ok(hit && Math.abs(hit.distance - 1.55) < 0.001, 'car centred over platform');
    } else {
      const landing = platforms.find(o => Math.abs(o.position.x - p.x) < 0.01 && Math.abs(o.position.y + 2.2 - p.y) < 0.01);
      assert.ok(landing && Math.abs(Math.abs(landing.position.z - p.z) - 6.5) < 0.001, 'lift beside platform');
    }
  }
}
// The parked craft uses the city's full wingspan. Check its support and the
// clear exit over the bay-facing lip, including the apron lights and rails.
const parked = new T.Box3();
for (const { box, mesh } of obstacles) if (mesh.name === 'parked taxi') parked.union(box);
const pad = new T.Box3().setFromObject(study.getObjectByName('berth pad')!, true);
assert.ok(Math.abs(parked.max.x - parked.min.x - 22) < 0.01 && Math.abs(parked.min.y - pad.max.y) < 0.01);
// Rise above the raised perimeter before moving forward.
parked.min.z = 10;
parked.min.y += 0.25;
parked.max.y += 0.25;
for (const { box, mesh } of obstacles) {
  if (mesh.name !== 'parked taxi') assert.ok(!parked.intersectsBox(box), mesh.name);
}

// Test the six moving riders at their instance transforms below, not the fleet's cached bounds.
const parts = study.children.filter((o) => o !== lift.riders)
  .map((o) => ({ name: o.name, box: new T.Box3().setFromObject(o, true) }));
const isGlobe = (o: { name: string }) => o.name.startsWith('sphere');
const shell = parts.filter((p) => !isGlobe(p) && p.name !== 'hatch');
const gap = (p: T.Vector3, list = shell) => Math.min(...list.map((o) => o.box.distanceToPoint(p)));
// A tube's box includes the empty space inside its bend. Use its actual triangles here.
const curved = (o: { name: string }) => o.name === 'tube' || o.name === 'coupling';
let sphereGap =
  gap(
    centre,
    shell.filter((o) => !curved(o))
  ) - radius;
for (const tube of study.children.filter(curved)) {
  const geo = (tube as T.Mesh).geometry.toNonIndexed().applyMatrix4(tube.matrixWorld);
  const tri = new T.Triangle(),
    point = new T.Vector3();
  for (let i = 0; i < geo.attributes.position.count; i += 3) {
    tri.setFromAttributeAndIndices(geo.attributes.position, i, i + 1, i + 2);
    sphereGap = Math.min(sphereGap, tri.closestPointToPoint(centre, point).distanceTo(centre) - radius);
  }
}
assert.ok(sphereGap > 3);
for (const side of [-1, 1]) {
  const array = new T.Box3();
  for (const p of parts)
    if (p.name === 'ring' && (p.box.min.x - centre.x) * side > 0) array.union(p.box);
  const axis = array.getCenter(new T.Vector3());
  assert.ok(array.distanceToPoint(centre) > radius + 4 && array.max.y - array.min.y >= 24);
  assert.ok(Math.hypot(axis.y - centre.y, axis.z - centre.z) < 0.05, 'magnetic array aligned with globe');
  // Trace outwards from the air gap. Both light channels must face the
  // sphere without the pole shoe or the tower covering them.
  for (const r of [7.3, 11.8]) for (let i = 0; i < 12; i++) {
    const a = (i + 0.3) * Math.PI / 6;
    const from = centre.clone().add(new T.Vector3(side * 38, r * Math.sin(a), r * Math.cos(a)));
    const hit = new T.Raycaster(from, new T.Vector3(side, 0, 0), 0, 10).intersectObject(study)[0];
    assert.ok(hit?.object.name === 'ring' && (hit.object as T.Mesh).material === study.field, 'visible stator light');
  }
}
// R11 keeps the studio's inner edge fixed and the second window faces the bay.
const studioFace = parts.find(o => o.name === 'studio glass')!.box;
assert.ok(Math.abs(studioFace.min.x - 63) < 0.01);
assert.ok(Math.abs(studioFace.max.x - (shape === 'B' ? 142 : shape === 'A' ? 137 : 129)) < 0.01);
assert.equal(!!study.getObjectByName('arcade roof'), shape !== 'original');
assert.equal(!!study.getObjectByName('bay glass'), shape === 'B');
if (shape === 'B') {
  // The double-height centre stays open all the way to the acoustic wall.
  for (const x of [-62, -58.8, -55.6]) {
    for (const y of [138, 144, 151]) {
      const ray = new T.Raycaster(new T.Vector3(x, y, 20), new T.Vector3(0, 0, 1));
      const [glass, ...hits] = ray.intersectObject(study);
      const rear = hits.find(hit => hit.object !== glass.object)!;
      assert.equal(glass.object.name, 'bay glass');
      assert.ok(rear.distance - glass.distance > 8 && ['bay slat', 'bay lining'].includes(rear.object.name));
    }
  }
  const sides = parts.filter(p => p.name === 'bay gallery');
  assert.equal(sides.length, 4);
  assert.ok(sides.every(p => p.box.max.z - p.box.min.z >= 8));
  assert.ok(parts.filter(p => p.name === 'waveform').every(p => p.box.max.y - p.box.min.y < 10));
  // The two silver returns leave 44% of each original 15 degree truss exposed.
  const cheeks = study.children.filter(o => o.name === 'sphere cheek');
  assert.equal(cheeks.length, 28);
  for (const cheek of cheeks) {
    const { phiLength } = ((cheek as T.Mesh).geometry as T.SphereGeometry).parameters;
    assert.ok(Math.abs((phiLength + 0.002) / (Math.PI / 12) - 0.28) < 1e-6);
  }
}
const plaza = parts.find((o) => o.name === 'plaza')!.box;
assert.ok(plaza.min.y <= 0 && plaza.max.y > 0);
for (const p of parts) {
  for (const { x, z } of [p.box.min, p.box.max]) assert.ok(inCivic(x, z), p.name);
  if (p.name === 'pier') assert.ok(p.box.min.y <= plaza.max.y);
}
assert.ok(plaza.distanceToPoint(new T.Vector3(ARCH.b[0], 0, ARCH.b[1])) > ARCH.footRadius);
assert.ok(centre.distanceTo(new T.Vector3(...SPHERE_DOCK)) > radius + 4);
const station = study.getObjectByName('station')!,
  shuttle = study.getObjectByName('shuttle')!;
for (const part of [station, shuttle, study.getObjectByName('hatch')!]) {
  assert.equal(part.position.x, centre.x);
  assert.equal(part.position.z, centre.z);
}
const cabin = new T.Box3().setFromObject(shuttle, true);
assert.ok(Math.abs(cabin.min.y - (stationY + 0.01)) < 0.001 && centre.y - radius - 0.25 - cabin.max.y > 15);

// Sample the actual cabin footprint through the open shutters up to the upper stop.
const globe = study.children.filter((o) => isGlobe(o) || o.name === 'hatch');
for (const o of globe) o.traverse((mesh) => { if (mesh instanceof T.Mesh) mesh.geometry.computeBoundingBox(); });
const berth = new T.Raycaster(new T.Vector3(...SPHERE_DOCK), new T.Vector3(0, -1, 0)).intersectObjects(globe)[0];
assert.ok(berth && Math.abs(berth.point.y - centre.y - radius) < 0.4, 'roof below taxi berth');
const cabinSize = cabin.getSize(new T.Vector3());
const upper = centre.y - 23;
assert.ok(Math.abs(cabinSize.x - 5) < 0.01 && Math.abs(cabinSize.y - 3.2) < 0.01);
function seek(t: number, reduced = false) {
  lift.update(t, reduced);
  study.updateMatrixWorld();
}
seek(10.5);
for (let i = 0; i <= 16; i++) {
  const a = (i * Math.PI) / 8;
  const r = i === 0 ? 0 : cabinSize.x / 2;
  const from = new T.Vector3(centre.x + r * Math.cos(a), cabin.max.y, centre.z + r * Math.sin(a));
  const up = new T.Raycaster(from, new T.Vector3(0, 1, 0), 0, upper + 3.04 - from.y);
  assert.equal(up.intersectObjects(globe).length, 0, 'clear cabin opening');
}
seek(0);

// Test the real moving pieces at 10 Hz, including the return journey. The two
// landings are on opposite sides. Cast from outside so one-sided glass counts.
assert.equal(lift.riders.count, 6);
assert.equal(lift.leaves.length, 2);
assert.equal(lift.doors.length, 4);
assert.equal(lift.gates.length, 2);
const down = new T.Vector3(0, -1, 0);
const landing = study.children.filter((o) => ['station', 'sphere landing', 'sphere sill', 'boarding ramp'].includes(o.name));
const support = [shuttle, ...landing, ...lift.gates, ...lift.leaves];
function snapshot(model = study) {
  const { cabin, doors, gates, leaves, riders } = model.lift;
  return [...[cabin, ...doors, ...gates, ...leaves].flatMap((o) => o.matrixWorld.toArray()), ...riders.instanceMatrix.array];
}
const initial = snapshot();
const lower = stationY + 0.17;
const feet = Array.from({ length: 6 }, () => new T.Vector3());
const facing = new T.Vector3();
const rider = new T.Matrix4();
let lastY = lower;
for (let step = 0; step <= 400; step++) {
  const t = step / 10, u = Math.min(t, 40 - t);
  seek(t);
  const y = shuttle.position.y;
  assert.ok(Math.abs(y - lastY) < 0.85 && (y - lastY) * (20 - t) >= -1e-7, 'continuous ascent and descent');
  lastY = y;
  if (u <= 6 || u >= 15) assert.ok(Math.abs(y - (u <= 6 ? lower : upper)) < 0.001, 'locked to landing');
  if (u >= 5 && u <= 15) {
    assert.ok([...lift.doors, ...lift.gates].every((o) => Math.abs(o.rotation.y) < 1e-6), 'doors closed in transit');
  }
  for (const leaf of lift.leaves) {
    const box = new T.Box3().setFromObject(leaf, true);
    if (box.max.y >= y - 0.16 && box.min.y <= y + 3.04)
      assert.ok(box.distanceToPoint(new T.Vector3(centre.x, box.min.y, centre.z)) > 2.5, 'hatch clear of cabin');
  }
  if (u <= 7 || u >= 15) {
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      const from = new T.Vector3(centre.x + dx, centre.y - radius + 2, centre.z + dz);
      assert.ok(new T.Raycaster(from, down, 0, 4).intersectObjects(lift.leaves).length, 'hatch sealed at berth');
    }
  }
  for (let i = 0; i < feet.length; i++) {
    lift.riders.getMatrixAt(i, rider);
    const p = new T.Vector3().setFromMatrixPosition(rider);
    assert.ok(rider.determinant() > 0.5, 'visible rider');
    if (i === 0) {
      const direction = new T.Vector3().setFromMatrixColumn(rider, 2).normalize();
      if (step) assert.ok(facing.dot(direction) > 0.8, 'turn continuously across cycle boundary');
      facing.copy(direction);
    }
    if (step) assert.ok(p.distanceTo(feet[i]) < 0.85, 'continuous passenger path');
    feet[i].copy(p);
    for (let j = 0; j < i; j++) assert.ok(p.distanceTo(feet[j]) > 0.7, 'separate passenger places');
    if (u === 0) assert.ok(p.x < centre.x - 3, 'waiting on station');
    if (u === 20) assert.ok(p.x > centre.x + 3, 'arrived in theatre');
    if (u >= 4 && u <= 16) {
      assert.ok(Math.abs(p.y - y) < 0.002 && Math.hypot(p.x - centre.x, p.z - centre.z) < 2, 'inside cabin');
    }
    // Allow a shoe to bridge the sill. A nearer surface here would intrude
    // into the rider's 1.95 m standing envelope.
    assert.ok([0, -0.1, 0.1].some((dx) => {
      const from = new T.Vector3(p.x + dx, p.y + 1.95, p.z);
      const hit = new T.Raycaster(from, down, 0, 2.01).intersectObjects(support)[0];
      return hit && Math.abs(hit.distance - 1.95) < 0.06;
    }), 'supported passenger with headroom at ' + t + ' s');
  }
}
assert.deepEqual(snapshot(), initial, 'cycle closes');
for (const dz of [-0.52, 0.52]) {
  const from = new T.Vector3(centre.x + 3.4, upper + 1, centre.z + dz);
  const ray = new T.Raycaster(from, new T.Vector3(-1, 0, 0), 0, 2);
  assert.ok(ray.intersectObjects(lift.gates).length, 'upper landing guarded when cabin absent');
}
for (const side of [-1, 1]) {
  for (const t of [side < 0 ? 2 : 18, 10]) {
    seek(t);
    for (const dz of [-0.76, -0.28, 0.28, 0.76]) for (const h of [0.1, 1, 1.9]) {
      const from = new T.Vector3(centre.x + side * 3.4, shuttle.position.y + h, centre.z + dz);
      const hits = new T.Raycaster(from, new T.Vector3(-side, 0, 0), 0, 2).intersectObjects([shuttle, ...lift.gates]);
      assert.equal(hits.length === 0, t !== 10, 'two clear lanes only at correct stop');
    }
  }
}
seek(11);
const midFlight = snapshot();
seek(20);
seek(11);
assert.deepEqual(snapshot(), midFlight, 'seek independent of previous frame');
seek(11, true);
assert.deepEqual(snapshot(), initial, 'reduced motion parks at station');
seek(0);

// Orthographic bay view of the isolated globe. Find the first opaque surface
// behind a real near pane, since the occupants themselves are published separately.
function bayView(x: number, y: number) {
  const from = new T.Vector3(x, y, centre.z - radius - 1);
  const hits = new T.Raycaster(from, new T.Vector3(0, 0, 1)).intersectObjects(globe);
  if (hits[0]?.object.name !== 'sphere glass') return;
  const material = (hits[0].object as T.Mesh<T.BufferGeometry, T.Material>).material;
  assert.ok(material.transparent && material.opacity > 0 && material.opacity < 1);
  return { pane: hits[0].point.z, solid: hits.find((hit) => !(hit.object as T.Mesh).material.transparent) };
}
const audience = study.occupants.spots.filter((s) => s.at.y > stationY && s.mode === 'audience' && s.seated);
assert.ok(audience.some(({ at }) => {
  const view = bayView(at.x, at.y + 1);
  return view && view.pane < at.z && (view.solid?.point.z ?? Infinity) > at.z;
}), 'audience visible behind glazing');
const offsets = [-7, -4, -1, 2, 5, 8];
assert.ok(offsets.some((x) => bayView(centre.x + x, centre.y - 21.5)), 'lower strip window');
assert.ok(offsets.some((x) => {
  for (let y = -6.5; y <= 3.5; y += 0.5) {
    const view = bayView(centre.x + x, centre.y + y);
    if (view?.solid?.object.name === 'sphere stage' && view.solid.point.z - view.pane > 10) return true;
  }
  return false;
}), 'stage visible in depth');

// Trace through each new facade to the actual work surface or set behind it.
for (const [from, direction, pane, target, depth] of [
  [[-80, 161.3, 60.4], [1, 0, 0], 'suite glass', 'monitor glow', 1.7],
  [[-80, 161.3, 86.4], [1, 0, 0], 'suite glass', 'monitor glow', 1.7],
  [[-80, 145, 49.83], [1, 0, 0], 'pane', 'mezzanine', .45],
  [[-80, 145, 90.83], [1, 0, 0], 'pane', 'mezzanine', .45],
  [[99, 143, 20], [0, 0, 1], 'studio glass', 'waveform', 20],
] as const) {
  const hits = new T.Raycaster(new T.Vector3(...from), new T.Vector3(...direction)).intersectObject(study);
  assert.equal(hits[0]?.object.name, pane);
  const firstSolid = hits.find(hit => !(hit.object as T.Mesh).material.transparent);
  assert.equal(firstSolid?.object.name, target);
  assert.ok(firstSolid && firstSolid.distance - hits[0].distance > depth);
}
const crew = study.occupants.spots.filter(s => s.crowd === 'staff' && s.at.y > stationY && (s.at.x < -40 || s.at.x > 90));
assert.equal(crew.length, 16);
for (const { at } of crew) {
  const ray = new T.Raycaster(at.clone().setY(at.y + 1.95), down, 0, 2);
  const floor = ray.intersectObject(study)[0];
  assert.ok(floor && Math.abs(floor.point.y - at.y) < .001, 'staff standing on a clear floor at ' + at.toArray());
  assert.equal(floor.object.name, at.x > 90 ? 'dais' : at.y > 145 ? 'mezzanine' : 'gallery plinth');
}

// Check the actual triangle surfaces of public routes including their endpoints.
const publicParts = study.children.filter((o) =>
  [
    'garden',
    'promenade',
    'forum garden',
    'podium',
    'garden floor',
    'plaza',
    'terrace',
    'soffit',
    'fascia',
    'tube',
    'gallery',
    'fork',
    'arcade',
    'upper arcade',
    'pavilion',
    'garden soffit',
    'bridge',
  ].includes(o.name)
);
for (const group of publicParts)
  group.traverse((o) => {
    if (o instanceof T.Mesh) o.geometry.computeBoundingBox();
  });
function supportAt(at: T.Vector3, names: string[], height = 1.95) {
  const ray = new T.Raycaster(at.clone().setY(at.y + height), down, 0, height + 0.02);
  const hit = ray.intersectObjects(publicParts)[0];
  assert.ok(
    hit && names.includes(hit.object.name) && Math.abs(hit.point.y - at.y) < 0.001,
    'expected ' + names + ' at ' + at.toArray() + ', got ' + hit?.object.name + ' ' + hit?.point.toArray()
  );
}
const spots = study.occupants.spots;
const passengers = new Set<typeof spots[number]>();
for (const platform of platforms) {
  const bounds = new T.Box3().setFromObject(platform, true).expandByScalar(.001);
  const waiting = spots.filter(s => bounds.containsPoint(s.at));
  assert.equal(waiting.length, shape === 'B' ? 3 : 0);
  assert.equal(waiting.filter(s => s.seated).length, shape === 'B' ? 2 : 0);
  for (const s of waiting) {
    passengers.add(s);
    const hit = new T.Raycaster(s.at.clone().setY(s.at.y + 1.95), down, 0, 2).intersectObject(study)[0];
    assert.equal(hit.object.name, s.seated ? 'bench' : 'platform');
    assert.ok(Math.abs(hit.point.y - s.at.y - (s.seated ? 0.45 : 0)) < .001);
    assert.ok(Math.abs(s.at.z - platform.position.z) > 2.5, 'off the car corridor');
  }
}
if (shape === 'B') {
  const { groups } = talkGroups(spots);
  assert.ok(groups.some(g => g.length === 3 && g.every(i => spots[i].at.y === centre.y - 1.5)), 'stage discussion');
  assert.equal(groups.filter(g => g.length === 3 && g.every(i => spots[i].seated)).length, 6, 'three-seat tables');
  const pairs = groups.filter(g => g.length === 2 && g.every(i => {
    const { at, seated } = spots[i];
    return !seated && at.x > 60 && at.y > 26.4 && at.y < 70.4 && at.y !== 48.4;
  }));
  assert.equal(pairs.length, 5);
  for (const pair of pairs) for (const i of pair) supportAt(spots[i].at, ['rest landing']);
  assert.ok(audience.some(s => Math.abs(Math.sin(s.yaw - Math.atan2(s.at.x - centre.x, s.at.z - centre.z))) > .3));
}
const visitors = spots.filter(s => s.at.y < stationY && !passengers.has(s));
assert.equal(visitors.length, shape === 'B' ? 131 : 108);
for (const s of visitors) {
  if (!s.seated) supportAt(s.at, s.at.x > 70 && s.at.y > 20 ? ['terrace', 'rest landing'] : ['stage', 'rest landing']);
  else {
    supportAt(s.at.clone().setY(s.at.y + 0.48), ['seat', 'forum seat'], 1.47);
    const feet = s.at.clone().add(new T.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw)).multiplyScalar(0.33));
    supportAt(feet, ['plaza', 'terrace', 'garden floor', 'forum seat'], 0.38);
  }
}
// Follow the rail ends to other panels, the gallery wall or the lower
// landing. Never infer a closed guard from its enclosing rectangle.
const slabs = publicParts.filter((o) => ['terrace', 'garden floor', 'plaza', 'podium'].includes(o.name));
if (shape === 'B') {
  const forum = study.getObjectByName('forum garden')!;
  const stairs = forum.children.filter(o => o.name === 'forum stair');
  const landings = forum.children.filter(o => o.name === 'stair landing');
  slabs.push(...landings);
  assert.equal(landings.length, 8);
  assert.equal(stairs.length, 128);
  assert.equal(forum.children.filter(o => o.name === 'tier').length, 18);
  assert.equal(study.children.filter(o => o.name === 'hall roof').length, 4);
  // Check the centreline of the promenade including its four crossings.
  const probe = new T.Raycaster();
  for (let i = 0; i < 180; i++) {
    const a = i * Math.PI / 90;
    probe.set(new T.Vector3(centre.x + 20.85 * Math.cos(a), 2.4, 53 + 20.85 * Math.sin(a)), down);
    assert.ok(['forum path', 'plaza', 'path edge'].includes(probe.intersectObjects(publicParts)[0]?.object.name));
  }
  for (const side of [-1, 1]) {
    let y = 0.4;
    const steps = [...stairs, ...landings].filter(o => (o.position.x - centre.x) * side > 0)
      .sort((a, b) => side * (a.position.x - b.position.x));
    for (const step of steps) {
      const top = new T.Box3().setFromObject(step).max.y;
      if (step.name === 'forum stair') {
        for (const dz of [-1.5, 0, 1.5]) {
          probe.set(new T.Vector3(step.position.x, top + 2.1, step.position.z + dz), down);
          assert.equal(probe.intersectObjects(publicParts)[0]?.object.name, 'forum stair');
        }
      }
      assert.ok(Math.abs(top - y - (step.name === 'forum stair' ? 10.6 / 64 : 0)) < 0.001);
      y = top;
    }
    assert.ok(Math.abs(y - 11) < 0.001);
  }
}
const overhead = publicParts.filter((o) =>
  ['soffit', 'garden soffit', 'terrace', 'garden floor', 'fascia', 'bridge', 'tube'].includes(o.name)
);
let rails = 0,
  trees = 0;
for (const g of publicParts.filter((o) => ['garden', 'promenade', 'forum garden'].includes(o.name))) {
  const ends = new Map<string, T.Vector3>();
  for (const o of g.children) {
    if (!(o instanceof T.Mesh)) continue;
    if (o.name === 'balustrade') {
      rails++;
      const vertices = o.geometry.attributes.position;
      for (let i = 0; i < 2; i++) {
        const at = new T.Vector3().fromBufferAttribute(vertices, i);
        const top = new T.Vector3().fromBufferAttribute(vertices, 3 - i);
        assert.ok(Math.abs(top.y - at.y - 1.2) < 0.001);
        const key = at
          .toArray()
          .map((n) => n.toFixed(3))
          .join(',');
        if (!ends.delete(key)) ends.set(key, at);
      }
    }
    if (['pot foot', 'trough', 'chair base', 'table foot'].includes(o.name)) {
      if (o.name === 'pot foot') trees++;
      const b = new T.Box3().setFromObject(o, true);
      const p = b.getCenter(new T.Vector3()).setY(b.min.y + 0.1);
      const hit = new T.Raycaster(p, down, 0, 0.15).intersectObjects(slabs)[0];
      assert.ok(hit && Math.abs(hit.distance - 0.1) < 0.001, o.name + ' base is supported');
    }
    if (['crown', 'leaf cluster'].includes(o.name)) {
      const b = new T.Box3().setFromObject(o, true);
      const ray = new T.Raycaster(o.position.clone().setY(b.max.y), down, 0, b.max.y - b.min.y);
      assert.equal(ray.intersectObjects(overhead).length, 0, 'crown clears deck above');
    }
  }
  const stair = g.children.some((o) => o.name === 'upper landing');
  const feet = [...ends.values()].filter((at) => !parts.some((p) => (p.name === 'gallery' || p.name === 'transfer glass') && p.box.containsPoint(at)));
  const entry = shape === 'B' && g.name === 'forum garden';
  assert.equal(feet.length, entry ? 8 : stair ? 2 : 0);
  for (const at of feet) {
    const floor = new T.Raycaster(at.clone().setY(at.y + 0.15), down, 0, 0.16).intersectObjects(slabs)[0];
    assert.ok(floor && Math.abs(floor.distance - 0.15) < 0.001, 'stair rail ends on lower terrace');
  }
}
assert.ok(rails > 250 && trees > 60);

const flights = study.children.filter((o) => o.name === 'garden');
assert.equal(flights.length, 4);
if (shape === 'B') {
  // Measure the rendered slab edges, independently of the layout constants.
  const decks = slabs.filter(o => o.name === 'terrace' || o.name === 'garden floor')
    .map(o => new T.Box3().setFromObject(o, true))
    .filter(b => b.max.y < stationY).sort((a, b) => a.max.y - b.max.y);
  const studio = decks.filter(b => b.min.x > centre.x);
  const gardens = decks.filter(b => b.max.x < centre.x && b.max.y > 40);
  assert.deepEqual(studio.map(b => Math.round(b.min.z)), [11, 24, 37]);
  assert.deepEqual(gardens.map(b => Math.round(b.min.z)), [12, 22, 32, 43]);
  assert.ok(gardens[1].min.x - gardens[2].min.x > 3.9 && gardens[1].max.x - gardens[2].max.x > 3.9);
}
const studioStairs = study.children.filter(o => o.name === 'promenade' && o.getObjectByName('upper landing'));
assert.equal(studioStairs.length, shape === 'B' ? 2 : 0);
for (const [i, g] of [...flights, ...studioStairs].entries()) {
  const studio = g.name === 'promenade';
  const direction = studio ? (g === studioStairs[0] ? 1 : -1) : (i % 2 ? 1 : -1);
  const steps = g.children.filter((o) => ['upper landing', 'rest landing', 'tread'].includes(o.name));
  assert.equal(steps.length, studio ? 139 : i ? 46 : 0);
  let last: T.Box3 | undefined;
  for (const step of steps) {
    const b = new T.Box3().setFromObject(step, true);
    const p = b.getCenter(new T.Vector3()).setY(b.max.y);
    for (const dz of [-1.35, 0, 1.35]) supportAt(p.clone().setZ(p.z + dz), [step.name]);
    if (last) {
      assert.ok((b.min.x - last.min.x) * direction > 0, 'stair runs alternate direction');
      const rise = step.name === 'tread' ? 1 / 6 : 0;
      assert.ok(Math.abs(last.max.y - b.max.y - rise) < 0.001);
      assert.ok(Math.min(Math.abs(last.max.x - b.min.x), Math.abs(last.min.x - b.max.x)) < 0.001);
    }
    if (step.name === 'upper landing') supportAt(p.clone().setZ(b.max.z + 0.7), ['garden floor', 'terrace']);
    if (step === steps.at(-1))
      supportAt(
        p
          .clone()
          .setX(p.x + direction)
          .setY(p.y - 1 / 6),
        ['garden floor', 'terrace']
      );
    last = b;
  }
}

const floors = globe.filter((o) => o.name === 'sphere floor');
let bridgeWalks = 0;
for (const walk of study.occupants.walks) {
  const onBridge = Math.abs(walk.curve.getPoint(0).y - stationY) < 0.001;
  if (onBridge) bridgeWalks++;
  for (const p of walk.curve.getSpacedPoints(40)) {
    if (p.y < stationY - 0.01) {
      for (const dz of [-0.4, 0, 0.4])
        supportAt(p.clone().setZ(p.z + dz), ['plaza', 'garden floor', 'terrace']);
      continue;
    }
    if (!onBridge) {
      const down = new T.Raycaster(p.clone().setY(p.y + 1), new T.Vector3(0, -1, 0));
      const foot = down.intersectObjects(floors)[0];
      assert.ok(foot && Math.abs(foot.distance - 1) < 0.001, 'supported theatre walk');
      assert.ok(p.clone().setY(p.y + 2).distanceTo(centre) < radius);
      continue;
    }
    assert.ok(parts.some((o) => o.name === 'bridge' && o.box.distanceToPoint(p) < 0.001));
    assert.ok(
      gap(
        p.clone().setY(p.y + 1),
        shell.filter((o) => o.name !== 'bridge' && o.name !== 'station')
      ) > 1
    );
  }
}
assert.equal(bridgeWalks, 2);
assert.ok(study.occupants.walks.length > bridgeWalks);

const paths = routes();
for (const curves of [paths.streets, paths.tracks, paths.sky]) {
  for (const curve of curves) for (const p of curve.getSpacedPoints(1500)) assert.ok(gap(p) > 20);
}
const frame = new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(...FUJI_EXIT.point);
const arrival = {
  windowToCity: frame,
  cityToWindow: frame.clone().invert(),
  heroPos: new T.Vector3(...HERO_SETTLED_POSITION),
  heroAim: new T.Vector3(...HERO_TARGET),
};
const solid = shell.filter((o) => o.name !== 'pane');
const plan = journeyPlan([null, null, null, null]);
const stops = tourStops(ROTATION_SET, { Q01: 'A', Q02: 'A', Q03: 'A', Q04: 'A' }).map((s) => ({
  ...s,
  pos: new T.Vector3(...s.position),
  aim: new T.Vector3(...s.target),
}));
const orbs = {
  start: voteLightHandoff(CROSS_WINDOW, frame, { colors: ORB_STOP.map((i) => ORB_COLORS[i]) }).map((light) =>
    light.pos.toArray()
  ),
  stop: [...ORB_STOP],
  lot: ORB_STOP.map((i) => stops[i].aim.toArray()),
};
// Sphere enclosing the rotating taxi in any heading. The last vertical descent
// is onto the existing berth, so measure wing clearance to the surrounding shell.
const sweep = Math.max(
  ...wingedAirTaxiParts().map(({ geometry }) => {
    const positions = geometry.attributes.position;
    let r = 0;
    for (let i = 0; i < positions.count; i++)
      r = Math.max(r, new T.Vector3().fromBufferAttribute(positions, i).length());
    return r * AIR_SCALE;
  })
);
assert.deepEqual(forumAperture, FUJI_EXIT.bounds);
const { left, right, bottom, top } = FUJI_EXIT.bounds;
const opening = new T.Box3(new T.Vector3(left, bottom, 0), new T.Vector3(right, top, 0)).applyMatrix4(frame);
let taxi = Infinity;
for (let i = 0; i <= 1200; i++) {
  const d = dockMotion(i / 30),
    at = paths.approach.getPointAt(d.u);
  at.y -= d.settle * 6;
  taxi = Math.min(taxi, gap(at));
}
assert.ok(taxi > sweep + 1);
console.log({ sphereGap, taxi, sweep });
const live = cameraV2('A-fast');
for (const route of [null, live]) {
  const cameraAt = (t: number) => {
    const pose = (route?.pose ?? ridePose)(Math.max(0, t));
    return { pos: new T.Vector3(...pose.position), aim: new T.Vector3(...pose.target), fov: pose.fov };
  };
  let guest = Infinity,
    light = Infinity;

  let eye = Infinity,
    land = Infinity;
  const setup = { ...orbs, route };
  for (let i = 0; i <= 1200; i++) {
    const t = (i * (route ? 8 : 6)) / 1200;
    const camera = cameraAt(t).pos;
    const entry = route
      ? route.arrival((i * route.land) / 1200, arrival).shot.pos
      : holoArrivalShot(i / 300, arrival).pos;
    if (i % 4 === 0) {
      const actor = guestAt(t, 0, plan, stops, cameraAt);
      if (actor) guest = Math.min(guest, gap(new T.Vector3(...actor.position), solid));
      for (const orb of orbState(route ? route.rideBeat(t) : t, setup))
        light = Math.min(light, gap(orb.pos, solid) - orb.size / 2);
    }
    // Enclose all lines in short sections from the eye to the entire off-centre aperture.
    // Only the near-window portion needs a clear view of all four corners.
    for (const p of [entry, camera])
      if (opening.distanceToPoint(p) < 26) {
        const slice = (t: number) => new T.Box3(opening.min.clone().lerp(p, t), opening.max.clone().lerp(p, t));
        for (let j = 0; j < 8; j++) {
          const cone = slice(j / 8).union(slice((j + 1) / 8));
          for (const o of solid) assert.ok(!o.box.intersectsBox(cone), o.name);
        }
      }
    eye = Math.min(eye, gap(camera, solid));
    land = Math.min(land, gap(entry, solid));
  }
  console.log({ route: route?.id, eye, land, guest, light });
  assert.ok(eye > 6 && land > 6);
  assert.ok(Number.isFinite(guest) && guest > 1 && light > 0);
}
const root = verticalStudy(true, shape);
for (const t of [2, 5, 10.5, 15.5, 18, 29, 0]) {
  seek(t);
  root.lift.update(t);
  root.updateMatrixWorld();
  assert.deepEqual(snapshot(root), snapshot(), 'city batching preserves moving pivots and riders');
}
for (const h of [bottom, 0, top])
  for (const dx of [left, 0, right]) {
    const p = new T.Vector3(dx, h, -4).applyMatrix4(frame);
    const hit = new T.Raycaster(p, new T.Vector3(1, 0, 0)).intersectObject(root)[0];
    assert.ok(
      hit &&
        (hit.object as T.Mesh<T.BufferGeometry, T.Material>).material.transparent &&
        Math.abs(hit.distance - 4) < 0.001
    );
  }
for (const from of [
  arrival.heroPos,
  ...[4.7, 4.85, 5].flatMap((t) => [
    new T.Vector3(...ridePose(t).position),
    new T.Vector3(...live.pose(live.elapsed(t)).position),
  ]),
]) {
  const hit = new T.Raycaster(from, centre.clone().sub(from).normalize()).intersectObject(study)[0];
  assert.ok(hit && isGlobe(hit.object), 'globe visible from ride and hero');
}
// Count samples over the projected disc occluded by Fuji itself, excluding
// the independent city layers. The skylight must straddle the projected centre.
function heroMetrics(model: T.Group) {
  const hero = heroSettledCamera(1920, 1080);
  const projection = centre.clone().project(hero);
  const ray = new T.Raycaster();
  const outline = new T.Sphere(centre, radius);
  const sight = new T.Vector3();
  const covers = model.children.filter((o) => !isGlobe(o));
  for (const o of covers) o.traverse((mesh) => { if (mesh instanceof T.Mesh) mesh.geometry.computeBoundingBox(); });
  let clear = 0,
    total = 0;
  for (let i = -30; i <= 30; i++)
    for (let j = -30; j <= 30; j++) {
      ray.setFromCamera(new T.Vector2(projection.x + (i / 960) * 2, projection.y + (j / 540) * 2), hero);
      if (!ray.ray.intersectSphere(outline, sight)) continue;
      total++;
      ray.far = hero.position.distanceTo(sight);
      if (!ray.intersectObjects(covers).length) clear++;
    }
  const bounds = [-1, 1].map((side) => {
    const coords: number[] = [];
    for (const o of covers.filter((o) => o.name === 'canopy' && (o.position.x - centre.x) * side > 0)) {
      const pos = (o as T.Mesh).geometry.attributes.position;
      for (let i = 0; i < pos.count; i++)
        coords.push(new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).project(hero).x);
    }
    return side === 1 ? Math.max(...coords) : Math.min(...coords);
  });
  return {
    clear,
    total,
    fraction: clear / total,
    gapPx: (bounds[0] - bounds[1]) * 960,
    edges: bounds.map((x) => (x - projection.x) * 960),
  };
}
const visibility = heroMetrics(study);
console.log('Fuji hero', visibility);
assert.ok(visibility.fraction > 0.79 && visibility.edges[0] > 10 && visibility.edges[1] < -10);
for (const h of [178, 185, 192, 199, 206]) {
  const point = centre.clone().setY(h);
  const ray = new T.Raycaster(arrival.heroPos, point.sub(arrival.heroPos).normalize());
  assert.equal(ray.intersectObject(study).length, 0, 'open above sphere at ' + h);
}

// Validate contact on the actual rounded panels, not just their enclosing boxes.
// Sample both branches of each Y at the top, and the foot at the bottom.
const pieces = (name: string) => study.children.filter((o) => o.name === name) as T.Mesh[];
function supported(member: T.Mesh, atTop: boolean, surfaces: string[]) {
  const targets = surfaces.flatMap(pieces);
  const bounds = targets.map((mesh) => new T.Box3().setFromObject(mesh, true));
  const box = new T.Box3().setFromObject(member, true);
  const y = atTop ? box.max.y : box.min.y;
  const attribute = member.geometry.attributes.position;
  const origin = new T.Vector3(),
    ray = new T.Raycaster();
  const contacts: number[] = [];
  const doubleArm = member.name === 'fork' || member.name === 'crown web';
  // Include the 24 cm bevel. Test each vertex at its actual height,
  // since the end points of the curved arms have different mitres.
  const seen = new Set<string>();
  // Include edge midpoints where a wide web straddles its narrower pier.
  for (let i = 0; i < attribute.count * 2; i++) {
    const k = Math.floor(i / 2);
    origin.fromBufferAttribute(attribute, k);
    if (i % 2) origin.lerp(new T.Vector3().fromBufferAttribute(attribute, k % 3 === 2 ? k - 2 : k + 1), 0.5);
    origin.applyMatrix4(member.matrixWorld);
    if (Math.abs(origin.y - y) > 0.3) continue;
    const key = origin.toArray().join();
    if (seen.has(key)) continue;
    seen.add(key);
    for (const [index, mesh] of targets.entries()) {
      const bound = bounds[index];
      if (!bound.containsPoint(origin)) continue;
      ray.set(new T.Vector3(origin.x, bound.max.y + 1, origin.z), new T.Vector3(0, -1, 0));
      const upper = ray.intersectObject(mesh)[0];
      ray.set(new T.Vector3(origin.x, bound.min.y - 1, origin.z), new T.Vector3(0, 1, 0));
      const lower = ray.intersectObject(mesh)[0];
      if (upper && lower && upper.point.y >= origin.y && lower.point.y <= origin.y) {
        contacts.push(origin.x);
        if (!atTop || !doubleArm || Math.max(...contacts) - Math.min(...contacts) > 13) return;
      }
    }
  }
  assert.fail(member.name + ' ' + member.position.toArray() + ' unsupported ' + (atTop ? 'head' : 'foot'));
}
for (const pier of pieces('pier')) {
  supported(pier, false, ['plaza']);
  supported(pier, true, ['canopy']);
}
for (const [name, count, bottom, top] of [
  ['fork', 20, ['terrace', 'plaza'], ['fascia']],
  ['crown web', 10, ['spine', 'pier'], ['canopy']],
  ['shoulder', 4, ['cap slab'], ['canopy']],
  ['studio brace', 2, ['terrace'], ['studio floor']],
  ['forum brace', 2, ['terrace'], ['forum floor']],
] as const) {
  const members = pieces(name);
  assert.equal(members.length, count);
  for (const member of members) {
    supported(member, false, [...bottom]);
    supported(member, true, [...top]);
  }
}

// R8. Exercise the same batched transforms as the city, including backwards seeks.
function motionFrame(seconds: number, reduced = false) {
  root.update(seconds, reduced);
  root.updateMatrixWorld();
  return [
    ...snapshot(root),
    ...root.vehicles.flatMap(v => v.body.matrixWorld.toArray()),
    ...root.aircraft.matrixWorld.toArray(),
    root.field.emissiveIntensity, ...root.signal.map(m => m.emissiveIntensity),
    ...root.occupants.spots.map(s => s.motion.height),
  ];
}
const still = motionFrame(0);
const outbound = motionFrame(9.5);
motionFrame(32);
assert.deepEqual(motionFrame(9.5), outbound);
assert.deepEqual(motionFrame(49.5), outbound);
assert.deepEqual(motionFrame(-30.5), outbound);
assert.deepEqual(motionFrame(19, true), still);
assert.ok(root.occupants.walks.every(w => w.motion.seconds === 0));
assert.ok(root.field !== futureLight && root.signal.every(m => m !== futureLight));

const audienceMotion = root.occupants.spots.find(s => s.mode === 'audience' && s.at.distanceTo(centre) < radius)!.motion;
const shellBatch = root.getObjectByName('sphere batch')!;
const taxiBounds = new T.Box3().setFromObject(root.aircraft, true);
const liftOff = taxiBounds.clone();
liftOff.min.y += 0.25;
liftOff.max.y += 3.2;
const hover = taxiBounds.clone().translate(new T.Vector3(0, 3.2, 0));
hover.min.z -= 19;
for (const { mesh, box } of obstacles) {
  if (mesh.name === 'parked taxi') continue;
  assert.ok(!liftOff.intersectsBox(box) && !hover.intersectsBox(box), 'apron flight clear of ' + mesh.name);
}
const visited = new Set<number>();
for (let step = 0; step < 400; step++) {
  const t = step / 10;
  root.update(t);
  const dy = shellBatch.position.y;
  assert.ok(audienceMotion.height === dy);
  assert.ok(Math.abs(dy) <= 0.18 && sphereGap - Math.abs(dy) > 3);
  if (t >= 6 && t <= 34) assert.ok(dy === 0, 'both berths locked');
  if (t === 2.5) assert.equal(dy, 0.18);
  const { y, z } = root.aircraft.position;
  assert.ok(y >= 0 && y <= 3.2 && z >= -19 && z <= 0 && (z === 0 || y === 3.2));
  const waiting = root.vehicles.filter(({ body, path }) =>
    [0, 1].some(end => body.position.distanceTo(path.getPointAt(end)) < 1e-7));
  assert.equal(waiting.length, step % 50 === 25 ? 2 : 1, 'five-second station handoff');
  for (const vehicle of waiting) {
    const end = vehicle.body.position.distanceTo(vehicle.path.getPointAt(0)) < 1e-7 ? 0 : 1;
    visited.add(root.vehicles.indexOf(vehicle) * 2 + end);
  }
}
assert.equal(visited.size, 8, 'every vehicle stops at both ends');

// Check the approach and the first six metres inside every glazed entrance.
const rooms = study.children.filter(o => o.name === 'pavilion');
assert.equal(rooms.length, shape === 'B' ? 14 : 0);
for (const room of rooms) {
  const door = room.getObjectByName('door canopy')!.position;
  assert.equal(room.children.filter(o => o.name === 'room return').length, 2);
  for (const dx of [-0.7, 0, 0.7]) {
    const start = door.clone().add(new T.Vector3(dx, -2, -1));
    const ray = new T.Raycaster(start, new T.Vector3(0, 0, 1), 0, 8.5);
    const hit = ray.intersectObject(study)[0];
    assert.ok(!hit, 'blocked pavilion entrance at ' + start.toArray() + ' by ' + hit?.object.name);
  }
}
const artVisitors = study.occupants.spots.filter(s => s.at.y === 101.4 && !passengers.has(s) && !s.seated && s.mode === 'talk');
assert.equal(artVisitors.length, shape === 'B' ? 2 : 0);
for (const { at } of artVisitors) supportAt(at, ['terrace']);
const terraceSeats = study.occupants.spots.filter(s => s.mode === 'talk' && s.seated && s.at.y > stationY && !passengers.has(s));
assert.equal(terraceSeats.length, shape === 'B' ? 18 : 0);
for (const { at } of terraceSeats) {
  const ray = new T.Raycaster(at.clone().setY(at.y + 1.95), down, 0, 2);
  const hits = ray.intersectObject(study);
  assert.equal(hits[0].object.name, at.y === 101.4 && at.z > 42 && at.x > 70 ? 'waiting bench' : 'seat');
  assert.ok(hits.some(hit => ['cap slab', 'terrace'].includes(hit.object.name) && Math.abs(hit.point.y - at.y) < .001));
}

// The extra structure is confined to B. Both arms reach the underside of
// the slab and land on the same collar, even at the taller transfer storey.
for (const [name, count] of [
  ['blade hem', 2], ['slab trim', 10], ['fork collar', 20], ['fork brace', 40],
  ['return louvre', 10], ['bay transom', 4], ['studio transom', 8],
] as const) assert.equal(pieces(name).length, shape === 'B' ? count : 0, name);
for (const brace of pieces('fork brace')) {
  const half = (brace.geometry as T.BoxGeometry).parameters.height / 2;
  for (const [y, name] of [[-half, 'fork collar'], [half, 'fascia']] as const) {
    const point = brace.localToWorld(new T.Vector3(0, y, 0));
    assert.ok(pieces(name).some(mesh => new T.Box3().setFromObject(mesh).containsPoint(point)), name);
  }
}

// R9. A change of hour must survive batching and reduced motion, and be reversible.
const { shell: finish, strip, studio, oak, guide, shop, balcony, cove } = root.lights;
const fixtures = [strip, studio, oak, guide, shop, balcony, cove];
// R14 uses two static vertex-colour batches, without changing the other studies.
assert.equal(!!study.getObjectByName('grove stem'), shape === 'B');
if (shape === 'B') {
  fixtures.push(root.lights.bounce, root.lights.ceramic);
  let stems = 0, meshes = 0, triangles = 0;
  study.traverse(o => { if (o.name === 'grove stem') stems++; });
  assert.equal(stems, 32);
  for (const name of ['crown web', 'trough', 'forum stair', 'column', 'fork', 'crown']) {
    const part = study.getObjectByName(name) as T.Mesh;
    const colors = part.geometry.getAttribute('color');
    assert.ok(colors && colors.count === part.geometry.attributes.position.count, name);
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < colors.count; i++) {
      min = Math.min(min, colors.getY(i));
      max = Math.max(max, colors.getY(i));
    }
    assert.ok(max > min && min >= 0, name + ' shaded gradient');
  }
  const shaded = new Set<T.Material>();
  root.traverse(o => {
    if (!(o instanceof T.Mesh) || o === root.lift.riders) return;
    meshes++;
    triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    if (!o.material.vertexColors) return;
    const colors = o.geometry.getAttribute('color');
    assert.ok(colors && colors.count === o.geometry.attributes.position.count, 'baked colours retained');
    shaded.add(o.material);
  });
  assert.ok(shaded.has(root.lights.bounce) && shaded.size >= 2);
  // Sample the actual baked light map, including both ends of the offset line.
  const display = (study.getObjectByName('platform cove') as T.Mesh).material as T.MeshStandardMaterial;
  const screen = root.children.find(o => o instanceof T.Mesh && o.material.map instanceof T.DataTexture
    && o.material.map === o.material.emissiveMap) as T.Mesh;
  assert.ok(screen && screen.material !== display);
  const data = (screen.material as T.MeshStandardMaterial).emissiveMap!.image.data as Uint8Array;
  const vent = root.getObjectByName('sphere vent')!;
  function frame(t: number, reduced = false) {
    root.update(t, reduced);
    return { angle: vent.rotation.y, pixels: data.slice() };
  }
  const parked = frame(0);
  for (const [index, t] of [0, 20, 25, 5].entries()) {
    const k = (2 * 64 + index) * 4;
    const arriving = frame(t - 4).pixels;
    const docked = frame(t).pixels;
    const gone = frame(t + 7).pixels;
    assert.ok(arriving[k + 2] > arriving[k] && arriving[k + 2] > gone[k + 2]);
    assert.ok(docked[k] > docked[k + 2] && docked[k] > gone[k]);
  }
  const moving = frame(10);
  assert.ok(moving.angle > parked.angle && moving.angle < frame(20).angle);
  assert.ok(moving.pixels.slice(0, 256).some((v, i) => v !== parked.pixels[i]));
  assert.ok(moving.pixels.slice(1024).some((v, i) => v !== parked.pixels[1024 + i]));
  assert.deepEqual(frame(-30), moving);
  assert.deepEqual(frame(20, true), parked);
  console.log('R18 B excluding shuttle riders', { meshes, triangles });
  assert.ok(meshes <= 78 && triangles < 490000);
}
const finishes = new Set<T.Material>();
root.traverse(part => {
  if (!(part instanceof T.Mesh)) return;
  finishes.add(part.material);
  if (part.material.transparent) {
    assert.ok(!part.material.depthWrite && !part.castShadow, 'glazing leaves the interior visible');
  }
});
assert.ok([finish, ...fixtures].every(material => finishes.has(material)));
assert.ok(finish.envMap && finish.emissive.getHex() === 0);
function exposure(night: number) {
  root.update(20, true, night);
  return fixtures.map(m => m.emissiveIntensity);
}
const noon = exposure(0);
const reflection = finish.envMapIntensity;
const { equator, facade, railing } = root.lights;
const glassDay = [equator.envMapIntensity, facade.envMapIntensity];
if (shape === 'B') {
  assert.ok(finish.envMap !== chrome.envMap && finish.envMap === study.lights.shell.envMap);
  assert.ok(finish.envMap.mapping === T.EquirectangularReflectionMapping);
  assert.ok(facade === railing && equator.opacity > facade.opacity);
  for (const pane of [equator, facade]) {
    assert.ok(finishes.has(pane) && pane.envMap === finish.envMap);
    assert.ok(pane.transparent && !pane.depthWrite);
  }
  for (const part of study.children) {
    if (part.name === 'sphere' || part.name === 'sphere cheek')
      assert.equal((part as T.Mesh).material, study.lights.shell, 'continuous silver skin');
  }
  const ceramic = (study.getObjectByName('terrace') as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>).material;
  assert.ok(ceramic !== trim && ceramic.roughness > trim.roughness && ceramic.metalness < trim.metalness);
} else {
  assert.equal(finish.envMap, chrome.envMap);
  assert.ok(!facade.envMap && !equator.envMap && !railing.envMap);
}
const dusk = exposure(0.5);
const glassDusk = [equator.envMapIntensity, facade.envMapIntensity];
const night = exposure(1);
assert.ok(noon.every((day, i) => day < dusk[i] && dusk[i] < night[i]));
assert.ok(finish.envMapIntensity > 0 && finish.envMapIntensity < reflection);
assert.equal(study.lights.shell.envMapIntensity, reflection);
if (shape === 'B') {
  for (const [i, pane] of [equator, facade].entries())
    assert.ok(glassDay[i] > glassDusk[i] && glassDusk[i] > pane.envMapIntensity && pane.envMapIntensity > 0);
}
assert.deepEqual(exposure(0), noon);
assert.deepEqual([equator.envMapIntensity, facade.envMapIntensity], glassDay);
assert.equal(finish.envMapIntensity, reflection);

// R19. Check spatial falloff, the sunset peak and reversible exposure
// with motion parked. Other studies keep their original finishes.
if (shape === 'B') {
  const edge = finish.emissiveMap!;
  assert.ok(edge instanceof T.DataTexture && equator.emissiveMap === edge);
  assert.ok(shop.emissiveMap === studio.emissiveMap && shop.emissiveMap !== null);
  const sample = (map: T.Texture, u: number, v: number) => {
    const { data, width, height } = map.image;
    return data[(Math.floor(v * height) * width + Math.floor(u * width)) * 4];
  };
  assert.ok(sample(edge, 0, 0.5) > sample(edge, 0.5, 0.5));
  assert.ok(sample(balcony.emissiveMap!, 0.5, 0.5) > sample(balcony.emissiveMap!, 0.8, 0.5));
  assert.ok(sample(shop.emissiveMap!, 0.5, 0.9) > sample(shop.emissiveMap!, 0.5, 0.1));
  const day = [finish.roughness, equator.opacity, facade.opacity];
  exposure(0.68);
  assert.ok(finish.emissive.r > finish.emissive.b && equator.emissive.r > 0 && facade.emissive.r > 0);
  exposure(1);
  assert.equal(finish.emissive.getHex(), 0);
  assert.ok(finish.roughness < day[0] && equator.opacity < day[1] && facade.opacity < day[2]);
  exposure(0);
  assert.deepEqual([finish.roughness, equator.opacity, facade.opacity], day);
  assert.equal(finish.emissiveMap, edge);
} else {
  assert.ok(!finish.emissiveMap && !shop.emissiveMap && !balcony.emissiveMap);
}

// R10. Exercise the complete batched building, including the shuttle riders,
// while the 2027 site takes over, the wave crosses twice and the city resets.
{
  const scene = new T.Scene();
  scene.add(root);
  const original = new Map<T.Mesh, T.Material>();
  root.traverse(o => {
    if (o instanceof T.Mesh) original.set(o, o.material);
  });
  const jump = createTimeJump(scene);
  jump.set(0, 0);
  const past = new T.Mesh(new T.BoxGeometry(100, 100, 100), new T.MeshStandardMaterial());
  past.name = 'z27-city-fuji';
  past.position.copy(centre);
  jump.fullCity([past]);

  for (const [index, radius] of [0, 60, WAVE_REACH, 60, 0, WAVE_REACH, 60, 0].entries()) {
    const crossing = radius === 60;
    root.update(index * 5, false, index === 6 ? 0.68 : index < 3 ? 0 : 1);
    jump.set(radius, index + 1);
    assert.equal(past.visible, radius < WAVE_REACH);
    assert.equal(jump.partial.includes(root), crossing);
    for (const [mesh, own] of original) {
      assert.equal(mesh.layers.isEnabled(0), radius > 0, mesh.name);
      assert.equal(mesh.material === own, !crossing, mesh.name);
      assert.equal(mesh.material.depthWrite, own.depthWrite);
      if (own instanceof T.MeshStandardMaterial) {
        assert.equal(mesh.material.emissiveIntensity, own.emissiveIntensity);
        assert.ok(mesh.material.emissive.equals(own.emissive));
        assert.equal(mesh.material.emissiveMap, own.emissiveMap);
        assert.equal(mesh.material.roughness, own.roughness);
        assert.equal(mesh.material.opacity, own.opacity);
        assert.equal(mesh.material.envMapIntensity, own.envMapIntensity);
      }
    }
  }
}
