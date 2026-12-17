// Layout step of the 2027 street furniture bake (scripts/bake2027Furniture.mjs): from the painted crossings and stop lines
// (scripts/street27Detect.mjs) to junctions, signal groups, poles, signal heads and the signs and kerbside furniture around them.
// Japanese practice, left-hand traffic: an approach's vehicle signal stands on the far-left corner across the junction, its arm reaching
// out over the approach's line; pedestrian signals stand at both ends of each crossing facing the far kerb; a junction whose crossings
// and stop lines all run one way is a mid-block crossing (push-button pedestrian signal).
import { clusterBands, maskAt } from './street27Detect.mjs';

const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const left = d => [d[1], -d[0]];
/** Where travel goes (world metres) for the blue direction signs: each place by the plan point the road network leads to. */
export const DESTINATIONS = [
  { id: 'daiba', ja: '台場', en: 'Daiba', at: [-238, 80] },
  { id: 'marine', ja: 'お台場海浜公園', en: 'Odaiba Marine Park', at: [-246, -108] },
  { id: 'teleport', ja: '東京テレポート駅', en: 'Tokyo Teleport Sta.', at: [447, -74] },
  { id: 'aomi', ja: '青海', en: 'Aomi', at: [350, 900] },
  { id: 'ariake', ja: '有明', en: 'Ariake', at: [1000, 250] },
  { id: 'toyosu', ja: '豊洲', en: 'Toyosu', at: [1000, -650] },
  { id: 'bridge', ja: 'レインボーブリッジ', en: 'Rainbow Bridge', at: [640, -440] },
  { id: 'shimbashi', ja: '新橋', en: 'Shimbashi', at: [640, -460], via: 'bridge' },
];
/** Town blocks (丁目) round the landmarks, by their postal addresses: a junction's name plate reads the block it stands in. */
const BLOCKS = [
  { ja: '台場一丁目', en: 'Daiba 1-chome', at: [[-64, -115], [-323, 58], [-238, 80], [-246, -108]] },
  { ja: '台場二丁目', en: 'Daiba 2-chome', at: [[5, 2], [-235, 181]] },
  { ja: '青海一丁目', en: 'Aomi 1-chome', at: [[115, 180], [447, -74], [780, 40]] },
  { ja: '青海二丁目', en: 'Aomi 2-chome', at: [[518, 1077], [350, 900]] },
];

/** Mask lookups across the tiles: class (−1 outside every tile) and paving height (null where none was drawn). */
export function tileLookup(masks) {
  const at = masks.map(m => ({ m, at: maskAt(m) }));
  const pick = (x, z) => {
    let best = null, d = Infinity;
    for (const t of at) { const e = Math.max(Math.abs(x - t.m.x), Math.abs(z - t.m.z)); if (e < d) { d = e; best = t; } }
    return d < at[0]?.m.span / 2 ? best : null;
  };
  return {
    cls: (x, z) => pick(x, z)?.at(x, z) ?? -1,
    height(x, z) {
      const t = pick(x, z); if (!t || !t.m.heights) return null;
      const n = t.m.n / 4, res = t.m.span / n, c0 = Math.floor((x - t.m.x + t.m.span / 2) / res), r0 = Math.floor((z - t.m.z + t.m.span / 2) / res);
      for (let ring = 0; ring <= 4; ring++) for (let dr = -ring; dr <= ring; dr++) for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
        const r = r0 + dr, c = c0 + dc; if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const v = t.m.heights[r * n + c]; if (v > -190) return v / 100;
      }
      return null;
    },
  };
}

