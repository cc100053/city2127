import * as T from 'three';
import { bake, box, dark, futureLight, glass, paint, publicLight, stone, trail, trim } from './cityRig.ts';
import { INTERCHANGE } from './layout.ts';
import { BOAT_SCALE, BOATS, dockMotion } from './mobility.ts';
import { outside } from './roadRepair.ts';
import { deck } from './skyways.ts';

export type Q01Review = 'base' | 'a' | 'b' | 'c';
const { shore, yaw, pier } = INTERCHANGE;
const sin = Math.sin(yaw), cos = Math.cos(yaw);
const frame = new T.Matrix4().makeRotationY(yaw).setPosition(...shore);
const inverseFrame = frame.clone().invert();
export const q01World = (x: number, y: number, z: number) => new T.Vector3(x, y, z).applyMatrix4(frame);

export const Q01_RAMP = { width: 6.4, foot: -10.8, crest: .75, end: 2, low: -.189, high: .5 };
export const Q01_BERTH = { width: 2.8, hinge: 55.85, end: 60.65, y: .5 };
export const Q01_STAIR = { x: 12, width: 5, start: -25, end: -34, rise: .16, going: .36, steps: 12 };
const waterPlate = -.6, hullDeck = 1.1; // Same datum as mobility's un-bevelled boarding deck.
const routeInlay = new T.MeshStandardMaterial({ color: '#86dbd5', emissive: '#4ba7ae', emissiveIntensity: .45, roughness: .42 });
const stairNosing = paint('#385d64', .84);

export function q01PlantingClearance(worldX: number, worldZ: number) {
  const dx = worldX - shore[0], dz = worldZ - shore[2];
  const x = cos * dx - sin * dz, z = sin * dx + cos * dz;
  const { x: center, width, start, end } = Q01_STAIR;
  return Math.abs(x - center) < width / 2 + .35 + 2.6 && z > end - 2.6 && z < start + 2.6;
}

function span(root: T.Object3D, start: T.Vector3, end: T.Vector3, width: number, depth: number, finish: T.Material) {
  const mesh = new T.Mesh(deck(new T.LineCurve3(start, end), width, depth, 1), finish);
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return mesh;
}

function commonAccess(root: T.Object3D) {
  const { width, foot, crest, end, low, high } = Q01_RAMP;
  const point = (z: number, x = 0, lift = 0) =>
    new T.Vector3(x, T.MathUtils.lerp(low, high, Math.min(1, (z - foot) / (crest - foot))) + lift, z);
  span(root, point(foot), point(crest), width, .15, stone);
  span(root, point(crest), point(end), width, .15, stone);
  for (const side of [-1, 1]) {
    const edge = side * (width / 2 - .1);
    span(root, point(foot + .3, edge, .025), point(crest, edge, .025), .14, .02, routeInlay);
    span(root, point(crest, edge, .025), point(end, edge, .025), .14, .02, routeInlay);
    for (const z of [-6.5, -3.5, .75, 2]) {
      const post = point(z, edge, .45);
      box(root, [.09, .9, .09], [post.x, post.y, post.z], trim, 0);
    }
    span(root, point(-6.5, edge, .94), point(crest, edge, .94), .1, .09, trim);
    span(root, point(crest, edge, .94), point(end, edge, .94), .1, .09, trim);
  }
  box(root, [8.8, .025, 3], [0, .512, 3.55], stone, 0);
  for (const x of [-2.25, 2.25]) box(root, [.22, .025, 45], [x, .519, 25.15], routeInlay, 0);
}

function airLanding(root: T.Object3D) {
  const deckY = INTERCHANGE.deck - 1.2;
  box(root, [3.05, .025, 2.65], [5.4, .514, 40], stone, 0);
  for (const z of [38.7, 41.3]) {
    box(root, [2.95, .06, .12], [5.4, .56, z], routeInlay, 0);
    box(root, [.18, 2.65, .17], [6.8, 1.84, z], trim);
    box(root, [.19, 2.45, .055], [6.72, 1.84, z], futureLight, 0);
    box(root, [6.8, .025, .14], [10.3, deckY + .026, z], routeInlay, 0);
  }
  box(root, [1.5, .25, 3.15], [6.65, 3.2, 40], trim);
  // A ground-side threshold and its mate on the landing disc, both on the existing lift axis.
  box(root, [2.6, .15, .15], [8.2, deckY + .13, 38.55], publicLight, 0);
}

