import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bake, membrane, stone, trim, paint } from './cityRig.ts';
import { civicAt, CIVIC } from './layout.ts';
import { HAL223_WINDOW } from './voteJourney.ts';
import type { Walk } from './occupants.ts';

type XYZ = [number, number, number];
export const centre = new T.Vector3(...civicAt([-18, 100, 23]));
export const radius = 28 * CIVIC.k;
export const stationY = 78;

/** B3 proportion study. All dimensions below are world metres, Y up, bay at -Z. */
export function verticalStudy(batch = true) {
  const root = new T.Group();
  root.name = 'fuji-civic-chassis';
  root.userData.fuji = 'vertical';
  const recess = paint('#52616b'),
    silver = paint('#aebac2', 0.42, 0.28);
  function part(name: string, geo: T.BufferGeometry, at: XYZ, mat: T.Material) {
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.set(...at);
    root.add(mesh);
    return mesh;
  }
  function block(name: string, at: XYZ, size: XYZ, mat: T.Material = trim, r = 1) {
    return part(name, new RoundedBoxGeometry(...size, 2, r), at, mat);
  }
  function disc(name: string, at: XYZ, r: number, height: number, mat: T.Material) {
    return part(name, new T.CylinderGeometry(r, r, height, 64), at, mat);
  }
  const { x, y, z } = centre;
  // Split the globe at the equator so the belt follows the same curvature.
  for (const [start, end, mat] of [
    [0, 0.44, silver],
    [0.44, 0.54, recess],
    [0.54, 1, silver],
  ] as const) {
    part(
      'sphere',
      new T.SphereGeometry(radius, 72, 32, 0, Math.PI * 2, start * Math.PI, (end - start) * Math.PI),
      [x, y, z],
      mat
    );
  }
  block('bridge', [x, stationY - 1.5, z], [112, 3, 12]);
  disc('station', [x, stationY - 2, z], 12, 4, stone);
  disc('shuttle', [x, stationY + 1.6, z], 2.5, 3.2, membrane);
  disc('hatch', [x, y - radius, z], 3, 0.5, recess);
  block('plaza', [24, 0.1, 64], [198, 0.6, 84], stone);
  for (let i = 0; i < 5; i++) disc('forum', [x, 0.55 + i * 0.3, 43], 19 - i * 2, 0.3, trim);

  for (const side of [-1, 1]) {
    const east = side > 0,
      core = x + side * 54,
      roof = east ? 203 : 189;
    const outer = core + side * (east ? 22 : 8);
    block('pier', [core, roof / 2, 81], [14, roof, 27], stone, 3);
    block('lift', [core, roof / 2, 68], [8, roof, 4], recess);
    for (const r of [9, 12]) {
      part('ring', new T.TorusGeometry(r, 1.2, 10, 56), [x + side * 44, y, z], silver).rotation.y = Math.PI / 2;
    }
    block('ring seat', [x + side * 47, y, z], [5, 27, 29], recess, 2);
    // A swept soffit from the core to a thin free tip, with space for the taxi turn.
    const profile = new T.Shape()
      .moveTo(-27, 0)
      .quadraticCurveTo(0, 7, east ? 39 : 31, 4)
      .quadraticCurveTo(10, 1, 6, -15)
      .lineTo(-6, -15)
      .quadraticCurveTo(-9, -4, -27, 0);
    // Rotate instead of reflecting so the baked triangles stay outward-facing.
    const depth = 43;
    const canopy = part(
      'canopy',
      new T.ExtrudeGeometry(profile, { depth, bevelEnabled: false }),
      [core, roof, east ? 52 + depth : 58],
      trim
    );
    if (east) canopy.rotation.y = Math.PI;
    let previous = 0.4;
    for (const level of [25, 47, 69, 100, 119]) {
      const w = east ? 67 : level < 100 ? 53 : 47;
      block('terrace', [outer, level, 65], [w, 3, 72], trim, 1.5);
      const rise = level - previous;
      for (const dz of [-23, 18]) {
        for (const fork of [-1, 1]) {
          const support = block(
            'fork',
            [outer + fork * 6, level - rise / 2, 65 + dz],
            [4, Math.hypot(rise, 12), 5],
            stone
          );
          support.rotation.z = -fork * Math.atan2(12, rise);
        }
      }
      previous = level;
      if (level < 100) block('gallery', [outer, level + 7, 65], [w - 19, 12, 48], recess, 3);
    }
    for (const h of [0, 1]) {
      const high = east ? 171 : 164;
      const width = (east ? 57 : 34) - h * 8;
      block('capsule', [outer, high + h * 10, 65], [width, 10, 56 - h * 9], stone, 4);
      block('ribbon', [outer, high + h * 10, 64], [width + 0.3, 5, 56 - h * 9], recess, 2);
    }
    const path = new T.CatmullRomCurve3([
      new T.Vector3(core, 101, 52),
      new T.Vector3(core - side * 23, 94, 52),
      new T.Vector3(x, 66, 49 + side * 5),
      new T.Vector3(x - side * 36, 48, 49 + side * 5),
      new T.Vector3(x - side * 55, 48, 49 + side * 5),
    ]);
    part('tube', new T.TubeGeometry(path, 50, 2.6, 12), [0, 0, 0], membrane);
  }
  block('studio base', [96, 125, 64], [62, 12, 60], recess, 4);
  block('west base', [-44, 126, 60], [32, 12, 55], recess, 3);
  block('studio', [96, 148, 61], [68, 34, 61], stone, 5);
  block('broadcast', [96, 148, 59], [68.5, 25, 60], recess, 4);
  for (const h of [142, 154]) block('floor', [96, h, 59], [69, 1, 61]);

  // The opening raycast needs a transparent first hit exactly on the shared exit plane.
  const [wx, wy, wz] = HAL223_WINDOW;
  for (const s of [-1, 1]) {
    block('jamb', [wx + 11, wy + 2, wz + s * 26], [24, 24, 4], stone, 2);
    block('lintel', [wx + 11, wy + 2 + s * 12, wz], [24, 4, 56], stone, 2);
  }
  // Close the depth behind the venue portal without bringing the wall into the landing path.
  block('forum back', [wx + 22.5, wy + 2, wz], [1, 22, 50], recess, 0);
  block('return glass', [wx + 11, wy + 2, wz - 27.95], [19, 19, 1], recess);
  const pane = membrane.clone();
  pane.opacity = 0.24;
  pane.depthWrite = false;
  part('pane', new T.PlaneGeometry(48, 20), [wx, wy + 2, wz], pane).rotation.y = -Math.PI / 2;
  if (batch) {
    for (const mesh of bake(root)) {
      mesh.name = root.name;
      root.add(mesh);
    }
  }
  const walks: Walk[] = [-1, 1].map((s) => ({
    crowd: 'public',
    curve: new T.LineCurve3(new T.Vector3(x + s * 6, stationY, z), new T.Vector3(x + s * 43, stationY, z)),
  }));
  return Object.assign(root, { occupants: { walks, spots: [], rides: [] } });
}
