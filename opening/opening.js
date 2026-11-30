// Venue opening demo (standalone, DEV only): a Gaussian-splat scan of the exhibition room, a slow turn to its window,
// the view outside opening onto 2127 Odaiba, then a flight through the window that lands on the hero pose.
// Two layers: the city page (`/`, DEV) in an iframe underneath, the splat room on a transparent canvas above.
// One camera pose drives both: the room is authored in window-local metres (window centre at the origin, outward = -Z),
// and the window frame is placed in city metres just behind the hero camera, so leaving the room lands on hero.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SparkRenderer, SplatMesh, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from './vendor/spark.module.js';
import { HERO_SETTLED_POSITION, HERO_TARGET } from '../src/heroCamera.ts';

const params = new URLSearchParams(location.search);
const STORE = 'city2127.opening.alignment';
export const DURATION = 10;

// All lengths in metres, angles in degrees. `alignment.json` (if present) overrides these; the panel's export writes that file.
const DEFAULTS = {
  splat: './samples/painted_bedroom.spz',
  scan: { rotX: 180, rotY: 0, rotZ: 0, scale: 1 },            // scan orientation fix (Scaniverse/most .spz are y-down)
  window: { x: 2.56, y: 0.5, z: -4.8, yaw: -45, width: 1.4, height: 1.7 }, // window centre and outward heading in the corrected scan (sample: the round window)
  path: { dist: 3.2, side: 0.6, eye: 0, look: 70, near: 1.5, fov: 62 }, // start: metres behind the window, sideways, eye height, degrees turned away
  city: { back: 55, lift: 12 },                                  // window point: metres behind and above the hero camera
  hole: { inset: 0.3, soft: 0.12, depth: 60 },                  // splats removed beyond the window (crossfade to the city)
  timeoutSec: 20,
};

const deg = THREE.MathUtils.degToRad, clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = x => { x = clamp01(x); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const easeIn = x => clamp01(x) ** 2;
const merge = (base, over) => { const out = structuredClone(base); for (const k in over ?? {}) out[k] = typeof base[k] === 'object' && base[k] ? { ...base[k], ...over[k] } : over[k]; return out; };

let cfg = structuredClone(DEFAULTS);
try { const r = await fetch('./alignment.json', { cache: 'no-store' }); if (r.ok) cfg = merge(cfg, await r.json()); } catch { /* defaults */ }
try { const s = localStorage.getItem(STORE); if (s && !params.has('fresh')) cfg = merge(cfg, JSON.parse(s)); } catch { /* defaults */ }
if (params.has('splat')) cfg.splat = params.get('splat');

const veil = document.getElementById('veil'), statusEl = document.getElementById('status');
const log = msg => { statusEl.textContent = msg; console.info('[opening]', msg); };

// ── City layer ────────────────────────────────────────────────────────────────
const cityFrame = document.getElementById('city');
cityFrame.src = params.get('city') ?? '/?hour=11';
const cityReady = new Promise(resolve => {
  const poll = () => {
    const w = cityFrame.contentWindow, canvas = w?.document?.querySelector('#app canvas');
    if (w?.cityPose && canvas?.dataset.fps) resolve(w); else setTimeout(poll, 250);
  };
  cityFrame.addEventListener('load', poll, { once: true });
});

const HERO_POS = new THREE.Vector3(...HERO_SETTLED_POSITION), HERO_AIM = new THREE.Vector3(...HERO_TARGET);
const HERO_DIR = HERO_AIM.clone().sub(HERO_POS).normalize(), HERO_DIST = HERO_AIM.distanceTo(HERO_POS);
// Window-local → city: level frame whose -Z points along the hero heading, `back` metres behind and `lift` above the hero camera.
const windowToCity = new THREE.Matrix4();
function placeWindowInCity() {
  const flat = new THREE.Vector3(HERO_DIR.x, 0, HERO_DIR.z).normalize();
  const at = HERO_POS.clone().addScaledVector(flat, -cfg.city.back).add(new THREE.Vector3(0, cfg.city.lift, 0));
  windowToCity.compose(at, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-flat.x, -flat.z)), new THREE.Vector3(1, 1, 1));
}

// ── Room layer ────────────────────────────────────────────────────────────────
const canvas = document.getElementById('room');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, Number(params.get('dpr') ?? 1.5)));
renderer.setSize(innerWidth, innerHeight, false);
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(cfg.path.fov, innerWidth / innerHeight, 0.02, 400);
const spark = new SparkRenderer({ renderer });
scene.add(spark);

