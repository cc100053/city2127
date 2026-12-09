// Living-city B1 rework (reviewer round 2, 2026-12-06; docs/BLOCK_PATTERN.md §2): a district block the urban fill could not build was left
// as bare paving, and turning them all into lawn broke "city realism comes before lush greenery" (docs/ART.md). Each one now takes an
// urban use by place: a pod park under the guideway, low uses (courts, a street market, pod parks, a delivery yard) inside the hero's open
// zone, and mid-rise blocks, yards, pod parks, school courts and markets beyond it. A block holding a terraced grove is a park. Every item
// stands only on open landscape clear of lots, landmarks and modelled streets, so a block cut by a structure keeps just the part that fits.
// Static, so each finish is one merged mesh.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { leaf, paint, trim } from './cityRig.ts';
import { hash } from './coastalCanopy.ts';
import { inWestPilot, URBAN_FILL } from './layout.ts';
import { inHeroClear } from './megaFootprints.ts';
import { HERO_POSITION } from './heroCamera.ts';
import { fillWorld, type FillCell } from './urbanFill.ts';

/** West pilot pocket park (rex 2026-12-09, Gemini target road-fix-a): a lawn crossed corner to corner by two paved paths that meet at a
 * round paved square. True where (s, t), metres from the block centre along and across the grid, is path or square, not lawn. */
export function pocketParkPaved(s: number, t: number) {
  const u = s / (LA / 2), v = t / (LB / 2), half = 1.6 / Math.min(LA, LB) * 2; // 3.2 m wide paths
  return Math.hypot(s, t) < 7 || Math.abs(u - v) < half || Math.abs(u + v) < half;
}

export type BlockUse = 'park' | 'pods' | 'market' | 'yard' | 'court' | 'block';
/** A spare block: grid indices, centre in grid metres and world, and whether a terraced grove stands in it. */
export type SpareBlock = { i: number; j: number; a: number; b: number; x: number; z: number; grove: boolean };
export type UsedBlock = SpareBlock & { use: BlockUse; variant: number; items: number };

const [UX, UZ] = URBAN_FILL.axis, [PU, PV] = URBAN_FILL.pitch, LA = PU - URBAN_FILL.street, LB = PV - URBAN_FILL.street;
const YAW = Math.atan2(-UZ, UX), HERO_OPEN = 400;
const white = paint('#eeebe4', .6), glass = new T.MeshStandardMaterial({ color: '#8fa9b8', roughness: .22, metalness: .38, name: 'block-use-glass' });
const pod = paint('#f6f5f1', .3, .1), bay = paint('#f3f2ee', .5), dark = paint('#34444f', .35, .3), mint = paint('#7fd6c4', .4);
const awnings = ['#e9a28b', '#8fc9c0', '#e8c37a', '#9db7d8', '#c9b6d9'].map(c => paint(c, .7));
const courts = [paint('#7aa58f', .8), paint('#c98a6b', .8), paint('#6f93b5', .8)];
const crates = ['#c9c2b3', '#9fb3bf', '#d4b48c'].map(c => paint(c, .7));
// A mid-rise block that cannot stand (its lot is not open to the sky) falls to the next use in order, a school court.
const ORDER: Record<'hero' | 'city', BlockUse[]> = { hero: ['court', 'market', 'pods', 'park'], city: ['block', 'court', 'pods', 'market', 'yard'] };
const WEIGHTS: Record<'hero' | 'city', number[]> = { hero: [.32, .3, .26, .12], city: [.36, .2, .18, .14, .12] };

/** Ground at 1 m over the district's box, rasterised once from every solid's triangles (a ray per test cost minutes at load): the
 * landscape's height, the top of anything else standing below 8 m (blocked where it rises over the lawn) (structures, piers, forecourts, footways, streets, water) and
 * `covered` where something passes overhead. `open(x, z)` is the landscape height on unblocked ground, or null. */
