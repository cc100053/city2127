import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as P from './parts.js';
import { WIRES, K, termName } from './net.js';
import { STEPS, CHAPTERS, FAQ, GALLERY } from './steps.js';

const $ = s => document.querySelector(s), V = (x, y, z) => new THREE.Vector3(x, y, z), { PI, min, max, sin, cos } = Math;
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ease = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, clamp01 = k => min(1, max(0, k));

/* ---------- 場景 ---------- */
const stage = $('#stage'), renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92; stage.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#dfe5e6');
const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .4;
const camera = new THREE.PerspectiveCamera(32, 1, .1, 4000), controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = PI * .49; controls.minDistance = 3; controls.maxDistance = 420;
const sun = new THREE.DirectionalLight('#fff6e8', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#aab6b8', .22));

const root = new THREE.Group(), demo = new THREE.Group(), gal = new THREE.Group(), tvG = new THREE.Group(); // 四個舞台，互相遠離
demo.position.x = 700; gal.position.x = 1400; tvG.position.x = 2400; scene.add(root, demo, gal, tvG);
{ // 工作墊：每格 1 cm
  const c = document.createElement('canvas'); c.width = c.height = 500; const q = c.getContext('2d'); q.fillStyle = '#edf0ef'; q.fillRect(0, 0, 500, 500);
  for (let i = 0; i <= 10; i++) { q.strokeStyle = i % 5 ? '#dfe5e4' : '#cbd5d4'; q.lineWidth = i % 5 ? 1.5 : 3; q.beginPath(); q.moveTo(i * 50, 0); q.lineTo(i * 50, 500); q.moveTo(0, i * 50); q.lineTo(500, i * 50); q.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 26); t.anisotropy = 8;
  for (const x of [0, 700, 1400]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.MeshStandardMaterial({ map: t, roughness: .95 })); o.rotation.x = -PI / 2; o.position.set(x, 0, 0); o.receiveShadow = true; scene.add(o); }
  const f = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: '#d5dbdb', roughness: 1 })); f.rotation.x = -PI / 2; f.position.set(2400, 0, 0); f.receiveShadow = true; scene.add(f);
}

/* ---------- 零件擺位 ---------- */
const obj = {}, home = {};
const put = (id, g, x, z, yaw = 0, y = 0, from = [0, 5, 0]) => { g.position.set(x, y, z); g.rotation.y = yaw; g.name = id; root.add(g); obj[id] = g; home[id] = { p: g.position.clone(), from: V(...from) }; return g; };
put('momax', P.momax(), -40, -12); put('j6266', P.j6266(), -14, -12); put('adapter', P.adapter(), -16.8, -12, 0, 0, [-4, 0, 0]);
const FLIP = ['P1', 'N1', 'P2', 'P4'];
for (const [n, x, z, yaw = 0] of [['P0', -6, -7], ['N0', -6, -17], ['P1', 12, -4], ['N1', 12, -9.5], ['P3', 12, -14], ['P4', 20, -14], ['N4', 20, -19], ['P2', 15, 6, -PI / 2], ['N2', 17.8, 6, -PI / 2]]) {
  const g = put(n, P.clamp(n, yaw), x, z, yaw); if (FLIP.includes(n)) [g.terms[1], g.terms[2]] = [g.terms[2], g.terms[1]];
}
put('F1', P.fuseHolder('F1'), 3, -4); put('F2', P.fuseHolder('F2', 1), 3, -14);
put('fuse1', P.fuse(), 3, -2.1, 0, 0, [0, 1, 4]); put('fuse2', P.fuse(), 3, -12.1, 0, 0, [0, 1, 4]);
put('strA', P.strip('A', 5), 27, -6.5); put('strB', P.strip('B', 5), 27, -16.5, PI);
put('JA', P.jst(false), 24.5, 2); put('jm', P.jst(true), 24.5, 2.95, PI, 0, [0, 0, 3]); obj.JM = obj.jm;
put('JB', P.jst(false), 22.4, -24, PI * .9);
put('cap', P.cap1000(), 16.4, 9.3, 0, 0, [0, 0, 3]); put('bb', P.breadboard(), 6, 16);
const bx = r => 6 + P.BB.x(r), bz = (s, c) => 16 + P.BB.z(s, c), rz = (s, k) => 16 + (s === 'f' ? 1 : -1) * P.BB.rail[k];
put('ic', P.ic(), (bx(8) + bx(17)) / 2, 16, 0, .85, [0, 3, 0]);
put('c104', P.c104(), (bx(8) + bx(9)) / 2, bz('b', 1), 0, .85, [0, 3, 0]);
put('res', P.resistor(bx(20) - bx(10), ['#e58a1f', '#e58a1f', '#6b3d1c', '#c9a13c']), (bx(20) + bx(10)) / 2, bz('b', 2), 0, .85, [0, 3, 0]);
{ const a = V(bx(9), 0, bz('f', 4)), b = V(bx(4), 0, rz('f', 'G')); put('r10k', P.resistor(a.distanceTo(b), ['#6b3d1c', '#17181a', '#e58a1f', '#c9a13c']), (a.x + b.x) / 2, (a.z + b.z) / 2, Math.atan2(-(b.z - a.z), b.x - a.x), .95, [0, 3, 0]); }
put('esp', P.esp32(), -12, 15.5); put('mac', P.macmini(), -36, 16); put('meter', P.meter(), -9, 4.6);
root.updateMatrixWorld(true);

function term(id) {
  let m; const T = (p, d, depth) => ({ p, d, depth });
  if ((m = id.match(/^bb:([fb])(\d+)$/))) return T(V(bx(+m[2]), .86, bz(m[1], 3)), V(0, 1, 0), .45);
  if ((m = id.match(/^rail:([VG])([fb])(\d+)$/))) return T(V(bx(+m[3]), .86, rz(m[2], m[1])), V(0, 1, 0), .45);
  const [g, t] = id.split('.'), o = g === 'D' ? demoClamp : obj[{ A: 'strA', B: 'strB', 6266: 'j6266' }[g] || g], q = o.terms[t];
  o.updateWorldMatrix(true, false); return T(o.localToWorld(q.p.clone()), q.d.clone().transformDirection(o.matrixWorld), q.depth);
}

