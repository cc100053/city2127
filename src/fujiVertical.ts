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
  block('plaza', [24, 0.1, 69], [198, 0.6, 94], stone);
  for (let i = 0; i < 5; i++) disc('forum', [x, 0.55 + i * 0.3, 43], 19 - i * 2, 0.3, trim);

  // Extruded sections keep a continuous edge around the return, including the rear
  // of the building. The bevel adds its radius to both ends of an extrusion.
  function section(shape: T.Shape, depth: number, bevel: number) {
    return new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      curveSegments: 10,
      bevelSegments: 3,
      bevelThickness: bevel,
      bevelSize: bevel,
    }).translate(0, 0, bevel - depth / 2);
  }
  function deck(name: string, at: XYZ, width: number, depth: number, height: number, mat: T.Material, corner = 7) {
    const bevel = Math.min(0.42, height * 0.3);
    const a = width / 2 - bevel,
      b = depth / 2 - bevel,
      r = Math.min(a, b, corner);
    const outline = new T.Shape()
      .moveTo(-a + r, -b)
      .lineTo(a - r, -b)
      .quadraticCurveTo(a, -b, a, -b + r)
      .lineTo(a, b - r)
      .quadraticCurveTo(a, b, a - r, b)
      .lineTo(-a + r, b)
      .quadraticCurveTo(-a, b, -a, b - r)
      .lineTo(-a, -b + r)
      .quadraticCurveTo(-a, -b, -a + r, -b);
    return part(name, section(outline, height, bevel).rotateX(-Math.PI / 2), at, mat);
  }

  // Draw each side in a common section with +u pointing away from the sphere.
  // Turning the section instead of mirroring it preserves winding in cityRig.bake.
  function frame(side: number) {
    const east = side > 0,
      core = x + side * 54,
      roof = east ? 205 : 195;
    const spine = east ? 66 : 91;
    function member(name: string, shape: T.Shape, level: number, depth: number, width: number, mat: T.Material) {
      const mesh = part(name, section(shape, width, 0.24), [core, level, depth], mat);
      if (!east) mesh.rotation.y = Math.PI;
      return mesh;
    }
    // Dark service spine between ceramic piers. End frames carry the branches on
    // both elevations. The western core passes behind the HAL223 landing volume.
    deck('spine', [core, roof / 2, spine], 12, 35, roof, recess, 3);
    for (const face of [-1, 1]) {
      const end = spine + face * 18;
      for (const u of [-6, 5]) {
        deck('pier', [core + side * u, roof / 2, end], 4, 6, roof, stone, 1.8);
      }
      for (const u of [-3, 0, 3]) {
        block('rail', [core + side * u, roof / 2, end + face * 1.5], [0.8, roof, 1.4], silver, 0.35);
      }
      for (const h of [15, 37, 59, 90, 111, 175]) {
        block('tie', [core, h, end], [15, 1.3, 4], trim, 0.46);
      }
    }
    for (const u of [-6, 6]) {
      for (const dz of [-12, -5, 5, 12]) {
        block('flute', [core + u, roof / 2, spine + dz], [1.2, roof, 1.3], silver, 0.5);
      }
      for (let h = 6; h < roof - 6; h += 6) {
        block('spandrel', [core + u, h, spine], [0.5, 0.5, 31], silver, 0);
      }
    }
    // Plan tapers in two axes. The stagger leaves the bay approach open at the
    // west tip and a projected gap above the globe from the diagonal hero.
    const reach = east ? 45 : 36;
    const tip = east ? 10 : 9;
    const tail = east ? 41 : 33;
    const wing = new T.Shape()
      .moveTo(-reach, tip)
      .bezierCurveTo(-reach, -5, -5, -23, tail - 12, -22)
      .quadraticCurveTo(tail, -22, tail, -13)
      .lineTo(tail, 11)
      .quadraticCurveTo(tail, 21, tail - 12, 22)
      .bezierCurveTo(-5, 23, -reach, 15, -reach, tip);
    for (const [height, thickness, scale, mat] of [
      [0, 2.3, 1, trim],
      [-1.55, 1, 0.96, recess],
      [-2.45, 1.1, 0.9, silver],
    ] as const) {
      const geo = section(wing, thickness, 0.32).rotateX(-Math.PI / 2);
      // Plan Y maps to -Z on the east, +Z on the west.
      if (!east) geo.rotateY(Math.PI);
      part('canopy', geo, [core, roof + height, spine], mat).scale.set(scale, 1, scale);
    }
    // Five separate tapered webs spread from the tower head under each blade.
    for (let j = -2; j <= 2; j++) {
      const len = reach - 7 - Math.abs(j) * 3;
      const web = new T.Shape()
        .moveTo(-7, -24)
        .quadraticCurveTo(-8, -8, -len, -2.6)
        .lineTo(-len + 9, -2.6)
        .quadraticCurveTo(-9, -4, -3, -14)
        .lineTo(3, -14)
        .quadraticCurveTo(9, -5, 24, -2.6)
        .lineTo(tail - 6, -2.6)
        .quadraticCurveTo(11, -8, 7, -24)
        .closePath();
      const rib = member(
        'crown web',
        web,
        roof,
        spine + j * 8.3,
        j % 2 === 0 ? 2.5 : 1.25,
        j % 2 === 0 ? trim : silver
      );
      // Fishbone plan: pull the ends in towards the blade's narrow nose.
      const vertices = rib.geometry.attributes.position;
      for (let i = 0; i < vertices.count; i++) {
        const u = vertices.getX(i);
        const f = Math.max(0, -u - 7) / (len - 7);
        vertices.setZ(i, vertices.getZ(i) + f * (-tip - side * j * 6.9));
      }
      rib.geometry.computeVertexNormals();
    }

    const outer = core + side * (east ? 25 : 9);
    const levels = [25, 47, 69, 100, 119];
    let base = 0.4;
    for (const level of levels) {
      const upper = level >= 100;
      const mid = east ? 65 : upper ? 79 : 70;
      const w = east ? 73 : upper ? 46 : 51;
      const d = east ? 78 : upper ? 66 : 76;
      deck('terrace', [outer, level, mid], w, d, 2.8, trim, 10);
      deck('soffit', [outer, level - 1.85, mid], w - 3, d - 3, 1, recess, 9);
      deck('fascia', [outer, level - 2.65, mid], w - 5, d - 5, 0.8, silver, 8);
      const h = level - base;
      // A continuous outboard column starts on the plinth and flares below
      // every floor. The smaller inward arm meets the spine at the slab.
      const foot = east ? 27 : 11;
      const toe = east ? 53 : 26;
      const fork = new T.Shape()
        .moveTo(foot - 3, 0)
        .bezierCurveTo(foot - 3, h * 0.45, foot - 9, h - 6, 1, h - 2.7)
        .lineTo(10, h - 2.7)
        .quadraticCurveTo(foot - 2, h - 6, foot, h * 0.46)
        .quadraticCurveTo(foot + 5, h - 5, toe - 9, h - 2.7)
        .lineTo(toe, h - 2.7)
        .bezierCurveTo(foot + 7, h - 7, foot + 3, h * 0.42, foot + 3, 0)
        .closePath();
      for (const end of east ? [45, 83] : [57, 98]) {
        member('fork', fork, base, end, 4.8, stone);
      }
      if (!upper) {
        deck('gallery', [outer, level + 7, mid], w - 21, d - 32, 12, recess);
        deck('gallery edge', [outer, level + 13, mid], w - 18, d - 29, 1.1, silver);
      }
      base = level;
    }
    // Transfer floor over the window and the broadcast hall. The lower ribs
    // carry the projecting studio at each corner without crossing the window.
    if (east) {
      for (const end of [40, 82]) {
        const brace = new T.Shape()
          .moveTo(15, 0)
          .lineTo(23, 0)
          .quadraticCurveTo(32, 8, 53, 11)
          .lineTo(36, 11)
          .quadraticCurveTo(25, 10, 15, 0);
        member('studio brace', brace, 120, end, 5, stone);
      }
      deck('studio floor', [96, 131, 61], 72, 65, 3.2, trim, 8);
    } else {
      deck('forum floor', [-44, 131, 78], 31, 69, 2.4, trim, 10);
      for (const end of [57, 98]) {
        const brace = new T.Shape()
          .moveTo(6, 0)
          .lineTo(13, 0)
          .quadraticCurveTo(16, 7, 18, 10.5)
          .lineTo(13, 10.5)
          .quadraticCurveTo(11, 8, 6, 0);
        member('forum brace', brace, 120, end, 4, stone);
      }
    }
    deck('transfer', [outer, east ? 165.5 : 159, spine], east ? 64 : 38, 60, 2.4, trim);
    for (const h of [0, 1]) {
      const high = east ? 171 : 164;
      const width = (east ? 57 : 34) - h * 8;
      block('capsule', [outer, high + h * 10, spine], [width, 10, 56 - h * 9], stone, 4);
      block('ribbon', [outer, high + h * 10, spine - 1], [width + 0.3, 5, 56 - h * 9], recess, 2);
      deck('cap slab', [outer, high + h * 10 + 4.7, spine], width + 2, 58 - h * 9, 1.5, trim);
    }
    // Perimeter roof supports rise out of the stepped upper rooms.
    for (const end of [spine - 12, spine + 12]) {
      const top = east ? 185 : 178;
      const shoulder = new T.Shape()
        .moveTo(9, 0)
        .lineTo(15, 0)
        .quadraticCurveTo(21, roof - top - 5, tail - 7, roof - top - 2.7)
        .lineTo(22, roof - top - 2.7)
        .quadraticCurveTo(12, roof - top - 6, 9, 0);
      member('shoulder', shoulder, top, end, 3.6, stone);
    }
    for (const r of [9, 12]) {
      part('ring', new T.TorusGeometry(r, 1.2, 10, 56), [x + side * 44, y, z], silver).rotation.y = Math.PI / 2;
    }
    block('ring seat', [x + side * 47, y, z], [5, 27, 29], recess, 2);
    return core;
  }
  for (const side of [-1, 1]) {
    const core = frame(side);
    const path = new T.CatmullRomCurve3([
      new T.Vector3(core, 101, 52),
      new T.Vector3(core - side * 23, 94, 52),
      new T.Vector3(x, 66, 49 + side * 5),
      new T.Vector3(x - side * 36, 48, 49 + side * 5),
      new T.Vector3(x - side * 55, 48, 49 + side * 5),
    ]);
    part('tube', new T.TubeGeometry(path, 50, 2.6, 12), [0, 0, 0], membrane);
  }
  deck('studio base', [77, 125, 64], 26, 50, 12, recess);
  deck('west base', [-40, 125, 79], 20, 50, 12, recess);
  deck('studio roof', [96, 164, 61], 71, 64, 3.2, trim, 8);
  deck('broadcast', [96, 147.5, 61], 68.5, 60, 30, recess, 7);
  for (const h of [142, 154]) deck('floor', [96, h, 61], 69.5, 61, 1.25, trim);

  // The opening raycast needs a transparent first hit exactly on the shared exit plane.
  const [wx, wy, anchorZ] = HAL223_WINDOW;
  // Offset the outer shell along the wall, leaving the west-facing 22F ray unchanged.
  const wz = anchorZ + 16;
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