export function layoutFurniture(bands, masks, lanes = []) {
  const look = tileLookup(masks), road = (x, z) => { const c = look.cls(x, z); return c === 1 || c === 2; };
  const ground = (x, z, fallback = 0) => r2(look.height(x, z) ?? fallback);
  /** From (x, z) along v: the first point off the asphalt (kerb), or null within `reach` metres. */
  const kerb = (x, z, v, reach = 30) => { for (let t = 0; t <= reach; t += .125) if (!road(x + v[0] * t, z + v[1] * t)) return t; return null; };
  /** A foot for a pole: the nearest point to (x, z) not on asphalt and on kerb paving if any lies within 1.2 m. */
  const footing = (x, z) => {
    let best = null;
    for (let r = 0; r <= 1.2; r += .2) for (let k = 0; k < (r ? 12 : 1); k++) {
      const a = k * Math.PI / 6, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, c = look.cls(px, pz);
      if (c === 3 && !best) best = [px, pz];
    }
    return best ?? (road(x, z) ? null : [x, z]);
  };
  const clusters = clusterBands(bands);
  const intersections = [], stopSigns = [], walkSigns = [], directionSigns = [], speedSigns = [], fences = [], bollards = [], rejected = [];
  let serial = 0;
  for (const group of clusters) {
    const cx = group.reduce((a, b) => a + b.x, 0) / group.length, cz = group.reduce((a, b) => a + b.z, 0) / group.length;
    // Approaches: each stop line, travelling from its side towards its crossing, kept only when it lies on the left of the road (left-hand traffic).
    const approaches = [];
    for (const b of group) for (const s of b.stops) {
      const d = [-s.side * b.s[0], -s.side * b.s[1]], along = (s.a + s.b) / 2;
      // The road's middle at the stop line: kerb to kerb along the crossing from the stop line's own middle.
      const lo = kerb(s.x, s.z, [-b.e[0], -b.e[1]], 40) ?? 0, hi = kerb(s.x, s.z, b.e, 40) ?? 0;
      const lateral = dot(left(d), b.e) * -((hi - lo) / 2);
      if (lateral < -1) { rejected.push({ x: r2(s.x), z: r2(s.z), why: 'stop line on the right of its road' }); continue; }
      // A stop line lying on another crossing's stripes, or a second one for the same lanes, is paint of something else.
      if (group.some(o => o !== b && Math.abs(dot([s.x - o.x, s.z - o.z], o.s)) < o.depth / 2 + .4 && Math.abs(dot([s.x - o.x, s.z - o.z], o.e)) < o.span / 2 + .4)) { rejected.push({ x: r2(s.x), z: r2(s.z), why: 'stop line on another crossing' }); continue; }
      if (approaches.some(o => dot(o.d, d) > .95 && Math.hypot(o.x - s.x, o.z - s.z) < 4)) continue;
      approaches.push({ band: b, stop: s, d, width: s.b - s.a, x: s.x, z: s.z, painted: true,
        ends: [[s.x + b.e[0] * (s.a - along), s.z + b.e[1] * (s.a - along)], [s.x + b.e[0] * (s.b - along), s.z + b.e[1] * (s.b - along)]] });
    }
    // Arms whose stop line was not found in the paint: the crossing at the junction's edge still has traffic coming in on its left half.
    // A divided road has one crossing per carriageway: only the one on the left of the inbound direction takes traffic in.
    if (group.length >= 3) for (const b of group) {
      const toward = dot([b.x - cx, b.z - cz], b.s); if (Math.abs(toward) < 6) continue;
      const out = toward > 0 ? b.s : [-b.s[0], -b.s[1]], d = [-out[0], -out[1]], l = left(d);
      if (approaches.some(a => dot(a.d, d) > .9 && Math.abs(dot([a.x - b.x, a.z - b.z], b.e)) < b.span / 2 + 3 && Math.abs(dot([a.x - b.x, a.z - b.z], b.s)) < 12)) continue;
      const partner = group.find(o => o !== b && Math.abs(dot(o.s, b.s)) > .97 && Math.abs(dot([o.x - b.x, o.z - b.z], out)) < 8 && Math.abs(dot([o.x - b.x, o.z - b.z], b.e)) < 30 && Math.abs(dot([o.x - b.x, o.z - b.z], b.e)) > 3);
      if (partner && dot([b.x - partner.x, b.z - partner.z], l) < 0) continue;
      const o = b.depth / 2 + 2.3, sx = b.x + out[0] * o, sz = b.z + out[1] * o;
      if (![8, 14, 20].every(t => road(sx + out[0] * t, sz + out[1] * t))) continue;
      // Left half: from the road's middle (or the whole carriageway of a divided road) to the left kerb.
      const kl = kerb(sx, sz, l, 25), kr = kerb(sx, sz, [-l[0], -l[1]], 25); if (kl === null || kr === null) continue;
      const from = partner ? -kr : (kl - kr) / 2, to = kl; if (to - from < 2.6) continue;
      const m = (from + to) / 2, x = sx + l[0] * m, z = sz + l[1] * m;
      approaches.push({ band: b, stop: null, d, width: to - from, x, z, painted: false,
        ends: [[sx + l[0] * from, sz + l[1] * from], [sx + l[0] * to, sz + l[1] * to]] });
    }
    const axis = v => Math.atan2(v[1], v[0]), sameAxis = (a, b) => Math.abs(dot(a, b)) > Math.cos(35 * Math.PI / 180);
    const groups = [];
    for (const a of approaches) { const g = groups.find(g => sameAxis(g.axis, a.d)); if (g) g.list.push(a); else groups.push({ axis: a.d, list: [a] }); }
    const roadWidth = Math.max(...group.map(b => b.kerb[1] - b.kerb[0]));
    const midBlock = groups.length === 1 && group.length <= 2 && approaches.length >= 1;
    const signalised = approaches.length >= 2 && ((groups.length >= 2 && group.length >= 3 && roadWidth >= 6.5) || (midBlock && roadWidth >= 6));
    if (!signalised) {
      // Unsignalised: stop signs (一時停止) for the approaches from the narrower road, crossing signs (横断歩道) at the crossings.
      const widest = Math.max(...approaches.map(a => a.band.kerb[1] - a.band.kerb[0]), 0);
      for (const a of approaches) {
        if (groups.length < 2 || a.band.kerb[1] - a.band.kerb[0] >= widest - .5) continue;
        const l = left(a.d), k = kerb(a.x, a.z, l, 12); if (k === null) continue;
        const foot = footing(a.x + l[0] * (k + .6), a.z + l[1] * (k + .6)); if (!foot) continue;
        stopSigns.push({ x: r2(foot[0]), y: ground(foot[0], foot[1]), z: r2(foot[1]), yaw: r3(Math.atan2(-a.d[0], -a.d[1])), stop: [r2(a.x), r2(a.z)], dir: a.d.map(r3) });
      }
      for (const b of group) for (const end of [0, 1]) {
        const t = b.kerb[end] + (end ? .7 : -.7), x = b.x + b.e[0] * t, z = b.z + b.e[1] * t, foot = footing(x, z); if (!foot) continue;
        walkSigns.push({ x: r2(foot[0]), y: ground(foot[0], foot[1]), z: r2(foot[1]), yaw: r3(Math.atan2(b.s[0], b.s[1])), band: [r2(b.x), r2(b.z)] });
      }
      continue;
    }
    const id = `I${String(++serial).padStart(2, '0')}`;
    const lettered = groups.map((g, i) => ({ ...g, id: 'AB'[i] ?? 'C' }));
    const groupOf = a => lettered.find(g => g.list.includes(a)).id;
    const poles = [], heads = [];
    const addPole = (kind, x, z, height) => { const p = { id: `${id}-P${poles.length + 1}`, kind, x: r2(x), y: ground(x, z), z: r2(z), height, arms: [], heads: [] }; poles.push(p); return p; };
    const nearPole = (x, z, r) => poles.find(p => Math.hypot(p.x - x, p.z - z) < r);
    const out = [];
    approaches.forEach((a, i) => {
      const l = left(a.d), lines = a.width;
      // The far crossing: the nearest band ahead (8–70 m) parallel to the approach whose span the approach's line crosses.
      let far = null;
      for (const b of group) {
        if (b === a.band || Math.abs(dot(b.s, a.d)) < .9) continue;
        const ahead = dot([b.x - a.x, b.z - a.z], a.d), side = Math.abs(dot([b.x - a.x, b.z - a.z], b.e));
        if (ahead > 8 && ahead < 70 && side < b.span / 2 + 7 && (!far || ahead < far.ahead)) far = { b, ahead };
      }
      let base, faceOnly = false;
      if (far) base = [a.x + a.d[0] * (far.ahead - far.b.depth / 2 - 1.1), a.z + a.d[1] * (far.ahead - far.b.depth / 2 - 1.1)];
      else {
        // A T junction: the far kerb straight ahead of the approach.
        const k = kerb(a.x + a.d[0] * 6, a.z + a.d[1] * 6, a.d, 60); if (k === null) { rejected.push({ x: r2(a.x), z: r2(a.z), why: 'no far kerb' }); return; }
        base = [a.x + a.d[0] * (6 + k + .9), a.z + a.d[1] * (6 + k + .9)]; faceOnly = true;
      }
      let foot, armSide = -1;
      if (faceOnly) foot = footing(...base);
      else {
        // Far-left corner, when its kerb is within the approach's lanes plus a shoulder of the line (an arm of 7.5 m reaches the lanes);
        // across a slip lane or a wide plaza, the far-right corner (the median nose) instead, its arm reaching left over the lanes.
        const k = kerb(base[0], base[1], l, Math.max(7, lines + 4));
        foot = k === null ? null : footing(base[0] + l[0] * (k + .9), base[1] + l[1] * (k + .9));
        if (!foot) {
          const r = [-l[0], -l[1]], kr = kerb(base[0], base[1], r, 9);
          foot = kr === null ? null : footing(base[0] + r[0] * (kr + .9), base[1] + r[1] * (kr + .9));
          if (foot) armSide = 1;
        }
      }
      if (!foot) { rejected.push({ x: r2(a.x), z: r2(a.z), why: 'no footing on the far-left corner' }); return; }
      const pole = nearPole(foot[0], foot[1], 1.6) ?? addPole('vehicle', foot[0], foot[1], 7.2);
      pole.kind = 'vehicle'; pole.height = 7.2;
      // The arm reaches right, over the approach's line (the stop line's middle carried ahead), 1.5–7.5 m.
      const reach = faceOnly ? 0 : Math.min(7.5, Math.max(1.5, -armSide * dot([pole.x - a.x, pole.z - a.z], l) + (armSide > 0 ? lines / 2 : 0)));
      const yaw = Math.atan2(-a.d[0], -a.d[1]), armDir = [l[0] * armSide, l[1] * armSide];
      const hx = pole.x + armDir[0] * reach, hz = pole.z + armDir[1] * reach;
      const arrow = lettered.length >= 2 && lines >= 5.5 && group.length >= 4;
      const sig = { id: `${id}-S${i + 1}`, approach: `${id}-A${i + 1}`, group: groupOf(a), arrow, x: r2(hx), y: r2(pole.y + 5.35), z: r2(hz), yaw: r3(yaw), arm: r2(reach) };
      pole.arms.push({ dir: armDir.map(r3), length: r2(reach), y: r2(pole.y + 5.85) });
      pole.heads.push(sig.id); heads.push(sig);
      out.push({ id: sig.approach, group: sig.group, signal: sig.id, painted: a.painted, dir: a.d.map(r3), width: r2(lines),
        stop: a.ends.map(([x, z]) => [r2(x), r2(z)]), stopY: ground(a.x, a.z), x: r2(a.x), z: r2(a.z) });
    });
    // Pedestrian signals: both ends of every crossing, facing the far kerb, on a vehicle pole when one stands within 3.2 m.
    const crosswalks = group.map((b, i) => {
      const walkGroup = midBlock ? 'P' : (lettered.find(g => !sameAxis(g.axis, b.s))?.id ?? 'P');
      const toward = Math.sign(dot([cx - b.x, cz - b.z], b.s)) || 1, inset = toward * (b.depth / 2 + .7);
      const cw = { id: `${id}-X${i + 1}`, group: walkGroup, s: b.s.map(r3), e: b.e.map(r3), depth: r2(b.depth), x: r2(b.x), z: r2(b.z),
        span: [r2(b.kerb[0]), r2(b.kerb[1])], heads: [] };
      for (const end of [0, 1]) {
        const t = b.kerb[end] + (end ? .9 : -.9), x = b.x + b.e[0] * t + b.s[0] * inset, z = b.z + b.e[1] * t + b.s[1] * inset;
        const foot = footing(x, z); if (!foot) { rejected.push({ x: r2(x), z: r2(z), why: 'crossing end on asphalt' }); continue; }
        const pole = nearPole(foot[0], foot[1], 3.2) ?? addPole('pedestrian', foot[0], foot[1], 3.6);
        const face = end ? [-b.e[0], -b.e[1]] : b.e;
        const head = { id: `${id}-W${cw.heads.length + 1}${'ab'[end]}${i + 1}`, crosswalk: cw.id, group: walkGroup, x: pole.x, y: r2(pole.y + 2.75), z: pole.z,
          yaw: r3(Math.atan2(face[0], face[1])), button: midBlock || (lettered.length >= 2 && b.kerb[1] - b.kerb[0] < 7.5) };
        pole.heads.push(head.id); heads.push(head); cw.heads.push(head.id);
        // Guard fence along the kerb, away from the junction, 1 m past the crossing for 12 m; bollards either side of the waiting area.
        const outward = [-b.s[0] * toward, -b.s[1] * toward];
        const runFrom = b.depth / 2 + 1, kerbAt = b.kerb[end] + (end ? .55 : -.55);
        const posts = [];
        for (let u = runFrom; u <= runFrom + 12; u += 2) {
          const px = b.x + b.e[0] * kerbAt + outward[0] * u, pz = b.z + b.e[1] * kerbAt + outward[1] * u;
          if (road(px, pz) || look.cls(px, pz) < 0 || bands.some(o => Math.abs(dot([px - o.x, pz - o.z], o.s)) < o.depth / 2 + 1 && Math.abs(dot([px - o.x, pz - o.z], o.e)) < o.span / 2 + 2)) break;
          posts.push([r2(px), ground(px, pz, pole.y), r2(pz)]);
        }
        if (posts.length >= 3) fences.push({ crosswalk: cw.id, posts });
        for (const side of [-1, 1]) {
          const bx = b.x + b.e[0] * (b.kerb[end] + (end ? .45 : -.45)) + b.s[0] * side * (b.depth / 2 + .4), bz = b.z + b.e[1] * (b.kerb[end] + (end ? .45 : -.45)) + b.s[1] * side * (b.depth / 2 + .4);
          if (look.cls(bx, bz) === 3) bollards.push([r2(bx), ground(bx, bz, pole.y), r2(bz)]);
        }
      }
      return cw;
    });
    if (out.length < 2 && !midBlock) { rejected.push({ x: r2(cx), z: r2(cz), why: 'fewer than two signalled approaches' }); serial--; continue; }
    // Direction and speed signs on the approaches that carry two lanes or more.
    for (const a of approaches) {
      if (a.width < 5 || midBlock) continue;
      const l = left(a.d);
      // 45–75 m before the stop line, on straight asphalt with no other crossing in between.
      for (let back = 55; back <= 80; back += 5) {
        const px = a.x - a.d[0] * back, pz = a.z - a.d[1] * back;
        if (!road(px, pz) || bands.some(b => Math.hypot(b.x - px, b.z - pz) < 18)) continue;
        const k = kerb(px, pz, l, 18); if (k === null || k < 2) continue;
        const foot = footing(px + l[0] * (k + .9), pz + l[1] * (k + .9)); if (!foot) continue;
        const exits = { left: l, straight: a.d, right: [-l[0], -l[1]] }, entries = [], used = new Set();
        for (const [turn, v] of Object.entries(exits)) {
          // The exit is there when asphalt runs 14–30 m out of the junction that way.
          const open = [14, 20, 26, 30].every(t => road(cx + v[0] * t, cz + v[1] * t));
          if (!open) continue;
          const ranked = DESTINATIONS.map(dst => {
            const bx = dst.at[0] - cx, bz = dst.at[1] - cz, len = Math.hypot(bx, bz);
            return { dst, cos: dot(v, [bx / len, bz / len]), len };
          }).filter(r => r.cos > Math.cos(65 * Math.PI / 180) && r.len > 90 && !used.has(r.dst.id) && !used.has(r.dst.via)).sort((p, q) => q.cos - p.cos);
          const pick = ranked[0]; if (!pick) continue;
          used.add(pick.dst.id);
          entries.push({ turn, ja: pick.dst.ja, en: pick.dst.en });
        }
        if (entries.length >= 2) {
          const reach = Math.min(7, Math.max(3, dot([foot[0] - px, foot[1] - pz], l) - 1.5));
          directionSigns.push({ id: `${id}-D${directionSigns.length + 1}`, approach: out.find(o => Math.hypot(o.x - a.x, o.z - a.z) < .1)?.id,
            x: r2(foot[0]), y: ground(foot[0], foot[1]), z: r2(foot[1]), yaw: r3(Math.atan2(-a.d[0], -a.d[1])), arm: r2(reach), armDir: [-l[0], -l[1]].map(r3), entries });
        }
        break;
      }
    }
    // After each exit: maximum speed (40 on a road 10 m or more across, else 30) over 駐停車禁止, on the left 30 m past the far crossing.
    for (const a of approaches) {
      const l = left(a.d);
      for (const ahead of [38, 44, 50]) {
        const px = a.x + a.d[0] * ahead, pz = a.z + a.d[1] * ahead;
        if (!road(px, pz) || bands.some(b => Math.hypot(b.x - px, b.z - pz) < 10)) continue;
        const k = kerb(px, pz, l, 18); if (k === null) continue;
        const foot = footing(px + l[0] * (k + .7), pz + l[1] * (k + .7)); if (!foot) continue;
        const width = (kerb(px, pz, [-l[0], -l[1]], 30) ?? 0) + k;
        speedSigns.push({ x: r2(foot[0]), y: ground(foot[0], foot[1]), z: r2(foot[1]), yaw: r3(Math.atan2(-a.d[0], -a.d[1])), limit: width >= 10 ? 40 : 30, noParking: true });
        break;
      }
    }
    intersections.push({ id, x: r2(cx), z: r2(cz), y: ground(cx, cz), kind: midBlock ? 'midblock' : lettered.length >= 2 && group.length >= 3 && approaches.length >= 3 ? 'cross' : 'tee',
      groups: lettered.map(g => g.id), approaches: out, crosswalks, poles, heads });
  }
  // Name plates (交差点名): one junction per town block, the signalled junction nearest the block's landmarks; the plate goes on the arm
  // of that junction's widest approach.
  const named = new Set();
  for (const block of BLOCKS) {
    let best = null, dist = Infinity;
    for (const j of intersections) {
      if (j.kind === 'midblock' || named.has(j)) continue;
      const d = Math.min(...block.at.map(([x, z]) => Math.hypot(j.x - x, j.z - z)));
      if (d < dist && d < 260) { dist = d; best = j; }
    }
    if (!best) continue;
    named.add(best); best.name = { ja: block.ja, en: block.en };
  }
  const extras = layoutExtras(look, road, kerb, footing, ground, bands, lanes, intersections);
  const summary = { ...Object.fromEntries(Object.entries(extras).map(([k, v]) => [k, v.length])), intersections: intersections.length, signals: intersections.reduce((a, j) => a + j.heads.filter(h => h.approach).length, 0),
    pedestrianHeads: intersections.reduce((a, j) => a + j.heads.filter(h => h.crosswalk).length, 0), poles: intersections.reduce((a, j) => a + j.poles.length, 0),
    stopSigns: stopSigns.length, walkSigns: walkSigns.length, directionSigns: directionSigns.length, speedSigns: speedSigns.length, fences: fences.length, bollards: bollards.length, rejected: rejected.length };
  return { about: '2027 Odaiba traffic signals, signs and kerbside furniture, baked by scripts/bake2027Furniture.mjs from the painted crossings and stop lines of the odaiba2027 road meshes (world metres; yaw: the way a sign or head faces, atan2(x, z)).',
    summary, intersections, stopSigns, walkSigns, directionSigns, speedSigns, fences, bollards, ...extras, rejected };
}

