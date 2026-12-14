// The Q01 quay's land end, shared by its three stations (surroundings-27, 2026-12-08). The quay used to end in a railed square corner across the
// shore walk. Now it is one paved slope cut along the shore: it starts on the waterfront promenade, crosses the water slit, the revetment and
// the tidal walk, and rises to the station paving without a wall or a rail in the way. Its paving courses run parallel to the shore, both
// sides sweep onto the shore walk, and the west corner steps down to the water.
// World metres at the pivot site (measured 2026-12-08).
import * as T from 'three';
import { box, paint, trim } from './cityRig.ts';
import { depthIn, drapedPolygon, offsetPath, resample, ribbon, skirt, type Height, type P2 } from './drapedGround.ts';
import { curve, layer } from './groundKit.ts';
import { northShore, Q01_QUAY } from './layout.ts';

export const TOP = Q01_QUAY.y, BOTTOM = -3;
const shore = northShore.filter(([x]) => x < -400);
/** Metres seaward of the shore line (the revetment's sea edge); negative inland. */
export function shoreOffset(x: number, z: number) {
  let best = Infinity, side = 1;
  for (let i = 1; i < shore.length; i++) {
    const [a, b] = [shore[i - 1], shore[i]], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    const u = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l ** 2)), d = Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
    if (d < best) { best = d; side = (-(x - a[0]) * dz + (z - a[1]) * dx) / l < 0 ? -1 : 1; }
  }
  return best * side;
}
/** The apron's section by shore offset: the promenade (−0.19 m) at −11 m, level over the revetment (0.12) and the walk's lit rim (0.11) to
 *  +6 m, then the slope up to the station paving at `end`. */
export function apronHeight(s: number, end = 30) {
  if (s <= -11) return -.17;
  if (s < -5.2) return -.17 + .32 * (s + 11) / 5.8;
  if (s <= 6) return .15;
  return s < end ? .15 + (TOP - .15) * (s - 6) / (end - 6) : TOP;
}
/** The apron meets the shore between these two points of the shore line. */
const EAST: P2 = [-414, -29.5], WEST: P2 = [-445.5, -9.77];
const line: P2[] = [EAST, shore[1], shore[2], WEST];
export const along = (d: number) => offsetPath(line, -d); // + seaward (the line runs east to west)
const [eastRim, westRim] = [along(6)[0], along(6)[3]];
export const EAST_SWEEP = curve([[-415, -58], [-414.2, -50.5], [-411.2, -43.6], [-405.8, -38.2]], 28);
const CORNER: P2[] = [westRim, [-456.5, -18.6], [-464.5, -22.6], [-471.4, -27.2], [-475, -35]];
export const WEST_SWEEP = resample(curve(CORNER, 40), .8);
/** The west corner with the steps carried on along the quay's west side to z `end`. */
export const longSweep = (end: number) => resample(curve([...CORNER, [-475, -46], [-475, -62], [-475, -80], [-475, end]], 90), .8);
/** The apron's outline from the east side along the promenade to the west side; `sea` closes it round the station, west to east. */
export const apronOutline = (sea: readonly P2[], sweep: readonly P2[] = WEST_SWEEP): P2[] => [...sea, ...EAST_SWEEP, eastRim, ...along(-11), ...sweep];

export const deckStone = paint('#cbc5b8', .78), wall = paint('#b9b4a8', .86), timber = paint('#b08359', .75);
export const over = <M extends T.Material>(m: M, k: number) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2 * k, polygonOffsetUnits: -2 * k, depthWrite: false });
export const course = layer('#a59e90', 1, .8), inlay = layer('#f7f5ef', 3, .5), band = layer('#cbbca0', 1, .85), seam = layer('#b5a88f', 2, .85), kerb = paint('#efece4', .6), planting = paint('#7f9b6d', .95);

/** A handrail along `path`, on the ground `y`. */
export function rail(kit: T.Object3D, path: readonly P2[], y: Height) {
  const posts = resample(path, 2.4);
  posts.forEach(([x, z], i) => {
    const h = y(x, z);
    box(kit, [.08, 1.05, .08], [x, h + .52, z], trim, 0);
    if (!i) return;
    const [px, pz] = posts[i - 1], ph = y(px, pz), run = Math.hypot(x - px, z - pz), g = new T.Group();
    g.position.set((x + px) / 2, (h + ph) / 2, (z + pz) / 2); g.rotation.order = 'YZX'; g.rotation.y = -Math.atan2(z - pz, x - px); g.rotation.z = Math.atan2(h - ph, run); kit.add(g);
    box(g, [Math.hypot(run, h - ph) + .04, .08, .1], [0, 1.05, 0], trim, 0); box(g, [Math.hypot(run, h - ph) + .04, .05, .05], [0, .55, 0], trim, 0);
  });
}

