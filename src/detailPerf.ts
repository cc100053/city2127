// Detail iPad step 1 (detail-ipad plan, 2026-12-17): a bare page that loads one rotation lot model — its mechanism, its people and its
// own ground — with nothing of the city around it, and measures what the detail iPad would have to carry: load time, frame rate while
// turning and zooming, and the renderer's object counts across repeated model switches.
//
// It deliberately reuses the city's own loader (src/rotationLotModels.ts loadRotationLotModel), so the numbers are the real content:
// the same GLB, the same bake, the same motion and the same surroundings the tour shows. Dev page only (detail-perf.html); it is not
// part of any build input and nothing in the exhibition flow imports it.
//
// What it cannot measure: Safari has no performance.memory, so real megabytes need Safari Web Inspector from the Mac. The page reports
// renderer.info instead, which proves whether GPU objects leak across switches, and says so on screen.
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadRotationLotModel } from './rotationLotModels.ts';
import { NEW_LOT_MODELS, type NewLotOption, type NewLotQuestion } from './newRotationLots.ts';
import { stopRotationMotion, updateRotationMotion } from './rotationMotion.ts';

/** The four models the switch test cycles: the heaviest first, then the next heaviest and two mid-weight ones. */
const CASES = {
  Q06A: { question: 'Q06', option: 'A', label: '回転する避難拠点' },
  Q08C: { question: 'Q08', option: 'C', label: '螺旋の丘' },
  Q04C: { question: 'Q04', option: 'C', label: '円い床の住まい' },
  Q06B: { question: 'Q06', option: 'B', label: '浮かぶ公共施設' },
} as const satisfies Record<string, { question: NewLotQuestion; option: NewLotOption; label: string }>;
type CaseId = keyof typeof CASES;
const CASE_IDS = Object.keys(CASES) as CaseId[];

type Loaded = { id: CaseId; root: T.Object3D; patch: T.Mesh; centre: T.Vector3; radius: number; load: LoadTiming };
type LoadTiming = { total: number; fetch: number; buildAfterFetch: number; bytes: number; firstFrame: number };

const params = new URLSearchParams(location.search);
const dprCap = Number(params.get('dpr') ?? 2);
const shadows = params.get('shadows') !== 'off';
const rounds = Number(params.get('rounds') ?? 20);
/** Shadow map redraws per second, as the city's render presets count them (src/renderQuality.ts shadowHz: 4). 0 draws it once per
 *  model, which would hide the whole cost of the shadow pass from the frame rate. */
const shadowHz = Number(params.get('shadowHz') ?? 4);
/** 'dispose' reloads and frees every switch (the worst case); 'keep' holds all four and only shows one (what the detail page would ship). */
let mode: 'dispose' | 'keep' = params.get('mode') === 'keep' ? 'keep' : 'dispose';

// ---- Scene ----------------------------------------------------------------------------------------------------------------------

const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = .84;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.info.autoReset = false;
renderer.shadowMap.enabled = shadows;
renderer.shadowMap.type = T.VSMShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.append(renderer.domElement);

const scene = new T.Scene();
scene.background = new T.Color('#cfe0ea');
scene.fog = new T.Fog('#cfe0ea', 900, 2600);
scene.add(new T.HemisphereLight('#edf1e4', '#8a8274', 2.2));
const sun = new T.DirectionalLight('#ffe4b8', 3.4);
sun.castShadow = shadows;
sun.shadow.mapSize.set(1024, 1024);
scene.add(sun, sun.target);