/* ---------- 電線 ---------- */
const VIA = { // [x, z, y]
  w1: [[-10, -9.5]], w2: [[-10, -14.5]], w4: [[-2, -9.5], [-1, -12.8]], w7: [[-1.6, -15.2], [-2.2, -12, .75], [-.4, -8.6], [5, -7.9]], w8: [[0, -19.4], [10, -19.6]],
  w14: [[15.4, -.5]], w15: [[17.2, -7.4], [18.4, -4.6, .75], [18.2, 0]], w16: [[13.6, 11.4]], w17: [[18.6, 11.2], [15.4, 13]],
  data: [[24, 8], [21, 13.8], [13, 16.1, .5], [10.2, 15.6, 1.5]], egnd: [[-8, 19.4], [-1, 19.2]], gpio: [[-8, 17.6], [-1, 17], [2, 16.9, 1.35]],
};
const redTape = P.mat('#d8211b', .6);
function curveOf(a, b, r, via = []) {
  const A = term(a), B = term(b), up = t => t.d.y > .9, y = r + .02, pts = [A.p.clone()], flat = A.p.distanceTo(B.p);
  if (up(A) && up(B) && flat < 7) { const h = .35 + flat * .22, mid = A.p.clone().lerp(B.p, .5); pts.push(A.p.clone().add(V(0, .32, 0)), mid.setY(.86 + h + .2), B.p.clone().add(V(0, .32, 0)), B.p.clone()); }
  else {
    const near = t => up(t) ? [t.p.clone().add(V(0, .6, 0))] : [t.p.clone().addScaledVector(t.d, .45), t.p.clone().addScaledVector(t.d, min(1.7, flat * .3)).setY(max(y, t.p.y * .25))];
    pts.push(...near(A), ...via.map(v => V(v[0], v[2] ?? y, v[1])), ...near(B).reverse(), B.p.clone());
  }
  return floor(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), y);
}
const floor = (c, y) => { const g = c.getPoint.bind(c); c.getPoint = (t, o) => { const p = g(t, o); p.y = max(p.y, y); return p; }; return c; }; // 電線不可穿過桌面
class Sub extends THREE.Curve { constructor(c, a, b) { super(); this.c = c; this.a = a; this.b = b; } getPoint(t, o) { return this.c.getPointAt(clamp01(this.a + (this.b - this.a) * t), o); } }
const curves = {};
function buildWire(w) {
  const k = K[w.k], g = new THREE.Group(), c = curveOf(w.a, w.b, k.r, VIA[w.id]), L = c.getLength(), seg = max(24, Math.round(L * 5)); curves[w.id] = c; g.name = w.id;
  const m = P.mat(k.c, .5), body = new THREE.Mesh(new THREE.TubeGeometry(c, seg, k.r, 12), m); body.castShadow = body.receiveShadow = true; g.add(body); g.body = body; g.n = body.geometry.index.count; g.ring = 12 * 6;
  const halo = new THREE.Mesh(new THREE.TubeGeometry(c, seg, k.r + .11, 10), new THREE.MeshBasicMaterial({ color: '#ffa800', transparent: true, opacity: .8, depthWrite: false, side: THREE.BackSide })); halo.visible = false; g.add(halo); g.halo = halo; g.hn = halo.geometry.index.count; g.hring = 60;
  g.late = []; const late = o => { o.castShadow = true; g.add(o); g.late.push(o); };
  if (k.tape) for (const [a, b] of [[.35 / L, 1.25 / L], [1 - 1.25 / L, 1 - .35 / L]]) late(new THREE.Mesh(new THREE.TubeGeometry(new Sub(c, a, b), 10, k.r + .03, 12), redTape));
  for (const id of [w.a, w.b]) { const t = term(id); if (!t.depth) continue;
    const o = new THREE.Mesh(new THREE.CylinderGeometry(k.r * .55, k.r * .55, t.depth, 10), t.d.y > .9 ? P.mat('#d3d7da', .25, 1) : P.mat('#d08a4e', .35, 1)); o.position.copy(t.p).addScaledVector(t.d, -t.depth / 2); o.quaternion.setFromUnitVectors(V(0, 1, 0), t.d); late(o);
    if (k.pin && t.d.y > .9) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .55, 10), P.mat('#17191b', .5)); s.position.copy(t.p).addScaledVector(t.d, .28); late(s); } }
  if (w.b.startsWith('esp') || w.a.startsWith('esp')) { const t = term(w.a), s = new THREE.Mesh(new THREE.BoxGeometry(.25, .85, .25), P.mat('#17191b', .5)); s.position.copy(t.p).setY(.5); late(s); }
  g.mid = c.getPointAt(.5); root.add(g); obj[w.id] = g; g.wire = w;
  g.grow = t => { body.geometry.setDrawRange(0, Math.round(seg * t) * g.ring); halo.geometry.setDrawRange(0, Math.round(seg * t) * g.hring); g.late.forEach((o, i) => { o.visible = t > .97 || (i % 2 === 0 && t > .02); }); };
}
WIRES.forEach(buildWire);
const cable = (pts, r, c) => { const cv = floor(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), r * .9), o = new THREE.Mesh(new THREE.TubeGeometry(cv, 90, r, 12), P.mat(c, .55)); o.castShadow = true; o.curve = cv; return o; };
// 三腳插的線（燈帶原裝）
function pigtail(owner, s, j, via) { const g = obj[owner]; g.extra = []; for (const [n, c, dx] of [['GND', '#1d1f22', -.18], ['DIN', '#0f9a72', 0], ['5V', '#d8262a', .18]]) { const A = term(s + '.' + n), B = term(j + '.' + n), o = cable([A.p.clone(), A.p.clone().addScaledVector(A.d, .8), ...via.map(v => V(v[0] + dx, .1, v[1] + dx)), B.p.clone().addScaledVector(B.d, .7), B.p.clone()], .075, c); root.add(o); g.extra.push(o); if (n === 'DIN') curves['tail' + owner] = o.curve; } }
pigtail('strA', 'A', 'JA', [[24.3, -4.4], [24.4, -1]]); obj.strA.extra.push(obj.JA);
pigtail('strB', 'B', 'JB', [[24, -18.6]]); obj.strB.extra.push(obj.JB);
{ const c = P.box(new THREE.Group(), 1.35, .85, 1.3, 0, .42, .35, P.mat('#e8dfb4', .8, 0, { transparent: true, opacity: .93 }), .12).parent; c.position.copy(obj.JB.position); c.rotation.copy(obj.JB.rotation); root.add(c); obj.capB = c; }
{ // 配對插頭另外兩條：逐條包好
  const g = new THREE.Group(); for (const [n, c, x] of [['GND', '#1d1f22', -1.6], ['5V', '#d8262a', 1.6]]) { const t = term('JM.' + n), e = V(t.p.x + x, .12, t.p.z + 2.6), o = cable([t.p.clone(), t.p.clone().addScaledVector(t.d, .8), e.clone().add(V(0, 0, -.8)), e], .075, c); g.add(o); P.cyl(g, .16, .16, .9, e.x, .17, e.z + .2, P.mat('#d9cf9d', .8), 'z'); } root.add(g); obj.jm.extra = [g]; obj.jm.capped = g;
}
{ // 大電容兩腳
  const g = new THREE.Group(), lead = (id, x) => { const t = term(id), s = V(16.4 + x, .52, 9.3); P.lead(g, [s, s.clone().add(V(0, 0, -.35)), t.p.clone().addScaledVector(t.d, .45), t.p.clone().addScaledVector(t.d, -.7)], .035); const c = cable([s.clone().add(V(0, 0, -.08)), s.clone().add(V(0, 0, -.35)), t.p.clone().addScaledVector(t.d, .45), t.p.clone().addScaledVector(t.d, .06)], .07, x < 0 ? '#d8262a' : '#33383c'); g.add(c); };
  lead('P2.1', -.25); lead('N2.1', .25); root.add(g); obj.cap.extra = [g];
  obj.cap.loose = new THREE.Group(); for (const [x, l] of [[-.25, 2.1], [.25, 1.6]]) P.lead(obj.cap.loose, [V(x, .52, 0), V(x, .52, -l / 2), V(x, .52, -l)], .035); obj.cap.add(obj.cap.loose);
}
// 有插頭的電源線：分為插入與拔出兩個樣子
function plugCable(id, build) { const on = new THREE.Group(), off = new THREE.Group(); build(on, 0); build(off, 1); const g = new THREE.Group(); g.add(on, off); g.name = id; root.add(g); obj[id] = g; g.plug = v => { on.visible = v; off.visible = !v; }; }
const at = (g, o, x, y, z, yaw = 0) => { o.position.set(x, y, z); o.rotation.y = yaw; g.add(o); o.updateMatrixWorld(true); return o; }, wt = o => { o.updateWorldMatrix(true, false); return { p: o.localToWorld(o.terms.w.p.clone()), d: o.terms.w.d.clone().transformDirection(o.matrixWorld) }; };
plugCable('jser', (g, off) => { const c = term('momax.C1').p, a = at(g, P.usbc(), c.x + .1 + off * 2.6, off ? .34 : c.y, c.z + off * 1.5), b = at(g, P.dcPlug(), -19, 0, -12), A = wt(a), B = wt(b); g.add(cable([A.p, A.p.clone().add(V(1, 0, 0)), V(-31, .2, -8.5), V(-27.5, .2, -6.5), V(-25, .2, -9), V(-23, .3, -12), B.p.clone().add(V(-.8, 0, 0)), B.p], .19, '#222426')); });
plugCable('usb', (g, off) => { const m = term('mac.usb').p, e = term('esp.usb').p, a = at(g, P.usbc(), m.x + .1, m.y, m.z), b = at(g, P.usbc(), e.x - .1 - off * 2.2, off ? .34 : e.y, e.z + off * 1.4, PI), A = wt(a), B = wt(b); g.add(cable([A.p, A.p.clone().add(V(1, -.3, 0)), V(-24.5, .2, 20), V(-20.5, .2, 18), B.p.clone().add(V(-1, -.1, 0)), B.p], .17, '#e6e8e9')); });
// 錶筆
const probes = [P.probe('#c8231d'), P.probe('#1c1f22')], leads = new THREE.Group(); probes.forEach(p => scene.add(p)); scene.add(leads); const demoMeter = P.meter(); demoMeter.position.set(-7.5, 0, 0);