// scene (window-local) → windowInv (undo window pose) → scanRoot (orientation fix) → splat
const windowInv = new THREE.Group(), scanRoot = new THREE.Group();
scene.add(windowInv); windowInv.add(scanRoot);
// The hole: a box beyond the window plane whose splats fade to nothing (MULTIPLY, opacity 0 deletes them).
const hole = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: cfg.hole.soft });
const holeBox = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 1 });
hole.add(holeBox); scene.add(hole);
// Alignment gizmo: the window rectangle and its outward arrow (align mode only).
const gizmo = new THREE.Group();
const rectGeo = new THREE.BufferGeometry().setFromPoints([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [-.5, -.5]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
const rect = new THREE.Line(rectGeo, new THREE.LineBasicMaterial({ color: 0x33ddff, depthTest: false }));
gizmo.add(rect, new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(), 1, 0xff8833));
gizmo.renderOrder = 10; gizmo.visible = false; scene.add(gizmo);

function applyAlignment() {
  const { scan, window: w, hole: h } = cfg;
  scanRoot.rotation.set(deg(scan.rotX), deg(scan.rotY), deg(scan.rotZ), 'YXZ');
  scanRoot.scale.setScalar(scan.scale);
  const pose = new THREE.Matrix4().compose(new THREE.Vector3(w.x, w.y, w.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), deg(w.yaw)), new THREE.Vector3(1, 1, 1));
  windowInv.matrixAutoUpdate = false; windowInv.matrix.copy(pose.invert()); windowInv.matrixWorldNeedsUpdate = true;
  holeBox.position.set(0, 0, -h.depth / 2 + h.inset);
  holeBox.scale.set(Math.max(.01, w.width / 2 - h.soft), Math.max(.01, w.height / 2 - h.soft), h.depth / 2);
  hole.softEdge = h.soft;
  rect.scale.set(w.width, w.height, 1);
  placeWindowInCity();
}

let splat = null;
async function loadSplat(source) {
  if (splat) { scanRoot.remove(splat); splat.dispose?.(); splat = null; }
  const opts = source instanceof File ? { fileBytes: await source.arrayBuffer(), fileName: source.name } : { url: source };
  const mesh = new SplatMesh(opts);
  scanRoot.add(mesh);
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error(`timeout ${cfg.timeoutSec}s`)), cfg.timeoutSec * 1000));
  await Promise.race([mesh.initialized, timeout]);
  if (!mesh.packedSplats?.numSplats && !mesh.splats?.getNumSplats?.()) throw new Error('empty splat');
  splat = mesh;
  log(`スプラット読込: ${source instanceof File ? source.name : source}（${(mesh.packedSplats?.numSplats ?? mesh.splats.getNumSplats()).toLocaleString()} 点）`);
}

// ── Timeline: a pure function of t ───────────────────────────────────────────
const _fwd = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
/** Room-local camera pose and layer mix at time t (seconds, 0–DURATION). */
export function roomShot(t) {
  const p = cfg.path;
  const a = easeInOut(t / 3), b = easeInOut((t - 3) / 4), c = clamp01((t - 7) / 3);
  // 0–3 s: drift slightly forward while turning from the wall to the window. 3–7 s: push to just inside the glass. 7–10 s: through it.
  const z0 = p.dist - .4 * a, z1 = THREE.MathUtils.lerp(z0, p.near, b), z = z1 - 9 * easeIn(c);
  const pos = new THREE.Vector3(p.side * (1 - Math.max(a * .55, b)), p.eye * (1 - b), z);
  const yaw = deg(p.look) * (1 - a), pitch = deg(-4) * (1 - a);
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  return { pos, dir, hole: smooth(3.3, 6.6, t), roomAlpha: 1 - smooth(7.35, 8.7, t), toHero: easeInOut((t - 7.15) / 2.85) };
}
/** City pose for t: the room pose mapped through the window, blended into hero after the window. */
export function cityShot(t) {
  const s = roomShot(t);
  const pos = s.pos.clone().applyMatrix4(windowToCity), dir = s.dir.clone().transformDirection(windowToCity);
  pos.lerp(HERO_POS, s.toHero);
  // Slerp the heading so the aim never swings through a short lerp of two far-apart targets.
  const q = new THREE.Quaternion().setFromUnitVectors(dir, HERO_DIR), qi = new THREE.Quaternion().slerp(q, s.toHero);
  dir.applyQuaternion(qi);
  const aim = pos.clone().addScaledVector(dir, THREE.MathUtils.lerp(40, HERO_DIST, s.toHero));
  if (s.toHero >= 1) { pos.copy(HERO_POS); aim.copy(HERO_AIM); }
  return { ...s, pos, aim, fov: THREE.MathUtils.lerp(cfg.path.fov, 42, s.toHero) };
}

