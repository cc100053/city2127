import type { FujiSignals } from './fujiSignals.ts';
import type { Spot } from './occupants.ts';
import type { FujiLighting } from './fujiLighting.ts';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { bake, box, dark, futureLight, membrane, trim, warm } from './cityRig.ts';
import { AIR_SCALE, wingedAirTaxiParts } from './mobility.ts';
import { gardenLevels } from './fujiGarden.ts';

type XYZ = [number, number, number];
const along = new T.Vector3(1, 0, 0);
const west = -18, east = 51, high = 101.4;
const low = [gardenLevels[1].y, gardenLevels[0].y];
const axisHeight = 1.55, inset = 5;

// The level ends carry the whole rigid car before the gradient changes.
function alignment(i: number) {
  const z = i ? 47.5 : 34.5;
  const a = new T.Vector3(west, (i ? high : low[0]) + axisHeight, z);
  const b = new T.Vector3(east, (i ? low[1] : high) + axisHeight, z);
  const start = a.clone().addScaledVector(along, inset);
  const end = b.clone().addScaledVector(along, -inset);
  const rise = start.clone().addScaledVector(along, 3.3);
  const fall = end.clone().addScaledVector(along, -3.3);
  const span = new T.CurvePath<T.Vector3>();
  span.add(new T.LineCurve3(start, rise));
  span.add(new T.CubicBezierCurve3(rise, rise.clone().addScaledVector(along, 21),
    fall.clone().addScaledVector(along, -21), fall));
  span.add(new T.LineCurve3(fall, end));
  const track = new T.CurvePath<T.Vector3>();
  track.add(new T.LineCurve3(a, start));
  track.add(span);
  track.add(new T.LineCurve3(end, b));
  return { span, track };
}

// A five-second stop centred on each endpoint, with zero arrival/departure speed.
export function stopPosition(seconds: number) {
  const t = T.MathUtils.euclideanModulo(seconds, 40);
  return T.MathUtils.smoothstep(Math.min(t, 40 - t), 2.5, 17.5);
}