const camera = new T.PerspectiveCamera(42, innerWidth / innerHeight, .5, 6000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = .08;
controls.maxPolarAngle = Math.PI / 2 - .02;

addEventListener('resize', () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

/** The small ground patch the plan asks each building to stand on (step 3 bakes the real ones); here a plain disc at the lot's datum. */
function groundPatch(centre: T.Vector3, radius: number, y: number) {
  const patch = new T.Mesh(new T.CircleGeometry(radius * 1.25, 96), new T.MeshStandardMaterial({ color: '#b9b3a2', roughness: .95 }));
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(centre.x, y, centre.z);
  patch.receiveShadow = shadows;
  patch.name = 'detail-perf-ground';
  return patch;
}

// ---- Loading --------------------------------------------------------------------------------------------------------------------

const loaded = new Map<CaseId, Loaded>();
let current: Loaded | undefined;

/** Fetch time and transfer size of a GLB, from the resource timeline (0 when the browser withholds them). */
function transfer(url: string) {
  const entry = performance.getEntriesByType('resource').filter(e => e.name === url).at(-1) as PerformanceResourceTiming | undefined;
  return { fetch: entry ? Math.round(entry.duration) : 0, bytes: entry?.transferSize ?? entry?.encodedBodySize ?? 0 };
}

async function load(id: CaseId): Promise<Loaded> {
  const { question, option } = CASES[id];
  const model = NEW_LOT_MODELS[question][option];
  const started = performance.now();
  const root = await loadRotationLotModel(scene, question, option);
  const built = performance.now();
  root.visible = true;
  root.updateMatrixWorld(true);
  const box = new T.Box3().setFromObject(root);
  const centre = box.getCenter(new T.Vector3());
  const radius = Math.max(box.getSize(new T.Vector3()).length() / 2, 20);
  const patch = groundPatch(centre, radius, model.y);
  scene.add(patch);
  const { fetch, bytes } = transfer(model.url);
  const entry: Loaded = { id, root, patch, centre, radius, load: { total: Math.round(built - started), fetch, buildAfterFetch: Math.round(built - started) - fetch, bytes, firstFrame: 0 } };
  // Frame the camera BEFORE waiting for the frame, or the new lot is culled and the timing misses the GPU upload and shader compile.
  frame(entry);
  const first = await frameAfterRender();
  entry.load.firstFrame = Math.round(first - started);
  return entry;
}

/** Resolves once a frame has actually been drawn with whatever is in the scene now. */
function frameAfterRender() {
  return new Promise<number>(resolve => { pending.push(resolve); });
}
const pending: ((at: number) => void)[] = [];

function frame(entry: Loaded) {
  const { centre, radius } = entry;
  controls.target.copy(centre);
  camera.position.set(centre.x + radius * 1.15, centre.y + radius * .55, centre.z + radius * 1.15);
  controls.minDistance = radius * .12;
  controls.maxDistance = radius * 3;
  controls.update();
  sun.position.set(centre.x - radius * .6, centre.y + radius * 1.4, centre.z + radius * .5);
  sun.target.position.copy(centre);
  sun.shadow.camera.near = radius * .2;
  sun.shadow.camera.far = radius * 4;
  Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius });
  sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = shadows;
}

/** Frees a loaded lot: its registered motions first (they close over the model tree), then its geometries, materials and textures. */
function dispose(entry: Loaded) {
  stopRotationMotion(entry.root);
  entry.root.visible = false;
  for (const object of [entry.root, entry.patch]) {
    object.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      node.geometry.dispose();
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        for (const value of Object.values(material)) if (value instanceof T.Texture) value.dispose();
        material.dispose();
      }
    });
    object.removeFromParent();
  }
  loaded.delete(entry.id);
}

async function show(id: CaseId) {
  if (current?.id === id) return current;
  if (current && mode === 'dispose') dispose(current);
  else if (current) current.root.visible = current.patch.visible = false;
  const entry = loaded.get(id) ?? await load(id);
  loaded.set(id, entry);
  entry.root.visible = entry.patch.visible = true;
  current = entry;
  frame(entry);
  return entry;
}

// ---- Frame loop and metrics -----------------------------------------------------------------------------------------------------

type Window = { frames: number; worst: number; times: number[] };
let window_: Window = { frames: 0, worst: 0, times: [] };
let fps = 0, last = performance.now();
const start = performance.now();

function counts() {
  const { memory, render, programs } = renderer.info;
  return { geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0, calls: render.calls, triangles: render.triangles };
}

/** Average fps and worst / 1 %-low frame of a stretch of frames. */
function summary(w: Window) {
  const sorted = [...w.times].sort((a, b) => a - b);
  const low = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * .99))] : 0;
  const span = w.times.reduce((a, b) => a + b, 0);
  return { frames: w.frames, fps: span ? Math.round(w.frames / span * 1000) : 0, worstMs: Math.round(w.worst), lowOnePercentMs: Math.round(low) };
}

let sweep: { until: number; from: number; window: Window; done: (s: ReturnType<typeof summary>) => void } | undefined;

