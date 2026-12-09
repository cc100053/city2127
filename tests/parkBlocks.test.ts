// Road audit 2 park blocks (src/parkBlocks.ts and its three plans): every block of every group builds without throwing (an empty bed list
// once threw inside the build and stopped the scene's later planting, while captures still came out at 60 fps), each lands in its own
// group, and the east bay park's blocks on the Q02-C lot go to the group that fades with the fusion plant.
import assert from './assert.ts';
import * as T from 'three';
import { EAST_BAY_PARK_CELLS } from '../src/groundMask.ts';
import { eastBayPark } from '../src/eastBayPark.ts';
import { INLAND_PARK_CELLS, inlandParks } from '../src/inlandParks.ts';
import { WHEEL_PARK_CELLS, wheelParks } from '../src/wheelParks.ts';
import { backdropParks, designedParkCells } from '../src/backdropParks.ts';

const ground = new T.Group();
const east = eastBayPark(ground), inland = inlandParks(ground), wheel = wheelParks(ground), shore = backdropParks(ground).root;
assert.equal(east.root.children.length + east.vacant.children.length, EAST_BAY_PARK_CELLS.length, 'one group per east bay block');
assert.ok(east.vacant.children.length > 0 && east.root.children.length > 0, 'blocks on the Q02-C lot fade with it, the rest stay');
assert.equal(inland.children.length, INLAND_PARK_CELLS.length, 'one group per inland block');
assert.equal(wheel.children.length, WHEEL_PARK_CELLS.length, 'one group per wheel block');
assert.equal(shore.children.length, designedParkCells.length, 'one group per shore block west of the district');
for (const g of [...east.root.children, ...east.vacant.children, ...inland.children, ...wheel.children, ...shore.children]) assert.ok(g.children.length > 1, `${g.name} has its paving and more`);
const cells = [...EAST_BAY_PARK_CELLS, ...INLAND_PARK_CELLS, ...WHEEL_PARK_CELLS, ...designedParkCells].map(c => c.join());
assert.equal(new Set(cells).size, cells.length, 'no block is laid twice');
console.log('park blocks: ok');
