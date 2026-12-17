// Paint analysis for the 2027 street furniture bake (scripts/bake2027Furniture.mjs): finds the zebra crossings and stop lines the
// team painted on the 2027 road meshes, in top-down masks of those meshes (0 none, 1 asphalt, 2 paint, 3 kerb / footway paving).
// Pure functions: the bake feeds them masks it renders in the browser; tests/streetFurniture27.test.ts runs them on synthetic masks.

/** A square mask `span` metres across centred on (x, z), `n` × `n` cells, row 0 at z − span / 2; `data` one class per cell as '0'–'3'. */
export const maskAt = m => {
  const res = m.span / m.n, x0 = m.x - m.span / 2, z0 = m.z - m.span / 2;
  return (x, z) => {
    const c = Math.floor((x - x0) / res), r = Math.floor((z - z0) / res);
    return c < 0 || r < 0 || c >= m.n || r >= m.n ? -1 : m.data.charCodeAt(r * m.n + c) - 48;
  };
};

/** Painted blobs: centre, long axis `u`, length L and width W (PCA extents), area (m²). */
export function components(m) {
  const N = m.n, res = m.span / N, x0 = m.x - m.span / 2, z0 = m.z - m.span / 2, D = m.data;
  const paint = i => D.charCodeAt(i) === 50, seen = new Uint8Array(N * N), out = [];
  for (let i = 0; i < N * N; i++) {
    if (seen[i] || !paint(i)) continue;
    const queue = [i], px = []; seen[i] = 1;
    while (queue.length) {
      const j = queue.pop(); px.push(j);
      const r = (j / N) | 0, c = j % N;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const R = r + a, C = c + b; if (R < 0 || C < 0 || R >= N || C >= N) continue;
        const k = R * N + C; if (!seen[k] && paint(k)) { seen[k] = 1; queue.push(k); }
      }
    }
    if (px.length < 16 || px.length > 40000) continue;
    const X = j => x0 + (j % N + .5) * res, Z = j => z0 + (((j / N) | 0) + .5) * res;
    let sx = 0, sz = 0; for (const j of px) { sx += X(j); sz += Z(j); }
    const cx = sx / px.length, cz = sz / px.length;
    let a = 0, b = 0, c = 0; for (const j of px) { const x = X(j) - cx, z = Z(j) - cz; a += x * x; b += x * z; c += z * z; }
    const th = .5 * Math.atan2(2 * b, a - c), ux = Math.cos(th), uz = Math.sin(th);
    let l0 = 1e9, l1 = -1e9, w0 = 1e9, w1 = -1e9;
    for (const j of px) { const x = X(j) - cx, z = Z(j) - cz, l = x * ux + z * uz, w = -x * uz + z * ux; l0 = Math.min(l0, l); l1 = Math.max(l1, l); w0 = Math.min(w0, w); w1 = Math.max(w1, w); }
    out.push({ cx, cz, u: [ux, uz], L: l1 - l0 + res, W: w1 - w0 + res, area: px.length * res * res });
  }
  return out;
}

/** Zebra crossings: rows of ≥ 3 parallel stripes (2–6.5 m × 0.3–0.9 m, cell edges included) no more than 1.9 m apart. Each band: centre, stripe direction `s`
 *  (the traffic's), row direction `e` (the walk's), span along e, depth along s, kerbs along e (asphalt either side of the centre) and the
 *  stop lines found 0.5–5 m beyond either edge (a solid painted run along e of 1.5 m or more, at most 1 m thick). */
