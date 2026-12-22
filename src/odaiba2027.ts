import { fitBoardwalk } from './boardwalk27.ts';
import {fitTrench,westHatching,medianReturns} from './trench27.ts';
import {onRoad,clearHotelJunction} from './roadEdges27.ts';
import { cleared27, fitShore } from './shore27.ts';
// 2027→2127 time jump: the team's 2027 Odaiba. `loadCity2027` brings the whole city (asset/models/odaiba2027, rex 2026-12-09), the 2027
// side of the jump. The rest of this file is its fallback, used only when one of the city's GLBs fails to load: the four sites of the
// first wiring (2026-12-05, asset/models/odaiba2027-*) standing in today's city.
// Every GLB is in world position (glTF +Y up, all nodes at identity), so it
// loads at identity. Its trees (TREE27_*) and lamps (LAMP27_*) are Empties with a world pose and `height_m`: the trees are
// drawn as one instanced mesh per variety (src/trees2027.ts), the lamps as one instanced pole/head.
// The masterplan faces each site replaces (its masterplan_overlap.json) move into a 2127-only root: in 2027 the guideway, piers and
// station box no longer run through the Daiba station, and the ground, roads and context blocks under the marine park and Teleport
// give way to the team's own paving.
// The 13 trees and 5 street lights Teleport's file lists (tree_/streetlight_instances_remove) are not drawn here at all: Teleport
// lies outside the district the city plants surveyed trees and lamps in (checked 2026-12-05, no instance within 8 m of any of them).
import * as T from 'three';
import { cutOverlap, type OverlapCut } from './overlapCut.ts';
import { plantTrees, type TreePose } from './trees2027.ts';
import daibaOverlap from '../asset/models/odaiba2027-daiba-station/masterplan_overlap.json' with { type: 'json' };
import arenaOverlap from '../asset/models/odaiba2027-toyota-arena/masterplan_overlap.json' with { type: 'json' };
import marineOverlap from '../asset/models/odaiba2027-marine-park/masterplan_overlap.json' with { type: 'json' };
import teleportOverlap from '../asset/models/odaiba2027-teleport-station/masterplan_overlap.json' with { type: 'json' };

/** Site GLBs and the rotation lot each one stands on in 2027 (its grey block then gives way), if any. */
export const ODAIBA_2027_SITES = [
  { name: 'z27-teleport', url: new URL('../asset/models/odaiba2027-teleport-station/odaiba2027_core_teleport.glb', import.meta.url).href },
  { name: 'z27-daiba-station', url: new URL('../asset/models/odaiba2027-daiba-station/odaiba2027_core_daiba_station.glb', import.meta.url).href },
  { name: 'z27-marine-park', url: new URL('../asset/models/odaiba2027-marine-park/odaiba2027_core_marinepark.glb', import.meta.url).href, lot: 'ne-park' },
  { name: 'z27-arena', url: new URL('../asset/models/odaiba2027-toyota-arena/odaiba2027_mid_arena.glb', import.meta.url).href },
] as const;

/** The whole 2027 city: Fuji TV, the core and the middle distance. All three or none. */
export const ODAIBA_2027_CITY = [
  { name: 'z27-city-fuji', url: new URL('../asset/models/odaiba2027/odaiba2027_fuji.glb', import.meta.url).href },
  { name: 'z27-city-core', url: new URL('../asset/models/odaiba2027/odaiba2027_core.glb', import.meta.url).href },
  { name: 'z27-city-mid', url: new URL('../asset/models/odaiba2027/odaiba2027_mid.glb', import.meta.url).href },
] as const;

type Pose = { position: T.Vector3; quaternion: T.Quaternion; height: number };
/** Metres for an Empty without `height_m` (the masterplan's trees and lights carry a kind and a scale instead). */
const HEIGHTS: Record<string, number> = { TREE27_columnar: 11, TREE27_waterfront: 8, TREE27_compact: 6.5, TREE27_round: 8, TREE27_grove: 9,
  LAMP27_road: 8, LAMP27_pedestrian: 4.5, LAMP27_bollard: 1 };
/** Height of a TREE27_/LAMP27_ Empty: its own `height_m`, or its kind's times its scale. */
export const emptyHeight = (name: string, data: { height_m?: unknown }, scale: number) =>
  Number(data.height_m) || (HEIGHTS[name.match(/^(?:TREE|LAMP)27_[a-z]+/)?.[0] ?? ''] ?? (name.startsWith('TREE') ? 7 : 5)) * scale;

