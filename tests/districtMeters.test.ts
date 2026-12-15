import assert from './assert.ts';
import * as T from 'three';
import { onBayPlinth } from '../src/automationBays.ts';
import { HERO_FRAME_SLOTS, towerFamily, ladderHybrid, ladderShare, rungStep, AutomationDistrict, ConcentrationDistrict, EnvironmentDistrict, stageRanks, PULSE_SECONDS, PULSE_WAVE_GAP, SharingDistrict, SlotLevels, PRIVATE_RISE, facadeClimate, publishRoofGardens } from '../src/districtMeters.ts';
import { changeSites } from '../src/layout.ts';
import { publicLight, trail } from '../src/cityRig.ts';
import { CARS, mobility, promenadeStops, routes, trainPose, trainStops, walkerParty, walkerPose, walkerRoute } from '../src/mobility.ts';
import { presets } from '../src/presets.ts';
import { deriveExhibitionLayout } from '../survey/src/shared/cityView.ts';
import { residentBodies } from '../src/residentCrowd.ts';

/** A ladder target with the given rungs; the rest mixed. */
const at = (t: Partial<Record<'nw' | 'ne' | 'sw' | 'se', number>> = {}) => ({ tiers: { nw: 0, ne: 0, sw: 0, se: 0, ...t } });
const env = (score: number) => deriveExhibitionLayout({ automation: 0, publicSharing: 0, environmentalPriority: score, urbanConcentration: 0 });

// SlotLevels eases over the shared 3 s transition and reports target changes.
const levels = new SlotLevels(2);
assert.equal(levels.setTargets(() => 1, 0, false), true);
levels.update(1.5);
assert.ok(levels.value[0] > .4 && levels.value[0] < .6, 'halfway through the 3 s ease');
levels.update(3);
assert.deepEqual([...levels.value], [1, 1]);
assert.equal(levels.setTargets(() => 1, 4, false), false, 'same target is not a change');

// A second scheduled result samples the currently displayed state, not the first transition's future.
const pending = new SlotLevels(1);
pending.setTargets(() => 1, 5.12, false);
pending.setTargets(() => 0, 8.12, false, 0, 3);
assert.equal(pending.value[0], 0, 'superseding before start must not jump to the old target');
pending.update(8.12);
assert.equal(pending.value[0], 0);

// History changes the order, not the number of selected slots; matching complements still cover every slot.
const seeded = new SlotLevels(17), complement = new SlotLevels(17);
seeded.setTargets(i => i < 8 ? 1 : 0, 0, true, 1234);
const originalOrder = [...seeded.value];
assert.equal(seeded.visible(), 8);
complement.setTargets(i => i < 8 ? 0 : 1, 0, true, 1234);
seeded.value.forEach((v, i) => assert.equal(v + complement.value[i], 1));
assert.equal(seeded.setTargets(i => i < 8 ? 1 : 0, 1, false, 1234), false);
assert.equal(seeded.setTargets(i => i < 8 ? 1 : 0, 2, false, 5678), true);
assert.deepEqual([...seeded.value], originalOrder, 'history retarget preserves current transforms');
seeded.update(3.5);
assert.ok(seeded.value.some(v => v > 0 && v < 1));
seeded.update(5);
assert.equal(seeded.visible(), 8);
assert.notDeepEqual([...seeded.value], originalOrder);

const district = new EnvironmentDistrict(new T.Scene());
let d = district.getDiagnostics();
assert.ok(d.slots >= 12, `promenade bays: ${d.slots}`);

// Low: mostly sails, mist towers, white louvres. High: mostly planted pergolas, no towers, planted facades.
district.setTarget(env(-7.5), 0, true);
d = district.getDiagnostics();
assert.equal(d.visibleCanopies + d.visibleSails, d.slots);
assert.ok(d.visibleSails > d.slots * .6 && d.visibleCoolingTowers > 0);
assert.ok(facadeClimate.louvre.value > .5 && facadeClimate.green.value === 0);
const lowSails = d.visibleSails;

district.setTarget(env(0), 1, true);
d = district.getDiagnostics();
assert.equal(d.visibleCoolingTowers, 0, 'mist towers only below mixed');
assert.ok(d.visibleSails < lowSails && d.visibleCanopies > 0, 'mixed is a hybrid');
assert.ok(Math.abs(facadeClimate.green.value - facadeClimate.louvre.value) < 1e-9 && facadeClimate.green.value < .2);

// Live change animates; roofs published mid-run adopt the current target.
district.setTarget(env(7.5), 2, false);
assert.ok(district.getDiagnostics().visibleSails > 0, 'sails sink over the transition, not instantly');
publishRoofGardens([[0, 0, 20, 8], [40, 0, 20, 8], [80, 0, 20, 4.4]]);
district.update(5.1);
d = district.getDiagnostics();
assert.ok(d.visibleCanopies > d.slots * .6 && facadeClimate.green.value > .5 && facadeClimate.louvre.value === 0);
assert.equal(d.roofs, 3);
assert.equal(d.visibleRoofCrowns + d.visibleRoofSails, 3);

// Legacy v1 hides the district layer and clears facades back to the art-reviewed look.
district.hide();
assert.equal(facadeClimate.green.value + facadeClimate.louvre.value, 0);
console.log(`PASS: environment district — ${d.slots} promenade bays, sails/pergolas/mist towers, roof sails/forest, facade shares, late roofs, legacy hide.`);

