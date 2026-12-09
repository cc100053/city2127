// The ground round the Q07 platform, shared by its three buildings (surroundings-27 Phase B, 2026-12-09). The platform lay like a tray 17 cm over
// the block paving, and between it and the avenue a 50 cm ditch was crossed by one narrow link. The same stone now runs out on all sides: up to
// the avenue's footway along the whole front, and down to the block paving on the other three, ending in a flush pale edge.
import * as T from 'three';
import { POD_TOWER, podTowerAt } from './layout.ts';
import { drapedPolygon, type P2 } from './drapedGround.ts';

const { x: X, z: Z, yaw, y: DECK, halfWidth: W, halfDepth: D, walkHalfWidth, walkEnd, walkY } = POD_TOWER, BLOCK = -.35;
/** How far the stone runs on beyond the platform: at the sides (where the front stands 0.5 m over the block, 1:12) and at the back. */
export const Q07_REACH = { side: 6, back: 4 } as const;
/** Ground level at platform (u, v): u along the avenue, v towards it. */
export function q07Level(u: number, v: number) {
  const base = v <= D ? DECK : DECK + (walkY - DECK) * Math.min(1, (v - D) / (walkEnd - D));
  const out = Math.hypot(Math.max(0, Math.abs(u) - W) / Q07_REACH.side, Math.max(0, -D - v) / Q07_REACH.back);
  return BLOCK + (base - BLOCK) * Math.max(0, 1 - out);
}
/** Platform (u, v) of a world point. */
export const q07Local = (x: number, z: number): P2 => { const dx = x - X, dz = z - Z, c = Math.cos(yaw), s = Math.sin(yaw); return [dx * c - dz * s, dx * s + dz * c]; };
export const q07Height = (x: number, z: number) => q07Level(...q07Local(x, z));
const world = (u: number, v: number): P2 => { const [x, , z] = podTowerAt(u, 0, v); return [x, z]; };
const rect = (u0: number, u1: number, v0: number, v1: number) => [world(u0, v0), world(u1, v0), world(u1, v1), world(u0, v1)];
/** Square tree pits in the stone, platform (u, v). The west side stays open for the Q07-A headline and the
 * garden pavilion that stands on its back corner, and the front from the link to
 * u 20 for the Q07-B and Q07-C street views. */
export const Q07_PITS: P2[] = [];
/** Platform v of the way in from both side walks (rex 2026-12-09: the side rows of pits closed the platform off from the block's walk). Q07-C's
 * old street runs out along it to the walk; on the other two it is a gap in the row of trees. */
export const Q07_SIDE_WAY = 18.1;
for (let v = -D; v <= D + .1; v += 7.5) if (Math.abs(v - Q07_SIDE_WAY) > 2) Q07_PITS.push([W + 3.5, v]);
for (let u = -W + 3; u <= W - 3 + .1; u += 7.5) { Q07_PITS.push([u, -D - 2]); if (u <= -15 || u > 20) Q07_PITS.push([u, D + 3.5]); }
/** Inside one of the four raised beds (src/streetKit.ts `podTowerAccess`), with room for a person beside it. */
export const inQ07Bed = (u: number, v: number) => Math.abs(Math.abs(u) - 23) < 4.8 && Math.abs(Math.abs(v) - 22) < 1.95;

const edge = new T.MeshStandardMaterial({ color: '#e2e0da', roughness: .7, name: 'sidewalk' }), soil = new T.MeshStandardMaterial({ color: '#5d6b45', roughness: 1, name: 'q07-soil' });
[edge, soil].forEach((m, k) => { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2 * (k + 1); });
export function q07Apron(stone: T.Material) {
  const lay = (name: string, m: T.Material, polys: P2[][], lift: number) => polys.map(poly => {
    const g = drapedPolygon(poly, q07Height, lift, 1.5), p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) { const [u, v] = q07Local(p.getX(i), p.getZ(i)); uv.setXY(i, (u + W) / 2.4, (v + D) / 2.4); }
    const mesh = new T.Mesh(g, m); mesh.name = name; mesh.receiveShadow = true; return mesh;
  });
  const { side, back } = Q07_REACH, e = .35, U = W + side, B = -D - back;
  return [
    // Front either side of the link, both sides, back.
    ...lay('pod-tower-apron', stone, [rect(-U, -walkHalfWidth, D, walkEnd), rect(walkHalfWidth, U, D, walkEnd), rect(-U, -W, B, D), rect(W, U, B, D), rect(-W, W, B, -D)], .003),
    ...lay('pod-tower-edge', edge, [rect(-U, -U + e, B, walkEnd), rect(U - e, U, B, walkEnd), rect(-U + e, U - e, B, B + e), ...Q07_PITS.map(([u, v]) => rect(u - .95, u + .95, v - .95, v + .95))], .012),
    ...lay('pod-tower-pits', soil, Q07_PITS.map(([u, v]) => rect(u - .75, u + .75, v - .75, v + .75)), .02),
  ];
}
