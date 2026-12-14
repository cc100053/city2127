import * as T from 'three';
import assert from './assert.ts';
import { CROSS_WINDOW, FUJI_EXIT, holoArrivalShot } from '../opening/holoCamera.js';
import { HERO_SETTLED_POSITION, HERO_TARGET } from '../src/heroCamera.ts';
import { cameraV2 } from '../opening/cameraV2.js';
import { ridePose } from '../src/timeJumpRide.ts';
import { routes, dockMotion, AIR_SCALE, wingedAirTaxiParts } from '../src/mobility.ts';
import { centre, radius, stationY, verticalStudy } from '../src/fujiVertical.ts';
import { SPHERE_DOCK } from '../src/layout.ts';
import { guestAt } from '../src/guestJourney.ts';
import { ROTATION_SET } from '../src/devRotation.ts';
import { tourStops } from '../src/timeJumpTour.ts';
import { journeyPlan } from '../survey/src/shared/timeJump.ts';
import { voteLightHandoff } from '../opening/voteLights.js';
import { ORB_COLORS, ORB_STOP, orbState } from '../src/timeJumpOrbs.ts';
import { ARCH, inCivic } from '../src/megaFootprints.ts';

const study = verticalStudy(false);
study.updateMatrixWorld();
const parts = study.children.map((o) => ({ name: o.name, box: new T.Box3().setFromObject(o, true) }));
const shell = parts.filter((p) => !['sphere', 'hatch'].includes(p.name));
const gap = (p: T.Vector3, list = shell) => Math.min(...list.map((o) => o.box.distanceToPoint(p)));
// A tube's box includes the empty space inside its bend. Use its actual triangles here.
let sphereGap =
  gap(
    centre,
    shell.filter((o) => o.name !== 'tube')
  ) - radius;
for (const tube of study.children.filter((o) => o.name === 'tube')) {
  const geo = (tube as T.Mesh).geometry.toNonIndexed().applyMatrix4(tube.matrixWorld);
  const tri = new T.Triangle(),
    point = new T.Vector3();
  for (let i = 0; i < geo.attributes.position.count; i += 3) {
    tri.setFromAttributeAndIndices(geo.attributes.position, i, i + 1, i + 2);
    sphereGap = Math.min(sphereGap, tri.closestPointToPoint(centre, point).distanceTo(centre) - radius);
  }
}
assert.ok(sphereGap > 3);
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
const cabin = new T.Box3().setFromObject(shuttle);
assert.ok(Math.abs(cabin.min.y - stationY) < 0.001 && centre.y - radius - 0.25 - cabin.max.y > 15);
for (const walk of study.occupants.walks)
  for (const p of walk.curve.getSpacedPoints(40)) {
    assert.ok(parts.some((o) => o.name === 'bridge' && o.box.distanceToPoint(p) < 0.001));
    assert.ok(
      gap(
        p.clone().setY(p.y + 1),
        shell.filter((o) => o.name !== 'bridge' && o.name !== 'station')
      ) > 1
    );
  }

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
const root = verticalStudy();
root.updateMatrixWorld();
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
  assert.equal(hit.object.name, 'sphere');
}
