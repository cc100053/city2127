import { BoxGeometry, CylinderGeometry, Group, Mesh, Vector3, type Object3D } from 'three';
import { bake, stone, trim } from './cityRig.ts';
import { AUTHORED_LOTS as LOTS, LOTS as WORLD_LOTS, Q01_QUAY } from './layout.ts';
import { authoredPoint, moveToLot, Q06C_SCALE, type LotKey } from './lotPlacement.ts';
import { addCityModel } from './modelAssets.ts';
import { newLotId, NEW_LOT_MODELS, NEW_LOT_OPTIONS, NEW_LOT_QUESTIONS, STORM_PIER, type NewLotQuestion, type NewLotOption } from './newRotationLots.ts';
import { Q06_A, Q06_B, Q06_B_PIVOT, q06ApproachA, q06ApproachB, q06AssetParts, q06LiftMotion } from './q06ShoreSite.ts';
import { addRotationMotion, movingMeshes, startRotationMotion } from './rotationMotion.ts';
import { q04cResidents, q06bResidents, q06cIsland } from './siteSurrounds.ts';
import { q04aPlan, q04aTerraces } from './q04aTerraces.ts';
import { q08aOneStone, q08aPlaza, q08aWalks } from './q08aWalks.ts';
import { q08bYard } from './q08bYard.ts';
import { q08cPlots } from './q08cPlots.ts';
import { addLotSurroundings, q04bSquare } from './lotSurroundings.ts';
import { q04bGardens, q04cTable, q04Ground } from './q04Courts.ts';
import { q06aReadyGround } from './q06aGround.ts';
import { q06bWalk } from './q06bWalk.ts';
import { q06cSpiral } from './q06cSpiral.ts';
import { terraceLife } from './terraceLife.ts';
import { q01aHarbour } from './q01aHarbour.ts';
import { q01bLanding } from './q01bLanding.ts';
import { q01cLine } from './q01cLine.ts';
import { q01StationParts, q01Train } from './q01Station.ts';

export const STORM_PIER_LANDING = -515;
export const STORM_PIER_JOINT = -610;
const PIER_LEVEL = .22;

/** Fixed 6 m boardwalk with a short variant-dependent ramp at its island end. */
function deck(parent: Object3D, x0: number, y0: number, x1: number, y1: number, z: number, rails = true) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const span = new Group();
  span.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
  span.rotation.z = Math.atan2(y1 - y0, x1 - x0);
  const slab = new Mesh(new BoxGeometry(length, .4, 6), stone);
  slab.position.y = -.2;
  span.add(slab);
  if (rails) for (const side of [-2.9, 2.9]) {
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

/** Q06-C in the pivot hero (rex 2026-12-04): at full size the 290 m park island and its 126 m vortex fill the new foreground bay and hide
 *  the shore city behind them, so the whole station is shown at `scale` (island r 77 m, vortex top 69 m, below the shore line from the
 *  hero) on its new site (src/lotPlacement.ts q06c). The island's human-scale park props (q06cIsland) stay out at this scale; the pier
 *  is Q06C_PIER. Pending rex's call on the size. */
export const Q06C_COMPACT: { readonly scale: number; readonly radius: number } = { scale: Q06C_SCALE, radius: 140 * Q06C_SCALE };
const RIM_LEVEL = .14;
/** The Q06-C pier, world [x, y, z] (surroundings-27, 2026-12-09): it carries on the island's south-east path, turns at a round landing and meets the
 *  shore walk square on, level with the walk's raised kerb and then 1:12.5 down to the paving. The straight pier it replaces ran into the
 *  Q02-A island, crossed that island's own walk and ended in the trees, 40 cm over the ground. */
export const Q06C_PIER = (() => {
  const { x, z } = WORLD_LOTS['storm-island'], at = (r: number, y: number) => [x + r * Math.cos(Math.PI / 6), y, z + r / 2] as const;
  const turn = at(127, PIER_LEVEL);
  return { rim: at(Q06C_COMPACT.radius - .4, RIM_LEVEL), turn, kerb: [turn[0], .12, -175.7], foot: [turn[0], -.045, -173.6], landing: 5 } as const;
})();
function compactPier(parent: Object3D) {
  const pier = new Group(); pier.name = STORM_PIER;
  const own = ([x, y, z]: readonly [number, number, number]) => { const [ax, az] = authoredPoint('q06c', x, z); return new Vector3(ax, y, az); };
  const leg = (a: Vector3, b: Vector3, rails = true) => {
    const g = new Group(), length = Math.hypot(b.x - a.x, b.z - a.z);
    g.position.set(a.x, 0, a.z); g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); pier.add(g);
    deck(g, 0, a.y, length, b.y, 0, rails); return { g, length };
  };
  const rim = own(Q06C_PIER.rim), turn = own(Q06C_PIER.turn), kerb = own(Q06C_PIER.kerb), foot = own(Q06C_PIER.foot), R = Q06C_PIER.landing;
  const towards = (p: Vector3) => new Vector3(p.x - turn.x, 0, p.z - turn.z).normalize();
  const edge = (p: Vector3) => turn.clone().addScaledVector(towards(p), R - .9);
  for (const [a, b] of [[rim, edge(rim)], [edge(kerb), kerb]]) {
    const { g, length } = leg(a, b);
    for (let x = 12; x < length - 12; x += 17) { const pile = new Mesh(new CylinderGeometry(.42, .52, 3, 10), stone); pile.position.set(x, -1.6, 0); g.add(pile); }
  }
  leg(kerb, foot, false);
  const round = new Mesh(new CylinderGeometry(R, R, .4, 48), stone); round.position.set(turn.x, turn.y - .197, turn.z); pier.add(round);
  const pile = new Mesh(new CylinderGeometry(1.1, 1.3, 3, 16), stone); pile.position.set(turn.x, -1.6, turn.z); pier.add(pile);
  // Railing round the landing, open where the two legs arrive.
  const open = [rim, kerb].map(towards), post = new BoxGeometry(.12, .96, .12), steps = 48;
  const railed = (a: number) => open.every(d => Math.cos(a) * d.x + Math.sin(a) * d.z < Math.cos(Math.asin(2.9 / (R - .1))));
  for (let i = 0; i < steps; i++) {
    const a = (i + .5) / steps * Math.PI * 2; if (!railed(a)) continue;
    const px = turn.x + Math.cos(a) * (R - .1), pz = turn.z + Math.sin(a) * (R - .1);
    const rail = new Mesh(new BoxGeometry(.12, .1, (R - .1) * Math.PI * 2 / steps + .04), trim); rail.position.set(px, turn.y + .96, pz); rail.rotation.y = -a; pier.add(rail);
    if (i % 4 === 0) { const p = new Mesh(post, trim); p.position.set(px, turn.y + .48, pz); p.rotation.y = -a; pier.add(p); }
  }
  pier.add(...bake(pier));
  parent.add(pier);
}

