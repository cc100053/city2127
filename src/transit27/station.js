
// Runtime-only fittings on the loaded city (no city file is changed):
//  * restoreStations: the detail layer replaces the LOD1 viaduct, but the platform floors, columns, stairs, lifts and roofs of the generated
//    stations exist only in LOD1, so those triangles are shown again;
//  * platformGates: the Daiba platform door leaves are static triangles of the station mesh; they are taken out of the index in memory and
//    replaced by sliding leaves of the same size;
//  * obstacles: every city triangle near the two tracks as sample points, for the clearance test.
import * as THREE from 'three';
import { B } from './city.js';
import { GATE, UV, W, at, nearest, carPose, T } from './track.js';

const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Calls f(tri, a, b, c) for each triangle; points are [x, y, z] in Blender axes. */
function eachTri(m, f) {
  const g = m.geometry, pos = g.attributes.position, ix = g.index, n = ix ? ix.count : pos.count; m.updateWorldMatrix(true, false);
  for (let t = 0; t < n; t += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, ix ? ix.getX(t + k) : t + k).applyMatrix4(m.matrixWorld); f(t, [v[0].x, -v[0].z, v[0].y], [v[1].x, -v[1].z, v[1].y], [v[2].x, -v[2].z, v[2].y]); }
}
/** A mesh drawing only the triangles kept by the list (shares the attributes). */
function subset(m, list) {
  const g = new THREE.BufferGeometry(), ix = m.geometry.index; for (const [k, a] of Object.entries(m.geometry.attributes)) g.setAttribute(k, a);
  g.setIndex(list.flatMap(t => [0, 1, 2].map(k => ix ? ix.getX(t + k) : t + k)));
  const o = new THREE.Mesh(g, m.material); o.applyMatrix4(m.matrixWorld); o.name = m.name + '_station'; o.castShadow = o.receiveShadow = true; return o;
}

export function restoreStations(C, report, paths) {
  const grp = new THREE.Group(); grp.name = 'stations_lod1'; let n = 0;
  const st = report.detail_p4.viaduct.stations.map(q => {                        // every generated station, with the direction of its nearest track segment
    let b = 1e9, h = 0; for (const t of report.detail_p4.viaduct.track_pts) for (let i = 1; i < t.length; i++) { const mx = (t[i][0] + t[i - 1][0]) / 2, my = (t[i][1] + t[i - 1][1]) / 2, d = Math.hypot(mx - q.at[0], my - q.at[1]); if (d < b) { b = d; h = Math.atan2(t[i][1] - t[i - 1][1], t[i][0] - t[i - 1][0]); } }
    return { x: q.at[0], y: q.at[1], c: Math.cos(h), s: Math.sin(h), w: q.spacing_m / 2 - 1.0 };
  });
  for (const m of C.lod1) {
    const keep = [];
    eachTri(m, (t, ...P) => { for (const q of st) { const L = P.map(p => [(p[0] - q.x) * q.c + (p[1] - q.y) * q.s, -(p[0] - q.x) * q.s + (p[1] - q.y) * q.c, p[2]]); if (L.some(p => Math.abs(p[0]) > 36)) continue;
      const roof = L.every(p => p[2] > 18.6 && Math.abs(p[1]) < 11), mid = L.every(p => Math.abs(p[1]) < q.w + 1.6 + Math.abs(p[0]) * .02); if (roof || mid) { keep.push(t); return; } } });
    if (keep.length) { const o = subset(m, keep); grp.add(o); C.groundMeshes.push(o); n += keep.length; }
  }
  C.city.parent.add(grp); return { triangles: n, stations: st.length };
}

