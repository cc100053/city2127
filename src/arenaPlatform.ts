// The TOYOTA ARENA's ground, kept in 2127 as an open platform off the east shore (R6 zone B, rex 2026-12-22): the outline of the 2027
// foundation, so the land stays when the wave takes the arena away. Plain paving and a little planting; its use is still to be decided.
// It opens from the waterfront walk at the sea wall's level and rises to clear the green island it overlaps (its top is at 0.8 m).
import * as T from 'three';
import { recedeBeyondDistrict } from './bayContext.ts';
import { bake, leaf, paint } from './cityRig.ts';
import { drapedPolygon, offsetPath, resample, type P2 } from './drapedGround.ts';
import { shoreLine } from './layout.ts';
import { plantTrees, type Tree } from './lotSurroundings.ts';
import { shoreRail, shoreRise, shoreWalk, shoreWall } from './shoreBank.ts';

/** The foundation's outer edge, from the shore round to the shore: `Z27_B_arena_ground` in odaiba2027_mid.glb (tests/arenaPlatform.test.ts). */
export const ARENA_EDGE: readonly P2[] = [[700, -107.97], [801.05, -107.97], [907.02, 50.94], [735.64, 165.23], [700, 165.23]];
/** x of the shore line (the parapet's inner face) along the join. */
const shoreAt = (z: number) => {
  for (let i = 1; i < shoreLine.length; i++) { const [a, b] = [shoreLine[i - 1], shoreLine[i]]; if (a[0] > 600 && z <= a[1] && z >= b[1]) return T.MathUtils.lerp(a[0], b[0], (z - a[1]) / (b[1] - a[1])); }
  return 692;
};
const NORTH = ARENA_EDGE[0][1], SOUTH = ARENA_EDGE[4][1], TOP = 1.05;
/** Where the shore's parapet opens on to the platform. */
export const onArenaPlatform = (x: number, z: number) => x > 600 && z > NORTH + .5 && z < SOUTH - .5;
const edge = resample([[shoreAt(NORTH), NORTH], ...ARENA_EDGE.slice(1, 4), [shoreAt(SOUTH), SOUTH]], 6);
const shoreSide = resample(Array.from({ length: 24 }, (_, i): P2 => { const z = T.MathUtils.lerp(SOUTH, NORTH, i / 23); return [shoreAt(z), z]; }), 6);
/** Paving height: 4 cm over the sea wall's top at the shore, then up 1 in 40 to `TOP`. */
export const platformHeight = (x: number, z: number) => { const from = .165 + shoreRise(shoreAt(z), z); return T.MathUtils.lerp(from, TOP, T.MathUtils.smoothstep(x - shoreAt(z), 1, 42)); };

/** The waterfront walk's slabs in the warm grey of the streets: 36,000 m² of the walk's own white read as an empty sheet. */
const paved = paint('#b4b0a8', .82); paved.map = shoreWalk.map; recedeBeyondDistrict(paved);

export function arenaPlatform() {
  const root = new T.Group(), kit = new T.Group(); root.name = 'arena-platform';
  const add = (g: T.BufferGeometry, m: T.Material) => { const mesh = new T.Mesh(g, m); mesh.name = 'arena-platform'; mesh.receiveShadow = true; root.add(mesh); return mesh; };
  // Travel runs from the north join round to the south one with the sea on the left, so inland is a negative offset.
  const line = (d: number) => offsetPath(edge, -d);
  const inner = line(4.2), floor = [...inner.map(([x, z], i): P2 => i === 0 || i === inner.length - 1 ? [shoreAt(z), z] : [x, z]), ...shoreSide.filter(([, z]) => z < SOUTH - 4.5 && z > NORTH + 4.5)];
  const paving = drapedPolygon(floor, platformHeight, 0, 6), p = paving.attributes.position, uv = paving.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / 4, p.getX(i) / 2.1); // the waterfront walk's slabs
  add(paving, paved);
  // Wall top, parapet and stone face down to the bed, in the sea wall's section.
  const sweep = (profile: readonly (readonly [number, number])[], m: T.Material) => {
    const at: number[] = [], rows = profile.map(([d]) => line(d));
    const y = (k: number, i: number) => profile[k][1] <= -1 ? profile[k][1] : platformHeight(...inner[i]) + profile[k][1];
    for (let k = 1; k < profile.length; k++) for (let i = 1; i < edge.length; i++) {
      const q = (r: number, j: number) => [rows[r][j][0], y(r, j), rows[r][j][1]], [a, b, c, d] = [q(k - 1, i - 1), q(k - 1, i), q(k, i), q(k, i - 1)];
      at.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.computeVertexNormals();
    g.setAttribute('uv', new T.Float32BufferAttribute(Array.from({ length: at.length / 3 }, (_, i) => [at[i * 3] / 32, at[i * 3 + 2] / 32]).flat(), 2));
    add(g, m);
  };
  sweep([[4.2, 0], [4.2, .02], [.9, .02], [0, -1.6]], shoreWall);
  sweep([[1.5, 0], [1.5, .37], [1, .37], [1, -.3]], shoreRail);
  // Beds and trees inside the two long sides, as on the walk; the middle stays open.
  const trees: Tree[] = [], bed = shoreRail;
  for (const [a, b] of [[ARENA_EDGE[1], ARENA_EDGE[2]], [ARENA_EDGE[2], ARENA_EDGE[3]]] as [P2, P2][]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (let s = 24; s + 18 < l - 16; s += 30) {
      const quad = (grow: number): P2[] => ([[s - grow, 9 - grow], [s + 18 + grow, 9 - grow], [s + 18 + grow, 13 + grow], [s - grow, 13 + grow]]).map(([u, v]) => [a[0] + dx * u - dz * v, a[1] + dz * u + dx * v]);
      const y = Math.max(...quad(0).map(q => platformHeight(...q))), box = new T.Shape(quad(.25).map(([x, z]) => new T.Vector2(x, -z)));
      const rim = new T.Mesh(new T.ExtrudeGeometry(box, { depth: .55, bevelEnabled: false }).rotateX(-Math.PI / 2), bed); rim.position.y = y - .2; kit.add(rim);
      kit.add(new T.Mesh(drapedPolygon(quad(0), () => y, .37, 6), leaf));
      for (const k of [5, 13]) trees.push({ x: a[0] + dx * (s + k) - dz * 11, y: y + .3, z: a[1] + dz * (s + k) + dx * 11, h: 5.6 + (s + k) % 4 * .3, crown: 2.2 + k % 3 * .2, form: 'round' });
    }
  }
  const beds = bake(kit); for (const mesh of beds) { mesh.name = 'arena-platform'; mesh.castShadow = mesh.receiveShadow = true; }
  root.add(...beds); plantTrees(root, trees);
  return root;
}
