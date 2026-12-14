// Centre lines of a plan mask (scripts/bake2027Map.mjs): thins the mask to one-cell lines (Zhang–Suen), cuts them at junctions,
// prunes short spurs (after closing gaps of `fill` cells), simplifies each piece and chains pieces straight on through junctions, so a street keeps going across
// a crossing. `node scripts/planLines.mjs --self-test` checks a plus-shaped crossing and a ring.

/** Grows (`grow` true) or shrinks `mask` by `r` cells (square), returning a new mask. */
function morph(mask, w, h, r, grow) {
  const pass = (src, horizontal) => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = grow ? 0 : 1;
      for (let k = -r; k <= r && (grow ? !v : v); k++) {
        const a = horizontal ? x + k : x, b = horizontal ? y : y + k;
        const s = a < 0 || b < 0 || a >= w || b >= h ? 0 : src[b * w + a];
        v = grow ? s : s && v;
      }
      out[y * w + x] = v;
    }
    return out;
  };
  return pass(pass(mask, true), false);
}
/** Closes holes and gaps up to `2 r` cells across (a road's pavement strips with the carriageway between them read as one). */
export const close = (mask, w, h, r) => (r > 0 ? morph(morph(mask, w, h, r, true), w, h, r, false) : mask);

/** Thins `mask` (Uint8Array, 1 = in, `w` × `h`) in place to 8-connected one-cell lines. */
export function thin(mask, w, h) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : mask[y * w + x]);
  let changed = true; const kill = [];
  while (changed) {
    changed = false;
    for (const step of [0, 1]) {
      kill.length = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!mask[y * w + x]) continue;
        const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
        const b = p.reduce((s, v) => s + v, 0);
        if (b < 2 || b > 6) continue;
        let a = 0; for (let i = 0; i < 8; i++) if (!p[i] && p[(i + 1) % 8]) a++;
        if (a !== 1) continue;
        if (step === 0 ? p[0] * p[2] * p[4] || p[2] * p[4] * p[6] : p[0] * p[2] * p[6] || p[0] * p[4] * p[6]) continue;
        kill.push(y * w + x);
      }
      for (const i of kill) mask[i] = 0;
      if (kill.length) changed = true;
    }
  }
  return mask;
}

const N8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
/** Pieces of a thinned mask between junctions and ends: arrays of [x, y] cells. */
export function pieces(mask, w, h) {
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1;
  // m-adjacency: a diagonal neighbour counts only where no 4-neighbour already links the two, so a staircase is a plain line.
  const around = (x, y) => N8.filter(([dx, dy]) => on(x + dx, y + dy) && !(dx && dy && (on(x + dx, y) || on(x, y + dy)))).map(([dx, dy]) => [x + dx, y + dy]);
  const node = (x, y) => around(x, y).length !== 2;
  const used = new Set(), key = (x, y, a, b) => (y * w + x) * 8 + N8.findIndex(([dx, dy]) => dx === a - x && dy === b - y);
  const out = [];
  const walk = (x, y, nx, ny) => {
    const path = [[x, y]]; let px = x, py = y, cx = nx, cy = ny;
    used.add(key(px, py, cx, cy));
    for (;;) {
      path.push([cx, cy]); used.add(key(cx, cy, px, py));
      if (node(cx, cy) || (cx === x && cy === y)) break;
      const next = around(cx, cy).find(([a, b]) => !(a === px && b === py));
      if (!next || used.has(key(cx, cy, next[0], next[1]))) break;
      used.add(key(cx, cy, next[0], next[1]));
      px = cx; py = cy; [cx, cy] = next;
    }
    return path;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && node(x, y))
    for (const [a, b] of around(x, y)) if (!used.has(key(x, y, a, b))) out.push(walk(x, y, a, b));
  // Rings with no junction at all.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y) && !node(x, y)) {
    const [a, b] = around(x, y)[0];
    if (!used.has(key(x, y, a, b))) out.push(walk(x, y, a, b));
  }
  return out;
}

/** Ramer–Douglas–Peucker on [x, y] points. */
export function simplify(points, eps) {
  if (points.length < 3) return points;
  const [fx, fy] = points[0], [lx, ly] = points[points.length - 1];
  if (fx === lx && fy === ly) {
    // A closed ring: split at its farthest point from the start.
    let far = 0; points.forEach(([x, y], i) => { if (Math.hypot(x - fx, y - fy) > Math.hypot(points[far][0] - fx, points[far][1] - fy)) far = i; });
    return [...simplify(points.slice(0, far + 1), eps).slice(0, -1), ...simplify(points.slice(far), eps)];
  }
  const [ax, ay] = points[0], [bx, by] = points[points.length - 1], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
  let worst = 0, at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const d = Math.abs((points[i][0] - ax) * dy - (points[i][1] - ay) * dx) / len;
    if (d > worst) { worst = d; at = i; }
  }
  if (worst <= eps) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, at + 1), eps).slice(0, -1), ...simplify(points.slice(at), eps)];
}