function attachStormPier(parent: Object3D, joint = STORM_PIER_JOINT, landing = STORM_PIER_LANDING) {
  const lot = LOTS['storm-island'];
  const pier = new Group();
  pier.name = STORM_PIER;
  deck(pier, joint, PIER_LEVEL, landing, .06, lot.z);
  for (let x = joint + 9; x < landing; x += 17) {
    const pile = new Mesh(new CylinderGeometry(.42, .52, 3, 10), stone);
    pile.position.set(x, -1.46, lot.z);
    pier.add(pile);
  }
  pier.add(...bake(pier));
  parent.add(pier);
}

/** The original island edge and shore boardwalk publish as one root with C. */
function stormIsland(option: 'A' | 'C', parent: Object3D) {
  const edge = option === 'C' ? { radius: Q06C_COMPACT.radius, height: RIM_LEVEL } : { radius: 135, height: .1 };
  const lot = LOTS['storm-island'];
  if (option === 'C') compactPier(parent);
  else {
    deck(parent, lot.x + edge.radius - .15, edge.height, STORM_PIER_JOINT + .02, PIER_LEVEL, lot.z);
    attachStormPier(parent, STORM_PIER_JOINT, STORM_PIER_LANDING);
  }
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

/** The pivot move each rotation model's lot follows. */
const PIVOT_MOVES: Record<NewLotQuestion, Record<NewLotOption, LotKey | undefined>> = {
  Q01: { A: 'q01', B: 'q01', C: 'q01' }, Q04: { A: 'q04', B: 'q04', C: 'q04' },
  Q06: { A: 'q06a', B: 'q06b', C: 'q06c' }, Q08: { A: 'q08', B: 'q08', C: 'q08' },
};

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
  if (question === 'Q06' && option === 'C' && !originalShelter) { if (Q06C_COMPACT.scale === 1) islandGrove(placed); placed.scale.setScalar(Q06C_COMPACT.scale); }
  // The bank's plaza sheet, its planters and their trees gave way to its forecourt (src/q08bYard.ts); removed, as the bake takes every opaque mesh.
  if (question === 'Q08' && option === 'B') for (const name of ['PLAZA', 'TREE']) placed.getObjectByName(name)?.removeFromParent();
  // So did the hill's lawn disc, its stub paths and their trees (src/q08cPlots.ts).
  if (question === 'Q08' && option === 'C') { const old: Object3D[] = []; placed.traverse(o => { if (o.name.startsWith('HILL_PLAZA')) old.push(o); }); for (const o of old) o.removeFromParent(); }
  // The vortex island's scattered lawn trees give way to the spiral (src/q06cSpiral.ts).
  if (question === 'Q06' && option === 'C' && !originalShelter && Q06C_COMPACT.scale < 1) { const old: Object3D[] = []; placed.traverse(o => { if (/^TREE_\d+/.test(o.name)) old.push(o); }); for (const o of old) o.removeFromParent(); }
  // The shared floors' own plaza sheet lay 28 cm under the block at the pivot site, its benches and beds half buried; one table takes its place (src/q04Courts.ts).
  if (question === 'Q04' && option === 'C') { const old: Object3D[] = []; placed.traverse(o => { if (/^PLAZA_(GROUND|TREE)/.test(o.name)) old.push(o); }); for (const o of old) o.removeFromParent(); }
  if (question === 'Q08' && option === 'A') q08aPlaza(placed);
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
  terraceLife(placed, model.id, root); // living-city CU-2: residents on the sky village's and spiral hill's terraces (spots in the root's frame)
  if (onLand) q06ApproachA(root);
  // Its planted walk led from the authored Q04 platform; the pivot sets the refuge right beside the moved houses, so the walk stays behind.
  // The gate at its end goes too: it would stand across a footway and lead only to the track's railing.
  if (onLand && PIVOT_MOVES.Q06.A) for (const name of ['q06-a-streetscape', 'q06-a-portal']) root.getObjectByName(name)?.removeFromParent();
  if (afloat) {
    const site = PIVOT_MOVES.Q06.B ? Q06_B_PIVOT : Q06_B;
    addRotationMotion(root, q06LiftMotion(q06ApproachB(root, liftAtTop, site), site));
  }
  if (originalShelter || question === 'Q06' && option === 'C') stormIsland(originalShelter ? 'A' : 'C', root);
  // The B village's residents' square (rex 2026-12-05); its gardens go on after the move (src/q04Courts.ts).
  if (question === 'Q04' && option === 'B' && PIVOT_MOVES.Q04.B) root.add(q04bSquare(lot.x, lot.z, q04Ground));
  if (station && option === 'A') root.add(q01aHarbour(placed));
  if (station && option === 'C') root.add(q01cLine());
  if (station && option === 'B') root.add(q01bLanding(placed));
  // Q04-C's residents walk its open floors (after the bake, which would merge their instanced figures).
  if (question === 'Q04' && option === 'C') addRotationMotion(root, q04cResidents(placed));
  // Q06-B: life goes on aboard the float (rex 2026-12-11), on its FLOAT node so the tide lifts them with it.
  if (afloat) { const life = q06bResidents(placed); if (life) addRotationMotion(root, life); }
  // Phase 3 R2 surroundings that belong to one option: the island park's lamps, shelters and sea wall (C), the bank's forecourt (B).
  placed.updateMatrixWorld(true);
  // The island's human-scale park props (q06cIsland) stay hidden at the compact scale (rex 2026-12-05: keep them hidden).
  if (question === 'Q06' && option === 'C' && !originalShelter && Q06C_COMPACT.scale === 1) placed.add(q06cIsland(placed));
  if (question === 'Q08') root.add(option === 'A' ? q08aWalks() : option === 'B' ? q08bYard() : q08cPlots());
  // 2027→2127 pivot: the whole lot, built where it was authored, moves as one body to its new site (src/lotPlacement.ts).
  const move = originalShelter ? undefined : PIVOT_MOVES[question][option];
  if (move) moveToLot(root, move);
  // Owner-picked surroundings (2026-12-03; src/lotSurroundings.ts) show and hide with the model; baked in world metres where the lot
  // stands now (Q04-A, Q08-A re-baked at their pivot sites), so they go on after the move.
  const terraces = question === 'Q04' && option === 'A';
  addLotSurroundings(root, model.id, terraces ? q04aPlan : undefined);
  if (question === 'Q04' && option === 'B') root.add(q04bGardens(root));
  if (question === 'Q04' && option === 'C') root.add(q04cTable(root));
  if (onLand && PIVOT_MOVES.Q06.A) root.add(q06aReadyGround(root));
  if (afloat && PIVOT_MOVES.Q06.B) root.add(q06bWalk(root));
  if (question === 'Q06' && option === 'C' && Q06C_COMPACT.scale < 1) root.add(q06cSpiral(root));
  if (terraces) { const ground = q04aTerraces(); root.updateWorldMatrix(true, false); ground.applyMatrix4(root.matrixWorld.clone().invert()); root.add(ground); }
  if (question === 'Q08' && option === 'A') q08aOneStone(root);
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
