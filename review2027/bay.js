// Waterfront review set adapted from Resident Studio e068bce4.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function bay(scene) {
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
  flush();
  for (let i = -20; i <= 20; i++) {
    box(i * 2.6, 0.44, 1.96, 0.042, 0.88, 0.046, 0x435966);
  }
  box(0, 0.888, 1.96, 105, 0.048, 0.055, 0x425969);
  box(0, 0.847, 1.96, 105, 0.018, 0.052, 0xb9c8c7);
  flush();
}