// Roof assets arriving after the survey snapshot use its remembered history seed.
district.setTarget(env(0), 6, true, 1234);
publishRoofGardens(Array.from({ length: 12 }, (_, i) => [i * 30, 0, 20, 8]));
const roofCover = district.root.getObjectByName('environment-district-roof-sails') as T.InstancedMesh;
const lateRoofs = [...roofCover.instanceMatrix.array];
district.setTarget(env(0), 7, true, 1234);
assert.deepEqual([...roofCover.instanceMatrix.array], lateRoofs);
district.setTarget(env(0), 8, true, 5678);
assert.notDeepEqual([...roofCover.instanceMatrix.array], lateRoofs);
district.hide();

// Reapplying an unchanged fractional target must keep the running ease (including Float32 rounding).
const repeated = new SlotLevels(1);
repeated.setTargets(() => 1 / 6, 0, false);
assert.equal(repeated.setTargets(() => 1 / 6, 1, false), false);
repeated.update(1.5);
assert.ok(Math.abs(repeated.value[0] - 1 / 12) < 1e-7);

// Automation uses authoritative ports; same-target events, interrupted live changes and reset/legacy remain deterministic.
const automation = new AutomationDistrict(new T.Scene());
assert.equal(automation.level, undefined);
automation.setTarget(at({ nw: -3 }), 0, true);
const low = automation.getDiagnostics();
assert.ok(low.pavilions >= 6);
assert.equal(low.visibleStaffedPavilions, low.pavilions);
assert.equal(low.visibleDronePorts, 0, 'human-led bays carry no drone ports');
assert.deepEqual([low.loopAircraft, low.guidewayPods, low.walkers], [2, 12, 400]);
automation.setTarget(at({ nw: 3 }), 1, false);
automation.update(2.5);
const midway = automation.level!;
assert.ok(Math.abs(midway - .5) < 1e-7);
assert.equal(automation.setTarget(at({ nw: 3 }), 2.5, false), false);
automation.update(4);
const high = automation.getDiagnostics();
assert.equal(high.visibleStaffedPavilions, 0);
assert.equal(high.visibleDronePorts, high.pavilions, 'P7: every bay becomes a drone port, not empty ground');
const portMatrix = new T.Matrix4(), portScale = new T.Vector3();
const portBay = automation.autonomousDesign.indexOf(0);
(automation.root.getObjectByName('automation-drone-ports') as T.InstancedMesh).getMatrixAt(portBay, portMatrix);
assert.ok(Math.abs(portScale.setFromMatrixScale(portMatrix).y - automation.scales[portBay]) < 1e-6, 'ring tower stands at its bay scale (R3)');
assert.ok(automation.scales.every(k => k >= 1.5 && k <= 2), 'every bay keeps 1.5-2x');
assert.deepEqual([high.loopAircraft, high.guidewayPods, high.walkers], [30, 24, 120]);
automation.setTarget(at({ nw: -3 }), 5, false);
automation.update(6);
const interrupted = automation.level!;
automation.setTarget(at(), 6, false);
assert.equal(automation.level, interrupted, 'retarget preserves current level');
automation.update(9);
const mixed = automation.getDiagnostics();
assert.ok(mixed.visibleStaffedPavilions > 0 && mixed.visibleStaffedPavilions < mixed.pavilions);
assert.equal(mixed.visibleStaffedPavilions + mixed.visibleDronePorts, mixed.pavilions, 'mixed bays are each staffed or autonomous');
assert.deepEqual([mixed.loopAircraft, mixed.guidewayPods, mixed.walkers], [16, 18, 260]);
automation.setTarget(at({ nw: -3 }), 10, true);
assert.equal(automation.getDiagnostics().walkers, 400, 'snapshot/reset is immediate');
automation.hide(); automation.update(20);
assert.equal(automation.level, undefined);
assert.equal(automation.root.visible, false);
console.log(`PASS: automation district — ${low.pavilions} staffed pavilions ↔ drone ports, aircraft/pods/walker mapping, same targets, live retarget, reset and legacy hide.`);

// Check the actual actor matrices, not just the diagnostic counts, and preserve standalone/legacy poses.
const actorScene = new T.Scene(), updateActors = mobility(actorScene);
// Studio crowds draw one fleet per body (src/residentCrowd.ts residentBodies); person i is a slot in their body's fleet. Other
// fleets draw one mesh per material, sharing each matrix, so their first mesh stands for the fleet.
const studio = (o: T.Object3D) => ((o as T.Mesh).material as T.Material).name.startsWith('studio-');
const fleets = (name: string) => {
  const all = actorScene.children.filter(o => o.name === name) as T.InstancedMesh[];
  return all.some(studio) ? all : all.slice(0, 1);
};
const fleet = (name: string) => fleets(name)[0];
const matrices = (name: string) => fleets(name).flatMap(f => [...f.instanceMatrix.array]);
// `slots` limits the count to a crowd's first people (walkers precede the interchange transfers in 'promenade-walkers').
const visible = (name: string, slots = Infinity) => {
  const all = fleets(name), matrix = new T.Matrix4(), scale = new T.Vector3(), total = all.reduce((n, f) => n + f.count, 0);
  const bodies = all.some(studio) ? residentBodies(name, total) : [], seen = new Map<string, number>(); let count = 0;
  for (let i = 0; i < Math.min(total, slots); i++) {
    const body = bodies[i], k = seen.get(body) ?? 0; seen.set(body, k + 1);
    const mesh = body ? all.find(f => (f.material as T.Material).name === 'studio-' + body)! : all[0];
    mesh.getMatrixAt(body ? k : i, matrix); scale.setFromMatrixScale(matrix); if (scale.length() > 1e-4) count++;
  }
  return count;
};
updateActors(presets.neutral, 20);
const names = ['guideway-pods', 'promenade-walkers', 'air-taxis', 'air-pods', 'water-taxis', 'street-cars', 'street-pods'];
const legacyMatrices = names.map(matrices);
// Walker slots between trips are out of sight (inside a building), so count the slots whose current trip is in view.
const walks = [...routes().promenades, ...routes().decks];
const stops = promenadeStops(walks.slice(0, 2).map(c => c.getLength()));
const walking = (count: number) => Array.from({ length: count }, (_, i) => walkerParty(i)).filter(p => walkerPose(20, p.leader, walks[walkerRoute(p.id)].getLength(), stops.get(p.leader)).visible > 0).length;
// Guideway cars in sight at t = 20: trains stop at the station (living-city P2-4), so a lit slot may be beyond a track end.
const tracks = routes().tracks, trackStops = trainStops(tracks);
const inSight = (pods: number) => Array.from({ length: pods }, (_, k) => { const train = Math.floor(k / CARS), track = train % 2;
  return trainPose(20, train >> 1, 2, k % CARS, tracks[track].getLength(), trackStops[track]).visible > 0; }).filter(Boolean).length;