/** Bus stops by their real names (都営バス / お台場レインボーバス stops フジテレビ前, 台場駅前): the kerb of the surface street nearest the place
 *  (the 2027 lane graph marks only the expressway lanes as bus lanes, so any surface lane counts). */
const BUS_STOPS = [{ ja: 'フジテレビ前', en: 'Fuji TV', at: [5, 2] }, { ja: '台場駅前', en: 'Daiba Sta.', at: [-238, 80] }];

/** Expressway (首都高速湾岸線 in its trench: lanes below −3 m), bus stops and no-entry signs. `lanes`: streets.json rows as [x, y, z] world points. */
function layoutExtras(look, road, kerb, footing, ground, bands, lanes, intersections) {
  const expressway = [], busStops = [], noEntry = [], gantryCandidates = [];
  const dirAt = (p, i) => { const a = p[Math.max(0, i - 3)], b = p[Math.min(p.length - 1, i + 3)], n = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [(b[0] - a[0]) / n, (b[2] - a[2]) / n]; };
  const trench = lanes.filter(l => l.points.some(q => q[1] < -5));
  // Gantry candidates, every 6 m along each way's trench lanes (the cutting is lidded by lawn over most of its length, and Fuji TV and
  // DiverCity stand over it): the bake probes the sky over each with the meshes (finishGantries) and keeps one open stretch each way.
  for (const way of ['west', 'east']) {
    const own = trench.filter(l => { const p = l.points, d = [p.at(-1)[0] - p[0][0], p.at(-1)[2] - p[0][2]]; return (way === 'west') === (d[0] < 0); });
    for (const l of own) l.points.forEach((q, i) => {
      if (q[1] > -6 || i < 5 || i > l.points.length - 6 || i % 3) return;
      const d = dirAt(l.points, i);
      gantryCandidates.push({ way, x: r2(q[0]), y: r2(q[1]), z: r2(q[2]), d: d.map(r3) });
    });
  }
  // Entrance signs (green, ground-mounted) at the surface end of each ramp down into the trench.
  for (const l of trench) {
    const p = l.points; if (!(p[0][1] > -1 && p.at(-1)[1] < -5)) continue;
    const i = p.findIndex(q => q[1] < -1); if (i < 12) continue;
    const q = p[i - 10], d = dirAt(p, i - 10), lv = [d[1], -d[0]], k = kerb(q[0], q[2], lv, 15); if (k === null) continue;
    const foot = footing(q[0] + lv[0] * (k + .9), q[2] + lv[1] * (k + .9)); if (!foot) continue;
    const west = d[0] < 0;
    expressway.push({ kind: 'entrance', way: west ? 'west' : 'east', x: r2(foot[0]), y: ground(foot[0], foot[1]), z: r2(foot[1]), yaw: r3(Math.atan2(-d[0], -d[1])),
      boards: [west ? { route: 'B', number: 'B22', ja: '臨海副都心 入口', sub: '湾岸線 空港中央・羽田方面', en: 'Rinkai-fukutoshin Entrance', arrow: 'straight' }
        : { route: 'B', ja: '湾岸線 入口', sub: '有明方面', en: 'Wangan Rte. Entrance  Ariake', arrow: 'straight' }] });
  }
  for (const stop of BUS_STOPS) {
    let best = null;
    for (const l of lanes) {
      l.points.forEach((q, i) => {
        if (q[1] < -1 || i < 4 || i > l.points.length - 5) return;
        const dist = Math.hypot(q[0] - stop.at[0], q[2] - stop.at[1]);
        if (dist > 220 || (best && dist >= best.dist) || bands.some(b => Math.hypot(b.x - q[0], b.z - q[2]) < 25)) return;
        const d = dirAt(l.points, i), lv = [d[1], -d[0]], k = kerb(q[0], q[2], lv, 12); if (k === null || k > 6) return;
        const pole = [q[0] + lv[0] * (k + .6), q[2] + lv[1] * (k + .6)], shelter = [q[0] + lv[0] * (k + 2.1) - d[0] * 4, q[2] + lv[1] * (k + 2.1) - d[1] * 4];
        if (road(...pole) || road(...shelter) || look.cls(...pole) < 0) return;
        best = { dist, pole, shelter, d };
      });
    }
    if (!best) continue;
    const yaw = r3(Math.atan2(-best.d[0], -best.d[1])), along = r3(Math.atan2(best.d[0], best.d[1]));
    busStops.push({ ja: stop.ja, en: stop.en, x: r2(best.pole[0]), y: ground(...best.pole), z: r2(best.pole[1]), yaw,
      shelter: { x: r2(best.shelter[0]), y: ground(...best.shelter), z: r2(best.shelter[1]), yaw: r3(Math.atan2(best.d[1], -best.d[0])), along },
      map: { x: r2(best.shelter[0] - best.d[0] * 4.5), y: ground(best.shelter[0] - best.d[0] * 4.5, best.shelter[1] - best.d[1] * 4.5), z: r2(best.shelter[1] - best.d[1] * 4.5), yaw: r3(Math.atan2(best.d[1], -best.d[0])) } });
  }
  // No entry (進入禁止): at a signalled junction, the outgoing carriageway of a divided road, facing traffic that would turn into it.
  for (const j of intersections) for (const cw of j.crosswalks) {
    const toward = (j.x - cw.x) * cw.s[0] + (j.z - cw.z) * cw.s[1]; if (Math.abs(toward) < 6) continue;
    const out = toward > 0 ? [-cw.s[0], -cw.s[1]] : cw.s;
    if (j.approaches.some(a => a.dir[0] * -out[0] + a.dir[1] * -out[1] > .9 && Math.abs((a.x - cw.x) * cw.e[0] + (a.z - cw.z) * cw.e[1]) < (cw.span[1] - cw.span[0]) / 2 + 2)) continue;
    // The carriageway on the right of inbound traffic only: there must be a parallel crossing for the other carriageway on its left.
    const inbound = [-out[0], -out[1]], lv = [inbound[1], -inbound[0]];
    const partner = j.crosswalks.find(o => o !== cw && Math.abs(o.s[0] * cw.s[0] + o.s[1] * cw.s[1]) > .97 && Math.abs((o.x - cw.x) * out[0] + (o.z - cw.z) * out[1]) < 8 && ((o.x - cw.x) * lv[0] + (o.z - cw.z) * lv[1]) > 3);
    if (!partner) continue;
    // On the carriageway's left kerb for a driver going out (out-bound driver's left), just past the crossing.
    const ol = [out[1], -out[0]], end = (ol[0] * cw.e[0] + ol[1] * cw.e[1]) > 0 ? cw.span[1] : cw.span[0];
    const px = cw.x + cw.e[0] * end + out[0] * (cw.depth / 2 + 2), pz = cw.z + cw.e[1] * end + out[1] * (cw.depth / 2 + 2), k = kerb(px, pz, ol, 6);
    const foot = footing(px + ol[0] * ((k ?? 0) + .7), pz + ol[1] * ((k ?? 0) + .7)); if (!foot) continue;
    noEntry.push({ x: r2(foot[0]), y: ground(...foot), z: r2(foot[1]), yaw: r3(Math.atan2(-out[0], -out[1])), intersection: j.id });
  }
  return { expressway, busStops, noEntry, gantryCandidates };
}