export function groundRaster(solids: readonly T.Mesh[], box: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  const X0 = Math.floor(box.minX), Z0 = Math.floor(box.minZ), NX = Math.ceil(box.maxX) - X0, NZ = Math.ceil(box.maxZ) - Z0;
  const height = new Float32Array(NX * NZ).fill(NaN), top = new Float32Array(NX * NZ).fill(-Infinity), covered = new Uint8Array(NX * NZ);
  const v = new T.Vector3(), bounds = new T.Box3();
  for (const mesh of solids) {
    bounds.setFromObject(mesh);
    // Off the box, or a dome or plate wider than the city (sky, the water under the landscape) that is never an obstacle.
    if (bounds.max.x < box.minX || bounds.min.x > box.maxX || bounds.max.z < box.minZ || bounds.min.z > box.maxZ || bounds.max.x - bounds.min.x > 2500) continue;
    const material = mesh.material, land = !Array.isArray(material) && material.name === 'landscape';
    const pos = mesh.geometry.getAttribute('position'), index = mesh.geometry.index, n = index ? index.count : pos.count;
    const w = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) { v.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld); w[k * 3] = v.x; w[k * 3 + 1] = v.y; w[k * 3 + 2] = v.z; }
    for (let t = 0; t + 2 < n; t += 3) {
      const i0 = (index ? index.getX(t) : t) * 3, i1 = (index ? index.getX(t + 1) : t + 1) * 3, i2 = (index ? index.getX(t + 2) : t + 2) * 3;
      const ax = w[i0], ay = w[i0 + 1], az = w[i0 + 2], bx = w[i1], by = w[i1 + 1], bz = w[i1 + 2], cx = w[i2], cy = w[i2 + 1], cz = w[i2 + 2];
      const minY = Math.min(ay, by, cy);
      if (land ? minY > 3 : false) continue;
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - X0)), x1 = Math.min(NX - 1, Math.floor(Math.max(ax, bx, cx) - X0));
      const z0 = Math.max(0, Math.floor(Math.min(az, bz, cz) - Z0)), z1 = Math.min(NZ - 1, Math.floor(Math.max(az, bz, cz) - Z0));
      if (x0 > x1 || z0 > z1) continue;
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz), thin = Math.abs(d) < 1e-6;
      for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
        const px = X0 + i + .5, pz = Z0 + j + .5, k = j * NX + i;
        let l1 = 1, l2 = 0, l3 = 0;
        if (!thin) { l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d; l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d; l3 = 1 - l1 - l2;
          // A wall or a sliver covers the cells its edges cross; a broad face only the cells whose centre it holds.
          const area = Math.abs(d) / 2; if (area > 1 && (l1 < -.02 || l2 < -.02 || l3 < -.02)) continue; }
        if (land) { const y = thin ? Math.max(ay, by, cy) : l1 * ay + l2 * by + l3 * cy; if (!(height[k] >= y)) height[k] = y; }
        else if (minY < 8) { const y = thin ? Math.max(ay, by, cy) : Math.min(8, l1 * ay + l2 * by + l3 * cy); if (y > top[k]) top[k] = y; } else covered[k] = 1;
      }
    }
  }
  const at = (x: number, z: number) => { const i = Math.floor(x - X0), j = Math.floor(z - Z0); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; };
  return {
    // Blocked where a surface other than landscape lies on or above the lawn (water and the plate below it do not count).
    open: (x: number, z: number) => { const k = at(x, z); return k < 0 || !(height[k] < 3) || top[k] > height[k] + .02 ? null : height[k]; },
    sky: (x: number, z: number) => { const k = at(x, z); return k >= 0 && !covered[k]; },
    /** The top of a low paved pad (under 1.2 m, a skyway landing or plaza slab) standing on the lawn here, or null. */
    pad: (x: number, z: number) => { const k = at(x, z); return k < 0 || !(height[k] < 3) || !(top[k] > height[k] + .02 && top[k] < 1.2) ? null : top[k]; },
  };
}

