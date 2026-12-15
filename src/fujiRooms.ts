import type { FujiLighting } from './fujiLighting.ts';
import * as T from 'three';
import { box, dark, futureLight, membrane, publicLight, stone, trim } from './cityRig.ts';
import type { FujiSignals } from './fujiSignals.ts';
import type { Spot } from './occupants.ts';
import { HAL223_WINDOW } from './voteJourney.ts';

// Window-local metres. The facade test compares these to the opening camera.
export const forumAperture = { left: -4.31, right: 1.31, bottom: -2.24, top: 5.99 };

type XYZ = [number, number, number];

/** The west-facing forum and edit suites, and the bay-facing sound stage. */
export function mediaRooms(root: T.Group, silver: T.Material, recess: T.Material, spots: Spot[], lights: FujiLighting, overhang = 0, wrap = false, signals?: FujiSignals) {
  const signal = [futureLight.clone(), publicLight.clone(), futureLight.clone()];
  const { oak } = lights;
  const glass = lights.facade;
  const piece = (name: string, at: XYZ, size: XYZ, mat: T.Material) => {
    const mesh = box(root, size, at, mat, 0);
    mesh.name = name;
    return mesh;
  };

  // Split the continuous rounded reveal at its tangencies. Each piece's box
  // then leaves the real aperture free for the camera clearance tests.
  function surround(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    r: number,
    wall: number,
    depth: number,
    mat: T.Material
  ) {
    const a = w / 2 - r,
      b = h / 2 - r;
    for (const s of [-1, 1]) {
      piece('lintel', [x, y + (s * (h - wall)) / 2, z], [depth, wall, 2 * a], mat);
      piece('jamb', [x, y, z + (s * (w - wall)) / 2], [depth, 2 * b, wall], mat);
      for (const t of [-1, 1]) {
        const start = Math.atan2(s, t) - Math.PI / 4;
        const end = start + Math.PI / 2;
        const shape = new T.Shape();
        shape.absarc(0, 0, r, start, end, false);
        shape.absarc(0, 0, r - wall, end, start, true);
        const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
        geo.translate(0, 0, -depth / 2).rotateY(-Math.PI / 2);
        const corner = new T.Mesh(geo, mat);
        corner.name = 'reveal';
        corner.position.set(x, y + s * b, z + t * a);
        root.add(corner);
      }
    }
  }

  if (wrap) {
    // Turn a second reveal towards the bay, clear of the HAL223 approach.
    const start = root.children.length;
    const axis = new T.Vector3(0, 1, 0);
    const bayX = -58.8;
    const bayZ = 42.5;
    surround(0, 0, 0, 32, 25.6, 5, 2, 9, stone);
    surround(-4, 0, 0, 28, 21.6, 3, 0.6, 1.2, dark);
    for (const mesh of root.children.slice(start)) {
      mesh.rotateOnWorldAxis(axis, -Math.PI / 2);
      const { x, y, z } = mesh.position;
      mesh.position.set(bayX - z, 145 + y, bayZ + x);
    }
    piece('bay glass', [bayX, 145, bayZ - 4], [27, 20.5, 0.12], glass);
    // Stop before the west-facing forum glazing around the corner.
    const front = bayZ - 3.5, end = 47;
    const length = end - front, mid = end - length / 2;
    piece('bay lining', [bayX, 145, end + 0.15], [27, 20, 0.3], oak);
    piece('bay slab', [bayX, 155, mid], [27, 0.6, length], lights.balcony);
    piece('bay slab', [bayX, 135, mid], [11, 0.6, length], lights.balcony);
    for (const side of [-1, 1]) {
      const x = bayX + side * 9.5;
      // Stop at the inner mullion, leaving the double-height centre open.
      for (const y of [144, 150]) piece('bay transom', [bayX + side * 9.25, y, bayZ - 4], [8.5, 0.14, 0.32], silver);
      // A shallow equipment cabinet hides the adjacent forum wall.
      piece('bay cabinet', [x, 145, 45.5], [8, 19.4, 3], oak);
      for (const dx of [-3, 3])
        piece('bay post', [x + dx, 145, 39.6], [0.26, 19.4, 0.26], silver);
      for (const dx of [5, 10])
        piece('bay mullion', [bayX + side * dx, 145, bayZ - 4], [0.2, 20, 0.3], silver);
      for (const level of [135, 144]) {
        piece('bay gallery', [x, level, mid], [8, 0.6, length], lights.balcony);
        piece('bay cove', [x, level - 0.34, 39.1], [8, 0.16, 0.2], lights.strip);
        piece('bay cove', [x - side * 4, level - 0.24, mid], [0.14, 0.16, length], lights.strip);
        piece('bay rail', [x, level + 0.9, 39.2], [8, 1.2, 0.1], glass);
        piece('bay rail', [x - side * 3.9, level + 0.9, mid], [0.1, 1.2, length], glass);
        piece('bay rail', [x, level + 1.5, 39.2], [8, 0.09, 0.1], silver);
        piece('bay rail', [x - side * 3.9, level + 1.5, mid], [0.1, 0.09, length], silver);
        piece('bay console', [x, level + 1, 43.4], [6, 1.4, 1.2], recess);
        piece('bay display', [x, level + 3.1, 43.9], [5.6, 2.4, 0.14], lights.studio);
        for (const dz of [1.8, 3.6])
          spots.push({ at: new T.Vector3(x, level + 0.3, front + dz), yaw: Math.PI, mode: 'talk', crowd: 'public' });
      }
      for (const dx of [2, 4.5]) {
        piece('bay coffer', [bayX + side * dx, 154.4, mid], [0.65, 0.6, length], oak);
        piece('bay cove', [bayX + side * dx, 154, mid], [0.2, 0.2, length], lights.strip);
      }
    }
    for (let i = -5; i <= 5; i++)
      piece('bay slat', [bayX + i, 145, end - 0.2], [0.18, 19.4, 0.4], i % 4 ? recess : lights.cove);
  }

  // The film of glass sits on the exact 22F exit plane. The physical set
  // inside that portal belongs to opening/, so leave the approach empty.
  const [wx, wy, anchor] = HAL223_WINDOW;
  const z = anchor + 13,
    y = wy + 2;
  const westWall = -35; // Stop at the lining to keep the globe visible from hero.
  const depth = westWall - wx + 1.5;
  const mid = westWall - depth / 2;
  surround(mid, y, z, 56, 25.6, 5, 1.95, depth, stone);
  surround(wx - 0.44, y, z, 52.2, 21.8, 3.1, 0.65, 1.58, dark);
  surround(wx - 0.35, y, z, 51, 20.6, 2.5, 0.14, 0.8, silver);
  // A timber lining screens the rear of the stator and the service core.
  piece('forum back', [-35.5, y, z - 14], [1, 22, 24], oak);
  piece('forum lining', [-47.8, y, z + 12], [0.3, 22, 28], oak);
  piece('forum return', [-41.5, y, z - 2], [13, 22, 0.4], oak);
  for (let i = 0; i < 14; i++) {
    piece('acoustic slat', [-36.08, y, z - 24 + i], [0.18, 20, 0.09], silver);
    piece('acoustic slat', [-48.02, y, z + 2 * i], [0.18, 20, 0.12], silver);
  }
  for (const h of [y - 9.9, y + 9.9]) {
    piece('cove', [-36.16, h, z - 17], [0.2, 0.25, 13.6], lights.strip);
    piece('cove', [-48.15, h, z + 12], [0.2, 0.25, 26], lights.strip);
  }
  // Warm recessed panels at the far end of the room, behind the camera path.
  for (const h of [y - 5.5, y + 4.5]) {
    piece('recess', [-48.07, h, z + 4], [0.36, 7.6, 10], recess);
    piece('light box', [-48.28, h, z + 4], [0.12, 6, 9.6], lights.strip);
    for (const dz of [1, 4, 7]) piece('screen batten', [-48.38, h, z + dz], [0.12, 6.2, 0.12], oak);
  }
  // Horizontal side lights on the ceramic returns, visible from the bay.
  for (const [level, face] of [
    [y, z - 28],
    [165.8, z - 24],
  ]) {
    piece('side reveal', [wx + 5, level, face], [10, 2, 0.16], silver);
    piece('side light', [wx + 5, level, face - 0.1], [9.6, 1.6, 0.12], dark);
    for (const dx of [2, 4, 6, 8]) piece('side seam', [wx + dx, level, face - 0.18], [0.12, 1.6, 0.1], silver);
  }
  const pane = new T.Mesh(new T.PlaneGeometry(52, 21.6), glass);
  pane.name = 'pane';
  pane.rotation.y = -Math.PI / 2;
  pane.position.set(wx, y, z);
  root.add(pane);

  // Frit printed on the inner glass ties the venue projection into the
  // full-height glazing. No projecting frame in the oblique flight path.
  const { left, right, top, bottom } = forumAperture;
  const print = membrane.clone();
  print.depthWrite = false;
  function frit(u: number, v: number, width: number, height: number) {
    const strip = new T.Mesh(new T.PlaneGeometry(width, height), print);
    strip.name = 'pane';
    strip.rotation.y = -Math.PI / 2;
    strip.position.set(wx + 0.015, wy + v, anchor - u);
    root.add(strip);
  }
  for (const edge of [left - 0.12, right + 0.12]) frit(edge, 2, 0.22, 20.4);
  for (const edge of [bottom - 0.12, top + 0.12]) frit((left + right) / 2, edge, right - left + 0.02, 0.22);

  // Split galleries and a central double-height void. On the near side
  // keep the rail and lighting clear of the oblique arrival as well.
  for (const s of [-1, 1]) {
    const span = s < 0 ? 5 : 15;
    const centre = z + s * (25.5 - span / 2);
    const run = s < 0 ? 15 : 2.6;
    const desk = wx + (s < 0 ? 4 : 1.7);
    const cx = wx + 0.5 + run / 2;
    piece('mezzanine', [cx, y, centre], [run, 0.72, span], trim);
    piece('gallery light', [wx + 1, y - 0.4, centre], [0.24, 0.1, span - 0.4], lights.strip);
    // The flat plinth rises above the curved sill under the workstations.
    piece('gallery plinth', [cx, y - 10.55, centre], [run, 0.6, span], trim);
    for (const h of [y - 10.25, y + 0.36]) {
      piece('gallery rail', [wx + 0.75, h + 0.65, centre], [0.1, 1.3, span - 0.2], glass);
      piece('handrail', [wx + 0.75, h + 1.3, centre], [0.12, 0.09, span - 0.2], silver);
      piece('gallery return', [cx, h + 0.65, centre - s * (span / 2 - 0.1)], [run, 1.3, 0.1], glass);
      piece('counter', [desk, h + 0.52, centre], [1.1, 1.04, span - 1], oak);
      piece('counter top', [desk, h + 1.09, centre], [1.4, 0.1, span - 0.7], trim);
      for (const dz of s < 0 ? [-1, 1] : [-5, -2.5, 0, 2.5, 5]) {
        piece('display', [desk, h + 1.6, centre + dz], [0.12, 0.9, 1.4], dark);
        piece('display light', [desk - 0.07, h + 1.6, centre + dz], [0.04, 0.7, 1.2], lights.strip);
        spots.push({
          at: new T.Vector3(wx + (s < 0 ? 5.2 : 2.68), h, centre + dz),
          yaw: -Math.PI / 2,
          crowd: 'staff',
          mode: 'talk',
        });
      }
    }
    for (let i = 0; i < span; i++)
      piece('oak fin', [wx + (s < 0 ? 9 : 3.2), y, z + s * (25 - i)], [0.6, 20.8, 0.35], oak);
    for (const h of [y - 0.5, y + 10.5])
      for (const dx of [1, run - 0.5]) piece('gallery light', [wx + dx, h, centre], [0.14, 0.12, span - 0.4], lights.strip);
  }
  for (const dz of [-22, 0, 5, 10, 15, 20]) piece('glass seam', [wx + 0.04, y, z + dz], [0.09, 20.8, 0.075], silver);
  for (let dx = 2; dx < 16; dx += 3) piece('ceiling light', [wx + dx, y + 10.78, z], [0.16, 0.18, 47], lights.strip);

  // A pair of independent ceramic editing pods above the long window.
  for (const s of [-1, 1]) {
    const cz = z + s * 13,
      cy = 165.8;
    surround(mid - 1.8, cy, cz, 22, 16, 4, 1.5, depth - 3.6, stone);
    surround(wx - 0.5, cy, cz, 19.2, 13.2, 2.6, 0.55, 1.1, dark);
    piece('suite cove', [wx + 1.5, cy + 6.38, cz], [0.16, 0.26, 17], lights.strip);
    piece('suite glass', [wx, cy, cz], [0.06, 12.8, 18.6], glass);
    piece('suite back', [wx + (s < 0 ? 12 : 3), cy, cz], [0.3, 13, 19], lights.shop);
    for (const dz of [-5, 0, 5]) {
      piece('suite seam', [wx, cy, cz + dz], [0.15, 12.6, 0.11], silver);
      piece('suite light', [wx + 1.7, cy + 6.4, cz + dz], [2.6, 0.22, 0.18], lights.strip);
      piece('edit console', [wx + 2, cy - 5.85, cz + dz], [1.6, 1.3, 4], oak);
      piece('monitor', [wx + 2, cy - 4.5, cz + dz], [0.22, 1.4, 2.6], dark);
      piece('monitor glow', [wx + 1.88, cy - 4.5, cz + dz], [0.04, 1.2, 2.4], futureLight);
    }
  }

  // Three clear sides around a tall live set. The control balconies stop
  // short of the front so the lighting bars and stage remain visible.
  piece('studio back', [97 + overhang / 2, 147.5, 85], [64 + overhang, 30, 9], lights.studio);
  for (const s of [-1, 1]) {
    const x = 96 + s * 33 + (s > 0 ? overhang : 0);
    piece('studio side', [x, 147.5, 60], [0.12, 30, 56], glass);
    for (let i = 0; i < 9; i++) piece('studio mullion', [x, 147.5, 32 + 6 * i], [0.38, 30, 0.35], silver);
    for (const dx of [16, 32]) piece('gallery support', [96 + s * dx, 147.5, 37], [0.52, 30, 0.52], silver);
    for (const h of [141, 151]) {
      if (wrap) {
        // Turn the floor line around the corner to the last full mullion before the set.
        const inner = 96 + s * 18;
        piece('studio transom', [x, h, 60], [0.32, 0.18, 56], silver);
        piece('studio transom', [(x + inner) / 2, h, 32], [Math.abs(x - inner), 0.18, 0.28], silver);
      }
      piece('control deck', [96 + s * 24, h, 58], [18, 1, 44], lights.studio);
      piece('control fascia', [96 + s * 24, h, 35.96], [17.6, 0.16, 0.1], futureLight);
      piece('control rail', [96 + s * 24, h + 1.2, 36.2], [17.8, 1.4, 0.1], glass);
      for (const dx of [19, 24, 29]) {
        piece('control desk', [96 + s * dx, h + 1, 39], [4, 1, 1.5], dark);
        piece('control screen', [96 + s * dx, h + 2.3, 39], [3, 1.6, 0.22], futureLight);
      }
    }
  }
  piece('studio glass', [96 + overhang / 2, 147.5, 32], [66 + overhang, 30, 0.12], glass);
  for (let i = -5; i <= 5 + Math.floor(overhang / 6); i++) piece('studio mullion', [96 + i * 6, 147.5, 32], [0.16, 30, 0.32], silver);
  for (const dz of [39, 48, 57]) {
    piece('lighting bar', [96, 157, dz], [63, 0.55, 0.65], dark);
    for (const dx of [-24, -8, 8, 24]) {
      piece('hanger', [96 + dx, 159.8, dz], [0.13, 5.6, 0.13], silver);
      for (const offset of [-2, 0, 2]) {
        piece('softbox', [96 + dx + offset, 156.2, dz], [1.4, 1.3, 1.2], dark);
        piece('diffuser', [96 + dx + offset, 156.2, dz - 0.61], [1.2, 1, 0.06], publicLight);
      }
    }
  }
  piece('video wall', [96, 143, 56], [28, 21, 1], wrap ? lights.studio : dark);
  for (let i = -12; i <= 12; i++) {
    const h = 8 + 5 * Math.cos(i * 0.54) + 3 * Math.sin(i * 0.91);
    const bar = piece('waveform', [96 + i, 143, 55.45], wrap ? [0.46, 9.6, 0.15] : [0.78, h, 0.15], signal[(i + 13) % 3]);
    signals?.address(bar, i + 12, null);
  }
  piece('dais', [96, 132.9, 48], [24, 0.6, 13], silver);
  // The dais and desk echo the concentric rings around the suspended theatre.
  for (const r of [4.8, 5.2]) {
    const band = new T.Mesh(new T.RingGeometry(r, r + 0.09, 64), r < 5 ? trim : futureLight);
    band.name = 'stage inlay';
    band.rotation.x = -Math.PI / 2;
    band.position.set(96, 133.21, 47);
    root.add(band);
  }
  for (const [height, radius, thickness, finish] of [
    [0, 4.3, 0.18, recess],
    [0.18, 4.1, 0.74, dark],
    [0.92, 4.5, 0.09, futureLight],
    [1.01, 4.55, 0.08, trim],
  ] as const) {
    const desk = new T.Mesh(new T.CylinderGeometry(radius, radius, thickness, 48), finish);
    desk.name = 'news desk';
    desk.scale.z = 0.18;
    desk.position.set(96, 133.2 + height + thickness / 2, 45);
    root.add(desk);
  }
  for (let i = -9; i <= 9; i++) {
    const x = i * 0.38;
    const z = 45 - 0.18 * Math.sqrt(4.1 ** 2 - x ** 2);
    piece('desk meter', [96 + x, 133.75, z], [0.18, 0.32 + 0.2 * Math.cos(i), 0.06], publicLight);
  }
  for (const s of [-1, 1]) {
    const x = 96 + s * 2;
    piece('cue screen', [x, 134.46, 45.2], [0.76, 0.42, 0.07], recess).rotation.x = -0.7;
    piece('dais step', [96 + s * 9, 132.75, 41], [4, 0.3, 1], trim);
  }
  for (const s of [-1, 1]) {
    spots.push({ at: new T.Vector3(96 + s * 2, 133.2, 46.4), yaw: Math.PI, mode: 'talk', crowd: 'staff' });
    const x = 96 + s * 6;
    piece('camera base', [x, 132.8, 38], [1.5, 0.4, 1.5], dark);
    piece('pedestal', [x, 133.8, 38], [0.34, 1.6, 0.34], silver);
    const angle = -s * 0.46;
    piece('camera', [x, 135, 38], [1.1, 0.9, 1.8], recess).rotation.y = angle;
    piece('viewfinder', [x - Math.sin(angle), 135, 38 - Math.cos(angle)], [0.8, 0.55, 0.22], dark).rotation.y = angle;
    piece(
      'camera feed',
      [x - 1.12 * Math.sin(angle), 135, 38 - 1.12 * Math.cos(angle)],
      [0.65, 0.39, 0.04],
      futureLight
    ).rotation.y = angle;
    piece('lens hood', [x + Math.sin(angle), 135, 38 + Math.cos(angle)], [0.82, 0.72, 0.6], dark).rotation.y = angle;
    piece('tally', [x, 135.5, 38], [0.34, 0.12, 0.16], signal[s + 1]).rotation.y = angle;
  }
  return signal;
}
