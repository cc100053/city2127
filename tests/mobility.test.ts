import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { routes, podPose, boatPoses, HULL, WATER_PERIOD, BOATS as BOAT_COUNT, trainPose, TRAIN_SPEED, walkerPose, walkerRoute, walkerParty, doorwayPose, robotPose, collectorPose, ROBOT_HALT, HANDOFF, promenadeStops, RAIL_OUT, STOOL_FRONT, streetCarPose, streetCarCount, dropOffPose, DROP_OFF, streetRhythm, promenadeBenches, BENCH_OUT, transferPose, dockMotion, guideStrength, aircraftSlot, podShare, automationActivity, CARS, CAR_GAP, TRAINS, WALKERS, TRANSFERS, PLATOON } from '../src/mobility.ts';
import { changeSites, SPHERE_DOCK, INTERCHANGE, SKY_LANE_GAP, TAXI_STOP } from '../src/layout.ts';
import { HERO_TARGET, heroSettledCamera, heroTextZone } from '../src/heroCamera.ts';
import { skyPose, skyCount, shuttleCount, shuttlePoses, SHUTTLE_SCALE, TAXI_DWELL, TAXI_FADE, TAXI_LAP, taxiStopAt } from '../src/mobility.ts';
import { laneBeaconSites } from '../src/waterRooms.ts';
import { conversationPose, visitPose, entrancePose, servicePose, mobility, CROSSINGS, CARRIAGEWAY, laneOffset } from '../src/mobility.ts';
import { BOULEVARD, STREET_KIT } from '../src/layout.ts';
import { inMega } from '../src/megaFootprints.ts';
import * as T from 'three';
import { presets } from '../src/presets.ts';

const path = routes(), guideLength = path.guideway.getLength();
// Landmark boxes (Blender Z-up bounds → scene X, Y, -Z) and each survey site's tallest scaled envelope.
const layout = JSON.parse(readFileSync(new URL('../src/odaiba-layout.json', import.meta.url), 'utf8'));
const solids = [
  ...layout.buildings.map((b: { id: string; boundsBlender: number[][] }) => {
    const [min, max] = b.boundsBlender;
    return { name: b.id, x0: min[0], x1: max[0], z0: -max[1], z1: -min[1], h: max[2] };
  }),
  ...Object.values(changeSites).map(s => ({ name: s.name, x0: s.x - s.w * s.scale / 2, x1: s.x + s.w * s.scale / 2, z0: s.z - s.d * s.scale / 2, z1: s.z + s.d * s.scale / 2, h: s.h * s.scale })),
  // Interchange arrival mast and its 11 m berth deck; lane beacon masts (58 m).
  { name: 'interchange mast', x0: INTERCHANGE.mast[0] - 11, x1: INTERCHANGE.mast[0] + 11, z0: INTERCHANGE.mast[2] - 11, z1: INTERCHANGE.mast[2] + 11, h: INTERCHANGE.deck },
  ...laneBeaconSites().map(([x, z]) => ({ name: 'lane beacon', x0: x - 3.2, x1: x + 3.2, z0: z - 3.2, z1: z + 3.2, h: 58 })),
];
const clearance = (x: number, y: number, z: number) => Math.min(...solids.map(s => {
  const dx = Math.max(s.x0 - x, 0, x - s.x1), dz = Math.max(s.z0 - z, 0, z - s.z1), dy = Math.max(0, y - s.h);
  return Math.hypot(dx, dy, dz);
}));

// Aircraft (22 m winged span, 17 m pods) keep 20 m (11 m half-span plus margin) from every landmark, tall site and beacon; approaches only descend at their berths.
for (const [name, route] of [['district loop', path.air], ['sphere approach', path.approach], ['shore lane', path.shore], ['interchange approach', path.ixApproach]] as const) {
  for (let i = 0; i <= 1000; i++) {
    const p = route.getPointAt(i / 1000);
    assert.ok(Number.isFinite(p.x + p.y + p.z));
    // The last 60 m descend onto a berth over its own structure; the berth heights are checked below.
    if (name === 'sphere approach' && Math.hypot(p.x - SPHERE_DOCK[0], p.z - SPHERE_DOCK[2]) < 60) continue;
    if (name === 'interchange approach' && Math.hypot(p.x - INTERCHANGE.mast[0], p.z - INTERCHANGE.mast[2]) < 60) continue;
    assert.ok(clearance(p.x, p.y, p.z) > 20, `${name} passes within 20 m of a landmark or site at ${p.toArray().map(v => v.toFixed(0))}`);
  }
}
const end = path.approach.getPointAt(1);
assert.ok(Math.hypot(end.x - SPHERE_DOCK[0], end.z - SPHERE_DOCK[2]) < .01 && Math.abs(end.y - 6 - SPHERE_DOCK[1]) < .01, 'approach ends 6 m above the berth');
assert.ok(SPHERE_DOCK[1] > 123.4 + 5, 'berth clears the sphere top (123.4 m)');
const ixEnd = path.ixApproach.getPointAt(1);
assert.ok(Math.hypot(ixEnd.x - INTERCHANGE.mast[0], ixEnd.z - INTERCHANGE.mast[2]) < .01 && Math.abs(ixEnd.y - 6 - INTERCHANGE.deck) < .01, 'interchange approach ends 6 m above its deck');
// Air tiers: the shore lane stays in the 80–100 m city tier, the district loop above 160 m.
for (let i = 0; i < 200; i++) {
  const y = path.shore.getPointAt(i / 200).y; assert.ok(y > 78 && y < 102, `shore lane leaves its tier at ${y.toFixed(0)} m`);
  assert.ok(path.air.getPointAt(i / 200).y > 160);
}
const boatEnd = path.ixBoat.getPointAt(1), boatHeading = path.ixBoat.getTangentAt(1), seaward = [INTERCHANGE.head[0] - INTERCHANGE.shore[0], INTERCHANGE.head[2] - INTERCHANGE.shore[2]];
assert.ok(Math.hypot(boatEnd.x - INTERCHANGE.boat[0], boatEnd.z - INTERCHANGE.boat[2]) < .01, 'interchange boat berths at the pier head');
assert.ok((boatHeading.x * seaward[0] + boatHeading.z * seaward[1]) / INTERCHANGE.pier < -.98, 'interchange boat berths bow to the shore');
const beacons = laneBeaconSites();
// Pivot (2026-12-04): the moved Q01 quay and Q06-B float take two of the four beacon spots under the inbound leg.
assert.ok(beacons.length >= 2, `only ${beacons.length} lane beacons`);

