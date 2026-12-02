import { BoxGeometry, CylinderGeometry, Group, Mesh, type Object3D } from 'three';
import { bake, stone, trim } from './cityRig.ts';
import { LOTS } from './layout.ts';
import { addCityModel } from './modelAssets.ts';
import { westHomesFrontage } from './streetKit.ts';
import { NEW_LOT_IDS, NEW_LOT_MODELS, NEW_LOT_OPTIONS, NEW_LOT_QUESTIONS, STORM_PIER } from './newRotationLots.ts';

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

export function prepareStormPier(scene: Object3D) {
  const lot = LOTS['storm-island'];
  const pier = new Group();
  pier.name = STORM_PIER;
  pier.visible = false;
  deck(pier, STORM_PIER_JOINT, PIER_LEVEL, STORM_PIER_LANDING, .06, lot.z);
  for (let x = STORM_PIER_JOINT + 9; x < STORM_PIER_LANDING; x += 17) {
    const pile = new Mesh(new CylinderGeometry(.42, .52, 3, 10), stone);
    pile.position.set(x, -1.46, lot.z);
    pier.add(pile);
  }
  pier.add(...bake(pier));
  scene.add(pier);
  return pier;
}

/** Open-water rims extend the A/C island edges down to the bay. B already has a solid high-tide quay. */
function stormIsland(option: typeof NEW_LOT_OPTIONS[number], parent: Object3D) {
  const edge = { A: { radius: 135, height: .1 }, B: { radius: 115, height: .9 }, C: { radius: 140, height: .14 } }[option];
  const lot = LOTS['storm-island'];
  deck(parent, lot.x + edge.radius - .15, edge.height, STORM_PIER_JOINT + .02, PIER_LEVEL, lot.z);
  if (option === 'B') return;
  const rim = new Mesh(new CylinderGeometry(edge.radius, edge.radius, 1.45, 160, 1, true), stone);
  rim.position.set(lot.x, edge.height - .73, lot.z);
  parent.add(rim);
}

export async function loadRotationLotModel(scene: Object3D, question: typeof NEW_LOT_QUESTIONS[number], option: typeof NEW_LOT_OPTIONS[number]) {
  const model = NEW_LOT_MODELS[question][option];
  const lot = LOTS[NEW_LOT_IDS[question]];
  const root = new Group();
  root.visible = false;
  const yaw = question === 'Q08' ? Math.PI : Math.PI / 2;
  const placed = await addCityModel(root, model.url, [lot.x, model.y, lot.z], yaw);
  if (question === 'Q06') {
    // B's high-tide basin opens to the bay. Use the city water across both surfaces.
    if (option === 'B') placed.getObjectByName('WATER')?.removeFromParent();
    stormIsland(option, root);
  }
  // Preserve glass and clouds as sortable surfaces. Only opaque meshes are batched into shared finishes.
  placed.traverse(object => {
    if (!(object instanceof Mesh) || Array.isArray(object.material) || !object.material.transparent) return;
    object.material.depthWrite = false;
    object.castShadow = false;
    object.renderOrder = 2;
  });
  root.add(...bake(root, mesh => !Array.isArray(mesh.material) && !mesh.material.transparent));
  if (question === 'Q04') root.add(westHomesFrontage(option));
  root.name = model.id;
  scene.add(root);
  return root;
}

/** Start with the three shown models, then warm the other alternatives for later live swaps. An incomplete root is never published. */
export async function loadRotationLotModels(scene: Object3D, shown: Readonly<Record<string, string>>) {
  prepareStormPier(scene);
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
