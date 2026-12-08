// Block paving that rises to a raised lane (surroundings-27 Phase B, 2026-12-09). The Q03 loop lane lay like a tray 38 cm over the block, with a
// drop on both sides and no way across for people. The block's own paving now climbs to the lane's edge at 1:12.5 all along it, and lies level
// with it inside the loop, so every edge is a way in. The lane itself does not move.
import * as T from 'three';
import { drapedPolygon, type Height, type P2 } from './drapedGround.ts';
import { paveMaterial } from './groundMask.ts';

export const BLOCK_Y = -.35, APRON_SLOPE = 12.5;
export type LanePoint = readonly [x: number, y: number, z: number];
/** Ground level beside lanes given as point lists: the lane's height at its edge (`half` m from its line), falling away from it to the block. */
export function apronLevel(lanes: readonly (readonly LanePoint[])[], half: number): Height {
  return (x, z) => {
    let top = BLOCK_Y;
    for (const lane of lanes) for (let i = 1; i < lane.length; i++) {
      const [ax, ay, az] = lane[i - 1], [bx, by, bz] = lane[i], dx = bx - ax, dz = bz - az;
      const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      top = Math.max(top, ay + (by - ay) * u - Math.max(0, Math.hypot(x - ax - dx * u, z - az - dz * u) - half) / APRON_SLOPE);
    }
    return top;
  };
}
export const apronStone = new T.MeshStandardMaterial({ roughness: .9, name: 'sidewalk' });
paveMaterial(apronStone, 'lane-apron');
/** The rise as one mesh: wherever `height` stands over the block within `outline`, and `keep` is positive. It passes 3 cm under the lane. */
export const APRON_UNDER = .03;
export function laneApron(outline: readonly P2[], height: Height, keep: Height = () => 1) {
  const mesh = new T.Mesh(drapedPolygon(outline, height, -APRON_UNDER, 1.5, (x, z) => Math.min((height(x, z) - APRON_UNDER - BLOCK_Y - .004) * APRON_SLOPE, keep(x, z))), apronStone);
  mesh.name = 'lane-apron'; mesh.receiveShadow = true; return mesh;
}