/* ---------- 示範舞台 ---------- */
const demoClamp = P.clamp('', 0, true); demo.add(demoClamp, demoMeter); demo.updateMatrixWorld(true);
const demos = {}; let demoTick = null;
const dg = k => { const g = new THREE.Group(); demo.add(g); demos[k] = g; return g; };
const wireX = (g, x0, x1, y, z, c, r = .105) => P.cyl(g, r, r, x1 - x0, (x0 + x1) / 2, y, z, P.mat(c, .5), 'x');
{ const g = dg('strip'); wireX(g, -6, .5, .6, 0, '#1b1d1f', .2); const cu = P.cyl(g, .11, .11, 1.9, 1.4, .6, 0, P.mat('#d08a4e', .35, 1), 'x'); g.sleeve = wireX(g, .52, 1.55, .6, 0, '#1b1d1f', .2); const rl = P.box(g, 1, .03, .5, 1.03, .02, 1.2, P.mat('#0f9a72', .6), 0); P.decal(g, 1.6, .5, (q, W, H) => { q.fillStyle = '#0b6b52'; q.font = '700 30px Arial'; q.fillText('9–10 mm', W / 2, H / 2); }, 1.03, .03, 1.8); cu.scale.y = .55; cu.position.x = 1.03;
  g.tick = t => { const k = ease(clamp01((t % 3.2 - .5) / 1.4)); g.sleeve.position.x = 1.035 + k * 2.2; g.sleeve.position.y = .6 - k * .38; }; g.still = 2.5; }
{ const g = dg('clamp'); const w = new THREE.Group(); wireX(w, 0, 6, .55, .34, '#1b1d1f'); P.cyl(w, .06, .06, .9, -.45, .55, .34, P.mat('#d08a4e', .35, 1), 'x'); g.add(w);
  g.tick = (t, kind) => { let o, x; if (kind === 'tug') { o = 0; x = 1.97 + (sin(t * 5) > 0 ? .03 : 0); } else { t %= 5; o = t < 2.9 ? ease(clamp01((t - .3) / .7)) : 1 - ease(clamp01((t - 2.9) / .6)); x = 1.97 + 2.6 * (1 - ease(clamp01((t - 1.2) / 1.3))); } P.setLever(demoClamp.levers[1], o); w.position.x = x; }; g.still = 4.5; demos.tug = g; }
{ const g = dg('cut'); const rows = [['6266＋ → P0', .2, 1], ['P1 → P2', .2, 1], ['P3 → P4', 1.8, 1], ['6266− → N0', .2, 0], ['N0 → N1', .2, 0], ['N1 → N2', .2, 0], ['N0 → N4', 1.8, 0]]; g.tapes = new THREE.Group(); g.add(g.tapes); g.labels = [];
  rows.forEach(([n, l, p], i) => { const L = l > 1 ? 15 : 4.4, z = (i - 3) * 1.45, x0 = -4; wireX(g, x0, x0 + L, .15, z, '#1b1d1f', .13); for (const e of [x0, x0 + L]) P.cyl(g, .07, .07, .8, e, .15, z, P.mat('#d08a4e', .35, 1), 'x'); if (p) for (const e of [x0 + .8, x0 + L - .8]) P.cyl(g.tapes, .17, .17, .9, e, .15, z, redTape, 'x'); g.labels.push([V(700 + x0 - 1, .2, z), `${n}　${l} m`, 'l']); }); demos.tape = g; }
{ const g = dg('loop'); const h = P.fuseHolder('F1'); h.position.x = -3; g.add(h); const mk = s => { const q = new THREE.Group(), pts = s < 0 ? [V(-5.2, .7, 0), V(-6.2, .5, -1), V(-6, .25, -4.4), V(-3, .2, -6.3)] : [V(-.8, .7, 0), V(.2, .5, -1), V(0, .25, -4.4), V(-3, .2, -6.3)]; q.add(cable(pts, .17, '#c8231d')); g.add(q); return q; }; const a = mk(-1), b = mk(1); const cut = P.box(g, .06, .9, 1.4, -3, .5, -6.3, P.mat('#ffb300', .5, 0, { transparent: true, opacity: .8 }), 0);
  g.tick = t => { const k = ease(clamp01((t % 4 - 1.2) / .9)); a.rotation.y = 0; a.position.set(-1.1 * k, 0, .3 * k); b.position.set(1.1 * k, 0, .3 * k); cut.visible = k < .02; }; g.still = 3; }
{ const g = dg('tags'); ['P0', 'N0', 'P1', 'N1', 'P2', 'N2', 'P3', 'P4', 'N4'].forEach((n, i) => { const c = P.clamp(n); c.position.set((i % 3 - 1) * 5.4, 0, (Math.floor(i / 3) - 1) * 3.4); g.add(c); }); }
dg('beep');

