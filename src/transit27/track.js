// Guideway path, timetable and six-car pose for the 7500-type run. Pure functions, no three.js: the page and test_track.mjs share it.
// Plan coordinates are Blender's (x east, y north, z up, metres). city_report.json track_pts are plan points only (x, y), never a height:
// the running surface comes from the city mesh through setHeights().

export const T = { PITCH: 9, N: 6, AX: 2.6, HALF: 4.25, NOSE: 4.30, RT: .4725, RG: .10, GX: .60 /* guide wheels from the axle */, CX: .68 /* collector shoes, toward the car end */, TRACK: 1.7, DOOR: 2.15, TRAVEL: .55,
  VMAX: 60 / 3.6, ACC: .90, DEC: .80, LAT: .80, JERK_WIN: 1.4, DOOR_OPEN: 3.0, DOOR_CLOSE: 3.6, HOLD: 15, GATE_LAG: .4, LOCK: 1.2, PASS: 9, SWAP: 4 };

// ---- Daiba station site frame, copied from odaiba2027-daiba-station/daiba_site.py (read only): u toward Aomi, v north
const G = 34 * Math.PI / 180, CU = Math.cos(G), SU = Math.sin(G), O = [-254.669, -95.398];
export const W = (u, v) => [O[0] + u * CU - v * SU, O[1] + u * SU + v * CU];
export const UV = (x, y) => [(x - O[0]) * CU + (y - O[1]) * SU, -(x - O[0]) * SU + (y - O[1]) * CU];
const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
export const V_N = mean([[-282.09, -108.17], [-260.22, -93.62], [-232.81, -75.0]].map(p => UV(...p)[1]));
export const V_S = mean([[-254.51, -101.02], [-229.53, -83.98]].map(p => UV(...p)[1]));
export const GATE = { u: [0, 1, 2, 3, 4, 5].map(k => -22 + 9 * k), du: 2.25, w: 1.16 /* 1.30 m opening less the .07 m post overlap each side */, v: (V_N - V_S) / 2 - 1.29 - .12, floor: 15.20 };
export const STOP_U = .5;                                       // train centre: car centres land on u = -22 .. 23

export const STATIONS = [{ id: 'U06', ja: 'お台場海浜公園', at: [412.2, 350.1] }, { id: 'U07', ja: '台場', at: W(STOP_U, 0) }, { id: 'U08', ja: '東京国際クルーズターミナル', at: [-104.7, -596.0] }];

// ---------------------------------------------------------------- path
function resample(P, ds) {
  const out = [P[0]]; let need = ds;
  for (let i = 1; i < P.length; i++) { let [x0, y0] = P[i - 1]; const [x1, y1] = P[i]; let L = Math.hypot(x1 - x0, y1 - y0);
    while (L >= need) { const f = need / L; x0 += (x1 - x0) * f; y0 += (y1 - y0) * f; out.push([x0, y0]); L -= need; need = ds; } need -= L; }
  return out;
}
function smooth(P, n) { return P.map((p, i) => { const k = Math.min(n, i, P.length - 1 - i); let x = 0, y = 0; for (let j = -k; j <= k; j++) { x += P[i + j][0]; y += P[i + j][1]; } return [x / (2 * k + 1), y / (2 * k + 1)]; }); }

/** Corners of the polyline are rounded over about 3.5 m; smoothing the residual a second time keeps the path on the girder.
 * P: plan points in the direction of the model's +X (toward Toyosu). run: +1 when trains run that way, -1 when they run backwards along it. */