// Dock cycle: continuous at every phase boundary; parked exactly at the berth while docked.
for (const t of [0, 2, 14, 17, 23, 26, 38, 40]) {
  const a = dockMotion(t - 1e-5), b = dockMotion(t + 1e-5);
  assert.ok(Math.abs(a.u - b.u) < 1e-3 && Math.abs(a.settle - b.settle) < 1e-3 && Math.abs(a.visible - b.visible) < 1e-3, `dock jumps at ${t}s`);
}
for (let t = 17; t <= 23; t += .5) assert.ok(dockMotion(t).u === 1 && dockMotion(t).settle > .999);
// Leaving, the heading (outbound yaw + turn) continues from the inbound yaw (outbound + π) and pivots smoothly to outbound.
assert.ok(!dockMotion(25.999).leaving && dockMotion(25.999).turn === 0 && dockMotion(26).leaving && Math.abs(dockMotion(26).turn - Math.PI) < 1e-9);
for (let t = 26; t < 40; t += .05) assert.ok(Math.abs(dockMotion(t + .05).turn - dockMotion(t).turn) < .07, `berth pivot jumps at ${t}s`);
assert.equal(dockMotion(30).turn, 0);

// Guideway pods: cars keep their spacing, never leave the guideway, and turn back without jumping.
for (let t = 0; t < 300; t += .25) for (let train = 0; train < TRAINS + 2; train++) {
  const cars = Array.from({ length: CARS }, (_, car) => podPose(t, train < 2 ? train : train - 1.5, car, guideLength));
  cars.forEach(c => assert.ok(c.u >= -1e-9 && c.u <= 1 + 1e-9, 'pod leaves the guideway'));
  for (let car = 1; car < CARS; car++) assert.ok(Math.abs(Math.abs(cars[car].u - cars[car - 1].u) * guideLength - CAR_GAP) < 1e-6);
  const next = podPose(t + .05, train < 2 ? train : train - 1.5, 0, guideLength);
  assert.ok(Math.abs(next.u - cars[0].u) * guideLength < 1.5, 'pod jumps along the guideway');
}

// Walkers: continuous while visible (≤ 3.5 m/s, joggers included), appear/vanish only at a route end, turn only out of sight, hold still
// at a viewpoint; parties share their leader's route; paces vary.
const walks = [...path.promenades, ...path.decks];
let dwelling = 0;
const paces = new Set<number>();
for (let i = 0; i < 400; i++) {
  const length = walks[walkerRoute(walkerParty(i).id)].getLength();
  paces.add(Math.round(walkerPose(0, i, length).speed * 10));
  for (let t = 0; t < 1200; t += 1) {
    const a = walkerPose(t, i, length), b = walkerPose(t + 1, i, length);
    if (a.visible > 0 && b.visible > 0) assert.ok(Math.abs(a.u - b.u) * length < 3.5, `walker ${i} jumps`);
    if (a.visible > 0 && a.visible < 1) assert.ok(a.u < 5 / length || a.u > 1 - 5 / length, `walker ${i} fades mid-route`);
    if (a.forward !== b.forward) assert.ok(a.visible === 0 || b.visible === 0, `walker ${i} turns in view`);
    if (a.dwell === 1 && b.dwell === 1) { dwelling++; assert.equal(a.u, b.u, `walker ${i} drifts while stopped`); }
    assert.ok(Math.abs(a.dwell - b.dwell) <= .25 + 1e-9);
  }
}
assert.ok(dwelling > 0, 'no walker stops at a viewpoint');
assert.ok(paces.size > 10 && Math.max(...paces) >= 23, 'walkers share one pace or nobody jogs');
// P4: two mid-level decks planned (the Aqua City ones went with the lot). The mid deck from Fuji's west face is not built (it runs into the
// hull's footprint), so its parties stroll the promenades and the garden deck is route 2 (rex 2026-12-15: people walked in mid-air).
assert.deepEqual([0, 1, 2, 3, 4, 9, 14, 19].map(walkerRoute), [0, 1, 0, 1, 0, 2, 0, 2]);
assert.equal(path.decks.length, 1);
// Every deck route is one src/skyways.ts builds: clear of every megastructure footprint, so a deck walker always has a deck under them.
for (const deck of path.decks) for (const p of deck.getSpacedPoints(200)) assert.ok(!inMega(p.x, p.z, 0), `deck walker route at ${p.x.toFixed(0)}, ${p.z.toFixed(0)} has no deck`);
for (let i = 0; i < 60; i++) { const p = walkerParty(i); assert.ok(walkerParty(p.leader).leader === p.leader && walkerParty(p.leader).id === p.id); }
assert.deepEqual([0, 1, 2, 3, 4, 5].map(i => walkerParty(i).size), [1, 2, 2, 3, 3, 3]);