/** Share of its night glow a 2027 window, sign or lamp keeps at `dark` (0 noon, 1 night): the GLBs author them fully lit. */
export const glow2027 = (name: string, dark: number) => T.MathUtils.lerp(/signs/.test(name) ? .35 : .04, 1, T.MathUtils.smoothstep(dark, .15, .8));

function instanced(name: string, poses: Pose[], parts: [T.BufferGeometry, T.Material][], unit: number) {
  const group = new T.Group();
  group.name = name;
  const m = new T.Matrix4(), s = new T.Vector3();
  for (const [geometry, material] of parts) {
    const mesh = new T.InstancedMesh(geometry, material, poses.length);
    poses.forEach((pose, i) => { const k = pose.height / unit; mesh.setMatrixAt(i, m.compose(pose.position, pose.quaternion, s.set(k, k, k))); });
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}

const pole = new T.MeshStandardMaterial({ color: '#5d6266', roughness: .5, metalness: .6 });
const lampHead = new T.MeshStandardMaterial({ color: '#e8e6df', emissive: '#fff3d6', emissiveIntensity: .2 });
/** WP4 night (rex 2026-12-12), 0 by day and 1 at night: the windows' room-by-room spread, the sphere's floodlight and the lamps' pools. */
export const night2027 = { value: 0 };
// Pools of lamplight on the ground under each lamp: a soft warm disc, additive, `night2027` × opacity (set in night()).
const poolTexture = (() => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.35, '#9a9a9a'); r.addColorStop(.7, '#2c2c2c'); r.addColorStop(1, '#000');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const texture = new T.CanvasTexture(c); texture.colorSpace = T.SRGBColorSpace; return texture;
})();
const pool = new T.MeshBasicMaterial({ color: '#ffd9a0', map: poolTexture, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
const disc = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
/** Ground pools: radius ≈ the lamp's height, on the lamp's own foot. */
function lampPools(name: string, lamps: Pose[]) {
  const mesh = new T.InstancedMesh(disc, pool, lamps.length), m = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), p = new T.Vector3();
  lamps.forEach((lamp, i) => { const r = Math.max(1.4, lamp.height * .95); mesh.setMatrixAt(i, m.compose(p.copy(lamp.position).setY(lamp.position.y + .08), q, s.set(r, 1, r))); });
  mesh.name = `${name}-pools`; mesh.renderOrder = 1; mesh.computeBoundingSphere();
  return mesh;
}
const WIN_DECL = 'varying vec3 vWinP;uniform float winNight;\n';
/** Rooms lit and unlit (WP4): at night each ~5.5 m × 3.6 m bay of a window band gets its own share of the glow (a fifth nearly off,
 *  the rest 55–135 %) and a warm or cool lamp, from a hash of its world cell; by day only dark glazing picks up the sky. */
function roomByRoom(material: T.MeshStandardMaterial) {
  const glazing = ['fj27_facade_WIN', 'hal223-glass', 'z27_glazing_WIN', 'z27_block_WIN'].includes(material.name);
  material.onBeforeCompile = shader => {
    shader.uniforms.winNight = night2027;
    shader.vertexShader = WIN_DECL + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 w=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      w=instanceMatrix*w;
      #endif
      vWinP=(modelMatrix*w).xyz;}`);
    shader.fragmentShader = WIN_DECL + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {vec2 cell=floor(vec2((vWinP.x+vWinP.z)/5.5,vWinP.y/3.6));float a=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453),b=fract(sin(dot(cell,vec2(269.5,183.3)))*43758.5453);
      vec3 room=a<.2?vec3(.05):(.55+.8*b)*mix(vec3(1.08,.95,.8),vec3(.82,.92,1.12),step(.68,fract(a*7.13)));
      totalEmissiveRadiance*=mix(vec3(1.),room,winNight);}`);
    // Dark panes in the baked facades pick up the sky above the reflected horizon.
    // The frame, opaque concrete and the night lighting keep their authored values.
    if (glazing) shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 worldNormal = inverseTransformDirection(normal,viewMatrix);
      vec3 reflected = reflect(normalize(vWinP-cameraPosition), worldNormal);
      float glass = (1.-smoothstep(.06,.19,diffuseColor.r)) * (1.-abs(worldNormal.y));
      float horizon = smoothstep(-.12,.24,reflected.y);
      vec3 sky = mix(vec3(.035,.072,.109),vec3(.17,.32,.47),horizon);
      outgoingLight += glass*(1.-winNight)*sky*.48;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => glazing ? 'z27-sky-glass' : 'z27-win-rooms';
}
/** The Fuji TV sphere floodlit from below at night (WP4): a warm wash brightest on its lower half, its titanium panels showing through. */
function floodlit(material: T.MeshStandardMaterial, centre: T.Vector3, radius: number) {
  material.onBeforeCompile = shader => {
    shader.uniforms.winNight = night2027;
    shader.vertexShader = WIN_DECL + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvWinP=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader = WIN_DECL + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {float h=(vWinP.y-${centre.y.toFixed(2)})/${radius.toFixed(2)};
      totalEmissiveRadiance+=winNight*diffuseColor.rgb*vec3(1.,.9,.74)*(.22+1.1*(1.-smoothstep(-1.,.55,h)))+winNight*vec3(.5,.62,.8)*.06*smoothstep(.4,1.,h);}`);
  };
  material.customProgramCacheKey = () => 'z27-sphere-flood';
}
// Unit shapes 1 m tall (scaled by each Empty's height_m).
const stem = new T.CylinderGeometry(.012, .018, 1, 6).translate(0, .5, 0);
const head = new T.BoxGeometry(.09, .025, .05).translate(.035, .99, 0);

/** One GLB as a root named after it, its tree and lamp Empties drawn as instances. Throws when it does not load. */
async function loadRoot({ name, url }: { name: string; url: string }) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = new T.Group();
  root.name = name;
  const trees: TreePose[] = [], lamps: Pose[] = [], scale = new T.Vector3();
  gltf.scene.updateMatrixWorld(true);
  // Trees, lamps and benches on land the shared shore gives back to the sea (shore27.ts).
  const gone: T.Object3D[] = [], at = new T.Vector3();
  gltf.scene.traverse(o => { if (/^(TREE|LAMP|PROP)27_/.test(o.name) && cleared27(o.getWorldPosition(at).x, at.z)) gone.push(o); });
  gone.forEach(o => o.removeFromParent());
  gltf.scene.traverse(object => {
    const tree = object.name.match(/^TREE27_([a-z]*)/);
    if (tree || /^LAMP27_/.test(object.name)) {
      const position = new T.Vector3(), quaternion = new T.Quaternion();
      object.matrixWorld.decompose(position, quaternion, scale);
      if (!onRoad(position)) {
        const pose = { position, quaternion, height: emptyHeight(object.name, object.userData, scale.y) };
        if (tree) trees.push({ ...pose, kind: tree[1] }); else lamps.push(pose);
      }
    }
    const mesh = object as T.Mesh;
    if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true;
  });
  if (name === 'z27-city-core') {
    fitTrench(gltf.scene);
    clearHotelJunction(gltf.scene);
    root.add(westHatching(),medianReturns());
  }
  if (name==='z27-city-core' || name==='z27-city-mid') { fitBoardwalk(gltf.scene); fitShore(gltf.scene); }
  root.add(gltf.scene);
  if (trees.length) root.add(plantTrees(`${name}-trees`, trees));
  if (lamps.length) root.add(instanced(`${name}-lamps`, lamps, [[stem, pole], [head, lampHead]], 1), lampPools(name, lamps));
  return root;
}

// The lawn's one flat green read almost black under the city's sun and grade: lifted, with slow drifts of drier and fresher grass.
function liftLawn(material: T.MeshStandardMaterial) {
  material.color.setRGB(2.5, 1.8, 2.1);
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 vLawn;\n' + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvLawn=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader = 'varying vec2 vLawn;\n' + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {vec2 p=vLawn;float n=sin(p.x*.031+sin(p.y*.023)*2.1)*sin(p.y*.037+sin(p.x*.019)*1.7),f=sin(p.x*.21+p.y*.13+n*3.)*sin(p.y*.24-p.x*.09);
      diffuseColor.rgb*=1.+vec3(.16,.09,.02)*n+.04*f;}`);
  };
  material.customProgramCacheKey = () => 'z27-lawn';
}

