// Draws the six cars from the GLB: equal parts of all cars go into shared InstancedMeshes, only the lamps of each end, the numbers and the
// five bellows are separate. Poses come from track.js; nothing here knows about time.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { T, joints, toWorld } from './track.js';
import { B } from './city.js';

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0), E = new THREE.Euler(0, 0, 0, 'YZX'), m4 = new THREE.Matrix4(), V = new THREE.Vector3();
const IN = /^y75_in_/;

export class Train {
  constructor(gltf) {
    const src = gltf.scene; src.updateMatrixWorld(true); this.root = new THREE.Group(); this.root.name = 'train'; this.nodes = {}; this.batches = []; this.shown = [1, 1, 1, 1, 1, 1];
    const A = gltf.parser.associations, J = gltf.parser.json;      // node names straight from the file: shared meshes make the loader rename objects
    src.traverse(o => { const k = A.get(o)?.nodes, nm = k === undefined ? '' : J.nodes[k].name; if (nm.startsWith('Y75_')) { this.nodes[nm.slice(4)] = o; o.userData.n = nm.slice(4); } if (o.userData.train_meta) this.meta = JSON.parse(o.userData.train_meta); });
    this.src = src; this.cars = [1, 2, 3, 4, 5, 6].map(i => this.nodes['c' + i]); this.mats = {};
    src.traverse(o => { if (o.isMesh && !this.mats[o.material.name]) { const m = o.material; this.mats[m.name] = m; if (m.map) m.map.anisotropy = 8; } });
    const M = k => this.mats['y75_' + k], clone = (k, n) => { const m = M(k).clone(); m.name = n; return m; };
    this.lamp = { 1: {}, 6: {} }; for (const e of [1, 6]) for (const k of ['lamp_head', 'lamp_high', 'lamp_line']) this.lamp[e][k] = clone(k, `${k}_${e}`);
    this.doorLamp = { L: clone('lamp_door', 'door_L'), R: clone('lamp_door', 'door_R') };
    // collect: key -> { geometry, material, items: [{ node, pair, car }] }
    const groups = new Map(), put = (g, m, node, pair, car) => { const k = g.uuid + m.uuid; if (!groups.has(k)) groups.set(k, { g, m, items: [] }); groups.get(k).items.push({ node, pair, car }); };
    const merged = {};                                              // static body parts of the lead and the middle car, one geometry per material
    for (let i = 1; i <= 6; i++) {
      const lead = i === 1 || i === 6, body = this.nodes[`c${i}_body`], inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), kind = lead ? 'lead' : 'mid', first = !merged[kind]; if (first) merged[kind] = {};
      this.cars[i - 1].traverse(o => {
        if (!o.isMesh) return; let n = o; while (!n.userData.n) n = n.parent; const role = n.userData.car_role, mat = o.material.name.slice(4);
        if (/^lamp_(head|high|line)$/.test(mat)) return put(o.geometry, this.lamp[i][mat], o, null, i);
        if (mat === 'lamp_door') { const s = n.userData.n.endsWith('_L') !== (i === 6) ? 'L' : 'R'; return put(o.geometry, this.doorLamp[s], o, null, i); }
        let p = n, stat = role !== 'decal' && role !== 'door'; while (p && p !== body) p = p.parent; if (!p) stat = false;
        if (!stat) return put(o.geometry, o.material, o, null, i);
        if (first) (merged[kind][mat] ||= []).push(o.geometry.clone().applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)));
      });
      if (first) for (const [mat, list] of Object.entries(merged[kind])) { for (const g of list) for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); if (list.some(g => !g.attributes.uv)) for (const g of list) g.deleteAttribute('uv'); merged[kind][mat] = mergeGeometries(list); }
      for (const [mat, g] of Object.entries(merged[kind])) put(g, M(mat), body, null, i);
    }
    for (let k = 1; k <= 5; k++) this.nodes['coupler_' + k].traverse(o => { if (o.isMesh) put(o.geometry, o.material, o, true, k); });
    for (const { g, m, items } of groups.values()) { const im = new THREE.InstancedMesh(g, m, items.length); im.frustumCulled = false; const gl = m.transparent; im.castShadow = !gl && !IN.test(m.name); im.receiveShadow = !gl; im.renderOrder = gl ? 2 : 0; im.name = m.name; this.batches.push({ im, items }); this.root.add(im); }
    // bellows: own vertices, bent between the two car ends
    this.gang = []; for (let k = 1; k <= 5; k++) { const list = []; this.nodes['gangway_' + k].traverse(o => { if (o.isMesh) { const g = o.geometry.clone(); g.applyMatrix4(m4.multiplyMatrices(m4.copy(this.nodes['gangway_' + k].matrixWorld).invert(), o.matrixWorld)); const me = new THREE.Mesh(g, o.material); me.frustumCulled = false; me.castShadow = true; this.root.add(me); list.push({ me, base: g.attributes.position.array.slice() }); } }); this.gang.push(list); }
    // moving nodes
    const N = this.nodes; this.doors = []; this.wheels = []; this.guides = []; this.bogies = []; this.arms = [];
    for (let i = 1; i <= 6; i++) { const f = i === 6 ? -1 : 1;
      for (const s of 'LR') for (const d of '12') for (const l of 'ab') { const n = N[`c${i}_door_${s}${d}${l}`]; this.doors.push({ n, x: n.position.x, dir: l === 'a' ? 1 : -1, side: (s === 'L') === (f === 1) ? 'L' : 'R' }); }
      for (const a of 'FR') { const b = N[`c${i}_bogie_${a}`]; this.bogies.push({ n: b, car: i - 1, front: (a === 'F') === (f === 1) });
        for (const s of 'LR') { const y = (s === 'L' ? 1 : -1) * f; this.wheels.push({ n: N[`c${i}_bogie_${a}_wheel_${s}`], car: i - 1, front: (a === 'F') === (f === 1), y, f });
          const ax = f * (a === 'F' ? 1 : -1), L = s === 'L' ? 1 : -1, sh = N[`c${i}_bogie_${a}_c${s}`]; if (sh) this.arms.push({ n: sh, s: L, y, off: ax * (T.AX + T.CX), car: i - 1, kind: 'c' });
          for (const w of '12') { const off = ax * T.AX + f * (w === '1' ? 1 : -1) * T.GX, g = `c${i}_bogie_${a}_g${s}${w}`; this.arms.push({ n: N[g], s: L, y, off, car: i - 1, kind: 'g' }); this.guides.push({ n: N[g + '_w'], y, off, car: i - 1 }); } } } }
    // soft glow in front of the lamps: [end, x, y, z, size, kind]
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g2 = cv.getContext('2d'), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,255,255,.45)'); gr.addColorStop(.5, 'rgba(255,255,255,.09)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); const gt = new THREE.CanvasTexture(cv);
    this.glow = []; for (const e of [1, 6]) for (const [kind, y, z, size] of [['head', -.10, 1.72, .85], ['head', .11, 1.72, .85], ['line', -.78, 1.26, .7], ['line', .78, 1.26, .7]]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); s.renderOrder = 5; this.root.add(s); this.glow.push({ s, e, kind, p: B(4.37, y, z), size }); }
    this.led = M('led').map; this.lcd = M('lcd').map; this.state = {};
  }
  /** cars: trainPose(); o: { s, door, side, guide: (s) => inward shift of the guide wheels, collect: same for the collectors } */
  pose(cars, o = {}) {
    cars.forEach((c, i) => { const n = this.cars[i]; n.position.copy(B(c.x, c.y, c.z)); n.quaternion.setFromEuler(E.set(0, c.h, c.pitch)); });
    for (const b of this.bogies) b.n.rotation.y = b.front ? cars[b.car].yawF : cars[b.car].yawR;
    for (const w of this.wheels) { const c = cars[w.car], q = w.front ? c.F : c.R, s = c.s + (w.front ? T.AX : -T.AX); w.n.rotation.z = -w.f * (s - w.y * T.TRACK / 2 * q.h) / T.RT; }
    for (const g of this.guides) g.n.rotation.y = g.y * cars[g.car].s / T.RG;
    for (const a of this.arms) { const k = (a.kind === 'g' ? o.guide : o.collect)?.(cars[a.car].s + a.off, a.y) || 0; a.n.position.z = a.s * k; }
    for (const d of this.doors) d.n.position.x = d.x + d.dir * T.TRAVEL * (d.side === o.side ? o.door || 0 : 0);
    const J = cars.slice(0, 5).map((a, k) => [a, cars[k + 1]]);
    J.forEach(([a, b], k) => {
      const p = toWorld(a, -T.HALF + .25, 0), q = toWorld(b, T.HALF - .25, 0), n = this.nodes['coupler_' + (k + 1)]; n.position.copy(B((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (a.z + b.z) / 2)); n.quaternion.setFromEuler(E.set(0, Math.atan2(p[1] - q[1], p[0] - q[0]), 0));
      for (const { me, base } of this.gang[k]) { const P = me.geometry.attributes.position, A = P.array; for (let i = 0; i < base.length; i += 3) { const t = (base[i] + .25) / .5, y = -base[i + 2], z = base[i + 1], u = toWorld(b, T.HALF, y), w = toWorld(a, -T.HALF, y); A[i] = u[0] + (w[0] - u[0]) * t; A[i + 2] = -(u[1] + (w[1] - u[1]) * t); A[i + 1] = z + b.z + (a.z - b.z) * t; } P.needsUpdate = true; me.geometry.computeVertexNormals(); me.visible = !!(this.shown[k] && this.shown[k + 1]); }
    });
    this.src.updateMatrixWorld(true);
    for (const { im, items } of this.batches) { items.forEach((it, i) => im.setMatrixAt(i, this.shown[it.car - 1] && (!it.pair || this.shown[it.car]) ? it.node.matrixWorld : ZERO)); im.instanceMatrix.needsUpdate = true; }
    for (const g of this.glow) { g.s.position.copy(g.p).applyMatrix4(this.nodes[`c${g.e}_dir`].matrixWorld); }
    this.last = cars;
  }
  show(list) { this.shown = [1, 2, 3, 4, 5, 6].map(i => +list.includes(i)); }
  /** lead: the end (1 or 6) that faces the way of travel; dest: 0 Toyosu, 1 Shimbashi */
  lights({ lead, dest, night, doorSide, cabin = true, high = false, blink = 1 }) {
    const set = (m, col, k) => { m.emissive.set(col); m.emissiveIntensity = k; };
    for (const e of [1, 6]) { const L = this.lamp[e], f = e === lead; set(L.lamp_head, 0xfff4e2, f ? (night ? 9 : 4) : 0); set(L.lamp_high, 0xfff4e2, f && high ? 9 : 0); set(L.lamp_line, f ? 0x1c4dff : 0xff0a06, f ? (night ? 2.4 : 2.2) : (night ? 1.15 : 1.6)); L.lamp_line.color.set(f ? 0x1a2f80 : 0x5a0a08); }
    for (const g of this.glow) { const f = g.e === lead, on = this.shown[g.e - 1] && (g.kind === 'line' || f); g.s.visible = !!on; g.s.material.color.set(g.kind === 'head' ? 0xfff0d8 : f ? 0x2850ff : 0xff1408).multiplyScalar(g.kind === 'head' ? (night ? .95 : .35) : night ? (f ? .35 : .6) : .12); g.s.scale.setScalar(g.size * (night ? 1.5 : 1)); }
    for (const s of ['L', 'R']) set(this.doorLamp[s], 0xff2414, doorSide === s ? 3 * blink : 0);
    set(this.mats.y75_lamp_cabin, 0xfffaf0, cabin ? (night ? 1.7 : 1.2) : 0);
    for (const m of Object.values(this.mats)) if (IN.test(m.name)) { m.emissive.copy(m.color); m.emissiveIntensity = cabin ? (night ? .42 : .12) : 0; }
    for (const k of ['led', 'lcd']) { const m = this.mats['y75_' + k]; m.emissive.set(0xffffff); m.emissiveMap = m.map; m.emissiveIntensity = k === 'led' ? (night ? 1.5 : 2.4) : (night ? .75 : 1); if (!m.userData.set) { m.userData.set = 1; m.needsUpdate = true; } }
    this.led.offset.y = dest ? .25 : 0; this.state = { lead, dest, night, doorSide };
  }
  joints() { return joints(this.last); }
  setLcd(canvasTex) { const m = this.mats.y75_lcd; m.map = m.emissiveMap = canvasTex; m.needsUpdate = true; }
}