for (const [ports, aircraft, pods, walkers] of [[1, 3, 12, 400], [3, 17, 18, 260], [5, 31, 24, 120]]) {
  for (const state of [presets.still, presets.pulse]) {
    updateActors(state, 20, ports / 6);
    // Each aircraft slot is drawn as either a winged craft or an autonomous pod at settled levels.
    assert.deepEqual([visible('air-taxis') + visible('air-pods'), /* lead, middle and tail cars are separate fleets */ visible('guideway-pods-lead') + visible('guideway-pods') + visible('guideway-pods-tail'), visible('promenade-walkers', 400)], [aircraft, inSight(pods), walking(walkers)]);
  }
}
// Street traffic keeps every drawn slot while human-driven cars give way to autonomous pods: all cars at low, both at mixed, all pods at high.
{
  const street = [1, 3, 5].map(ports => { updateActors(presets.neutral, 20, ports / 6); return [visible('street-cars'), visible('street-pods')]; });
  assert.ok(street[0][0] > 20 && street[0][1] === 0 && street[1][0] > 0 && street[1][1] > 0 && street[2][0] === 0, `street fleet by automation ${JSON.stringify(street)}`);
  assert.ok(street.every(([cars, pods]) => cars + pods === street[0][0]), 'automation swaps vehicles, never the amount of traffic');
}
// Resting people (benches, rails, forecourts) are present or absent at any crowd level, never shrunk into their bench.
updateActors(presets.neutral, 20, 5 / 6, 0, 15);
{
  const matrix = new T.Matrix4(), scale = new T.Vector3();
  for (const mesh of fleets('resting-people')) for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, matrix); const s = scale.setFromMatrixScale(matrix).x; assert.ok(s < .01 || s > .9, `resting person ${i} drawn at ${s.toFixed(2)} scale`); }
}
updateActors(presets.neutral, 20);
names.forEach((name, i) => assert.deepEqual(matrices(name), legacyMatrices[i], `${name} restores legacy matrices`));
assert.equal(visible('street-pods'), 0, 'standalone streets keep human-driven cars');
console.log('PASS: actual P2 actor matrices match low/mixed/high independently of day mood; original standalone/legacy poses restored.');

