import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fujiLighting, shadeTerraces } from './fujiLighting.ts';
import { transit } from './fujiTransit.ts';
import { fujiSignals } from './fujiSignals.ts';
import { bake, box, stone, trim, paint } from './cityRig.ts';
import { civicAt, CIVIC } from './layout.ts';
import { publicGardens, terraceFront } from './fujiGarden.ts';
import { mediaRooms } from './fujiRooms.ts';
import { station } from './fujiStation.ts';
import { buildLift, tripSeconds } from './fujiLift.ts';
import { theatre } from './fujiTheatre.ts';
import type { Walk } from './occupants.ts';

type XYZ = [number, number, number];
export const centre = new T.Vector3(...civicAt([-18, 100, 23]));
export const radius = 28 * CIVIC.k;
export const stationY = 78;

/** B3 proportion study. All dimensions below are world metres, Y up, bay at -Z. */
export function verticalStudy(batch = true, shape: 'original' | 'A' | 'B' = 'original') {
  const extended = shape !== 'original';
  const wrap = shape === 'B';
  const overhang = wrap ? 13 : extended ? 8 : 0;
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
    if (wrap && r === 0) {
      const mesh = box(root, size, at, mat, 0);
      mesh.name = name;
      return mesh;
    }
    return part(name, new RoundedBoxGeometry(...size, 2, r), at, mat);
  }
  const { x, z } = centre;
  const lights = fujiLighting(wrap);
  const hall = theatre(root, centre, radius, silver, lights, wrap);
  block('bridge', [x, stationY - 1.5, z], [112, 3, 12]);
  const field = station(root, centre, stationY, silver, recess);
  field.emissive.set('#b8e6ff');
  block('plaza', [extended ? 34 : 24, 0.1, 69], [extended ? 218 : 198, 0.6, 94], stone);

  // Extruded sections keep a continuous edge around the return, including the rear
  // of the building. The bevel adds its radius to both ends of an extrusion.
  function section(shape: T.Shape, depth: number, bevel: number, light = false, underside = false) {
    return new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      curveSegments: light ? 5 : 10,
      bevelSegments: light || underside ? 1 : 3,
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
    const underside = wrap && (name === 'soffit' || name === 'fascia');
    const slab = section(outline, height, bevel, name === 'pavilion roof', underside);
    return part(name, slab.rotateX(-Math.PI / 2), at, mat);
  }

  if (extended) {
    // Join the two podiums behind the theatre. Keep the bay ramp and radial paths open.
    deck('arcade roof', [34, 10, 97], 216, 30, 2, trim, 12);
    deck('arcade soffit', [34, 8.8, 97], 212, 27, 0.6, lights.cove);
    deck('concourse', [34, 4.5, 101], 208, 16, 8.2, recess);
    for (let i = -5; i <= 5; i++) {
      const px = 32 + i * 19;
      block('arcade pier', [px, 4.5, 87], [2.4, 8.4, 4], stone);
      block('concourse glazing', [px, 4.6, 92.9], [16, 6.8, 0.3], lights.shop);
    }
    for (const [px, width] of [[-46, 56], [99, 86]]) {
      deck('podium', [px, 10, 60], width, 74, 2, trim, 12);
      deck('foyer', [px, 4.7, 60], width - 10, 64, 8.6, recess, 10);
      for (const side of [-1, 1]) {
        const fin = block('entry fin', [px + side * 10, 4.7, 26], [2.1, 10, 5], stone);
        fin.rotation.z = side * 0.5;
      }
      block('entry canopy', [px, 8, 25], [26, 1.1, 8], trim);
      if (wrap) {
        // Recess the doors behind the fins. The side lights turn into the lobby.
        box(root, [18, 7.2, 0.4], [px, 4, 27.4], recess, 0).name = 'entry shadow';
        for (const side of [-1, 1]) {
          block('entry lining', [px + side * 7, 3.9, 25.7], [0.5, 7, 3.5], lights.oak);
          block('entry guide', [px + side * 6.6, 3.8, 24], [0.18, 6.8, 0.2], lights.strip);
          for (const d of [1.55, 4.75]) {
            box(root, [3, 5.5, 0.15], [px + side * d, 3.15, 27.1], lights.balcony, 0).name = 'lobby door';
            box(root, [2.95, 0.12, 0.15], [px + side * d, 2.2, 26.98], silver, 0).name = 'door rail';
          }
        }
        // Air return above the sliding doors, behind the canopy light.
        box(root, [12.8, 1.4, 0.45], [px, 6.65, 27], recess, 0).name = 'return plenum';
        for (let i = -2; i <= 2; i++) {
          const vane = box(root, [12.4, 0.09, 0.36], [px, 6.65 + i * 0.25, 26.67], silver, 0);
          vane.name = 'return louvre';
          vane.rotation.x = -0.42;
        }
        block('entry light', [px, 7.38, 23], [17, 0.2, 2], lights.cove);
        for (let i = 1; i < width / 4 - 3; i++) {
          for (const side of [-1, 1]) {
            const dx = side * 2 * i;
            if (Math.abs(dx) > 10) box(root, [0.24, 5, 0.6], [px + dx, 5.9, 27.4], silver, 0).name = 'lobby fin';
          }
        }
      }
      deck('foyer lights', [px, 6, 60], width - 9, 65, 4, lights.shop, 10);
    }
  }

  const westAxis = x - 63, eastAxis = x + 79;
  // Recess only the inner edge of the west rooms to mount the stator.
  // Keep the outer facade, window plane and aperture in their R2 positions.
  const westWall = x - 46.1;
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
    const tail = extended ? (east ? 60 : 34) : east ? 41 : 33;
    const taper = extended ? 4 : 0;
    const wing = new T.Shape()
      .moveTo(-reach, tip)
      .bezierCurveTo(-reach, extended ? 4 : -5, -5, extended ? -30 : -23, tail - 12, -22 + taper)
      .quadraticCurveTo(tail, -22 + taper, tail, -13 + taper)
      .lineTo(tail, 11 - taper)
      .quadraticCurveTo(tail, 21 - taper, tail - 12, 22 - taper)
      .bezierCurveTo(-5, extended ? 27 : 23, -reach, extended ? 11 : 15, -reach, tip);
    for (const [height, thickness, scale, mat] of [
      [0, 2.3, 1, trim],
      [-1.55, 1, 0.96, lights.cove],
      [-2.45, 1.1, 0.9, silver],
    ] as const) {
      const geo = section(wing, thickness, 0.32).rotateX(-Math.PI / 2);
      // Plan Y maps to -Z on the east, +Z on the west.
      if (!east) geo.rotateY(Math.PI);
      part('canopy', geo, [core, roof + height, spine], mat).scale.set(scale, 1, scale);
    }
    if (wrap) {
      // The ceramic bevel projects 0.32 m. A narrow metal hem follows the
      // same curves, proud by 8 cm, just above the illuminated underside.
      const hem = new T.ExtrudeGeometry(wing, {
        depth: 0.22, curveSegments: 10, bevelSegments: 1, bevelSize: 0.4, bevelThickness: 0.08,
      }).translate(0, 0, -0.11).rotateX(-Math.PI / 2);
      if (!east) hem.rotateY(Math.PI);
      part('blade hem', hem, [core, roof - 0.54, spine], recess);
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
        const fan = wrap ? Math.max(0, u - 7) / (tail - 13) : 0;
        vertices.setZ(i, vertices.getZ(i) - fan * side * j * 4 + f * (-tip - side * j * 6.9));
      }
      rib.geometry.computeVertexNormals();
    }

    const outer = east ? eastAxis : westAxis;
    const levels = [25, 47, 69, 100, 119];
    let base = 0.4;
    for (const level of levels) {
      const upper = level >= 100;
      const garden = !east && (level === 47 || level === 69);
      const front = terraceFront(east, level, wrap);
      const back = east ? 104 : upper ? 112 : 108;
      const mid = (front + back) / 2;
      const w = east ? 73 : upper ? 46 : 51;
      const d = back - front;
      const corner = garden || (wrap && east && !upper) ? 6 : 10;
      // Anchor the inboard edge and walking surface as the outer lip steps back.
      const lip = extended ? (east ? 14 : upper ? 3 : 0.5) * (level === 100 || level === 47 ? 1 : 0.55) : 0;
      const axis = outer + side * lip / 2;
      const thin = wrap ? 0.9 : 0;
      deck('terrace', [axis, level + thin / 2, mid], w + lip, d, 2.8 - thin, trim, corner);
      deck('soffit', [axis, level - 1.85 + thin / 2, mid], w + lip - 3, d - 3, 1 + thin, recess, corner - 1);
      deck('fascia', [axis, level - 2.65, mid], w + lip - 5, d - 5, 0.8, silver, corner - 2);
      if (wrap) {
        // Stop at the tangencies so the joints never float off rounded corners.
        const span = w + lip - 2 * corner;
        const face = mid - d / 2;
        box(root, [span, 0.14, 0.16], [axis, level, face], silver, 0).name = 'slab trim';
        const panels = Math.ceil(span / 8);
        for (let i = 1; i < panels; i++) {
          const joint = axis + span * (i / panels - 0.5);
          box(root, [0.1, 1.08, 0.1], [joint, level + 0.45, face], recess, 0).name = 'slab joint';
        }
      }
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
        if (wrap) {
          // A secondary steel Y carries each fascia from the face of the stone fork.
          const rise = h * 0.58 - 2.85;
          for (const target of [5.5, toe - 4.5]) {
            const run = side * (target - foot);
            const brace = box(root, [0.72, Math.hypot(run, rise), 0.84],
              [core + side * foot + run / 2, level - 2.85 - rise / 2, end - 2.55], silver, 0);
            brace.name = 'fork brace';
            brace.rotation.z = -Math.atan2(run, rise);
          }
          box(root, [6.4, 1.2, 5.4], [core + side * foot, base + h * 0.42, end], recess, 0).name = 'fork collar';
        }
      }
      if (garden && (!wrap || level === 47)) {
        // The terraced front recedes while the service core stays in place.
        const face = level === 69 ? 48.7 : 48;
        deck('gallery', [outer, level + 10, (94 + face) / 2], 30, 94 - face, 18, recess, 4);
      } else if (!upper && !wrap) {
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
          .quadraticCurveTo(32, 8, 53 + overhang, 11)
          .lineTo(36, 11)
          .quadraticCurveTo(25, 10, 15, 0);
        member('studio brace', brace, 120, end, 5, stone);
      }
      deck('studio floor', [96 + overhang / 2, 131, 61], 72 + overhang, 65, 3.2, trim, 8);
    } else {
      if (wrap) {
        deck('bay sill', [-57, 131, 42], 36, 11, 3, trim);
        deck('bay hood', [-57, 158, 42], 36, 11, 2, trim);
      }
      deck('forum floor', [(westWall - 59.5) / 2, 131, 78], westWall + 59.5, 69, 2.4, trim, 10);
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
    if (east) {
      deck('transfer', [outer, 165.5, spine], 64, 60, 2.4, trim);
      for (const h of [0, 1]) {
        const width = 57 - h * 8 + (extended ? 14 - h * 5 : 0);
        if (!wrap) {
          block('capsule', [outer, 171 + h * 10, spine], [width, 10, 56 - h * 9], stone, 4);
          block('ribbon', [outer, 171 + h * 10, spine - 1], [width + .3, 5, 56 - h * 9], recess, 2);
        }
        deck('cap slab', [outer, 175.7 + h * 10, spine], width + 2, 58 - h * 9, 1.5, trim);
      }
    } else {
      deck('cap slab', [-45, 174.4, 76], 24, 63, 1.5, trim);
    }
    // Perimeter roof supports rise out of the stepped upper rooms.
    for (const end of [spine - 12, spine + 12]) {
      const top = east ? 185 : 174;
      const shoulder = new T.Shape()
        .moveTo(9, 0)
        .lineTo(15, 0)
        .quadraticCurveTo(21, roof - top - 5, tail - 7, roof - top - 2.7)
        .lineTo(22, roof - top - 2.7)
        .quadraticCurveTo(12, roof - top - 6, 9, 0);
      member('shoulder', shoulder, top, end, 3.6, stone);
    }
  }
  for (const side of [-1, 1]) frame(side);
  const signals = wrap ? fujiSignals() : undefined;
  const { vehicles, aircraft, waiting, update: moveTransit } = transit(root, silver, recess, batch, lights, wrap, signals);
  deck('studio base', [77, 125, 64], 26, 50, 12, recess);
  deck('west base', [(westWall - 50) / 2, 125, 79], westWall + 50, 50, 12, recess);
  deck('studio roof', [96 + overhang / 2, 164, 61], 71 + overhang, 64, 3.2, trim, 8);
  const studio: typeof hall.spots = [];
  const signal = mediaRooms(root, silver, recess, studio, lights, overhang, wrap, signals);
  const gardens = publicGardens(root, westAxis, eastAxis, x, deck, silver, recess, lights, wrap);
  if (wrap) shadeTerraces(root, lights, silver);
  const vent = (part: T.Object3D) => part.name === 'sphere vent';
  const panels = batch && wrap ? bake(root, vent) : root.children.filter(vent);
  const lift = buildLift(root, centre, radius, stationY, silver, batch);
  if (batch) for (const panel of panels) {
    // bake stores world coordinates. Restore the hinge at the globe centre.
    (panel as T.Mesh).geometry.translate(-centre.x, -centre.y, -centre.z);
    panel.name = 'sphere vent';
    root.add(panel);
  }
  root.add(aircraft);
  for (const { body } of vehicles) root.add(body);
  // bake() enables shadows for every batch, including the transparent skins.
  root.traverse(part => {
    if (part instanceof T.Mesh && part.material.transparent) part.castShadow = false;
  });
  const walks: Walk[] = [-1, 1].map((s) => ({
    crowd: 'public',
    curve: new T.LineCurve3(new T.Vector3(x + s * 6, stationY, z), new T.Vector3(x + s * 43, stationY, z)),
  }));
  const building = { seconds: 0, height: 0 };
  const theatreMotion = { ...building };
  const occupants = {
    walks: [
      ...walks.map(w => ({ ...w, motion: building })),
      ...hall.walks.map(w => ({ ...w, motion: theatreMotion })),
      ...gardens.walks.map(w => ({ ...w, motion: building })),
    ],
    spots: [
      ...hall.spots.map(s => ({ ...s, motion: theatreMotion })),
      ...[...studio, ...gardens.spots, ...waiting].map(s => ({ ...s, motion: building })),
    ],
    rides: [],
  };

  function update(seconds: number, reduced = false, night = 0) {
    lights.update(night);
    // Keep strolls continuous across mechanical cycles. A seek needs no previous frame.
    const time = reduced ? 0 : seconds;
    building.seconds = theatreMotion.seconds = time;
    theatreMotion.height = lift.update(time);
    const clock = T.MathUtils.euclideanModulo(time, tripSeconds);
    moveTransit(clock);
    signals?.broadcast(clock);
    const aperture = T.MathUtils.smoothstep(Math.min(clock, tripSeconds - clock), 6, 15);
    for (const panel of panels) {
      panel.position.copy(centre);
      panel.position.y += theatreMotion.height;
      panel.rotation.y = aperture * 0.19;
    }
    const phase = 2 * Math.PI * clock;
    field.emissiveIntensity = 0.85 + 0.45 * Math.cos(phase / 5);
    signal.forEach((light, i) => {
      light.emissiveIntensity = 0.75 + 0.65 * Math.sin(phase / 4 - i * 2 * Math.PI / 3);
    });
  }
  update(0);
  return Object.assign(root, {
    update,
    aircraft,
    lights,
    field,
    signal,
    lift,
    vehicles,
    occupants,
  });
}