/** Points to probe for each gantry candidate: across it every metre, 14 m either side, at three stations 3 m apart along it (the gantry's own footprint). */
export function gantryProbes(candidate) {
  const l = [candidate.d[1], -candidate.d[0]], out = [];
  for (const t of [-3, 0, 3]) for (let s = -14; s <= 14; s++) out.push([r2(candidate.x + candidate.d[0] * t + l[0] * s), r2(candidate.z + candidate.d[1] * t + l[1] * s)]);
  return out;
}
const GANTRY_BOARDS = {
  west: [{ route: 'B', ja: '湾岸線', sub: '空港中央・羽田方面', en: 'Wangan Rte. Kuko-chuo / Haneda Airport', arrow: 'straight' }, { route: 'B', ja: '東京港トンネル', sub: '大井', en: 'Tokyo Port Tunnel / Oi', arrow: 'straight' }],
  east: [{ route: 'B', ja: '湾岸線', sub: '有明・浦安方面', en: 'Wangan Rte. Ariake / Urayasu', arrow: 'straight' }, { route: '11', ja: '有明JCT', sub: '11 台場線 芝浦', en: 'Ariake JCT  Daiba Rte. Shibaura', arrow: 'right' }],
};
/** One gantry each way where the cutting is open to the sky: `topY(x, z)` is the highest surface of the city meshes there (the probe's
 *  first hit from above). Open: the floor (under −4 m) is the first hit across the candidate's own lanes at all three stations. The span is
 *  the cutting between its walls (first ground above −2 m either side); the gantry sits in the open stretch nearest the stretch's middle. */