const sharing = new SharingDistrict(new T.Scene());
sharing.setTarget(at({ sw: -3 }), 0, true);
assert.equal(sharing.getDiagnostics().visiblePrivateRooms, sharing.bays.length);
assert.equal(sharing.getDiagnostics().visibleOpenRooms, 0);
assert.equal(sharing.getDiagnostics().vaults, Math.ceil(sharing.bays.length / 2), 'every other room carries a vault');
{
  const vaultScale = (i: number) => { const m = new T.Matrix4(), v = new T.Vector3();
    (sharing.root.getObjectByName('sharing-private-gardens') as T.InstancedMesh).getMatrixAt(i, m); return v.setFromMatrixScale(m).x; };
  assert.ok(vaultScale(0) > 10 && vaultScale(1) < 1e-2, 'only vaulted rooms show glass when private');
}
sharing.setTarget(at({ sw: 3 }), 1, false);
// Build choreography: the mass moves between BUILD_MASS (.35 s) and BUILD_BEAT (2.45 s), so its midpoint is 1.4 s in.
sharing.update(2.4);
const screens = sharing.root.getObjectByName('sharing-private-gardens') as T.InstancedMesh;
const matrix = new T.Matrix4(), scale = new T.Vector3();
screens.getMatrixAt(0, matrix); scale.setFromMatrixScale(matrix);
assert.ok(Math.abs(scale.y - PRIVATE_RISE * sharing.bays[0].r / 2) < 1e-4, 'private wall is halfway down at the middle of the build phase');
assert.equal(sharing.setTarget(at({ sw: 3 }), 2.5, false), false);
sharing.update(4);
assert.equal(sharing.getDiagnostics().visibleOpenRooms, sharing.bays.length);
assert.equal(sharing.getDiagnostics().visiblePrivateRooms, 0);
{
  const parasols = sharing.root.getObjectsByProperty('name', 'sharing-open-plazas')[1] as T.InstancedMesh;
  sharing.root.updateMatrixWorld(true);
  const transform = new T.Matrix4(); parasols.getMatrixAt(2, transform);
  const origin = new T.Vector3(-3, 30, -6).applyMatrix4(transform).applyMatrix4(parasols.matrixWorld);
  const hits = new T.Raycaster(origin, new T.Vector3(0, -1, 0)).intersectObject(parasols);
  assert.ok(hits.some(hit => hit.instanceId === 2 && hit.point.y > 8), 'parasol canopy is visible from above');
}
{
  const scaleOf = (mesh: T.InstancedMesh, i: number) => { const m = new T.Matrix4(), v = new T.Vector3(); mesh.getMatrixAt(i, m); return v.setFromMatrixScale(m).x; };
  const halos = sharing.root.getObjectsByProperty('name', 'sharing-open-halos')[0] as T.InstancedMesh;
  const steps = sharing.root.getObjectByName('sharing-open-steps') as T.InstancedMesh;
  assert.ok(scaleOf(steps, 0) > 10 && scaleOf(halos, 0) < 1e-2 && scaleOf(halos, 1) > 10 && scaleOf(steps, 1) < 1e-2, 'open rooms alternate steps / halo canopies');
}
for (const object of sharing.root.children) {
  const mesh = object as T.InstancedMesh;
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix);
    assert.ok(matrix.determinant() > 0, 'hidden parts keep invertible matrices for G-buffer normals');
  }
}
sharing.setTarget(at({ sw: -3 }), 5, false); sharing.update(6);
screens.getMatrixAt(0, matrix); scale.setFromMatrixScale(matrix); const interruptedHeight = scale.y;
sharing.setTarget(at(), 6, false);
screens.getMatrixAt(0, matrix); scale.setFromMatrixScale(matrix);
assert.equal(scale.y, interruptedHeight, 'retarget does not jump');
sharing.update(9);
const hybrid = sharing.getDiagnostics();
assert.ok(hybrid.visibleOpenRooms > 0 && hybrid.visiblePrivateRooms > 0);
assert.equal(hybrid.visibleOpenRooms + hybrid.visiblePrivateRooms, hybrid.rooms);
sharing.setTarget(at({ sw: 3 }), 10, true);
assert.equal(sharing.getDiagnostics().visibleOpenRooms, hybrid.rooms, 'snapshot/reset is immediate');
sharing.hide(); sharing.update(20);
assert.equal(sharing.root.visible, false);
assert.equal(sharing.getDiagnostics().visibleOpenRooms + sharing.getDiagnostics().visiblePrivateRooms, 0);
console.log(`PASS: sharing — ${hybrid.rooms} water gardens, actual screen matrices, mixed, same target, interruption, snapshot and legacy hide.`);

// P4: low scatters every pod with no towers; high raises every tower with no pods; mixed keeps about half of each.
const concentration = new ConcentrationDistrict(new T.Scene());
const counts = () => { const d = concentration.getDiagnostics(); return [d.visibleTowers, d.visiblePods]; };
concentration.setTarget(at({ se: -3 }), 0, true);
assert.deepEqual(counts(), [0, concentration.pods.length]);
concentration.setTarget(at({ se: 3 }), 1, false);
concentration.update(2.5);
const towerMesh = concentration.root.getObjectByName('concentration-vertical-towers') as T.InstancedMesh;
// P7: four silhouette families (twisted / terraced / twin / open frame on the hero slots) split the slots; their batches hold exactly the ten towers.
const towerBatches = concentration.root.children.filter(o => o.name === 'concentration-vertical-towers') as T.InstancedMesh[];
// P1: towers that would pierce a megastructure are not built, so the family sizes follow whatever remains of the ten sites.
assert.equal(new Set(concentration.towers.map((_, i) => towerFamily(i).family)).size, 4, 'four tower families');
assert.ok(towerBatches.every(m => m.count <= concentration.towers.length), 'family batches never exceed the tower count');
assert.ok(HERO_FRAME_SLOTS.every(i => towerFamily(i).family === 3), 'hero slots use the open-frame family');
const rising = new T.Vector3();
towerMesh.getMatrixAt(0, matrix); rising.setFromMatrixScale(matrix);
const lead = concentration.towers[concentration.towers.findIndex((_, i) => towerFamily(i).family === 0)];
assert.ok(rising.y > lead.h * .3 && rising.y < lead.h * .7, 'towers rise over the 3-second transition');
assert.equal(concentration.setTarget(at({ se: 3 }), 2.5, false), false);
concentration.update(4);
assert.deepEqual(counts(), [concentration.towers.length, 0]);
for (const object of concentration.root.children) {
  const mesh = object as T.InstancedMesh;
  for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, matrix); assert.ok(matrix.determinant() > 0, `${mesh.name} keeps invertible matrices`); }
}
concentration.setTarget(at(), 5, true);
const [mixedTowers, mixedPods] = counts();
assert.ok(mixedTowers > 0 && mixedTowers < concentration.towers.length && mixedPods > 0 && mixedPods < concentration.pods.length, 'mixed is a hybrid');
concentration.hide();
assert.deepEqual(counts(), [0, 0]);
assert.equal(concentration.root.visible, false);
console.log(`PASS: concentration district — ${concentration.towers.length} towers in 4 silhouette families / ${concentration.bridges.length} sky bridges vs ${concentration.pods.length} pods, rise, same target, mixed hybrid, invertible hidden matrices, legacy hide.`);