/* ---------- 零件圖鑑 ---------- */
const MK = { momax: P.momax, adapter: P.adapter, j6266: P.j6266, P0: () => P.clamp(''), F1: () => P.fuseHolder(''), fuse1: P.fuse, strA: () => { const g = P.strip('A', 2), j = P.jst(false); j.position.set(-6.4, 0, 1.4); j.rotation.y = -PI / 2; g.add(j); g.updateMatrixWorld(true); [['GND', '#1d1f22'], ['DIN', '#0f9a72'], ['5V', '#d8262a']].forEach(([n, c]) => { const a = g.terms[n].p, b = j.position.clone().add(j.terms[n].p.clone().applyEuler(j.rotation)); g.add(cable([a.clone(), V(-2.6, .1, a.z + .3), V(-4.4, .1, 1.4 + a.z), b.clone().add(V(.6, 0, 0)), b], .075, c)); }); for (const [z, c] of [[-.33, '#1d1f22'], [.33, '#d8262a']]) { g.add(cable([V(-1.65, .16, z), V(-3, .1, z - .8), V(-5.6, .1, z - 1.5)], .075, c)); P.cyl(g, .045, .045, .5, -5.8, .1, z - 1.53, P.mat('#d3d7da', .3, 1), 'x'); } return g; }, jm: () => { const g = P.jst(true); for (const [n, c, x] of [['GND', '#1d1f22', .5], ['DIN', '#0f9a72', 0], ['5V', '#d8262a', -.5]]) { const a = g.terms[n].p; g.add(cable([a.clone(), V(a.x, .3, -1.4), V(x, .1, -4)], .075, c)); } return g; },
  cap: () => { const g = P.cap1000(); for (const s of [-1, 1]) P.lead(g, [V(s * .25, .52, 0), V(s * .25, .52, -1.2), V(s * .25, .52, s < 0 ? -2.6 : -2.1)], .035); return g; }, c104: () => { const g = P.c104(); g.children.forEach(c => { c.position.y += .4; }); return g; }, ic: P.ic, res: () => { const g = P.resistor(2.4, ['#e58a1f', '#e58a1f', '#6b3d1c', '#c9a13c']); return g; }, r10k: () => P.resistor(2.4, ['#6b3d1c', '#17181a', '#e58a1f', '#c9a13c']), bb: P.breadboard, esp: P.esp32, meter: P.meter,
  jser: () => { const g = new THREE.Group(), a = P.usbc(), b = P.dcPlug(); a.position.set(-4, .35, 1.6); b.position.set(4, 0, -1); g.add(a, b); g.add(cable([V(-2.5, .35, 1.6), V(-1.2, .2, 1.6), V(1.5, .2, 3), V(3, .2, 1), V(.6, .2, -.8), V(2.1, .6, -1), V(2.7, .62, -1)], .19, '#222426')); return g; } };