export function boatBoarding(time: number) {
  const { settle } = dockMotion(time);
  const travel = T.MathUtils.smootherstep(settle, 0, 1);
  const reach = T.MathUtils.smootherstep(settle, .9, 1);
  const bob = Math.sin(time * 1.1 + BOATS + 1) * .08;
  return {
    y: T.MathUtils.lerp(Q01_BERTH.y, waterPlate + hullDeck * BOAT_SCALE + bob, travel),
    reach,
  };
}

function boatLanding(root: T.Object3D) {
  const { width, hinge, end, y } = Q01_BERTH;
  for (const x of [-1.58, 1.58]) {
    box(root, [.27, 1.7, 2.5], [x, 1.35, 54.64], trim);
    box(root, [.035, .06, 2.45], [x, 2.24, 54.64], routeInlay, 0);
    box(root, [.55, 1.1, .38], [x, .05, 56.12], dark);
  }
  const lift = new T.Group(), bridge = new T.Group();
  lift.position.z = hinge;
  root.add(lift);
  box(lift, [width, .14, 2.4], [0, -.07, -1.16], stone);
  lift.add(bridge);
  box(bridge, [width, .09, end - hinge], [0, -.015, (end - hinge) / 2], trim, 0);
  for (const x of [-1.33, 1.33]) box(bridge, [.1, .05, end - hinge], [x, .05, (end - hinge) / 2], routeInlay, 0);
  // The platform aligns to the boat deck before the telescoping bridge passes the pier edge.
  return (time: number) => {
    const boarding = boatBoarding(time);
    lift.position.y = boarding.y;
    bridge.scale.z = Math.max(.001, boarding.reach);
  };
}

function underpass(root: T.Object3D) {
  const { x, width, start, end, rise, going, steps } = Q01_STAIR;
  const kioskWidth = width + .7, low = -rise * steps;
  box(root, [kioskWidth, .2, 5.55], [x, -.088, start + 2.725], stone, 0);
  for (let i = 0; i < steps; i++) {
    const y = -(i + 1) * rise;
    const z = start - (i + .5) * going;
    box(root, [width, .2, going + .01], [x, y - .1, z], stone, 0);
    box(root, [width - .22, .03, .10], [x, y + .014, z + going / 2 - .062], stairNosing, 0);
  }
  const landingStart = start - steps * going;
  box(root, [width, .25, landingStart - end + .1], [x, low - .125, (landingStart + end) / 2], stone, 0);
  for (const side of [-1, 1]) {
    const edge = x + side * (width / 2 + .17);
    box(root, [.34, 2.6, start - end + .4], [edge, -.96, (start + end) / 2], trim, 0);
    box(root, [.55, .13, start - end + .48], [edge, .4, (start + end) / 2], trim);
    span(root, new T.Vector3(edge - side * .18, .72, start), new T.Vector3(edge - side * .18, low + .72, landingStart), .09, .07, routeInlay);
    for (const z of [end + .3, end + 2.7]) box(root, [.22, 3.3, .22], [edge, 1.55, z], trim);
  }
  box(root, [kioskWidth + .8, .25, 3.6], [x, 3.3, end + 1.4], trim);
  box(root, [kioskWidth - .38, 1, .11], [x, 2.65, end + 3.21], glass, 0);
  box(root, [width, 2.8, .22], [x, low + 1.4, end - .12], dark, 0);
  box(root, [2.9, .12, .12], [x, .37, end + .02], publicLight, 0);
}