/** `lotOpen(block)`: the whole lot is open to the sky (for a mid-rise block). `nearGuideway(x, z)`: under or beside the viaduct. */
export function planBlockUses(blocks: readonly SpareBlock[], lotOpen: (b: SpareBlock) => boolean, nearGuideway: (x: number, z: number) => boolean): UsedBlock[] {
  const used = new Map<string, BlockUse>(), out: UsedBlock[] = [];
  for (const blk of [...blocks].sort((p, q) => p.i - q.i || p.j - q.j)) {
    const variant = Math.floor(hash(blk.i * 3.7 + blk.j * 9.1 + 5) * 3);
    let use: BlockUse;
    if (blk.grove) use = 'park';
    else if (nearGuideway(blk.x, blk.z)) use = hash(blk.i * 5.1 + blk.j * 2.3) < .6 ? 'pods' : 'market'; // pod parks and a street market under the viaduct
    else {
      const zone = Math.hypot(blk.x - HERO_POSITION[0], blk.z - HERO_POSITION[2]) < HERO_OPEN || inHeroClear(blk.x, blk.z, 10) ? 'hero' : 'city';
      const order = ORDER[zone], w = WEIGHTS[zone], r = hash(blk.i * 7.31 + blk.j * 13.7 + 11);
      let k = 0; for (let acc = w[0]; r > acc && k < w.length - 1;) acc += w[++k];
      // No three blocks of one use in a row along either grid direction (§2).
      for (let n = 0; n < order.length; n++) {
        const u = order[(k + n) % order.length];
        if (u === 'block' && !lotOpen(blk)) continue;
        const row = (di: number, dj: number) => used.get(`${blk.i - di},${blk.j - dj}`) === u && used.get(`${blk.i - 2 * di},${blk.j - 2 * dj}`) === u;
        if (row(1, 0) || row(0, 1)) continue;
        use = u; break;
      }
      use ??= 'yard';
      if (use === 'yard' && inWestPilot(blk.x, blk.z)) use = 'park'; // west pilot: a pocket park instead of a delivery yard
    }
    used.set(`${blk.i},${blk.j}`, use);
    out.push({ ...blk, use, variant, items: 0 });
  }
  return out;
}

/** Builds every block's use. Mid-rise blocks come back as fill cells for `buildUrbanFill`; `ground` (open landscape height or null)
 * keeps each item on open ground. */
