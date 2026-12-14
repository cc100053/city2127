import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { pose, duration, actions } from "./motion.js";
import { bake, cast, crowdBatches } from "./resident.js";
import { bay } from "./bay.js";
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas"),
  renderer = new T.WebGLRenderer({ canvas, antialias: true }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.025, 1800);
const controls = new OrbitControls(camera, canvas),
  environment = bay(scene);
controls.maxPolarAngle = 1.54;
controls.enablePan = false;
const query = new URLSearchParams(location.search);
const v4 = query.get("version") !== "v3";
const styles = Object.keys(cast);
const picker = $("style");
if (!v4) picker.add(new Option("V3", "v4"));
else {
  for (const id of styles) picker.add(new Option(cast[id].name, id));
  picker.add(new Option("全員並排 / 混合", "mix"));
  if ([...styles, "mix"].includes(query.get("version"))) picker.value = query.get("version");
}
const motion = $("motion"), compare = $("compare");
if (!v4) motion.hidden = compare.hidden = true;
if (v4 && ["mix", ...actions].includes(query.get("motion"))) motion.value = query.get("motion");
let same = v4 && query.has("same") && picker.value !== "mix";
if (same && !query.has("motion")) motion.value = "mix";
const lineup = () => (same || picker.value === "mix") && n === 1;
function actionFor(i) {
  if (motion.value !== "mix") return motion.value;
  return actions[n === 1 && !lineup() ? styles.indexOf(picker.value) : i % actions.length];
}
let originalAtlas, mixedAtlas;
function atlas() {
  if (motion.value === "original") return originalAtlas ??= bake(undefined, v4);
  return mixedAtlas ??= bake(undefined, true, true);
}
const clock = { value: 0 },
  skeleton = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0x13ffff, depthTest: false }),
  );
skeleton.renderOrder = 10;
scene.add(skeleton);
let signature = "",
  meshes = [],
  follow = true,
  portrait = false,
  lastYaw = 0,
  n = 1,
  playing = true,
  t = 0,
  last = performance.now(),
  since = last,
  frames = 0,
  rate = 0,
  dirty = true;
function resize() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  dirty = true;
}
window.onresize = resize;
resize();
function view(x, y, z, track = true) {
  portrait = false;
  follow = track;
  controls.target.set(0, n === 1 ? 0.85 : 0, 0);
  camera.position.copy(controls.target).add(new T.Vector3(x, y, z));
  controls.update();
  dirty = true;
}
function reset() {
  n = +$("count").value;
  if (picker.value === "mix" || n > 1) same = false;
  compare.disabled = picker.value === "mix" || n > 1;
  compare.classList.toggle("on", same);
  $("count").options[0].text = picker.value === "mix" || same ? "4" : "1";
  $("face").disabled = n > 1 || lineup();
  $("rig").disabled = n > 1 || lineup();
  const d = Math.ceil(Math.sqrt(n / 4)) * 10;
  if (lineup()) view(0, 0.18, 3.7);
  else if (n > 1) view(0, d, d * 0.64, false);
  else view(2.74, 0.56, 2.62);
}
compare.onclick = () => {
  same = !same;
  if (same) motion.value = "mix";
  reset();
};
motion.onchange = () => (dirty = true);
picker.onchange = $("count").onchange = reset;
if (["0","1","2","3","4"].includes(query.get("lod"))) $("lod").value = query.get("lod");
$("lod").onchange = () => (dirty = true);
$("view").onclick = reset;
$("face").onclick = () => {
  if (n !== 1 || lineup()) return;
  view(0.23, 0.046, 1.56);
  portrait = true;
  lastYaw = 0;
};
$("sea").onclick = () => view(3.45, 0.69, -1.65);
$("front").onclick = () => view(0, 0.36, 3.62);
$("side").onclick = () => view(3.62, 0.34, 0);
$("back").onclick = () => view(0, 0.43, -3.62);
$("wide").onclick = () => view(1.1, 1.7, -7.3, false);
controls.addEventListener("change", () => (dirty = true));
function rebuild() {
  const groups = [[], [], [], [], []],
    cols = Math.ceil(Math.sqrt(n / 4));
  if (lineup()) {
    const tier = Math.max(0, +$("lod").value);
    styles.forEach((style, i) => groups[tier].push([(i - 1.5) * 0.83, 0, 0, same ? picker.value : style, actionFor(i)]));
  } else for (let i = 0; i < n; i++) {
    const style = picker.value === "mix" ? styles[i % styles.length] : picker.value;
    const x = ((i % cols) - (cols - 1) / 2) * 8.3,
      z = (Math.floor(i / cols) - (Math.ceil(n / cols) - 1) / 2) * 2;
    const px =
      (canvas.clientHeight * 2.65) /
      camera.position.distanceTo(new T.Vector3(x, 0.8, z));
    const l = +$("lod").value;
    groups[
      l >= 0 ? l : px > 200 ? 0 : px > 80 ? 1 : px > 30 ? 2 : px > 15 ? 3 : 4
    ].push([x, z, ((i * 0.618033989) % 1) * duration, style, actionFor(i)]);
  }
  const key =
    motion.value + picker.value + groups.map((a) => a.map((row) => row[2]).join()).join("|") +
    $("wire").className;
  dirty = false;
  if (key === signature) return;
  signature = key;
  for (const m of meshes) {
    scene.remove(m);
    m.dispose();
    m.geometry.dispose();
    m.material.dispose();
  }
  meshes = crowdBatches(groups, v4, atlas(), clock);
  for (const m of meshes) {
    m.material.wireframe = $("wire").classList.contains("on");
    scene.add(m);
  }
  dirty = false;
}
const phases = [0, 2.95, 4, 5.56, 10.25, 12.19, 16];
const tabs = ["行近", "轉身", "坐低", "坐定", "起身", "離開"].map((name, i) => {
  const b = document.createElement("button");
  b.textContent = name;
  b.style.width = (phases[i + 1] - phases[i]) * 6.25 + "%";
  b.onclick = () => (t = phases[i]);
  document.querySelector("section").append(b);
  return b;
});
function pause(v) {
  playing = !v;
  $("play").textContent = v ? "播放" : "暫停";
}
$("play").onclick = () => pause(playing);
$("seek").oninput = (e) => {
  pause(true);
  t = +e.target.value;
};
for (const id of ["prev", "next"])
  $(id).onclick = () => {
    pause(true);
    t = (t + duration + (id === "prev" ? -1 : 1) / 48) % duration;
  };