type Cut = { x: readonly [number, number]; z: readonly [number, number] };
function maskMaterial(material: T.Material, cut: Cut) {
  const compile = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey.bind(material);
  const [minX, maxX] = cut.x, [minZ, maxZ] = cut.z;
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    const varying = 'varying vec2 q01Position;';
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + varying)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nq01Position = (modelMatrix * vec4(transformed, 1.)).xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + varying)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec2 q01Delta = q01Position - vec2(${shore[0].toFixed(1)}, ${shore[2].toFixed(1)});
        vec2 q01Local = mat2(${cos}, ${sin}, ${-sin}, ${cos}) * q01Delta;
        if (q01Local.x > ${minX.toFixed(3)} && q01Local.x < ${maxX.toFixed(3)}
          && q01Local.y > ${minZ.toFixed(3)} && q01Local.y < ${maxZ.toFixed(3)}) discard;`);
  };
  material.customProgramCacheKey = () => `${key()}|q01-${minX}-${maxX}-${minZ}-${maxZ}`;
  material.needsUpdate = true;
}

/** Cut only the survey triangles over C's well, preserving the district's original terrain material and normals. */
export function cutQ01Terrain(terrain: T.Mesh) {
  const { x, width, start, end } = Q01_STAIR;
  const left = x - width / 2, right = x + width / 2;
  terrain.updateWorldMatrix(true, false);
  const toSite = inverseFrame.clone().multiply(terrain.matrixWorld), toTerrain = toSite.clone().invert();
  const geometry = terrain.geometry, positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal');
  const position = Array.from(positions.array), normal = Array.from(normals.array), index: number[] = [];
  const source = geometry.index;
  const triangulate = (piece: T.Vector3[], triangle: T.Triangle, directions: T.Vector3[]) => {
    const weights = new T.Vector3(), n = new T.Vector3();
    const vertices = piece.map(point => {
      triangle.getBarycoord(point, weights);
      n.copy(directions[0]).multiplyScalar(weights.x).addScaledVector(directions[1], weights.y).addScaledVector(directions[2], weights.z);
      const next = position.length / 3;
      position.push(...point.clone().applyMatrix4(toTerrain).toArray());
      normal.push(...n.normalize().toArray());
      return next;
    });
    for (let i = 1; i < vertices.length - 1; i++) index.push(vertices[0], vertices[i], vertices[i + 1]);
  };
  const sides = [(v: T.Vector3) => left - v.x, (v: T.Vector3) => v.x - right, (v: T.Vector3) => end - v.z, (v: T.Vector3) => v.z - start];
  for (let i = 0; i < (source?.count ?? positions.count); i += 3) {
    const ids = source ? [source.getX(i), source.getX(i + 1), source.getX(i + 2)] : [i, i + 1, i + 2];
    const vertices = ids.map(id => new T.Vector3().fromBufferAttribute(positions, id).applyMatrix4(toSite));
    if (sides.some(side => vertices.every(v => side(v) >= 0))) {
      index.push(...ids);
      continue;
    }
    const pieces = outside(vertices, sides), triangle = new T.Triangle(vertices[0], vertices[1], vertices[2]);
    const directions = ids.map(id => new T.Vector3().fromBufferAttribute(normals, id));
    for (const piece of pieces) triangulate(piece, triangle, directions);
  }
  const cut = geometry.clone();
  cut.setIndex(index);
  cut.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  cut.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  terrain.geometry = cut;
}

function openUnderpass(scene: T.Scene, water: T.Material) {
  const { x, width, start, end } = Q01_STAIR;
  const opening = { x: [x - width / 2, x + width / 2], z: [end, start] } satisfies Cut;
  const terrain = scene.getObjectByName('TERRAIN_LOW_DENSITY');
  if (terrain instanceof T.Mesh) cutQ01Terrain(terrain);
  maskMaterial(water, opening);
  const waterfront = scene.getObjectByName('skyways');
  waterfront?.traverse(object => {
    if (!(object instanceof T.Mesh) || object.material !== trail) return;
    object.material = trail.clone();
    maskMaterial(object.material, { x: [x - 2.95, x + 2.95], z: [-22.5, -19.85] });
  });
}

export function buildQ01Review(option: Exclude<Q01Review, 'base'>) {
  const root = new T.Group();
  root.name = 'q01-shore-interchange-review';
  root.position.set(...shore);
  root.rotation.y = yaw;
  const shared = new T.Group(), branch = new T.Group();
  shared.name = 'q01-shared-ramp';
  branch.name = `q01-${option}-connection`;
  root.add(shared, branch);
  commonAccess(shared);
  shared.add(...bake(shared));
  if (option === 'b') return { root, update: boatLanding(branch) };
  if (option === 'a') airLanding(branch);
  else underpass(branch);
  branch.add(...bake(branch));
  return { root };
}

export function q01Camera(view: string | null, option: Q01Review) {
  const shot = (position: [number, number, number], target: [number, number, number]) => ({ position, target });
  if (view === 'shore') return shot([-74, 22, -280], [-98, .5, -238]);
  if (view === 'plan') return shot([-120, 144, -291], [-104, 0, -256]);
  if (view === 'detail') {
    if (option === 'a') return shot([-113, 51, -329], [-126, 21, -276]);
    if (option === 'b') return shot([-117, 15, -312], [-132, 1, -292]);
    if (option === 'c') return shot([-99, 29, -233], [-89, -.5, -213]);
  }
  return shot([-119, 105, -393], [-109, 10, -263]);
}

export function startQ01Review(scene: T.Scene, water: T.Material, option: Q01Review) {
  if (option === 'base') return;
  const review = buildQ01Review(option);
  if (option === 'c') openUnderpass(scene, water);
  scene.add(review.root);
  return review.update;
}