export function buildBlockUses(blocks: UsedBlock[], ground: (x: number, z: number) => number | null) {
  const parts = new Map<T.Material, T.BufferGeometry[]>(), m = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), YAW), one = new T.Vector3(1, 1, 1);
  const add = (material: T.Material, g: T.BufferGeometry) => (parts.get(material) ?? parts.set(material, []).get(material)!).push(g.index ? g.toNonIndexed() : g);
  /** Ground under an la × lb footprint at grid (a, b), or null if any corner or the centre is not clear. */
  const foot = (a: number, b: number, la: number, lb: number) => {
    let y = -Infinity;
    for (const [s, t] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = fillWorld(a + s * la / 2, b + t * lb / 2), g = ground(p.x, p.z);
      if (g === null) return null; y = Math.max(y, g);
    }
    return y;
  };
  const box = (material: T.Material, a: number, b: number, y: number, la: number, lb: number, h: number) => {
    const { x, z } = fillWorld(a, b); add(material, new T.BoxGeometry(la, h, lb).applyMatrix4(m.compose(new T.Vector3(x, y + h / 2, z), q, one)));
  };
  const cells: FillCell[] = [], trees: { position: number[]; scale: number; type: string }[] = [];
  /** A street tree for `plantCanopy` (Blender axes, as the fill's trees). */
  const tree = (ta: number, tb: number, y: number, scale: number) => { const { x, z } = fillWorld(ta, tb); trees.push({ position: [x, -z, y], scale, type: 'broadleaf' }); };
  for (const blk of blocks) {
    const pilot = inWestPilot(blk.x, blk.z);
    const { a, b, variant: v } = blk, h = (k: number) => hash(blk.i * 17.3 + blk.j * 5.9 + k);
    /** Places one item if its footprint is clear; `draw(y)` builds it on that ground. */
    const item = (ia: number, ib: number, la: number, lb: number, draw: (y: number) => void) => { const y = foot(ia, ib, la, lb); if (y !== null) { draw(y + .04); blk.items++; } };
    const build = (use: BlockUse) => {
    if (use === 'block') {
      const y = foot(a, b, LA, LB);
      if (y !== null) { cells.push({ a, b, x: blk.x, z: blk.z, ground: y + .06, kind: v === 0 ? 'slab' : 'court', streets: [false, false, false, false] }); blk.items++; }
    } else if (use === 'pods') {
      // Two rows of bays either side of a drive aisle; pods in about two bays of three, a charging post between pairs; variant 2 roofs a
      // row with a solar canopy. Variant 1 turns the rows across the block.
      const across = v === 1, n = across ? 5 : 11, span = across ? LB : LA, deep = across ? LA : LB, W = 2.9, D = 5.4;
      for (const side of [-1, 1]) for (let k = 0; k < n; k++) {
        const s = (k - (n - 1) / 2) * W, t = side * (deep / 2 - D / 2 - 1.5);
        if (Math.abs(s) > span / 2 - 2) continue;
        const [ia, ib, la, lb] = across ? [t, s, D, W] : [s, t, W, D];
        // West pilot: every fourth bay is a planted island with a tree, so a pod park reads as a shaded square, not a grey lot.
        if (pilot && k % 4 === 1) { item(a + ia, b + ib, la, lb, y => { box(trim, a + ia, b + ib, y, la - .3, lb - .3, .3); box(leaf, a + ia, b + ib, y + .3, la - .6, lb - .6, .08); tree(a + ia, b + ib, y + .38, .5); }); continue; }
        item(a + ia, b + ib, la, lb, y => {
          box(bay, a + ia + (across ? 0 : W / 2), b + ib + (across ? W / 2 : 0), y, across ? D : .12, across ? .12 : D, .03);
          if (h(k * 2 + side) < .68) {
            const p = fillWorld(a + ia, b + ib), body = new T.CapsuleGeometry(.95, 2.4, 4, 12).rotateZ(Math.PI / 2).scale(1, .78, 1.05);
            add(pod, body.applyMatrix4(m.compose(new T.Vector3(p.x, y + .85, p.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), YAW + (across ? 0 : Math.PI / 2)), one)));
            const cab = new T.CapsuleGeometry(.62, 1.2, 4, 10).rotateZ(Math.PI / 2).scale(1, .6, 1);
            add(glass, cab.applyMatrix4(m.compose(new T.Vector3(p.x, y + 1.35, p.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), YAW + (across ? 0 : Math.PI / 2)), one)));
          }
          if (k % 2 === 0) { const ca = a + ia + (across ? -side * (D / 2 + .4) : 0), cb = b + ib + (across ? 0 : -side * (D / 2 + .4)); box(white, ca, cb, y, .35, .35, 1.3); box(mint, ca, cb, y + 1.3, .38, .38, .12); }
          if (v === 2 && side === 1) box(dark, a + ia, b + ib, y + 3.1, across ? D + .6 : W, across ? W : D + .6, .12);
        });
      }
      if (v === 2) for (let k = 0; k < n; k += 3) { const s = (k - (n - 1) / 2) * W, t = deep / 2 - D / 2 - 1.5; item(a + (across ? t : s), b + (across ? s : t), .3, .3, y => box(white, a + (across ? t : s), b + (across ? s : t), y, .2, .2, 3.1)); }
    } else if (use === 'market') {
      // Stalls along two lanes: counter, slim posts and a coloured awning; variant 1 puts them under one long white canopy hall.
      const cols = v === 2 ? 4 : 6, palette = awnings.slice(v, v + 3);
      if (v === 1) item(a, b, LA - 6, 9, y => { box(trim, a, b, y + 4.2, LA - 6, 9, .25); for (let s = -(LA - 6) / 2 + .5; s <= (LA - 6) / 2; s += 5.5) for (const t of [-4.2, 4.2]) box(white, a + s, b + t, y, .25, .25, 4.2); });
      for (const t of [-1, 1]) for (let k = 0; k < cols; k++) {
        const sa = a + (k - (cols - 1) / 2) * (LA - 6) / cols, sb = b + t * (v === 1 ? 2.6 : 6.5);
        item(sa, sb, 3.2, 2.6, y => {
          box(white, sa, sb, y, 3, 1, 1); box(crates[k % 3], sa, sb + t * .4, y + 1, 2.4, .5, .25);
          if (v !== 1) { box(palette[k % palette.length], sa, sb, y + 2.6, 3.4, 2.8, .14); for (const s of [-1.5, 1.5]) box(white, sa + s, sb - t * 1.2, y, .1, .1, 2.6); }
        });
      }
      for (let k = 0; k < 3; k++) { const ta = a + (h(k) - .5) * (LA - 8), tb = b + (v === 1 ? 10 : 0) * (h(k + 3) < .5 ? -1 : 1); item(ta, tb, 1.6, 1.6, y => { box(white, ta, tb, y, 1.2, 1.2, .75); box(leaf, ta, tb, y + .75, 1, 1, .35); }); }
    } else if (use === 'yard') {
      // A delivery yard: a low depot with roller doors on the yard side, marked loading bays, parked delivery pods and stacked crates.
      const side = h(1) < .5 ? -1 : 1, da = a + side * (LA / 2 - 8);
      item(da, b, 14, LB - 6, y => {
        box(white, da, b, y, 14, LB - 6, 5.4); box(trim, da, b, y + 5.4, 14.6, LB - 5.4, .4); box(leaf, da, b, y + 5.8, 12, LB - 9, .3);
        for (let s = -(LB - 6) / 2 + 3.5; s < (LB - 6) / 2 - 2; s += 5) box(dark, da - side * 7.02, b + s, y, .1, 3.4, 3.6);
      });
      for (let s = -(LB - 6) / 2 + 3.5; s < (LB - 6) / 2 - 2; s += 5) {
        const ba = da - side * 13; item(ba, b + s, 9, 3.4, y => {
          box(bay, ba, b + s - 1.7, y, 9, .12, .03); box(bay, ba, b + s + 1.7, y, 9, .12, .03);
          if (h(s) < .6) { box(pod, ba + side * 1.5, b + s, y, 4.2, 1.9, 2.1); box(glass, ba - side * 1.1, b + s, y + 1.1, .9, 1.7, .8); }
        });
      }
      const ca = a - side * (LA / 2 - 4);
      for (let k = 0; k < 4 + v; k++) { const cb = b + (k - 2) * 2.6; item(ca, cb, 2.2, 2.2, y => { box(crates[(k + v) % 3], ca, cb, y, 2, 2, 1.1 + (k % 2) * 1.1); }); }
    } else if (use === 'park' && pilot && !blk.grove) {
      // Pocket park: trees round the edge and in a clump per lawn quarter, one in the square; the lawn and paths are the ground mask's.
      const ring = (la: number, lb: number, step: number) => { const out: [number, number][] = [];
        for (let s = -la; s <= la + .1; s += step) out.push([s, -lb], [s, lb]);
        for (let t = -lb + step; t < lb - .1; t += step) out.push([-la, t], [la, t]);
        return out; };
      const spots = [...ring(LA / 2 - 3.5, LB / 2 - 3.5, 7.5), [0, 0] as [number, number],
        ...[[-1, 0], [1, 0], [0, -1], [0, 1]].flatMap(([p, q]) => [[p * LA * .27, q * LB * .27], [p * LA * .27 + 3 * (q || 1), q * LB * .27 + 2.5 * (p || 1)]] as [number, number][])];
      spots.forEach(([s, t], k) => { if ((s || t) && pocketParkPaved(s, t)) return; const y = foot(a + s, b + t, 1.5, 1.5); if (y !== null) { tree(a + s, b + t, y, k ? .55 + h(k) * .25 : .8); blk.items++; } });
    } else if (use === 'court') {
      // A sports court with lines and a fence; variant 0 basketball (hoops), 1 futsal (goals), 2 a school court with its low school wing.
      const ca = v === 2 ? a - 5 : a, la = v === 2 ? LA - 14 : LA - 4, lb = LB - 6;
      item(ca, b, la, lb, y => {
        box(courts[v], ca, b, y, la, lb, .06);
        for (const t of [-1, 1]) { box(trim, ca, b + t * (lb / 2 - 1.5), y + .06, la - 3, .12, .01); box(trim, ca + t * (la / 2 - 1.5), b, y + .06, .12, lb - 3, .01); }
        box(trim, ca, b, y + .06, .12, lb - 3, .01);
        for (let s = -la / 2; s <= la / 2 + .1; s += 4) for (const t of [-1, 1]) box(white, ca + s, b + t * lb / 2, y, .12, .12, 3);
        for (let s = -lb / 2; s <= lb / 2 + .1; s += 4) for (const t of [-1, 1]) box(white, ca + t * la / 2, b + s, y, .12, .12, 3);
        for (const t of [-1, 1]) { box(trim, ca, b + t * lb / 2, y + 3, la, .1, .1); box(trim, ca + t * la / 2, b, y + 3, .1, lb, .1); }
        for (const t of [-1, 1]) {
          const ga = ca + t * (la / 2 - 2.2);
          if (v === 1) { box(white, ga, b - 1.5, y, .1, .1, 2); box(white, ga, b + 1.5, y, .1, .1, 2); box(white, ga, b, y + 2, .1, 3.1, .1); }
          else { box(white, ga + t * .8, b, y, .2, .2, 3.05); box(white, ga, b, y + 2.9, .1, 1.8, 1.05); }
        }
      });
      if (v === 2) { const sa = a + LA / 2 - 4.5; item(sa, b, 8, LB - 6, y => { box(glass, sa, b, y, 7.4, LB - 6.6, 4); box(white, sa, b, y + 4, 8, LB - 6, 3.6); box(glass, sa, b, y + 5, 8.2, LB - 5.8, 1.4); box(trim, sa, b, y + 7.6, 8.5, LB - 5.5, .4); box(leaf, sa, b, y + 8, 6.5, LB - 8, .3); }); }
    }
    };
    build(blk.use);
    // A block cut by a structure or forecourt keeps what fits: a court that cannot lie whole becomes half courts in the open corners,
    // and any other use that places nothing becomes a pod park, whose bays fit round obstacles one by one.
    if (blk.items === 0 && blk.use === 'court') for (const [s, t] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const qa = a + s * LA / 4, qb = b + t * LB / 4;
      item(qa, qb, LA / 2 - 2, LB / 2 - 2, y => {
        box(courts[(v + s + 2) % 3], qa, qb, y, LA / 2 - 2, LB / 2 - 2, .06);
        box(trim, qa, qb, y + .06, LA / 2 - 5, .12, .01); box(white, qa - s * (LA / 4 - 2.6), qb, y, .2, .2, 3.05); box(white, qa - s * (LA / 4 - 3.4), qb, y + 2.9, .1, 1.8, 1.05);
      });
    }
    if (blk.items === 0 && blk.use !== 'park') { blk.use = 'pods'; build('pods'); }
  }
  const root = new T.Group(); root.name = 'block-uses';
  for (const [material, list] of parts) {
    const mesh = new T.Mesh(mergeGeometries(list), material); list.forEach(g => g.dispose());
    mesh.name = 'block-uses'; mesh.receiveShadow = true; mesh.castShadow = material !== bay; root.add(mesh);
  }
  return { root, cells, trees };
}
