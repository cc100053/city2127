import { stopPosition } from './fujiTransit.ts';
import * as T from 'three';
import { futureLight } from './cityRig.ts';

// One small light map survives the static bake. Two rows follow the tube rails,
// four pixels serve the platforms, and the remaining rows carry the studio feed.
const width = 64, height = 32, first = 4;
export function fujiSignals() {
  const pixels = new Uint8Array(width * height * 4);
  const map = new T.DataTexture(pixels, width, height);
  const material = futureLight.clone();
  material.map = material.emissiveMap = map;
  material.color.setScalar(0.5);
  material.emissive.setScalar(1);
  material.emissiveIntensity = 1.6;

  function address(mesh: T.Mesh, x: number | null, y: number | null) {
    // cityRig boxes share geometry, including their UVs.
    mesh.geometry = mesh.geometry.clone();
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i,
      x === null ? uv.getX(i) : (x + 0.5) / width,
      y === null ? (first + uv.getY(i) * (height - first)) / height : (y + 0.5) / height);
    mesh.material = material;
  }
  function pixel(x: number, y: number, r: number, g: number, b: number) {
    const k = (y * width + x) * 4;
    pixels[k] = r;
    pixels[k + 1] = g;
    pixels[k + 2] = b;
    pixels[k + 3] = 255;
  }
  const lines: { index: number; offset: number; length: number; inset: number }[] = [];
  function line(index: number, offset: number, length: number, inset: number) {
    lines.push({ index, offset, length, inset });
  }
  function illuminate(index: number, clock: number, length: number, inset: number) {
    const position = (stopPosition(clock) * (length + 2 * inset) - inset) / length;
    for (const end of [0, 1]) {
      const t = T.MathUtils.euclideanModulo(clock - 20 * end + 20, 40) - 20;
      const lit = 1 - T.MathUtils.smoothstep(Math.abs(t), 2.5, 6);
      const amber = 1 - T.MathUtils.smoothstep(Math.abs(t), 2.5, 3.5);
      pixel(index * 2 + end, 2, 6 + lit * (24 + 210 * amber),
        14 + lit * (206 - 82 * amber), 20 + lit * (220 - 211 * amber));
    }
    // Project the car onto the shorter glazed span between the two berths.
    for (let x = 0; x < width; x++) {
      const d = Math.abs((x + 0.5) / width - position);
      const glow = 1 - T.MathUtils.smoothstep(d, 0.035, 0.16);
      pixel(x, index, 8 + glow * 68, 17 + glow * 182, 25 + glow * 217);
    }
  }
  let last = -1;
  function broadcast(clock: number) {
    const frame = Math.floor(clock * 24);
    if (frame === last) return;
    last = frame;
    for (const { index, offset, length, inset } of lines) illuminate(index, frame / 24 + offset, length, inset);
    const phase = frame * Math.PI / 48;
    for (let i = -12; i <= 12; i++) {
      const level = 7 + 4 * Math.cos(i * 0.54 - phase) + 3 * Math.sin(i * 0.91 + phase * 2);
      for (let y = first; y < height; y++) {
        const d = Math.abs(y + 0.5 - (height + first) / 2);
        if (d < level) pixel(i + 12, y, 38, 146, 174);
        else if (d < level + 1) pixel(i + 12, y, 189, 131, 56);
        else pixel(i + 12, y, 3, 8, 12);
      }
    }
    map.needsUpdate = true;
  }
  return { address, line, broadcast };
}
export type FujiSignals = ReturnType<typeof fujiSignals>;