const GSTART = -.7, galObj = {}; const galTurn = new THREE.Group(); gal.add(galTurn);
function showGal(id) { for (const k in galObj) galObj[k].visible = false; if (!galObj[id]) { const g = MK[id]() , h = new THREE.Group(); h.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(V(0, 0, 0)); g.position.x -= c.x; g.position.z -= c.z; g.position.y -= min(0, b.min.y) ; h.size = b.getSize(V(0, 0, 0)); if (b.min.y < 0) g.position.y = -b.min.y; galTurn.add(h); galObj[id] = h; } const h = galObj[id]; h.visible = true; galTurn.rotation.y = GSTART; t0 = performance.now(); const s = h.size; fly([1400, 0, max(2.6, Math.hypot(s.x, s.z, s.y) * 2.5), .5, .85], s.y * .4); }

/* ---------- 電視背板 ---------- */
const tv = P.tv(); tvG.add(tv);

/* ---------- 流向 ---------- */
const FLOW = { V: ['w1', 'w3', 'w4', 'w5', 'w6', 'w9', '-w10', '-w12', 'w14', 'w16'], G: ['w11', 'w13', '-w15', '-w17', '-w7', '-w8', '-w2'], D: ['gpio', '-data', '-tailstrA'] }, FCOL = { V: '#ff3b2f', G: '#2b3f52', D: '#00b484' };
const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(.3, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff' }), 160); dots.frustumCulled = false; dots.visible = false; scene.add(dots); let flowList = [];
function setFlow(k) { dots.visible = !!k; flowList = []; if (!k) return; dots.material.color.set(FCOL[k]); for (let id of FLOW[k]) { const rev = id[0] === '-'; id = id.replace('-', ''); const c = curves[id], n = max(2, Math.round(c.getLength() / 2.6)); for (let i = 0; i < n; i++) flowList.push([c, i / n, rev, c.getLength()]); } dots.count = min(160, flowList.length); }

/* ---------- 鏡頭 ---------- */
let cam = null; const aspectK = () => max(1, 1.25 / camera.aspect);
function fly([x, z, d, az = 0, elv = .95], ty = .4, snap) { d *= aspectK(); const e = elv, t = V(x, ty, z), p = V(x + d * sin(az) * cos(e), ty + d * sin(e), z + d * cos(az) * cos(e)); cam = { t0: performance.now(), a: controls.target.clone(), b: t, p0: camera.position.clone(), p1: p, ms: snap || calm || controls.target.distanceTo(t) > 300 ? 1 : 1100 }; }
function frame(ids) { const b = new THREE.Box3(); ids.forEach(id => b.union(new THREE.Box3().setFromObject(obj[id].wire ? obj[id].body : obj[id]))); const c = b.getCenter(V(0, 0, 0)), s = b.getSize(V(0, 0, 0)); return [c.x, c.z, max(7.5, max(s.x * 1.75, s.z * 2.7) + 4)]; }

/* ---------- 狀態 ---------- */
const flat = []; STEPS.forEach((s, i) => s.acts.forEach((a, j) => flat.push([i, j]))); let cur = 0, t0 = 0, anims = [], active = [], labels = [], powState = {}, act = STEPS[0].acts[0], galPick = GALLERY[0][0];
const KEY = 'city2127-led-guide'; let store = { done: {}, parts: {}, at: 0 }; try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* 無痕模式 */ } const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 無痕模式 */ } };
const show = (id, v) => { const o = obj[id]; if (!o) return; o.visible = v; o.extra?.forEach(e => { e.visible = v; }); };
const PNAME = Object.fromEntries(GALLERY.map(g => [g[0], g[1]])); Object.assign(PNAME, { F2: 'F2 保險絲座', F1: 'F1 保險絲座', fuse2: '2A 保險絲', fuse1: '2A 保險絲', strA: '燈頭 A（訊號入口）', strB: '燈尾 B', mac: 'Mac mini', usb: 'USB 資料線', momax: 'MOMAX 充電器', jser: 'JSER 電源線', adapter: '2.5 → 2.1 轉插', j6266: '6266', cap: '1000 µF 電容', ic: 'SN74HCT245N', jm: '配對插頭', esp: 'ESP32', res: '330–470 Ω', c104: '104 電容', r10k: '10 kΩ', bb: '麵包板' }); for (const c of ['P0', 'N0', 'P1', 'N1', 'P2', 'N2', 'P3', 'P4', 'N4']) PNAME[c] = c;

