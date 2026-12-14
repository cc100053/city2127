import * as T from "three";
import { cityRig } from "../src/cityRig.ts";
import { build2127 } from "../src/odaiba2127.ts";
import {
  moodAt,
  withNight,
  nightLighting,
  sunHeight,
  daylight,
} from "../src/dayCycle.ts";
import { addCityModel } from "../src/modelAssets.ts";
import { placeOdaibaModel } from "../src/odaibaPlacement.ts";
import layout from "../src/odaiba-layout.json";
import { waterfront } from "./waterfront.js";
const renderer = new T.WebGLRenderer({
  canvas: document.querySelector("canvas"),
  antialias: true,
});
renderer.toneMapping = T.NeutralToneMapping;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(36, 1, 0.05, 2600);
const sun = new T.DirectionalLight(),
  ambient = new T.HemisphereLight();
scene.add(sun, ambient);
const rig = cityRig(scene);
build2127(scene);
// Load only the waterfront GLBs for the self-contained review.
const assets = [
  [
    "district",
    new URL(
      "../asset/models/odaiba-masterplan/odaiba_district_v01_environment.glb",
      import.meta.url,
    ),
  ],
  [
    "decks-tokyo-beach",
    new URL(
      "../asset/models/decks-tokyo-beach/decks-tokyo-beach.glb",
      import.meta.url,
    ),
  ],
  [
    "hilton-tokyo-odaiba",
    new URL(
      "../asset/models/hilton-tokyo-odaiba/hilton-tokyo-odaiba.glb",
      import.meta.url,
    ),
  ],
];
await Promise.all(
  assets.map(async ([id, url]) => {
    const object = await addCityModel(scene, url.href, [0, 0, 0]);
    const anchor = layout.buildings.find((b) => b.id === id);
    if (anchor) placeOdaibaModel(object, anchor);
  }),
);
const review = waterfront(scene, camera, sun, ambient);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.addEventListener("resize", resize);
let last = performance.now(),
  dirty = true;
for (const event of ["resize", "input", "change", "click"])
  window.addEventListener(event, () => (dirty = true));
function draw(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (!dirty && !review.active()) return;
  dirty = false;
  const hour = review.hour(),
    height = sunHeight(hour),
    dark = 1 - daylight(hour),
    light = nightLighting(dark);
  scene.background = new T.Color(dark ? "#2a3354" : "#bed8ed");
  scene.fog = new T.FogExp2(
    scene.background,
    0.0004 + moodAt(hour).haze * 0.0001,
  );
  renderer.toneMappingExposure = light.exposure * (1 + 0.16 * (1 - dark));
  sun.position.set(
    840 * Math.cos((Math.PI * (hour - 6)) / 12) * (height > 0 ? 1 : -1),
    480 * Math.abs(height) + 48,
    760,
  );
  sun.color.set(dark ? "#7d9be0" : "#ffe7c4");
  sun.intensity = dark ? 0.55 : 3.15;
  ambient.color.set(dark ? "#9fb4d0" : "#e3ebee");
  ambient.groundColor.set(dark ? "#7b8ca4" : "#8a8274");
  ambient.intensity = 0.6 * light.ambient;
  rig.update(withNight(moodAt(hour), dark), 12, dark, undefined, hour);
  review.frame(dt);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(draw);