let city = null;
function renderAt(t) {
  const s = cityShot(t);
  camera.fov = s.fov; camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  camera.position.copy(s.pos.clone().applyMatrix4(windowToCity.clone().invert()));
  camera.up.copy(_up); camera.lookAt(_fwd.copy(camera.position).add(roomShot(t).dir));
  holeBox.opacity = (1 - s.hole) ** 3; // dense glass stays opaque until the alpha is nearly gone, so ease it out early
  canvas.style.opacity = String(s.roomAlpha);
  if (s.roomAlpha > 0) renderer.render(scene, camera);
  city?.cityPose(s.pos.toArray(), s.aim.toArray(), s.fov);
}

// ── Playback, align mode, fallback ───────────────────────────────────────────
let mode = 'loading', t0 = 0, scrubT = 0;
const alignMode = () => document.body.classList.contains('align');
const orbit = new OrbitControls(camera, canvas); orbit.enabled = false; orbit.target.set(0, 0, 0);

function play() { mode = 'play'; t0 = performance.now(); canvas.style.display = ''; gizmo.visible = false; }
function finish() {
  mode = 'done'; canvas.style.opacity = '0';
  city?.cityPose(HERO_POS.toArray(), HERO_AIM.toArray(), 42);
  if (params.has('loop')) setTimeout(play, 3000);
}
function skip(reason) {
  console.warn('[opening] skipped:', reason); log(`オープニング省略: ${reason}`);
  mode = 'skipped'; canvas.style.display = 'none'; veil.classList.add('gone');
}

renderer.setAnimationLoop(() => {
  if (mode === 'play') {
    const t = (performance.now() - t0) / 1000;
    if (t >= DURATION) { renderAt(DURATION); finish(); } else renderAt(t);
  } else if (mode === 'seek') { renderAt(seekT);
  } else if (mode === 'align') {
    if (orbit.enabled) { orbit.update(); holeBox.opacity = (1 - roomShot(scrubT).hole) ** 3; renderer.render(scene, camera); canvas.style.opacity = '1'; }
    else renderAt(scrubT);
  }
});
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); skip('WebGL コンテキスト喪失'); });

// Deterministic seek for frame capture: `await openingSeek(t)` renders both layers at t.
let seekT = 0;
window.openingSeek = async t => { mode = 'seek'; seekT = t; renderAt(t); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return cityShot(t).pos.toArray(); };
window.openingPlay = play;
// Look around the room from any window-local pose (alignment surveys from scripts): `openingLook([x,y,z],[tx,ty,tz])`.
window.openingLook = async (p, at, fov = 70) => {
  mode = 'look'; canvas.style.opacity = '1'; holeBox.opacity = 1; gizmo.visible = true;
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...p); camera.lookAt(...at); renderer.render(scene, camera);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
};
// First splat hit along a window-local ray, in window-local and scan (corrected) coordinates.
window.openingRay = (o, d) => {
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d).normalize());
  const hit = splat ? ray.intersectObject(splat, false)[0] : null;
  if (!hit) return null;
  const inScan = hit.point.clone().applyMatrix4(windowInv.matrix.clone().invert());
  return { local: hit.point.toArray(), scan: inScan.toArray(), distance: hit.distance };
};
window.openingConfig =(over) => { if (over) { cfg = merge(cfg, over); applyAlignment(); } return cfg; };

