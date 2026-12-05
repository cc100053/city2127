// 2027→2127 time jump, P3 first wiring (2026-12-05): the teammates' 2027 real-world sites (asset/models/odaiba2027-*, merged from main)
// stand in the 2027 city until the wave passes them. Every site GLB is in world position (glTF +Y up, all nodes at identity), so it
// loads at identity. Its trees (TREE27_*) and lamps (LAMP27_*) are Empties with a world pose and `height_m`: they are drawn here as one
// instanced trunk/crown and one instanced pole/head per kind.
// The masterplan faces each site replaces (its masterplan_overlap.json) move into a 2127-only root: in 2027 the guideway, piers and
// station box no longer run through the Daiba station, and the ground, roads and context blocks under the marine park and Teleport
// give way to the team's own paving.
// The 13 trees and 5 street lights Teleport's file lists (tree_/streetlight_instances_remove) are not drawn here at all: Teleport
// lies outside the district the city plants surveyed trees and lamps in (checked 2026-12-05, no instance within 8 m of any of them).
// ponytail: the tree and lamp shapes are stand-ins for the kit's.
import * as T from 'three';
import { cutOverlap, type OverlapCut } from './overlapCut.ts';
import daibaOverlap from '../asset/models/odaiba2027-daiba-station/masterplan_overlap.json';
import arenaOverlap from '../asset/models/odaiba2027-toyota-arena/masterplan_overlap.json';
import marineOverlap from '../asset/models/odaiba2027-marine-park/masterplan_overlap.json';
import teleportOverlap from '../asset/models/odaiba2027-teleport-station/masterplan_overlap.json';

/** Site GLBs and the rotation lot each one stands on in 2027 (its grey block then gives way), if any. */
export const ODAIBA_2027_SITES = [
  { name: 'z27-teleport', url: new URL('../asset/models/odaiba2027-teleport-station/odaiba2027_core_teleport.glb', import.meta.url).href },
  { name: 'z27-daiba-station', url: new URL('../asset/models/odaiba2027-daiba-station/odaiba2027_core_daiba_station.glb', import.meta.url).href },
  { name: 'z27-marine-park', url: new URL('../asset/models/odaiba2027-marine-park/odaiba2027_core_marinepark.glb', import.meta.url).href, lot: 'ne-park' },
  { name: 'z27-arena', url: new URL('../asset/models/odaiba2027-toyota-arena/odaiba2027_mid_arena.glb', import.meta.url).href },
] as const;

type Pose = { position: T.Vector3; quaternion: T.Quaternion; height: number };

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

const bark = new T.MeshStandardMaterial({ color: '#6f5a44', roughness: .9 });
const leaf = new T.MeshStandardMaterial({ color: '#5f8f4e', roughness: .85 });
const pole = new T.MeshStandardMaterial({ color: '#5d6266', roughness: .5, metalness: .6 });
const lampHead = new T.MeshStandardMaterial({ color: '#e8e6df', emissive: '#fff3d6', emissiveIntensity: .2 });
// Unit shapes 1 m tall (scaled by each Empty's height_m).
const trunk = new T.CylinderGeometry(.025, .035, .45, 6).translate(0, .225, 0);
const crown = new T.IcosahedronGeometry(.3, 1).scale(1, .9, 1).translate(0, .66, 0);
const stem = new T.CylinderGeometry(.012, .018, 1, 6).translate(0, .5, 0);
const head = new T.BoxGeometry(.09, .025, .05).translate(.035, .99, 0);

/** Loads the 2027 sites: one root per site, named after it. Browser only. */
export async function loadOdaiba2027(): Promise<{ name: string; lot?: string; root: T.Group }[]> {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  const loaded = await Promise.all(ODAIBA_2027_SITES.map(async site => {
    try {
      const gltf = await loader.loadAsync(site.url);
      const root = new T.Group();
      root.name = site.name;
      const trees: Pose[] = [], lamps: Pose[] = [];
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(object => {
        const list = /^TREE27_/.test(object.name) ? trees : /^LAMP27_/.test(object.name) ? lamps : null;
        if (list) {
          const position = new T.Vector3(), quaternion = new T.Quaternion();
          object.matrixWorld.decompose(position, quaternion, new T.Vector3());
          list.push({ position, quaternion, height: Number(object.userData.height_m) || (list === trees ? 7 : 5) });
        }
        const mesh = object as T.Mesh;
        if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = true;
      });
      root.add(gltf.scene);
      if (trees.length) root.add(instanced(`${site.name}-trees`, trees, [[trunk, bark], [crown, leaf]], 1));
      if (lamps.length) root.add(instanced(`${site.name}-lamps`, lamps, [[stem, pole], [head, lampHead]], 1));
      return { name: site.name, lot: 'lot' in site ? site.lot : undefined, root };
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
