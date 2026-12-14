// 2027→2127 pivot (P0, rex 2026-12-04; docs/handoffs/pivot-2027-2127.md): every rotation lot must show in the new hero frame, so seven
// lots move. Each lot stays authored where it was built (its GLB placement, forecourts, roads, surroundings and baked layouts keep their
// world coordinates in code) and is moved here as a rigid body: `from` is the authored lot centre, `to` its new world centre, `yaw` the
// turn about it (three.js rotation.y). Builders keep using the authored coordinates; anything that asks where a lot is in the world
// (journey, fills, clearances, close-ups) goes through movePoint. Pure, so layout.ts and tests can import it.
// ponytail: ground-following parts keep the heights sampled at the authored site; the new sites are flat enough, re-sample if not.
import { Matrix4, type Object3D } from 'three';

export type LotMove = { readonly from: readonly [number, number]; readonly to: readonly [number, number]; readonly yaw: number };

export const LOT_MOVES = {
  /** Q01 stations: the quay leaves the DECKS corner for the west bay, sea to the north, between the hydro terrace and the former sky-ring pylon. */
  q01: { from: [10, -476], to: [-445, -110], yaw: -Math.PI / 2 },
  /** Q02-B bay flower: in the east bay left of Fuji TV in the re-centred hero frame (rex 2026-12-04, pairing the vortex island in
   *  the centre), its receiving station turned west into open water, clear of the east-bay taxi loop. */
  q02b: { from: [-712, 300], to: [-175, -480], yaw: Math.PI },
  /** Q02-C fusion plant: the north-east shore left of Fuji TV in the re-centred hero frame (rex 2026-12-04), tube north–south. */
  q02c: { from: [-110, 415], to: [310, -390], yaw: -Math.PI / 2 },
  /** Q06-B floating civic: off the north shore west of the NE park, its lift and bridge reaching the shore to the south. */
  q06b: { from: [-651, 416], to: [-230, -245], yaw: -Math.PI / 2 },
  /** Q06-C vortex power station: a compact island in the foreground bay north of the NE park, its pier south to the shore; moved right
   *  in the hero frame (2026-12-04) out of the left foreground, its 240 m pier still landing on the shore terrain. */
  q06c: { from: [-758, 531], to: [-355, -270], yaw: -Math.PI / 2 }, // 20 m east (2127 recentre): the island's near rim clears the hero frame's bottom
  /** Q08 resource circle: the north-east shore grid, back left of the re-centred hero frame (rex 2026-12-04). Its centre stands on a
   *  node of the backdrop street grid, the ④ boulevard's own line 384 m out (6 × 64 m) from its exit [265, −27] along
   *  BOULEVARD_EAST_AXIS [.813, −.583], and the lot turns onto that grid, so the boulevard and the backdrop streets run up to the ring
   *  (rex 2026-12-05: roads stopped short of it in floating stubs). */
  q08: { from: [240, 405], to: [265 + 384 * .813, -27 - 384 * .583], yaw: Math.atan2(.583, .813) },
  /** Q04 west homes: about 140 m east of where they were built, so they stay inside the re-centred hero frame (rex 2026-12-04). */
  q04: { from: [-520, 184], to: [-410, 175], yaw: 0 },
  /** Q06-A land refuge: east beside Q04, inside the re-centred hero frame (rex 2026-12-04). */
  q06a: { from: [-534, 334], to: [-408, 272], yaw: 0 },
  /** Q09 event halls: on the frozen NW AUTO HUB's ground west of DECKS (the hub stands down in rotation runs, src/lotRuntime.ts), the
   *  sea side (authored south) turned north to the bay. */
  q09: { from: [-100, 297], to: [43, -300], yaw: Math.PI },
} as const satisfies Record<string, LotMove>;
export type LotKey = keyof typeof LOT_MOVES;
/** Q06-C's island stands at this uniform scale after the move, so the foreground bay keeps Fuji TV and the other lots in view (rex to judge). */
export const Q06C_SCALE = .55;

/** World (x, z) of an authored point of lot `key`. */
export function movePoint(key: LotKey, x: number, z: number): [number, number] {
  const { from: [fx, fz], to: [tx, tz], yaw } = LOT_MOVES[key], c = Math.cos(yaw), s = Math.sin(yaw), dx = x - fx, dz = z - fz;
  return [tx + dx * c + dz * s, tz - dx * s + dz * c];
}
/** The authored (x, z) of world point (x, z) under lot `key` (the inverse of movePoint), for clearance tests written in authored metres. */
export function authoredPoint(key: LotKey, x: number, z: number): [number, number] {
  const { from: [fx, fz], to: [tx, tz], yaw } = LOT_MOVES[key], c = Math.cos(yaw), s = Math.sin(yaw), dx = x - tx, dz = z - tz;
  return [fx + dx * c - dz * s, fz + dx * s + dz * c];
}
/** movePoint for an [x, y, z] point (y kept). */
export const move3 = (key: LotKey, [x, y, z]: readonly [number, number, number]): [number, number, number] => {
  const [mx, mz] = movePoint(key, x, z);
  return [mx, y, mz];
};
/** The rigid transform of lot `key`: authored world → new world. */
export function lotMatrix(key: LotKey) {
  const { from: [fx, fz], to: [tx, tz], yaw } = LOT_MOVES[key];
  return new Matrix4().makeTranslation(tx, 0, tz).multiply(new Matrix4().makeRotationY(yaw)).multiply(new Matrix4().makeTranslation(-fx, 0, -fz));
}
/** Moves `object` (built in authored world coordinates under a world-aligned parent) to lot `key`'s new site. */
export function moveToLot(object: Object3D, key: LotKey) {
  object.updateMatrix();
  object.matrix.premultiply(lotMatrix(key));
  object.matrix.decompose(object.position, object.quaternion, object.scale);
  object.updateMatrixWorld(true);
  return object;
}