export function platformGates(C) {
  let cut = 0; const found = [];
  for (const m of C.groundMeshes) {
    if (!/daiba/i.test(m.name + (m.parent?.name || ''))) continue;
    const drop = new Set();
    eachTri(m, (t, ...P) => { const L = P.map(p => [...UV(p[0], p[1]), p[2]]); if (L.some(p => p[2] < GATE.floor - .002 || p[2] > GATE.floor + 1.66 || Math.abs(Math.abs(p[1]) - GATE.v) > .045)) return;
      for (const u0 of GATE.u) for (const d of [-GATE.du, GATE.du]) if (L.every(p => Math.abs(p[0] - u0 - d) < .655)) { drop.add(t); return; } });
    if (!drop.size) continue;
    const ix = m.geometry.index, n = ix ? ix.count : m.geometry.attributes.position.count, out = []; for (let t = 0; t < n; t += 3) if (!drop.has(t)) for (let k = 0; k < 3; k++) out.push(ix ? ix.getX(t + k) : t + k);
    m.geometry = m.geometry.clone(); m.geometry.setIndex(out); cut += drop.size; found.push([m.name, m.material.name, drop.size]);
  }
  // sliding leaves: 2 per opening, 12 openings per side
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fc3c6, roughness: .08, transparent: true, opacity: .42 }), alu = new THREE.MeshStandardMaterial({ color: 0xaab0b5, roughness: .35, metalness: .6 });
  const G = new THREE.BoxGeometry(.63, 1.46, .03), A = new THREE.BoxGeometry(.64, .10, .06), E = new THREE.BoxGeometry(.04, 1.5, .05), grp = new THREE.Group(), sides = {};
  for (const line of ['S', 'N']) {
    const sg = line === 'S' ? -1 : 1, im = [new THREE.InstancedMesh(G, glass, 24), new THREE.InstancedMesh(A, alu, 24), new THREE.InstancedMesh(E, alu, 24)]; for (const i of im) { i.castShadow = true; i.frustumCulled = false; grp.add(i); }
    sides[line] = { im, sg, open: -1 };
  }
  const m4 = new THREE.Matrix4(), yaw = new THREE.Matrix4().makeRotationY(34 * Math.PI / 180);
  const set = (line, open) => { const S = sides[line]; if (S.open === open) return; S.open = open; let n = 0;
    for (const u0 of GATE.u) for (const d of [-GATE.du, GATE.du]) for (const e of [-1, 1]) { const u = u0 + d + e * (.32 + open * .60), w = S.sg * (GATE.v - .05 * open);
      [[u, .85], [u, .10], [u - e * .30, .85]].forEach(([uu, z], k) => { const [x, y] = W(uu, w); m4.copy(yaw).setPosition(B(x, y, GATE.floor + z)); S.im[k].setMatrixAt(n, m4); }); n++; }
    for (const i of S.im) i.instanceMatrix.needsUpdate = true; };
  set('S', 0); set('N', 0); C.city.parent.add(grp); return { cut, found, set, get: l => sides[l].open };
}

// ---------------------------------------------------------------- clearance
/** The crossover's maintenance walkway ends inside the south track's car envelope (s about 169-177). The parts that stand in it are left
 * out of the picture on this page only; README lists it for the city model's owner. Parts = pieces joined by shared corners. */
export function trimWalkway(C, p, s0 = 160, s1 = 185) {
  const A = []; for (let s = s0; s <= s1; s += 1) A.push({ ...at(p, s), s }); let cut = 0;
  const lat = (x, y) => { let b = 2, l = 9; for (const a of A) { const c = Math.cos(a.h), w = Math.sin(a.h), dx = x - a.x, dy = y - a.y, e = Math.abs(dx * c + dy * w); if (e < b) { b = e; l = -dx * w + dy * c; } } return l; };
  for (const m of C.groundMeshes) {
    if (!/^d27_(steel|grating)/.test(m.material.name)) continue; const tri = [], own = new Map(), root = []; const find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    eachTri(m, (t, ...P) => { if (!P.some(q => Math.abs(lat(q[0], q[1])) < 4 && q[2] > 14.3 && q[2] < 16.5)) return; const i = tri.length; tri.push({ t, bad: P.some(q => Math.abs(lat(q[0], q[1])) < 1.34 && q[2] > 14.54) }); root.push(i); for (const q of P) { const k = q.map(v => Math.round(v * 500)).join(); if (own.has(k)) root[find(i)] = find(own.get(k)); else own.set(k, i); } });
    const bad = new Set(tri.map((t, i) => t.bad ? find(i) : -1)), drop = new Set(tri.filter((t, i) => bad.has(find(i))).map(t => t.t)); if (!drop.size) continue; cut += drop.size;
    const ix = m.geometry.index, n = ix ? ix.count : m.geometry.attributes.position.count, out = []; for (let t = 0; t < n; t += 3) if (!drop.has(t)) for (let k = 0; k < 3; k++) out.push(ix ? ix.getX(t + k) : t + k);
    m.geometry = m.geometry.clone(); m.geometry.setIndex(out);
  }
  return cut;

}