function apply(snap) {
  const [I, J] = flat[cur]; act = STEPS[I].acts[J]; const on = new Set(), pow = { led: false, usb: false };
  for (let n = 0; n <= cur; n++) { const a = STEPS[flat[n][0]].acts[flat[n][1]]; (a.add || []).forEach(x => on.add(x)); Object.assign(pow, a.pow || {}); }
  powState = pow; const all = act.all; if (all) { [...WIRES.map(w => w.id), ...Object.keys(home), 'jser', 'usb'].forEach(x => on.add(x)); }
  for (const id in obj) if (!['JA', 'JB', 'JM', 'capB'].includes(id)) show(id, on.has(id)); obj.jm.capped.visible = on.has('jm'); obj.capB.visible = on.has('w13');
  if (all || (!act.meter && !(act.add || []).includes('meter'))) show('meter', false); if (act.meter && !act.demo) show('meter', true);
  obj.jser.plug(all || pow.led); obj.usb.plug(all || pow.usb); obj.bb.demo.visible = !!act.bbdemo;
  const fz = on.has('fuse1'), nowFuse = (act.add || []).includes('fuse1'); for (const f of ['F1', 'F2']) obj[f].capAt(fz && !nowFuse ? 1 : 0);
  // 復原後再安排動畫
  for (const id in home) obj[id].position.copy(home[id].p); WIRES.forEach(w => { obj[w.id].grow(1); obj[w.id].halo.visible = false; });
  obj.cap.loose.visible = !!act.loose; if (act.loose) { obj.cap.extra[0].visible = false; obj.cap.position.z += 2.4; }
  t0 = performance.now(); anims = []; active = []; const add = act.add || []; let d = snap ? 0 : 350;
  for (const id of add) { const o = obj[id]; if (o.wire) { active.push(o); o.halo.visible = true; if (!snap && !calm) { o.grow(0); anims.push([d, 1300, k => o.grow(k)]); d += add.length > 3 ? 450 : 1100; } } else if (home[id] && !snap && !calm) { const { p, from } = home[id]; anims.push([d, 800, k => o.position.copy(p).addScaledVector(from, 1 - k)]); o.position.copy(p).add(from); d += 350; } }
  if (act.warn && add.includes('fuse1') && !calm && !snap) anims.push([2600, 700, k => { obj.F1.capAt(k); obj.F2.capAt(k); }]);
  // 示範
  for (const k in demos) demos[k].visible = false; demoTick = null; demoClamp.visible = ['clamp', 'tug', 'beep'].includes(act.demo); demoMeter.visible = act.demo === 'beep'; demoClamp.levers.forEach(l => P.setLever(l, act.demo === 'beep' ? 1 : 0));
  if (act.demo) { const g = demos[act.demo]; g.visible = true; if (g.tapes) g.tapes.visible = act.demo === 'tape'; if (g.tick) demoTick = t => g.tick(calm ? g.still : t, act.demo); }
  setFlow(act.flow); setMeter(act.meter, on); setLight(act.light);
  // 標籤
  labels.forEach(l => l.e.remove()); labels = [];
  for (const id of add) { const o = obj[id]; if (o.wire && add.filter(x => obj[x].wire).length < 3) { tag(term(o.wire.a), termName(o.wire.a), 'end'); tag(term(o.wire.b), termName(o.wire.b), 'end'); } else if (!o.wire && !(add.some(x => obj[x].wire) && /^[PN]\d$/.test(id)) && !act.loose) partTag(id); }
  if (act.t.includes('分辨') || act.t.startsWith('正腳入')) { const lz = act.loose ? 2.4 : 0; tag({ p: V(16.9, .8, 9.9 + lz) }, '− 條紋', 'neg'); tag({ p: term('P2.1').p }, 'P2（＋）', 'pos'); tag({ p: term('N2.1').p }, 'N2（−）', 'neg'); }
  if (act.bbdemo) { tag({ p: V(bx(24), 1, bz('f', 4)) }, '這五孔相通', 'end'); tag({ p: V(bx(1), 1, rz('b', 'V')) }, '整排相通', 'end'); }
  if (add.includes('ic')) tag({ p: V(bx(8) - .1, 1.4, 16) }, '缺口向左', 'end');
  if (add.includes('esp')) { tag({ p: term('esp.16').p.clone().setY(1.4) }, 'GPIO16 / RX2', 'end'); tag({ p: term('esp.GND').p.clone().setY(1.4) }, 'GND', 'neg'); }
  if (add.includes('v20') || add.includes('g19') || add.includes('v1') || add.includes('g3') || add.includes('g7')) for (const [n, s, r] of [[1, 'f', 8], [10, 'f', 17], [20, 'b', 8], [11, 'b', 17]]) tag({ p: V(bx(r), 1.1, 16 + (s === 'f' ? .4 : -.4)) }, String(n), 'pin');
  if (act.meter && !act.demo) { tag(term(act.meter.red), '紅筆　' + termName(act.meter.red).replace(' 出口①', '').replace(' 入口', ''), 'pos'); tag(term(act.meter.black), '黑筆　' + termName(act.meter.black).replace(' 出口①', '').replace(' 入口', ''), 'neg'); }
  if (all) ['momax', 'j6266', 'P0', 'N0', 'F1', 'F2', 'bb', 'esp', 'strA', 'strB', 'mac'].forEach(partTag);
  if (act.demo === 'cut' || act.demo === 'tape') demos.cut.labels.forEach(([p, s]) => tag({ p }, s, 'left'));
  if (act.tv) { tag({ p: V(2400, 0, 0).add(tv.start) }, '燈頭 A（訊號入口）', 'end'); tag({ p: V(2400, 0, 0).add(tv.endP) }, '燈尾 B', 'end'); }
  galTurn.visible = !!act.gallery; root.visible = !(act.demo || act.gallery || act.tv);
  view(snap); renderPanel(); store.at = cur; save();
}
function view(snap) {
  if (act.gallery) return showGal(galPick); if (act.tv) return fly(act.tv === 'corner' ? [2400 - 60, 0, 75, -.25, .12] : [2400, 0, 330, .28, .16], act.tv === 'corner' ? 140 : 76, snap);
  if (act.all) return fly([-1, 0, 106, 0, 1.02], 0, snap); if (act.demo) return fly([700 + act.view[0] + (act.demo === 'beep' ? -4 : act.demo === 'cut' || act.demo === 'tape' ? 2 : act.demo === 'loop' ? -3 : 0), act.view[1] + (act.demo === 'loop' ? -2 : 0), act.view[2] * (act.demo === 'beep' ? 2.3 : 1.3), .25, .8], .5, snap);
  if (act.view) return fly([...act.view, .12, .95], .6, snap); if (act.meter) { const a = term(act.meter.red).p, b = term(act.meter.black).p, m = V(-9, 0, 4.6), bb = new THREE.Box3().setFromPoints([a, b, m, m.clone().add(V(-3, 0, 5))]), s = bb.getSize(V(0, 0, 0)), c = bb.getCenter(V(0, 0, 0)); return fly([c.x, c.z, max(26, max(s.x * 1.6, s.z * 2.2) + 9), 0, 1], 0, snap); }
  if (act.light) return fly([14, -3, 62, .1, .95], 0, snap); const ids = (act.add || []).filter(id => obj[id].wire || !act.add.some(x => obj[x].wire)); if (ids.length) return fly([...frame(ids), .12, .95], .5, snap); fly([-1, 0, 106, 0, 1.02], 0, snap);
}
function setMeter(m, on) {
  const v = !!m; probes.forEach(p => { p.visible = v; }); leads.visible = v; leads.children.slice().forEach(c => { c.geometry.dispose(); leads.remove(c); }); if (!v) return;
  const M = act.demo ? demoMeter : obj.meter; M.set(m.read, m.mode); M.dial.rotation.y = m.mode === '蜂鳴' ? 1.6 : .8; M.updateWorldMatrix(true, true);
  [[m.red, 'v', '#c8231d', 1], [m.black, 'com', '#1c1f22', -1]].forEach(([id, port, c, s], i) => { const t = term(id), p = probes[i], up = t.d.y > .9, dir = up ? V(s * .35, 1, .5) : t.d.clone().add(V(0, 1.1, .25 * s)); p.position.copy(t.p).addScaledVector(t.d, .02); p.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize()); p.updateMatrixWorld(true); const e = p.localToWorld(p.terms.w.p.clone()), q = M.localToWorld(M.terms[port].p.clone()); leads.add(cable([q, q.clone().add(V(0, 1.6, .6)), q.clone().lerp(e, .5).setY(max(1, e.y * .55)), e.clone().addScaledVector(dir, 1.5), e], .12, c)); });
}
const C = new THREE.Color(); let lightN = 0;
function setLight(n) { lightN = n || 0; paint(0); }
function paint(t) {
  const col = act.rgb ? ['#ff1c14', '#12d84a', '#2340ff'][Math.floor(t / 1.3) % 3] : '#32c8ff'; [...obj.strA.leds.map((o, i) => [o, i < lightN]), ...obj.strB.leds.map(o => [o, lightN >= 150])].forEach(([o, on]) => { o.material.color.set(on ? col : '#d9d6b4'); o.material.emissive.set(on ? col : '#000'); o.material.emissiveIntensity = on ? 2.4 : 0; if (!o.glow) { o.glow = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.NormalBlending })); o.glow.rotation.x = -PI / 2; o.glow.position.y = .06; o.add(o.glow); } o.glow.visible = on; o.glow.material.color.set(col); });
  if (act.tv) { for (let i = 0; i < 150; i++) tv.leds.setColorAt(i, C.set(i < lightN ? '#19b8ff' : '#aeb5b3')); tv.leds.instanceColor.needsUpdate = true; }
}
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), g = q.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();

