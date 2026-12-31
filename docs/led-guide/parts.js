// 零件模型。單位 cm，照實際尺寸；每件回傳 Group，g.terms 為本地端點 {p, d, depth}。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PIN } from './net.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cache = new Map();
export const mat = (c, r = .55, m = 0, x = {}) => {
  const k = JSON.stringify([c, r, m, x]);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x }));
  return cache.get(k);
};
const BLK = () => mat('#26282b', .5), METAL = () => mat('#d3d7da', .25, 1), CU = () => mat('#c9824a', .35, 1), GREY = () => mat('#aeb4b9', .5);
const clear = (c, o) => mat(c, .15, 0, { transparent: true, opacity: o, depthWrite: false });

export function box(g, w, h, d, x, y, z, m, r = .06) {
  const geo = r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
export function cyl(g, r1, r2, len, x, y, z, m, axis = 'y', seg = 28) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), m);
  if (axis === 'x') o.rotation.z = -Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2;
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
export function decal(g, w, h, draw, x, y, z, rot = [-Math.PI / 2, 0, 0], ppc = 90) {
  const c = document.createElement('canvas'); c.width = Math.round(w * ppc); c.height = Math.round(h * ppc);
  const q = c.getContext('2d'); q.textAlign = 'center'; q.textBaseline = 'middle'; draw(q, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 }));
  o.position.set(x, y, z); o.rotation.set(...rot); g.add(o); o.userData.redraw = f => { q.clearRect(0, 0, c.width, c.height); f(q, c.width, c.height); t.needsUpdate = true; }; return o;
}
const text = (s, col = '#fff', px = 40, w = 700) => (q, W, H) => { q.fillStyle = col; q.font = `${w} ${px}px "Helvetica Neue",Arial,sans-serif`; String(s).split('\n').forEach((l, i, a) => q.fillText(l, W / 2, H / 2 + (i - (a.length - 1) / 2) * px * 1.15)); };
const tube = (g, pts, r, m, seg = 40) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, 10), m); o.castShadow = true; g.add(o); return o; };
const G = (terms = {}) => { const g = new THREE.Group(); g.terms = terms; return g; };
const T = (x, y, z, dx, dy, dz, depth = .9) => ({ p: V(x, y, z), d: V(dx, dy, dz), depth });

export function clamp(name, yaw = 0, xray = false) { // DIANN 一入二出，照實物相：實色灰殼、窄身橙掣、兩隻螺絲耳；單孔側在 −x。xray：示範用透視外殼
  const Z = .34, g = G({ in: T(-1.95, .55, 0, -1, 0, 0), 1: T(1.95, .55, Z, 1, 0, 0), 2: T(1.95, .55, -Z, 1, 0, 0) });
  const shell = xray ? mat('#9fbcc4', .08, 0, { transparent: true, opacity: .4, depthWrite: false }) : mat('#a3a29d', .62), dark = mat('#141414', .9);
  const B = (w, h, d, x, y, z, r) => { const o = box(g, w, h, d, x, y, z, shell, r); if (xray) { o.renderOrder = 3; o.castShadow = false; } return o; };
  B(1.64, 1.02, 1.46, 1.13, .52, 0, .07); B(1.64, 1.02, .96, -1.13, .52, 0, .07); B(.7, 1.2, 1.46, 0, .61, 0, .06); // 雙孔側較闊、單孔側較窄、中間高一級
  for (const z of [.6, 0, -.6]) B(1.2, .18, z ? .2 : .24, .95, 1.1, z, .04); for (const z of [.36, -.36]) B(1.2, .18, .2, -.95, 1.1, z, .04); // 掣兩旁的護邊
  for (const s of [1, -1]) { cyl(g, .3, .3, .5, -.5, .25, s * .8, shell); cyl(g, .15, .15, .012, -.5, .507, s * .8, dark).castShadow = false; }
  if (!name) cyl(g, .13, .13, .012, 0, 1.217, 0, dark).castShadow = false;
  if (xray) { const cu = CU(); box(g, .9, .14, 1, 0, .4, 0, cu, .02); box(g, 1.1, .1, .4, -.9, .35, 0, cu, .02); for (const z of [Z, -Z]) box(g, 1.1, .1, .4, .9, .35, z, cu, .02); }
  for (const [x, z] of [[-1.955, 0], [1.955, Z], [1.955, -Z]]) { const h = cyl(g, .19, .19, .012, x, .55, z, dark, 'x'); h.castShadow = false; }
  g.levers = [];
  for (const [x, z, s] of [[-.42, 0, -1], [.42, Z, 1], [.42, -Z, 1]]) {
    const h = new THREE.Group(), o = mat('#ec4a1c', .42); h.position.set(x, 1.1, z); box(h, 1.5, .16, .27, s * .75, .1, 0, o, .06); box(h, .22, .2, .3, s * 1.5, .07, 0, o, .06); g.add(h); h.userData.s = s; g.levers.push(h);
  }
  if (name) { const p = name[0] === 'P'; box(g, .64, .04, 1.2, 0, 1.23, 0, mat(p ? '#c8231d' : '#1d2226', .7), .015); decal(g, .64, .64, text(name, '#fff', 39), 0, 1.255, 0, [-Math.PI / 2, 0, -yaw]); }
  return g;
}
export function setLever(h, k) { h.rotation.z = h.userData.s * k * 1.45; }