// P8: every slot-based carrier mixes ≥ 2 design families within each band, and only the slot's own design is drawn.
{
  const families = (designs: readonly number[]) => new Set(designs).size;
  const environment = new EnvironmentDistrict(new T.Scene());
  publishRoofGardens([[0, 0, 40, 10], [30, 0, 40, 10], [60, 0, 40, 10], [90, 0, 40, 10], [120, 0, 40, 10], [150, 0, 40, 10]]);
  const roofs = environment as unknown as { roofLow: number[]; roofHigh: number[] };
  const automationDesigns = new AutomationDistrict(new T.Scene()), sharingDesigns = new SharingDistrict(new T.Scene()), podDesigns = new ConcentrationDistrict(new T.Scene());
  for (const [name, designs] of Object.entries({
    'promenade low': environment.lowDesign, 'promenade high': environment.highDesign, 'mist towers': environment.towerDesign,
    'roof low': roofs.roofLow, 'roof high': roofs.roofHigh, 'staffed halls': automationDesigns.staffedDesign, 'autonomous bays': automationDesigns.autonomousDesign,
    'private courts': sharingDesigns.privateDesign, 'open courts': sharingDesigns.openDesign, pods: podDesigns.podDesign,
  })) assert.ok(families(designs) >= 2, `${name} use ≥ 2 design families`);
  // Actual matrices at high automation: a mast bay draws the mast, never the port, and vice versa.
  automationDesigns.setTarget(at({ nw: 3 }), 0, true);
  // First batch belongs to the port group, last to the mast group (both share the name).
  const autonomous = automationDesigns.root.children.filter(o => o.name === 'automation-drone-ports') as T.InstancedMesh[];
  const ports = autonomous[0], masts = autonomous.at(-1)!;
  const size = (mesh: T.InstancedMesh, i: number) => { mesh.getMatrixAt(i, matrix); return new T.Vector3().setFromMatrixScale(matrix).y; };
  automationDesigns.autonomousDesign.forEach((d, i) => {
    assert.ok(Math.abs(size(d ? masts : ports, i) - automationDesigns.scales[i]) < 1e-6 && size(d ? ports : masts, i) < 1e-3, `bay ${i} draws only its own autonomous design`);
  });
  console.log('PASS: P8 design families — every carrier mixes ≥ 2 families per band; each slot draws only its own design.');
}

// P9: hybrids appear only around mixed (never at a low / high band) and compose both designs on the same slot.
{
  assert.deepEqual([-3, -2, -1, 0, 1, 2, 3].map(ladderHybrid), [0, .3, .6, .6, .6, .3, 0]);
  assert.deepEqual([-3, -2, -1, 0, 1, 2, 3].map(rungStep), [1, .5, 0, 0, 0, .5, 1]);
  assert.deepEqual([-3, -2, 0, 2, 3].map(tier => ladderShare(tier, .4)), [0, .2, .4, .7, 1]);
  const a = new AutomationDistrict(new T.Scene()), sh = new SharingDistrict(new T.Scene()), c = new ConcentrationDistrict(new T.Scene()), e = new EnvironmentDistrict(new T.Scene());
  const counts = () => [a.getDiagnostics().hybridBays, sh.getDiagnostics().hybridRooms + sh.getDiagnostics().hybridCourts, c.getDiagnostics().midRises, e.getDiagnostics().hybridBays];
  const band = (name: string) => { const l = deriveExhibitionLayout({ automation: { low: -7.5, mixed: 0, high: 7.5 }[name]!, publicSharing: { low: -7.5, mixed: 0, high: 7.5 }[name]!,
    environmentalPriority: { low: -7.5, mixed: 0, high: 7.5 }[name]!, urbanConcentration: { low: -7.5, mixed: 0, high: 7.5 }[name]! });
    a.setTarget(l, 0, true); sh.setTarget(l, 0, true); c.setTarget(l, 0, true); e.setTarget(l, 0, true); return counts(); };
  assert.deepEqual(band('low'), [0, 0, 0, 0], 'no hybrids at low');
  assert.deepEqual(band('high'), [0, 0, 0, 0], 'no hybrids at high');
  const mixedHybrids = band('mixed');
  assert.ok(mixedHybrids.every(n => n > 0), `every Meter shows hybrids at mixed (${mixedHybrids})`);
  // A hybrid automation bay draws its service column at full size over a 60 % staffed pavilion (full hall where the bay stays staffed).
  const staffing = a as unknown as { hybrid: SlotLevels; staffed: SlotLevels };
  const i = staffing.hybrid.value.findIndex((h, k) => h === 1 && staffing.staffed.value[k] === 0);
  const full = (name: string, slot: number, y = 1) => (a.root.children.concat(c.root.children).filter(o => o.name === name) as T.InstancedMesh[])
    .some(mesh => slot < mesh.count && (mesh.getMatrixAt(slot, matrix), Math.abs(new T.Vector3().setFromMatrixScale(matrix).y - y) < 1e-4));
  assert.ok(i >= 0 && full('automation-staffed-pavilions', i, .6 * a.scales[i]) && full('automation-hybrid-columns', i, a.scales[i]), 'hybrid bay composes the 60 % pavilion and its service column');
  // A mid-rise (hybrid site without a full tower) stands at 45 % of its tower height in its family batch.
  const levels = c as unknown as { midRise: SlotLevels; towerLevels: SlotLevels };
  const m = c.towers.findIndex((_, k) => levels.midRise.value[k] === 1 && levels.towerLevels.value[k] === 0);
  assert.ok(m >= 0 && full('concentration-vertical-towers', towerFamily(m).instance, .45 * c.towers[m].h), 'mid-rise at 45 % height');
  console.log(`PASS: P9 hybrids — none at low / high, ${mixedHybrids.join(' / ')} (automation / sharing / mid-rise / environment) at mixed; hybrid bay composes both designs.`);
}