/* ---------- 標籤 ---------- */
function tag(t, s, cls) { const e = el('button', 'tag ' + cls, s); e.type = 'button'; const p = t.p.clone(); e.onclick = () => fly([p.x, p.z, act.tv ? 60 : 9, .12, .85], p.y); $('#tags').append(e); labels.push({ e, p }); }
function partTag(id) { const o = obj[id]; if (!o || !PNAME[id]) return; const b = new THREE.Box3().setFromObject(o.name === 'jser' || o.name === 'usb' ? o.children[0] : o), c = b.getCenter(V(0, 0, 0)); if (home[id]) { const off = o.position.clone().sub(home[id].p); c.sub(off); b.translate(off.negate()); } if (id === 'strA' || id === 'strB') c.x = 29; tag({ p: V(c.x, b.max.y + .1, c.z) }, PNAME[id], 'part'); }
const v3 = V(0, 0, 0);
function placeTags() { const W = stage.clientWidth, H = stage.clientHeight, used = []; for (const l of labels) { v3.copy(l.p).project(camera); const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H, vis = v3.z < 1 && x > -40 && x < W + 40 && y > -20 && y < H + 20; l.e.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) continue; l.w ||= l.e.offsetWidth; const left = l.e.classList.contains('left'); let yy = l.e.classList.contains('pin') || left ? y : y - 30; const hit = () => used.find(u => Math.abs(u[0] - x) < (u[2] + l.w) / 2 + 4 && Math.abs(u[1] - yy) < 27); for (let i = 0, u; i < 6 && !l.e.classList.contains('pin') && (u = hit()); i++) yy = u[1] - 28; used.push([x, yy, l.w]); const px = left ? x - l.w : min(W - l.w - 8, max(8, x - l.w / 2)); l.e.style.transform = `translate(${px}px,${yy - 13}px)`; l.e.style.setProperty('--h', max(0, y - yy - 13) + 'px'); l.e.style.setProperty('--x', x - px + 'px'); } }

