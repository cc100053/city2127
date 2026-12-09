// The common frame of a surrounding laid on the city (surroundings-27 Phase B): finishes cut to an outline and draped on one height field, in
// numbered layers that never fight for depth, props baked by material, everything hung under its model so it shows and fades with it. What is
// laid, and why, belongs to each site's own file; nothing here places a prop.
import * as T from 'three';
import { bake, paint } from './cityRig.ts';
import { drapedPolygon, skirt, type Height, type P2 } from './drapedGround.ts';

const order = new WeakMap<T.Material, number>();
/** A flat finish in layer `k` (1 and up) over the base ground: a higher layer always shows over a lower one. */
export function layer(color: T.ColorRepresentation, k: number, roughness = .8) { return asLayer(paint(color, roughness), k); }
/** A finish that gives its own light, e.g. a guide line. */
export function glowLayer(color: T.ColorRepresentation, k: number, emissive = .5) { return asLayer(new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: emissive, roughness: .5 }), k); }
function asLayer<M extends T.Material>(m: M, k: number) {
  order.set(m, k);
  return Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -2 * k, polygonOffsetUnits: -2 * k, depthWrite: false });
}
export const smooth = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };
/** Metres from (x, z) to the open path. */
export function pathDistance(path: readonly P2[], x: number, z: number) {
  let d = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], l = (bx - ax) ** 2 + (bz - az) ** 2, u = l ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)) : 0;
    d = Math.min(d, Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u));
  }
  return d;
}
/** A smooth line through the points. */
export const curve = (points: readonly P2[], n = 40): P2[] => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getPoints(n).map(p => [p.x, p.z]);

/** A surrounding called `name` on the ground `y`. `lay` puts a finish down, `wall` closes an edge that stands over its neighbour, `at` gives a
 *  group standing on the ground for a prop; `finish` bakes it all. Coordinates are the caller's own frame. */
export function groundKit(name: string, y: Height) {
  const root = new T.Group(), kit = new T.Group();
  root.name = name; root.userData.laidOnGround = true;
  return {
    root, kit,
    lay(poly: readonly P2[], m: T.Material, keep?: Height, step = 2) {
      const k = order.get(m) ?? 0, mesh = new T.Mesh(drapedPolygon(poly, y, .03 + Math.min(k, 8) * .004, step, keep), m);
      mesh.receiveShadow = true; kit.add(mesh);
    },
    wall(path: readonly P2[], m: T.Material, bottom: number, loop = false) { kit.add(new T.Mesh(skirt(path, y, bottom, loop, .03), m)); },
    at(x: number, z: number, yaw = 0, lift = .04) { const g = new T.Group(); g.position.set(x, y(x, z) + lift, z); g.rotation.y = yaw; kit.add(g); return g; },
    finish() {
      for (const mesh of bake(kit)) { const k = order.get(mesh.material as T.Material); if (k) { mesh.castShadow = false; mesh.renderOrder = k / 100; } root.add(mesh); }
      return root;
    },
    /** Sets a group built in world metres into the frame of `model`, which is already placed. */
    under(model: T.Object3D) { model.updateWorldMatrix(true, false); root.applyMatrix4(model.matrixWorld.clone().invert()); return root; },
  };
}