export function j6266() { // 15×18.1×36 mm，灰端子朝 +x，圓孔朝 −x
  const g = G({ '+': T(1.8, .55, .36, 1, 0, 0, .7), '-': T(1.8, .55, -.36, 1, 0, 0, .7), jack: T(-1.8, .62, 0, -1, 0, 0, .9) });
  const b = BLK(); const prof = [[-.9, .42], [-.55, .46], [-.2, .62], [.2, .72], [.75, .76]];
  for (let i = 0; i < prof.length - 1; i++) { const [x0, a] = prof[i], [x1, c] = prof[i + 1]; box(g, x1 - x0 - .05, (a + c) * .9, (a + c), (x0 + x1) / 2, .64, 0, b, .12); box(g, x1 - x0 + .06, (a + c) * .8, (a + c) * .9, (x0 + x1) / 2, .64, 0, mat('#17191b', .7), .1); }
  cyl(g, .45, .5, .95, -1.33, .62, 0, b, 'x'); cyl(g, .4, .4, .14, -1.76, .62, 0, METAL(), 'x');
  cyl(g, .29, .29, .1, -1.81, .62, 0, mat('#0c0d0e', .9), 'x'); cyl(g, .1, .1, .25, -1.78, .62, 0, METAL(), 'x');
  box(g, 1.05, 1.05, 1.5, 1.27, .56, 0, mat('#9ba3a8', .5), .06); box(g, .5, .35, 1.46, 1.02, 1.2, 0, mat('#9ba3a8', .5), .05);
  for (const z of [.36, -.36]) cyl(g, .2, .2, .06, 1.785, .5, z, mat('#101214', .9), 'x');
  for (const [z, c] of [[.36, '#d3241f'], [-.36, '#1b1d20']]) { box(g, .75, .16, .5, 1.45, 1.32, z, mat(c, .4), .05); box(g, .18, .26, .5, 1.12, 1.42, z, mat(c, .4), .05); }
  decal(g, .5, .5, text('＋', '#d3241f', 42), 1.8, .88, .36, [0, Math.PI / 2, 0]); decal(g, .5, .5, text('−', '#111', 42), 1.8, .88, -.36, [0, Math.PI / 2, 0]);
  return g;
}
export function adapter() { // 母孔 −x，公插頭 +x
  const g = G(); const b = BLK();
  cyl(g, .52, .52, 1.7, -.75, .62, 0, b, 'x'); for (let i = 0; i < 5; i++) cyl(g, .55, .55, .1, -1.3 + i * .24, .62, 0, mat('#1b1d1f', .7), 'x');
  cyl(g, .36, .5, .9, .5, .62, 0, b, 'x'); cyl(g, .275, .275, .95, 1.4, .62, 0, METAL(), 'x'); cyl(g, .13, .13, .02, 1.885, .62, 0, mat('#0c0d0e', .9), 'x');
  cyl(g, .3, .3, .03, -1.61, .62, 0, mat('#08090a', .95), 'x'); cyl(g, .11, .11, .1, -1.6, .62, 0, METAL(), 'x');
  return g;
}
export function dcPlug() { const g = G({ w: T(-1.3, .62, 0, -1, 0, 0, 0) }); const b = BLK(); cyl(g, .5, .5, 1.5, -.15, .62, 0, b, 'x'); cyl(g, .5, .22, .7, -1.2, .62, 0, b, 'x').rotation.z = Math.PI / 2; cyl(g, .275, .275, .95, 1.05, .62, 0, METAL(), 'x'); cyl(g, .13, .13, .02, 1.535, .62, 0, mat('#08090a', .9), 'x'); return g; }
export function usbc() { const g = G({ w: T(1.5, 0, 0, 1, 0, 0, 0) }); box(g, .65, .25, .84, -.3, 0, 0, METAL(), .12); box(g, 1.3, .62, 1.12, .65, 0, 0, BLK(), .2); cyl(g, .22, .3, .5, 1.45, 0, 0, BLK(), 'x'); return g; }
export function momax() { // 示意外形；插口面朝 +x
  const g = G({ C1: T(3.2, 2.35, .7, 1, 0, 0, 0) });
  box(g, 6.4, 3.4, 6.4, 0, 1.72, 0, mat('#eceff0', .42), .5); box(g, .06, 2.7, 5.4, 3.18, 1.75, 0, mat('#33383c', .5), .02);
  const P = (y, z, c, w, h) => { box(g, .05, h, w, 3.21, y, z, mat(c ? '#c9ced1' : '#dfe3e5', .3, .8), .02); box(g, .06, h * .55, w * .8, 3.22, y, z, mat('#0d0f10', .8), .02); };
  P(2.35, .7, 1, .95, .36); P(2.35, -1.3, 1, .95, .36); P(1.1, .7, 0, 1.35, .62); P(1.1, -1.3, 0, 1.35, .62);
  const L = (s, y, z) => decal(g, .8, .4, text(s, '#dfe6e8', 26), 3.222, y, z, [0, Math.PI / 2, 0]); L('C1', 2.78, .7); L('C2', 2.78, -1.3); L('A1', 1.62, .7); L('A2', 1.62, -1.3);
  decal(g, 4.6, 2.2, (q, W, H) => { q.fillStyle = '#59646b'; q.font = '600 30px Arial'; q.fillText('MOMAX  UM23', W / 2, 38); q.font = '22px Arial'; q.fillText('USB-C1 / C2 :', W / 2, 88); q.fillStyle = '#0c6f73'; q.font = '700 32px Arial'; q.fillText('5V ⎓ 3A', W / 2, 126); q.fillStyle = '#59646b'; q.font = '18px Arial'; q.fillText('9V⎓3A  …  20V⎓5A', W / 2, 168); }, 0, 3.43, 0, [-Math.PI / 2, 0, 0], 90);
  return g;
}
export function fuseHolder(name, side = -1) { // 約 41×33×14 mm；開口朝 +z，兩頭出線
  const g = G({ a: T(-2.15, .7, 0, -1, 0, 0, 0), b: T(2.15, .7, 0, 1, 0, 0, 0) }); const b = mat('#1d1f21', .6);
  box(g, 2.9, 1.3, 2.1, 0, .7, -.15, b, .16); for (let i = 0; i < 9; i++) box(g, .1, .06, 1.5, -1 + i * .25, 1.36, -.2, b, .02);
  box(g, 3.3, 1.4, .5, 0, .7, 1, b, .16); const slot = box(g, 2.5, .8, .1, 0, .7, 1.22, mat('#060707', .9), .04); slot.castShadow = false;
  for (const x of [-.62, .62]) box(g, .7, .12, .1, x, .7, 1.24, METAL(), .02);
  for (const s of [-1, 1]) { cyl(g, .38, .38, .6, s * 1.7, .7, 0, b, 'x'); cyl(g, .32, .32, .3, s * 2, .7, 0, mat('#141617', .7), 'x'); }
  const cap = new THREE.Group(); box(cap, 3.4, 1.5, 1.8, 0, .75, 0, b, .28); g.add(cap); g.cap = cap; g.capAt = k => { cap.position.set(side * 3.4 * (1 - k), 0, 3.6 * (1 - k) + 1.55 * k); cap.rotation.y = -side * .35 * (1 - k); if (g.tether) g.tether.visible = k < .5; }; g.capAt(0);
  const tw = tube(g, [V(side * 1.6, .4, .9), V(side * 2.4, .25, 1.4), V(side * 2.6, .25, 2.1), V(side * 2.9, .4, 2.9)], .1, b); g.tether = tw;
  decal(g, 1.2, .8, text(name, '#fff', 56), 0, 1.4, -.2); return g;
}
export function fuse() { // 2A 灰色；插腳朝 −z
  const g = G(); const b = clear('#7d8286', .72); b.depthWrite = true;
  box(g, 1.9, .5, .75, 0, .7, .3, b, .07); box(g, 1.6, .42, .7, 0, .7, -.3, b, .05);
  for (const x of [-.55, .55]) box(g, .5, .07, 1.4, x, .7, -.75, METAL(), .02);
  decal(g, .8, .6, text('2', '#fff', 60), 0, .96, .3); decal(g, .8, .5, text('2', '#fff', 44), 0, .7, .685, [0, 0, 0]); return g;
}
function led(g, x, on) { box(g, .5, .16, .5, x, .1, 0, mat('#f0f1ee', .4), .03); const o = cyl(g, .19, .19, .02, x, .185, 0, new THREE.MeshStandardMaterial({ color: '#d9d6b4', roughness: .3, emissive: '#000' }), 'y', 24); o.castShadow = false; g.leds.push(o); }
export function strip(end, n = 5) { // 局部 +x 為箭嘴方向；A 端線向 −x，B 端線向 +x
  const g = G(); g.leds = []; const P = 3.333, L = n * P, A = end === 'A', s = A ? 1 : -1, q0 = A ? 0 : -L;
  box(g, L, .035, 1, q0 + L / 2, .02, 0, mat('#141618', .5), 0);
  for (let i = 0; i < n; i++) { const x0 = q0 + i * P, m = x0 + P * .5; led(g, m);
    box(g, .16, .06, .3, m + .75, .07, .12, mat('#b98a5a', .5), .01);
    decal(g, .9, .3, (q, W, H) => { q.strokeStyle = q.fillStyle = '#fff'; q.lineWidth = 5; q.beginPath(); q.moveTo(4, H / 2); q.lineTo(W - 20, H / 2); q.stroke(); q.beginPath(); q.moveTo(W - 26, 2); q.lineTo(W - 2, H / 2); q.lineTo(W - 26, H - 2); q.fill(); }, m + .75, .042, -.32);
    if (i || !A) { for (const z of [-.33, 0, .33]) box(g, .3, .012, .17, x0, .042, z, mat('#e2a13c', .35, .7), 0);
      decal(g, .55, .95, (q, W, H) => { q.fillStyle = '#fff'; q.font = '600 17px Arial'; ['GND', 'DI', '5V'].forEach((t, k) => q.fillText(t, W / 2, H / 2 + (k - 1) * .33 * 90)); }, x0 + .42, .043, 0); } }
  const sh = box(g, 1.7, .26, 1.08, -s * .8, .13, 0, mat('#161819', .75), .1);
  const x = -s * 1.65;
  g.terms = { '5V': T(x, .16, .33, -s, 0, 0, 0), GND: T(x, .16, -.33, -s, 0, 0, 0), DIN: T(x, .16, 0, -s, 0, 0, 0) };
  // 省略號：另一端以斷口表示
  const cut = A ? L : -L; for (let i = 0; i < 3; i++) box(g, .16, .05, .16, cut + s * (.6 + i * .5), .04, 0, mat('#6d7a80', .6), .02);
  return g;
}
export function jst(pins) { // 三位 JST-SM；線在 −z，插口朝 +z
  const q = pins ? -1 : 1, g = G({ GND: T(-.25 * q, .4, -.7, 0, 0, -1, 0), DIN: T(0, .4, -.7, 0, 0, -1, 0), '5V': T(.25 * q, .4, -.7, 0, 0, -1, 0) }); const b = mat('#1c1e20', .5);
  box(g, .98, .62, .85, 0, .4, -.3, b, .05); for (const s of [-1, 1]) box(g, .16, .42, .5, s * .56, .4, -.15, b, .05);
  if (pins) { box(g, 1.02, .1, .8, 0, .7, .45, b, .02); box(g, 1.02, .1, .8, 0, .1, .45, b, .02); for (const s of [-1, 1]) box(g, .08, .6, .8, s * .48, .4, .45, b, .02); for (const x of [-.25, 0, .25]) box(g, .07, .07, .8, x, .4, .4, METAL(), .01); }
  else { box(g, .86, .44, .75, 0, .4, .45, b, .04); for (const x of [-.25, 0, .25]) { box(g, .15, .2, .02, x, .4, .83, mat('#060707', .9), 0); box(g, .1, .02, .3, x, .625, .5, mat('#d7b25a', .3, .9), 0); } }
  return g;
}
export function cap1000() { // 10×9 mm，平放，腳向 −z；負極條紋在 +x（N2 一邊）
  const g = G(); cyl(g, .5, .5, .9, 0, .52, .45, mat('#1b1c22', .35), 'z', 40); cyl(g, .45, .45, .02, 0, .52, .905, METAL(), 'z'); const k = new THREE.Mesh(new THREE.TorusGeometry(.47, .04, 8, 40), mat('#1b1c22', .35)); k.position.set(0, .52, .89); g.add(k);
  // 條紋：圓柱側面朝上偏 +x 的一條弧
  const sg = new THREE.BufferGeometry(), ps = [], ix = []; for (let i = 0; i <= 10; i++) { const a = .1 + i * .09; for (const z of [.02, .84]) ps.push(Math.cos(a) * .506, .52 + Math.sin(a) * .506, z); if (i < 10) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  sg.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); sg.setIndex(ix); sg.computeVertexNormals(); g.add(new THREE.Mesh(sg, mat('#c3c7ce', .5, 0, { side: 2 })));
  for (const z of [.2, .45, .7]) { const m = box(g, .02, .16, .05, Math.cos(.55) * .512, .52 + Math.sin(.55) * .512, z, mat('#1b1c22', .5), 0); m.rotation.z = .55; m.castShadow = false; }
  { const d = decal(g, .5, .4, text('1000µF\n10V', '#dfe2e8', 12), -.12, 1.026, .45); d.rotation.y = 0; }; return g;
}
export function lead(g, pts, r = .028) { return tube(g, pts, r, METAL(), 30); }
export function c104() { const g = G(); const b = mat('#2f8fd6', .35); const o = new THREE.Mesh(new THREE.SphereGeometry(.21, 24, 18), b); o.scale.set(1, 1.05, .62); o.position.y = .62; o.castShadow = true; g.add(o); for (const s of [-1, 1]) lead(g, [V(s * .127, -.4, 0), V(s * .127, .2, 0), V(s * .1, .5, 0)], .025); decal(g, .3, .2, text('104', '#0d2a44', 11), 0, .64, .131, [0, 0, 0]); return g; }
export function resistor(span, bands, along = 'x') { const g = G(); const m = mat('#d9c08f', .55); const y = .32; cyl(g, .11, .11, .5, 0, y, 0, m, 'x'); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.135, 18, 14), m); e.position.set(s * .24, y, 0); e.castShadow = true; g.add(e); lead(g, [V(s * span / 2, -.4, 0), V(s * span / 2, y - .1, 0), V(s * (span / 2 - .1), y, 0), V(s * .3, y, 0)], .026); } bands.forEach((c, i) => cyl(g, .118, .118, .05, -.17 + i * .11, y, 0, mat(c, .5), 'x')); return g; }
// 400 孔麵包板 8.3 × 5.5 cm；V 排在外、G 排在內
export const BB = { x: r => -3.683 + (r - 1) * .254, z: (s, c) => (s === 'f' ? 1 : -1) * (.381 + c * .254), rail: { G: 2.0, V: 2.3 }, top: .85 };
export function breadboard() {
  const g = G(); box(g, 8.3, .85, 5.5, 0, .425, 0, mat('#f2f1ec', .7), .08); box(g, 8.1, .1, .28, 0, .83, 0, mat('#cfcfc8', .8), 0);
  const hs = []; for (let r = 1; r <= 30; r++) { for (const s of ['f', 'b']) { for (let c = 0; c < 5; c++) hs.push([BB.x(r), BB.z(s, c)]); if (r % 6) for (const k of ['V', 'G']) hs.push([BB.x(r), (s === 'f' ? 1 : -1) * BB.rail[k]]); } }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, .02, .11), mat('#3a3c3d', .9), hs.length), M = new THREE.Matrix4(); hs.forEach(([x, z], i) => im.setMatrixAt(i, M.makeTranslation(x, .853, z))); g.add(im);
  for (const s of [1, -1]) { box(g, 7.7, .012, .035, 0, .853, s * 2.47, mat('#d02a24', .6), 0); box(g, 7.7, .012, .035, 0, .853, s * 1.83, mat('#2458b8', .6), 0); for (const x of [-3.95, 3.95]) { decal(g, .4, .4, text('V', '#d02a24', 28), x, .856, s * 2.28); decal(g, .4, .4, text('G', '#2458b8', 28), x, .856, s * 1.98); } }
  for (let r = 1; r <= 30; r += (r === 1 ? 4 : 5)) for (const z of [1.62, -1.62]) decal(g, .3, .2, text(r, '#8b8d88', 15, 500), BB.x(r), .855, z);
  // 示範：相通的孔
  g.demo = new THREE.Group(); const h = (w, d, x, z, c) => { const o = box(g.demo, w, .03, d, x, .87, z, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .55 }), 0); o.castShadow = false; };
  h(.2, 1.22, BB.x(24), BB.z('f', 2), '#0f9a72'); h(.2, 1.22, BB.x(24), BB.z('b', 2), '#d98a00'); h(7.5, .2, 0, 2.3, '#d02a24'); h(7.5, .2, 0, 2.0, '#2458b8'); g.demo.visible = false; g.add(g.demo); return g;
}
export function ic() { // DIP-20，缺口朝 −x
  const g = G(); const L = 2.45; box(g, L, .34, .64, 0, .3, 0, mat('#212326', .6), .04); const n = cyl(g, .1, .1, .05, -L / 2 + .02, .462, 0, mat('#0a0b0c', .9)); n.castShadow = false; cyl(g, .045, .045, .02, -L / 2 + .16, .468, .2, mat('#0a0b0c', .9));
  for (let i = 0; i < 10; i++) for (const s of [1, -1]) { const x = (i - 4.5) * .254; box(g, .13, .03, .12, x, .28, s * .35, METAL(), 0); box(g, .13, .3, .03, x, .14, s * .39, METAL(), 0); box(g, .05, .3, .03, x, -.12, s * .385, METAL(), 0); }
  decal(g, 1.8, .4, text('SN74HCT245N', '#c9ced2', 21), .1, .474, 0); g.pins = new THREE.Group();
  for (let k = 1; k <= 20; k++) { const f = k <= 10, x = ((f ? k - 1 : 20 - k) - 4.5) * .254; decal(g.pins, .22, .2, text(k, '#0c3a4a', 15), x, .5, f ? .24 : -.24).material.map; } return g;
}
export function esp32() { // DOIT 30 腳款，USB 朝 −x；前排由左起 3V3 GND 15 2 4 16…
  const F = ['3V3', 'GND', '15', '2', '4', '16', '17', '5', '18', '19', '21', 'RX', 'TX', '22', '23'], B = ['VIN', 'GND', '13', '12', '14', '27', '26', '25', '33', '32', '35', '34', 'VN', 'VP', 'EN'];
  const g = G(); const y = 1.15; box(g, 5.15, .16, 2.85, 0, y, 0, mat('#17191c', .5), .05);
  box(g, 1.75, .3, 1.55, 1.3, y + .22, 0, METAL(), .05); decal(g, 1.5, .7, text('ESP32-WROOM', '#4a4f52', 17), 1.25, y + .375, 0); box(g, .6, .05, 1.75, 2.4, y + .1, 0, mat('#0e0f10', .5), .01);
  for (let i = 0; i < 4; i++) box(g, .05, .02, .8, 2.2 + i * .12, y + .135, (i % 2 ? .3 : -.3), mat('#d5ab55', .3, .9), 0);
  box(g, .55, .28, .78, -2.4, y + .2, 0, METAL(), .06); box(g, .5, .12, .5, -.6, y + .14, .15, mat('#101213', .5), .03); for (const z of [-.75, .75]) { box(g, .35, .15, .3, -2.05, y + .14, z, METAL(), .04); cyl(g, .07, .07, .1, -2.05, y + .24, z, BLK()); }
  g.terms.usb = T(-2.7, y + .2, 0, -1, 0, 0, 0);
  F.forEach((s, i) => { const x = (i - 7) * .3; for (const [n, z] of [[F[i], 1.25], [B[i], -1.25]]) { box(g, .26, .22, .24, x, y - .18, z, BLK(), .02); box(g, .06, .75, .06, x, y - .45, z, mat('#d5ab55', .3, .9), 0); cyl(g, .08, .08, .03, x, y + .085, z, mat('#d5ab55', .3, .9), 'y', 12); decal(g, .3, .3, text(n, n === '16' || (n === 'GND' && z > 0) ? '#ffd34d' : '#fff', n.length > 2 ? 12 : 16), x, y + .087, z - Math.sign(z) * .28); } });
  const t = (i, s) => T((i - 7) * .3, .3, s * 1.25, 0, 0, s, 0); Object.assign(g.terms, { 16: t(5, 1), GND: t(1, 1), VIN: { p: V(-2.1, y + .15, -1.25), d: V(0, 1, 0), depth: 0 } }); return g;
}
export function macmini() { const g = G({ usb: T(6.5, 1.5, 2, 1, 0, 0, 0) }); box(g, 12.7, 4.6, 12.7, 0, 2.6, 0, mat('#d4d7d9', .35, .75), 1.3); cyl(g, 5, 5, .4, 0, .2, 0, mat('#2a2d2f', .7)); for (const z of [2, .4]) box(g, .05, .32, .9, 6.34, 1.5, z, mat('#111314', .8), .1); decal(g, 5, 1.2, text('Mac mini', '#8b9195', 60, 600), 0, 4.92, 0); return g; }
export function meter() { const g = G({ v: T(.9, .9, 4.6, 0, 0, 1, 0), com: T(0, .9, 4.6, 0, 0, 1, 0) }); box(g, 7, 1.8, 11, 0, .95, 0, mat('#e2a51f', .55), .6); box(g, 6.1, .3, 10, 0, 1.78, 0, mat('#26292c', .6), .14); box(g, 5.2, .1, 2.7, 0, 1.94, -3, mat('#b9c7b4', .3), .05);
  g.lcd = decal(g, 5, 2.5, () => {}, 0, 2.0, -3, [-Math.PI / 2, 0, 0], 60); g.set = (v, m) => g.lcd.userData.redraw((q, W, H) => { q.fillStyle = '#17211a'; q.font = '700 78px "Helvetica Neue",Arial'; q.fillText(v, W / 2, H * .6); q.font = '600 24px "PingFang HK",sans-serif'; q.fillText(m, W / 2, 20); }); g.set('0.0', 'V⎓');
  const dial = new THREE.Group(); cyl(dial, 1.35, 1.45, .45, 0, 0, 0, mat('#3a3e42', .5), 'y', 40); box(dial, .25, .3, 1.9, 0, .3, -.3, mat('#e9ecee', .5), .08); dial.position.set(0, 2.05, .9); g.add(dial); g.dial = dial;
  for (const [s, a] of [['OFF', 0], ['V⎓', -.8], ['V~', .8], ['蜂鳴', -1.6], ['Ω', 1.6]]) decal(g, 1.1, .5, text(s, '#fff', 26, 600), Math.sin(a) * 2.25, 1.95, .9 - Math.cos(a) * 1.95);
  for (const [x, c, s] of [[0, '#17191b', 'COM'], [.9, '#c8231d', 'V'], [-1.6, '#5b2020', '10A']]) { cyl(g, .3, .3, .25, x, 1.95, 4.1, mat(c, .4)); decal(g, .8, .3, text(s, '#fff', 20, 600), x, 1.945, 3.55); } g.terms.v.p.set(.9, 2.1, 4.1); g.terms.com.p.set(0, 2.1, 4.1); g.terms.v.d.set(0, 1, 0); g.terms.com.d.set(0, 1, 0); return g; }