// Doorway trips: continuous at walking pace while visible.
for (let k = 0; k < 40; k++) for (let t = 0; t < 300; t += .5) {
  const a = doorwayPose(t, k, 30), b = doorwayPose(t + .5, k, 30);
  if (a.visible > 0 && b.visible > 0) assert.ok(Math.abs(a.d - b.d) < 1, `doorway walker ${k} jumps`);
}

// Street cars stay on the street kit's carriageway (the U route is its centre, src/layout.ts) with 0.5 m to spare, never close within 9 m
// in a lane, and move ≤ 15 m/s. `reach`: the kit's verge on one side (-1 inside, +1 outside) at d; planters need ≥ 6.35 m.
const reach = (side: number, d: number) => (side < 0 ? STREET_KIT.inside : STREET_KIT.outside).find(([f, t]) => d >= f && d < t)?.[2] ?? 0;
path.streets.forEach((street, r) => {
  const length = street.getLength(), cars = streetCarCount(r, length);
  for (const lane of [0, 1]) { const n = lane ? -laneOffset(r, 1) : laneOffset(r, 0); for (const edge of [-.95, .95]) assert.ok(Math.abs(n + edge) <= CARRIAGEWAY[r].half - .5, `street ${r} lane ${lane} off the carriageway`); }
  for (const lane of [0, 1]) for (let t = 0; t < 300; t += .5) {
    const at = Array.from({ length: cars }, (_, c) => streetCarPose(t, r, lane, c, cars, length));
    const shown = at.filter(c => c.visible > 0).map(c => c.d).sort((a, b) => a - b);
    for (let k = 1; k < shown.length; k++) assert.ok(shown[k] - shown[k - 1] > 9, `street ${r} lane ${lane} cars close up at ${t}s`);
    at.forEach((c, k) => { const next = streetCarPose(t + .5, r, lane, k, cars, length); if (c.visible > 0 && next.visible > 0) assert.ok(Math.abs(next.d - c.d) < 7.5, 'street car jumps'); });
  }
});
// Drop-off: the bay car is continuous, rests on the kit's footway clear of the carriageway and of any planter, and is back in its own lane slot whenever not in the bay.
{
  const street = path.streets[DROP_OFF.road], length = street.getLength(), cars = streetCarCount(DROP_OFF.road, length);
  DROP_OFF.cars.forEach((car, k) => {
    let parkedSeen = 0;
    for (let t = 0; t < 400; t += .25) {
      const a = dropOffPose(t, car, cars, length, DROP_OFF.stops[k]), b = dropOffPose(t + .25, car, cars, length, DROP_OFF.stops[k]);
      const slot = streetCarPose(t, DROP_OFF.road, DROP_OFF.lane, car, cars, length);
      if (a.visible > 0 && b.visible > 0) assert.ok(Math.abs(a.d - b.d) < 3.5 && Math.abs(a.bay - b.bay) < .15 && Math.abs(a.steer) < .2, `drop-off car ${car} jumps or swerves at ${t}s`);
      if (a.bay === 0) assert.ok(Math.abs(a.d - slot.d) < 1e-6, `drop-off car ${car} leaves its slot outside the bay`);
      if (a.parked >= 0) {
        parkedSeen++;
        assert.ok(a.leaving >= 0 && (b.parked < 0 || Math.abs(a.d - b.d) < 1e-6), 'parked car moves');
        // Lane 1 drives against the route, so its kerb side is the route's inside (−n).
        const off = laneOffset(DROP_OFF.road, DROP_OFF.lane) + DROP_OFF.bay;
        for (const along of [-2.3, 0, 2.3]) for (const across of [-.95, .95])
          assert.ok(off + across > CARRIAGEWAY[0].half - 1.2 && off + across < CARRIAGEWAY[0].half + reach(-1, a.d + along) - .3, `drop-off bay ${k} off the footway at d ${a.d.toFixed(0)}`);
        assert.ok(reach(-1, a.d) < 6.35, `drop-off bay ${k} stands among planters`);
      }
    }
    assert.ok(parkedSeen > 100, `drop-off car ${car} never parks`);
    // Cues: kerb indicator ahead of easing in and through braking, brake lamp only while slowing, road indicator before pulling away
    // and until back in lane; the nose dips under braking and lifts pulling away, never past 1°.
    let kerbBeforeBay = 0, roadBeforeMove = 0;
    for (let t = 0; t < 400; t += .25) {
      const a = dropOffPose(t, car, cars, length, DROP_OFF.stops[k]), b = dropOffPose(t + .25, car, cars, length, DROP_OFF.stops[k]);
      if (a.signal === 1 && a.bay === 0) kerbBeforeBay++;
      if (a.signal === -1 && a.parked >= 0) roadBeforeMove++;
      if (a.brake) assert.ok(a.signal === 1 && a.parked < 0 && a.pitch >= 0 && b.d !== a.d, 'brake lamp off the braking stretch');
      if (a.bay === 0 && b.bay === 0) assert.ok(a.signal >= 0 && !a.brake && a.pitch === 0, 'cue in plain traffic');
      if (a.parked >= 0 && a.leaving > 3) assert.equal(a.signal, 0, 'parked car signals early');
      assert.ok(Math.abs(a.pitch) < .0175 && Math.abs(a.pitch - b.pitch) < .005);
    }
    assert.ok(kerbBeforeBay > 4 && roadBeforeMove >= 10, `drop-off car ${car} gives no warning`);
  });
}