/** The HAL223 window, world metres: the team's opening is 9 m wide (z 55.3–64.3) and the venue's pane fills only z 58.52–64.14 of it
 *  (opening/holoCamera.js FUJI_EXIT). The rest becomes ordinary dark windows, the hollow tower behind gets a back, and the surround stands
 *  5 cm proud: the GLB's lies in one plane with a mullion and flickered. */
function venueWindow() {
  const group = new T.Group();
  group.name = 'z27-hal223-window';
  const pane = new T.MeshStandardMaterial({ color: '#314861', roughness: .22, metalness: .1 });
  // The two fixed panes share the facade's daylight reflection. Leave the flight aperture clear.
  pane.name = 'hal223-glass';
  roomByRoom(pane);
  const surround = new T.MeshStandardMaterial({ color: '#8696a1', roughness: .42, metalness: .25 }), mullion = new T.MeshStandardMaterial({ color: '#c3c4c0', roughness: .6 });
  const back = new T.MeshStandardMaterial({ color: '#0d1626', roughness: 1 });
  const box = (material: T.Material, [x0, x1]: number[], [y0, y1]: number[], [z0, z1]: number[]) => {
    const mesh = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material);
    mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const tall = [140.75, 145.25];
  const trim = new T.MeshStandardMaterial({ color: '#c4ced2', roughness: .37, metalness: .25 });
  for (const z of [55.24, 64.3]) box(trim, [-51.69, -51.65], tall, [z, z + .06]);
  box(trim, [-51.69, -51.65], [145.25, 145.33], [55.24, 64.36]);
  box(pane, [-51.02, -50.98], tall, [55.3, 58.4]);
  for (const z of [55.3, 56.85, 58.4]) box(mullion, [-51.12, -50.98], tall, [z, z + .12]);
  box(mullion, [-51.12, -50.98], tall, [64.14, 64.3]);
  for (const z of [[54.57, 55.3], [64.3, 65.02]]) box(surround, [-51.66, -51], tall, z);
  box(surround, [-51.66, -51], [145.25, 145.98], [54.57, 65.02]);
  // One-sided, facing out: the ride's camera starts behind it and looks out through it.
  const shade = new T.Mesh(new T.PlaneGeometry(10, 5.4).rotateY(-Math.PI / 2), back);
  shade.position.set(-49.5, 143, 59.8);
  group.add(shade);
  return group;
}

