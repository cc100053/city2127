import type { FujiLighting } from './fujiLighting.ts';
import * as T from 'three';
import { arc, box, dark, futureLight, leaf, leafyCrown, paint, stone, trim } from './cityRig.ts';
import type { Spot, Walk } from './occupants.ts';

type XYZ = [number, number, number];
type Deck = (
  name: string,
  at: XYZ,
  width: number,
  depth: number,
  height: number,
  mat: T.Material,
  corner?: number
) => T.Mesh;

const plazaY = 0.4;
// Three storeys of 44 risers link the two existing transfer floors.
export const gardenLevels = Array.from({ length: 4 }, (_, i) => ({
  y: 48.4 + (i * 22) / 3,
  front: 19 + i * 8,
}));

// In match view the studio (east) is on screen left.
// Keep the two train gates at their original elevations.
const gardenFronts = [12, 22, 32, 43];
const studioHead = 27.7, gardenHead = 11.1;

/** Shared by the main slabs and the public paths along their bay edges. */
export function terraceFront(east: boolean, level: number, podium: boolean) {
  if (level >= 100) return east ? 26 : 46;
  if (east) return podium ? 11 + 13 * ((level - 25) / 22) : 26;
  if (level === 25) return podium ? 23 : 32;
  const index = level === 47 ? 0 : 3;
  return podium ? gardenFronts[index] : gardenLevels[index].front;
}