for (const id of ["wire", "rig"])
  $(id).onclick = () => {
    $(id).classList.toggle("on");
    dirty = true;
  };
reset();
if (query.has("n")) {
  $("count").value = query.get("n");
  reset();
}
if (query.has("t")) {
  t = Number(query.get("t")) % 16;
  pause(true);
}
if (
  ["face", "sea", "side", "front", "wide", "back"].includes(query.get("view"))
)
  $(query.get("view")).click();
function draw(now) {
  if (playing)
    t = (t + (now - last) * 0.001 * parseFloat($("speed").value)) % duration;
  last = now;
  clock.value = t;
  const p = pose(t, undefined, v4, actionFor(0));
  environment(p, n > 1 || lineup(), camera);
  if (follow) {
    if (portrait) {
      const m = p.bones[0].elements;
      const yaw = Math.atan2(-m[2], m[0]);
      camera.position
        .sub(controls.target)
        .applyAxisAngle(camera.up, yaw - lastYaw)
        .add(controls.target);
      camera.lookAt(controls.target);
      lastYaw = yaw;
    }
    const focus = portrait
      ? new T.Vector3(0, 0.063, 0).applyMatrix4(p.bones[1])
      : new T.Vector3(p.hip.x, lineup() ? 0.84 : 0.805, 0.225);
    const delta = focus.sub(controls.target);
    camera.position.add(delta);
    controls.target.add(delta);
  }
  if (dirty) rebuild();
  skeleton.visible = n === 1 && !lineup() && $("rig").classList.contains("on");
  if (skeleton.visible) {
    skeleton.geometry.setFromPoints(p.lines);
    skeleton.frustumCulled = false;
  }
  renderer.render(scene, camera);
  frames++;
  if (now - since > 700) {
    rate = Math.round((frames * 1000) / (now - since));
    canvas.dataset.fps = String(rate);
    canvas.dataset.triangles = String(renderer.info.render.triangles);
    canvas.dataset.draws = String(renderer.info.render.calls);
    frames = 0;
    since = now;
  }
  const tris = meshes.reduce(
    (a, m) => a + (m.count * m.geometry.attributes.position.count) / 3,
    0,
  );
  $("stats").textContent =
    (rate || "…") +
    " FPS　 /　" +
    tris.toLocaleString("en") +
    " resident tris　 /　" +
    meshes.length +
    " resident draws　 /　" +
    renderer.info.render.calls +
    " total";
  $("seek").value = t;
  document.querySelector("output").textContent = t.toFixed(2) + " / 16 s";
  tabs.forEach((b, i) =>
    b.classList.toggle("on", t >= phases[i] && t < phases[i + 1]),
  );
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
