// Question rotation lot runtime (QUESTION_ROTATION_PLAN 2.1/2.2, Q02): every Q02 option shows exactly one of its three models, the
// lots sit in LOTS, version4 runs are never touched, and a live swap fades over the shared 3-second transition.
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { Group, Mesh, MeshStandardMaterial, BoxGeometry, Scene } from 'three';
import { WEST_HOMES_ACCESS, westHomesFrontage } from '../src/streetKit.ts';
import { newLotId, NEW_LOT_MODELS, NEW_LOT_OPTIONS, NEW_LOT_QUESTIONS, STORM_PIER } from '../src/newRotationLots.ts';
import { LOTS, promenadeTails } from '../src/layout.ts';
import { FARM_CENTRE, EnergyRuntime } from '../src/energyRuntime.ts';
import { BAY_FLOWER_SHOWN } from '../src/bayFlower.ts';
import { CALENDAR_HALL, CAROUSEL_GARAGE, LotRuntime, PARK_SURROUND, q02Models, q03Garage, q03Housing, q05Model, q07Model, q07Tower, q09Model, q09Vacant, STRATA_TOWER, TENSEGRITY_FLOORS } from '../src/lotRuntime.ts';

// Exactly one shown model per option; no option is the version4 city.
for (const option of ['A', 'B', 'C']) {
  const m = q02Models(option);
  assert.equal([m.hydro, m.flower, m.farm].filter(Boolean).length, 1, `Q02 ${option} shows one model`);
}
assert.deepEqual(q02Models('A'), { hydro: true, flower: false, farm: false });
assert.deepEqual(q02Models('B'), { hydro: false, flower: true, farm: false });
assert.deepEqual(q02Models('C'), { hydro: false, flower: false, farm: true });
assert.deepEqual(q02Models(undefined), { hydro: true, flower: false, farm: undefined }, 'version4: terrace as background, flower vacant, farm on the vote');
assert.deepEqual(q02Models('D', true), { hydro: true, flower: true, farm: undefined }, 'DEV ?bayFlower=1 default');

// Every Q02 lot in the rotation set is a LOTS entry; the farm lot is the energy farm's centre.
const set = JSON.parse(readFileSync(new URL('../survey/src/survey/questions.rotation.v1.json', import.meta.url), 'utf8'));
const q02 = set.questions.find((q: { id: string }) => q.id === 'Q02');
for (const option of q02.options) assert.ok(option.lotId in LOTS, `Q02 ${option.id} lot ${option.lotId} in LOTS`);
assert.deepEqual([LOTS['q02-farm-south'].x, LOTS['q02-farm-south'].z], [FARM_CENTRE[0], FARM_CENTRE[2]]);
assert.equal(new Set(q02.options.map((o: { lotId: string }) => o.lotId)).size, 3, 'one lot per model');

// A stand-in scene: the hydro terrace root (its GLB loads later), the bay flower root (its three shown nodes load later).
const mesh = () => new Mesh(new BoxGeometry(), new MeshStandardMaterial());
const scene = new Scene(), hydro = new Group(), flower = new Group();
hydro.name = 'q02a-hydro-terrace'; flower.name = 'q02b-bay-flower'; hydro.add(mesh()); scene.add(hydro, flower);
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
const nodes = BAY_FLOWER_SHOWN.map(name => { const node = new Group(); node.name = name; node.add(mesh()); node.visible = false; flower.add(node); return node; });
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
assert.deepEqual(lots.getDiagnostics(), { hydro: 1, flower: 0, housing: 1, garage: 0, tower: 1, floors: 0, strata: 0, hall: 0, reverseAc: 0, breathingLeaf: 0, snowCloud: 0, newLots: { Q04: [], Q06: [], Q08: [] } });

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
for (const [option, lot] of [['A', 'q02-west-sea'], ['B', 'q02-bay-flower'], ['C', 'q02-farm-south']] as const) {
  const { target } = SHOTS[Q02_SHOTS[option]], l = LOTS[lot];
  assert.ok(Math.hypot(target[0] - l.x, target[2] - l.z) <= l.size / 2, `Q02 ${option} shot looks at its lot`);
}

// Q09 shares the SW lot: A shows the calendar hall in place of the shelf (owner 2026-12-01), B (no model yet) leaves it vacant, C
// shows the shelf; version4 never engages the override.
assert.deepEqual(['A', 'B', 'C', undefined].map(q09Model), ['hall', 'vacant', 'shelf', 'shelf']);
assert.deepEqual(['A', 'B', 'C', undefined].map(q09Vacant), [true, true, false, false]);
const q09set = set.questions.find((q: { id: string }) => q.id === 'Q09');
assert.deepEqual(q09set.options.map((o: { lotId: string }) => o.lotId), ['sw', 'sw', 'sw'], 'Q09: one shared lot');
assert.deepEqual(q09set.options.map((o: { modelId: string | null }) => o.modelId), [CALENDAR_HALL, null, 'event-shelf-2127']);
const vacancy: [boolean, number, boolean][] = [];
const swScene = new Scene(), hall = new Group(); hall.name = CALENDAR_HALL; hall.add(mesh()); swScene.add(hall);
const swLots = new LotRuntime(swScene, undefined, false, { setVacant: (v, now, immediate) => { vacancy.push([v, now, immediate]); } });
swLots.setQ08(undefined, 0, true); swLots.update(0, false);
assert.deepEqual(vacancy, [], 'version4: SW untouched'); assert.equal(hall.visible, true, 'version4 leaves the scene untouched (main.ts loads the hall hidden)');
swLots.setQ08('A', 1, true); swLots.update(1, false);
assert.equal(hall.visible, true, 'snapshot A: the hall at once'); assert.equal(swLots.getDiagnostics().hall, 1);
assert.deepEqual(swLots.hallState(), { level: 1, openAt: -Infinity }, 'a snapshot shows the hall open');
// A→C: the hall fades from 5 s; the shelf's sequence starts a second later (Q09_STAGGER).
swLots.setQ08('C', 5, false); swLots.update(8, false); assert.equal(hall.visible, false, 'A→C: the hall is gone after its 3 s fade');
// C→A: the shelf's sequence starts at once; the hall waits 2 s, then fades in over 3 s.
swLots.setQ08('A', 20, false); assert.equal(swLots.hallState().openAt, 22, 'the walls open on the hall fade clock'); swLots.update(21.9, false); assert.equal(hall.visible, false, 'C→A: the hall waits for the headline module');
swLots.update(25, false); assert.equal(hall.visible, true);
swLots.setQ08('B', 30, false); swLots.update(33, false); assert.equal(hall.visible, false, 'A→B: the lot stands vacant');
swLots.setQ08(undefined, 40, true); swLots.update(40, false); assert.equal(hall.visible, false, 'version4 after a run: no hall');
assert.deepEqual(vacancy, [[true, 1, true], [false, 6, false], [true, 20, false], [true, 30, false], [false, 40, true]],
  'snapshot A, live C a second after the hall starts fading, live A at once, B stays down, version4 hands SW back');