export function publicGardens(
  root: T.Group,
  west: number,
  east: number,
  centre: number,
  deck: Deck,
  silver: T.Material,
  recess: T.Material,
  lights: FujiLighting,
  podium = false,
) {
  const spots: Spot[] = [],
    walks: Walk[] = [];
  const wood = paint('#b17c52'),
    pine = paint('#3f7151'),
    amber = paint('#da7736');
  const glass = lights.railing;
  const foliage = leafyCrown(1),
    shrub = leafyCrown(0);
  // Keep small parts together for the unbatched clearance probes. The city
  // bakes them into the same material batches as the rest of the building.
  function zone(name: string) {
    const g = new T.Group();
    g.name = name;
    root.add(g);
    return g;
  }
  let group: T.Group;
  function part(name: string, size: XYZ, at: XYZ, mat: T.Material) {
    const mesh = box(group, size, at, mat, 0);
    mesh.name = name;
    return mesh;
  }
  function disc(name: string, x: number, y: number, z: number, r: number, h: number, mat: T.Material) {
    const mesh = new T.Mesh(new T.CylinderGeometry(r, r, h, r > 4 ? 80 : podium ? 12 : 16), mat);
    mesh.name = name;
    mesh.position.set(x, y + h / 2, z);
    group.add(mesh);
  }
  function beam(name: string, a: XYZ, b: XYZ, width: number, height: number, mat: T.Material) {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b);
    const mid = from.clone().lerp(to, 0.5);
    const bar = part(name, [from.distanceTo(to), height, width], mid.toArray(), mat);
    bar.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), to.sub(from).normalize());
    return bar;
  }
  // Glass skirts and silver caps follow the slope and terminate on the
  // same points at every landing. Vertical sides keep the joins closed.
  function guard(a: XYZ, b: XYZ) {
    const [x, y, z] = a,
      [u, v, w] = b;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute([x, y, z, u, v, w, u, v + 1.2, w, x, y + 1.2, z], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    const pane = new T.Mesh(geo, glass);
    pane.name = 'balustrade';
    group.add(pane);
    beam('rail cap', [x, y + 1.2, z], [u, v + 1.2, w], 0.095, 0.095, lights.balcony);
    beam('shoe', a, b, 0.12, y === v ? 0.15 : 0.33, silver);
  }
  function hedge(x: number, y: number, z: number, len: number, alongZ = false) {
    part('trough', alongZ ? [1.15, 0.54, len] : [len, 0.54, 1.15], [x, y + 0.27, z], stone);
    const count = Math.ceil(len / 0.69);
    for (let i = 0; i < count; i++) {
      const d = len * ((i + 0.5) / count - 0.5);
      const bush = new T.Mesh(shrub, i % 3 ? pine : leaf);
      bush.name = 'hedge';
      bush.scale.set(0.85, 0.52 + 0.18 * Math.cos(i * 4), 0.8);
      bush.position.set(x + (alongZ ? 0 : d), y + 0.59, z + (alongZ ? d : 0));
      group.add(bush);
    }
  }
  // A branching, lobed version of the model library's facet_tree.
  function tree(x: number, y: number, z: number, h: number, orange = false, outward = 0) {
    disc('pot foot', x, y, z, 1.43, 0.16, trim);
    disc('tree pot', x, y, z, 1.35, 0.6, stone);
    disc('soil', x, y + 0.6, z, 1.21, 0.06, pine);
    const base = y + 0.66;
    beam('trunk', [x, base, z], [x, base + h * 0.74, z], 0.32, 0.32, wood);
    // Pair a tall leader with two lower crowns leaning over the terrace edge.
    // Both stems start in the existing soil, outside the walking and cafe lanes.
    if (podium && outward) {
      for (const side of [-1, 1]) {
        const dx = outward * (side > 0 ? 0.59 : 0.44) * h;
        const dz = side * 0.24 * h;
        const cy = base + h * (side > 0 ? 0.58 : 0.71);
        const fork: XYZ = [x + dx * 0.46, base + h * 0.35, z + dz * 0.4];
        beam('grove stem', [x + 0.7 * outward, base, z + side * 0.42], fork, 0.2, 0.2, wood);
        beam('branch', fork, [x + dx, cy, z + dz], 0.17, 0.17, wood);
        const crown = new T.Mesh(foliage, side > 0 ? pine : leaf);
        crown.name = 'crown';
        crown.position.set(x + dx, cy, z + dz);
        crown.rotation.y = x + z + side;
        crown.scale.set(h * 0.32, h * 0.27, h * 0.31);
        group.add(crown);
      }
    }
    for (let i = 0; i < 6; i++) {
      const angle = x * 3 + z + i * 2.4,
        radius = i === 5 ? 0 : h * (0.19 + 0.04 * Math.sin(i * 3.7));
      const dx = Math.cos(angle) * radius,
        dz = Math.sin(angle) * radius;
      const cy = base + h * (i === 5 ? 0.86 : 0.62 + i * 0.042);
      if (i !== 5) beam('branch', [x, base + h * 0.34, z], [x + dx, cy, z + dz], 0.16, 0.16, wood);
      // The lower lobes sit inside the leaf clusters. Use their lighter mesh.
      const crown = new T.Mesh(podium && i < 3 ? shrub : foliage, orange ? amber : i % 3 ? leaf : pine);
      crown.name = 'crown';
      crown.position.set(x + dx, cy, z + dz);
      crown.scale.set(0.245 * h, 0.22 * h, 0.24 * h);
      crown.rotation.y = angle;
      group.add(crown);
      for (const shift of [-0.7, 0.7]) {
        const tip = new T.Mesh(shrub, orange ? amber : i % 2 ? pine : leaf);
        tip.scale.set(0.16 * h, 0.135 * h, 0.16 * h);
        tip.position.set(
          x + dx + 0.18 * h * Math.cos(angle + shift),
          cy + 0.055 * h,
          z + dz + 0.18 * h * Math.sin(angle + shift)
        );
        tip.rotation.y = angle + shift;
        tip.name = 'leaf cluster';
        group.add(tip);
      }
    }
  }
  function walk(x: number, y: number, z: number, end: number) {
    walks.push({
      crowd: 'public',
      curve: new T.LineCurve3(new T.Vector3(x, y, z), new T.Vector3(end, y, z)),
      view: Math.PI,
      rest: [2, 6],
    });
  }
  // cafe_set dimensions adapted to the city cast. The seated rig uses floor
  // coordinates and places the hips 48 cm above its origin.
  function cafe(x: number, y: number, z: number, trio = false) {
    disc('table foot', x, y, z, 0.3, 0.06, dark);
    disc('table stem', x, y + 0.06, z, 0.085, 0.69, silver);
    disc('table', x, y + 0.75, z, 0.53, 0.08, wood);
    if (y === plazaY) {
      // Radial canvas panels shade the four waterfront tables.
      disc('parasol pole', x, y + 0.83, z, 0.044, 2.17, silver);
      for (let i = 0; i < 10; i++) {
        const panel = new T.Mesh(
          new T.CylinderGeometry(0.035, 1.76, 0.5, 2, 1, true, (i * Math.PI) / 5, Math.PI / 5),
          i % 2 ? stone : trim
        );
        panel.name = 'parasol';
        panel.position.set(x, y + 2.75, z);
        group.add(panel);
      }
      disc('parasol cap', x, y + 2.99, z, 0.095, 0.09, wood);
    }
    for (const s of [-1, 1]) {
      const cx = x + s * 0.92;
      disc('cup', x + s * 0.27, y + 0.83, z + s * 0.12, 0.07, 0.12, trim);
      part('chair base', [0.36, 0.4, 0.42], [cx, y + 0.2, z], silver);
      part('seat', [0.52, 0.08, 0.58], [cx, y + 0.44, z], wood);
      part('backrest', [0.08, 0.48, 0.58], [cx + s * 0.25, y + 0.69, z], wood);
      spots.push({ at: new T.Vector3(cx, y, z), yaw: (-s * Math.PI) / 2, crowd: 'public', mode: 'talk', seated: true });
    }
    if (trio) {
      disc('cup', x, y + 0.83, z + 0.31, 0.07, 0.12, trim);
      part('chair base', [0.42, 0.4, 0.36], [x, y + 0.2, z + 0.92], silver);
      part('seat', [0.58, 0.08, 0.52], [x, y + 0.44, z + 0.92], wood);
      part('backrest', [0.58, 0.48, 0.08], [x, y + 0.69, z + 1.17], wood);
      spots.push({ at: new T.Vector3(x, y, z + 0.92), yaw: Math.PI, crowd: 'public', mode: 'talk', seated: true });
    }
  }

  // A stair sits outside the upper floor. Its head turns 90 degrees
  // through a gap in that floor's glass. Both flat returns are full width.
  function stair(y: number, front: number, dir: number, studio = false) {
    // Eight short runs bridge a full 22 m storey on the studio wing.
    const runs = studio ? [17, 16, 17, 16, 17, 16, 17, 16] : [15, 14, 15];
    const tread = studio ? 0.3 : 0.35;
    const at = (d: number) => (studio ? east : west) + dir * d;
    const head = studio ? -studioHead : -gardenHead;
    const z = front - 1.8;
    // Extend the head over the rounded deck bevel to meet its flat surface.
    part('upper landing', [3.2, 0.55, 4.02], [at(head), y - 0.275, z + 0.21], trim);
    guard([at(head - 1.6), y, front], [at(head - 1.6), y, front - 3.6]);
    guard([at(head - 1.6), y, front - 3.6], [at(head + 1.6), y, front - 3.6]);
    let d = head + 1.6,
      level = y;
    for (const [i, count] of runs.entries()) {
      const last = i === runs.length - 1;
      const end = d + count * tread,
        low = level - count / 6;
      // The last riser lands directly on the next floor, with no coplanar tread.
      for (let j = 0; j < count - (last ? 1 : 0); j++) {
        const step = level - (j + 1) / 6;
        part('tread', [tread, 0.32, 3.6], [at(d + (j + 0.5) * tread), step - 0.16, z], stone);
        if (j % 3 === 0) part('step light', [0.035, 0.035, 3.25], [at(d + (j + 1) * tread), step - 0.05, z], lights.strip);
      }
      beam('stringer', [at(d), level - 0.55, z], [at(end), low - 0.55, z], 3.6, 0.64, trim);
      for (const side of [front - 3.6, front]) guard([at(d), level, side], [at(end), low, side]);
      if (podium) {
        // A white outside cheek carries the tread lights across the glass facade.
        beam('stair cheek', [at(d), level - 0.28, front - 3.6], [at(end), low - 0.28, front - 3.6], 0.3, 0.86, trim);
      }
      level = low;
      d = end;
      if (!last) {
        part('rest landing', [1.8, 0.71, 3.6], [at(d + 0.9), level - 0.355, z], trim);
        // Keep the inner 2.4 m clear for people passing the bay-side pairs.
        if (studio && (i === 1 || i === 5 || (dir < 0 && i === 3))) {
          for (const s of [-1, 1])
            spots.push({ at: new T.Vector3(at(d + 0.9 + s * 0.48), level, front - 2.95 + s * 0.12),
              yaw: Math.PI, crowd: 'public', mode: 'talk' });
        }
        if (!studio) spots.push({ at: new T.Vector3(at(d + 0.9), level, front - 3), yaw: Math.PI, crowd: 'public', mode: 'talk' });
        for (const side of [front - 3.6, front]) guard([at(d), level, side], [at(d + 1.8), level, side]);
        d += 1.8;
      }
    }
  }
  // Inset polygon around a rounded slab. Follow the quadratic returns of
  // verticalStudy.deck rather than putting square rails beyond the corners.
  function edge(cx: number, y: number, front: number, back: number, half: number, r: number, dir = 0, rearGap = 0, stairHead = 0) {
    const l = cx - half + 0.48,
      right = cx + half - 0.48,
      f = front + 0.48,
      b = back - 0.48;
    if (dir) {
      guard([l + r, y, f], [stairHead - 1.6, y, f]);
      guard([stairHead + 1.6, y, f], [right - r, y, f]);
      for (const dx of [-1.6, 1.6]) guard([stairHead + dx, y, f], [stairHead + dx, y, front]);
    } else guard([l + r, y, f], [right - r, y, f]);
    if (!rearGap) guard([l + r, y, b], [right - r, y, b]);
    for (const s of [-1, 1]) {
      const x = s < 0 ? l : right;
      if (rearGap) guard([x - s * r, y, b], [west + s * rearGap, y, b]);
      // Side gates terminate at the two tube platforms.
      const gate = rearGap && s === 1 && y === gardenLevels[1].y ? 35.5
        : cx > centre && s === -1 && y === gardenLevels[0].y ? 46.5 : 0;
      if (gate) {
        guard([x, y, f + r], [x, y, gate - 1.4]);
        guard([x, y, gate + 1.4], [x, y, b - r]);
      } else guard([x, y, f + r], [x, y, b - r]);
      for (const t of [-1, 1]) {
        const z = t < 0 ? f : b;
        const point = (u: number): XYZ => [x - s * r * (1 - u) ** 2, y, z - t * r * u * u];
        for (let i = 0; i < 8; i++) guard(point(i / 8), point((i + 1) / 8));
      }
    }
  }
  // Glazed rooms wrap a recessed service core. Keep a real aisle behind
  // the front panes and turn the furniture and windows around both ends.
  type Use = 'news' | 'cafe' | 'exhibit' | 'departures';
  function pavilion(x: number, floor: number, front: number, width: number, depth: number, height: number, use: Use, doorOffset = 0, capped = false) {
    group = zone('pavilion');
    const mid = front + depth / 2, half = width / 2, y = floor + height / 2;
    const lining = use === 'news' ? lights.studio : lights.shop;
    const rear = front + Math.min(8, depth * 0.6);
    // Outboard fork centres are at x=95 and x=-51. Offset the entrance
    // to one side of the fork wherever the public aisle passes its foot.
    const door = x + doorOffset;
    // The 4 m opening faces the promenade. A projecting visor shades the door.
    // The two upper rooms already have a continuous cap slab.
    if (!capped) deck('pavilion roof', [x, floor + height + 0.36, mid], width + 3, depth + 3, 0.72, trim, 4);
    part('door canopy', [8, 0.35, 3.6], [door, floor + 3.6, front - 1.5], lights.oak);
    part('door light', [7.6, 0.1, 0.25], [door, floor + 3.4, front - 3], lights.strip);
    part('clerestory', [4, height - 3.7, 0.14], [door, y + 1.85, front], glass);
    part('room lining', [width - 10, height, 0.4], [x, y, rear], lining);
    part('room back', [width, height, 0.3], [x, y, front + depth - 0.15], recess);
    part('room cove', [width, 0.22, 0.5], [x, floor + height - 0.18, front + 1.5], lights.strip);
    for (const side of [-1, 1]) {
      const end = x + side * half, jamb = door + side * 2;
      const bay = Math.abs(end - jamb), cx = (jamb + end) / 2;
      part('room glass', [bay, height, 0.12], [cx, y, front], glass);
      part('room return', [0.12, height, depth], [end, y, mid], glass);
      part('room pier', [0.56, height, 0.6], [jamb, y, front], stone);
      const panes = Math.ceil(bay / 5);
      for (let i = 1; i <= panes; i++)
        part('room mullion', [0.18, height, 0.25], [jamb + side * i * bay / panes, y, front], silver);
      // A gallery overlooks the double-height exhibits and control desks.
      // Its projecting sunshade continues along the return above the benches.
      if (height > 8) {
        const level = floor + height * 0.58;
        part('gallery balcony', [bay, 0.38, 4], [cx, level, front + 5.4], lights.balcony);
        part('gallery screen', [bay, 1.3, 0.12], [cx, level + 0.8, front + 3.45], glass);
        part('gallery handrail', [bay, 0.11, 0.14], [cx, level + 1.45, front + 3.45], silver);
        part('solar fin', [bay + 0.7, 0.3, 1.4], [cx + side * 0.35, level, front], trim);
        part('solar return', [1.4, 0.3, depth], [end, level, mid], trim);
        part('return cove', [0.4, 0.24, depth], [end - side * 0.15, level - 0.24, mid], lights.strip);
      }
      if (use === 'news') {
        // The live feed runs around the side where the street sees the studio.
        part('side monitor', [0.22, 3.8, 9], [end - side, floor + 2.7, mid], dark);
        for (let i = -5; i <= 5; i++)
          part('audio meter', [0.15, 0.7 + 2.4 * Math.cos(i * 0.85) ** 2, 0.4],
            [end - side * 0.81, floor + 2.7, mid + i * 0.73], futureLight);
      }
      const count = Math.ceil(depth / 5);
      for (let i = 1; i <= count; i++) {
        const z = front + depth * (i - 0.5) / count;
        part('return mullion', [0.25, height, 0.2], [end, y, z + depth / count / 2], silver);
        if (z > rear) {
          part('return lining', [0.35, height, depth / count], [end - side * 3, y, z], i % 3 ? lining : recess);
          if (i % 2 && (use !== 'news' || Math.abs(z - mid) > 5)) {
            part('acoustic fin', [1.6, height, 0.45], [end - side * 0.4, y, z], lights.oak);
          }
          part('window bench', [1.4, 0.6, 3.2], [end - side * 2, floor + 0.3, z], lights.oak);
        }
      }
      // Large readable silhouettes behind the glass, with the smaller details
      // kept close to the windows for the two oblique views.
      if (use === 'exhibit') {
        for (const d of bay < 11 ? [0] : [-0.24, 0.24]) {
          const u = cx + d * bay;
          // The west transfer fork rises through the inside end of this bay.
          if (floor === 101.4 && Math.abs(u + 51) < 5) continue;
          part('exhibit plinth', [3, 0.8, 2.4], [u, floor + 0.4, front + 3], stone);
          const hoop = new T.Mesh(new T.TorusGeometry(1.5, 0.24, 5, 18), d < 0 ? lights.strip : futureLight);
          hoop.name = 'signal sculpture';
          hoop.position.set(u, floor + 2.54, front + 3);
          hoop.rotation.y = side * 0.46;
          group.add(hoop);
        }
      } else if (use === 'departures') {
        part('departure board', [bay * 0.8, 3.6, 0.4], [cx, floor + 3.8, rear - 0.5], dark);
        for (let row = 0; row < 3; row++) {
          part('departure line', [bay * (0.61 - row * 0.08), 0.34, 0.1],
            [cx, floor + 4.8 - row, rear - 0.75], row === 1 ? lights.strip : futureLight);
          const z = front + 1.5 + row * 1.6;
          part('waiting bench', [bay * 0.65, 0.48, 0.68], [cx, floor + 0.24, z], lights.oak);
          if (row !== 1) {
            const offset = (row ? 1 : -1) * bay * 0.14;
            for (const dx of [-0.56, 0.56])
              spots.push({ at: new T.Vector3(cx + offset + dx, floor, z - 0.06), yaw: Math.PI,
                crowd: 'public', mode: 'talk', seated: true });
          }
          part('waiting back', [bay * 0.65, 0.7, 0.15], [cx, floor + 0.75, z + 0.3], lights.balcony);
        }
      } else {
        const desk = bay * 0.72;
        const counter = use === 'cafe' ? 0.8 : 1.1;
        const top = floor + counter + 0.16;
        part('service counter', [desk, counter, 1.6], [cx, floor + counter / 2, front + 3.5], lights.oak);
        part('worktop', [desk + 0.4, 0.16, 2], [cx, top - 0.08, front + 3.5], trim);
        if (use === 'cafe') {
          if (bay > 10) {
            if (floor === 48.4 && side > 0)
              spots.push({ at: new T.Vector3(cx - 2.4, floor, front + 4.9), yaw: Math.PI, crowd: 'staff', mode: 'talk' });
            part('espresso machine', [1.8, 0.95, 0.95], [cx, top + 0.475, front + 3.6], recess);
            part('espresso rail', [1.9, 0.12, 1], [cx, top + 0.95, front + 3.6], silver);
            for (const s of [-1, 1]) {
              disc('coffee cup', cx + s * 1.3, top, front + 3, 0.14, 0.24, trim);
              part('menu panel', [1.8, 1, 0.15], [cx + s * 1.6, floor + 2.45, rear - 0.36], dark);
            }
          }
          for (const h of [1.8, 3.1, 4.4])
            part('coffee shelf', [desk, 0.24, 1], [cx, floor + h, rear - 0.65], lights.strip);
          for (const d of [-1, 0, 1]) {
            const u = cx + d * desk * 0.35;
            part('pendant cord', [0.08, height - 3.5, 0.08], [u, y + 1.75, front + 3], dark);
            disc('pendant shade', u, floor + 3, front + 3, 0.7, 0.5, lights.strip);
          }
        } else {
          const screenY = floor + Math.min(3.5, height * 0.38);
          part('monitor bank', [desk, 3.3, 0.26], [cx, screenY, rear - 0.4], dark);
          for (let i = -2; i <= 2; i++) {
            const u = cx + i * desk / 5;
            part('broadcast feed', [desk * 0.18, 2.7, 0.1], [u, screenY, rear - 0.58],
              i === side ? lights.strip : i % 2 ? lights.studio : futureLight);
          }
          for (const d of [-1, 1]) {
            const u = cx + d * desk / 4;
            part('console', [2.1, 1, 0.3], [u, floor + 1.76, front + 3.6], recess);
            part('console display', [1.85, 0.7, 0.06], [u, floor + 1.78, front + 3.43], lights.studio);
            if (floor === 70.4 && x === east && side < 0) {
              part('control pad', [1.2, 0.06, 0.48], [u, top + 0.03, front + 2.9], dark);
              spots.push({ at: new T.Vector3(u, floor, front + 2.1), yaw: 0, crowd: 'staff', mode: 'desk' });
              if (d < 0) {
                // A producer and editor confer beside the live console.
                for (const dx of [1.1, 2.35])
                  spots.push({ at: new T.Vector3(u + dx, floor, front + 1.65), yaw: 0, crowd: 'staff', mode: 'talk' });
              }
            }
          }
        }
      }
    }
  }

  // Stacked window bays, set back behind the promenade.
  function arcade(x: number, y: number, z: number, bays: number, storeys: number) {
    const width = bays * 4;
    for (let j = 0; j < storeys; j++) {
      const floor = y + j * 5.5;
      part('shop glass', [width, 5.5, 0.1], [x, floor + 2.75, z], glass);
      part('lintel band', [width + 0.6, 0.36, 2.4], [x, floor + 5.32, z + 0.65], trim);
      part('ceiling strip', [width, 0.09, 0.17], [x, floor + 5.1, z + 0.5], lights.strip);
      for (let k = 0; k <= bays; k++) {
        const u = x - width / 2 + k * 4;
        part('mullion', [0.14, 5.25, 0.26], [u, floor + 2.625, z], silver);
        if (k === bays) break;
        part('shop lining', [4, 5.5, 0.15], [u + 2, floor + 2.75, z + 1.8], (j * 3 + k * 2) % 5 < 3 ? lights.shop : recess);
        part('shelf', [3.3, 0.18, 1.1], [u + 2, floor + 1, z + 1.2], trim);
        part('window exhibit', [1.65, 1.25, 0.35], [u + 2, floor + 1.69, z + 1.25], (k + j) % 4 ? dark : lights.strip);
      }
    }
    for (const side of [-1, 1])
      part('return', [0.22, 5.5 * storeys, 2], [x + (side * width) / 2, y + 2.75 * storeys, z + 1], stone);
  }
  for (const [i, { y, front: original }] of gardenLevels.entries()) {
    const front = podium ? gardenFronts[i] : original;
    group = zone('garden');
    const intermediate = i === 1 || i === 2;
    const back = intermediate ? 54 : 108;
    // Keep the inboard train gate, cafe wall and stair mouths fixed.
    const inset = podium && intermediate ? (i === 1 ? 4 : -4) : 0;
    const axis = west + inset / 2;
    if (intermediate) {
      deck('garden floor', [axis, y - 0.56, (front + back) / 2], 51 - Math.abs(inset), back - front, 1.12, trim, 6);
      deck('garden soffit', [axis, y - 1.28, (front + back) / 2], 50 - Math.abs(inset), back - front - 1, 0.48, recess, 6);
    }
    const dir = i === 0 ? 0 : i % 2 ? 1 : -1;
    edge(axis, y, front, back, 25.5 - Math.abs(inset) / 2, 6, dir, intermediate ? 14 : 0, west - dir * gardenHead);
    if (dir) stair(y, front, dir);
    hedge(west, y, front + 1.25, 15);
    // The upper transfer deck has a deeper fascia than the two middle slabs.
    const clearance = 22 / 3 - (i === 2 ? 4.45 : 1.52);

    for (const s of [-1, 1]) {
      const shift = s * inset < 0 ? inset : 0;
      const outer = west + shift;
      const x = outer + s * 18;
      if (i !== 2) tree(outer + s * 21.5, y, front + (podium ? 9 : 12.5), podium ? 5.3 : 4.3);
      if (podium && i < 3 && !shift) {
        hedge(west + s * 16.5, y, front + 8, 5);
        tree(west + s * 14.5, y, front + 5, 4.7);
      }
      if (!intermediate) {
        hedge(west + s * 23.8, y, front + 30, 21, true);
        tree(west + s * 20, y, front + 18, i === 0 ? 4.3 : 5.8);
        tree(west + s * 21, y, front + 39, 5.1);
      }
      tree(outer + s * 21, y, front + 5, 4.3 + 0.4 * Math.cos(3 * i + s), (i === 1 && s === 1) || (i === 2 && s === -1), s);
      hedge((west + outer) / 2 + s * 17, y, front + 1.1, 6 - Math.abs(shift));
      if (i !== 1 || s !== 1) hedge(outer + s * 24, y, front + 10, 7, true);
      else hedge(west + s * 24, y, front + (podium ? 18 : 14), 5, true);
      cafe(x, y, front + 4.7, podium && s === -dir);
      if (i < 3) {
        const columnZ = front + (podium ? 14 : 11.5);
        part('column', [0.75, clearance + 0.1, 0.75], [west + s * 15, y + (clearance + 0.1) / 2, columnZ], stone);
        beam(
          'branch support',
          [west + s * 15, y + clearance * 0.5, columnZ],
          [west + s * 19, y + clearance, columnZ],
          0.7,
          0.85,
          stone
        );
      }
    }
    walk(west - 13, y, front + 2.6, west + 13);
    if (i < 3) {
      // Recess the shopfront beneath the next deck, behind the stair.
      const z = podium ? gardenFronts[i + 1] + 1 : front + 10;
      const h = clearance;
      for (const s of [-1, 1]) part('cafe end', [0.25, h, 4], [west + s * 13.95, y + h / 2, z + 2], stone);
      part('cafe rear', [28, h, 0.45], [west, y + h / 2, z + 4], lights.shop);
      part('cafe glass', [28, h, 0.11], [west, y + h / 2, z], glass);
      part('cafe counter', [25, 1, 1.1], [west, y + 0.5, z + 2.5], wood);
      part('counter light', [25, 0.1, 1.15], [west, y + 1, z + 2.5], lights.strip);
      for (let j = -4; j <= 4; j++) {
        part('shop mullion', [0.12, h, 0.2], [west + j * 3.5, y + h / 2, z], silver);
        part('menu', [2.1, 1.15, 0.1], [west + j * 3, y + Math.min(2.8, h - 0.72), z + 3.7], dark);
        const drop = i === 2 ? 0.52 : 2;
        part('pendant', [0.1, drop, 0.1], [west + j * 3, y + h - drop / 2, z + 1.5], silver);
        disc('lamp', west + j * 3, y + h - drop - 0.2, z + 1.5, 0.38, 0.25, lights.strip);
      }
    }
  }
  if (podium) {
    pavilion(west, gardenLevels[3].y, 49, 29, 43, 12, 'news', -7.5);
  } else {
    group = zone('upper arcade');
    arcade(west, gardenLevels[3].y, gardenLevels[3].front + 3.95, 6, 3);
    // The side elevation is visible from the bay and from the stairs.
    {
      const wall = west - 15;
      for (let j = 0; j < 3; j++) {
        const y = gardenLevels[3].y + j * 5.5;
        part('side glazing', [0.14, 5.4, 24], [wall - 0.09, y + 2.7, 65], glass);
        part('side ledge', [0.65, 0.36, 25], [wall - 0.16, y + 5.32, 65], trim);
        for (let i = 0; i <= 6; i++) part('side mullion', [0.24, 5.3, 0.14], [wall - 0.16, y + 2.65, 53 + i * 4], silver);
      }
    }
  }
  // Lower terraces and the studio wing carry the same planted edge.
  for (const [x, level, half] of [[west, 25, 25.5], ...[25, 47, 69].map((h) => [east, h, 36.5])]) {
    const front = terraceFront(x === east, level, podium);
    const y = level + 1.4;
    if (podium) {
      if (x === west) pavilion(x, y, 45, 31, 49, 11, 'cafe', -7.5);
      else if (level === 25) pavilion(x, y, 40, 51, 48, 11, 'exhibit', 8);
      else if (level === 47) pavilion(x + 4, y, 39, 45, 43, 9, 'cafe', 8);
      else pavilion(x, y, 49, 52, 40, 14, 'news', 8);
    } else {
      group = zone('arcade');
      arcade(x, y, front + 14.3, x === west ? 6 : 11, 2);
    }
    group = zone('promenade');
    const extension = podium && x === east ? (level === 47 ? 14 : 7.7) : 0;
    // Keep the inner gate aligned to the train while following the extended lip.
    const dir = extension && level > 25 ? (level === 47 ? 1 : -1) : 0;
    edge(x + extension / 2, y, front, x === west ? 108 : 104, half + extension / 2,
      extension ? 6 : 10, dir, 0, x - dir * studioHead);
    if (dir) stair(y, front, dir, true);
    if (extension) {
      const end = x + half + extension - 4;
      hedge(end + 1.6, y, (front + 101) / 2, 65 - front, true);
      tree(end, y, front + 12, 6.5, level === 47);
      hedge(end - 2, y, front + 3, 7);
      tree(end - 3, y, front + 6, level === 69 ? 6 : 8);
      tree(end - 6, y, front + 10, 5.5);
      // Wrap the grove around the exposed outer edge of the studio.
      tree(end - 3, y, 71, 6.5);
      tree(end - 2, y, 80, 5.5, level === 25);
    }
    hedge(x, y, front + 1.35, x === west ? 0.8 : 19);
    for (const s of [-1, 1]) {
      if (podium && x === west) {
        tree(x + s * 12, y, front + 6, 7);
        hedge(x + s * 14, y, front + 9, 8);
      }
      hedge(x + s * (half - 18), y, front + 1.4, extension ? 12 : 14);
      tree(x + s * (half - (extension ? 6 : 8)), y, front + 6, 5.6, s === 1 && level === 47, s);
      tree(x + s * (half - 5), y, front + 15, 4.5);
      if (x === east && s === -1 && level === 47) hedge(x + s * (half - 1.5), y, front + 15, 7, true);
      else hedge(x + s * (half - 1.5), y, front + 18, 13, true);
      cafe(x + s * 7, y, front + 7, extension > 0 && s === 1);
      tree(x + s * (half - 5), y, front + 27, 5.4);
      hedge(x + s * (half - 1.5), y, front + 33, extension && level === 47 && s < 0 ? 10 : 15, true);
      if (x === east) {
        tree(x + s * 14, y, front + 7, 5);
        cafe(x + s * 19, y, front + 7);
      }
    }
    walk(x - half + 11, y, front + 4, x + half - 11);
  }

  if (podium) {
    // Open-air seating faces the bay. Leave the air taxi's approach and
    // the two transfer corridors clear, with a continuous path to each door.
    function steps(x: number, y: number, z: number, rows: number) {
      for (let i = 0; i < rows; i++) {
        const h = (i + 1) * 0.55;
        part('viewing tier', [17, h, 1.5], [x, y + h / 2, z + i * 1.5], stone);
        for (const s of [-1, 1])
          part('tier bench', [6.8, 0.14, 0.8], [x + s * 4.7, y + h + 0.07, z + i * 1.5 - 0.2], lights.oak);
      }
    }
    // At the counter and the signal sculpture, leave the centre aisle open.
    for (const s of [-1, 1]) {
      spots.push({ at: new T.Vector3(110.35 + s * 0.72, 48.4, 40.8 + s * 0.24), yaw: -s * 0.8, crowd: 'public', mode: 'talk' });
      spots.push({ at: new T.Vector3(-41 + s * 0.8, 101.4, 56.1), yaw: 0, crowd: 'public', mode: 'talk' });
    }
    // Low podium roofs, below the first fork.
    for (const [x, width] of [[-46, 56], [99, 86]]) {
      pavilion(x, 11, 33, width - 22, 29, 7.8, x < 0 ? 'exhibit' : 'cafe', x < 0 ? -7.5 : 8);
      group = zone('podium terrace');
      // The plaza stairs arrive on the inboard corner.
      const outer = x + Math.sign(x) * (width / 2 - 1);
      guard([outer, 11, 35], [outer, 11, 85]);
      guard([x - width / 2 + 12, 11, 24], [x + width / 2 - 12, 11, 24]);
      for (const s of [-1, 1]) {
        tree(x + s * (width / 2 - 9), 11, 30, 6.4, s < 0);
        if (s === Math.sign(x)) hedge(x + s * (width / 2 - 14), 11, 25, 10);
      }
    }
    pavilion(99, 101.4, 42, 53, 36, 9.5, 'departures', 8);
    group = zone('departure terrace');
    // Break the front rail either side of the apron.
    guard([67, 101.4, 26.6], [79, 101.4, 26.6]);
    guard([113, 101.4, 26.6], [133, 101.4, 26.6]);
    guard([135, 101.4, 28], [135, 101.4, 94]);
    steps(122, 101.4, 30, 6);
    tree(74, 101.4, 32, 6.8);
    tree(132, 101.4, 40, 6.5);
    tree(131, 101.4, 56, 7);
    hedge(133, 101.4, 73, 24, true);
    // Public seating on the apron side, away from the taxi envelope.
    cafe(117, 101.4, 39.5);
    cafe(124, 101.4, 39.5);
    pavilion(-52, 101.4, 55, 34, 34, 8, 'exhibit', -7.5);
    group = zone('lookout');
    guard([-74, 101.4, 56], [-74, 101.4, 102]);
    guard([-65, 101.4, 46.6], [-40, 101.4, 46.6]);
    steps(-57, 101.4, 48, 3);
    tree(-69, 101.4, 54, 6);
    cafe(-44, 101.4, 52);
    hedge(-72, 101.4, 72, 19, true);
    // Under the projecting studios the floor-to-soffit clearance is 9 m.
    pavilion(111, 120.4, 34, 40, 44, 7.5, 'news');
    pavilion(-58, 120.4, 54, 22, 36, 7.3, 'cafe');
    group = zone('studio terraces');
    edge(east + 3.85, 120.4, 26, 104, 40.35, 10);
    for (const x of [79, 127]) tree(x, 120.4, 30, 5.5);
    group = zone('forum terrace');
    edge(west - 0.825, 120.4, 46, 112, 23.825, 10);
    tree(-66, 120.4, 51, 5);
    // A compact edit suite occupies the short return above the forum.
    pavilion(-45, 175.15, 49, 20, 19, 7.2, 'news');
    // Stagger the upper two newsroom fronts to expose a planted balcony.
    pavilion(east, 166.7, 38, 63, 54, 8.25, 'news', 8, true);
    pavilion(east, 176.45, 46, 50, 41, 8.5, 'cafe', 8, true);
    group = zone('roof garden');
    edge(east, 176.45, 37, 95, 36.5, 7);
    for (const s of [-1, 1]) {
      tree(east + s * 28, 176.45, 43, 5.4);
      hedge(east + s * 19, 176.45, 39, 12);
      cafe(east + s * 16, 176.45, 42);
    }
  }

  // A low bowl built up around the existing city paving. Four open aisles
  // connect the forum to the waterfront and the two tower entrances.
  group = zone('forum garden');
  const floor = plazaY,
    z = 53;
  if (podium) {
    // The stairs bend towards the two rounded roof corners. Both sides
    // share the same rise even though the east podium is farther away.
    for (const side of [-1, 1]) {
      const reach = side < 0 ? 31.5 : 41.5;
      const steps = 64;
      const rise = (11 - floor) / steps;
      const rest = 1.6;
      const tread = (reach - 6 - 3 * rest) / steps;
      const point = (run: number, height: number, edge: number): XYZ => [
        centre + side * run, height, 25 + 3 * ((run - 6) / (reach - 6)) ** 4 + edge * 2,
      ];
      let run = 6;
      for (let i = 0; i <= steps; i++) {
        const y = floor + i * rise;
        const landing = i > 0 && i % 16 === 0;
        if (landing) {
          const length = i === steps ? 7.5 : rest;
          const [x, , front] = point(run, y, -1);
          const [u, , back] = point(run + length, y, 1);
          const height = i === steps ? 1.2 : y - floor;
          // Lap the top landing under the end posts on both sides of the stair.
          const lap = i === steps ? 0.12 : 0;
          part('stair landing', [length + lap, height, back - front + lap], [(x + u) / 2, y - height / 2, (front + back) / 2], trim);
          if (i === steps) break;
          for (const edge of [-1, 1]) guard(point(run, y, edge), point(run + length, y, edge));
          run += length;
        }
        const [x, , front] = point(run, y, -1);
        const [u, top, back] = point(run + tread, y + rise, 1);
        const mid = (x + u) / 2;
        part('forum stair', [tread, top - floor, back - front], [mid, (top + floor) / 2, (front + back) / 2], stone);
        if (i % 4 === 0) {
          part('stair marker', [tread, 0.08, 0.06], [mid, y + 0.5 * rise, front - 0.02], lights.strip);
          for (const edge of [-1, 1]) guard(point(run, y, edge), point(run + 4 * tread, y + 4 * rise, edge));
        }
        // A stepped clerestory follows the tread profile below the stone stringer.
        if (i >= 12) {
          const h = top - floor - 1.3;
          part('underpass reveal', [tread, h, 0.16], [mid, floor + 0.4 + h / 2, front - 0.06], dark);
          part('underpass pane', [tread - 0.025, h - 0.22, 0.12], [mid, floor + 0.4 + h / 2, front - 0.13], lights.balcony);
          part('underpass light', [tread, 0.14, 0.08], [mid, top - 1, front - 0.2], lights.strip);
        }
        run += tread;
      }
      for (const [offset, h] of [[48, 6], [54, 4.5], [66, 5.2]]) {
        tree(centre + side * offset, 11, 27, h, offset === 54);
      }
      hedge(centre + side * 56, 11, 24.5, 20);
    }
  }
  // Approach from the bay. The centre path comes up flush with the
  // plinth; two flanking steps follow the same edge at either side.
  const ramp = new T.Shape().moveTo(16, 0).lineTo(22, 0).lineTo(22, floor).closePath();
  const surface = new T.ExtrudeGeometry(ramp, { depth: 5, bevelEnabled: false }).rotateY(-Math.PI / 2);
  const approach = new T.Mesh(surface, stone);
  approach.name = 'plaza approach';
  approach.position.x = centre + 2.5;
  group.add(approach);
  for (const s of [-1, 1]) {
    part('entry step', [9, 0.2, 0.8], [centre + s * 7, 0.1, 21.6], trim);
    part('entry strip', [9, 0.045, 0.05], [centre + s * 7, 0.14, 21.2], lights.strip);
  }
  for (const r of [8.5, 17.5, 21.8]) {
    arc(group, r, r + 0.18, 0.012, [centre, floor, z], silver).name = 'inlay';
  }
  // The low centre sits inside an elevated rim; keep the four radial
  // paths at grade so city paving never intersects the public floor.
  for (const s of [-1, 1]) {
    for (const offset of [-1.8, 1.8]) {
      part('path edge', [0.15, 0.02, 13], [centre + offset, floor + 0.01, z + s * 15.5], silver);
      part('path edge', [23, 0.02, 0.15], [centre + s * 20.5, floor + 0.01, z + offset], silver);
    }
    for (const side of [-1, 1]) {
      if (podium && s < 0) {
        hedge(centre + side * 15, floor, 28.5, 11);
        continue;
      }
      hedge(centre + side * 17, floor, z + s * 26, 12);
      tree(centre + side * 9, floor, z + s * 26, 6.2);
      tree(centre + side * 23, floor, z + s * 29, 5.1, true);
      tree(centre + side * 32, floor, z + s * 14, 7.3);
    }
  }
  disc('stage', centre, floor, z, 7, 0.12, wood);
  arc(group, 6.6, 6.72, 0.015, [centre, floor + 0.12, z], lights.strip).name = 'stage rim';
  for (let k = 0; k < 4; k++) {
    const start = (k * Math.PI) / 2 + 0.17,
      sweep = Math.PI / 2 - 0.34;
    // Stack more rows along the rear half, keeping the bay sightline low.
    const rows = podium && k >= 2 ? 6 : 3;
    const pitch = 6.6 / rows;
    for (let j = 0; j < rows; j++) {
      const r = 10 + j * pitch,
        h = floor + j * 0.48;
      arc(group, r, 16.6, 0.4, [centre, h, z], stone, start, sweep).name = 'tier';
      arc(group, r, 16.6, 0.08, [centre, h + 0.4, z], wood, start, sweep).name = 'forum seat';
      arc(group, r - 0.05, r + 0.05, 0.12, [centre, h + 0.16, z], lights.strip, start, sweep).name = 'aisle light';
      if (rows === 6 && j % 2 === 0) continue;
      for (let n = 0; n < 4; n++) {
        const a = start + (sweep * (n + 0.5)) / 4;
        spots.push({
          at: new T.Vector3(centre + (r + 0.18) * Math.cos(a), h, z - (r + 0.18) * Math.sin(a)),
          yaw: a - Math.PI / 2,
          mode: 'audience',
          crowd: 'public',
          seated: true,
        });
      }
    }
    // Small intermediate treads on the ends of each seating bank.
    for (const a of [start, start + sweep - 0.12]) {
      for (let row = 0; row < rows; row++) {
        const r = 10 + row * pitch;
        for (let step = 1; step <= 2; step++)
          arc(
            group,
            r - 0.36 * (3 - step),
            r,
            0.16,
            [centre, floor + 0.48 * row + 0.16 * (step - 1), z],
            trim,
            a,
            0.12
          ).name = 'forum step';
      }
    }
    if (podium) {
      // The ring behind the seats leaves four uninterrupted radial aisles.
      arc(group, 16.6, 17.15, rows * 0.48, [centre, floor, z], silver, start, sweep).name = 'seat back';
      arc(group, 16.58, 17.17, 0.1, [centre, floor + rows * 0.48, z], lights.balcony, start, sweep).name = 'seat rim';
      arc(group, 20.1, 21.6, 0.014, [centre, floor, z], wood, start, sweep).name = 'forum path';
      arc(group, 21.55, 21.7, 0.02, [centre, floor, z], lights.strip, start, sweep).name = 'path guide';
    }
    arc(group, 18.2, 19.4, 0.56, [centre, floor, z], stone, start + 0.21, sweep - 0.42).name = 'planter';
    for (let i = 0; i < 18; i++) {
      const a = start + 0.23 + ((sweep - 0.46) * i) / 17;
      const bush = new T.Mesh(foliage, i % 3 ? pine : leaf);
      bush.scale.set(0.92, 0.65, 0.92);
      bush.position.set(centre + 18.8 * Math.cos(a), floor + 0.58, z - 18.8 * Math.sin(a));
      group.add(bush);
    }
    // Keep tree pots inside the planting band and out of the circular path.
    const treeRadius = podium ? 18.6 : 20;
    const inset = podium ? 0.08 : 0.12;
    for (const a of [start + inset, start + sweep - inset]) {
      const x = centre + treeRadius * Math.cos(a),
        w = z - treeRadius * Math.sin(a);
      tree(x, floor, w, 5.8, k === 2);
    }
  }
  for (const dx of [-1.4, 1.4])
    spots.push({ at: new T.Vector3(centre + dx, floor + 0.12, z), yaw: Math.PI, mode: 'talk', crowd: 'public' });
  for (const side of [-1, 1]) {
    walk(centre - 24, floor, z + side * 23, centre + 24);
    hedge(centre + side * 27, floor, z - 12, 16, true);
    hedge(centre + side * 27, floor, z + 12, 16, true);
    for (const dz of [-9, 9]) cafe(centre + side * 24, floor, z + dz);
  }
  return { spots, walks };
}