function makePath(id, P, run, raw) {
  const DS = .25, r0 = resample(P, DS), sm = a => smooth(smooth(a, 7), 7), r1 = sm(r0),
    q = resample(sm(r0.map((a, i) => [2 * a[0] - r1[i][0], 2 * a[1] - r1[i][1]])), DS), n = q.length, p = { id, ds: DS, n, run, raw, length: (n - 1) * DS };
  p.x = Float64Array.from(q, a => a[0]); p.y = Float64Array.from(q, a => a[1]); p.z = new Float64Array(n).fill(14.212); p.h = new Float64Array(n); p.k = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let h = Math.atan2(p.y[b] - p.y[a], p.x[b] - p.x[a]); if (i) { while (h - p.h[i - 1] > Math.PI) h -= 2 * Math.PI; while (h - p.h[i - 1] < -Math.PI) h += 2 * Math.PI; } p.h[i] = h; }
  const w = 12; for (let i = 0; i < n; i++) { const a = Math.max(0, i - w), b = Math.min(n - 1, i + w); p.k[i] = (p.h[b] - p.h[a]) / ((b - a) * DS); }   // curvature over 6 m
  return p;
}
export function at(p, s) {
  const f = Math.max(0, Math.min(p.n - 1.000001, s / p.ds)), i = Math.floor(f), t = f - i, m = a => a[i] + (a[i + 1] - a[i]) * t;
  return { x: m(p.x), y: m(p.y), z: m(p.z), h: m(p.h), k: m(p.k) };
}
export function nearest(p, x, y) { let b = 1e18, j = 0; for (let i = 0; i < p.n; i++) { const d = (p.x[i] - x) ** 2 + (p.y[i] - y) ** 2; if (d < b) { b = d; j = i; } } const c = Math.cos(p.h[j]), s = Math.sin(p.h[j]), dx = x - p.x[j], dy = y - p.y[j]; return { s: j * p.ds + dx * c + dy * s, d: Math.sqrt(b), lat: -dx * s + dy * c }; }

/** The two main lines through Daiba out of city_report.json: S = track 3 -> Daiba -> track 4 (toward Toyosu), N = track 0 -> Daiba -> track 1 (toward Shimbashi). */
export function buildPaths(report) {
  const t = report.detail_p4.viaduct.track_pts, end = p => UV(...p)[1],
    // Daiba is straight for the standing train (|u| <= 26.5); its line and the viaduct's ends differ by 0.01 - 0.22 m, taken up between |u| 26.5 and 34
    mid = (v, a, b) => { const o = []; for (let u = -33.5; u <= 33.5; u += .5) { const f = Math.max(0, (Math.abs(u) - 26.5) / 7.5), k = f * f * (3 - 2 * f); o.push(W(u, v + ((u < 0 ? a : b) - v) * k)); } return o; };
  const S = [...t[3], ...mid(V_S, end(t[4][0]), end(t[3].at(-1))).reverse(), ...t[4]], N = [...t[0], ...mid(V_N, end(t[0].at(-1)), end(t[1][0])), ...t[1]];
  const out = { S: makePath('S', S, 1, S), N: makePath('N', [...N].reverse(), -1, N) };
  for (const p of Object.values(out)) {
    p.stops = STATIONS.map(st => ({ ...st, s: nearest(p, ...(st.id === 'U07' ? W(STOP_U, p.id === 'S' ? V_S : V_N) : st.at)).s }));
    p.range = [p.stops[0].s - 45, p.stops[2].s + 45];
  }
  return out;
}
/** h(x, y, zRef) -> running surface height or null. Sampled under both tyre lines, then lightly smoothed (a tyre spans joints). */
export function setHeights(p, h) {
  const z = new Float64Array(p.n).fill(NaN); let miss = 0, rough = 0;
  for (let i = 0; i < p.n; i++) { const s = i * p.ds; if (s < p.range[0] - 5 || s > p.range[1] + 5) continue; const nx = -Math.sin(p.h[i]), ny = Math.cos(p.h[i]), v = [];
    for (const l of [-.85, .85]) { const g = h(p.x[i] + nx * l, p.y[i] + ny * l, 14.2); if (g != null) v.push(g); }
    if (v.length) z[i] = mean(v); else miss++; if (v.length === 2) rough = Math.max(rough, Math.abs(v[0] - v[1])); }
  let last = 14.212; for (let i = 0; i < p.n; i++) if (Number.isNaN(z[i])) z[i] = last; else last = z[i];
  for (let i = 0; i < p.n; i++) { let a = 0, c = 0; for (let j = Math.max(0, i - 4); j <= Math.min(p.n - 1, i + 4); j++) { a += z[j]; c++; } p.z[i] = a / c; }
  p.heights = { miss, crossDiff: rough }; return p;
}

