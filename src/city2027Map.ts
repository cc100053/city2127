// The 2027 city's plan map (water / land / footway / road / plaza), baked from the team's whole-city GLBs by scripts/bake2027Map.mjs.
// The 2027 movers (src/movers2027.ts) keep boats on its water, cars on its roads and people on its footways; the test checks every
// route against it, so a new 2027 GLB delivery is followed by a re-bake and the test.
import baked from '../asset/models/odaiba2027/city2027-map.json' with { type: 'json' };

export const Ground = { Water: 0, Land: 1, Footway: 2, Road: 3, Plaza: 4 } as const;
export type Ground = typeof Ground[keyof typeof Ground];
/** A baked line: points [x, z, y] (y the paving height) and its median width w (m). */
export type PlanLine = { w: number; p: readonly (readonly number[])[] };
export type PlanMap = { x0: number; z0: number; cell: number; size: number; grid: Uint8Array; streets?: readonly PlanLine[]; walks?: readonly PlanLine[]; rails?: readonly PlanLine[] };

export function decodeMap(source: { x0: number; z0: number; cell: number; size: number; runs: readonly number[]; streets?: readonly PlanLine[]; walks?: readonly PlanLine[]; rails?: readonly PlanLine[] }): PlanMap {
  const grid = new Uint8Array(source.size * source.size);
  let at = 0;
  for (let i = 0; i < source.runs.length; i += 2) { grid.fill(source.runs[i], at, at + source.runs[i + 1]); at += source.runs[i + 1]; }
  return { x0: source.x0, z0: source.z0, cell: source.cell, size: source.size, grid, streets: source.streets, walks: source.walks, rails: source.rails };
}

let map: PlanMap | undefined;
/** The baked 2027 map (decoded on first use). */
export const city2027Map = () => map ??= decodeMap(baked);

/** What lies at world (x, z); outside the baked window is open water. */
export function groundAt(x: number, z: number, plan = city2027Map()): Ground {
  const col = Math.floor((x - plan.x0) / plan.cell), row = Math.floor((z - plan.z0) / plan.cell);
  if (col < 0 || row < 0 || col >= plan.size || row >= plan.size) return Ground.Water;
  return plan.grid[row * plan.size + col] as Ground;
}

/** Whether open water stands `margin` metres all round (x, z): the point and eight around it. */
export function openWater(x: number, z: number, margin = 0, plan = city2027Map()) {
  if (groundAt(x, z, plan) !== Ground.Water) return false;
  if (margin <= 0) return true;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    if (groundAt(x + Math.cos(a) * margin, z + Math.sin(a) * margin, plan) !== Ground.Water) return false;
  }
  return true;
}