const length = line => line.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0), 0);
/** Lines (world [x, z] points) of the cells of `mask` that are 1: thinned, cut, spurs under `spur` m pruned, simplified to `eps` m,
 *  chained straight through junctions (within `turn` radians of straight) and kept from `min` m up. `cell` metres, origin (x0, z0). */
export function planLines(mask, w, h, { x0, z0, cell }, { spur = 25, eps = 1.5, turn = .5, min = 60, fill = 2 } = {}) {
  mask = thin(close(mask, w, h, fill), w, h);
  let raw = pieces(mask, w, h).map(p => p.map(([x, y]) => [x0 + (x + .5) * cell, z0 + (y + .5) * cell]));
  // A junction thins to a small cluster of cells, so piece ends within `3 cell` of each other count as one junction.
  const near = cell * 3, ids = [];
  const end = p => { const hit = ids.find(([x, z]) => Math.hypot(x - p[0], z - p[1]) <= near); if (hit) return hit[2]; ids.push([p[0], p[1], ids.length]); return ids.length - 1; };
  // Prune spurs (a piece with a free end) shorter than `spur`, until none are left.
  for (let pass = 0; pass < 6; pass++) {
    const degree = new Map();
    for (const p of raw) for (const q of [p[0], p[p.length - 1]]) degree.set(end(q), (degree.get(end(q)) ?? 0) + 1);
    const before = raw.length;
    raw = raw.filter(p => !(length(p) < spur && (degree.get(end(p[0])) === 1 || degree.get(end(p[p.length - 1])) === 1)));
    if (raw.length === before) break;
  }
  const lines = raw.map(p => simplify(p, eps)).filter(p => p.length >= 2 && length(p) > cell * 1.5);
  // Chain: at each junction pair the two most opposite pieces while they run within `turn` of straight.
  const ends = new Map();
  lines.forEach((p, i) => { for (const [k, tip] of [[0, p[0]], [1, p[p.length - 1]]]) { const id = end(tip); ends.set(id, [...(ends.get(id) ?? []), [i, k]]); } });
  const heading = (p, k) => { const a = k ? p[p.length - 1] : p[0], b = k ? p[p.length - 2] : p[1]; return Math.atan2(a[1] - b[1], a[0] - b[0]); }; // outward at that end
  const next = new Map();
  for (const list of ends.values()) {
    const pairs = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const [a, ka] = list[i], [b, kb] = list[j];
      if (a === b) continue;
      const d = Math.abs(((heading(lines[a], ka) - heading(lines[b], kb)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
      if (Math.PI - d <= turn) pairs.push([Math.PI - d, list[i], list[j]]);
    }
    pairs.sort((p, q) => p[0] - q[0]);
    for (const [, x, y] of pairs) {
      const kx = x.join(), ky = y.join();
      if (next.has(kx) || next.has(ky)) continue;
      next.set(kx, y); next.set(ky, x);
    }
  }
  const done = new Set(), out = [];
  for (let i = 0; i < lines.length; i++) {
    if (done.has(i)) continue;
    // Walk back to a chain end, then forward collecting.
    let [cur, k] = [i, 0], guard = 0;
    while (next.has(`${cur},${k}`) && guard++ < lines.length) { const [n, nk] = next.get(`${cur},${k}`); if (n === i) break; cur = n; k = 1 - nk; }
    const chain = []; let [c, ck] = [cur, k]; guard = 0;
    for (;;) {
      if (done.has(c) || guard++ > lines.length) break;
      done.add(c);
      const p = ck === 0 ? lines[c] : [...lines[c]].reverse();
      chain.push(...(chain.length ? p.slice(1) : p));
      const link = next.get(`${c},${1 - ck}`);
      if (!link) break;
      [c, ck] = link;
    }
    if (length(chain) >= min) out.push(chain.map(([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10]));
  }
  return out;
}

if (process.argv.includes('--self-test')) {
  const w = 120, h = 120, mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((Math.abs(x - 60) < 3 && y > 5 && y < 115) || (Math.abs(y - 60) < 3 && x > 5 && x < 115)) mask[y * w + x] = 1;
  const plus = planLines(mask, w, h, { x0: 0, z0: 0, cell: 1 }, { min: 50 });
  if (plus.length !== 2 || plus.some(l => length(l) < 100)) throw Error('plus: two straight streets through the crossing, got ' + JSON.stringify(plus.map(length)));
  const ring = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = Math.hypot(x - 60, y - 60); if (r > 37 && r < 42) ring[y * w + x] = 1; }
  const loop = planLines(ring, w, h, { x0: 0, z0: 0, cell: 1 }, { min: 50 });
  if (loop.length !== 1 || length(loop[0]) < 200) throw Error('ring: one closed line, got ' + JSON.stringify(loop.map(length)));
  console.log('planLines: ok');
}
