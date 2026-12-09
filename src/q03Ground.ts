// The ground round the three Q03 houses (surroundings-27 Phase B, 2026-12-09), in the house's plan metres: x along the front, y towards the house
// (front -y); world = (-104 - x, 81 + y), the model's own frame = (x, height, -y). The loop lane's rise (src/laneApron.ts) meets the block's
// paving a metre or two out; further out the paving itself is the ground, and people and props stand on that.
import { APRON_SLOPE, APRON_UNDER, BLOCK_Y } from './laneApron.ts';

export const Q03_LANE = .034;
/** The front straight's two edges. */
export const Q03_FRONT = { out: -15.6, in: -9.4 } as const;
// Terrain (cm below 0), x -48..48 by y -64..36 every 4 m, sampled once from the terrain mesh. Sample again if the terrain changes.
const TERRAIN: readonly (readonly number[])[] = [
  [0, 0, 0, 0, 0, 0, 0, -1, -1, -1, -1, -1, -2, -2, -2, -2, -3, -3, -3, -3, -4, -4, -4, -4, -5],
  [0, 0, 0, 0, 0, 1, 1, 0, 0, 0, -1, -1, -1, -1, -1, -1, -1, -1, -2, -2, -3, -3, -3, -3, -4],
  [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, -1, -1, -1, -1, 0, 0, 0, 0, -1, -1, -2, -2, -2, -3],
  [0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 1, 0, -1, -1, 0, 0, 1, 2, 1, 1, 0, -1, -1, -2, -2],
  [0, 0, 0, 0, 1, 1, 2, 3, 3, 3, 2, 1, 0, 0, 0, 1, 2, 2, 3, 2, 1, 1, 0, -1, -1],
  [0, 0, 0, 0, 1, 1, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 4, 3, 2, 1, 1, 0],
  [4, 4, 4, 4, 3, 2, 3, 4, 5, 4, 3, 3, 2, 1, 1, 1, 2, 3, 4, 4, 3, 2, 2, 1, 0],
  [6, 8, 8, 8, 7, 5, 4, 5, 6, 6, 4, 3, 3, 2, 2, 2, 2, 3, 4, 4, 3, 3, 2, 1, 0],
  [6, 10, 12, 12, 11, 9, 7, 6, 7, 7, 6, 4, 3, 3, 2, 3, 3, 3, 4, 4, 3, 3, 2, 1, 1],
  [6, 10, 14, 16, 15, 13, 11, 9, 8, 8, 7, 5, 4, 3, 3, 3, 3, 4, 4, 4, 4, 3, 2, 2, 1],
  [6, 10, 14, 18, 19, 17, 15, 13, 11, 9, 8, 7, 5, 4, 4, 4, 4, 4, 5, 4, 4, 3, 2, 2, 1],
  [9, 13, 17, 21, 22, 21, 19, 17, 15, 13, 12, 10, 9, 8, 6, 5, 5, 5, 6, 5, 5, 4, 3, 3, 2],
  [12, 16, 20, 24, 25, 25, 23, 21, 19, 17, 16, 14, 13, 12, 10, 7, 6, 7, 7, 6, 5, 5, 4, 3, 3],
  [15, 19, 23, 27, 28, 28, 27, 26, 24, 22, 20, 18, 17, 15, 14, 11, 9, 8, 8, 7, 6, 5, 5, 4, 3],
  [19, 22, 26, 30, 32, 31, 30, 29, 28, 26, 24, 23, 21, 19, 17, 15, 12, 10, 9, 8, 7, 6, 5, 5, 4],
  [22, 26, 29, 33, 35, 34, 33, 32, 32, 30, 29, 27, 25, 23, 21, 19, 16, 14, 11, 10, 9, 8, 7, 6, 5],
  [22, 26, 29, 33, 35, 35, 34, 33, 32, 32, 31, 29, 28, 26, 25, 23, 20, 18, 15, 12, 9, 8, 7, 6, 5],
  [24, 26, 29, 33, 35, 35, 35, 34, 33, 33, 33, 32, 30, 28, 27, 26, 25, 22, 20, 16, 11, 8, 7, 6, 5],
  [28, 28, 29, 33, 35, 35, 35, 35, 34, 34, 34, 34, 33, 31, 30, 29, 28, 26, 24, 20, 16, 11, 8, 7, 6],
  [31, 31, 31, 33, 35, 35, 35, 35, 35, 34, 34, 34, 34, 33, 32, 31, 30, 30, 28, 24, 20, 15, 10, 7, 6],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 33, 32, 31, 29, 24, 19, 15, 10, 7],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 33, 32, 32, 29, 25, 20, 15, 10],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 33, 33, 33, 30, 26, 21, 15],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 33, 33, 33, 31, 26, 21],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 34, 34, 34, 32, 26],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 32],
];
const block = (x: number, y: number) => {
  const u = Math.min(23.999, Math.max(0, (x + 48) / 4)), v = Math.min(TERRAIN.length - 1.001, Math.max(0, (y + 64) / 4)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = TERRAIN;
  return -((g[j][i] * (1 - a) + g[j][i + 1] * a) * (1 - b) + (g[j + 1][i] * (1 - a) + g[j + 1][i + 1] * a) * b) / 100;
};
/** Ground outside the loop: the rise to the lane or the block's paving, whichever lies on top; 0 inside the loop (straight sides). */
export const q03Ground = (x: number, y: number) => {
  const d = Math.max(Q03_FRONT.out - y, y - 22.1, Math.abs(x) - 37.1);
  return d > 0 ? Math.max(BLOCK_Y, block(x, y), Q03_LANE - APRON_UNDER - d / APRON_SLOPE) : 0;
};

/** A raised crossing: the lane comes up to the house's deck over 1.4 m on both sides, and the walk runs down to the block at the rise's own slope. */
export const TABLE_TOP = .15, TABLE_RAMP = 1.4;
export const tableLift = (x: number, centres: readonly number[], half: number) =>
  (TABLE_TOP - Q03_LANE) * Math.max(0, ...centres.map(c => Math.min(1, 1 - (Math.abs(x - c) - half) / TABLE_RAMP)));
/** Where each house has its raised crossings: plan x, and half their flat width. */
export const Q03B_TABLES = [-7.2, 7.2] as const, Q03C_TABLES = [-17, 0] as const, Q03_TABLE_HALF = 1.9;
/** Surface in front of a house with raised crossings. */
export const q03Surface = (x: number, y: number, centres: readonly number[]) => {
  const lift = tableLift(x, centres, Q03_TABLE_HALF), out = Math.max(0, Q03_FRONT.out - y), lane = y >= Q03_FRONT.out && y < -8.6;
  return Math.max(lane ? Q03_LANE : q03Ground(x, y), lift > 0 ? Q03_LANE + lift - out / APRON_SLOPE : -1);
};