// Bay R1: every ring tower carries eight small quad drones, visible only with the tower; no city tree stands on a bay's plinth.
{
  const a = new AutomationDistrict(new T.Scene());
  const streams = a.root.children.filter(o => o.name === 'automation-bay-drones') as T.InstancedMesh[];
  assert.ok(streams.length > 0 && streams.every(mesh => mesh.count === a.bays.length * 8), 'eight stream drones per bay');
  const size = (i: number) => { streams[0].getMatrixAt(i, matrix); return new T.Vector3().setFromMatrixScale(matrix).y; };
  a.setTarget(at({ nw: -3 }), 0, true);
  assert.ok(a.bays.every((_, i) => size(i * 8) < 1e-3), 'no stream drones over staffed bays');
  a.setTarget(at({ nw: 3 }), 0, true);
  assert.ok(a.bays.every((_, i) => Math.abs(size(i * 8 + 7) - .7) < 1e-6), 'stream drones (3.9 m quads) appear with the tower');
  assert.ok(a.bays.every(bay => onBayPlinth(bay.x, bay.z)) && !onBayPlinth(0, 0), 'bay plinth lookup');
  console.log('PASS: Bay R1 — eight stream drones per ring tower, hidden over staffed bays; plinth lookup keeps city trees off the bays.');
}

// P5: a live change pulses only where its district changed, in two waves that fade within PULSE_WAVE_GAP + PULSE_SECONDS;
// snapshots / resets / reduced motion (immediate) never pulse, and a legacy hide clears pulses.
const pulseCases: [string, { setTarget(l: never, now: number, immediate: boolean): boolean; update(now: number): void; hide(): void; getDiagnostics(): { activePulses: number }; root: T.Group }, object, object][] = [
  ['environment', new EnvironmentDistrict(new T.Scene()) as never, env(-7.5), env(7.5)],
  ['automation', new AutomationDistrict(new T.Scene()) as never, at({ nw: -3 }), at({ nw: 3 })],
  ['sharing', new SharingDistrict(new T.Scene()) as never, at({ sw: -3 }), at({ sw: 3 })],
  ['concentration', new ConcentrationDistrict(new T.Scene()) as never, at({ se: -3 }), at({ se: 3 })],
];
for (const [name, district, low, high] of pulseCases) {
  district.setTarget(low as never, 0, true); district.update(.5);
  assert.equal(district.getDiagnostics().activePulses, 0, `${name}: snapshot does not pulse`);
  district.setTarget(high as never, 1, false); district.update(1.2);
  const first = district.getDiagnostics().activePulses;
  assert.ok(first > 1, `${name}: live change pulses its site and changed slots`);
  district.update(1 + PULSE_WAVE_GAP + .1);
  assert.equal(district.getDiagnostics().activePulses, first * 2, `${name}: second wave follows`);
  district.update(1 + PULSE_WAVE_GAP + PULSE_SECONDS + .1);
  assert.equal(district.getDiagnostics().activePulses, 0, `${name}: pulses fade`);
  assert.equal(district.setTarget(high as never, 6, false), false); district.update(6.2);
  assert.equal(district.getDiagnostics().activePulses, 0, `${name}: unchanged target does not pulse`);
  district.setTarget(low as never, 7, false); district.update(7.2);
  district.hide(); district.update(7.3);
  assert.equal(district.getDiagnostics().activePulses, 0, `${name}: legacy hide clears pulses`);
  assert.equal(district.root.getObjectsByProperty('name', 'meter-pulse').length, 2, `${name}: GTAO-excluded pulse batches`);
}
console.log('PASS: P5 pulses — live changes only, two waves, fade, no pulse on snapshot / unchanged target, cleared on legacy hide, GTAO-excluded.');

