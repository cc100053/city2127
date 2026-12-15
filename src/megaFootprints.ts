// Plan footprints of the P1 megastructures (metres), free of three.js so any module can import them without a cycle.
import { CIVIC, civicAt } from './layout.ts';
export const RING = { x: 95, z: -195, centreY: 90, outer: 105, inner: 73, depth: 45, yaw: -2.05 + .8, plinth: [60, 50] as const };
/** Road gate (owner 2026-11-20): where avenue ① and the guideway pass through the hoop's south-east foot. Ring-local x runs from `left` to a
 * skewed right edge (`right[0]` at the -z face, `right[1]` at +z, following the road's slant), world y 0 to `top`; the hoop is cut open there
 * (megastructures `carved`) and lined as a tunnel. */
export const RING_GATE = { left: 30.5, right: [53.5, 65] as const, top: 22, reach: 25 };
export const ARCH = { a: [-9, -237] as const, b: [58, -5] as const, apex: 135, footRadius: 12.5 };
// Local +u runs along the base toward the tall shoulder; +d recedes away from the camera.
export const HULL = { x: -260, z: 64, yaw: .4155, length: 180, depth: 90 };

export const rect = (cx: number, cz: number, ux: number, uz: number, hu: number, hv: number) => ({ cx, cz, ux, uz, hu, hv });
/** Hull footprint rectangle, `front` m wider toward the camera and `side` m longer. */
const hullRect = (front: number, side: number) => rect(HULL.x + Math.sin(HULL.yaw) * (HULL.depth - front) / 2, HULL.z + Math.cos(HULL.yaw) * (HULL.depth - front) / 2, Math.cos(HULL.yaw), -Math.sin(HULL.yaw), HULL.length / 2 + side, (HULL.depth + front) / 2);
/** Ground footprints (centre, unit axis, half extents along axis and across it) of what each piece stands on; the test and the carve use them. */
export const groundContacts = () => ({
  ring: rect(RING.x, RING.z, Math.cos(RING.yaw), -Math.sin(RING.yaw), RING.plinth[0] / 2, RING.plinth[1] / 2),
  archFeet: [ARCH.a, ARCH.b].map(f => rect(f[0], f[1], 1, 0, ARCH.footRadius, ARCH.footRadius)),
  hull: hullRect(8, 0),
});
/** polish2: plan footprint of the enlarged Fuji frame (local x -84..80, z -21..79), treated like a megastructure body. */
function civicRect() { const [x, , z] = civicAt([-2, 0, 29]); return rect(x, z, 1, 0, 82 * CIVIC.k, 50 * CIVIC.k); }
export const inCivic = (x: number, z: number, margin = 0) => { const r = civicRect(); return inRect({ ...r, hu: r.hu + margin, hv: r.hv + margin }, x, z); };
/** Context massing under or inside a megastructure's body: the whole hoop's shadow, the arch's span and the hull's footprint. */
export function bodyFootprints() {
  const d = { x: ARCH.b[0] - ARCH.a[0], y: ARCH.b[1] - ARCH.a[1], length: () => Math.hypot(ARCH.b[0] - ARCH.a[0], ARCH.b[1] - ARCH.a[1]) };
  return [
    rect(RING.x, RING.z, Math.cos(RING.yaw), -Math.sin(RING.yaw), RING.outer + 4, RING.depth / 2 + 6),
    rect((ARCH.a[0] + ARCH.b[0]) / 2, (ARCH.a[1] + ARCH.b[1]) / 2, d.x / d.length(), d.y / d.length(), d.length() / 2 + 6, 14),
    hullRect(60, 10),
    civicRect(), // polish2: the enlarged Fuji frame
  ];
}
/** polish2: hero foreground kept open so the plaza deck, frame tower and hull read as the centre — the plaza's camera-side apron and the hull and ring
 * forecourts. District Meter towers, pods and bays are not built here (the four Meter sites stay where they are). */
export const HERO_CLEAR = [rect(-105, -160, 1, 0, 70, 75), rect(-250, -80, 1, 0, 60, 40), rect(27, -249, 1, 0, 25, 25)];
export const inHeroClear = (x: number, z: number, margin = 0) => HERO_CLEAR.some(r => inRect({ ...r, hu: r.hu + margin, hv: r.hv + margin }, x, z));
export const inRect = (r: ReturnType<typeof rect>, x: number, z: number) => { const dx = x - r.cx, dz = z - r.cz; return Math.abs(dx * r.ux + dz * r.uz) <= r.hu && Math.abs(-dx * r.uz + dz * r.ux) <= r.hv; };
/** The one shared footprint list (hoop shadow, arch span, hull); every filter that clears buildings and instances for the megastructures reads this. */
export const FOOTPRINTS = bodyFootprints();
/** True when a point, or a disc of `margin` m around it, touches a megastructure footprint. */
export const inMega = (x: number, z: number, margin = 0) => FOOTPRINTS.some(r => inRect({ ...r, hu: r.hu + margin, hv: r.hv + margin }, x, z));
/** A skyway deck or link stands only if no point of it comes within 6 m of a megastructure footprint (P1). src/skyways.ts builds by this
 *  and src/mobility.ts walks by it, so nobody walks a deck that was never built (rex 2026-12-15: people walked in mid-air from Fuji TV). */
export const clearOfMega = (points: readonly (readonly [number, number, number])[]) => !points.some(p => inMega(p[0], p[2], 6));
