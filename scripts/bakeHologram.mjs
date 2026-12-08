// Bakes the iPad's hologram forms (survey/src/shared/hologram.ts HOLOGRAMS) from the models as they stand in the city, once, at dev time:
//   npm run dev -- --port 5180   then   node --experimental-strip-types scripts/bakeHologram.mjs [http://127.0.0.1:5180] [Q01A …]
// PARTS=1 also prints the parts that start low, [stays, min x y z, max x y z] in metres from the stop's aim, to choose a new row's `foot`.
// Writes survey/src/ui/hand/assets/<id>.holo: 'HOLO', vertex count, index count (u32), the stop's view offset (aim → close-up) and the
// metres of one unit (f32 × 4), then per vertex x y z (i16, unit/32767, round the stop's axis on its ground) and the normal (i8 × 2,
// octahedral), then the indices (u16). Only what the guest can turn into view is kept, and vertices are merged on a grid, so fine facade
// relief becomes one smooth surface.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './capture.mjs';
import { HOLOGRAMS } from '../survey/src/shared/hologram.ts';

const args = process.argv.slice(2), base = args.find(a => a.startsWith('http')) ?? 'http://127.0.0.1:5180', only = args.filter(a => /^Q0\d[ABC]$/.test(a));
const ids = Object.keys(HOLOGRAMS).filter(id => !only.length || only.includes(id));
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  if (process.env.PARTS) { await page.addInitScript(() => { globalThis.holoParts = true; }); page.on('console', m => m.text().startsWith('[[') && console.log(m.text())); }
  await page.routeWebSocket(/./, () => {}); // Vite's reload would end a bake halfway
  // One load an option: all nine questions show it, then each of its buildings is read.
  let shown = '';
  for (const id of ids.sort((a, b) => a[3].localeCompare(b[3]))) {
    const { root, radius, foot = [0, 0, radius], floor = 2.5, thick = 0, without } = HOLOGRAMS[id];
    if (shown !== id[3]) { shown = id[3]; await page.goto(`${base}/?rotation&nopanel&hour=12&reviewTime=20&jump=${Array.from({ length: 9 }, (_, i) => `Q0${i + 1}:${shown}`).join(',')}`); }
    await page.waitForFunction(name => { for (let o = window.cityScene?.getObjectByName(name); ; o = o.parent) if (!o?.visible) return false; else if (o === window.cityScene) return !!window.cityTourStops; }, root, { timeout: 240_000 });
    const form = await page.evaluate(async ({ id, root, radius, foot, floor, thick, without }) => {
      const [stop] = await window.cityTourStops({ [id.slice(0, 3)]: id[3] }), [ax, , az] = stop.target, object = window.cityScene.getObjectByName(root);
      object.updateWorldMatrix(true, true);
      const GROUNDS = /surroundings|quay|walkers|people|audience|garden$|court$/; // what the city adds round a model
      const PLANTS = /bark|crown|(in|kit)_(green|leaf_l|wood|crop)|^Leaf/i, left = without && new RegExp(without), planted = new Set();
      const all = []; // world x y z, nx ny nz per triangle corner
      // Large triangles (decks, lawns) are split until the ones past the edge can go alone.
      const inside = q => Math.hypot(q[0], q[2]) < radius && q[1] > -1, half = (a, b) => a.map((v, i) => (v + b[i]) / 2);
      const add = (t, depth) => {
        if (t.every(inside)) { all.push(...t); return; }
        const long = Math.max(...[0, 1, 2].map(i => Math.hypot(...[0, 1, 2].map(a => t[i][a] - t[(i + 1) % 3][a]))));
        if (t.some(inside) && long < radius / 8) { all.push(...t.map(q => { const k = Math.min(1, radius / Math.hypot(q[0], q[2])); return [q[0] * k, Math.max(-1, q[1]), q[2] * k, ...q.slice(3)]; })); return; }
        if (long < radius / 16 || depth > 9 || Math.max(...t.map(q => q[1])) < -1 || [0, 2].some(a => t.every(q => q[a] > radius) || t.every(q => q[a] < -radius))) return;
        const [a, b, c] = t, ab = half(a, b), bc = half(b, c), ca = half(c, a);
        for (const part of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) add(part, depth + 1);
      };
      object.traverse(mesh => {
        const g = mesh.geometry, p = g?.attributes.position, n = g?.attributes.normal;
        if (!mesh.isMesh || mesh.isSkinnedMesh || !p || !n) return;
        const finish = [mesh.material].flat()[0].name, from = all.length;
        if (left?.test(finish || 'plain')) return;
        for (let o = mesh; o && o !== object; o = o.parent) if (!o.visible || GROUNDS.test(o.name)) return;
        const V = object.position.constructor, M = mesh.matrixWorld.constructor, N = mesh.normalMatrix.constructor, v = new V(), m = new M(), nm = new N();
        for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
          if (mesh.isInstancedMesh) { mesh.getMatrixAt(k, m); m.premultiply(mesh.matrixWorld); } else m.copy(mesh.matrixWorld);
          nm.getNormalMatrix(m);
          const count = g.index ? g.index.count : p.count, first = g.drawRange.start, last = Math.min(count, first + g.drawRange.count);
          for (let i = first; i + 2 < last; i += 3) {
            const tri = [0, 1, 2].map(c => { const at = g.index ? g.index.getX(i + c) : i + c; v.fromBufferAttribute(p, at).applyMatrix4(m); const here = [v.x - ax, v.y, v.z - az]; v.fromBufferAttribute(n, at).applyMatrix3(nm).normalize(); return [...here, v.x, v.y, v.z]; });
            add(tri, 0);
          }
        }
        if (PLANTS.test(finish)) for (let i = from; i < all.length; i += 3) planted.add(i);
      });
      // Parts = triangles that touch. Only the building stays (rex 2026-12-08: no base): of what starts below LOW, only what rises
      // within `foot`, so the ground, its trees and its furniture go. Loose small things (walkers, lamps, door handles) would
      // only be specks: parts under 4 % of the form's size go too.
      const LOW = 8, weld = new Map(), up = [], box = [];
      const find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
      const point = (c, n) => { const key = `${planted.has(n - n % 3)}${Math.round(c[0] * 20)},${Math.round(c[1] * 20)},${Math.round(c[2] * 20)}`; let i = weld.get(key); if (i === undefined) { weld.set(key, i = up.length); up.push(i); box.push([...c.slice(0, 3), ...c.slice(0, 3)]); } return i; };
      const parts = all.map(point);
      for (let i = 0; i < parts.length; i += 3) for (const k of [1, 2]) { const a = find(parts[i]), b = find(parts[i + k]); if (a !== b) { up[b] = a; for (let x = 0; x < 3; x++) { box[a][x] = Math.min(box[a][x], box[b][x]); box[a][x + 3] = Math.max(box[a][x + 3], box[b][x + 3]); } } }
      const green = new Set([...planted].map(i => find(parts[i])));
      const least = box.reduce((y, b) => Math.max(y, b[4]), radius) * .04, [fx, fz, reach, legs = reach] = foot;
      const own = i => {
        const b = box[find(i)], out = Math.max(fx - b[0], b[3] - fx, fz - b[2], b[5] - fz), inner = Math.max(b[0] - fx, fx - b[3], b[2] - fz, fz - b[5]);
        return Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) > least && (b[1] > LOW || b[4] > floor && b[4] - b[1] > thick && !green.has(find(i)) && out < legs && inner < reach);
      };
      const stays = all.map((_, i) => own(parts[i - i % 3])), corners = all.filter((_, i) => stays[i]), part = parts.filter((_, i) => stays[i]);
      if (globalThis.holoParts) console.log(JSON.stringify([...new Set(parts.map(find))].map(i => [own(i), ...box[i].map(v => +v.toFixed(1))]).filter(b => b[2] < LOW && Math.hypot(b[4] - b[1], b[5] - b[2], b[6] - b[3]) > least)));
      // What no angle of the hologram shows (rooms, the far side) goes: every triangle drawn in its own colour from all round the range.
      const T = await import('/node_modules/.vite/deps/three.js'), count = corners.length / 3, geometry = new T.BufferGeometry(), seenFrom = new Uint8Array(count + 1);
      geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(corners.flatMap(c => c.slice(0, 3))), 3));
      geometry.setAttribute('tint', new T.BufferAttribute(new Float32Array(corners.flatMap((_, i) => { const n = Math.floor(i / 3) + 1; return [n & 255, n >> 8 & 255, n >> 16].map(v => v / 255); })), 3));
      const renderer = new T.WebGLRenderer({ antialias: false }), size = 2048, target = new T.WebGLRenderTarget(size, size), pixels = new Uint8Array(size * size * 4), scene = new T.Scene();
      scene.add(new T.Mesh(geometry, new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'attribute vec3 tint;flat varying vec3 c;void main(){c=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'flat varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}' })));
      renderer.setClearColor(0, 1);
      const eye = new T.Vector3(...stop.position.map((v, a) => v - stop.target[a])), far = eye.length(), bearing = Math.atan2(eye.x, eye.z), level = Math.asin(eye.y / far), tall = corners.reduce((y, c) => Math.max(y, c[1]), 0), middle = tall / 2;
      const camera = new T.PerspectiveCamera(2.4 * Math.atan(Math.max(tall, radius * 2) / 2 / far) * 180 / Math.PI, 1, 1, 2000);
      for (let yaw = -42; yaw <= 42; yaw += 7) for (const pitch of [-6, 2, 10]) {
        const a = bearing + yaw * Math.PI / 180, b = level + pitch * Math.PI / 180;
        camera.position.set(Math.sin(a) * Math.cos(b) * far, middle + Math.sin(b) * far, Math.cos(a) * Math.cos(b) * far); camera.lookAt(0, middle, 0);
        renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
        for (let i = 0; i < pixels.length; i += 4) seenFrom[pixels[i] | pixels[i + 1] << 8 | pixels[i + 2] << 16] = 1;
      }
      renderer.dispose();
      // A sliver too thin for a pixel stays when its corners are seen, or the surface would have pinholes.
      const met = new Set(part.filter((_, i) => seenFrom[Math.floor(i / 3) + 1])), kept = i => seenFrom[i / 3 + 1] || [0, 1, 2].every(k => met.has(part[i + k]));
      const shown = corners.filter((_, i) => kept(i - i % 3));
      const top = corners.reduce((y, c) => Math.max(y, c[1]), 0), unit = Math.max(top, radius);
      for (let cell = unit / 700; ; cell *= 1.12) {
        const grid = new Map(), sum = [], index = [], seen = new Set();
        const vertex = c => {
          const face = [3, 4, 5].reduce((b, a) => Math.abs(c[a]) > Math.abs(c[b]) ? a : b, 3), key = `${Math.round(c[0] / cell)},${Math.round(c[1] / cell)},${Math.round(c[2] / cell)},${face}${c[face] > 0}`;
          let at = grid.get(key); if (at === undefined) { grid.set(key, at = sum.length); sum.push([0, 0, 0, 0, 0, 0, 0]); }
          for (let a = 0; a < 6; a++) sum[at][a] += c[a]; sum[at][6]++;
          return at;
        };
        const cellOf = c => `${Math.round(c[0] / cell)},${Math.round(c[1] / cell)},${Math.round(c[2] / cell)}`;
        for (let i = 0; i < shown.length; i += 3) {
          const t = [shown[i], shown[i + 1], shown[i + 2]], cells = t.map(cellOf);
          if (new Set(cells).size < 3) continue;
          const key = [...cells].sort().join('|'); if (seen.has(key)) continue; seen.add(key);
          index.push(...t.map(vertex));
        }
        if (sum.length > 60_000 || index.length > 300_000) continue;
        return { unit, cell, source: count, shown: shown.length / 3, index, offset: stop.position.map((v, a) => v - stop.target[a]), aimY: stop.target[1],
          vertices: sum.map(s => { const l = Math.hypot(s[3], s[4], s[5]) || 1; return [s[0] / s[6], s[1] / s[6], s[2] / s[6], s[3] / l, s[4] / l, s[5] / l]; }) };
      }
    }, { id, root, radius, foot, floor, thick, without });
    const { vertices, index, unit, offset } = form, head = 4 + 8 + 16, out = Buffer.alloc(head + vertices.length * 8 + index.length * 2);
    out.write('HOLO', 0, 'latin1'); out.writeUInt32LE(vertices.length, 4); out.writeUInt32LE(index.length, 8);
    [...offset, unit].forEach((v, i) => out.writeFloatLE(v, 12 + i * 4));
    vertices.forEach(([x, y, z, nx, ny, nz], i) => {
      const at = head + i * 8; [x, y, z].forEach((v, a) => out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v / unit)) * 32767), at + a * 2));
      const l = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1; let u = nx / l, w = nz / l;
      if (ny < 0) [u, w] = [(1 - Math.abs(w)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (w < 0 ? -1 : 1)];
      out.writeInt8(Math.round(u * 127), at + 6); out.writeInt8(Math.round(w * 127), at + 7);
    });
    index.forEach((v, i) => out.writeUInt16LE(v, head + vertices.length * 8 + i * 2));
    writeFileSync(fileURLToPath(new URL(`../survey/src/ui/hand/assets/${id}.holo`, import.meta.url)), out);
    console.log(`${id}: ${form.source} triangles, ${form.shown} in view → ${index.length / 3} triangles, ${vertices.length} vertices, ${unit.toFixed(1)} m, cell ${form.cell.toFixed(2)} m, ${(out.length / 1024).toFixed(0)} KB`);
  }
} finally { await browser.close(); }
