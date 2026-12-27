import assert from './assert.ts';
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { createLotClearing } from '../src/lotClearing.ts';

const material = new MeshBasicMaterial();
const row = (name: string, parent: Group, xs: number[]) => {
  const mesh = new InstancedMesh(new BoxGeometry(1, 6, 1), material, xs.length);
  xs.forEach((x, i) => mesh.setMatrixAt(i, new Matrix4().makeTranslation(x, 0, 0)));
  mesh.name = name; parent.add(mesh);
  return mesh;
};
const group = (name: string, parent: Group) => { const g = new Group(); g.name = name; parent.add(g); return g; };
const box = (name: string, parent: Group, x: number, height: number, width = 4) => {
  const mesh = new Mesh(new BoxGeometry(width, height, 4), material);
  mesh.position.set(x, height / 2, 0); mesh.name = name; parent.add(mesh);
  return mesh;
};
const standing = (mesh: InstancedMesh) => Array.from({ length: mesh.count }, (_, i) => { const m = new Matrix4(); mesh.getMatrixAt(i, m); return new Vector3().setFromMatrixScale(m).y > 0; });

const root = new Group(), city = group('z27-city-core', root), movers = group('z27-movers-cars', root);
const trees = row('z27-city-core-trees-redwood', group('z27-city-core-trees', city), [0, 9.6, 10.4, 40]);
const poles = row('', group('z27-city-core-lamps', city), [3, 30]), pools = row('z27-city-core-pools', city, [3, 30]);
const cars = row('z27-cars', movers, [0, 9.6]);
const tower = box('Z27_A_blocks_1', city, 12, 60, 8); // its near corner reaches into the circle
const lot = group('LOT27_Q07', city), wall = box('LOT27_Q07_1', lot, 2, 5), floor = box('LOT27_Q07_2', lot, 6, .4, 12), other = box('LOT27_Q08', city, 60, 5);
root.updateMatrixWorld(true);

const clearing = createLotClearing();
clearing.add(root);
const before = [trees, poles, pools, cars].map(mesh => [...mesh.instanceMatrix.array]), reach = trees.boundingSphere!.radius;
clearing.set([[0, 0, 10]]);
assert.deepEqual(standing(trees), [false, false, true, true], 'a tree goes or stays whole, by where its foot is');
assert.deepEqual([standing(poles), standing(pools)], [[false, true], [false, true]], 'a lamp goes with its pool of light');
assert.deepEqual(standing(cars), [true, true], 'cars stay whole');
assert.ok(tower.visible && tower.material === material, 'a tower on the edge of the circle stays whole');
assert.ok(!wall.visible && floor.visible && other.visible, "the lot's own building goes, its ground and other lots stay");
assert.equal(trees.boundingSphere!.radius, reach, 'the culling bounds keep every tree');
// A root that loads while a hologram already stands is cleared too.
const late = new Group(), lateTrees = row('z27-city-mid-trees-fan', group('z27-city-mid-trees', late), [1, 50]);
late.updateMatrixWorld(true); clearing.add(late);
assert.deepEqual(standing(lateTrees), [false, true]);
clearing.set([]);
assert.deepEqual([trees, poles, pools, cars].map(mesh => [...mesh.instanceMatrix.array]), before, 'every instance back where it was');
assert.ok(wall.visible && standing(lateTrees).every(Boolean));
console.log('lotClearing: ok');
