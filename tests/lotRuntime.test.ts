// Question rotation lot runtime (QUESTION_ROTATION_PLAN 2.1/2.2, Q02): every Q02 option shows exactly one of its three models, the
// lots sit in LOTS, version4 runs are never touched, and a live swap fades over the shared 3-second transition.
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { Group, Mesh, MeshStandardMaterial, BoxGeometry, Scene } from 'three';
import { WEST_HOMES_ACCESS, westHomesFrontage } from '../src/streetKit.ts';
import { newLotId, NEW_LOT_MODELS, NEW_LOT_OPTIONS, NEW_LOT_QUESTIONS, STORM_PIER } from '../src/newRotationLots.ts';
import { FUSION_PLANT, LOTS, promenadeTails } from '../src/layout.ts';
import { movePoint } from '../src/lotPlacement.ts';
import { FUSION_PLANT_ROOT } from '../src/fusionPlant.ts';
import { FARM_CENTRE, EnergyRuntime } from '../src/energyRuntime.ts';
import { BAY_FLOWER_SHOWN } from '../src/bayFlower.ts';
import { AIRSHIP_SHELF, CALENDAR_HALL, ENGAWA_HOUSING, GARDEN_EAVE_HOUSING, LotRuntime, RECONFIG_HALL, PARK_SURROUND, q02Models, q03Housing, q05Model, q07Model, q07Tower, q09Model, q09Vacant, STRATA_TOWER, TENSEGRITY_FLOORS } from '../src/lotRuntime.ts';

// Exactly one shown model per option; no option is the version4 city.
for (const option of ['A', 'B', 'C']) {
  const m = q02Models(option);
  assert.equal([m.hydro, m.flower, m.fusion, m.farm].filter(Boolean).length, 1, `Q02 ${option} shows one model`);
}
// Q02-C is the fusion plant (owner 2026-12-04): rotation runs never show the farm, which stays a version4 energy carrier.
assert.deepEqual(q02Models('A'), { hydro: true, flower: false, fusion: false, farm: false });
assert.deepEqual(q02Models('B'), { hydro: false, flower: true, fusion: false, farm: false });
assert.deepEqual(q02Models('C'), { hydro: false, flower: false, fusion: true, farm: false });
assert.deepEqual(q02Models(undefined), { hydro: true, flower: false, fusion: false, farm: undefined }, 'version4: terrace as background, flower vacant, no plant, farm on the vote');
assert.deepEqual(q02Models('D', true), { hydro: true, flower: true, fusion: false, farm: undefined }, 'DEV ?bayFlower=1 default');

// Every Q02 lot in the rotation set is a LOTS entry; the farm lot is the energy farm's centre.
const set = JSON.parse(readFileSync(new URL('../survey/src/survey/questions.rotation.v1.json', import.meta.url), 'utf8'));
const q02 = set.questions.find((q: { id: string }) => q.id === 'Q02');
for (const option of q02.options) assert.ok(option.lotId in LOTS, `Q02 ${option.id} lot ${option.lotId} in LOTS`);
assert.deepEqual([LOTS['q02-farm-south'].x, LOTS['q02-farm-south'].z], [FARM_CENTRE[0], FARM_CENTRE[2]]);
assert.deepEqual(q02.options.map((o: { modelId: string }) => o.modelId)[2], FUSION_PLANT_ROOT, 'Q02-C names the fusion plant');
assert.deepEqual([LOTS['q02-fusion-south'].x, LOTS['q02-fusion-south'].z], movePoint('q02c', FUSION_PLANT.x, FUSION_PLANT.z), 'the plant stands on its (pivot-moved) lot');
assert.equal(new Set(q02.options.map((o: { lotId: string }) => o.lotId)).size, 3, 'one lot per model');

// A stand-in scene: the hydro terrace root (its GLB loads later), the bay flower root (its three shown nodes load later).
const mesh = () => new Mesh(new BoxGeometry(), new MeshStandardMaterial());
const scene = new Scene(), hydro = new Group(), flower = new Group(), fusion = new Group();
hydro.name = 'q02a-hydro-terrace'; flower.name = 'q02b-bay-flower'; hydro.add(mesh()); scene.add(hydro, flower);
// The fusion plant loads hidden (main.ts names it once baked).
fusion.add(mesh()); fusion.visible = false;
const islandMaterial = (hydro.children[0] as Mesh).material;
const farm: (boolean | undefined)[] = [];
const lots = new LotRuntime(scene, { setFarmOverride: shown => { farm.push(shown); } });

