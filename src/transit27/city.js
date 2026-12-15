import * as THREE from 'three';
export const B = (x, y, z) => new THREE.Vector3(x, z, -y);
export class Ground {
  constructor(meshes, routePts, radius = 9, cell = 2) {
    this.cell = cell;
    const cells = new Set(), key = (i, j) => i * 100003 + j;
    for (const p of routePts) {
      const r = Math.ceil(radius / cell);
      const ci = Math.floor(p.x / cell), cj = Math.floor(p.y / cell);
      for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) cells.add(key(ci + di, cj + dj));
    }
    const tri = [], mat = [], mats = [], matIx = new Map(), grid = new Map(), obj = [], objs = [];
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const m of meshes) {
      if (!m.visible && !m.parent) continue;
      const g = m.geometry, pos = g.attributes.position, idx = g.index;
      if (!pos) continue;
      m.updateWorldMatrix(true, false);
      const W = m.matrixWorld, n = idx ? idx.count : pos.count, oi = objs.length;
      objs.push(m.name || (m.parent && m.parent.name) || '?');
      const groups = g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
      for (const gr of groups) {
        const mt = Array.isArray(m.material) ? m.material[gr.materialIndex] : m.material;
        const name = (mt && mt.name) || '';
        if (/glass|GLASS|leaf|water|sea/.test(name)) continue;
        if (!matIx.has(name)) { matIx.set(name, mats.length); mats.push(name); }
        const mi = matIx.get(name);
        for (let t = gr.start; t < gr.start + gr.count; t += 3) {
          for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(W);
          // three (x, y, z) -> Blender (x, -z, y)
          const ax = v[0].x, ay = -v[0].z, az = v[0].y, bx = v[1].x, by = -v[1].z, bz = v[1].y, cx = v[2].x, cy = -v[2].z, cz = v[2].y;
          const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
          if (x1 - x0 > 400 || y1 - y0 > 400) continue;
          const i0 = Math.floor(x0 / cell), i1 = Math.floor(x1 / cell), j0 = Math.floor(y0 / cell), j1 = Math.floor(y1 / cell);
          let hit = false;
          for (let i = i0; i <= i1 && !hit; i++) for (let j = j0; j <= j1; j++) if (cells.has(key(i, j))) { hit = true; break; }
          if (!hit) continue;
          // only faces that look up (a surface something can stand on)
          const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
          if (Math.abs(nz) < 1e-9) continue;
          const id = tri.length / 9;
          tri.push(ax, ay, az, bx, by, bz, cx, cy, cz); mat.push(mi); obj.push(oi);
          for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
            const k2 = key(i, j);
            if (!cells.has(k2)) continue;
            let arr = grid.get(k2); if (!arr) grid.set(k2, arr = []); arr.push(id);
          }
        }
      }
    }
    this.tri = new Float64Array(tri); this.mat = new Uint16Array(mat); this.mats = mats; this.grid = grid; this.key = key;
    this.obj = new Uint32Array(obj); this.objs = objs;
    this.count = mat.length;
  }
  heightAt(x, y, zRef, up = 1.0) {
    const arr = this.grid.get(this.key(Math.floor(x / this.cell), Math.floor(y / this.cell)));
    if (!arr) return null;
    const T = this.tri;
    let best = null;
    for (const id of arr) {
      const o = id * 9, ax = T[o], ay = T[o + 1], bx = T[o + 3], by = T[o + 4], cx = T[o + 6], cy = T[o + 7];
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(d) < 1e-12) continue;
      const l1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d, l2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d, l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      const z = l1 * T[o + 2] + l2 * T[o + 5] + l3 * T[o + 8];
      if (z > zRef + up) continue;
      if (!best || z > best.z) best = { z, mat: this.mats[this.mat[id]], id };
    }
    return best;
  }
}

