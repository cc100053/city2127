// The rotation's buildings that stand on the fixed city background, and their per-frame motion (moved out of main.ts 2026-12-22, unchanged).
// Each GLB loads once the district is in and stays hidden until lotRuntime shows it, except the ones a view without a rotation run keeps.
import * as T from 'three';
import { bake, stone } from './cityRig';
import { moveToLot } from './lotPlacement';
import { changeSites, DRAWER_HOUSING, FUSION_PLANT, LOTS, POD_TOWER_PLACEMENTS } from './layout';
import { FUSION_PLANT_ROOT, fusionBakes, prepareFusionPlant } from './fusionPlant';
import { fusionSurroundings } from './fusionSurroundings';
import { q05aGrove, q05cBeds, q05GateLawn } from './q05Garden';
import { prepareReverseAc, REVERSE_AC, reverseAcBakes } from './reverseAc';
import { addLotSurroundings } from './lotSurroundings';
import { BREATHING_LEAF, breathingLeafBakes, prepareBreathingLeaf } from './breathingLeaf';
import { SNOW_CLOUD, snowCloudBakes, prepareSnowCloud } from './snowCloud';
import { addCityModel } from './modelAssets';
import { addRotationMotion, movingMeshes, startRotationMotion } from './rotationMotion.ts';
import { terraceLife } from './terraceLife.ts';
import { bakedPeople } from './bakedPeople.ts';
import { ENGAWA_MOVING, engawaMotion, engawaSurroundings } from './engawaHousing';
import { EAVE_MOVING, gardenEaveMotion, gardenEaveSurroundings } from './gardenEaveHousing';
import { beatStart } from './tourBeat';
import { SiteAssetLoaderCache } from './siteAssets/assetLoader';
import { airshipShelfMotion, reconfigHallMotion, reconfigMoving, shelfMoving } from './swEventHalls';
import { q03aForecourt, q03bEngawa, q03cPaths } from './q03Courts';
import { q07aSquare, q07bStreet, q07cLayers } from './q07Courts';
import { q09bCourt } from './q09bCourt';
import { q09cCourt } from './q09cCourt';
import { plantSiteSurrounds } from './siteSurrounds.ts';
import { prepareCalendarHall, calendarHallBakes } from './calendarHall';
import { q09aCourt } from './q09aCourt';
import { AIRSHIP_SHELF, CALENDAR_HALL, ENGAWA_HOUSING, GARDEN_EAVE_HOUSING, RECONFIG_HALL, PARK_SURROUND, STRATA_TOWER, TENSEGRITY_FLOORS, type LotRuntime } from './lotRuntime';
import { housingPrototype } from './housingPrototype';