// Version4: an undefined option before any rotation view touches nothing (no visibility, no cloned material, no farm override).
lots.setQ02(undefined, 0, true); lots.update(0, false);
assert.equal(hydro.visible, true); assert.equal((hydro.children[0] as Mesh).material, islandMaterial, 'shared material kept');
assert.deepEqual(farm, []);

// Snapshot to B before either GLB has loaded: the terrace root hides at once; the flower shows once its nodes appear.
lots.setQ02('B', 1, true); lots.update(1, false);
assert.equal(hydro.visible, false); assert.deepEqual(farm, [false]);
const glb = new Group(); glb.name = 'q02a-hydro-terrace-glb'; glb.add(mesh()); hydro.add(glb);
const nodes = [...BAY_FLOWER_SHOWN, 'Q02B_ShoreStation'].map(name => { const node = new Group(); node.name = name; node.add(mesh()); node.visible = false; flower.add(node); return node; });
lots.update(2, false);
assert.ok(nodes.every(node => node.visible), 'flower shown after its late load');
assert.equal(hydro.visible, false, 'terrace stays vacant after its late load');
assert.notEqual((hydro.children[0] as Mesh).material, islandMaterial, 'terrace owns its materials once loaded');

// Live B→A from t 10: held until 10, half-faded at 11.5, settled at 13.
lots.setQ02('A', 10, false);
lots.update(9, false); assert.ok(nodes.every(node => node.visible)); assert.equal(hydro.visible, false);
lots.update(11.5, false);
const opacity = (node: Group) => ((node.children[0] as Mesh).material as MeshStandardMaterial).opacity;
assert.ok(Math.abs(opacity(nodes[0]) - .5) < 1e-9 && Math.abs(opacity(glb) - .5) < 1e-9, 'both lots half-way at mid-transition');
lots.update(13, false);
assert.ok(nodes.every(node => !node.visible)); assert.equal(hydro.visible, true); assert.equal(opacity(glb), 1);
assert.deepEqual(farm, [false, false]);
// Reduced motion settles at once.
lots.setQ02('B', 20, false); lots.update(20, true);
assert.equal(hydro.visible, false); assert.ok(nodes.every(node => node.visible));
// A version4 view after a rotation run restores the built city.
lots.setQ02(undefined, 30, true); lots.update(30, false);
assert.equal(hydro.visible, true); assert.ok(nodes.every(node => !node.visible)); assert.equal(farm.at(-1), undefined);
assert.deepEqual(lots.getDiagnostics(), { hydro: 1, flower: 0, fusion: 0, housing: 1, engawa: 0, gardenEave: 0, tower: 1, floors: 0, strata: 0, hall: 0, reconfig: 0, airshipShelf: 0, reverseAc: 0, breathingLeaf: 0, snowCloud: 0, newLots: { Q01: [], Q04: [], Q06: [], Q08: [] } });

