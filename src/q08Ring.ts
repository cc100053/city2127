// What the three Q08 surroundings share: the ring street they all reach (siteSurrounds `q08Streets`), in the GLBs' own frame. Origin the lot
// centre, +z the front, bearings a = atan2(z, x), heights over the model's floor. Measured at the pivot site (surroundings-27).
import * as T from 'three';
import { drapedPolygon, skirt, type P2 } from './drapedGround.ts';
import { AUTHORED_LOTS as LOTS } from './layout.ts';

/** World heights: the ring's lawn, its carriageway, the top of its inner kerb. */
export const RING_LAWN = .11, RING_ROAD = .14, RING_KERB = .35;
/** Inner kerb radius (Q08_STREET ring 101, half 4.2). */
export const RING_EDGE = 96.6;
/** Crossings over the ring street: the lot axes, and one beside the shuttle stop (on the outer kerb at bearing 3π/4). */
export const RING_CROSSINGS = [0, Math.PI / 2, Math.PI, -Math.PI / 2, Math.PI * .75 - .13] as const;
export const polar = (r: number, a: number): [number, number] => [Math.cos(a) * r, Math.sin(a) * r];

/** Stripes over the carriageway and cycle lane at every crossing, and a dropped kerb at the bearings in `drops`. */
export function ringCrossings(kit: T.Object3D, floor: number, white: T.Material, paving: T.Material, wall: T.Material, drops: readonly number[] = RING_CROSSINGS) {
  const ROAD = RING_ROAD - floor, KERB = RING_KERB - floor;
  for (const a of RING_CROSSINGS) {
    const at = (r: number, t: number): P2 => [Math.cos(a) * r - Math.sin(a) * t, Math.sin(a) * r + Math.cos(a) * t];
    for (let r = 98.4; r < 105; r += 1.05) kit.add(new T.Mesh(drapedPolygon([at(r, -2), at(r + .55, -2), at(r + .55, 2), at(r, 2)], () => ROAD + .035, 0, 5), white));
    if (!drops.includes(a)) continue;
    const ramp = [at(96.2, -2), at(98.1, -2), at(98.1, 2), at(96.2, 2)], h = (x: number, z: number) => KERB + .015 + (ROAD + .02 - KERB - .015) * Math.min(1, Math.max(0, (x * Math.cos(a) + z * Math.sin(a) - 96.8) / 1.3));
    kit.add(new T.Mesh(drapedPolygon(ramp, h, 0, .5), paving), new T.Mesh(skirt(ramp, h, ROAD - .1, true), wall));
  }
}
/** Sets a surrounding built in the GLB's frame onto the authored lot; `moveToLot` then moves both. */
export function onSouthLot(root: T.Object3D, floor: number) { root.position.set(LOTS['south-cycle'].x, floor, LOTS['south-cycle'].z); root.rotation.y = Math.PI; return root; }