/** The GLB's real glass across the HAL223 opening: the fly-out passes through it. On its own material, so fading it leaves the city's other
 *  glass alone; before the time jump measures the roots, or the wave's cut clones would keep the shared one. 1 whole, 0 gone. */
export function exitGlass(roots: readonly T.Object3D[]): (level: number) => void {
  const pane = roots.map(root => root.getObjectByName('FUJI27_HAL223_glass') as T.Mesh | undefined).find(Boolean);
  if (!pane || Array.isArray(pane.material)) { console.warn('odaiba 2027: no HAL223 exit glass to fade.'); return () => {}; }
  const glass = pane.material = pane.material.clone(), full = glass.opacity;
  return level => { glass.opacity = full * level; glass.visible = level > 0; };
}

/** The team's whole 2027 city, or null when any part of it fails to load. `night(dark)` sets its windows, signs and lamps for the hour,
 *  `window(level)` the HAL223 exit glass. */
export async function loadCity2027(): Promise<{ roots: T.Group[]; night: (dark: number) => void; window: (level: number) => void } | null> {
  let roots: T.Group[];
  try { roots = await Promise.all(ODAIBA_2027_CITY.map(loadRoot)); }
  catch (error) { console.warn('odaiba 2027: the full city did not load, the stand-in 2027 stays.', error); return null; }
  const lit = new Map<T.MeshStandardMaterial, number>(), lawns = new Set<T.MeshStandardMaterial>(), rooms = new Set<T.MeshStandardMaterial>();
  let sphere: { material: T.MeshStandardMaterial; centre: T.Vector3; radius: number } | undefined;
  for (const root of roots) root.traverse(object => {
    for (const material of [(object as T.Mesh).material ?? []].flat() as T.MeshStandardMaterial[]) {
      if (/_WIN$/.test(material.name)) lit.set(material, material.emissiveIntensity);
      if (/_WIN$/.test(material.name) && !/signs/.test(material.name)) rooms.add(material);
      if (material.name === 'fj27_titan') { const box = new T.Box3().setFromObject(object); sphere = { material, centre: box.getCenter(new T.Vector3()), radius: box.getSize(new T.Vector3()).y / 2 }; }
      if (material.name === 'z27_hedge') lawns.add(material);
    }
  });
  lawns.forEach(liftLawn);
  rooms.forEach(roomByRoom);
  if (sphere) floodlit(sphere.material, sphere.centre, sphere.radius);
  roots[0].add(venueWindow());
  return { roots, window: exitGlass(roots), night(dark) {
    for (const [material, full] of lit) material.emissiveIntensity = full * glow2027(material.name, dark);
    lampHead.emissiveIntensity = .2 + 3.2 * dark;
    night2027.value = T.MathUtils.smoothstep(dark, .3, .9);
    pool.opacity = .55 * night2027.value;
  } };
}