export function finishGantries(layout, topY) {
  const chosen = [];
  for (const way of ['west', 'east']) {
    const open = layout.gantryCandidates.filter(c => c.way === way).map(c => {
      const pts = gantryProbes(c), row = t => pts.slice(t * 29, t * 29 + 29).map(([x, z]) => topY(x, z));
      const rows = [0, 1, 2].map(row);
      // Walls: walking out from the lane (index 14) to the first probe that is not trench floor, on every row.
      const run = dir => rows.map(r => { let s = 0; while (s < 14 && r[14 + dir * (s + 1)] < -4) s++; return s; });
      const Ls = run(1), Rs = run(-1), L = Math.min(...Ls), R = Math.min(...Rs);
      // The same cutting at all three stations (walls within a metre), lanes clear of both walls, walls found (not past the probes).
      const steady = Math.max(...Ls) - L <= 1 && Math.max(...Rs) - R <= 1;
      // Posts on the ground just behind each wall top (2 m past the last floor probe), their foot at the surface there.
      const postY = [rows[1][Math.max(0, 14 - R - 2)], rows[1][Math.min(28, 14 + L + 2)]];
      return { c, ok: rows.every(r => r[14] < -4) && steady && L >= 1 && R >= 1 && L + R >= 6 && Math.max(...Ls, ...Rs) < 12 && postY.every(y => y > -1.5 && y < 2), span: [-R - 2, L + 2], postY };
    }).filter(o => { return o.ok; });
    if (!open.length) continue;
    // The candidate deepest in an open stretch: the most open neighbours within 30 m.
    const score = o => open.filter(p => Math.hypot(p.c.x - o.c.x, p.c.z - o.c.z) < 30).length;
    const pick = open.reduce((a, b) => (score(b) > score(a) ? b : a));
    const { c, span, postY } = pick, l = [c.d[1], -c.d[0]];
    chosen.push({ kind: 'gantry', way, x: c.x, y: c.y, z: c.z, yaw: r3(Math.atan2(-c.d[0], -c.d[1])), across: l.map(r3), span: span.map(r2), postY: postY.map(r2), boards: GANTRY_BOARDS[way] });
  }
  layout.expressway = [...chosen, ...layout.expressway.filter(e => e.kind !== 'gantry')];
  layout.summary.expressway = layout.expressway.length;
  delete layout.gantryCandidates; delete layout.summary.gantryCandidates;
  return layout;
}

