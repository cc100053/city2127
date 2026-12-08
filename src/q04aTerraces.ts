// The edges of Q04-A's terraces (surroundings-27 Phase B, 2026-12-09). rex's picked layout (V2: stalls, café tables, benches and people on warm
// paving by the loop walk) stays where it is. Its paving was cut on a 1.2 m grid, so it ended in steps and needle points, two scraps lay beyond
// the loop walk, and a loose slab crossed the lawn. The same three terraces now have drawn outlines in a pale edging, and the slab is a walk in
// the block walks' own stone that joins the next one. World metres.
import * as T from 'three';
import { skirt, type Height, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { paveMaterial, PAVING, Q04_LOOP } from './groundMask.ts';
import { FINISHES, type SurroundPlan } from './lotSurroundings.ts';

const { hypot, sqrt, atan2, cos, sin, min, max, floor } = Math;
const C = { x: Q04_LOOP.x, z: Q04_LOOP.z } as const, INNER = 45.5, OUTER = 63.5;
/** Edges of the loop walk's footway, from the lot centre. */
const NEAR = Q04_LOOP.half - PAVING.footHalf, FAR = Q04_LOOP.half + PAVING.footHalf;
// Terrain (cm) on x -490..-430 by z 125..225 every 5 m, sampled at the pivot site. Sample again if the terrain changes.
const GROUND: readonly (readonly number[])[] = [
  [-32, -28, -23, -19, -15, -12, -9, -6, -3, -1, 1, 3, 5],
  [-30, -26, -22, -18, -14, -11, -8, -5, -3, 0, 2, 4, 6],
  [-29, -24, -20, -17, -13, -10, -7, -5, -2, 0, 2, 4, 6],
  [-28, -24, -20, -16, -12, -9, -7, -4, -2, 0, 2, 4, 6],
  [-28, -25, -21, -16, -12, -9, -6, -4, -2, 0, 2, 4, 6],
  [-29, -25, -21, -16, -12, -9, -7, -5, -3, -1, 2, 4, 7],
  [-29, -25, -20, -16, -11, -9, -7, -5, -3, -1, 2, 4, 7],
  [-29, -25, -20, -16, -11, -9, -7, -5, -3, 0, 2, 5, 8],
  [-29, -25, -20, -16, -12, -10, -8, -5, -2, 0, 3, 6, 10],
  [-30, -25, -21, -16, -12, -10, -7, -4, -1, 1, 4, 8, 11],
  [-30, -25, -21, -17, -12, -10, -7, -4, -1, 2, 6, 9, 13],
  [-30, -26, -22, -17, -13, -10, -7, -4, -1, 3, 6, 10, 13],
  [-31, -27, -23, -18, -14, -11, -8, -5, -1, 2, 5, 9, 12],
  [-32, -28, -24, -20, -15, -12, -9, -5, -2, 1, 5, 8, 11],
  [-34, -29, -25, -21, -16, -13, -10, -6, -3, 1, 4, 7, 10],
  [-34, -30, -25, -21, -16, -13, -9, -6, -2, 1, 4, 7, 10],
  [-34, -30, -25, -21, -15, -12, -8, -5, -1, 2, 5, 8, 12],
  [-34, -30, -25, -20, -14, -11, -7, -4, -1, 2, 6, 9, 13],
  [-34, -29, -24, -19, -13, -10, -7, -3, 0, 4, 7, 11, 15],
  [-34, -29, -24, -18, -14, -11, -8, -4, 0, 4, 7, 11, 14],
  [-35, -29, -24, -20, -17, -13, -10, -6, -1, 2, 6, 9, 12],
];
const terrain: Height = (x, z) => {
  const u = min(11.999, max(0, (x + 490) / 5)), v = min(19.999, max(0, (z - 125) / 5)), i = floor(u), j = floor(v), a = u - i, b = v - j, g = GROUND;
  return ((g[j][i] * (1 - a) + g[j][i + 1] * a) * (1 - b) + (g[j + 1][i] * (1 - a) + g[j + 1][i + 1] * a) * b) / 100;
};
const onArc = (r: number, a0: number, a1: number, n = 24): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [C.x + cos(a) * r, C.z + sin(a) * r]; });
/** Outlines: the crescent west of the loop walk, and the two corners between the walk and the tower's garden. No end is narrower than 1.6 m. */
const tip = sqrt(OUTER ** 2 - (FAR + 1.6) ** 2);
export const Q04A_CRESCENT: P2[] = [[C.x - FAR, C.z - tip], ...onArc(OUTER, atan2(-tip, -FAR - 1.6) + Math.PI * 2, atan2(tip, -FAR - 1.6)), [C.x - FAR, C.z + tip]];
const reach = sqrt(INNER ** 2 - (NEAR - 1.6) ** 2);
const corner = (s: number): P2[] => [[C.x - NEAR, C.z + s * NEAR], [C.x - NEAR, C.z + s * reach], ...onArc(INNER, atan2(s * reach, -(NEAR - 1.6)), atan2(s * (NEAR - 1.6), -reach), 12), [C.x - reach, C.z + s * NEAR]];
export const Q04A_CORNERS = [corner(-1), corner(1)] as const;
/** The walk over the lawn, from the crescent's back to the next block walk. */
const WALK = { z: C.z - 5.5, x0: C.x - 80, x1: C.x - OUTER + 1 } as const;