// Boats: over the fleet's whole period every visible hull keeps 2 m of water to every other (loop taxis, ferry, interchange boat,
// cruisers; a fading cruiser counts once it is a third grown).
{
  const hull = (b: ReturnType<typeof boatPoses>[number]) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), k = b.scale, mid = (HULL.bow + HULL.stern) / 2 * k;
    return { x: b.x + s * mid, z: b.z + c * mid, c, s, hx: HULL.x * k + 1, hz: (HULL.bow - HULL.stern) / 2 * k + 1 }; };
  const meet = (a: ReturnType<typeof hull>, b: ReturnType<typeof hull>) => [[a.c, -a.s], [a.s, a.c], [b.c, -b.s], [b.s, b.c]].every(u => {
    const ext = (o: typeof a) => o.hx * Math.abs(u[0] * o.c - u[1] * o.s) + o.hz * Math.abs(u[0] * o.s + u[1] * o.c);
    return Math.abs((b.x - a.x) * u[0] + (b.z - a.z) * u[1]) < ext(a) + ext(b); });
  for (let t = 0; t < WATER_PERIOD; t += .25) {
    const boats = boatPoses(t, path).map((b, i) => ({ b, i, full: i <= BOAT_COUNT + 1 ? 1.7 : 1.35 })).filter(o => o.b.scale > .3 * o.full).map(o => ({ i: o.i, h: hull(o.b) }));
    for (let a = 0; a < boats.length; a++) for (let b = a + 1; b < boats.length; b++) assert.ok(!meet(boats[a].h, boats[b].h), `boats ${boats[a].i} and ${boats[b].i} meet at ${t}s`);
  }
}
// Water taxis (rex 2026-12-12: they circled a 219 m loop in front of Fuji TV): BOAT_COUNT taxis pass through. Both route ends are out of
// the hero frame, also with the gate's swing at its console limit (±30° round the hero aim); each taxi waits TAXI_DWELL s at the stop
// off the pier head; and two taxis in the frame at once are always 60 m apart or more.
{
  const route = path.water, length = route.getLength(), aim = new T.Vector3(...HERO_TARGET);
  const frames = [-30, -20, 0, 20, 30].map(deg => { const c = heroSettledCamera(1920, 1080); c.position.sub(aim).applyAxisAngle(new T.Vector3(0, 1, 0), deg * Math.PI / 180).add(aim); c.lookAt(aim); c.updateMatrixWorld(true); return c; });
  const inFrame = (x: number, z: number) => frames.some(c => { const v = new T.Vector3(x, 0, z).project(c); return v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; });
  for (const u of [0, TAXI_FADE / length, 1 - TAXI_FADE / length, 1]) { const p = route.getPointAt(u); assert.ok(!inFrame(p.x, p.z), `taxi route at ${(u * length).toFixed(0)} m (${p.x.toFixed(0)}, ${p.z.toFixed(0)}) is in the hero frame`); }
  const stop = taxiStopAt(route), at = route.getPointAt(stop / length);
  assert.ok(Math.hypot(at.x - TAXI_STOP[0], at.z - TAXI_STOP[1]) < 2 && inFrame(at.x, at.z), 'the taxis stop off the pier head, in the frame');
  let waited = 0, closest = Infinity;
  for (let t = 0; t < WATER_PERIOD; t += .25) {
    const taxis = boatPoses(t, path).slice(0, BOAT_COUNT);
    if (taxis[0].still === 1) waited += .25;
    const seen = taxis.filter(b => b.scale > .3 && inFrame(b.x, b.z));
    for (let a = 0; a < seen.length; a++) for (let b = a + 1; b < seen.length; b++) closest = Math.min(closest, Math.hypot(seen[a].x - seen[b].x, seen[a].z - seen[b].z));
  }
  assert.equal(waited, TAXI_DWELL * WATER_PERIOD / TAXI_LAP, 'each lap one wait at the stop');
  assert.ok(closest >= 60, `two taxis in the frame ${closest.toFixed(0)} m apart`);
}
// Regional light corridors (ambient): every sample in front of the hero camera lies in the upper sky band and clear of the title block and HUD, all above
// 185 m; one corridor (two lanes) remains and its trails stay ≤ .35 × the craft spacing (P6: no scratches across the upper sky).
{
  const hero = heroSettledCamera(1920, 1080);
  assert.equal(path.sky.length, 2);
  path.sky.forEach((lane, k) => {
    for (let i = 0; i <= 600; i++) {
      const p = lane.getPointAt(i / 600), v = p.clone().applyMatrix4(hero.matrixWorldInverse), n = p.clone().project(hero), x = (n.x + 1) * 960, y = (1 - n.y) * 540;
      assert.ok(p.y > 185, `sky lane ${k} drops to ${p.y.toFixed(0)} m`);
      if (v.z >= 0) continue;
      assert.ok(y >= 120 && y <= 460 && !heroTextZone(x, y), `sky lane ${k} projects to ${x.toFixed(0)},${y.toFixed(0)}`);
    }
    const length = lane.getLength(), n = skyCount(length), trail = skyPose(0, k, length, 0).trail;
    assert.ok(n >= 10 && n <= 12 && length > 2000 && length < 4000, `sky lane ${k}: ${n} craft over ${length.toFixed(0)} m`);
    assert.ok(trail <= .35 * length / n, `lane ${k} trail ${trail.toFixed(0)} m is longer than .35 × spacing`);
  });
  for (let c = 0; c < 2; c += 2) for (let i = 0; i <= 50; i++) {
    const a = path.sky[c].getPointAt(i / 50), b = path.sky[c + 1].getPointAt(i / 50);
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - SKY_LANE_GAP) < 3, `corridor ${c / 2} lanes drift from ${SKY_LANE_GAP} m`);
  }
}
// Bay ferry lanes (ambient): 6–8 boats per lane, and over the whole period no ferry hull meets another boat's within 2 m (the odaiba test proves the
// lanes are visible open water; lane 0 shares open bay with the far cruiser runs, so the timing is checked, not a fixed distance).
{
  path.channels.forEach((lane, k) => assert.ok(shuttleCount(lane.getLength()) >= 6 && shuttleCount(lane.getLength()) <= 8, `channel ${k} carries ${shuttleCount(lane.getLength())} ferries`));
  // Hull circles (centre at mid-hull, radius to the bow corner) keep 2 m between every shuttle and every other boat.
  const circle = (b: { yaw: number; scale: number; x: number; z: number }) => ({ x: b.x + Math.sin(b.yaw) * (HULL.bow + HULL.stern) / 2 * b.scale, z: b.z + Math.cos(b.yaw) * (HULL.bow + HULL.stern) / 2 * b.scale,
    r: Math.hypot(HULL.x, (HULL.bow - HULL.stern) / 2) * b.scale });
  for (let t = 0; t < WATER_PERIOD; t += .5) {
    const shuttles = shuttlePoses(t, path.channels).filter(b => b.scale > .05).map(circle), others = boatPoses(t, path).filter(b => b.scale > .05).map(circle);
    shuttles.forEach((a, i) => [...shuttles.slice(i + 1), ...others].forEach(b => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.r + b.r + 2, `shuttle and boat meet at ${t}s`)));
  }
}
// Trains: each track's trains keep a fixed gap (never closing up), and each runs one way on its own beam.
{
  const lengths = path.tracks.map(c => c.getLength());
  for (let t = 0; t < 300; t += .5) for (const track of [0, 1]) {
    const heads = [0, 1].map(k => trainPose(t, k, 2, 0, lengths[track]).u * lengths[track]), tails = [0, 1].map(k => trainPose(t, k, 2, 5, lengths[track]).u * lengths[track]);
    const vis = [0, 1].map(k => trainPose(t, k, 2, 0, lengths[track]).visible > 0 || trainPose(t, k, 2, 5, lengths[track]).visible > 0);
    if (vis[0] && vis[1]) assert.ok(Math.min(Math.abs(heads[0] - tails[1]), Math.abs(heads[1] - tails[0])) > 50, `trains close up on track ${track}`);
    assert.ok(trainPose(t + .5, 0, 2, 0, lengths[track]).u * lengths[track] - heads[0] <= TRAIN_SPEED * .5 + 1e-6 || trainPose(t + .5, 0, 2, 0, lengths[track]).visible === 0);
  }
}