// ---------------------------------------------------------------- one run between two stops
/** Distance table over time: curve limits for every axle of the train, forward / backward pass, then a moving average in time (limits jerk, keeps the stop exact). */
export function planRun(p, s0, s1, cap = T.VMAX) {
  const dir = Math.sign(s1 - s0), L = Math.abs(s1 - s0), D = .25, n = Math.max(2, Math.round(L / D)), d = L / n, v = new Float64Array(n + 1), half = T.PITCH * 2.5 + T.AX;
  const lim = new Float64Array(p.n); for (let i = 0; i < p.n; i++) lim[i] = Math.min(cap, T.VMAX, Math.sqrt(T.LAT / Math.max(1e-6, Math.abs(p.k[i]))));
  for (let i = 0; i <= n; i++) { const c = s0 + dir * i * d, a = Math.max(0, Math.floor((c - half) / p.ds)), b = Math.min(p.n - 1, Math.ceil((c + half) / p.ds)); let m = 1e9; for (let j = a; j <= b; j++) m = Math.min(m, lim[j]); v[i] = m; }
  v[0] = v[n] = 0;
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * T.ACC * d));
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * T.DEC * d));
  const tt = new Float64Array(n + 1); for (let i = 1; i <= n; i++) tt[i] = tt[i - 1] + 2 * d / (v[i] + v[i - 1]);
  const raw = t => { if (t <= 0) return 0; if (t >= tt[n]) return L; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (tt[m] <= t) a = m; else b = m; } const f = (t - tt[a]) / (tt[b] - tt[a]); const va = v[a], ac = (v[b] ** 2 - va ** 2) / (2 * d), u = f * (tt[b] - tt[a]); return Math.min(L, a * d + va * u + ac * u * u / 2); };
  const DT = .05, w = T.JERK_WIN, dur = tt[n] + w, m = Math.ceil(dur / DT), tab = new Float64Array(m + 2), sub = 14;
  for (let i = 0; i < tab.length; i++) { let a = 0; for (let k = 0; k < sub; k++) a += raw(i * DT - w * (k + .5) / sub); tab[i] = a / sub; }
  tab[m] = tab[m + 1] = L; return { dir, s0, s1, L, dur: m * DT, DT, tab };
}
function runAt(r, t) {
  const X = i => r.tab[Math.max(0, Math.min(r.tab.length - 1, i))], f = Math.max(0, t / r.DT), i = Math.floor(f), u = f - i;
  const V = j => j <= 0 || j >= r.tab.length - 2 ? 0 : (X(j + 1) - X(j - 1)) / (2 * r.DT), v0 = V(i), v1 = V(i + 1);
  return { s: r.s0 + r.dir * (X(i) + (X(i + 1) - X(i)) * u), v: v0 + (v1 - v0) * u, a: (v1 - v0) / r.DT };
}

// ---------------------------------------------------------------- timetable
/** The loop: U06 -> U07 -> U08 on the south track, change of track off-scene, U08 -> U07 -> U06 on the north track. */
export function makeService(paths, cap = T.VMAX) {
  const ev = [], open = T.LOCK * .7 + T.DOOR_OPEN + T.HOLD + T.DOOR_CLOSE + T.GATE_LAG + T.LOCK; let t = 0;
  const add = e => { e.t0 = t; t += e.T; ev.push(e); };
  for (const [id, order] of [['S', [0, 1, 2]], ['N', [2, 1, 0]]]) {
    const p = paths[id];
    order.forEach((k, i) => {
      const st = p.stops[k];
      add({ kind: 'dwell', line: id, st: k, s: st.s, T: k === 1 ? open : T.PASS, doors: k === 1, next: order[i + 1] });
      if (i < 2) { const r = planRun(p, st.s, p.stops[order[i + 1]].s, cap); add({ kind: 'run', line: id, from: k, st: order[i + 1], run: r, T: r.dur }); }
      else add({ kind: 'swap', line: id, st: k, s: st.s, T: T.SWAP });
    });
  }
  return { ev, period: t, cap, paths };
}
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const wrap = (t, p) => ((t % p) + p) % p;