// Q02-C: the plant fades in as the other lots vacate (its GLB named late), the farm stays off; A takes it away again; version4 never shows it.
fusion.name = FUSION_PLANT_ROOT; scene.add(fusion);
lots.setQ02('C', 40, false); lots.update(41.5, false);
assert.equal(fusion.visible, true); assert.ok(Math.abs(((fusion.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'plant half-way');
lots.update(43, false);
assert.equal(fusion.visible, true); assert.equal(hydro.visible, false); assert.equal(farm.at(-1), false, 'Q02-C never shows the farm');
assert.equal(lots.getDiagnostics().fusion, 1);
lots.setQ02('A', 50, false); lots.update(53, false);
assert.equal(fusion.visible, false); assert.equal(hydro.visible, true);
lots.setQ02(undefined, 60, true); lots.update(60, false);
assert.equal(fusion.visible, false, 'version4: no plant');

// EnergyRuntime: the override wins over the receiver vote and survives an immediate energy update; undefined hands it back.
const energy = new EnergyRuntime(new Scene());
const none = { waterGardens: 0, receiver: 'none', flywheel: false, island: false } as const;
energy.setFarmOverride(true, 0, true); energy.update(0, false);
assert.equal(energy.getDiagnostics().farm.visible, true, 'Q02 C shows the farm without a receiver vote');
energy.setTarget(none, 1, true); energy.update(1, false);
assert.equal(energy.getDiagnostics().farm.visible, true, 'an energy snapshot keeps the override');
energy.setFarmOverride(undefined, 2, false); energy.update(3.5, false);
assert.ok(Math.abs(energy.getDiagnostics().farm.opacity - .5) < 1e-9, 'handing back fades over the shared transition');
energy.update(5, false);
assert.equal(energy.getDiagnostics().farm.visible, false, 'back on the vote: no receiver, no farm');
energy.setTarget({ ...none, receiver: 'large' }, 6, true); energy.update(6, false);
assert.equal(energy.getDiagnostics().farm.visible, true, 'version4 vote path unchanged');

// Close-ups: each Q02 option names a headline shot that frames its own lot.
const { SHOTS } = await import('../src/headlineCamera.ts');
const { Q02_SHOTS } = await import('../src/rotationLayout.ts');
for (const [option, lot] of [['A', 'q02-west-sea'], ['B', 'q02-bay-flower'], ['C', 'q02-fusion-south']] as const) {
  const { target } = SHOTS[Q02_SHOTS[option]], l = LOTS[lot];
  assert.ok(Math.hypot(target[0] - l.x, target[2] - l.z) <= l.size / 2, `Q02 ${option} shot looks at its lot`);
}

// Q09 shares the SW lot: A the calendar hall (owner 2026-12-01), B the reconfigurable hall (12-03), C the airship module shelf (12-04),
// which replaces the earlier event shelf: every rotation option holds the SW Meter site vacant; version4 never engages the override.
assert.deepEqual(['A', 'B', 'C', undefined].map(q09Model), ['hall', 'reconfig', 'shelf', undefined]);
assert.deepEqual(['A', 'B', 'C', undefined].map(q09Vacant), [true, true, true, false]);
const q09set = set.questions.find((q: { id: string }) => q.id === 'Q09');
assert.deepEqual(q09set.options.map((o: { lotId: string }) => o.lotId), ['sw', 'sw', 'sw'], 'Q09: one shared lot');
assert.deepEqual(q09set.options.map((o: { modelId: string | null }) => o.modelId), [CALENDAR_HALL, RECONFIG_HALL, AIRSHIP_SHELF]);
const vacancy: [boolean, number, boolean][] = [];
const swScene = new Scene(), [hall, reconfig, shelf] = [CALENDAR_HALL, RECONFIG_HALL, AIRSHIP_SHELF].map(name => {
  const root = new Group(); root.name = name; root.add(mesh()); swScene.add(root); return root;
});
const swLots = new LotRuntime(swScene, undefined, false, { setVacant: (v, now, immediate) => { vacancy.push([v, now, immediate]); } });
swLots.setQ08(undefined, 0, true); swLots.update(0, false);
assert.deepEqual(vacancy, [], 'version4: SW untouched'); assert.equal(hall.visible, true, 'version4 leaves the scene untouched (main.ts loads the models hidden)');
swLots.setQ08('A', 1, true); swLots.update(1, false);
assert.deepEqual([hall.visible, reconfig.visible, shelf.visible], [true, false, false], 'snapshot A: the hall at once, alone');
assert.equal(swLots.getDiagnostics().hall, 1);
assert.deepEqual(swLots.hallState(), { level: 1, openAt: -Infinity }, 'a snapshot shows the hall open');
// A→C: the hall fades from 5 s; the shelf starts once it is half gone (Q09_STAGGER 1.5 s) and runs its delivery from then.
swLots.setQ08('C', 5, false); swLots.update(6.4, false); assert.equal(shelf.visible, false, 'A→C: the shelf waits for the hall to half fade');
assert.equal(swLots.q09Arrival('shelf').openAt, 6.5);
swLots.update(8, false); assert.deepEqual([hall.visible, shelf.visible], [false, true], 'A→C: the hall is gone after its 3 s fade');
// C→A: the hall waits 1.5 s, then fades in over 3 s; its walls open on that clock.
swLots.setQ08('A', 20, false); assert.equal(swLots.hallState().openAt, 21.5, 'the walls open on the hall fade clock');
swLots.update(21.4, false); assert.equal(hall.visible, false, 'C→A: the hall waits for the shelf to half fade');
swLots.update(25, false); assert.deepEqual([hall.visible, shelf.visible], [true, false]);
swLots.setQ08('B', 30, false); swLots.update(34.5, false); assert.deepEqual([hall.visible, reconfig.visible], [false, true], 'A→B: the reconfigurable hall');
assert.equal(swLots.getDiagnostics().reconfig, 1);
swLots.setQ08(undefined, 40, true); swLots.update(40, false);
assert.deepEqual([hall.visible, reconfig.visible, shelf.visible], [false, false, false], 'version4 after a run: SW back to its Meter band');
assert.deepEqual(vacancy, [[true, 1, true], [true, 5, false], [true, 20, false], [true, 30, false], [false, 40, true]],
  'every rotation option keeps the Meter site vacant; version4 hands SW back');
const { q09Swap, q09Result, q09Shot } = await import('../src/rotationLayout.ts');
const swapOf = (from: string, to: string) => q09Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q09', from, to } } } as never)!;
assert.deepEqual([swapOf('C', 'A').changes, swapOf('A', 'B').changes, swapOf('B', 'C').changes], [true, true, true], 'A, B and C each have a model');
assert.deepEqual([swapOf('C', 'A').seconds, swapOf('A', 'C').seconds, swapOf('A', 'B').seconds], [4.5, 4.5, 4.5]);
assert.deepEqual([q09Shot(swapOf('C', 'B')), q09Shot(swapOf('B', 'A')), q09Shot(swapOf('A', 'C'))], ['q09:reconfig', 'q09:hall', 'q09:shelf']);
assert.equal(q09Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q02', from: 'A', to: 'B' } } } as never), undefined);
for (const [to, name] of [['A', /会堂が建ちました/], ['B', /大広間が建ちました/], ['C', /棚が建ちました/]] as const)
  assert.match(q09Result({ from: to === 'A' ? 'C' : 'A', to }).effect, name, `Q09 →${to} names its building`);
// Pivot (2026-12-04): Q09's halls moved off the SW site to the q09-event lot (src/lotPlacement.ts); sw:focal stays on the old site.
{ const { changeSites, LOTS: lots } = await import('../src/layout.ts');
  const { target } = SHOTS['sw:focal'];
  assert.ok(Math.hypot(target[0] - changeSites.sw.x, target[2] - changeSites.sw.z) < 20, 'sw:focal looks at the SW lot');
  for (const id of ['q09:hall', 'q09:reconfig', 'q09:shelf'] as const) { const { target } = SHOTS[id];
    assert.ok(Math.hypot(target[0] - lots['q09-event'].x, target[2] - lots['q09-event'].z) < 20, `${id} looks at the Q09 lot`); } }
{ const { rotationSite } = await import('../src/voteJourney.ts'); const { LOTS: lots } = await import('../src/layout.ts');
  const site = rotationSite({ kind: 'swap', questionId: 'Q09', from: 'C', to: 'A' } as never, [])!;
  assert.deepEqual([site.x, site.z, site.slot], [lots['q09-event'].x, lots['q09-event'].z, 'publicSharing'], 'Q09 orb lands on the Q09 lot'); }

{
  const city = new Scene(), runtime = new LotRuntime(city);
  const root = (option: 'B' | 'C') => {
    const group = new Group();
    group.name = NEW_LOT_MODELS.Q06[option].id;
    group.visible = false;
    group.add(mesh());
    city.add(group);
  };
  root('B');
  runtime.setNewLots({ Q06: 'B' }, 1, true);
  runtime.update(1, false);
  runtime.setNewLots({ Q06: 'C' }, 5, false);
  runtime.update(8, false);
  assert.deepEqual(runtime.getDiagnostics().newLots.Q06, ['B'], 'pending C leaves B and its access in place');
  root('C');
  runtime.update(9, false);
  runtime.update(10.5, false);
  assert.deepEqual(runtime.getDiagnostics().newLots.Q06, [], 'a late asset uses the same exclusive midpoint');
  runtime.update(12, false);
  assert.deepEqual(runtime.getDiagnostics().newLots.Q06, ['C']);
}

console.log('lot runtime tests passed');

// Q03 shares the drawer housing lot: A shows the housing, B the engawa car housing (owner 2026-12-03), C the glowing-eave garden
// housing (2026-12-05); version4 never engages it.
assert.deepEqual(['A', 'B', 'C', undefined].map(q03Housing), [true, false, false, true]);
const q03set = set.questions.find((q: { id: string }) => q.id === 'Q03');
assert.deepEqual(q03set.options.map((o: { lotId: string }) => o.lotId), ['drawer-housing', 'drawer-housing', 'drawer-housing'], 'Q03: one shared lot');
assert.deepEqual(q03set.options.map((o: { modelId: string | null }) => o.modelId), ['drawer-housing-2127', ENGAWA_HOUSING, GARDEN_EAVE_HOUSING]);
{ const { DRAWER_HOUSING } = await import('../src/layout.ts'); const lot = LOTS['drawer-housing'];
  // The lot covers the R2 envelope (X −128.6…−79.4, Z 67.3…92.8), its forecourt and C's three blocks (to Z +31 m from the origin).
  assert.ok(Math.abs(lot.x - DRAWER_HOUSING.x) < 1 && lot.z - lot.size / 2 <= 61.3 && lot.z + lot.size / 2 >= DRAWER_HOUSING.z + 31 && lot.size >= 61.8); }
{
  const houseScene = new Scene(), road = mesh(), housing = new Group(), engawa = new Group(), eave = new Group(), stoneMaterial = new MeshStandardMaterial();
  road.name = 'drawer-housing-drive'; houseScene.add(road);
  engawa.name = ENGAWA_HOUSING; engawa.add(mesh()); engawa.visible = false; houseScene.add(engawa);
  eave.name = GARDEN_EAVE_HOUSING; eave.add(mesh()); eave.visible = false; houseScene.add(eave);
  const houseLots = new LotRuntime(houseScene);
  // Version4: no rotation view, nothing touched even after the GLB loads.
  houseLots.setQ03(undefined, 0, true); houseLots.update(0, false);
  housing.name = 'drawer-housing-2127'; housing.add(mesh(), new Mesh(new BoxGeometry(), stoneMaterial)); houseScene.add(housing);
  houseLots.update(1, false);
  assert.equal(housing.visible, true); assert.equal((housing.children[1] as Mesh).material, stoneMaterial, 'version4 keeps the shared stone');
  // A snapshot at A keeps it standing; a live A→B from t 10 is held until 10, half-faded at 11.5, gone at 13, the engawa housing in
  // its place; the road stays.
  houseLots.setQ03('A', 2, true); houseLots.update(2, false); assert.deepEqual([housing.visible, engawa.visible], [true, false]);
  houseLots.setQ03('B', 10, false); houseLots.update(9, false); assert.equal(housing.visible, true);
  houseLots.update(11.5, false);
  assert.ok(Math.abs(((housing.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'half-way at mid-transition');
  houseLots.update(13, false); assert.deepEqual([housing.visible, engawa.visible], [false, true]); assert.equal(road.visible, true, 'the loop road stays');
  assert.deepEqual([houseLots.getDiagnostics().housing, houseLots.getDiagnostics().engawa], [0, 1]);
  // B→C brings the garden eave housing; C→A returns the housing; a version4 view after the run restores it at once.
  houseLots.setQ03('C', 20, false); houseLots.update(24, false); assert.deepEqual([housing.visible, engawa.visible, eave.visible], [false, false, true]);
  houseLots.setQ03('A', 30, false); houseLots.update(33, false); assert.deepEqual([housing.visible, eave.visible], [true, false]);
  houseLots.setQ03('B', 40, true); houseLots.update(40, false); assert.deepEqual([housing.visible, engawa.visible], [false, true], 'snapshot swaps at once');
  houseLots.setQ03(undefined, 50, true); houseLots.update(50, false); assert.deepEqual([housing.visible, engawa.visible], [true, false], 'version4 restores the housing');
  assert.equal(stoneMaterial.opacity, 1, 'the shared stone is never faded');
}
const { q03Swap, q03Result, q03Shot } = await import('../src/rotationLayout.ts');
const q03Of = (from: string, to: string) => q03Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q03', from, to } } } as never)!;
assert.deepEqual([q03Of('A', 'B').changes, q03Of('C', 'A').changes, q03Of('B', 'C').changes], [true, true, true]);
assert.deepEqual([q03Shot(q03Of('A', 'C')), q03Shot(q03Of('C', 'B')), q03Shot(q03Of('B', 'C')), q03Shot(q03Of('B', 'A'))],
  ['q03:eave', 'q03:engawa', 'q03:eave', 'q03:housing'], 'the arriving model');
assert.equal(q03Swap({ rotation: { outcome: { kind: 'fallback', questionId: 'Q03' } } } as never), undefined);
for (const [from, to] of [['A', 'C'], ['B', 'C']]) assert.match(q03Result({ from, to }).effect, /庭の集合住宅が建ち/, `Q03 ${from}→${to} brings the garden housing`);
assert.match(q03Result({ from: 'B', to: 'A' }).effect, /戻りました/); assert.match(q03Result({ from: 'A', to: 'B' }).effect, /集合住宅が建ち/);
for (const id of ['q03:housing', 'q03:engawa', 'q03:eave'] as const) { const { target } = SHOTS[id], lot = LOTS['drawer-housing'];
  assert.ok(Math.hypot(target[0] - lot.x, target[2] - lot.z) <= lot.size / 2, `${id} looks at the housing lot`); }