const { q09Swap, q09Result, q09Shot } = await import('../src/rotationLayout.ts');
const swapOf = (from: string, to: string) => q09Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q09', from, to } } } as never)!;
assert.deepEqual([swapOf('C', 'A').shelf, swapOf('A', 'C').shelf, swapOf('A', 'B').shelf], [true, true, false]);
assert.deepEqual([swapOf('C', 'A').changes, swapOf('A', 'B').changes, swapOf('B', 'C').changes], [true, true, true], 'A and C each have a model');
assert.deepEqual([swapOf('C', 'A').seconds, swapOf('A', 'C').seconds, swapOf('A', 'B').seconds, swapOf('B', 'C').seconds], [5, 6, 3, 5]);
assert.deepEqual([q09Shot(swapOf('C', 'B')), q09Shot(swapOf('B', 'A')), q09Shot(swapOf('A', 'C')), q09Shot(swapOf('B', 'C'))], ['sw:focal', 'q09:hall', 'q09:hall', 'sw:focal']);
assert.equal(q09Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q02', from: 'A', to: 'B' } } } as never), undefined);
for (const [from, to] of [['C', 'B'], ['A', 'B']]) assert.doesNotMatch(q09Result({ from, to }).effect, /現れ|できました|加わり|建ちました/, `Q09 ${from}→${to} claims no new building`);
assert.match(q09Result({ from: 'C', to: 'A' }).effect, /会堂が建ちました/); assert.match(q09Result({ from: 'A', to: 'B' }).effect, /会堂が外れ/);
{ const { changeSites } = await import('../src/layout.ts');
  for (const id of ['sw:focal', 'q09:hall'] as const) { const { target } = SHOTS[id];
    assert.ok(Math.hypot(target[0] - changeSites.sw.x, target[2] - changeSites.sw.z) < 20, `${id} looks at the SW lot`); } }
{ const { rotationSite } = await import('../src/voteJourney.ts'); const { changeSites } = await import('../src/layout.ts');
  const site = rotationSite({ kind: 'swap', questionId: 'Q09', from: 'C', to: 'A' } as never, [])!;
  assert.deepEqual([site.x, site.z, site.slot], [changeSites.sw.x, changeSites.sw.z, 'publicSharing'], 'Q09 orb lands on the SW lot'); }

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

// Q03: A shows the drawer housing on its lot; B the carousel garage on its own west-shore lot (owner 2026-12-03); C (no model yet)
// fades the housing and keeps its loop road; version4 never engages it.
assert.deepEqual(['A', 'B', 'C', undefined].map(q03Housing), [true, false, false, true]);
assert.deepEqual(['A', 'B', 'C', undefined].map(q03Garage), [false, true, false, false]);
const q03set = set.questions.find((q: { id: string }) => q.id === 'Q03');
assert.deepEqual(q03set.options.map((o: { lotId: string }) => o.lotId), ['drawer-housing', 'q03b-garage', 'drawer-housing'], 'Q03: B owns its lot');
assert.deepEqual(q03set.options.map((o: { modelId: string | null }) => o.modelId), ['drawer-housing-2127', 'q03b-carousel-garage', null]);
{ const { Q03B_GARAGE } = await import('../src/layout.ts'); const lot = LOTS['q03b-garage'];
  // The lot holds the 52.6 m site disc and keeps clear of the drawer housing lot and the Q04 lot.
  assert.deepEqual([lot.x, lot.z], [Q03B_GARAGE.x, Q03B_GARAGE.z]); assert.ok(lot.size >= 52.6 && !lot.sea);
  for (const other of [LOTS['drawer-housing'], LOTS['west-homes']]) assert.ok(Math.hypot(other.x - lot.x, other.z - lot.z) > (other.size + lot.size) / 2); }
{ const { DRAWER_HOUSING } = await import('../src/layout.ts'); const lot = LOTS['drawer-housing'];
  // The lot covers the R2 envelope (X −128.6…−79.4, Z 67.3…92.8) and its forecourt.
  assert.ok(Math.abs(lot.x - DRAWER_HOUSING.x) < 1 && lot.z - lot.size / 2 <= 61.3 && lot.z + lot.size / 2 >= 92.8 && lot.size >= 49.25); }
{
  const houseScene = new Scene(), road = mesh(), housing = new Group(), stoneMaterial = new MeshStandardMaterial();
  road.name = 'drawer-housing-drive'; houseScene.add(road);
  const houseLots = new LotRuntime(houseScene);
  // Version4: no rotation view, nothing touched even after the GLB loads.
  houseLots.setQ03(undefined, 0, true); houseLots.update(0, false);
  housing.name = 'drawer-housing-2127'; housing.add(mesh(), new Mesh(new BoxGeometry(), stoneMaterial)); houseScene.add(housing);
  houseLots.update(1, false);
  assert.equal(housing.visible, true); assert.equal((housing.children[1] as Mesh).material, stoneMaterial, 'version4 keeps the shared stone');
  // A snapshot at A keeps it standing; a live A→B from t 10 is held until 10, half-faded at 11.5, gone at 13; the road stays.
  houseLots.setQ03('A', 2, true); houseLots.update(2, false); assert.equal(housing.visible, true);
  houseLots.setQ03('B', 10, false); houseLots.update(9, false); assert.equal(housing.visible, true);
  houseLots.update(11.5, false);
  assert.ok(Math.abs(((housing.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'half-way at mid-transition');
  houseLots.update(13, false); assert.equal(housing.visible, false); assert.equal(road.visible, true, 'the loop road stays');
  assert.equal(houseLots.getDiagnostics().housing, 0);
  // B→C: nothing to change; C→A returns it; a version4 view after the run restores it at once.
  houseLots.setQ03('C', 20, false); houseLots.update(24, false); assert.equal(housing.visible, false);
  houseLots.setQ03('A', 30, false); houseLots.update(33, false); assert.equal(housing.visible, true);
  houseLots.setQ03('B', 40, true); houseLots.update(40, false); assert.equal(housing.visible, false, 'snapshot fades at once');
  houseLots.setQ03(undefined, 50, true); houseLots.update(50, false); assert.equal(housing.visible, true, 'version4 restores the housing');
  assert.equal(stoneMaterial.opacity, 1, 'the shared stone is never faded');
}
{
  // The carousel garage: loaded hidden by main.ts; B shows it over the shared fade, A and C hide it, version4 hides it again.
  const garageScene = new Scene(), garage = new Group();
  garage.name = CAROUSEL_GARAGE; garage.visible = false; garage.add(mesh()); garageScene.add(garage);
  const garageLots = new LotRuntime(garageScene);
  garageLots.setQ03(undefined, 0, true); garageLots.update(0, false); assert.equal(garage.visible, false, 'version4 leaves it hidden');
  garageLots.setQ03('A', 1, true); garageLots.update(1, false); assert.equal(garage.visible, false);
  garageLots.setQ03('B', 10, false); garageLots.update(11.5, false);
  assert.ok(Math.abs(((garage.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'half-way at mid-transition');
  garageLots.update(13, false); assert.equal(garage.visible, true); assert.equal(garageLots.getDiagnostics().garage, 1);
  garageLots.setQ03('C', 20, false); garageLots.update(23, false); assert.equal(garage.visible, false, 'B→C takes it away');
  garageLots.setQ03('B', 30, true); garageLots.update(30, false); assert.equal(garage.visible, true, 'snapshot shows it at once');
  garageLots.setQ03(undefined, 40, true); garageLots.update(40, false); assert.equal(garage.visible, false, 'version4 hides it');
}
const { q03Swap, q03Result, q03Shot } = await import('../src/rotationLayout.ts');
const q03Of = (from: string, to: string) => q03Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q03', from, to } } } as never)!;
assert.deepEqual([q03Of('A', 'B').housing, q03Of('C', 'A').housing, q03Of('B', 'C').housing], [true, true, false]);
assert.deepEqual([q03Of('A', 'B').garage, q03Of('C', 'A').garage, q03Of('B', 'C').garage, q03Of('C', 'B').changes], [true, false, true, true]);
assert.equal(q03Shot(q03Of('A', 'C')), 'q03:housing'); assert.equal(q03Shot(q03Of('B', 'A')), 'q03:housing', 'the housing returning leads');
for (const [from, to] of [['A', 'B'], ['C', 'B'], ['B', 'C']]) assert.equal(q03Shot(q03Of(from, to)), 'q03:garage', `Q03 ${from}→${to} flies to the garage`);
assert.equal(q03Swap({ rotation: { outcome: { kind: 'fallback', questionId: 'Q03' } } } as never), undefined);
for (const [from, to] of [['A', 'C'], ['B', 'C']]) assert.doesNotMatch(q03Result({ from, to }).effect, /現れ|できました|加わり|戻りました|建ち/, `Q03 ${from}→${to} claims no new building`);
for (const from of ['A', 'C']) assert.match(q03Result({ from, to: 'B' }).effect, /回る車庫/);
assert.match(q03Result({ from: 'B', to: 'A' }).effect, /戻りました/);
for (const [shot, lotId] of [['q03:housing', 'drawer-housing'], ['q03:garage', 'q03b-garage']] as const) {
  const { target } = SHOTS[shot], lot = LOTS[lotId];
  assert.ok(Math.hypot(target[0] - lot.x, target[2] - lot.z) <= lot.size / 2, `${shot} looks at its lot`); }

// Q07 shares the east office lot: A the tensegrity floors, B the tower, C the strata tower (owner
// 2026-12-01); version4 never engages it.
assert.deepEqual(['A', 'B', 'C', undefined].map(q07Tower), [false, true, false, true]);
assert.deepEqual(['A', 'B', 'C', undefined].map(q07Model), ['floors', 'tower', 'strata', 'tower']);
const q07set = set.questions.find((q: { id: string }) => q.id === 'Q07');
assert.deepEqual(q07set.options.map((o: { lotId: string }) => o.lotId), ['pod-tower', 'pod-tower', 'pod-tower'], 'Q07: one shared lot');
assert.deepEqual(q07set.options.map((o: { modelId: string | null }) => o.modelId), [TENSEGRITY_FLOORS, 'pod-frame-tower-2127', STRATA_TOWER]);
{ const { POD_TOWER } = await import('../src/layout.ts');
  const lot = LOTS['pod-tower'];
  assert.deepEqual([lot.x, lot.z, lot.size], [295, -109, 2 * POD_TOWER.halfWidth]); }
{
  const towerScene = new Scene(), tower = new Group(), shared = new MeshStandardMaterial();
  const towerLots = new LotRuntime(towerScene);
  // Version4: no rotation view, nothing touched even after the GLB loads.
  towerLots.setQ06(undefined, 0, true); towerLots.update(0, false);
  tower.name = 'pod-frame-tower-2127'; tower.add(mesh(), new Mesh(new BoxGeometry(), shared)); towerScene.add(tower);
  towerLots.update(1, false);
  assert.equal(tower.visible, true); assert.equal((tower.children[1] as Mesh).material, shared, 'version4 keeps the shared materials');
  // A snapshot at B keeps it standing; a live B→A from t 10 is held until 10, half-faded at 11.5, gone at 13.
  towerLots.setQ06('B', 2, true); towerLots.update(2, false); assert.equal(tower.visible, true);
  towerLots.setQ06('A', 10, false); towerLots.update(9, false); assert.equal(tower.visible, true);
  towerLots.update(11.5, false);
  assert.ok(Math.abs(((tower.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'half-way at mid-transition');
  towerLots.update(13, false); assert.equal(tower.visible, false); assert.equal(towerLots.getDiagnostics().tower, 0);
  // A→C keeps it gone; C→B returns it; a snapshot fades at once; a version4 view after the run restores it.
  towerLots.setQ06('C', 20, false); towerLots.update(24, false); assert.equal(tower.visible, false);
  towerLots.setQ06('B', 30, false); towerLots.update(33, false); assert.equal(tower.visible, true);
  towerLots.setQ06('C', 40, true); towerLots.update(40, false); assert.equal(tower.visible, false, 'snapshot fades at once');
  towerLots.setQ06(undefined, 50, true); towerLots.update(50, false); assert.equal(tower.visible, true, 'version4 restores the tower');
  assert.equal(shared.opacity, 1, 'a shared material is never faded');
}
{
  // A and C each show their own model in place of the tower, one at a time; both stay hidden in version4.
  const q07Scene = new Scene(), floors = new Group(), strata = new Group(), tower = new Group();
  for (const [group, name] of [[floors, TENSEGRITY_FLOORS], [strata, STRATA_TOWER], [tower, 'pod-frame-tower-2127']] as const) { group.name = name; group.add(mesh()); q07Scene.add(group); }
  const q07Lots = new LotRuntime(q07Scene);
  q07Lots.setQ06(undefined, 0, true); q07Lots.update(0, false);
  assert.deepEqual([floors.visible, strata.visible, tower.visible], [true, true, true], 'version4 leaves the scene untouched');
  q07Lots.setQ06('A', 1, true); q07Lots.update(1, false);
  assert.deepEqual([floors.visible, strata.visible, tower.visible], [true, false, false], 'A: the floors only');
  q07Lots.setQ06('C', 2, false); q07Lots.update(5, false);
  assert.deepEqual([floors.visible, strata.visible, tower.visible], [false, true, false], 'A→C: the strata tower replaces the floors');
  assert.deepEqual([q07Lots.getDiagnostics().floors, q07Lots.getDiagnostics().strata], [0, 1]);
  q07Lots.setQ06(undefined, 6, true); q07Lots.update(6, false);
  assert.deepEqual([floors.visible, strata.visible, tower.visible], [false, false, true], 'version4 after a run: the tower only');
}
const { q07Swap, q07Result, q07Shot } = await import('../src/rotationLayout.ts');
const q07Of = (from: string, to: string) => q07Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q07', from, to } } } as never)!;
assert.deepEqual([q07Of('B', 'A').changes, q07Of('C', 'B').changes, q07Of('A', 'C').changes], [true, true, true], 'every option has its own model');
assert.deepEqual([q07Shot(q07Of('B', 'C')), q07Shot(q07Of('C', 'A')), q07Shot(q07Of('A', 'B'))], ['q07:strata', 'q07:floors', 'q07:tower'], 'the arriving model');
assert.equal(q07Swap({ rotation: { outcome: { kind: 'fallback', questionId: 'Q07' } } } as never), undefined);
assert.match(q07Result({ from: 'A', to: 'B' }).effect, /蛋形ポッドを抱えた塔が建ちました/);
assert.match(q07Result({ from: 'B', to: 'A' }).effect, /建ちました/); assert.match(q07Result({ from: 'A', to: 'C' }).effect, /積み重なりました/);
for (const id of ['q07:tower', 'q07:floors', 'q07:strata'] as const) { const { target } = SHOTS[id], lot = LOTS['pod-tower'];
  assert.ok(Math.hypot(target[0] - lot.x, target[2] - lot.z) <= lot.size / 2, `${id} looks at the tower lot`);
  // The NE PARK lot next door carries the 40 m Q05-A tower: no Q07 sightline may pass within 40 m of its centre (2026-12-01).
  const park = LOTS['ne-park'], { position } = SHOTS[id];
  const dx = target[0] - position[0], dz = target[2] - position[2], t = Math.max(0, Math.min(1, ((park.x - position[0]) * dx + (park.z - position[2]) * dz) / (dx * dx + dz * dz)));
  assert.ok(Math.hypot(position[0] + t * dx - park.x, position[2] + t * dz - park.z) > 40, `${id} keeps clear of the NE PARK tower`); }
{ const { rotationSite } = await import('../src/voteJourney.ts'); const lot = LOTS['pod-tower'];
  const site = rotationSite({ kind: 'swap', questionId: 'Q07', from: 'B', to: 'C' } as never, [])!;
  assert.deepEqual([site.x, site.z, site.slot], [lot.x, lot.z, 'environmentalPriority'], 'Q07 orb lands on the tower lot'); }

// Q05 shares the NE PARK lot (park cooling, owner 2026-11-26): A stands the reverse air conditioner, B the breathing giant leaf and C
// the snow-cloud fountain, each on its own plinth in place of the NE park (and clearing the sharing court under it); version4 never
// engages it.
assert.deepEqual(['A', 'B', 'C', 'Z', undefined].map(q05Model), ['tower', 'leaf', 'cloud', undefined, undefined]);
const q05set = set.questions.find((q: { id: string }) => q.id === 'Q05');
assert.deepEqual(q05set.options.map((o: { lotId: string }) => o.lotId), ['ne-park', 'ne-park', 'ne-park'], 'Q05: one shared lot');
assert.deepEqual(q05set.options.map((o: { modelId: string | null }) => o.modelId), ['q05a-reverse-ac-2127', 'q05b-breathing-leaf-2127', 'q05c-snow-cloud-2127']);
{ const { changeSites } = await import('../src/layout.ts'); const lot = LOTS['ne-park'], ne = changeSites.ne;
  assert.deepEqual([lot.x, lot.z], [ne.x, ne.z], 'the Q05 lot is centred on the NE PARK site');
  assert.ok(lot.size >= ne.w * ne.scale, 'the Q05 lot covers the NE PARK site'); }
{ // The GLB's lawn plinth is the lot (R2: 24 m radius, owner «the playground expand a little»); the moving parts exist, stay out of
  // the bake and get their blending.
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { Box3, AdditiveBlending, NormalBlending } = await import('three');
  const { REVERSE_AC_MOVING, prepareReverseAc, reverseAcBakes } = await import('../src/reverseAc.ts');
  const bytes = readFileSync(new URL('../asset/models/q05a-reverse-ac-2127/q05a-reverse-ac-2127.glb', import.meta.url));
  const model = (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
  const plinth = new Box3().setFromObject(model.getObjectByName('q05a_plinth')!), lot = LOTS['ne-park'];
  assert.ok(Math.abs(plinth.max.x - lot.size / 2) < .1 && Math.abs(-plinth.min.z - lot.size / 2) < .1, `plinth radius ${plinth.max.x} = lot/2`);
  const all = new Box3().setFromObject(model);
  assert.ok(Math.max(all.max.x, -all.min.x, all.max.z, -all.min.z) < lot.size / 2 + 2.5, 'tree crowns overhang the lot by under 2.5 m');
  const motion = prepareReverseAc(model);
  assert.ok(motion, 'every moving mesh is in the GLB');
  const part = (name: string) => model.getObjectByName(name) as Mesh;
  assert.equal((part(REVERSE_AC_MOVING.flame).material as MeshStandardMaterial).blending, NormalBlending);
  for (const name of [REVERSE_AC_MOVING.plume, REVERSE_AC_MOVING.flow]) assert.equal((part(name).material as MeshStandardMaterial).blending, AdditiveBlending, name);
  for (const name of Object.values(REVERSE_AC_MOVING)) assert.equal(reverseAcBakes(part(name)), false, `${name} stays out of the bake`);
  motion!(2); assert.ok(part(REVERSE_AC_MOVING.flow).rotation.y > 0, 'cold streams wind inward (positive rotation.y)');
  assert.equal(model.visible, false);
}
{ // Q05-B: the same 24 m plinth, leaves and crowns inside the lot (+2.5 m), the glowing parts out of the bake, the mist translucent
  // without depth writes, and the breath only ever changing emissive intensity (the dashes climb a → b → c).
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { Box3 } = await import('three');
  const { BREATHING_LEAF_MATTE, BREATHING_LEAF_MOVING, BREATHING_LEAF_STEM, breathingLeafBakes, breathingLeafGlow, breathingLeafMistAlpha, breathingLeafMistEnvelope,
    prepareBreathingLeaf } =
    await import('../src/breathingLeaf.ts');
  const bytes = readFileSync(new URL('../asset/models/q05b-breathing-leaf-2127/q05b-breathing-leaf-2127.glb', import.meta.url));
  const model = (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
  const plinth = new Box3().setFromObject(model.getObjectByName('q05b_plinth')!), lot = LOTS['ne-park'];
  assert.ok(Math.abs(plinth.max.x - lot.size / 2) < .1 && Math.abs(-plinth.min.z - lot.size / 2) < .1, `leaf plinth radius ${plinth.max.x} = lot/2`);
  const all = new Box3().setFromObject(model);
  assert.ok(Math.max(all.max.x, -all.min.x, all.max.z, -all.min.z) < lot.size / 2 + 2.5, 'leaves and crowns overhang the lot by under 2.5 m');
  assert.ok(all.max.y > 20 && all.max.y < 30, `leaves top out at ${all.max.y.toFixed(1)} m`);
  const motion = prepareBreathingLeaf(model);
  assert.ok(motion, 'every glowing mesh is in the GLB');
  const part = (name: string) => model.getObjectByName(name) as Mesh;
  for (const name of Object.values(BREATHING_LEAF_MOVING)) assert.equal(breathingLeafBakes(part(name)), false, `${name} stays out of the bake`);
  for (const name of [BREATHING_LEAF_MOVING.mistA, BREATHING_LEAF_MOVING.mistB]) {
    const m = part(name).material as MeshStandardMaterial;
    assert.ok(m.transparent && !m.depthWrite && m.opacity < .5, `${name} is a translucent curtain`);
    assert.ok(m.alphaMap && part(name).geometry.getAttribute('uv'), `${name} frays through the soft mist alpha map (B-R5)`);
    const colour = part(name).geometry.getAttribute('color');
    assert.ok(m.vertexColors && colour?.itemSize === 4 && m.alphaMap.channel === 1 && part(name).geometry.getAttribute('uv1'),
      `${name} keeps its envelope in vertex alpha and reads the falling threads through its metre UV (B-R6)`);
  }
  assert.ok(breathingLeafMistEnvelope(.5, .3, Math.cos(-2.22), Math.sin(-2.22)) > .8 && breathingLeafMistEnvelope(.5, .3, -Math.sin(-2.22), Math.cos(-2.22)) === 0
    && breathingLeafMistEnvelope(0, .3, 1, 0) === 0 && breathingLeafMistEnvelope(.5, 1, 1, 0) === 0, 'the envelope fades at the sides, the ground and edge-on');
  for (const [name, dim] of Object.entries(BREATHING_LEAF_MATTE)) {                  // B-R2: deep-green leaves and crowns stay matte
    assert.equal((part(name).material as MeshStandardMaterial).envMapIntensity, dim, `${name} sky reflection dimmed`);
  }
  const stem = part(BREATHING_LEAF_STEM), stemMat = stem.material as MeshStandardMaterial;
  assert.ok(stemMat.transparent && stemMat.opacity < .7 && !breathingLeafBakes(stem) && stem.renderOrder === 1, 'stems are clear glass, drawn before the mist');
  const before = (part(BREATHING_LEAF_MOVING.mistA).material as MeshStandardMaterial).opacity;
  motion!(1.25); assert.equal((part(BREATHING_LEAF_MOVING.mistA).material as MeshStandardMaterial).opacity, before, 'the breath leaves opacity to the lot fade');
  const fallen = breathingLeafMistAlpha().offset.y; motion!(1.75);
  assert.ok(breathingLeafMistAlpha().offset.y < fallen, 'the mist threads fall (the thread map scrolls down the veils, B-R6)');
  const lit = (t: number) => { const g = breathingLeafGlow(t); return [g.pulseA, g.pulseB, g.pulseC].indexOf(Math.max(g.pulseA, g.pulseB, g.pulseC)); };
  assert.deepEqual([0, .4, .8].map(lit), [0, 1, 2], 'water dashes climb a → b → c');
  const g = breathingLeafGlow(1.25); assert.ok(Math.abs(g.mistA + g.mistB - 2) < 1e-9, 'mist sets breathe in antiphase');
  assert.equal(model.visible, false);
}
{ // Q05-C: the same 24 m plinth, everything inside the lot (+2.5 m) and under the aerial layers, the moving parts out of the bake,
  // haze and fog translucent without depth writes; the snow falls and wraps by one period, the glow never touches opacity.
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { Box3 } = await import('three');
  const { SNOW_CLOUD_MOVING, SNOW_CLOUD_SNOW, prepareSnowCloud, snowCloudBakes, snowCloudGlow, snowDrop } = await import('../src/snowCloud.ts');
  const bytes = readFileSync(new URL('../asset/models/q05c-snow-cloud-2127/q05c-snow-cloud-2127.glb', import.meta.url));
  const model = (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
  const part0 = (root: typeof model, name: string) => root.getObjectByName(name) as Mesh;
  const plinth = new Box3().setFromObject(model.getObjectByName('q05c_plinth')!), lot = LOTS['ne-park'];
  assert.ok(Math.abs(plinth.max.x - lot.size / 2) < .1 && Math.abs(-plinth.min.z - lot.size / 2) < .1, `plinth radius ${plinth.max.x} = lot/2`);
  const all = new Box3().setFromObject(model);
  assert.ok(Math.max(all.max.x, -all.min.x, all.max.z, -all.min.z) < lot.size / 2 + 2.5, 'crowns overhang the lot by under 2.5 m');
  const cloudBox = new Box3().setFromObject(model.getObjectByName(SNOW_CLOUD_MOVING.cloud)!);
  assert.ok(cloudBox.min.y > 14 && cloudBox.max.y < 34, `the cloud floats ${cloudBox.min.y.toFixed(1)}–${cloudBox.max.y.toFixed(1)} m`);
  for (const key of ['snowA', 'snowB', 'snowC'] as const) {          // each stack's top stays inside the cloud while it falls
    const snow = new Box3().setFromObject(model.getObjectByName(SNOW_CLOUD_MOVING[key])!);
    assert.ok(snow.max.y < cloudBox.min.y + 6 && snow.min.y < 0, `${key} spans the plinth to inside the cloud`);
  }
  for (const name of [SNOW_CLOUD_MOVING.cloud, SNOW_CLOUD_MOVING.haze]) {   // R2: below the ring + 1.5 m the cloud stays inside it
    const pos = (model.getObjectByName(name) as Mesh).geometry.getAttribute('position');
    let worst = 0;
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 21) worst = Math.max(worst, Math.hypot(pos.getX(i), pos.getZ(i)));
    assert.ok(worst <= 10.6 + 1e-3, `${name} waist ${worst.toFixed(2)} m clears the launch ring (r 12 m at 19.5 m)`);
  }
  const motion = prepareSnowCloud(model);
  assert.ok(motion, 'every moving mesh is in the GLB');
  for (const name of ['q05c_snowfield', 'q05c_frost']) {
    assert.ok((part0(model, name).material as MeshStandardMaterial).envMapIntensity < .5, `${name} takes little sky reflection`);
  }
  assert.ok(part0(model, 'q05c_snowfield').geometry.hasAttribute('color'), 'the snowfield keeps its blue-shadow vertex colours');
  const part = (name: string) => model.getObjectByName(name) as Mesh;
  for (const name of Object.values(SNOW_CLOUD_MOVING)) assert.equal(snowCloudBakes(part(name)), false, `${name} stays out of the bake`);
  for (const name of [SNOW_CLOUD_MOVING.haze, SNOW_CLOUD_MOVING.fog]) {
    const m = part(name).material as MeshStandardMaterial;
    assert.ok(m.transparent && !m.depthWrite && part(name).renderOrder === 2, `${name} translucent, drawn last`);
  }
  const fogBefore = (part(SNOW_CLOUD_MOVING.fog).material as MeshStandardMaterial).opacity;
  motion!(2.5);
  assert.equal((part(SNOW_CLOUD_MOVING.fog).material as MeshStandardMaterial).opacity, fogBefore, 'the glow leaves opacity to the lot fade');
  assert.ok(part(SNOW_CLOUD_MOVING.snowA).position.y < 0, 'the snow falls');
  for (const key of ['snowA', 'snowB', 'snowC'] as const) {
    const [period] = SNOW_CLOUD_SNOW[key];
    for (const t of [0, 1.7, 9.3, 123.4]) { const y = snowDrop(t, SNOW_CLOUD_SNOW[key]); assert.ok(y <= 0 && y > -period, `${key} drop wraps by one period`); }
  }
  const g = snowCloudGlow(.4); assert.ok(g.nozzleA > g.nozzleB, 'the nozzle sets alternate');
  assert.ok(snowCloudGlow(3, 1).cloud > 5 * snowCloudGlow(3, 0).cloud && snowCloudGlow(3, 0).cloud === 1, 'the cloud glows at night only');
  const cloudMat = part(SNOW_CLOUD_MOVING.cloud).material as MeshStandardMaterial, cloudDay = cloudMat.emissiveIntensity;
  const cloudOpacity = cloudMat.opacity;
  motion!(2.5, 1);
  assert.ok(cloudMat.emissiveIntensity > 5 * cloudDay / snowCloudGlow(2.5, 0).cloud && cloudMat.opacity === cloudOpacity, 'night glow, opacity untouched');
  const lit = (t: number) => { const f = snowCloudGlow(t); return [f.flowA, f.flowB, f.flowC].indexOf(Math.max(f.flowA, f.flowB, f.flowC)); };
  assert.deepEqual([0, .5, 1].map(lit), [0, 1, 2], 'meltwater glints step a → b → c');
  assert.equal(model.visible, false);
}
{ // Q05 shared park surround (C-R2b): nothing inside the 24 m plinths, nothing on the utility block west of the lot, no light in the
  // concept-lot blue.
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { Vector3 } = await import('three');
  const bytes = readFileSync(new URL('../asset/models/q05-park-surround-2127/q05-park-surround-2127.glb', import.meta.url));
  const model = (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
  model.updateMatrixWorld(true);
  let inner = Infinity, onBlock = 0;
  const v = new Vector3();
  model.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const pos = o.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      inner = Math.min(inner, Math.hypot(v.x, v.z));
      if (v.x < -25.6 && v.x > -36 && v.z > 6 && v.z < 15 && v.y > 0) onBlock++;   // the block's plan (occupancy grid)
    }
    const m = o.material as MeshStandardMaterial;
    assert.notEqual(m.emissive.getHexString(), '5fdcff', `${o.name} glows ice white, not the concept-lot blue`);
  });
  assert.ok(inner >= 24.25, `the surround stays off the plinths (inner ${inner.toFixed(2)} m)`);
  assert.equal(onBlock, 0, 'nothing stands on the utility block');
  // C-R3: the promenade boardwalk tails (layout copy; the build script keeps its own) land on the ring walk across clear ground:
  // nothing of the surround rises above the walk top within the boardwalk's 3.6 m half-width, and each tail reaches the walk.
  const [cx, , cz] = [LOTS['ne-park'].x, 0, LOTS['ne-park'].z];
  const tailGap = (x: number, z: number) => Math.min(...promenadeTails.flatMap(t => t.slice(1).map((b, k) => {
    const a = t[k], dx = b[0] - a[0], dz = b[2] - a[2], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - a[0] - u * dx, z - a[2] - u * dz);
  })));
  let onTail = 0;
  model.traverse(o => {
    if (!(o instanceof Mesh)) return;
    const pos = o.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (v.y > .45 && tailGap(v.x + cx, v.z + cz) < 3.6) onTail++;
    }
  });
  assert.equal(onTail, 0, 'the surround keeps the promenade boardwalk tails clear');
  for (const t of promenadeTails) {
    const [x, y, z] = t[t.length - 1], r = Math.hypot(x - cx, z - cz);
    assert.ok(r > 24.3 + 1.5 && r < 27.3 && y < .42 && y > .3, `a boardwalk tail lands on the ring walk just under its top (r ${r.toFixed(1)})`);
  }
}
{
  const acScene = new Scene(), ac = new Group(), park = new Group(), parkShared = new MeshStandardMaterial();
  const keeps: [number, number][] = [];
  const acLots = new LotRuntime(acScene, undefined, false, undefined, { courtAt: (x, z) => x === -210 && z === -135 ? 0 : -1, setCourtKeep: (i, keep) => { keeps.push([i, keep]); } });
  park.name = 'survey-site-ne'; park.add(new Mesh(new BoxGeometry(), parkShared)); acScene.add(park);
  const surround = new Group(); surround.name = PARK_SURROUND; surround.add(mesh()); acScene.add(surround);
  // Version4: nothing touched, the park keeps its shared materials, the court is left alone.
  acLots.setQ05(undefined, 0, true); acLots.update(0, false);
  assert.equal(park.visible, true); assert.equal((park.children[0] as Mesh).material, parkShared); assert.deepEqual(keeps, []);
  // A snapshot at A before the GLB loads: the park and its court clear at once, the tower shows once main.ts names it.
  acLots.setQ05('A', 1, true); acLots.update(1, false);
  assert.equal(park.visible, false); assert.deepEqual(keeps.at(-1), [0, 0]);
  ac.name = 'q05a-reverse-ac-2127'; ac.add(mesh()); ac.visible = false; acScene.add(ac);
  acLots.update(2, false); assert.equal(ac.visible, true); assert.equal(acLots.getDiagnostics().reverseAc, 1);
  const leaf = new Group(); leaf.name = 'q05b-breathing-leaf-2127'; leaf.add(mesh()); leaf.visible = false; acScene.add(leaf);
  // Live A→B from t 10: held until 10, tower and leaf cross half-way at 11.5 while the park and its court stay cleared.
  acLots.setQ05('B', 10, false); acLots.update(9, false); assert.equal(ac.visible, true); assert.equal(park.visible, false);
  acLots.update(11.5, false);
  assert.ok(Math.abs(((ac.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'tower half-way at mid-transition');
  assert.ok(Math.abs(((leaf.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'leaf half-way at mid-transition');
  assert.equal(park.visible, false); assert.deepEqual(keeps.at(-1), [0, 0]);
  acLots.update(13, false); assert.equal(ac.visible, false); assert.equal(leaf.visible, true);
  assert.equal(acLots.getDiagnostics().breathingLeaf, 1);
  // B→C: the leaf and the cloud cross over, the park and its court stay cleared; a version4 view after the run brings the park back.
  const cloud = new Group(); cloud.name = 'q05c-snow-cloud-2127'; cloud.add(mesh()); cloud.visible = false; acScene.add(cloud);
  acLots.setQ05('C', 20, false); acLots.update(21.5, false);
  assert.ok(Math.abs(((cloud.children[0] as Mesh).material as MeshStandardMaterial).opacity - .5) < 1e-9, 'cloud half-way at mid-transition');
  acLots.update(24, false); assert.equal(leaf.visible, false); assert.equal(cloud.visible, true); assert.equal(park.visible, false);
  assert.deepEqual(keeps.at(-1), [0, 0]); assert.equal(acLots.getDiagnostics().snowCloud, 1);
  acLots.setQ05(undefined, 30, false); acLots.update(31.5, false); assert.ok(Math.abs(keeps.at(-1)![1] - .5) < 1e-9, 'court half-way with the park');
  acLots.update(34, false); assert.equal(ac.visible, false); assert.equal(leaf.visible, false); assert.equal(cloud.visible, false);
  assert.equal(park.visible, true); assert.deepEqual(keeps.at(-1), [0, 1]);
  assert.equal(surround.visible, true, 'the shared park surround is never faded');
  assert.equal(((surround.children[0] as Mesh).material as MeshStandardMaterial).opacity, 1, 'the surround keeps full opacity through every Q05 state');
}
const { q05Swap, q05Result, q05Shot } = await import('../src/rotationLayout.ts');
const q05Of = (from: string, to: string) => q05Swap({ rotation: { outcome: { kind: 'swap', questionId: 'Q05', from, to } } } as never)!;
assert.deepEqual([q05Of('A', 'B').changes, q05Of('C', 'A').changes, q05Of('B', 'C').changes], [true, true, true]);
assert.deepEqual([['A', 'C'], ['C', 'A'], ['B', 'A'], ['A', 'B'], ['C', 'B'], ['B', 'C']].map(([f, t]) => q05Shot(q05Of(f, t))),
  ['q05:cloud', 'q05:tower', 'q05:tower', 'q05:leaf', 'q05:leaf', 'q05:cloud'], 'the close-up of the model that arrives');
assert.match(q05Result({ from: 'B', to: 'A' }).effect, /塔が立ち/);
assert.match(q05Result({ from: 'C', to: 'B' }).effect, /葉をひろげる植物が育ち/);
for (const [from, to] of [['A', 'C'], ['B', 'C']]) assert.match(q05Result({ from, to }).effect, /冷たい雲が浮かび.*雪が降る/, `Q05 ${from}→${to}: the cloud arrives`);
assert.equal(q05Result({ from: 'A', to: 'C' }).place, 'お台場海浜公園の雪雲噴水');
for (const id of ['q05:tower', 'q05:leaf', 'q05:cloud'] as const) { const { target } = SHOTS[id], lot = LOTS['ne-park'];
  assert.ok(Math.hypot(target[0] - lot.x, target[2] - lot.z) <= lot.size / 2, `${id} looks at the NE PARK lot`); }
{ const { rotationSite } = await import('../src/voteJourney.ts'); const lot = LOTS['ne-park'];
  const site = rotationSite({ kind: 'swap', questionId: 'Q05', from: 'A', to: 'B' } as never, [])!;
  assert.deepEqual([site.x, site.z, site.slot], [lot.x, lot.z, 'environmentalPriority'], 'Q05 orb lands on the NE PARK lot'); }

{
  const city = new Scene(), runtime = new LotRuntime(city);
  const pier = new Group();
  pier.name = STORM_PIER;
  const access = new Group();
  access.name = WEST_HOMES_ACCESS;
  city.add(access);
  const start = { Q04: 'A', Q06: 'A', Q08: 'A' };
  runtime.setNewLots(start, 1, true);
  runtime.update(1, false);
  assert.deepEqual(runtime.getDiagnostics().newLots, { Q04: [], Q06: [], Q08: [] }, 'diagnostics report models actually drawn');
  for (const question of NEW_LOT_QUESTIONS) {
    const options = set.questions.find(q => q.id === question).options;
    for (const option of NEW_LOT_OPTIONS) {
      const model = NEW_LOT_MODELS[question][option];
      assert.equal(options.find(o => o.id === option).modelId, model.id);
      const lotId = newLotId(question, option), lot = LOTS[lotId];
      assert.equal(options.find(o => o.id === option).lotId, lotId);
      assert.equal(readFileSync(new URL(model.url)).subarray(0, 4).toString(), 'glTF');
      const [x, , z] = SHOTS[model.shot].target;
      assert.ok(Math.hypot(x - lot.x, z - lot.z) < lot.size / 2);
      const root = new Group();
      root.name = model.id;
      root.visible = false;
      root.add(question === 'Q04' ? westHomesFrontage(option) : mesh());
      if (question === 'Q06' && option === 'C') root.add(pier);
      city.add(root);
    }
  }
  runtime.update(2, false);
  assert.deepEqual(runtime.getDiagnostics().newLots, { Q04: ['A'], Q06: ['A'], Q08: ['A'] }, 'late roots draw the selected model');
  const changed = { ...start, Q04: 'B', Q06: 'C' };
  runtime.setNewLots(changed, 5, false);
  runtime.update(4, false);
  assert.deepEqual(runtime.getDiagnostics().newLots.Q06, ['A'], 'waits for headline change');
  runtime.update(6.5, false);
  assert.deepEqual(runtime.getDiagnostics().newLots.Q04, ['A', 'B'], 'both housing frontages follow their model fades');
  assert.equal(access.visible, true, 'the shared branch and platform remain visible between variants');
  assert.deepEqual(runtime.getDiagnostics().newLots.Q06, [], 'the first storm model has fully left before the next arrives');
  const pierShown = () => pier.visible && pier.parent?.visible;
  assert.equal(pierShown(), false, 'C boardwalk follows C only');
  runtime.update(8, false);
  assert.deepEqual(runtime.getDiagnostics().newLots, { Q04: ['B'], Q06: ['C'], Q08: ['A'] });
  assert.equal(pierShown(), true);
  for (const [from, to, at] of [['C', 'B', 10], ['B', 'C', 15]] as const) {
    runtime.setNewLots({ ...changed, Q06: to }, at, false);
    for (let i = 0; i <= 32; i++) {
      runtime.update(at - .1 + i / 10, false);
      const visible = runtime.getDiagnostics().newLots.Q06;
      if (i < 16) assert.deepEqual(visible, [from], 'only the outgoing waterside site is visible during retirement');
      else if (i === 16) assert.deepEqual(visible, [], 'B/C share an empty midpoint');
      else assert.deepEqual(visible, [to], 'only the incoming waterside site is visible during construction');
      assert.equal(pierShown(), visible.includes('C'), 'the C bridge never overlaps a B root');
    }
  }
  runtime.setNewLots({ Q04: 'C', Q06: 'B', Q08: 'B' }, 20, true);
  runtime.update(20, false);
  assert.deepEqual(runtime.getDiagnostics().newLots, { Q04: ['C'], Q06: ['B'], Q08: ['B'] }, 'snapshot restores all three options at once');
  runtime.setNewLots({ ...changed, Q06: 'C' }, 21, false);
  runtime.update(21.7, false);
  runtime.setNewLots({ ...changed, Q06: 'B' }, 21.8, true);
  runtime.update(23, false);
  assert.deepEqual(runtime.getDiagnostics().newLots.Q06, ['B'], 'a snapshot cancels the delayed incoming model');
  runtime.setNewLots({ ...changed, Q06: 'C' }, 24, false);
  runtime.update(23, true);
  assert.deepEqual(runtime.getDiagnostics().newLots.Q06, ['C'], 'reduced motion switches both model and access immediately');
  runtime.setNewLots(undefined, 25, true);
  runtime.update(25, false);
  assert.deepEqual(runtime.getDiagnostics().newLots, { Q04: [], Q06: [], Q08: [] });
  assert.equal(pierShown(), false, 'legacy views hide the rotation pier');
}