// ── Align panel (key A, or ?align) ───────────────────────────────────────────
const FIELDS = [
  ['スキャン補正', [['scan', 'rotX', '回転 X', -180, 180, 1], ['scan', 'rotY', '回転 Y', -180, 180, 1], ['scan', 'rotZ', '回転 Z', -180, 180, 1], ['scan', 'scale', '縮尺', .1, 3, .01]]],
  ['窓（スキャン内）', [['window', 'x', '中心 X', -10, 10, .01], ['window', 'y', '中心 Y', -5, 5, .01], ['window', 'z', '中心 Z', -10, 10, .01], ['window', 'yaw', '外向き', -180, 180, 1], ['window', 'width', '幅', .2, 6, .01], ['window', 'height', '高さ', .2, 4, .01]]],
  ['カメラ経路', [['path', 'dist', '開始距離', .5, 8, .05], ['path', 'side', '横ずれ', -3, 3, .05], ['path', 'eye', '目線高さ', -1.5, 1.5, .01], ['path', 'look', '開始の向き', -150, 150, 1], ['path', 'near', '窓手前', .1, 2, .01], ['path', 'fov', '室内画角', 35, 90, 1]]],
  ['都市側の窓位置', [['city', 'back', '後退', 0, 200, 1], ['city', 'lift', '高さ', -40, 80, 1]]],
  ['窓の抜き', [['hole', 'inset', '手前側', -.3, .3, .01], ['hole', 'soft', 'ぼかし', 0, .5, .01]]],
];
function buildPanel() {
  const panel = document.getElementById('panel');
  panel.innerHTML = `<h2>タイムライン</h2><label>時間<input type=range id=scrub min=0 max=${DURATION} step=.01 value=0><input type=number id=scrubN step=.1 value=0></label>
    <div class=row><button id=bPlay>▶ 再生</button><button id=bOrbit>自由視点</button><button id=bExport>書き出し</button><button id=bReset>初期値</button></div>
    <div class=hint>A：パネル開閉 ／ Space：再生 ／ 自由視点でドラッグして窓（水色の枠）を探す</div>
    <h2>スキャンファイル</h2><input type=file id=file accept=".spz,.ply,.splat,.ksplat,.sog"><div class=hint>.spz / .ply をここに読み込むか、画面にドロップ</div>`;
  for (const [title, rows] of FIELDS) {
    panel.insertAdjacentHTML('beforeend', `<h2>${title}</h2>`);
    for (const [group, key, label, min, max, step] of rows) {
      const row = document.createElement('label');
      row.innerHTML = `${label}<input type=range min=${min} max=${max} step=${step}><input type=number step=${step}>`;
      const [range, num] = row.querySelectorAll('input');
      range.value = num.value = cfg[group][key];
      const set = v => { cfg[group][key] = Number(v); range.value = num.value = v; applyAlignment(); save(); };
      range.oninput = () => set(range.value); num.onchange = () => set(num.value);
      panel.appendChild(row);
    }
  }
  const scrub = panel.querySelector('#scrub'), scrubN = panel.querySelector('#scrubN');
  const seek = v => { scrubT = Number(v); scrub.value = scrubN.value = scrubT; mode = 'align'; orbit.enabled = false; gizmo.visible = true; };
  scrub.oninput = () => seek(scrub.value); scrubN.onchange = () => seek(scrubN.value);
  panel.querySelector('#bPlay').onclick = play;
  panel.querySelector('#bOrbit').onclick = () => { mode = 'align'; orbit.enabled = true; gizmo.visible = true; camera.position.set(0, .3, 3); orbit.target.set(0, 0, 0); camera.fov = 60; camera.updateProjectionMatrix(); };
  panel.querySelector('#bExport').onclick = () => {
    const json = JSON.stringify({ ...cfg, splat: typeof cfg.splat === 'string' ? cfg.splat : DEFAULTS.splat }, null, 2);
    navigator.clipboard?.writeText(json).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([json + '\n'], { type: 'application/json' })), download: 'alignment.json' }); a.click();
    log('alignment.json を書き出しました（opening/ に置くと既定値になります）');
  };
  panel.querySelector('#bReset').onclick = () => { try { localStorage.removeItem(STORE); } catch {} location.reload(); };
  panel.querySelector('#file').onchange = e => e.target.files[0] && openFile(e.target.files[0]);
}
const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...cfg, splat: typeof cfg.splat === 'string' ? cfg.splat : undefined })); } catch { /* per-viewer convenience */ } };
async function openFile(file) {
  try { await loadSplat(file); mode = 'align'; } catch (e) { log(`読込失敗: ${e.message}`); }
}
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) openFile(f); });
addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  if (e.key === 'a' || e.key === 'A') { document.body.classList.toggle('align'); if (alignMode() && mode !== 'play') { mode = 'align'; gizmo.visible = true; } }
  if (e.key === ' ') { e.preventDefault(); play(); }
});

// ── Start ────────────────────────────────────────────────────────────────────
applyAlignment(); buildPanel();
if (params.has('align')) document.body.classList.add('align');
const [splatResult, cityResult] = await Promise.allSettled([loadSplat(cfg.splat), Promise.race([cityReady, new Promise((_, rej) => setTimeout(() => rej(new Error('city timeout')), 60000))])]);
if (cityResult.status === 'fulfilled') city = cityResult.value;
if (!city) { skip('都市ページ（DEV の cityPose）が見つかりません'); }
else if (splatResult.status === 'rejected') { skip(`スキャンを読めません（${splatResult.reason?.message ?? splatResult.reason}）`); city.cityPose(HERO_POS.toArray(), HERO_AIM.toArray(), 42); }
else {
  renderAt(0);
  await new Promise(r => setTimeout(r, 400));
  veil.classList.add('gone');
  if (alignMode()) { mode = 'align'; gizmo.visible = true; }
  else if (params.has('capture')) mode = 'seek';
  else play();
}