export function transit(root: T.Group, silver: T.Material, recess: T.Material, batch: boolean, lights: FujiLighting, halls = false, signals?: FujiSignals) {
  const glass = membrane.clone();
  glass.opacity = 0.21;
  glass.depthWrite = false;
  const vehicles: { body: T.Group; path: T.Curve<T.Vector3>; offset: number; place: (target: T.Object3D, t: number) => void }[] = [];
  const waiting: Spot[] = [];
  function slab(name: string, size: XYZ, at: XYZ, mat: T.Material, r = 0, parent = root) {
    const mesh = r ? new T.Mesh(new RoundedBoxGeometry(...size, 2, r), mat) : box(parent, size, at, mat, 0);
    mesh.position.set(...at);
    mesh.name = name;
    if (r) parent.add(mesh);
    return mesh;
  }
  function vehicle(name: string, path: T.Curve<T.Vector3>, size: XYZ, offset: number) {
    const body = new T.Group();
    body.name = name;
    const [w, h, d] = size;
    slab('panorama', size, [0, 0, 0], dark, 0.64, body);
    for (const s of [-1, 1]) {
      slab('shell', [w + 0.12, 0.64, d + 0.1], [0, s * (h / 2 - 0.23), 0], trim, 0.32, body);
      slab('stripe', [w - 0.7, 0.14, d + 0.14], [0, s * (h / 2 - 0.55), 0], warm, 0, body);
      slab('divider', [0.12, h - 0.8, d + 0.04], [s * w * 0.18, 0, 0], silver, 0, body);
    }
    if (batch) body.add(...bake(body));
    function place(target: T.Object3D, fraction: number) {
      path.getPointAt(fraction, target.position);
      if (path instanceof T.CurvePath) target.quaternion.setFromUnitVectors(along, path.getTangentAt(fraction));
    }
    place(body, stopPosition(offset));
    vehicles.push({ body, path, place, offset });
  }

  for (const i of [0, 1]) {
    const { span, track } = alignment(i);
    const skin = new T.Mesh(new T.TubeGeometry(span, 80, 2.65, 24), glass);
    skin.name = 'tube';
    root.add(skin);
    // Offset in the moving cross-section, keeping both sills parallel on the grade.
    for (const s of [-1, 1]) {
      const points = span.getSpacedPoints(80).map((p, k) => {
        const tangent = span.getTangentAt(k / 80);
        return p.add(new T.Vector3(tangent.y * 1.95, -tangent.x * 1.95, s * 1.8));
      });
      const rail = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 80, 0.14, 8), lights.guide);
      signals?.address(rail, null, i);
      rail.name = 'tube';
      root.add(rail);
    }
    const count = Math.ceil(span.getLength() / 7);
    for (let j = 0; j <= count; j++) {
      const t = j / count;
      const collar = new T.Mesh(new T.TorusGeometry(2.69, 0.13, 8, 32), silver);
      collar.name = 'coupling';
      span.getPointAt(t, collar.position);
      collar.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), span.getTangentAt(t));
      collar.scale.z = j === 0 || j === count ? 5 : 2;
      root.add(collar);
    }
    const offset = i ? 15 : 0;
    vehicle('tube car', track, [5.8, 2.6, 2.5], offset);
    signals?.line(i, offset, span.getLength(), inset);

    const x = i ? east : west, out = i ? 1 : -1;
    const shaft = 41;
    for (const y of [low[i], high]) {
      const z = (y === high) === Boolean(i) ? 34.5 : 47.5;
      const side = Math.sign(shaft - z);
      const lamp = (side < 0 ? 2 : 0) + i;
      slab('platform', [10, 1.2, 10], [x, y - 0.6, z], trim, 0.5);
      slab('station keel', [9, 0.7, 8], [x, y - 1.5, z], recess, 0.3);
      slab('station canopy', [10, 0.8, 10], [x, y + 4.9, z], trim, 0.38);
      slab('station light', [9, 0.12, 8], [x, y + 4.46, z], warm);
      slab('screen', [9.4, 4.5, 0.12], [x, y + 2.25, z - side * 4.65], glass);
      for (const s of [-1, 1]) {
        slab('portal', [0.65, 4.6, 0.52], [x - out * 4.55, y + 2.3, z + s * 3.1], silver);
        const edge = slab('platform edge', [9, 0.04, 0.16], [x, y + 0.02, z + s * 1.68], futureLight);
        signals?.address(edge, lamp, 2);
        slab('post', [0.4, 4.5, 0.4], [x + out * 4.6, y + 2.25, z + s * 4.5], recess);
      }
      // Flush transfer to the adjoining terrace, extending to the west upper floor's rounded corner.
      const run = y === high ? (i ? 7 : 16) : 1.8;
      const mid = x + out * (4.8 + run / 2);
      const gate = y === high ? z + 2 : z + side;
      if (halls) {
        // Keep the lift side and the car corridor clear. The long canopy
        // follows the transfer walk from the tube mouth into the terrace.
        const throat = x - out * 4.95;
        // Concentric portal bands sit outside the tube skin and its coupling.
        for (const [radius, width, mat] of [[3.02, 0.26, trim], [2.87, 0.065, lights.guide]] as const) {
          const ring = new T.Mesh(new T.TorusGeometry(radius, width, 8, 40), mat);
          if (mat === lights.guide) signals?.address(ring, lamp, 2);
          ring.name = 'arrival rim';
          ring.rotation.y = Math.PI / 2;
          ring.position.set(throat - out * 0.28, y + axisHeight, z);
          root.add(ring);
        }
        const length = run + 10;
        const axis = x + out * run / 2;
        slab('hall roof', [length + 1, 0.65, 9.8], [axis, y + 5.5, z], trim, 0.32);
        slab('hall fascia', [length, 0.36, 9.76], [axis, y + 5.08, z], recess);
        const cove = slab('platform cove', [9.7, 0.16, 0.22], [x, y + 4.36, z - side * 4.67], lights.strip);
        signals?.address(cove, lamp, 2);
        for (const s of [-1, 1]) {
          slab('portal cheek', [0.7, 4.4, 1.5], [throat, y + 2.2, z + s * 4], lights.oak);
          slab('platform soffit', [9.6, 0.14, 0.27], [x, y + 4.36, z + s * 2.6], lights.cove);
        }
        slab('hall ceiling', [run, 0.35, 8], [mid, y + 5, z], recess);
        for (const s of [-1, 1]) {
          slab('hall cove', [run, 0.16, 0.32], [mid, y + 4.76, gate + s * 1.24], lights.cove);
          slab('hall column', [0.24, 4.9, 0.24], [x + out * (4.6 + run), y + 2.45, gate + s * 1.4], silver);
          slab('hall glazing', [run, 3.52, 0.08], [mid, y + 3, gate + s * 1.4], glass);
          slab('wayfinding', [run, 0.04, 0.14], [mid, y + 0.01, gate + s * 1.15], lights.guide);
        }
        for (let n = 0; n < 4; n++) {
          const px = x + out * (5 + (run - 0.6) * n / 3);
          slab('hall rib', [0.16, 0.2, 3.2], [px, y + 4.75, gate], silver);
        }
      }
      slab('concourse', [run, 0.8, 3.2], [mid, y - 0.41, gate], trim);
      for (const s of [-1, 1]) {
        slab('transfer glass', [run, 1.2, 0.1], [mid, y + 0.6, gate + s * 1.4], glass);
        slab('transfer rail', [run, 0.1, 0.12], [mid, y + 1.2, gate + s * 1.4], silver);
        slab('lift screen', [3, 4.4, 0.08], [x + s * 3.2, y + 2.2, z + side * 4.7], glass);
        slab('lift jamb', [0.2, 4.4, 0.2], [x + s * 1.65, y + 2.2, z + side * 4.7], recess);
      }
      if (halls) {
        for (const dx of [-0.6, 0.6])
          waiting.push({ at: new T.Vector3(x + dx, y, z - side * 3.8), yaw: side > 0 ? 0 : Math.PI,
            crowd: 'public', mode: 'talk', seated: true });
        waiting.push({ at: new T.Vector3(x - out * 2.65, y, z - side * 2.64),
          yaw: Math.atan2(-out, side), crowd: 'public', mode: 'talk' });
      }
      slab('bench', [4, 0.45, 0.65], [x, y + 0.225, z - side * 3.8], silver, 0.16);
      slab('display', [4.5, 0.75, 0.22], [x, y + 3.75, z - side * 4.48], dark);
      for (let j = -1; j <= 1; j++) {
        slab('stop marker', [0.75, 0.15, 0.26], [x + j * 1.2, y + 3.75, z - side * 4.48], j ? futureLight : warm);
      }
    }
    const height = high - low[i] + 5;
    for (const s of [-1, 1]) {
      slab('lift guide', [0.4, height, 2.8], [x + s * 1.75, low[i] + height / 2, shaft], silver);
      slab('lift light', [0.18, height, 0.14], [x + s * 1.75, low[i] + height / 2, shaft - 1.44], warm);
    }
    for (const s of [-1, 1]) {
      slab('shaft glazing', [3.45, height - 9.5, 0.08], [x, (low[i] + high + 4.5) / 2, shaft + s * 1.48], glass);
    }
    slab('lift head', [4, 0.7, 3.3], [x, high + 5, shaft], trim, 0.3);
    vehicle('express lift', new T.LineCurve3(new T.Vector3(x, low[i] + 1.6, shaft),
      new T.Vector3(x, high + 1.6, shaft)), [2.6, 2.9, 2.5], i ? 10 : 5);
  }

  // Reuse the city's full-size winged taxi, nose out towards the bay.
  slab('apron', [34, 1.8, 16], [96, high - 0.91, 19], trim, 0.85);
  slab('apron keel', [30, 1.2, 15], [96, high - 2.2, 21], recess, 0.58);
  const pad = new T.Mesh(new T.CylinderGeometry(8.6, 8.9, 0.3, 56), silver);
  pad.name = 'berth pad';
  pad.position.set(96, high + 0.15, 21);
  root.add(pad);
  const rim = new T.Mesh(new T.TorusGeometry(8.3, 0.1, 6, 64), futureLight);
  rim.name = 'berth rim';
  rim.rotation.x = Math.PI / 2;
  rim.position.set(96, high + 0.3, 21);
  root.add(rim);
  for (const s of [-1, 1]) {
    const x = 96 + s * 14;
    slab('apron guide', [0.22, 0.06, 17], [x, high + 0.03, 21], warm);
    slab('apron rail', [0.14, 1.2, 14], [x + s * 2, high + 0.6, 20], glass);
    slab('apron cap', [0.18, 0.12, 14], [x + s * 2, high + 1.2, 20], silver);
    slab('apron brace', [1.6, 2, 17], [x, high - 3.1, 26], silver, 0.6).rotation.x = -0.12;
    for (let j = 0; j < 5; j++) {
      slab('approach light', [0.45, 0.12, 0.7], [x - s, high + 0.06, 14 + j * 2.6], futureLight);
    }
  }
  slab('boarding roof', [21, 0.75, 9], [96, high + 5, 35], trim, 0.36);
  slab('boarding wall', [20, 4.7, 0.16], [96, high + 2.35, 38], glass);
  for (const x of [87, 93, 99, 105]) {
    slab('boarding pier', [0.55, 4.7, 1.5], [x, high + 2.35, 36], silver);
    slab('boarding lamp', [4.5, 0.1, 0.4], [x, high + 4.6, 32], warm);
  }
  const shell = trim.clone();
  const aircraft = new T.Group();
  const taxi = wingedAirTaxiParts(shell, dark, futureLight);
  shell.emissiveIntensity = 0.12;
  for (const piece of taxi) {
    const mesh = new T.Mesh(piece.geometry, piece.material);
    mesh.name = 'parked taxi';
    mesh.scale.setScalar(AIR_SCALE);
    mesh.rotation.y = Math.PI;
    mesh.position.set(96, high + 0.295 + 0.075 * AIR_SCALE, 21);
    aircraft.add(mesh);
  }
  if (batch) aircraft.add(...bake(aircraft));
  function update(seconds: number) {
    for (const { body, place, offset } of vehicles) place(body, stopPosition(seconds + offset));
    // Vertical takeoff, hover beyond the lip, back into the same bay before descending.
    const t = Math.min(seconds, 40 - seconds);
    aircraft.position.y = 3.2 * T.MathUtils.smoothstep(t, 3, 8);
    aircraft.position.z = -19 * T.MathUtils.smoothstep(t, 8, 18);
  }
  return { vehicles, aircraft, waiting, update };
}
