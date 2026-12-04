import { BoxGeometry, CylinderGeometry, Group, Mesh, type Object3D } from 'three';
import { bake, stone, trim } from './cityRig.ts';
import { LOTS, Q01_QUAY } from './layout.ts';
import { addCityModel } from './modelAssets.ts';
import { westHomesFrontage } from './streetKit.ts';
import { newLotId, NEW_LOT_MODELS, NEW_LOT_OPTIONS, NEW_LOT_QUESTIONS, STORM_PIER, type NewLotQuestion, type NewLotOption } from './newRotationLots.ts';
import { Q06_A, Q06_B, q06ApproachA, q06ApproachB, q06AssetParts, q06LiftMotion } from './q06ShoreSite.ts';
import { addRotationMotion, movingMeshes, startRotationMotion } from './rotationMotion.ts';
import { q04cResidents, q06cIsland, q08bForecourt } from './siteSurrounds.ts';
import { addLotSurroundings } from './lotSurroundings.ts';
import { q01Quay, q01StationParts, q01Train, q01Walkers } from './q01Station.ts';

/** Q08-B's fan forecourt opens towards the headline camera (north-east of the lot), world bearing in x–z. */
const Q08B_FORECOURT_BEARING = -1.03;
export const STORM_PIER_LANDING = -515;
export const STORM_PIER_JOINT = -610;
const PIER_LEVEL = .22;

/** Fixed 6 m boardwalk with a short variant-dependent ramp at its island end. */
function deck(parent: Object3D, x0: number, y0: number, x1: number, y1: number, z: number) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const span = new Group();
  span.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  span.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  const slab = new Mesh(new BoxGeometry(length, .4, 6), stone);
  slab.position.y = -.2;
  span.add(slab);
  for (const side of [-2.9, 2.9]) {
    const rail = new Mesh(new BoxGeometry(length, .1, .12), trim);
    rail.position.set(0, .96, side);
    span.add(rail);
    const bays = Math.ceil(length / 6);
    for (let i = 0; i <= bays; i++) {
      const post = new Mesh(new BoxGeometry(.12, .96, .12), trim);
      post.position.set(length * (i / bays - .5), .48, side);
      span.add(post);
    }
  }
  parent.add(span);
}

function attachStormPier(parent: Object3D) {
  const lot = LOTS['storm-island'];
  const pier = new Group();
  pier.name = STORM_PIER;
  deck(pier, STORM_PIER_JOINT, PIER_LEVEL, STORM_PIER_LANDING, .06, lot.z);
  for (let x = STORM_PIER_JOINT + 9; x < STORM_PIER_LANDING; x += 17) {
    const pile = new Mesh(new CylinderGeometry(.42, .52, 3, 10), stone);
    pile.position.set(x, -1.46, lot.z);
    pier.add(pile);
  }
  pier.add(...bake(pier));
  parent.add(pier);
}

/** The original island edge and shore boardwalk publish as one root with C. */
function stormIsland(option: 'A' | 'C', parent: Object3D) {
  const edge = option === 'C' ? { radius: 140, height: .14 } : { radius: 135, height: .1 };
  const lot = LOTS['storm-island'];
  deck(parent, lot.x + edge.radius - .15, edge.height, STORM_PIER_JOINT + .02, PIER_LEVEL, lot.z);
  attachStormPier(parent);
  const rim = new Mesh(new CylinderGeometry(edge.radius, edge.radius, 1.45, 160, 1, true), stone);
  rim.position.set(lot.x, edge.height - .73, lot.z);
  parent.add(rim);
}

export function loadOriginalStormShelter(scene: Object3D) {
  return loadModel(scene, 'Q06', 'A', false, true);
}

export function loadRotationLotModel(scene: Object3D, question: NewLotQuestion, option: NewLotOption, liftAtTop = true) {
  return loadModel(scene, question, option, liftAtTop, false);
}

/** Q06-C island grove (phase 3, 2026-12-03): the GLB's 34 lawn trees left the 290 m island reading as bare grass from the
 *  headline shot. Clones of its own three tree types fill the outer lawn (r 104–134 m) in loose clumps, clear of the four cross
 *  paths and the shore pier, so the station stands in a planted park. Seeded, so every load is identical. */