// Day rhythm: every group in 0..1, continuous through midnight, full when no hour is given; evenings busier than 4 am.
for (let h = 0; h < 24; h += .1) {
  const a = streetRhythm(h), b = streetRhythm(h + .1);
  for (const k of Object.keys(a) as (keyof typeof a)[]) { assert.ok(a[k] >= 0 && a[k] <= 1); assert.ok(Math.abs(a[k] - b[k]) < .06, `rhythm ${k} jumps at ${h.toFixed(1)}h`); }
}
assert.ok(Object.values(streetRhythm()).every(v => v === 1));
assert.ok(streetRhythm(18).people > 3 * streetRhythm(4).people && streetRhythm(4).children === 0 && streetRhythm(23.99).robots > .9);

// Benches: the backrest (.27 m behind the bench line) clears walker lanes (≤ 2.35 m incl. parties abreast and a .25 m body), and a
// sitter's feet (knee .31 m forward plus the .08 m shin) stop short of the lit edge tube (3.6 m − .3 m).
const benches = promenadeBenches(path.promenades.map(c => c.getLength()));
assert.ok(benches.length >= 16 && benches.every(b => b.u > 0 && b.rail < 1) && BENCH_OUT - .27 > 2.35 && BENCH_OUT + .39 < 3.3);
// Lanes clear the backrest (2.48 m) with a shoulder to spare and keep 0.25 m off the centre line; joggers run outside every party.
assert.ok(Array.from({ length: 400 }, (_, i) => { const p = walkerParty(i), w = walkerPose(0, p.leader); return w.lane + p.side; }).every(v => v >= .25 && v <= 2.1));
// Promenade stops: every spot used once, lone walkers sit at stools, parties stand at the rail; a walker holds exactly at its spot,
// fully veered out, and is back in its lane 6 m on.
const promenadeLengths = path.promenades.map(c => c.getLength()), stops = promenadeStops(promenadeLengths);
const used = [...stops.values()].filter(s => s !== false);
assert.ok(used.length >= 16 && new Set(used.map(s => `${s.route} ${s.at.toFixed(1)} ${s.out}`)).size === used.length, 'promenade spots shared');
for (const [i, stop] of stops) {
  if (stop === false) continue;
  assert.equal(stop.seat > 0 ? stop.out : RAIL_OUT, stop.seat > 0 ? STOOL_FRONT : stop.out);
  assert.equal(stop.seat > 0, walkerParty(i).size === 1);
  const length = promenadeLengths[walkerRoute(walkerParty(i).id)];
  let held = 0, far = 0;
  for (let t = 0; t < 4000; t++) {
    const w = walkerPose(t, i, length, stop);
    if (w.dwell > 0) { held++; assert.ok(Math.abs((w.forward ? w.u : 1 - w.u) * length - (w.forward ? stop.at : length - stop.at)) < 1e-6 && w.approach === 1); }
    if (w.visible > 0 && w.approach === 0) far++;
  }
  assert.ok(held > 0 && far > 0, `walker ${i} never stops at its spot`);
}

// Delivery robots: continuous at a steady pace, halting HANDOFF s just outside the far door while the collector comes out and back in.
for (let k = 0; k < 14; k++) {
  let waits = 0;
  for (let t = 0; t < 400; t += .25) {
    const a = robotPose(t, 500 + k, 30), b = robotPose(t + .25, 500 + k, 30);
    if (a.visible > 0 && b.visible > 0) assert.ok(Math.abs(a.d - b.d) <= .7 * .25 + 1e-9, `robot ${k} jumps`);
    if (a.waited >= 0) { waits++; assert.ok(Math.abs((a.reverse ? a.d : 30 - a.d) - ROBOT_HALT) < 1e-9); }
  }
  assert.ok(waits > 0);
}
assert.ok([0, 7, HANDOFF].every(t => collectorPose(t).e === 0) && collectorPose(3).e + .25 < ROBOT_HALT - .4, 'collector meets the robot');

