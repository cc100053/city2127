import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seat } from "./motion.js";
export function bay(scene) {
  scene.background = new T.Color(0xffefcf);
  scene.fog = new T.FogExp2(0xffefd9, 0.014);
  const sun = new T.DirectionalLight(0xffedd5, 2.1);
  sun.position.set(6, 10, 5);
  scene.add(sun, new T.HemisphereLight(0xe6f6ff, 0xf9dbbd, 1.9));
  let seed = 47;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let parts = [];
  function box(x, y, z, w, h, d, c) {
    const g = new T.BoxGeometry(w, h, d).translate(x, y, z);
    const colors = [];
    for (let i = 0; i < 24; i++) colors.push(...new T.Color(c).toArray());
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    parts.push(g);
  }
  function flush() {
    const mesh = new T.Mesh(
      mergeGeometries(parts),
      new T.MeshLambertMaterial({ vertexColors: true }),
    );
    parts = [];
    scene.add(mesh);
    return mesh;
  }
  box(0, -0.11, -8, 200, 0.22, 20, 0xc6bda9);
  for (let i = -32; i < 33; i++) box(i, 0.001, -8, 0.009, 0.002, 20, 0x918d81);
  for (let i = -22; i < 4; i++)
    box(0, 0.001, i * 0.5, 70, 0.002, 0.009, 0x918d81);
  box(0, 0.009, 1.84, 100, 0.02, 0.12, 0xeeddb0);
  box(0, -0.56, 78, 240, 0.1, 152, 0x5299a8);
  for (let i = 0; i < 950; i++)
    box(
      rand() * 86 - 43,
      -0.504,
      2 + rand() * 44,
      0.18 + rand() * 2,
      0.006,
      0.024 + rand() * 0.09,
      rand() > 0.34 ? 0x86c1c7 : 0xfdf3d4,
    );
  for (let i = -22; i <= 22; i++) {
    const x = i * 3,
      z = 48 + rand() * 28,
      h = 3 + rand() ** 3 * 15;
    box(x, h / 2, z, 2.75, h, 4, 0x487083);
    box(x + 0.8, h * 0.5, z - 2.1, 0.28, h + 0.42, 0.45, 0xdbe5de);
    for (let j = 1; j < h; j += 0.92)
      box(x, j, z - 2.05, 2.74, 0.16, 0.12, 0xb5d9e2);
  }
  box(0, 1.25, 36, 160, 0.31, 1, 0x446477);
  for (let i = -8; i <= 8; i++) box(i * 8, 0.25, 36, 0.3, 2, 0.4, 0x537583);
  const env = flush();
  for (let i = -20; i <= 20; i++) {
    box(i * 2.6, 0.44, 1.96, 0.042, 0.88, 0.046, 0x435966);
  }
  box(0, 0.888, 1.96, 105, 0.048, 0.055, 0x425969);
  box(0, 0.847, 1.96, 105, 0.018, 0.052, 0x81e3df);
  const rail = flush();
  for (let i = 0; i < 5; i++)
    box(0, seat - 0.027, (i - 2) * 0.096, 1.96, 0.054, 0.087, 0xb16b3b);
  for (let i = 0; i < 3; i++)
    box(0, 0.611 + i * 0.108, -0.241 - i * 0.019, 1.96, 0.096, 0.056, 0xb16b3b);
  for (const x of [-0.78, 0.78]) {
    box(x, 0.205, 0, 0.085, 0.41, 0.37, 0x324758);
    box(x, 0.508, -0.297, 0.078, 0.76, 0.064, 0x324758);
    box(x, 0.037, 0, 0.18, 0.074, 0.47, 0x405263);
  }
  box(0, 0.35, 0, 1.92, 0.065, 0.45, 0x263845);
  box(0, 0.352, 0.228, 1.86, 0.014, 0.01, 0x7cdedd);
  const bench = flush();
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d"),
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "#111b28bd");
  gradient.addColorStop(1, "#111b2800");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new T.CanvasTexture(c);
  function shade(w, d) {
    const m = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.005;
    scene.add(m);
    return m;
  }
  const shadow = shade(3.25, 1.16),
    feet = [shade(0.42, 0.46), shade(0.42, 0.46)],
    body = shade(1.08, 0.69);
  const deck = new T.Mesh(
    new T.PlaneGeometry(2000, 2000),
    new T.MeshBasicMaterial({ color: 0xc5d2d4, fog: false }),
  );
  deck.rotation.x = -Math.PI / 2;
  scene.add(deck);
  return (p, crowd, camera) => {
    rail.visible = !crowd && camera.position.z < 1.96;
    for (const m of [env, bench, shadow, ...feet, body]) m.visible = !crowd;
    deck.visible = crowd;
    scene.fog.density = crowd ? 0 : 0.014;
    body.position.set(p.hip.x - 0.12, 0.004, p.hip.z - 0.09);
    feet.forEach((m, i) => {
      const v = p.lines[8 + 10 * i];
      m.position.set(v.x, 0.007, v.z);
      m.material.opacity = 1 - 6 * (v.y - 0.079);
    });
  };
}