function islandGrove(model: Object3D) {
  const kinds = ['TREE_01', 'TREE_02', 'TREE_03'].map(name => model.getObjectByName(name)).filter(Boolean) as Object3D[];
  if (!kinds.length) return;
  const rand = (k: number) => { const v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  let k = 0;
  for (const radius of [106, 115, 124, 133]) {
    const count = Math.floor(2 * Math.PI * radius / 7.5);
    for (let i = 0; i < count; i++, k++) {
      const a = (i + rand(k) * .6) / count * Math.PI * 2, r = radius + (rand(k + 1) - .5) * 5;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // Clumps with glades between them; keep 10 m either side of the cross paths.
      if (Math.abs(x) < 10 || Math.abs(z) < 10 || Math.sin(a * 7 + radius) > .55 || rand(k + 2) < .18) continue;
      const tree = kinds[k % kinds.length].clone();
      tree.position.set(x, .04, z);
      tree.rotation.y = rand(k + 3) * Math.PI * 2;
      tree.scale.setScalar(.9 + rand(k + 4) * .55);
      model.add(tree);
    }
  }
}

async function loadModel(scene: Object3D, question: NewLotQuestion, option: NewLotOption, liftAtTop: boolean, originalShelter: boolean) {
  const model = NEW_LOT_MODELS[question][option];
  const lot = LOTS[originalShelter ? 'storm-island' : newLotId(question, option)];
  const root = new Group();
  root.visible = false;
  const onLand = question === 'Q06' && option === 'A' && !originalShelter;
  const afloat = question === 'Q06' && option === 'B';
  const yaw = question === 'Q08' || onLand ? Math.PI : Math.PI / 2;
  const station = question === 'Q01';
  const placed = await addCityModel(root, model.url, onLand ? Q06_A.center : afloat ? Q06_B.center : station ? [Q01_QUAY.x, model.y, Q01_QUAY.z] :
    [lot.x, originalShelter ? .1 : model.y, lot.z], yaw);
  if (station) q01StationParts(placed, option);
  if (station && option === 'C') await q01Train(placed);
  if (onLand) q06AssetParts(placed, 'a');
  if (afloat) q06AssetParts(placed, 'b');
  if (question === 'Q06' && option === 'C' && !originalShelter) islandGrove(placed);
  // Preserve glass and clouds as sortable surfaces. Only opaque meshes are batched into shared finishes.
  placed.traverse(object => {
    if (!(object instanceof Mesh) || Array.isArray(object.material) || !object.material.transparent) return;
    object.material.depthWrite = false;
    object.castShadow = false;
    object.renderOrder = 2;
  });
  // Moving parts (src/rotationMotion.ts) stay separate meshes; the original storm shelter stays still.
  const moving = originalShelter ? new Set() : movingMeshes(model.id, placed);
  if (!originalShelter) startRotationMotion(model.id, placed, root);
  placed.add(...bake(placed, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent && !moving.has(mesh)));
  if (onLand) q06ApproachA(root);
  if (afloat) addRotationMotion(root, q06LiftMotion(q06ApproachB(root, liftAtTop)));
  if (originalShelter || question === 'Q06' && option === 'C') stormIsland(originalShelter ? 'A' : 'C', root);
  if (question === 'Q04') root.add(westHomesFrontage(option));
  if (station) { root.add(q01Quay(option)); addRotationMotion(root, q01Walkers(root, option)); }
  // Q04-C's residents walk its open floors (after the bake, which would merge their instanced figures).
  if (question === 'Q04' && option === 'C') addRotationMotion(root, q04cResidents(placed));
  // Phase 3 R2 surroundings that belong to one option: the island park's lamps, shelters and sea wall (C), the bank's forecourt (B).
  placed.updateMatrixWorld(true);
  if (question === 'Q06' && option === 'C' && !originalShelter) placed.add(q06cIsland(placed));
  if (question === 'Q08' && option === 'B') root.add(q08bForecourt(placed, Q08B_FORECOURT_BEARING));
  // Owner-picked surroundings (2026-12-03; src/lotSurroundings.ts) show and hide with the model.
  addLotSurroundings(root, model.id);
  root.name = model.id;
  scene.add(root);
  return root;
}

/** Start with the three shown models, then warm the other alternatives for later live swaps. An incomplete root is never published. */
export async function loadRotationLotModels(scene: Object3D, shown: Readonly<Record<string, string>>) {
  const entries = NEW_LOT_QUESTIONS.flatMap(question => NEW_LOT_OPTIONS.map(option => ({ question, option })));
  const load = async ({ question, option }: typeof entries[number]) => {
    try {
      await loadRotationLotModel(scene, question, option);
    } catch (error) {
      console.error(`${NEW_LOT_MODELS[question][option].id} could not load`, error);
    }
  };
  await Promise.all(entries.filter(({ question, option }) => shown[question] === option).map(load));
  await Promise.all(entries.filter(({ question, option }) => shown[question] !== option).map(load));
}
