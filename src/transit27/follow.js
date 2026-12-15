import faces from './rail_faces.json' with { type: 'json' };
const SLOPE = .12, env = new Map(), follow = (k, rest, least) => p => {
  const f = faces?.[p.id]; if (!f) return () => rest - least; const id = p.id + k; if (!env.has(id)) env.set(id, f[k].map(a => { const v = a.map(q => Math.min(rest, q / 1000)), e = v.map((q, i) => Math.min(q, v[i - 1] ?? q, v[i + 1] ?? q)), d = SLOPE * f.step; for (let i = 1; i < e.length; i++) e[i] = Math.min(e[i], e[i - 1] + d); for (let i = e.length - 2; i >= 0; i--) e[i] = Math.min(e[i], e[i + 1] + d); return e; }));
  const E = env.get(id); return (s, y) => { const e = E[y > 0 ? 0 : 1], u = (s - f.s0) / f.step - .5, i = Math.max(0, Math.min(e.length - 2, Math.floor(u))); return rest - (e[i] + (e[i + 1] - e[i]) * Math.max(0, Math.min(1, u - i))); }; };
const guideShift = follow('g', 1.45, 1.38), collectShift = follow('c', 1.42, 1.385);

export {guideShift,collectShift};
