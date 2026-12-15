import type { FujiLighting } from './fujiLighting.ts';
import * as T from 'three';
import { dark, futureLight, trim } from './cityRig.ts';
import type { Spot, Walk } from './occupants.ts';

// Local heights are relative to the equator. Keep every part in the shared world-space bake.
export function theatre(root: T.Group, centre: T.Vector3, radius: number, silver: T.Material, lights: FujiLighting, refined = false) {
  const spots: Spot[] = [], walks: Walk[] = [];
  const tau = 2 * Math.PI;
  const latitude = (h: number) => Math.acos(h / radius);
  const width = (h: number) => Math.sqrt(radius ** 2 - h ** 2);
  const world = (x: number, y: number, z: number) => centre.clone().add(new T.Vector3(x, y, z));
  function add(name: string, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) {
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.copy(world(x, y, z));
    root.add(mesh);
    return mesh;
  }
  function ring(name: string, h: number, inner: number, outer: number, depth: number, mat: T.Material) {
    const profile = [[inner, -1], [outer, -1], [outer, 1], [inner, 1], [inner, -1]];
    const path = profile.map(([r, sign]) => new T.Vector2(r, sign * depth / 2));
    return add(name, new T.LatheGeometry(path, 96), mat, 0, h);
  }
  function box(name: string, at: T.Vector3, size: [number, number, number], mat: T.Material, yaw = 0) {
    const obj = add(name, new T.BoxGeometry(...size), mat, at.x, at.y, at.z);
    obj.rotation.y = yaw;
    return obj;
  }
  const glass = lights.equator;
  const alloy = lights.shell;
  const step = tau / 24;
  // Reserve a 3 m clear throat inside the bottom collar.
  const bottom = -Math.sqrt(radius ** 2 - 3.2 ** 2);
  function skin(name: string, r: number, top: number, base: number, mat: T.Material,
                start = 0, span = tau, segments = 96) {
    const a = latitude(top), arc = latitude(base) - a;
    add(name, new T.SphereGeometry(r, segments, Math.ceil(arc * 32), start, span, a, arc), mat);
  }
  skin('sphere', radius, radius, 37, alloy);
  for (const [top, base] of [[37, 31], [31, 21], [21, 9], [-7, -20], [-23, -30], [-30, -35], [-35, bottom]]) {
    skin('sphere lining', radius - 0.9, top, base, dark);
    for (let i = 0; i < 24; i++) {
      const start = i * step;
      if (i === 15 || i === 20) {
        // Return the shell over both edges of the truss, keeping the web exposed.
        const lip = refined ? step * 0.28 : 0;
        const gap = step - 2 * lip;
        if (lip) {
          for (const edge of [start, start + step - lip])
            skin('sphere cheek', radius, top - 0.045, base + 0.045, alloy, edge + 0.002, lip - 0.002, 2);
        }
        for (const edge of [start + lip, start + step - lip - 0.012])
          skin('sphere rib', radius - 0.08, top, base, silver, edge, 0.012, 1);
        const n = Math.ceil((latitude(base) - latitude(top)) * 8);
        for (let j = 0; j < n; j++) {
          const joint = (k: number) => {
            const phi = start + lip + (k % 2 ? 0.94 : 0.06) * gap;
            const t = T.MathUtils.lerp(latitude(top), latitude(base), (k + 0.5) / n);
            return new T.Vector3(-Math.cos(phi) * Math.sin(t), Math.cos(t), Math.sin(phi) * Math.sin(t))
              .multiplyScalar(radius - 0.26);
          };
          if (j) add('sphere rib', new T.TubeGeometry(new T.LineCurve3(joint(j - 1), joint(j)), 1, 0.21, 6), silver);
          const theta = T.MathUtils.lerp(latitude(top), latitude(base), (j + 0.5) / n);
          const h = radius * Math.cos(theta);
          skin('sphere rib', radius - 0.23, Math.min(top, h + 0.29), Math.max(base, h - 0.29), trim, start + lip, gap, refined ? 2 : 4);
        }
        continue;
      }
      // Two overlapping shutters above the equator slide on the outside of
      // the neighbouring plates. Leave the trusses and glazed belt fixed.
      if (refined && base === 9 && (i === 16 || i === 18)) {
        skin('sphere vent', radius + 0.18, top - 0.16, base + 0.05, alloy, start + 0.002, step - 0.004, 4);
        for (let h = 10; h < 21; h += 1.4)
          skin('sphere louvre', radius - 0.5, h + 0.28, h, silver, start, step, 4);
        continue;
      }
      skin('sphere', radius, top - 0.045, base + 0.045, refined || i % 3 ? alloy : silver, start + 0.002, step - 0.004, 4);
    }
  }
  ring('hatch', -radius, 3, 4.2, 0.65, silver);
  for (const [top, base] of [[9, -7], [-20, -23]]) {
    skin('sphere glass', radius - 0.12, top, base, glass);
    for (let i = 0; i < 24; i++)
      skin('sphere frame', radius, top, base, silver, i * step - 0.005, 0.01, 1);
    for (const h of [top, base]) ring('sphere frame', h, width(h) - 1.4, width(h) - 0.1, 0.36, silver);
  }
  // Cut the galleries back from the glazing. Their open centres share one stage.
  for (const [h, inner] of [[-23, 9], [-7, 0.01], [-2.5, 19], [5, 23], [9, 0.01]]) {
    const r = width(h) - 1.15;
    ring('sphere floor', h - 0.32, inner, r, 0.64, lights.balcony);
    if (refined && (h === -2.5 || h === 5)) {
      ring('sphere fascia', h - 0.32, r, r + 0.18, 0.64, lights.oak);
      ring('sphere light', h - 0.53, r + 0.18, r + 0.25, 0.16, lights.strip);
    } else ring('sphere light', h - 0.42, r - 0.3, r + 0.03, 0.22, lights.strip);
    if (inner > 1 && h !== -23) {
      ring('sphere rail', h + 1, inner, inner + 0.09, 0.09, trim);
      for (let i = 0; i < 32; i++) {
        const a = i * tau / 32;
        box('sphere rail', new T.Vector3(inner * Math.sin(a), h + 0.5, inner * Math.cos(a)), [0.1, 1, 0.1], silver);
      }
    }
    if (h === 9) continue;
    walks.push({ crowd: 'public', curve: new T.CatmullRomCurve3(Array.from({length: 17}, (_, i) => {
      const a = (i - 8) * 0.16;
      return world((r - 2) * Math.sin(a), h, -(r - 2) * Math.cos(a));
    })) });
  }
  // Opposed openings connect the lift lobby to the lower concourse.
  ring('sphere floor', -18.8, 0.01, 30, 0.4, silver);
  const wall = [[15,-2],[16,-2],[16,2],[15,2],[15,-2]].map(([r,h]) => new T.Vector2(r,h));
  for (const side of [-1, 1]) {
    const start = side * Math.PI / 2 + 0.18;
    add('sphere core', new T.LatheGeometry(wall, 48, start, Math.PI - 0.36), dark, 0, -21);
    for (const end of [-1, 1]) {
      box('sphere jamb', new T.Vector3(side * 15.25, -21, end * 2.8), [1.12, 4, 0.2], lights.strip, -side * end * 0.18);
    }
  }
  ring('sphere light', -19.2, 21, 26, 0.18, lights.strip);
  ring('sphere light', 8.5, 26, 32, 0.18, lights.strip);
  ring('sphere light', 4.5, 24, 28, 0.18, lights.strip);
  // A fluted acoustic wall behind the rear seats leaves the bay side open to the view.
  for (let i = -21; i <= 21; i++) {
    const a = i * 0.049;
    const at = (r: number) => new T.Vector3(r * Math.sin(a), 1, r * Math.cos(a));
    box('sphere baffle', at(30), [1.48, 7, 0.36], dark, a);
    box('sphere baffle', at(29.72), [0.31, 7, 0.3], i % 4 ? lights.balcony : lights.strip, a);
  }
  // Stepped circular seating with four clear radial aisles.
  // Each block runs from aisle to aisle. Pairs turn slightly towards
  // one another while keeping the stage in view.
  const blocks = ['><.x..><.xxx..><.x', 'x.><..xx.><..x.><.', '.xxx.><.x..><.xx..', 'xx..><..xxx.x.><..'];
  for (let row = 0; row < 3; row++) {
    const r = 21 + row * 2, y = -2.5 + row * 0.34;
    if (row) ring('sphere tier', y - row * 0.17, r - 1, r + 1, row * 0.34, dark);
    for (let i = 0; i < 80; i++) {
      if (i % 20 < 2) continue;
      const a = (i - 0.5) * tau / 80;
      const point = (d: number, h: number) => new T.Vector3(d * Math.sin(a), h, d * Math.cos(a));
      box('sphere audience', point(r, y + 0.24), [0.93, 0.48, 0.76], dark, a);
      box('sphere audience', point(r + 0.4, y + 0.69), [0.93, 0.8, 0.17], refined ? lights.oak : silver, a);
      const block = blocks[(Math.floor(i / 20) + row) % blocks.length];
      const seat = refined ? block[i % 20 - 2] : (i + row * 3) % 5 < 3 ? 'x' : '.';
      if (seat === '.') continue;
      const turn = seat === '>' ? -0.38 : seat === '<' ? 0.38 : 0;
      spots.push({ at: point(r, y).add(centre), yaw: a + Math.PI + turn, mode: 'audience', crowd: 'public', seated: true });
    }
  }
  // In-the-round broadcast, with a luminous waveform rising behind the presenters.
  add('sphere stage', new T.CylinderGeometry(9, 9, 5.5, 64), refined ? lights.balcony : dark, 0, -4.25);
  ring('sphere stage', -1.63, 8.8, 9.1, 0.25, futureLight);
  if (refined) {
    ring('sphere stage', -2.25, 9, 9.04, 0.78, lights.oak);
    ring('sphere stage', -1.48, 6.3, 6.55, 0.04, lights.strip);
  }
  for (let i = -13; i <= 13; i++) {
    const h = 4 + 1.4 * Math.sin(i * 0.75) + 1.2 * Math.cos(i * 0.36);
    box('sphere stage', new T.Vector3(i * 0.5, -1.5 + h / 2, 4 - i * i * 0.015), [0.34, h, 0.42], futureLight);
  }
  for (const x of [-0.8, 0.8])
    spots.push({ at: world(x, -1.5, -3), yaw: Math.PI, mode: 'talk', crowd: 'staff' });
  if (refined) spots.push({ at: world(0.36, -1.5, -1.65), yaw: Math.PI, mode: 'talk', crowd: 'staff' });
  for (const [h, r, height] of [[-23, 23, 4], [5, 28, 4], [-7, 28, 12]]) {
    for (let i = 0; i < 24; i++) {
      const a = i * tau / 24;
      const post = (d: number) => new T.Vector3(d * Math.sin(a), h + height / 2, d * Math.cos(a));
      box('sphere post', post(r), [0.54, height, 0.65], silver, a);
      box('sphere light', post(r + 0.34), [0.22, height, 0.06], lights.strip, a);
      if ((h === -23 || h === 5) && i % 2 === 0) {
        for (const dx of [-0.65, 0.65])
          spots.push({at: world((r + 2) * Math.sin(a) + dx * Math.cos(a), h, (r + 2) * Math.cos(a) - dx * Math.sin(a)),
            yaw: a, mode: 'talk', crowd: 'public'});
      }
    }
  }
  return { spots, walks };
}