// P12 actors follow current carrier visibility; owned lighting never mutates civic materials.
const life = new SharingDistrict(new T.Scene()), service = new AutomationDistrict(new T.Scene());
const lifeEnv = new EnvironmentDistrict(new T.Scene()), lifeTower = new ConcentrationDistrict(new T.Scene());
const ownDistricts = [service, life, lifeEnv, lifeTower];
const civicTrail = trail.color.clone(), civicEmission = publicLight.emissiveIntensity;
for (const score of [-7.5, 0, 7.5]) {
  const layout = deriveExhibitionLayout({ automation: score, publicSharing: score, environmentalPriority: score, urbanConcentration: score });
  ownDistricts.forEach(d => d.setTarget(layout, 0, true));
  ownDistricts.forEach(d => d.update(20, 0));
  assert.ok(ownDistricts.every(d => d.getDiagnostics().nightRhythm === 1), 'day lights stay steady');
  const crowds = life.root.children.filter(o => o.name === 'plaza-crowds') as T.InstancedMesh[]; // one fleet per Studio body
  const drone = service.root.children.find(o => o.name === 'service-drones') as T.InstancedMesh;
  const matrix = new T.Matrix4(), position = new T.Vector3(), rotation = new T.Quaternion(), scale = new T.Vector3();
  let drawn = 0;
  for (const crowd of crowds) for (let i = 0; i < crowd.count; i++) {
    crowd.getMatrixAt(i, matrix); matrix.decompose(position, rotation, scale);
    if (scale.x > 1e-3) {
      drawn++;
      assert.ok(Object.values(changeSites).every(s => Math.abs(position.x - s.x) > s.w * s.scale / 2 + .45
        || Math.abs(position.z - s.z) > s.d * s.scale / 2 + .45), 'crowd bodies stay outside occupied site footprints');
    }
  }
  assert.equal(drawn, life.getDiagnostics().plazaPeople);
  assert.ok(crowds.every(crowd => crowd.visible === drawn > 0));
  assert.equal(service.getDiagnostics().serviceDrones, drone.count);
  assert.equal(life.getDiagnostics().plazaPeople, score < 0 ? 0 : score > 0 ? 108 : 48); // mixed: four open non-hybrid courts (stage order, 2026-11-11)
  const before = Array.from(drone.instanceMatrix.array);
  ownDistricts.forEach(d => d.update(26, 1));
  assert.notDeepEqual(Array.from(drone.instanceMatrix.array), before, 'service drones move on the shared clock');
  assert.equal(new Set(ownDistricts.map(d => d.getDiagnostics().nightRhythm)).size, 4, 'four distinct night rhythms');
  assert.ok(ownDistricts.every(d => d.getDiagnostics().nightRhythm >= .75 && d.getDiagnostics().nightRhythm <= 1.25));
}
assert.ok(trail.color.equals(civicTrail)); assert.equal(publicLight.emissiveIntensity, civicEmission);
const highLife = deriveExhibitionLayout({ automation: 7.5, publicSharing: 7.5, environmentalPriority: 7.5, urbanConcentration: 7.5 });
life.setTarget(highLife, 30, true);
life.setTarget({ ...highLife, tiers: { ...highLife.tiers, sw: -3 } }, 30, false); life.update(31.5, 1);
assert.equal(life.getDiagnostics().plazaPeople, 0, 'crowds clear before private gardens grow');
life.setTarget(highLife, 31.5, true); life.update(31.5, 1);
assert.equal(life.getDiagnostics().plazaPeople, 108, 'snapshot immediately restores settled crowd');
life.hide(); service.hide();
assert.equal(life.getDiagnostics().plazaPeople + service.getDiagnostics().serviceDrones, 0);
console.log('PASS: P12 current-slot crowds, live/snapshot/legacy, moving service drones, four night rhythms and civic material isolation.');

// P3 signatures follow effective rendered configurations, never a seed alone or a hidden pairing flag.
for (const controller of [district, automation, sharing, concentration]) {
  const target = deriveExhibitionLayout({ automation: 12, publicSharing: 12, environmentalPriority: 12, urbanConcentration: 12 });
  controller.setTarget(target, 200, true, 1234);
  const full = controller.getConfiguration();
  controller.setTarget(target, 201, false, 5678);
  assert.deepEqual(controller.getConfiguration(), full, 'seed changes cannot redistribute uniform extremes');
  const mixed = deriveExhibitionLayout({ automation: 0, publicSharing: 0, environmentalPriority: 0, urbanConcentration: 0 });
  controller.setTarget(mixed, 205, false, 1234);
  const configuration = controller.getConfiguration();
  controller.update(208);
  assert.deepEqual(controller.getConfiguration(), configuration, 'configuration is the settled target, independent of animation');
  controller.setTarget(mixed, 209, true, 5678);
  assert.notDeepEqual(controller.getConfiguration(), configuration, 'same quantities with different rendered distribution are a real change');
}
const lowFunctions = deriveExhibitionLayout({ automation: 0, publicSharing: 0, environmentalPriority: 0, urbanConcentration: -12 });
concentration.setTarget(lowFunctions, 220, true);
const lowConfig = concentration.getConfiguration();
concentration.setTarget({ ...lowFunctions, tiers: { ...lowFunctions.tiers, nw: 3, ne: 3 } }, 221, true);
assert.deepEqual(concentration.getConfiguration(), lowConfig, 'forest/dock flags on absent towers never claim visible change');
console.log('PASS: P3 carrier evidence covers uniform seed no-op, same-score redistribution, animation-independent targets and hidden pairings.');

// Ladder: rung 1 is the focal site only (the district stays mixed); rung 2 switches about half; rung 3 completes it, and with the
// district's frozen seed each rung's switched slots nest inside the next, so climbing never reshuffles.
{
  const a = new AutomationDistrict(new T.Scene()), staffed = (a as unknown as { staffed: SlotLevels }).staffed;
  const ports = (tier: number) => { a.setTarget(at({ nw: tier }), 0, true, 1234); return [...staffed.targets].map(v => v === 0); };
  const config = (tier: number) => { a.setTarget(at({ nw: tier }), 0, true, 1234); return JSON.stringify(a.getConfiguration()); };
  assert.equal(config(1), config(0), 'rung 1 leaves the district mixed');
  assert.equal(config(-1), config(0));
  const counts = [0, 2, 3].map(tier => ports(tier).filter(Boolean).length);
  assert.ok(counts[0] < counts[1] && counts[1] < counts[2] && counts[2] === staffed.targets.length, `drone ports climb ${counts}`);
  const [p0, p2] = [ports(0), ports(2)];
  assert.ok(p0.every((port, i) => !port || p2[i]), 'rung 2 keeps every mixed drone port');
  a.setTarget(at({ nw: 2 }), 0, true, 1234);
  assert.equal(a.getDiagnostics().loopAircraft, 16, 'fleets stay mixed until rung 3');
  a.setTarget(at({ nw: 3 }), 0, true, 1234);
  assert.equal(a.getDiagnostics().loopAircraft, 30);
  const sh = new SharingDistrict(new T.Scene()), open = (tier: number) => { sh.setTarget(at({ sw: tier }), 0, true, 99); return sh.getDiagnostics().visibleOpenRooms; };
  assert.ok(open(-3) <= open(-2) && open(-2) <= open(0) && open(0) <= open(2) && open(2) <= open(3) && open(-3) < open(3));
  // A quiet live change animates without pulses (another site carries the headline).
  a.setTarget(at({ nw: 2 }), 10, false, 1234, true); a.update(10.5);
  assert.equal(a.getDiagnostics().activePulses, 0);
  a.setTarget(at({ nw: 3 }), 11, false, 1234); a.update(11.5);
  assert.ok(a.getDiagnostics().activePulses > 0);
  console.log(`PASS: ladder rungs — focal-only rung 1, drone ports ${counts} at rungs 0/2/3 nested, fleets at rung 3, quiet live changes.`);
}