export function probe(c) { const g = G(); cyl(g, .045, .02, 1, 0, .5, 0, METAL()); cyl(g, .3, .16, .8, 0, 1.35, 0, mat(c, .45)); cyl(g, .42, .42, .12, 0, 1.8, 0, mat(c, .45)); cyl(g, .3, .3, 5, 0, 4.3, 0, mat(c, .45)); g.terms.w = T(0, 6.8, 0, 0, 1, 0, 0); return g; }
export function tv() { // 背板示意 150 × 144 cm；燈帶倒 U
  const g = G(); const W = 146, H = 146; box(g, 158, 154, 2, 0, 80, -1.4, mat('#cfd5d6', .8), .8); box(g, 145, 83, 4, 0, 92, 2, mat('#1d2022', .5), 1.5); box(g, 62, 34, 3, 0, 84, 5, mat('#272b2e', .6), 1); decal(g, 40, 9, text('65 吋電視（背面示意）', '#8d999e', 34, 500), 0, 118, 4.1, [0, 0, 0], 12);
  const pts = [], R = 8, x = W / 2, y0 = 7, y1 = y0 + H; const path = new THREE.CurvePath(); const L = (a, b) => path.add(new THREE.LineCurve3(a, b)), Q = (a, b, c) => path.add(new THREE.QuadraticBezierCurve3(a, b, c)); const z = .3;
  // 由背面看，A 在左下
  L(V(-x, y0, z), V(-x, y1 - R, z)); Q(V(-x, y1 - R, z), V(-x, y1, z), V(-x + R, y1, z)); L(V(-x + R, y1, z), V(x - R, y1, z)); Q(V(x - R, y1, z), V(x, y1, z), V(x, y1 - R, z)); L(V(x, y1 - R, z), V(x, y0 + 5, z)); Q(V(x, y0 + 5, z), V(x, y0, z), V(x - 5, y0, z)); const used = path.getLength(); L(V(x - 5, y0, z), V(x - 5 - (500 - used), y0, z));
  const n = 150; g.path = path; for (let i = 0; i < 260; i++) { const a = path.getPointAt(i / 260), b = path.getPointAt((i + 1) / 260), m = box(g, a.distanceTo(b) + .1, .9, .1, (a.x + b.x) / 2, (a.y + b.y) / 2, z, mat('#121416', .5), 0); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 1.3, .5), new THREE.MeshBasicMaterial({ color: '#fff' }), n), M = new THREE.Matrix4(), C = new THREE.Color(); for (let i = 0; i < n; i++) { const p = path.getPointAt((i + .5) / n); im.setMatrixAt(i, M.makeTranslation(p.x, p.y, p.z + .3)); im.setColorAt(i, C.set('#c9cdc8')); } g.add(im); g.leds = im; box(g, 26, 14, 5, -50, 14, 2, mat('#e9ecec', .6), 1); decal(g, 22, 6, text('線夾及控制板', '#37505c', 46, 600), -50, 14, 4.6, [0, 0, 0], 16); tube(g, [V(-62, 12, 2), V(-68, 9, 2), V(-73, 7, 1)], .5, mat('#0f9a72')); tube(g, [V(-40, 8, 2), V(0, 3.4, 2), V(40, 3.4, 2), V(x - 5 - (500 - used), y0, 1)], .5, mat('#c8231d')); g.start = V(-x, y0, z); g.endP = V(x - 5 - (500 - used), y0, z); return g; }
export { PIN };