export function crossings(m) {
  const res = m.span / m.n, at = maskAt(m);
  const stripes = components(m).filter(s => s.L >= 2 && s.L <= 6.5 && s.W >= .3 && s.W <= .9 && s.area > .6 * s.L * s.W);
  const used = new Set(), bands = [];
  for (const s of stripes) {
    if (used.has(s)) continue;
    const group = [s]; used.add(s);
    for (let k = 0; k < group.length; k++) for (const t of stripes) {
      const g = group[k]; if (used.has(t) || Math.abs(g.u[0] * t.u[0] + g.u[1] * t.u[1]) < .985) continue;
      const dx = t.cx - g.cx, dz = t.cz - g.cz;
      if (Math.abs(dx * g.u[0] + dz * g.u[1]) < 1.2 && Math.abs(-dx * g.u[1] + dz * g.u[0]) < 1.9) { used.add(t); group.push(t); }
    }
    if (group.length < 3) continue;
    const sdir = group[0].u, e = [-sdir[1], sdir[0]];
    const cx = group.reduce((a, g) => a + g.cx, 0) / group.length, cz = group.reduce((a, g) => a + g.cz, 0) / group.length;
    let e0 = 1e9, e1 = -1e9; for (const g of group) { const v = (g.cx - cx) * e[0] + (g.cz - cz) * e[1]; e0 = Math.min(e0, v - .25); e1 = Math.max(e1, v + .25); }
    const depth = group.reduce((a, g) => a + g.L, 0) / group.length;
    bands.push({ x: cx + e[0] * (e0 + e1) / 2, z: cz + e[1] * (e0 + e1) / 2, s: sdir, e, span: e1 - e0, depth, stripes: group.length });
  }
  const road = v => v === 1 || v === 2;
  for (const b of bands) {
    let lo = 0, hi = 0;
    while (lo > -40 && road(at(b.x + b.e[0] * (lo - res), b.z + b.e[1] * (lo - res)))) lo -= res;
    while (hi < 40 && road(at(b.x + b.e[0] * (hi + res), b.z + b.e[1] * (hi + res)))) hi += res;
    b.kerb = [lo, hi];
    b.stops = [];
    for (const side of [1, -1]) {
      let best = null;
      for (let o = b.depth / 2 + .5; o <= b.depth / 2 + 5; o += res) {
        const ox = b.x + b.s[0] * o * side, oz = b.z + b.s[1] * o * side;
        let run = 0, start = 0, longest = null;
        for (let t = lo; t <= hi + res; t += res) {
          if (at(ox + b.e[0] * t, oz + b.e[1] * t) === 2) { if (!run) start = t; run += res; }
          else { if (run >= 1.5 && (!longest || run > longest.len)) longest = { len: run, a: start, b: t }; run = 0; }
        }
        // A stop line spans one carriageway at most (a one-way carriageway kerb to island); 16 m or more is no stop line.
        if (!longest || longest.len > 16) { if (best) break; continue; }
        if (!best) best = { o0: o, o1: o, a: longest.a, b: longest.b };
        else if (o - best.o1 <= res * 1.5) { best.o1 = o; best.a = Math.min(best.a, longest.a); best.b = Math.max(best.b, longest.b); }
        else break;
      }
      if (best && best.o1 - best.o0 <= 1) {
        const o = (best.o0 + best.o1) / 2;
        b.stops.push({ side, offset: o, a: best.a, b: best.b, x: b.x + b.s[0] * o * side + b.e[0] * (best.a + best.b) / 2, z: b.z + b.s[1] * o * side + b.e[1] * (best.a + best.b) / 2 });
      }
    }
  }
  return bands;
}

/** Bands found in overlapping tiles merged (centres within 2 m and parallel). */
export function mergeBands(list) {
  const out = [];
  for (const b of list) {
    const twin = out.find(o => Math.hypot(o.x - b.x, o.z - b.z) < 2 && Math.abs(o.s[0] * b.s[0] + o.s[1] * b.s[1]) > .97);
    if (!twin) out.push(b);
    else if (b.stripes + b.stops.length * 4 > twin.stripes + twin.stops.length * 4) out[out.indexOf(twin)] = b;
  }
  return out;
}

/** Single-link clusters of crossings, links up to `reach` metres between band centres. */
export function clusterBands(bands, reach = 34) {
  const parent = bands.map((_, i) => i), find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < bands.length; i++) for (let j = i + 1; j < bands.length; j++)
    if (Math.hypot(bands[i].x - bands[j].x, bands[i].z - bands[j].z) < reach) parent[find(i)] = find(j);
  const groups = new Map();
  bands.forEach((b, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(b); });
  return [...groups.values()];
}