// Camera locations must follow the same changed slots as district pulses, in both directions.
for (const [district, axis] of [
  [new AutomationDistrict(new T.Scene()), 'nw'],
  [new SharingDistrict(new T.Scene()), 'sw'],
  [new ConcentrationDistrict(new T.Scene()), 'se'],
] as const) {
  district.setTarget(at({ [axis]: -3 }), 0, true, 42);
  district.setTarget(at({ [axis]: 3 }), 1, false, 42);
  assert.ok(district.changedPoints.length > 0, `${axis} reports changed positions`);
  const forward = district.changedPoints.map(p => `${p.x},${p.z}`).sort();
  district.setTarget(at({ [axis]: 3 }), 2, false, 42);
  assert.equal(district.changedPoints.length, 0, `${axis} clears stale positions`);
  district.setTarget(at({ [axis]: -3 }), 3, false, 42);
  assert.deepEqual(district.changedPoints.map(p => `${p.x},${p.z}`).sort(), forward, `${axis} reports reverse positions`);
}
{
  const district = new ConcentrationDistrict(new T.Scene());
  for (const seed of [0, 1234]) for (let from = -3; from <= 3; from++) for (const to of [from - 1, from + 1]) {
    if (to < -3 || to > 3) continue;
    district.setTarget(at({ se: from, nw: 3, ne: 3 }), 0, true, seed);
    const before = district.getConfiguration();
    district.setTarget(at({ se: to, nw: 3, ne: 3 }), 1, false, seed);
    const after = district.getConfiguration();
    const expected = after.flatMap((group, k) => group.flatMap((value, i) =>
      JSON.stringify(value) !== JSON.stringify(before[k][i]) ? [`se:${k ? 'pod' : 'tower'}${i + 1}`] : []));
    assert.deepEqual(district.changedPoints.map(point => point.slot), expected, 'camera and pulses identify only visible SE changes');
  }
}

// Stage order: slots of one close-up stage take neighbouring ranks, every rank is used once, and a seed moves whole stages only.
{
  const stages = [0, 1, 0, -1, 1, 0], key = (i: number) => [.9, .1, .5, .3, .7, .2][i];
  const position = (seed: number) => { const r = stageRanks(stages, key, seed), sorted = [...stages.keys()].sort((a, b) => key(a) - key(b)); return r.map(i => sorted.indexOf(i)); };
  assert.deepEqual(position(0), [0, 3, 1, 5, 4, 2], 'stage 0 takes ranks 0-2, stage 1 ranks 3-4, the rest comes last');
  for (const seed of [1, 42, 1234, 99999]) {
    const p = position(seed);
    assert.deepEqual([...p].sort(), [0, 1, 2, 3, 4, 5], 'every rank used once');
    for (const stage of [0, 1]) { const own = p.filter((_, i) => stages[i] === stage); assert.equal(Math.max(...own) - Math.min(...own), own.length - 1, 'a stage keeps neighbouring ranks under any seed'); }
  }
  // One rung on the real districts moves several slots of a single stage together.
  const se = new ConcentrationDistrict(new T.Scene());
  se.setTarget(at({ se: -3 }), 0, true); se.setTarget(at({ se: -2 }), 1, false);
  assert.ok(se.changedPoints.filter(p => ['se:tower1', 'se:tower2', 'se:pod4', 'se:pod5', 'se:pod6', 'se:pod7', 'se:pod8', 'se:pod9', 'se:pod10'].includes(p.slot)).length >= 3, 'SE east stage changes at least three slots on one rung');
  console.log('PASS: stage order keeps each close-up stage on neighbouring ranks under every seed.');
}
{
  // Question rotation Q05-A (src/lotRuntime.ts): the court on the NE PARK lot clears while the reverse air conditioner stands there.
  const sh = new SharingDistrict(new T.Scene());
  sh.setTarget(at({ sw: 0 }), 0, true);
  const i = sh.courtAt(-210, -135);
  assert.equal(i, 0, 'court 1 stands on the NE PARK lot');
  assert.equal(sh.courtAt(0, 0), -1);
  const extent = () => sh.root.children.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh && /^sharing-(private-courts|open-plazas)$/.test(o.name))
    .reduce((max, mesh) => { const m = new T.Matrix4(), v = new T.Vector3(); if (i < mesh.count) { mesh.getMatrixAt(i, m); v.setFromMatrixScale(m); } return Math.max(max, Math.min(v.x, v.y, v.z)); }, 0); // smallest axis: a part collapsed in plan or height is gone
  assert.ok(extent() > .5, 'the court stands at tier 0');
  sh.setCourtKeep(i, 0);
  assert.ok(extent() < 1e-3, 'a cleared court leaves nothing on the lot');
  sh.setCourtKeep(i, 1);
  assert.ok(extent() > .5, 'and returns with the park');
  console.log('PASS: a rotation model clears the sharing court on its lot.');
}
