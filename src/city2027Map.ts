// The 2027 city's plan map (water / land / footway / road / plaza), baked from the team's whole-city GLBs by scripts/bake2027Map.mjs.
// The 2027 movers (src/movers2027.ts) keep boats on its water, cars on its roads and people on its footways; the test checks every
// route against it, so a new 2027 GLB delivery is followed by a re-bake and the test.
import baked from '../asset/models/odaiba2027/city2027-map.json' with { type: 'json' };

export const Ground = { Water: 0, Land: 1, Footway: 2, Road: 3, Plaza: 4 } as const;
export type Ground = typeof Ground[keyof typeof Ground];
/** A baked line: points [x, z, y] (y the paving height) and its median width w (m). */
export type PlanLine = { w: number; p: readonly (readonly number[])[]; surveyed?: boolean };
type Frame = { x0: number; z0: number; cell: number; size: number; streets?: readonly PlanLine[]; walks?: readonly PlanLine[]; rails?: readonly PlanLine[] };
type Runs = readonly number[];
export type PlanMap = Frame & { grid: Uint8Array; road: Uint8Array; islands: Uint8Array; trench: Uint8Array; walk: Uint16Array };

export function decodeMap(source: Frame & { runs: Runs; road: Runs; islands: Runs; trench: Runs; walk: Runs }): PlanMap {
  const { x0, z0, cell, size, streets, walks, rails } = source;
  function expand<A extends Uint8Array | Uint16Array>(runs: Runs, target: A): A {
    let at = 0;
    for (let i = 0; i < runs.length; i += 2) {
      target.fill(runs[i], at, at + runs[i + 1]);
      at += runs[i + 1];
    }
    if (at !== target.length) throw Error('Incomplete 2027 map layer');
    return target;
  }
  const n = size * size;
  return { x0, z0, cell, size, streets, walks, rails, grid: expand(source.runs, new Uint8Array(n)),
    islands: expand(source.islands, new Uint8Array(n)), road: expand(source.road, new Uint8Array(n)),
    trench: expand(source.trench, new Uint8Array(n)), walk: expand(source.walk, new Uint16Array(n)) };
}

let map: PlanMap | undefined;
/** The baked 2027 map (decoded on first use). */
export const city2027Map = () => map ??= decodeMap(baked);

function cellAt(x: number, z: number, plan: PlanMap) {
  const col = Math.floor((x - plan.x0) / plan.cell), row = Math.floor((z - plan.z0) / plan.cell);
  return col < 0 || row < 0 || col >= plan.size || row >= plan.size ? -1 : row * plan.size + col;
}

/** Raised grass over asphalt, at twice the resolution of the street map. */
export function onMedian(x: number, z: number, plan = city2027Map()) {
  const bit = Math.floor(x - plan.x0) % 2 + 2 * (Math.floor(z - plan.z0) % 2);
  return !!(plan.islands[cellAt(x, z, plan)] & (1 << bit));
}

/** What lies at world (x, z); outside the baked window is open water. */
export function groundAt(x: number, z: number, plan = city2027Map()): Ground {
  return (plan.grid[cellAt(x, z, plan)] ?? Ground.Water) as Ground;
}

/** Separate road, underpass and walking surfaces, in world metres. Zero in the bake denotes a missing sample. */
export function surfaceHeightAt(layer: 'road' | 'trench' | 'walk', x: number, z: number, plan = city2027Map()) {
  const value = plan[layer][cellAt(x, z, plan)];
  return value ? (value - 100) / 10 : undefined;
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