// Group conversations include listening and silence, with at most one restrained gesture at any time.
const entranceStages=new Set<string>();let serviceUses=0,serviceWaits=0;
for(let time=-10;time<200;time+=.1){
  for(let j=0;j<2;j++){
    const a=entrancePose(time,0,30,j),b=entrancePose(time+.1,0,30,j);entranceStages.add(a.stage);
    if(a.visible>.5&&b.visible>.5)assert.ok(Math.abs(a.d-b.d)<.121,'entrance actor jumps or exceeds 1.2 m/s');
    assert.ok(a.d>=0&&a.d<=30&&Math.abs(a.lane)===.7);
    if(a.stage==='wait')assert.equal(a.walking,false);
    if(a.greeting>.99)assert.ok(Math.abs(a.yaw-(j?-Math.PI/2:Math.PI/2))<.02,'companions face one another');
  }
  const a=servicePose(time,0,3.75),b=servicePose(time+.1,0,3.75);
  assert.ok(Math.abs(a.u-b.u)*3.75<.121,'service customer jumps');
  if(a.dwell===1){serviceUses++;assert.equal(a.walking,false);assert.equal(a.u,1);}
  if(a.u===0&&!a.walking)serviceWaits++;
}
assert.equal(entranceStages.size,6);assert.ok(serviceUses&&serviceWaits);
for (const members of [2, 3]) for (let group = 0; group < 5; group++) {
  const speakers = new Set<number>(); let quiet = 0;
  for (let time = -20; time < 80; time += .1) {
    const turns = Array.from({ length: members }, (_, j) => conversationPose(time, group, j, members));
    assert.ok(turns.filter(p => p.gesture > .001).length <= 1);
    turns.forEach((p, j) => { assert.ok(p.attention >= 0 && p.attention <= 1 && p.gesture >= 0 && p.gesture <= .41);
      if (p.attention > 0) { assert.ok(p.toward >= 0 && p.toward < members && p.toward !== j); if (p.gesture > .001) speakers.add(j); }
    });
    if (turns.every(p => p.attention === 0)) quiet++;
  }
  assert.equal(speakers.size, members); assert.ok(quiet > 0);
}
// Visits stay fully visible at the group, return to their own door, and never jump between visible positions.
for (let group = 0; group < 5; group++) {
  let outbound = 0, returning = 0, staying = 0, indoors = 0;
  for (let time = 0; time < 240; time += .1) {
    const a = visitPose(time, group, 20), b = visitPose(time + .1, group, 20);
    assert.ok(a.u >= 0 && a.u <= 1 && Math.abs(a.u - b.u) * 20 <= .12 + 1e-8);
    if (a.dwell > 0) { staying++; assert.equal(a.u, 1); assert.equal(a.visible, 1); assert.equal(a.walking, false); }
    if (a.walking && a.visible === 1) { if (a.returning) returning++; else outbound++; }
    if (!a.visible) { indoors++; assert.equal(a.u, 0); }
  }
  assert.ok(outbound && returning && staying && indoors);
}

// Interchange transfers: ≤ 2 m/s on the pier, appear/vanish only at the shore end or the boat, and board only while it is docked.
for (let k = 0; k < TRANSFERS; k++) for (let t = 0; t < 120; t += .1) {
  const a = transferPose(t, k), b = transferPose(t + .1, k);
  assert.ok(a.d >= -2 - 1e-9 && a.d <= INTERCHANGE.pier + 3 + 1e-9);
  if (a.visible > 0 && b.visible > 0) assert.ok(Math.hypot(a.d - b.d, a.side - b.side) < .2 + 1e-9, `transfer ${k} jumps at ${t.toFixed(1)}s`);
  if (a.visible < 1 && a.visible > 0) assert.ok(a.d < 2 || (a.d > INTERCHANGE.pier - 1 && dockMotion(t).docked), `transfer ${k} fades mid-pier at ${t.toFixed(1)}s`);
}

// Aircraft slots: the first ten spread over both lanes; wingmen trail their leader; pods replace winged craft as automation rises.
assert.deepEqual([0, 1].map(i => aircraftSlot(i).lane), [0, 1]);
assert.equal(new Set(Array.from({ length: 10 }, (_, i) => aircraftSlot(i).phase + aircraftSlot(i).lane)).size, 10);
assert.ok(aircraftSlot(20).wingman === 2 && aircraftSlot(20).phase === aircraftSlot(0).phase && PLATOON > 22 + 10, 'wingmen keep 10 m clear of a 22 m span');
for (let i = 0; i < 32; i++) { assert.equal(podShare(0, i), 0); assert.equal(podShare(1, i), 1); }
// Every settled hub level (0–6 automated ports) shows whole craft only, with more pods as automation rises.
let pods = -1;
for (let ports = 0; ports <= 6; ports++) {
  const level = automationActivity(ports / 6).level, shares = Array.from({ length: 30 }, (_, i) => podShare(level, i));
  assert.ok(shares.every(v => v === 0 || v === 1), `half-faded craft at ${ports} ports`);
  const n = shares.filter(v => v === 1).length; assert.ok(n >= pods); pods = n;
}