export function loadCityModels(scene:T.Scene,odaibaReady:Promise<boolean|void>) {
  let reverseAcMotion:((now:number)=>void)|undefined,breathingLeafMotion:((now:number)=>void)|undefined,snowCloudMotion:((now:number,dark:number)=>void)|undefined,calendarHallMotion:ReturnType<typeof prepareCalendarHall>;
  const swMotions:{model:T.Object3D;motion:(now:number,openAt:number)=>void;kind:'reconfig'|'shelf'}[]=[];
  let fusionPlant:{model:T.Object3D;motion:(now:number,reduced:boolean)=>void}|undefined;
  // Fixed city background: votes and recovery never retarget the dwellings; the update cycle stays in DEV.
  const background=housingPrototype();background.select('mixed');background.root.name='housing-background';scene.add(background.root);
  // Housing U is retired from the city (owner 2026-11-19). The DEV `?housing` study keeps it.
  background.parts.mobile.visible=false;
  // Housing M leaves too (owner 2026-11-19): its unpolished stilt cabins crowded the NE PARK and pod-tower close-ups.
  background.parts.material.visible=false;
  const podTowerUrl = new URL('../asset/models/pod-frame-tower-2127/pod-frame-tower-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const { position, yaw } = POD_TOWER_PLACEMENTS.B;
    const model = await addCityModel(background.root, podTowerUrl, position, yaw);
    const street = q07bStreet(model); // before the bake: the homes on the street are copies of two of the tower's pods
    // Keep the glazing and pod shells separately sortable and batch the static opaque parts; named once complete (lotRuntime looks it up).
    model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent));
    model.add(street);
    model.name = 'pod-frame-tower-2127';
    terraceLife(model, model.name); // living-city CU-1: residents in the roof garden
    bakedPeople(model, model.name); // Studio residents where the GLB's block figures stood (entrances, glass rooms)
  }).catch(error => console.error('Pod frame tower could not load', error));
  // Q07-A tensegrity floors and Q07-C strata tower on the same lot (owner 2026-12-01): loaded hidden; lotRuntime shows the one a
  // rotation run holds in place of the pod-frame tower. The floors' lift car runs (src/rotationMotion.ts); the strata crane is a later round.
  for (const [option, name, label, url] of [
    ['A', TENSEGRITY_FLOORS, 'Tensegrity floors', new URL('../asset/models/q06a-tensegrity-floors-2127/q06a-tensegrity-floors-2127.glb', import.meta.url).href],
    ['C', STRATA_TOWER, 'Strata tower', new URL('../asset/models/q06c-strata-tower-2127/q06c-strata-tower-2127.glb', import.meta.url).href],
  ] as const) {
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const { position, yaw } = POD_TOWER_PLACEMENTS[option];
      const model = await addCityModel(background.root, url, position, yaw);
      // The tensegrity floors' lift car rides its strut (src/rotationMotion.ts): keep it out of the batch.
      const moving = movingMeshes(name, model);
      startRotationMotion(name, model);
      model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
      model.add(option === 'A' ? q07aSquare(model) : q07cLayers(model));
      model.visible = false; // until lotRuntime shows it: views without a rotation run keep the pod-frame tower alone
      model.name = name;
    }).catch(error => console.error(`${label} could not load`, error));
  }
  // Q09-A calendar hall on the SW lot (owner 2026-12-01): loaded hidden; lotRuntime shows it in place of the event shelf in rotation
  // runs. Sea stand (model −z) to the south, so yaw π; the 46.9 × 38.6 m open plan fills the 48 × 40 m lot. Brought in live, it
  // arrives closed, lowers its walls into stands and fills with people (src/calendarHall.ts).
  const calendarHallUrl = new URL('../asset/models/q08a-calendar-hall-2127/q08a-calendar-hall-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const model = moveToLot(await addCityModel(scene, calendarHallUrl, [changeSites.sw.x, 0, changeSites.sw.z], Math.PI), 'q09');
    calendarHallMotion = prepareCalendarHall(model, scene);
    // Keep the walls, chains, streamers, drums, counterweights and flags movable and batch the static opaque parts.
    model.add(...bake(model, calendarHallBakes));
    model.add(q09aCourt(model));
    model.visible = false;
    model.name = CALENDAR_HALL;
  }).catch(error => console.error('Calendar hall could not load', error));
  // Q09-B reconfigurable hall and Q09-C airship module shelf on the same lot (owner 2026-12-03 / 12-04): loaded hidden; lotRuntime
  // shows the one a rotation run holds. Each runs its own loop from its arrival (src/swEventHalls.ts); their forecourts hang under them.
  for (const [name, label, url, prepare, keep, surroundings] of [
    [RECONFIG_HALL, 'Reconfigurable hall', new URL('../asset/models/q08b-reconfigurable-hall-2127/q08b-reconfigurable-hall-2127.glb', import.meta.url).href, reconfigHallMotion, reconfigMoving, q09bCourt],
    [AIRSHIP_SHELF, 'Airship module shelf', new URL('../asset/models/q08c-module-shelf-2127/q08c-module-shelf-2127.glb', import.meta.url).href, airshipShelfMotion, shelfMoving, q09cCourt],
  ] as const) {
    void odaibaReady.then(async ready => {
      if (!ready) return;
      const model = moveToLot(await addCityModel(scene, url, [changeSites.sw.x, 0, changeSites.sw.z], 0), 'q09');
      const motion = prepare(model), moving = keep(model);
      if (motion) swMotions.push({ model, motion, kind: name === RECONFIG_HALL ? 'reconfig' : 'shelf' });
      const ground = surroundings(model); // before the bake: Q09-C's shop is a copy of one of the shelf's rooms
      model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
      model.add(ground);
      model.visible = false;
      model.name = name;
      terraceLife(model, name); // living-city CU-1: residents on the reconfigurable hall's floor (the shelf has none listed)
    }).catch(error => console.error(`${label} could not load`, error));
  }
  // Q02-C fusion pulse plant on the south shore (owner 2026-12-04, in place of the rectenna farm in rotation runs): loaded hidden;
  // lotRuntime shows it when a run holds Q02-C. Its tube glows on a 3.6 s pulse cycle (src/fusionPlant.ts).
  const fusionUrl = new URL('../asset/models/q02c-fusion-pulse-2127/q02c-fusion-pulse-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const model = moveToLot(await addCityModel(scene, fusionUrl, [FUSION_PLANT.x, FUSION_PLANT.y, FUSION_PLANT.z], FUSION_PLANT.yaw), 'q02c');
    const motion = prepareFusionPlant(model);
    model.add(...bake(model, fusionBakes));
    model.add(fusionSurroundings());
    model.visible = false;
    model.name = FUSION_PLANT_ROOT;
    if (motion) fusionPlant = { model, motion };
  }).catch(error => console.error('Fusion plant could not load', error));
  const drawerHousingUrl = new URL('../asset/models/drawer-housing-2127/drawer-housing-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const model = await addCityModel(background.root, drawerHousingUrl, [DRAWER_HOUSING.x, 0, DRAWER_HOUSING.z], Math.PI);
    model.name = 'drawer-housing-2127';
    // Keep the glazing separately sortable and the two car drawers movable (src/rotationMotion.ts); batch the static opaque parts.
    const moving = movingMeshes('drawer-housing-2127', model);
    startRotationMotion('drawer-housing-2127', model);
    model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
    const foundation = new T.Mesh(new T.BoxGeometry(49, .36, 19.57), stone);
    foundation.position.set(0, -.18, -.865);
    foundation.receiveShadow = true;
    model.add(foundation, q03aForecourt());
  }).catch(error => console.error('Drawer housing could not load', error));
  // Q03-B engawa car housing on the same lot and facing (owner 2026-12-03): loaded hidden; lotRuntime shows it in place of the drawer
  // housing. Its two moving cars trade places on the loop road and the drive (src/engawaHousing.ts); its forecourt hangs under it.
  const engawaUrl = new URL('../asset/models/q03b-engawa-car-housing-2127/q03b-engawa-car-housing-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const model = await addCityModel(background.root, engawaUrl, [DRAWER_HOUSING.x, 0, DRAWER_HOUSING.z], Math.PI);
    const moving = new Set<T.Mesh>();
    for (const name of ENGAWA_MOVING) model.getObjectByName(name)?.traverse(o => { if (o instanceof T.Mesh) moving.add(o); });
    const motion = engawaMotion(model);
    if (motion) addRotationMotion(model, motion);
    model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
    model.add(engawaSurroundings(), q03bEngawa());
    model.visible = false;
    model.name = ENGAWA_HOUSING;
  }).catch(error => console.error('Engawa car housing could not load', error));
  // Q03-C glowing-eave garden housing on the same lot and facing (rex 2026-12-05): loaded hidden; lotRuntime shows it in place of the
  // drawer housing. One eave bay lights and a city car pod comes for the resident who called it (src/gardenEaveHousing.ts); its garden,
  // which folds the loop road's sides and back run under lawn, hangs under it.
  const gardenEaveUrl = new URL('../asset/models/q03c-garden-eave-housing-2127/q03c-garden-eave-housing-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    // Hidden as soon as it lands, so it never shows over the drawer housing while the car family is still loading.
    const [model, carFamily] = await Promise.all([addCityModel(background.root, gardenEaveUrl, [DRAWER_HOUSING.x, 0, DRAWER_HOUSING.z], Math.PI)
      .then(model => { model.visible = false; return model; }),
      new SiteAssetLoaderCache().load('car-family-2127').then(({ root }) => root, () => undefined)]);
    const motion = gardenEaveMotion(model, carFamily);
    if (motion) addRotationMotion(model, motion);
    const moving = new Set<T.Mesh>();
    for (const name of [...EAVE_MOVING, 'q03c-car-pod', 'q03c-caller']) model.getObjectByName(name)?.traverse(o => { if (o instanceof T.Mesh) moving.add(o); });
    model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
    model.add(gardenEaveSurroundings(), q03cPaths());
    model.visible = false;
    model.name = GARDEN_EAVE_HOUSING;
    terraceLife(model, GARDEN_EAVE_HOUSING); // living-city CU-1: residents on the eave terraces
  }).catch(error => console.error('Garden eave housing could not load', error));
  // Street trees round the Q08 lot and the Q07 forecourt (phase 3 surroundings, src/siteSurrounds.ts).
  void odaibaReady.then(ready => { if (ready) plantSiteSurrounds(scene); });
  // Q05 shared park surround (owner 2026-11-28, C-R2b): the ring walk, link walks and planting round the NE PARK plinth, the same for
  // the NE park and all three Q05 models, so it stays shown (never one of lotRuntime's fades).
  const parkSurroundUrl = new URL('../asset/models/q05-park-surround-2127/q05-park-surround-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const lot = LOTS['ne-park'];
    const model = await addCityModel(scene, parkSurroundUrl, [lot.x, 0, lot.z]);
    model.add(...bake(model, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent), q05GateLawn());
    bakedPeople(model, PARK_SURROUND); // Studio residents on the ring walk and benches, where its block figures stood
    model.name = PARK_SURROUND;
  }).catch(error => console.error('Q05 park surround could not load', error));
  // Q05-A reverse air conditioner on the NE PARK lot: loaded hidden; lotRuntime shows it in place of the NE park in rotation runs.
  const reverseAcUrl = new URL('../asset/models/q05a-reverse-ac-2127/q05a-reverse-ac-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const lot = LOTS['ne-park'];
    const model = await addCityModel(scene, reverseAcUrl, [lot.x, 0, lot.z]);
    reverseAcMotion = prepareReverseAc(model);
    q05aGrove(model);
    // Keep the glass, the plume and the turning spiral separate and batch the static opaque parts; named once complete.
    model.add(...bake(model, reverseAcBakes));
    // The owner-picked surroundings (src/lotSurroundings.ts) hide and fade with the tower.
    addLotSurroundings(model, REVERSE_AC);
    bakedPeople(model, REVERSE_AC);
    model.name = REVERSE_AC;
  }).catch(error => console.error('Reverse air conditioner could not load', error));
  // Q05-B breathing giant leaf on the same lot, likewise loaded hidden for rotation runs.
  const breathingLeafUrl = new URL('../asset/models/q05b-breathing-leaf-2127/q05b-breathing-leaf-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const lot = LOTS['ne-park'];
    const model = await addCityModel(scene, breathingLeafUrl, [lot.x, 0, lot.z]);
    breathingLeafMotion = prepareBreathingLeaf(model);
    // Keep the mist and the glowing parts separate and batch the static opaque parts; named once complete.
    model.add(...bake(model, breathingLeafBakes));
    bakedPeople(model, BREATHING_LEAF);
    model.name = BREATHING_LEAF;
  }).catch(error => console.error('Breathing giant leaf could not load', error));
  // Q05-C snow-cloud fountain on the same lot, likewise loaded hidden for rotation runs.
  const snowCloudUrl = new URL('../asset/models/q05c-snow-cloud-2127/q05c-snow-cloud-2127.glb', import.meta.url).href;
  void odaibaReady.then(async ready => {
    if (!ready) return;
    const lot = LOTS['ne-park'];
    const model = await addCityModel(scene, snowCloudUrl, [lot.x, 0, lot.z]);
    snowCloudMotion = prepareSnowCloud(model);
    const cushions = q05cBeds(model);
    // Keep the cloud, snow, haze, fog and glowing parts separate and batch the static opaque parts; named once complete.
    model.add(...bake(model, snowCloudBakes), cushions);
    bakedPeople(model, SNOW_CLOUD); // children in the snow, adults round them, people on the benches
    model.name = SNOW_CLOUD;
  }).catch(error => console.error('Snow-cloud fountain could not load', error));
  /** One frame of the buildings' own motion, on the lots' arrivals; `reduced`: prefers-reduced-motion. */
  return {update(now:number,dark:number,reduced:boolean,lots:LotRuntime|null) {
    if(lots){const hall=lots.hallState();calendarHallMotion?.(now,{level:hall.level,openAt:beatStart('Q09A',hall.openAt)},reduced);}
    if(fusionPlant?.model.visible)fusionPlant.motion(now,reduced);
    if(lots&&!reduced)for(const sw of swMotions)if(sw.model.visible)sw.motion(now,beatStart(sw.kind==='reconfig'?'Q09B':'Q09C',lots.q09Arrival(sw.kind).openAt));
    if(!reduced){reverseAcMotion?.(now);breathingLeafMotion?.(now);snowCloudMotion?.(now,dark);}
  }};
}