const edging = layer('#e4dccd', 2, .75), joint = layer('#a88467', 3), kerb = new T.MeshStandardMaterial({ color: '#e4dccd', roughness: .75, name: 'q04a-terrace-kerb' });
const walk = new T.MeshStandardMaterial({ roughness: .85, name: 'q04a-lawn-walk' });
walk.polygonOffset = true; walk.polygonOffsetFactor = walk.polygonOffsetUnits = -2;
paveMaterial(walk, 'q04a-lawn', [[(WALK.x0 + WALK.x1) / 2, WALK.z, (WALK.x1 - WALK.x0) / 2, 0]]);

/** rex's plan without the paving drawn here, and without the bollards and people on the two scraps beyond the loop walk. */
export const q04aPlan = (plan: SurroundPlan): SurroundPlan => { const on = (z: number) => Math.abs(z - C.z) < NEAR + 2; return { ...plan, finishes: [], objects: plan.objects.filter(o => on(o[3])), people: plan.people.filter(p => on(p.z)) }; };

export function q04aTerraces() {
  const g = groundKit('q04a-terraces', terrain), { root, kit, lay } = g;
  const border = (poly: readonly P2[], w: number) => {
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < .01) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, e = w / 2; lay([[a[0] - ux * e - uz * e, a[1] - uz * e + ux * e], [b[0] + ux * e - uz * e, b[1] + uz * e + ux * e], [b[0] + ux * e + uz * e, b[1] + uz * e - ux * e], [a[0] - ux * e + uz * e, a[1] - uz * e - ux * e]], edging); }
  };
  const h = PAVING.footHalf;
  lay([[WALK.x0, WALK.z - h], [WALK.x1, WALK.z - h], [WALK.x1, WALK.z + h], [WALK.x0, WALK.z + h]], walk);
  for (const poly of [Q04A_CRESCENT, ...Q04A_CORNERS]) { lay(poly, FINISHES.warmPave); border(poly, .4); }
  // Joints fan out from the tower, as its garden's do.
  for (let d = 118; d <= 252; d += 2) { const a = d * Math.PI / 180, u = cos(a), v = sin(a), side = (r: number, w: number): P2 => [C.x + u * r - v * w, C.z + v * r + u * w];
    const west = FAR / -u, near = min(NEAR / -u, NEAR / Math.abs(v));
    for (const [s, e] of [[west + .2, OUTER - .2], [INNER + .2, near - .2]]) if (e - s > 1.5 && u < 0) lay([side(s, -.03), side(e, -.03), side(e, .03), side(s, .03)], joint); }
  // The yellow guide line stays, whole, inside the crescent's rim; the bollards beyond it stand on a stone edge.
  const a0 = atan2(-tip, -FAR - 1.6) + Math.PI * 2, a1 = atan2(tip, -FAR - 1.6), rim = (r0: number, r1: number, t: number) => [...onArc(r1, a0 - t, a1 + t, 48), ...onArc(r0, a0 - t, a1 + t, 48).reverse()];
  lay(rim(62.3, 62.9, .02), FINISHES.tactile); lay(rim(OUTER - .05, 64.1, 0), kerb);
  kit.add(new T.Mesh(skirt(onArc(64.1, a0, a1, 48), terrain, -.8, false, .03), kerb));
  return g.finish();
}