const ASPHALT = m => /road|asphalt/i.test(m) && !/paint|mark/i.test(m);
/** Every foot the layout stands on, for the mesh probes: where, how tall the item stands (for its overhead clearance), what it is. */
export function footTargets(layout) {
  const t = [];
  for (const j of layout.intersections) for (const p of j.poles) t.push({ kind: 'pole', ref: p, j, x: p.x, y: p.y, z: p.z, height: p.height });
  for (const s of layout.directionSigns) t.push({ kind: 'direction', ref: s, x: s.x, y: s.y, z: s.z, height: 7.6 });
  for (const [key, h] of [['speedSigns', 2.9], ['stopSigns', 2.3], ['walkSigns', 2.6], ['noEntry', 2.6]]) for (const s of layout[key]) t.push({ kind: key, ref: s, x: s.x, y: s.y, z: s.z, height: h });
  for (const b of layout.busStops) t.push({ kind: 'bus', ref: b, x: b.x, y: b.y, z: b.z, height: 2.7 }, { kind: 'shelter', ref: b.shelter, x: b.shelter.x, y: b.shelter.y, z: b.shelter.z, height: 2.6 }, { kind: 'map', ref: b.map, x: b.map.x, y: b.map.y, z: b.map.z, height: 2 });
  for (const e of layout.expressway) {
    if (e.kind !== 'gantry') { t.push({ kind: 'entrance', ref: e, x: e.x, y: e.y, z: e.z, height: 4.2 }); continue; }
    e.span.forEach((s, i) => t.push({ kind: 'gantryPost', ref: e, end: i, x: r2(e.x + e.across[0] * s), y: e.postY[i], z: r2(e.z + e.across[1] * s), height: 0 }));
  }
  return t;
}
/** Moves each foot to its nearest clear probe (on the ground within 0.6 m of where it was, not asphalt, nothing overhead within its
 *  height); signal poles carry their heads along. Items with no clear point are left out (signal poles stay, listed as `footing`). */