/** A planted seat bed, level on the slope: a stone body down into the paving, a timber seat along both long sides. Yaw of the long side from +z. Returns its top. */
export function seatBed(kit: T.Object3D, y: Height, [x, z, yaw, length, width]: readonly [number, number, number, number, number]) {
  const ends = [-1, 1].map(s => y(x + Math.sin(yaw) * s * length / 2, z + Math.cos(yaw) * s * length / 2)), top = Math.max(...ends) + .5, deep = top - Math.min(...ends) + .3;
  const g = new T.Group(); g.position.set(x, top, z); g.rotation.y = yaw; kit.add(g);
  box(g, [width, deep, length], [0, -deep / 2, 0], kerb, .05); box(g, [width - .5, .06, length - .5], [0, .02, 0], planting, 0);
  for (const side of [-1, 1]) { box(g, [.5, deep - .12, length - .6], [side * (width / 2 + .22), -deep / 2 - .06, 0], kerb, .03); box(g, [.54, .08, length - .6], [side * (width / 2 + .22), -.08, 0], timber, .02); }
  return top;
}

const tableTop = paint('#eceae3', .5), leg = paint('#94765a', .85), chairs = ['#c8775a', '#5f8a96', '#d9ad5e'].map(c => paint(c, .9));
/** Café tables with three chairs each, every second one under a parasol. Returns the taken seats. */
export function cafeTables(kit: T.Object3D, y: Height, tables: readonly P2[]) {
  const seats: [number, number, number, number][] = [], at = (x: number, z: number, yaw = 0) => { const g = new T.Group(); g.position.set(x, y(x, z) + .04, z); g.rotation.y = yaw; kit.add(g); return g; };
  tables.forEach(([x, z], i) => {
    const t = at(x, z, i * 1.3), disc = new T.Mesh(new T.CylinderGeometry(.62, .62, .06, 20), tableTop); disc.position.y = .74; t.add(disc); box(t, [.1, .72, .1], [0, .36, 0], leg, 0);
    for (const a of [0, 2.1, 4.2]) { const q = a + i * 1.3, px = x + Math.sin(q) * 1.12, pz = z + Math.cos(q) * 1.12; box(at(px, pz, q), [.46, .44, .46], [0, .22, 0], chairs[i % 3], .05); if ((i * 3 + Math.round(a)) % 4) seats.push([px, y(px, pz) + .48, pz, q + Math.PI]); }
    if (i % 2) { const pole = at(x, z); box(pole, [.07, 2.6, .07], [0, 1.3, 0], trim, 0); const sail = new T.Mesh(new T.ConeGeometry(1.9, .5, 8), chairs[(i >> 1) % 3]); sail.position.y = 2.7; pole.add(sail); }
  });
  return seats;
}