function tick(now: number) {
  requestAnimationFrame(tick);
  const delta = now - last;
  last = now;
  if (delta < 2000) { window_.frames++; window_.times.push(delta); window_.worst = Math.max(window_.worst, delta); }
  if (window_.times.reduce((a, b) => a + b, 0) > 1000) { fps = summary(window_).fps; window_ = { frames: 0, worst: 0, times: [] }; }

  if (sweep) {
    // A fixed turn-and-zoom pass, so two iPads are compared on the same motion: 10 s round, 5 s in to 30 % (the worst fill case), 5 s out.
    const t = (now - sweep.from) / 1000, entry = current;
    if (entry) {
      const turn = Math.min(t, 10) / 10 * Math.PI * 2;
      const zoom = t <= 10 ? 1 : t <= 15 ? 1 - (t - 10) / 5 * .7 : .3 + (t - 15) / 5 * .7;
      const d = entry.radius * 1.15 * zoom;
      camera.position.set(entry.centre.x + Math.cos(turn) * d, entry.centre.y + entry.radius * .55 * zoom, entry.centre.z + Math.sin(turn) * d);
      controls.target.copy(entry.centre);
    }
    sweep.window.frames++; sweep.window.times.push(delta); sweep.window.worst = Math.max(sweep.window.worst, delta);
    if (now >= sweep.until) { sweep.done(summary(sweep.window)); sweep = undefined; }
  }

  if (shadows && shadowHz > 0 && now - shadowAt > 1000 / shadowHz) { shadowAt = now; renderer.shadowMap.needsUpdate = true; }
  // Motion and render are timed apart, so an iPad that fails says whether the CPU (people, mechanisms) or the GPU is the cost.
  const beforeMotion = performance.now();
  updateRotationMotion((now - start) / 1000, false);
  controls.update();
  const beforeRender = performance.now();
  renderer.info.reset();
  renderer.render(scene, camera);
  const afterRender = performance.now();
  motionMs = motionMs * .9 + (beforeRender - beforeMotion) * .1;
  renderMs = renderMs * .9 + (afterRender - beforeRender) * .1;
  while (pending.length) pending.shift()?.(performance.now());
  // The HUD is rewritten four times a second, not every frame: its own cost must not show up in the measurement.
  if (now - paintedAt > 250) { paintedAt = now; paint(); }
}
let motionMs = 0, renderMs = 0, paintedAt = 0, shadowAt = 0;

function runSweep() {
  return new Promise<ReturnType<typeof summary>>(done => {
    sweep = { from: performance.now(), until: performance.now() + 20_000, window: { frames: 0, worst: 0, times: [] }, done };
  });
}

// ---- Page -----------------------------------------------------------------------------------------------------------------------

const hud = document.querySelector('#hud') as HTMLElement;
const log = document.querySelector('#log') as HTMLElement;
const say = (line: string) => { log.textContent = `${line}\n${log.textContent}`.split('\n').slice(0, 14).join('\n'); };

const report: Record<string, unknown> = {
  device: { ua: navigator.userAgent, dpr: devicePixelRatio, dprCap, screen: `${screen.width}×${screen.height}`, shadows, shadowHz, mode },
  loads: {}, sweeps: {}, switchTest: null,
};

function paint() {
  const entry = current, load = entry?.load;
  hud.textContent = [
    `モデル: ${entry ? CASES[entry.id].label : '—'}`,
    `フレーム: ${fps} fps`,
    load ? `読み込み: ${(load.firstFrame / 1000).toFixed(2)} s（通信 ${(load.fetch / 1000).toFixed(2)} s / 組み立て ${(load.buildAfterFetch / 1000).toFixed(2)} s・${(load.bytes / 1048576).toFixed(1)} MB）` : '読み込み: —',
    `動き ${motionMs.toFixed(1)} ms / 描画 ${renderMs.toFixed(1)} ms`,
    `形状 ${counts().geometries} / 画像 ${counts().textures} / 描画回数 ${counts().calls}`,
    `画素比 ${renderer.getPixelRatio().toFixed(2)}・${Math.round(innerWidth)}×${Math.round(innerHeight)}`,
  ].join('\n');
}