assert.ok(guideStrength(.01, .99, true) > .9);
assert.equal(guideStrength(.01, .99, false), 0);
assert.equal(guideStrength(.5, 0, true), 0);
// Crossings: on the kit (where it draws their light panels or bridges); on the U with footway at least 1.5 m deep on both sides 8.7 m up and
// down the route; on the boulevard clear of the planter gaps round the sphere's tripod.
for (const { road, d } of CROSSINGS) {
  const kit = road ? BOULEVARD.crossings : STREET_KIT.crossings, from = road ? 0 : STREET_KIT.from;
  assert.ok((kit as readonly number[]).includes(d) && d > from + 9 && d < path.streets[road].getLength() - 9, `crossing ${d} off the kit`);
  if (road) assert.ok([...BOULEVARD.gaps.median, ...BOULEVARD.gaps.terraces].every(([f, t]) => d + 9 < f || d - 9 > t), `crossing ${d} at the tripod`);
  else for (let along = -8.7; along <= 8.7; along += .5) for (const side of [-1, 1]) assert.ok(reach(side, d + along) >= 1.5, `crossing ${d} footway too shallow at ${along}`);
}
// Street traffic as simulated by the real actors over 15 min at 0.1 s (evening crowd and commute): cars never close within 1.5 m in a
// lane or exceed 15 m/s, never stand between a crossing's stop line and its far side while residents cross, actually stop and queue
// for crossings, catch up with their free slots afterwards, and every crosser drawn keeps clear of every car body drawn.
{
  const scene = new T.Scene(), update = mobility(scene), mesh = (name: string) => scene.children.find(o => o.name === name) as T.InstancedMesh;
  const people = mesh('doorway-walkers'), bodies = [mesh('street-cars'), mesh('street-pods'), mesh('boulevard-pods')], m = new T.Matrix4(), q = new T.Matrix4(), v = new T.Vector3(), sc = new T.Vector3();
  const crossers = people.count - 2 * CROSSINGS.length, crossed = CROSSINGS.map(() => 0), was = CROSSINGS.map(() => 'idle');
  let stops = 0, queued = 0, brakes = 0, lag = 0, parked = 0, drawn = 0, prev: ReturnType<ReturnType<typeof mobility>['traffic']>['cars'] | null = null;
  for (let t = 1000; t < 1900; t += .1) {
    update(presets.neutral, t, .5, 0, 18);
    const { cars, crossings } = update.traffic();
    for (const road of [0, 1]) for (const lane of [0, 1]) {
      const inLane = cars.filter(c => c.road === road && c.lane === lane && !c.bay).sort((a, b) => a.x - b.x);
      for (let k = 1; k < inLane.length; k++) assert.ok(inLane[k].x - inLane[k].length / 2 - inLane[k - 1].x - inLane[k - 1].length / 2 > 1.5, `cars close up on ${road}/${lane} at ${t.toFixed(1)}s`);
      queued += inLane.filter((c, k) => c.v < .1 && k + 1 < inLane.length && inLane[k + 1].v < .1 && inLane[k + 1].x - c.x < 12).length;
    }
    cars.forEach((c, k) => { assert.ok(c.v <= 15, 'street car too fast'); lag = Math.max(lag, c.lag - (c.road ? 200 : 0)); if (c.bay) parked++; if (prev && !c.bay && Math.abs(c.x - prev[k].x) < 100) assert.ok(Math.abs(c.x - prev[k].x) < 1.6, 'street car jumps'); if (c.brake) brakes++; });
    crossings.forEach((c, k) => {
      if (c.phase === 'cross' && was[k] !== 'cross') crossed[k]++; was[k] = c.phase;
      for (const { lane, x } of c.lanes) for (const car of cars) if (car.road === c.road && car.lane === lane && !car.bay) {
        const front = car.x + car.length / 2, rear = car.x - car.length / 2;
        if (c.phase === 'cross') assert.ok(front < x - 3.5 || rear > x + 2.5, `car on crossing ${k} while residents cross at ${t.toFixed(1)}s`);
        if (car.v < .1 && Math.abs(x - 4 - front) < 1) stops++;
      }
    });
    prev = cars;
    // Drawn bodies: each crosser outside every drawn car's footprint (+0.3 m), in that car's own frame.
    for (let j = crossers; j < people.count; j++) {
      people.getMatrixAt(j, m); if (sc.setFromMatrixScale(m).x < .5) continue; const at = new T.Vector3().setFromMatrixPosition(m); drawn++;
      for (const body of bodies) for (let i = 0; i < body.count; i++) {
        body.getMatrixAt(i, q); if (sc.setFromMatrixScale(q).x < .5) continue;
        v.copy(at).applyMatrix4(q.clone().invert());
        assert.ok(Math.abs(v.x) > .95 + .3 / sc.x || Math.abs(v.z) > 2.3 + .3 / sc.z, `crosser ${j} inside car ${i} at ${t.toFixed(1)}s`);
      }
    }
  }
  assert.ok(crossed.every((n, k) => n >= (CROSSINGS[k].road ? 5 : 10)) && stops > 50 && queued > 20 && brakes > 500 && drawn > 2000, `crossings ${crossed}, stops ${stops}, queued ${queued}, brakes ${brakes}, drawn crossers ${drawn}`);
  // Delays recover: no slot falls more than 200 m behind its free slot (400 m on the boulevard, whose light bridges take 13 s to cross; measured peaks 215 m evening, 303 m morning),
  // and the drop-off cars still spend long spells in their bays. The boulevard's bridges are crossed less often (every 2 min or so).
  assert.ok(lag < 200 && parked > 4000, `lag ${lag.toFixed(0)} m, parked frames ${parked}`);
  // A longer, cheaper run (morning, low automation, fresh actors): lanes, crossings and recovery only. Lane ends wrap round the loop
  // and once stopped a car there every lap; drop-off pull-outs once merged into queues.
  const morning = mobility(new T.Scene());
  for (let t = 40000; t < 41800; t += .1) {
    morning(presets.neutral, t, 0, 0, 8);
    const { cars, crossings } = morning.traffic();
    for (const road of [0, 1]) for (const lane of [0, 1]) {
      const inLane = cars.filter(c => c.road === road && c.lane === lane && !c.bay).sort((a, b) => a.x - b.x);
      for (let k = 1; k < inLane.length; k++) assert.ok(inLane[k].x - inLane[k].length / 2 - inLane[k - 1].x - inLane[k - 1].length / 2 > 1.5, `morning cars close up on ${road}/${lane} at ${t.toFixed(1)}s`);
    }
    assert.ok(cars.every(c => c.lag < (c.road ? 400 : 200)), `morning lag at ${t.toFixed(1)}s`);
    for (const c of crossings) if (c.phase === 'cross') for (const { lane, x } of c.lanes) for (const car of cars)
      if (car.road === c.road && car.lane === lane && !car.bay) assert.ok(car.x + car.length / 2 < x - 3.5 || car.x - car.length / 2 > x + 2.5, `morning car on a crossing at ${t.toFixed(1)}s`);
  }
  console.log(`PASS: street traffic — crossings ${crossed.join('/')} in 15 min, ${stops} stop-line and ${queued} queue frames, max lag ${lag.toFixed(0)} m; cars clear of each other and of crossers.`);
}
console.log(`PASS: Odaiba actors — air tiers clear landmarks, sites and beacons, sphere and interchange berths, pod spacing on ${guideLength.toFixed(0)} m of guideway, walker/party/doorway/transfer continuity, street cars on the road and spaced, drop-off bays on paving, day rhythm, benches, ${beacons.length} lane beacons, aircraft slots, guide lights.`);