/** Loads the 2027 sites: one root per site, named after it. Browser only. */
export async function loadOdaiba2027(): Promise<{ name: string; lot?: string; root: T.Group }[]> {
  const loaded = await Promise.all(ODAIBA_2027_SITES.map(async site => {
    try {
      return { name: site.name, lot: 'lot' in site ? site.lot : undefined, root: await loadRoot(site) };
    } catch (error) {
      console.warn(`odaiba 2027: ${site.name} not loaded.`, error);
      return null;
    }
  }));
  return loaded.filter(site => site !== null);
}

/** Takes each site's masterplan overlap out of the environment once it has loaded, into `masterplan-2127-overlap-<site>`
 *  (2127 roots: the time jump hides them ahead of the wave). Returns 2027 ground patches for `add2027`. Browser only. */
export async function cutMasterplanOverlap(scene: T.Scene): Promise<T.Group[]> {
  for (let tries = 0; tries < 240 && !scene.getObjectByName('odaiba-environment'); tries++) await new Promise(done => setTimeout(done, 500));
  const environment = scene.getObjectByName('odaiba-environment');
  if (!environment || environment.userData.overlapCut) return [];
  environment.userData.overlapCut = true;
  // The masterplan's station canopy (the refinement's 'station' mesh) is wider than the team's guideway cut: it goes with the box.
  const box = daibaOverlap.cuts.find(cut => cut.name === 'stations_box')!;
  const canopy: OverlapCut = { name: 'station_canopy', poly: box.poly, z: [11, 21], objects: ['YURIKAMOME_PHASE03C_REFINEMENT_Mesh_1'], islands: [] };
  // The marine park's cuts name no objects: their faces are TERRAIN_LOW_DENSITY's (the objects list). Teleport's file gives one plan
  // polygon and the objects inside it (LAND_MAIN, the whole island, and the instance carriers stay).
  const marine = marineOverlap.cuts.map(cut => ({ ...cut, objects: ['TERRAIN_LOW_DENSITY'], islands: [] }));
  const teleport: OverlapCut = { name: 'teleport_site', poly: teleportOverlap.cut_world[0], z: null,
    objects: ['TERRAIN_LOW_DENSITY', 'ROAD_SECONDARY', 'SIDEWALK_NETWORK', 'PHASE03C_SERVICE_AREA', 'SERVICE_BAY_MARKINGS'], islands: ['CTX_north_east_unknown'] };
  // One root per site, so each comes back when the wave reaches that site.
  const sites: [string, OverlapCut[]][] = [['daiba', [...daibaOverlap.cuts, canopy] as OverlapCut[]], ['arena', arenaOverlap.cuts as OverlapCut[]],
    ['marine-park', marine as OverlapCut[]], ['teleport', [teleport]]];
  const patches: T.Group[] = [];
  for (const [site, cuts] of sites) {
    const root = cutOverlap(environment, cuts, `masterplan-2127-overlap-${site}`);
    if (!root.children.length) continue;
    scene.add(root);
    // A ground face goes whole when its centre is inside, so some reach past the team's paving and opened holes onto the bay: in 2027
    // the same faces lie 0.3 m lower, under the paving, as part of the site (they sink with it).
    const ground = root.children.filter(piece => /^(TERRAIN|ROAD|SIDEWALK|PHASE03C_SERVICE|SERVICE_BAY)/.test(piece.name)) as T.Mesh[];
    if (!ground.length) continue;
    const patch = new T.Group();
    patch.name = `z27-ground-${site}`;
    for (const piece of ground) {
      const under = new T.Mesh(piece.geometry, piece.material);
      under.position.copy(piece.position).y -= .3; under.receiveShadow = true;
      patch.add(under);
    }
    patches.push(patch);
  }
  return patches;
}
