import * as T from 'three';
import { DISTRICT, HYDRO_TERRACE, inMovedBayLot, INTERCHANGE, northShore, shoreLaneInner } from './layout.ts';
import { routes } from './mobility.ts';
import { HYDRO_WALK } from './hydroTerrace.ts';

/** Water rooms along the north shore (user decision 2026-10-01: six, evenly spread, so the shore stays calm). */
const ROOMS = 6;
/** Plan distance (m) from (x, z) to the Q02-A hydro terrace lot. */
// Pivot (2026-12-04): with the boat loop moved east, open bays opened up beside the energy water garden 2 and receiver wing
// (src/energyPrototype.ts, at 30, −395 and 125, −424) and the hydro terrace walk (HYDRO_WALK); rooms keep off them.
// ponytail: the energy positions are copied from energyPrototype.ts, which this light module does not import.
const offPivotBays = (x: number, z: number, r: number) => {
  const [ax, , az] = HYDRO_WALK.from, [bx, , bz] = HYDRO_WALK.to, dx = bx - ax, dz = bz - az;
  const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - 30, z + 395) > r + 40 && Math.hypot(x - 125, z + 424) > r + 30 && Math.hypot(x - ax - dx * u, z - az - dz * u) > r + HYDRO_WALK.width / 2 + 8;
};
const toHydro = (x: number, z: number) => Math.hypot(Math.max(Math.abs(x - HYDRO_TERRACE.x) - HYDRO_TERRACE.lot / 2, 0), Math.max(Math.abs(z - HYDRO_TERRACE.z) - HYDRO_TERRACE.lot / 2, 0));
/** Shared positions for the planted water rooms and their v2 privacy / commons layer. */
export function shoreRoomBays() {
  const bays: { sx: number; sz: number; x: number; z: number; yaw: number; r: number }[] = [];
  const boats = [routes().water, routes().ferry].flatMap(route => route.getSpacedPoints(300));
  let n = 0;
  for (let i = 0; i < northShore.length - 1; i++) {
    const [ax, az] = northShore[i], [bx, bz] = northShore[i + 1], length = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az);
    for (let d = 22; d < length; d += 46) {
      const t = d / length, sx = ax + (bx - ax) * t, sz = az + (bz - az) * t;
      // Local -X faces the sea (as in tidalEdge); the terrace centre sits OUT m out, clear of the tidal islets (to 28.5 m).
      const r = 12.5 + (n % 3) * 2, OUT = 46, cx = sx - Math.cos(yaw) * OUT, cz = sz + Math.sin(yaw) * OUT;
      if (cx < DISTRICT.minX || cx > 250 || cz > DISTRICT.maxZ || toHydro(cx, cz) < r + 12 || inMovedBayLot(cx, cz, r + 12) || !offPivotBays(cx, cz, r) || boats.some(p => Math.hypot(p.x - cx, p.z - cz) < r + 24)) continue;
      bays.push({ sx, sz, x: cx, z: cz, yaw, r }); n++;
    }
  }
  // Up to ROOMS, spread along the shore; fewer where the pivot's bay lots leave fewer open bays (never two rooms on one bay).
  return [...new Set(Array.from({ length: ROOMS }, (_, i) => Math.round(i * (bays.length - 1) / (ROOMS - 1))))].map(i => bays[i]);
}
/** Shore-lane beacon pylons: in the water under the lane's inbound leg (80 m), clear of the water rooms, the interchange and every boat route. */
export function laneBeaconSites() {
  const path = routes(), inner = new T.CatmullRomCurve3(shoreLaneInner.map(p => new T.Vector3(...p)), false, 'centripetal');
  const rooms = shoreRoomBays(), boats = [path.water, path.ferry, path.ixBoat].flatMap(route => route.getSpacedPoints(300));
  const clear = (x: number, z: number) => rooms.every(r => Math.hypot(r.x - x, r.z - z) > r.r + 16)
    && Math.hypot(INTERCHANGE.mast[0] - x, INTERCHANGE.mast[2] - z) > 40 && toHydro(x, z) > 12 && !inMovedBayLot(x, z, 12) && boats.every(p => Math.hypot(p.x - x, p.z - z) > 30);
  return inner.getSpacedPoints(10).slice(1, -1).filter(p => clear(p.x, p.z)).map(p => [p.x, p.z] as const);
}
