// Road audit (A1) checks on hand-made geometry: each check fires on its own defect and stays quiet on a clean join.
import assert from './assert.ts';
import { footprintChecks, groundChecks, index, joinChecks, markingChecks, TOL, type Mesh } from '../scripts/roadAuditCore.ts';

/** Flat quad x0..x1 × z0..z1 at height y, two triangles. */
const quad = (x0: number, x1: number, z0: number, z1: number, y = 0) => [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1];
const mesh = (name: string, kind: Mesh['kind'], tris: number[], offset = -4): Mesh => ({ name, material: kind === 'surface' ? 'road' : kind === 'ground' ? 'landscape' : '', offset, kind, tris });
const checks = (meshes: Mesh[]) => { const s = index(meshes); return [...joinChecks(s), ...groundChecks(s), ...markingChecks(s)].map(f => f.check); };
const ground = mesh('terrain', 'ground', quad(-100, 100, -100, 100, 0), 0);

// A clean butt join: nothing.
assert.deepEqual(checks([ground, mesh('a', 'surface', quad(0, 20, 0, 8, .02)), mesh('b', 'surface', quad(20, 40, 0, 8, .02))]), []);
// A 0.3 m gap, a 0.2 m step, an overlap at one height (z-fight) and the same overlap at another polygon offset.
assert.deepEqual(checks([ground, mesh('a', 'surface', quad(0, 20, 0, 8, .02)), mesh('b', 'surface', quad(20.3, 40, 0, 8, .02))]), ['join-gap']);
assert.deepEqual(checks([ground, mesh('a', 'surface', quad(0, 20, 0, 8, .02)), mesh('b', 'surface', quad(20, 40, 0, 8, .22))]), ['join-step']);
assert.deepEqual(checks([ground, mesh('a', 'surface', quad(0, 20, 0, 8, .02)), mesh('b', 'surface', quad(15, 40, 0, 8, .02))]), ['join-overlap', 'zfight']);
assert.deepEqual(checks([ground, mesh('a', 'surface', quad(0, 20, 0, 8, .02)), mesh('b', 'surface', quad(15, 40, 0, 8, .02), -1)]), ['join-overlap', 'coplanar-layered']);
// Floating and sunk against the terrain.
assert.deepEqual(checks([ground, mesh('a', 'surface', quad(0, 20, 0, 8, TOL.float + .2))]), ['float']);
assert.deepEqual(checks([ground, mesh('a', 'surface', quad(0, 20, 0, 8, -.1))]), ['sunk']);
// A 0.2 m line along a 40 m road: running end to end is fine; stopping at x 15 is a stop; a 0.3 m sideways shift after a break is a jump.
const road = mesh('road', 'surface', quad(0, 40, 0, 8, .02)), line = (x0: number, x1: number, z = 4) => quad(x0, x1, z - .1, z + .1, .03);
assert.deepEqual(checks([ground, road, mesh('seams', 'marking', line(0, 40))]), []);
assert.deepEqual(checks([ground, road, mesh('seams', 'marking', line(0, 15))]), ['marking-stop']);
assert.deepEqual(checks([ground, road, mesh('seams', 'marking', [...line(0, 15), ...line(16, 40, 4.3)])]), ['marking-jump']);
// A road reaching into a lot (the 1 m lattice counts its edge points: 11 × 9).
const s = index([road]);
assert.deepEqual(footprintChecks(s, [{ id: 'lot', inside: (x, z) => x >= 30 && z >= 0 && z <= 8 }]).map(f => [f.check, f.value]), [['footprint', '≈99 m² inside the lot']]);
console.log('road audit checks PASS');