export type ApronOptions = {
  outline: readonly P2[]; y: Height;
  /** Positive where the paving pattern runs; it stops under the station, at a trench, on steps. */
  clear?: Height;
  /** Every second band between the courses in a warmer stone, with cross joints. */
  bands?: boolean;
  /** Sea steps at the west corner: how many 0.3 m treads and how deep they reach in all. */
  treads?: number; reach?: number; sweep?: readonly P2[]; seat?: T.Material;
  /** The deck is left out where this is not positive (a trench, a flight of steps). */
  keep?: Height;
};
/** Lays the shared parts into `kit`. Returns the places people sit on the sea steps and the steps' outer line. */
export function layApron(kit: T.Object3D, { outline, y, clear = () => 1, bands = false, treads = 5, reach = 5.6, sweep = WEST_SWEEP, seat = timber, keep }: ApronOptions) {
  const lay = (poly: readonly P2[], material: T.Material, lift = 0, step = 1.5) => { const m = new T.Mesh(drapedPolygon(poly, y, lift, step), material); m.receiveShadow = true; kit.add(m); };
  const deck = new T.Mesh(drapedPolygon(outline, y, 0, 1.5, keep), deckStone); deck.receiveShadow = true; kit.add(deck);
  kit.add(new T.Mesh(skirt(outline, y, BOTTOM, true), wall));
  // The shore walk runs up onto the apron and off it again: a short ramp on the walk at each side.
  for (const [end, dir, n] of [[EAST, [.963, -.268], [-.268, -.963]], [WEST, [-.68, .733], [-.733, -.68]]] as const) {
    const at = (s: number, t: number): P2 => [end[0] + n[0] * s + dir[0] * t, end[1] + n[1] * s + dir[1] * t];
    const ramp = [at(.55, -.05), at(4.8, -.05), at(4.8, 3), at(.55, 3)], h: Height = (x, z) => .15 - .19 * Math.min(1, Math.max(0, ((x - end[0]) * dir[0] + (z - end[1]) * dir[1]) / 3));
    const m = new T.Mesh(drapedPolygon(ramp, h, 0, 1), deckStone); m.receiveShadow = true; kit.add(m, new T.Mesh(skirt(ramp, h, -.5, true), wall));
  }
  // Paving courses parallel to the shore. Far out they ease into long arcs: the shore's corners fade with distance.
  const wide: P2[] = [[-396, -35.5], [-414, -29.5], shore[1], shore[2], shore[3], shore[4], [-484, 13]];
  const arc = (s: number) => { const ease = Math.min(1, s / 60); return curve(offsetPath(wide.map(([x, z]): P2 => [x, z * (1 - ease) + ease * (-35.5 + (x + 396) * -.55)]), -s), 80); };
  const free: Height = (x, z) => Math.min(depthIn(outline, x, z), clear(x, z));
  for (const s of [-6.5, -.5, ...Array.from({ length: 14 }, (_, i) => 12 + 6 * i)]) {
    let run: P2[] = [];
    const flush = () => { if (run.length > 2) lay(ribbon(run, .3), course, .03); run = []; };
    for (const p of resample(arc(s), 1)) if (depthIn(outline, ...p) > 0 && clear(...p) >= 0) run.push(p); else flush();
    flush();
  }
  if (bands) for (let k = -1; k < 14; k++) {
    const [a, b] = [arc(12 + 6 * k), arc(18 + 6 * k)];
    if (k % 2) { const m = new T.Mesh(drapedPolygon([...a, ...[...b].reverse()], y, .03, 1.5, free), band); m.receiveShadow = true; kit.add(m); }
    for (let i = k & 1; i < a.length; i += 2) if (free(...a[i]) > .1 && free(...b[i]) > .1) lay(ribbon([a[i], b[i]], .07), seam, .038, 3);
  }
  // Where the apron meets the waterfront walk: a flush kerb with a dark drain line, so its land edge reads from the air.
  lay(ribbon(along(-10.5), .9), course, .03, .8); lay(ribbon(along(-9.7), .45), inlay, .035, .8);
  // The sea steps outside WEST_SWEEP: level treads that run out into the slope, `reach` deep in the middle and nothing at the ends, each
  // with a timber edge to sit on.
  const seated: [number, number, number, number][] = [], tread = (k: number) => TOP - .3 * k, stepGround = (k: number): Height => (x, z) => Math.min(y(x, z), tread(k));
  const stepLine = (k: number): P2[] => sweep.map((p, i) => {
    const a = sweep[Math.max(0, i - 1)], b = sweep[Math.min(sweep.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const out = reach * k / treads * Math.sin(Math.PI * i / (sweep.length - 1)) ** .6;
    return [p[0] + (b[1] - a[1]) / l * out, p[1] - (b[0] - a[0]) / l * out];
  });
  for (let k = 1; k <= treads; k++) {
    const inner = stepLine(k - 1), outer = stepLine(k), h = stepGround(k), above = k > 1 ? stepGround(k - 1) : y;
    const m = new T.Mesh(drapedPolygon([...inner, ...[...outer].reverse()], h, 0, 1), deckStone); m.receiveShadow = true; kit.add(m);
    // Risers only where there is a step: the line from the corner to where this tread meets the slope.
    const from = inner.findIndex(([x, z]) => above(x, z) - tread(k) > .01);
    if (from >= 0) kit.add(new T.Mesh(skirt(inner.slice(from), above, tread(k) - .1, false), wall));
    if (k === treads) kit.add(new T.Mesh(skirt(outer, h, BOTTOM, false), wall));
    for (let i = 1; i < inner.length; i++) {
      const [a, b] = [inner[i - 1], inner[i]], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, top = above(x, z);
      if (top - tread(k) < .16) continue; // the tread has run out into the slope
      const g = new T.Group(), yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]); g.position.set(x, top, z); g.rotation.y = yaw; kit.add(g);
      box(g, [Math.hypot(b[0] - a[0], b[1] - a[1]) + .05, .08, .46], [0, .03, 0], seat, 0);
      if ((i * 7 + k * 5) % 9 < 2) seated.push([x, top + .07, z, yaw + Math.PI]);
    }
  }
  return { seated, foot: stepLine(treads), footGround: stepGround(treads), stepLine, tread };
}
