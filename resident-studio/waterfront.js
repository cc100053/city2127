import * as T from "three";
import { pose, duration } from "./motion.js";
import { bake, batch, model, cast } from "./resident.js";
import { pedestrians2027 } from "../src/mobility.ts";

// Called after the native city rig refreshes its matrices. Reserve both seat
// slots for the take so the moving actor can pass along the front of the bench.
export function waterfront(scene, camera, sun, ambient, full = false) {
  const bench = scene.getObjectByName("promenade-benches");
  if (!bench) throw Error("Missing promenade benches");
  const slots = scene.children.filter((m) => m.name === "resting-people");
  const plate = document.createElement("div");
  plate.style.cssText =
    "position:fixed;z-index:99999;left:12px;bottom:14px;display:flex;gap:8px;align-items:center;padding:12px;background:#102331ef;border-radius:10px;color:#a2f4e6;font:14px system-ui;flex-wrap:wrap;max-width:96vw";
  plate.innerHTML = `<b>${full ? "CITY2127" : "ODAIBA"}　海濱</b>
 <select id="version"><option value="old">城市原居民</option><option value="v3">V3 原光影</option><option value="lit">V3 城市光影</option><option value="fill">V3 柔和補光</option>${Object.entries(cast).map(([id, actor]) => `<option value="${id}" ${id === "v4" ? "selected" : ""}>${actor.name}</option>`).join("")}</select>
 <select id="hour"><option value="12">日間</option><option value="22">夜間</option></select>
 <select id="angle"><option value="front">正面</option><option value="side">側面</option><option value="bay">望海</option><option value="wide">街景</option></select>
 <select id="site">${Array.from({ length: bench.count }, (_, i) => '<option value="' + i + '">長櫈 ' + (i + 1) + "</option>").join("")}</select>
 <button id="play">播放</button><input id="time" type="range" min="0" max="15.999" step=".001" aria-label="時間"><output></output>`;
  document.body.append(plate);
  plate
    .querySelectorAll("button,select")
    .forEach(
      (e) =>
        (e.style.cssText =
          "border:1px solid #446070;background:#1b3647;color:white;padding:6px;border-radius:5px"),
    );
  const el = (id) => plate.querySelector("#" + id),
    params = new URLSearchParams(location.search);
  for (const id of ["version", "hour", "angle", "site"]) {
    const v = params.get(id) ?? (id === "site" ? "8" : "");
    if ([...el(id).options].some((o) => o.value === v)) el(id).value = v;
  }
  const time = el("time"),
    clock = { value: 7 },
    playing = el("play");
  let active = false;
  time.value = params.get("t") ?? "7";
  playing.onclick = () => {
    active = !active;
    playing.textContent = active ? "暫停" : "播放";
  };
  time.oninput = () => {
    if (active) playing.click();
  };
  if (full)
    el("hour").onchange = () => {
      for (const id of ["version", "hour", "angle", "site"])
        params.set(id, el(id).value);
      params.set("t", time.value);
      location.search = params.toString();
    };
  const light = { ...T.UniformsUtils.clone(T.UniformsLib.fog) };
  for (const key of ["keyDir", "keyTint", "skyTint", "floorTint"])
    light[key] = { value: new T.Vector3() };
  const tex = bake(0.4),
    root = new T.Group();
  scene.add(root);
  const original = pedestrians2027(root, 1, "review-original");
  const models = [null, light].map((l) =>
    batch(model(0), [[0, 0, 0]], tex, clock, l),
  );
  const atlas = bake(0.4, true);
  const styles = Object.keys(cast);
  for (const style of styles)
    models.push(batch(model(0, true, style), [[0, 0, 0]], atlas, clock, light));
  root.add(...models);
  models.forEach((m) => (m.position.z = -0.075));
  const hidden = new T.Matrix4().makeScale(0, 0, 0),
    matrix = new T.Matrix4(),
    dummy = new T.Object3D();
  camera.near = 0.08;
  camera.fov = 36;
  camera.updateProjectionMatrix();
  function frame(dt) {
    const idx = +el("site").value;
    bench.getMatrixAt(idx, matrix);
    matrix.decompose(root.position, root.quaternion, root.scale);
    root.updateMatrixWorld();
    for (const m of slots) {
      for (const k of [4 * idx, 4 * idx + 1]) m.setMatrixAt(k, hidden);
      m.instanceMatrix.needsUpdate = true;
    }
    const mode = el("version").value;
    if (active) time.value = (+time.value + dt) % duration;
    const t = (clock.value = +time.value),
      p = pose(t, 0.4);
    plate.querySelector("output").textContent = t.toFixed(2) + " s";
    const seated = T.MathUtils.clamp((0.78 - p.hip.y) / 0.288, 0, 1);
    dummy.position.set(
      p.hip.x,
      -0.08 * seated,
      p.hip.z - 0.111 * seated - 0.075 * (1 - seated),
    );
    dummy.quaternion.setFromRotationMatrix(p.bones[0]);
    dummy.rotation.order = "YXZ";
    dummy.rotation.x = 0;
    dummy.rotation.z = 0;
    original.set(0, dummy);
    original.gait(0, t * Math.PI * 2, t < 3 || t > 13 ? 0.42 : 0, seated);
    original.flush();
    original.meshes.forEach((m) => (m.visible = mode === "old"));
    styles.forEach((style, i) => (models[i + 2].visible = mode === style));
    models[0].visible = mode === "v3";
    models[1].visible = mode === "lit" || mode === "fill";
    light.keyDir.value.copy(sun.position).sub(sun.target.position).normalize();
    function tint(key, color, gain) {
      light[key].value.set(color.r, color.g, color.b).multiplyScalar(gain);
    }
    tint("keyTint", sun.color, sun.intensity / Math.PI);
    tint("skyTint", ambient.color, 0.29 + ambient.intensity / Math.PI);
    tint("floorTint", ambient.groundColor, 0.31 + ambient.intensity / Math.PI);
    if (styles.includes(mode)) {
      // Broad waterfront bounce, cooler and weaker under moonlight.
      const day = T.MathUtils.smoothstep(sun.intensity, 0.55, 3.15);
      light.skyTint.value.addScalar(0.23 + day * 0.11);
      light.floorTint.value.addScaledVector(light.skyTint.value, 0.24);
      // Warm paving returns some light to the shaded cheek and hands.
      light.floorTint.value.addScalar(0.16);
      light.floorTint.value.x += 0.09;
    }
    if (mode === "fill") {
      // Diffuse bounce from the sky and boardwalk. Keep the key direction and night hue.
      light.skyTint.value
        .addScaledVector(light.floorTint.value, 0.18)
        .addScalar(0.27);
      light.floorTint.value.addScalar(0.21);
    }
    const angle = el("angle").value,
      wide = angle === "wide";
    const target = new T.Vector3(wide ? 0 : p.hip.x, wide ? 1 : 0.79, 0.18);
    const offset = {
      front: [2.7, 0.85, 1.38],
      side: [3.24, 0.39, 0.3],
      bay: [2.6, 0.73, -2.47],
      wide: [6.8, 2.5, -8.5],
    }[angle];
    camera.position.copy(
      root.localToWorld(target.clone().add(new T.Vector3(...offset))),
    );
    camera.lookAt(root.localToWorld(target));
    camera.updateMatrixWorld();
  }
  return { frame, hour: () => +el("hour").value, active: () => active };
}