// crowdLife (P2-1): a placed pair faces each other and takes turns; a same-facing row stays put; an errand stays behind its spot
// and never walks into a wall placed behind it.
{
  const { crowdLife, pedestrians } = await import('../src/mobility.ts');
  const T = await import('three');
  const root = new T.Group(), wall = new T.Mesh(new T.BoxGeometry(4, 3, .2), new T.MeshBasicMaterial());
  wall.position.set(20, 1.5, -.8); root.add(wall);
  const spots = [{ x: 0, y: 0, z: 0, yaw: 0 }, { x: 1.5, y: 0, z: 0, yaw: Math.PI },
    { x: 10, y: 0, z: 0, yaw: 0 }, { x: 11, y: 0, z: 0, yaw: .1 },
    { x: 20, y: 0, z: 0, yaw: 0 }, { x: 30, y: 0, z: 0, yaw: Math.PI / 2 }];
  const crowd = pedestrians(root, spots.length, 'test-people', false), m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
  const motion = crowdLife(crowd, spots, 1, root);
  const at = (i: number) => { crowd.meshes[0].getMatrixAt(i, m); m.decompose(p, q, s); return { x: p.x, z: p.z, yaw: new T.Euler().setFromQuaternion(q, 'YXZ').y }; };
  let wallMoved = 0, errandMax = 0, rowMoved = 0;
  for (let t = 0; t < 60; t += .25) {
    motion(t);
    const a = at(0), b = at(1);
    assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - 1.5) < .01, 'pair stands 1.5 m apart');
    assert.ok(Math.abs(Math.atan2(b.x - a.x, b.z - a.z) - a.yaw) < .01, 'pair member 0 faces member 1');
    rowMoved = Math.max(rowMoved, Math.hypot(at(2).x - 10, at(2).z), Math.hypot(at(3).x - 11, at(3).z));
    wallMoved = Math.max(wallMoved, Math.hypot(at(4).x - 20, at(4).z));
    const e = at(5); errandMax = Math.max(errandMax, Math.hypot(e.x - 30, e.z)); assert.ok(e.x <= 30 + 1e-6, 'errand walks behind its spot');
  }
  assert.equal(rowMoved, 0, 'a same-facing row stays put');
  assert.equal(wallMoved, 0, 'no stroll into the wall behind');
  assert.ok(errandMax > 1.5 && errandMax <= 1.6 + 1e-6, `errand strolls 1.6 m (${errandMax})`);
}

// Train station stops (living-city P2-4): each train dwells TRAIN_DWELL s with its lead car at the stop, never exceeds TRAIN_SPEED,
// and trains on a track still keep their gap.
{
  const { trainStops, TRAIN_DWELL } = await import('../src/mobility.ts');
  const tracks = routes().tracks, lengths = tracks.map(c => c.getLength()), stops = trainStops(tracks);
  for (const track of [0, 1]) {
    const L = lengths[track], at = (t: number, k: number, car = 0) => trainPose(t, k, 2, car, L, stops[track]);
    let still = 0, longest = 0;
    for (let t = 0; t < 400; t += .25) {
      const h = at(t, 0).u * L, next = at(t + .25, 0).u * L;
      assert.ok(next - h <= TRAIN_SPEED * .25 + 1e-6 || at(t + .25, 0).visible === 0, 'train within speed');
      if (Math.abs(next - h) < 1e-9 && Math.abs(h - stops[track]) < .01) { still += .25; longest = Math.max(longest, still); } else still = 0;
      const heads = [0, 1].map(k => at(t, k).u * L), tails = [0, 1].map(k => at(t, k, 5).u * L), vis = [0, 1].map(k => at(t, k).visible > 0 || at(t, k, 5).visible > 0);
      if (vis[0] && vis[1]) assert.ok(Math.min(Math.abs(heads[0] - tails[1]), Math.abs(heads[1] - tails[0])) > 50, `stopping trains close up on track ${track}`);
    }
    assert.ok(Math.abs(longest - TRAIN_DWELL) <= .5, `train dwells ${TRAIN_DWELL} s at the station (got ${longest})`);
  }
}