/* ---------- 右欄 ---------- */
const id2 = (i, j) => i + '.' + j;
function renderPanel() {
  const [I, J] = flat[cur], s = STEPS[I]; $('#chap').textContent = `${CHAPTERS[s.ch]}　第 ${I + 1} 步，共 ${STEPS.length} 步`; $('#title').textContent = s.title; $('#why').textContent = s.why;
  const ol = $('#acts'); ol.innerHTML = '';
  s.acts.forEach((a, j) => { const li = el('li', j === J ? 'now' : j < J ? 'past' : ''), b = el('button', 'head', `<i>${j + 1}</i><span>${a.t}</span>`); b.type = 'button'; b.onclick = () => go(cur - J + j); if (j === J) b.setAttribute('aria-current', 'step'); li.append(b);
    if (j === J) { const d = el('div', 'body'); d.append(el('p', '', a.d)); const ws = (a.add || []).map(x => obj[x].wire).filter(Boolean); if (ws.length && ws.length < 3) for (const w of ws) d.append(el('div', 'conn', `<b>${termName(w.a)}</b><span class="line" style="--c:${K[w.k].c}"${K[w.k].tape ? ' data-tape' : ''}></span><b>${termName(w.b)}</b><small>${K[w.k].name}${w.len ? `，約 ${w.len}` : ''}</small>`));
      if (a.table) { const t = el('table'); a.table.forEach(([x, y]) => t.append(el('tr', '', `<th>${x}</th><td>${y}</td>`))); d.append(t); } if (a.gallery) d.append(galleryUI()); if (a.meter) d.append(el('div', 'read', `<span>${a.meter.mode === '蜂鳴' ? '蜂鳴檔' : '直流電壓檔'}${a.meter.note ? '，' + a.meter.note : '，正確結果'}</span><strong>${a.meter.read === 'OL' ? '沒有聲' : a.meter.read === '嗶' ? '嗶一聲' : a.meter.read + ' V'}</strong>`));
      if (a.warn) d.append(el('p', 'warn', a.warn)); if (a.bad) { const q = el('details', 'bad'); q.append(el('summary', '', '結果不同？'), el('p', '', a.bad)); d.append(q); } if (a.faq) { const q = el('details', 'bad'); q.append(el('summary', '', '燈不正常？按情況查看')); FAQ.forEach(([x, y]) => q.append(el('p', '', `<b>${x}</b>　${y}`))); d.append(q); }
      if (a.must) { const l = el('label', 'must'), c = el('input'); c.type = 'checkbox'; c.checked = !!store.done[id2(I, J)]; c.onchange = () => { store.done[id2(I, J)] = c.checked; save(); nav(); }; l.append(c, el('span', '', a.must)); d.append(l); } li.append(d); } ol.append(li); });
  const p = $('#power'); p.className = !act.all && (powState.led || powState.usb) ? 'on' : ''; p.innerHTML = act.all ? '<b>完成後的樣子</b>' : `<b>燈帶電源：${powState.led ? '已接' : '拔走'}</b><b>ESP32 USB：${powState.usb ? '已接' : '拔走'}</b>`;
  document.querySelectorAll('#chapters button').forEach((b, i) => { b.className = i === s.ch ? 'now' : i < s.ch ? 'past' : ''; }); $('#bar').style.width = (cur + 1) / flat.length * 100 + '%'; ol.querySelector('.now')?.scrollIntoView({ block: 'nearest' }); if (!J) $('#scroll').scrollTop = 0; nav();
}
const blocked = () => { const [I, J] = flat[cur]; return act.must && !store.done[id2(I, J)]; };
function nav() { $('#prev').disabled = !cur; const n = $('#next'), b = blocked(), end = cur === flat.length - 1; n.disabled = !!b || end; n.textContent = b ? '先剔選確認' : end ? '完成' : flat[cur + 1][1] ? '下一個動作' : '下一步'; }
function galleryUI() { const w = el('div', 'gal'); GALLERY.forEach(([id, n, q, src, real, tip]) => { const r = el('div', 'gi' + (id === galPick ? ' on' : '')), c = el('input'), b = el('button', '', `<span>${n}</span><em>×${q}</em>`); c.type = 'checkbox'; c.checked = !!store.parts[id]; c.setAttribute('aria-label', '已找到 ' + n); c.onchange = () => { store.parts[id] = c.checked; save(); }; b.type = 'button'; b.onclick = () => { galPick = id; showGal(id); w.replaceWith(galleryUI()); }; r.append(c, b); if (id === galPick) r.append(el('p', '', `${tip}<br><small>${src}　${real ? '外形按商品或實物相製作' : '示意外形，以實物為準'}</small>`)); w.append(r); }); return w; }
function go(n, snap) { cur = max(0, min(flat.length - 1, n)); apply(snap); }
$('#prev').onclick = () => go(cur - 1); $('#next').onclick = () => { if (!blocked()) go(cur + 1); }; $('#replay').onclick = () => apply(); $('#whole').onclick = () => root.visible ? fly([-1, 0, 106, 0, 1.02], 0) : view();
$('#focus').onclick = () => view();
CHAPTERS.forEach((c, i) => { const b = el('button', '', c); b.type = 'button'; b.onclick = () => go(flat.findIndex(([s]) => STEPS[s].ch === i)); $('#chapters').append(b); });
$('#reset').onclick = () => { if (confirm('清除所有剔選，由第一步重新開始？')) { store = { done: {}, parts: {}, at: 0 }; save(); go(0); } };
addEventListener('keydown', e => { if (e.target.closest?.('input,summary') || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowRight' && !blocked()) go(cur + 1); if (e.key === 'ArrowLeft') go(cur - 1); });

/* ---------- 迴圈 ---------- */
function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); labels.forEach(l => { l.w = 0; }); }
new ResizeObserver(size).observe(stage); size();
controls.addEventListener('start', () => { cam = null; });
function tick(now) {
  requestAnimationFrame(tick); const t = max(0, now - t0) / 1000;
  anims = anims.filter(([d, ms, f]) => { const k = clamp01((now - t0 - d) / ms); if (k > 0) f(ease(k)); return k < 1; });
  if (cam) { const k = clamp01((now - cam.t0) / cam.ms), e = ease(k); controls.target.lerpVectors(cam.a, cam.b, e); camera.position.lerpVectors(cam.p0, cam.p1, e); if (k >= 1) cam = null; }
  controls.update(); active.forEach(o => { o.halo.material.opacity = calm ? .8 : .72 + .28 * sin(now / 260); }); if (demoTick) demoTick(t); if (act.gallery && !calm) galTurn.rotation.y = t * .35 + GSTART;
  if (act.rgb) paint(t); if (dots.visible) { const M = new THREE.Matrix4(); flowList.slice(0, 160).forEach(([c, o, rev, L], i) => { let k = (o + (calm ? 0 : t * 4 / L)) % 1; if (rev) k = 1 - k; const p = c.getPointAt(k); dots.setMatrixAt(i, M.makeTranslation(p.x, p.y + .15, p.z)); }); dots.instanceMatrix.needsUpdate = true; }
  const d = camera.position.distanceTo(controls.target), tg = controls.target; camera.near = max(.1, d * .03); camera.far = d * 6 + 200; camera.updateProjectionMatrix(); sun.position.set(tg.x - d * .35, tg.y + d * .9, tg.z + d * .3); sun.target.position.copy(tg); const sc = sun.shadow.camera, r = d * .62; sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = .1; sc.far = d * 2.5; sc.updateProjectionMatrix();
  renderer.render(scene, camera); placeTags();
}
const q = new URLSearchParams(location.search), qs = q.get('step'); let start = store.at || 0; if (qs) start = max(0, flat.findIndex(([i, j]) => i === qs - 1 && j === (q.get('act') || 1) - 1)); camera.position.set(0, 70, 50);
go(start, !!qs); requestAnimationFrame(tick);
window.guide = { go, flat, obj, term, renderer, STEPS, get cur() { return cur; } };