export function applyFeet(layout, targets, rings) {
  const drop = new Set(), notes = [];
  targets.forEach((t, i) => {
    const ok = rings[i].find(({ hit: [y, mat, over] }) => y !== null && Math.abs(y - t.y) < .6 + (t.kind === 'gantryPost' ? 1 : 0) && !ASPHALT(mat) && over < 0);
    if (!ok) { if (t.kind === 'pole' || t.kind === 'gantryPost') notes.push({ x: t.x, z: t.z, kind: t.kind, why: 'no clear footing (kept)' }); else { drop.add(t.ref); notes.push({ x: t.x, z: t.z, kind: t.kind, why: 'no clear footing (left out)' }); } return; }
    if (!ok.dx && !ok.dz) { t.ref.y = t.kind === 'gantryPost' ? t.ref.y : ok.hit[0]; return; }
    notes.push({ x: t.x, z: t.z, kind: t.kind, why: `moved ${Math.hypot(ok.dx, ok.dz).toFixed(1)} m to clear footing` });
    if (t.kind === 'gantryPost') return;
    const dy = ok.hit[0] - t.ref.y;
    t.ref.x = r2(t.ref.x + ok.dx); t.ref.z = r2(t.ref.z + ok.dz); t.ref.y = ok.hit[0];
    if (t.kind === 'pole') for (const h of t.j.heads) if (t.ref.heads.includes(h.id)) { h.x = r2(h.x + ok.dx); h.z = r2(h.z + ok.dz); h.y = r2(h.y + dy); }
    if (t.kind === 'pole') for (const a of t.ref.arms) a.y = r2(a.y + dy);
  });
  for (const key of ['directionSigns', 'speedSigns', 'stopSigns', 'walkSigns', 'noEntry', 'expressway']) layout[key] = layout[key].filter(s => !drop.has(s));
  layout.busStops = layout.busStops.filter(b => !drop.has(b) && !drop.has(b.shelter) && !drop.has(b.map));
  layout.footing = notes;
  for (const key of ['directionSigns', 'speedSigns', 'stopSigns', 'walkSigns', 'noEntry', 'expressway', 'busStops']) layout.summary[key] = layout[key].length;
  layout.summary.footing = notes.length;
}
/** The GLB lamp Empties: `snap` [x, z, y] those standing off the surface by more than 0.1 m, `drop` [x, z, why] those on asphalt, inside
 *  a building (a structure over their foot within their height) or with no surface under them. src/streetFurniture27.ts planLights applies it. */
export function applyLamps(layout, lamps, probes) {
  const snap = [], drop = [];
  lamps.forEach(([x, y, z, height], i) => {
    const [sy, mat, over] = probes[i];
    if (sy === null) drop.push([r2(x), r2(z), 'no surface']);
    else if (ASPHALT(mat)) drop.push([r2(x), r2(z), 'on asphalt']);
    else if (over >= 0 && over < height) drop.push([r2(x), r2(z), 'under or inside a structure']);
    else if (Math.abs(sy - y) > .1) snap.push([r2(x), r2(z), sy]);
  });
  layout.lamps = { snap, drop };
  layout.summary.lampsSnapped = snap.length; layout.summary.lampsLeftOut = drop.length;
}