/** Whole state of the service at time t: pure, so the page can jump anywhere and tests can sample it. */
export function stateAt(S, t) {
  t = wrap(t, S.period); let i = S.ev.length - 1; while (i && S.ev[i].t0 > t) i--;
  const e = S.ev[i], u = t - e.t0, o = { t, i, kind: e.kind, line: e.line, dest: e.line === 'S' ? 0 : 1, lead: e.line === 'S' ? 1 : 6, v: 0, a: 0, door: 0, gate: 0, hold: 0, st: e.st, fade: 0, u, left: e.T - u };
  if (e.kind === 'run') Object.assign(o, runAt(e.run, u), { from: e.from, togo: 0 }), o.togo = Math.abs(e.run.s1 - o.s);
  else {
    o.s = e.s;
    if (e.doors) { const a = T.LOCK * .7, b = a + T.DOOR_OPEN, c = b + T.HOLD, d = c + T.DOOR_CLOSE; o.door = u < c ? ease((u - a) / T.DOOR_OPEN) : 1 - ease((u - c) / T.DOOR_CLOSE);
      o.gate = u < c ? ease((u - a) / T.DOOR_OPEN) : 1 - ease((u - c - T.GATE_LAG) / T.DOOR_CLOSE); o.phase = u < a ? 'aligned' : u < b ? 'opening' : u < c ? 'open' : u < d + T.GATE_LAG ? 'closing' : 'locked'; o.hold = u >= b && u < c ? c - u : 0; }
    else o.phase = 'nodoor';
    if (e.kind === 'swap') o.fade = Math.min(1, u / .8); else if (!i || S.ev[i - 1].kind === 'swap') o.fade = Math.max(0, 1 - u / .8);
  }
  return o;
}
/** Interlock, evaluated on the pose and not on the timetable: standing, at Daiba, every doorway inside its platform opening. */
export function doorInterlock(paths, o) {
  if (o.v > .001) return { ok: false, why: '行駛中', err: null };
  const p = paths[o.line], v = p.id === 'S' ? V_S : V_N; let err = 0, lat = 0;
  for (let i = 0; i < T.N; i++) { const c = carPose(p, o.s, i); const [u, w] = UV(c.x, c.y); err = Math.max(err, Math.abs(u - GATE.u[i])); lat = Math.max(lat, Math.abs(w - v)); }
  return { ok: err <= .10 && lat <= .03, why: err <= .10 ? '對位完成' : '月台門節距不符', err, lat };
}
export const platformSide = line => line === 'S' ? 'R' : 'L';     // seen along the model's +X (Toyosu end): the island lies right of the south track, left of the north track

// ---------------------------------------------------------------- pose
/** Car i (0 = car 1, Toyosu end): both bogie pivots sit on the path by arc length, the body is the chord between them. */
export function carPose(p, sc, i) {
  const s = sc + (2.5 - i) * T.PITCH, F = at(p, s + T.AX), R = at(p, s - T.AX), dx = F.x - R.x, dy = F.y - R.y; let h = Math.atan2(dy, dx); h += Math.round((F.h - h) / (2 * Math.PI)) * 2 * Math.PI;
  return { s, x: (F.x + R.x) / 2, y: (F.y + R.y) / 2, z: (F.z + R.z) / 2, h, pitch: Math.atan2(F.z - R.z, Math.hypot(dx, dy)), F, R, yawF: F.h - h, yawR: R.h - h, chord: Math.hypot(dx, dy) };
}
export const trainPose = (p, sc) => Array.from({ length: T.N }, (_, i) => carPose(p, sc, i));
export const toWorld = (c, x, y) => [c.x + x * Math.cos(c.h) - y * Math.sin(c.h), c.y + x * Math.sin(c.h) + y * Math.cos(c.h)];
/** Gap between neighbouring body ends at lateral offsets y (the end plates are HALF from the car centre). */
export function joints(cars) {
  const o = []; for (let i = 0; i < cars.length - 1; i++) { const a = cars[i], b = cars[i + 1], g = y => { const p = toWorld(a, -T.HALF, y), q = toWorld(b, T.HALF, y), c = Math.cos((a.h + b.h) / 2), s = Math.sin((a.h + b.h) / 2); return (p[0] - q[0]) * c + (p[1] - q[1]) * s; };
    const p = toWorld(a, -T.HALF, 0), q = toWorld(b, T.HALF, 0), m = (a.h + b.h) / 2; o.push({ mid: g(0), left: g(1.21), right: g(-1.21), shift: -(p[0] - q[0]) * Math.sin(m) + (p[1] - q[1]) * Math.cos(m), angle: a.h - b.h }); }
  return o;
}