/** JS heap in MB where the browser reports it (Chromium only; Safari returns 0 — use Web Inspector there). */
function heap() {
  const used = (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize;
  return used ? Math.round(used / 1048576) : 0;
}

async function switchTest() {
  const marks: { round: number; model: CaseId; ms: number; geometries: number; textures: number; programs: number; heapMB: number }[] = [];
  for (let round = 0; round < rounds; round++) {
    for (const id of CASE_IDS) {
      const at = performance.now();
      await show(id);
      await frameAfterRender();
      const ms = Math.round(performance.now() - at), { geometries, textures, programs } = counts();
      marks.push({ round: round + 1, model: id, ms, geometries, textures, programs, heapMB: heap() });
      say(`${round + 1}/${rounds} ${id}: ${ms} ms・形状 ${geometries}・画像 ${textures}`);
    }
  }
  // The leak check compares each model against ITSELF; comparing different models says nothing. It starts at the model's SECOND turn,
  // because in 'keep' mode the counts rightly climb through the first round while all four are still being loaded.
  const perModel = CASE_IDS.map(id => {
    const mine = marks.filter(m => m.model === id);
    const first = mine[1] ?? mine[0], last = mine.at(-1);
    return { model: id, first, last, grew: Boolean(first && last && (last.geometries > first.geometries || last.textures > first.textures)) };
  });
  const grew = perModel.filter(m => m.grew).map(m => m.model);
  report.switchTest = { mode, rounds, perModel, marks };
  const last = marks.at(-1)?.heapMB ?? 0, second = marks[CASE_IDS.length]?.heapMB ?? 0;
  const heapLine = last ? `・JSヒープ ${second} → ${last} MB（GCの波あり）` : '';
  say(rounds < 3 ? '切り替え試験おわり: 判定には 3 周以上必要です（?rounds=20）。'
    : (grew.length ? `切り替え試験おわり: ${grew.join('・')} で物が増えています（要調査）` : '切り替え試験おわり: 形状も画像も増えていません。') + heapLine);
}

function wire() {
  for (const id of CASE_IDS) {
    const button = document.createElement('button');
    button.textContent = CASES[id].label;
    button.onclick = async () => {
      say(`${CASES[id].label} を読み込み中…`);
      const entry = await show(id);
      (report.loads as Record<string, unknown>)[id] = entry.load;
      say(`${CASES[id].label}: 最初の絵まで ${(entry.load.firstFrame / 1000).toFixed(2)} s`);
    };
    document.querySelector('#models')?.append(button);
  }
  const sweepButton = document.querySelector('#sweep') as HTMLButtonElement;
  sweepButton.onclick = async () => {
    if (!current) return say('先にモデルを選んでください。');
    say('20 秒の自動旋回＋ズームを計測中…');
    const result = await runSweep();
    (report.sweeps as Record<string, unknown>)[current.id] = result;
    say(`${CASES[current.id].label}: 平均 ${result.fps} fps・最悪 ${result.worstMs} ms・1 % ${result.lowOnePercentMs} ms`);
  };
  (document.querySelector('#switch') as HTMLButtonElement).onclick = () => { say(`切り替え試験（${mode === 'dispose' ? '毎回解放' : '4つ保持'}・${rounds} 周）開始`); void switchTest(); };
  const modeButton = document.querySelector('#mode') as HTMLButtonElement;
  const label = () => { modeButton.textContent = mode === 'dispose' ? '方式: 毎回解放' : '方式: 4つ保持'; };
  modeButton.onclick = () => { mode = mode === 'dispose' ? 'keep' : 'dispose'; (report.device as Record<string, unknown>).mode = mode; label(); };
  label();
  // Plain http on the venue LAN is not a secure context, so navigator.clipboard is missing: the JSON always goes into a selectable
  // box as well, and a download link is offered beside it.
  const out = document.querySelector('#out') as HTMLTextAreaElement;
  (document.querySelector('#copy') as HTMLButtonElement).onclick = async () => {
    const text = JSON.stringify(report, null, 2);
    out.value = text;
    out.hidden = false;
    out.select();
    const link = document.querySelector('#save') as HTMLAnchorElement;
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.download = `detail-perf-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '')}.json`;
    link.hidden = false;
    try { await navigator.clipboard.writeText(text); say('結果をコピーしました（下の枠にも出しています）。'); }
    catch { say('下の枠に出しました。長押しで全選択してコピー、または「保存」。'); }
  };
}

wire();
// Handle for Safari Web Inspector: the running report, the scene and the renderer, so a memory timeline can be read against them.
Object.assign(globalThis as Record<string, unknown>, { detailPerf: { report, scene, renderer, camera, show, current: () => current } });
requestAnimationFrame(tick);
void show((params.get('model') as CaseId | null) && CASE_IDS.includes(params.get('model') as CaseId) ? params.get('model') as CaseId : 'Q06A')
  .then(entry => { (report.loads as Record<string, unknown>)[entry.id] = entry.load; say(`${CASES[entry.id].label}: 最初の絵まで ${(entry.load.firstFrame / 1000).toFixed(2)} s`); })
  .catch((error: unknown) => say(`読み込み失敗: ${String(error)}`));
