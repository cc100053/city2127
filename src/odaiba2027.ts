// 2027→2127 time jump, P3 first wiring (2026-12-05): the teammates' 2027 real-world sites (asset/models/odaiba2027-*, merged from main)
// stand in the 2027 city until the wave passes them. Every site GLB is in world position (glTF +Y up, all nodes at identity), so it
// loads at identity. Its trees (TREE27_*) and lamps (LAMP27_*) are Empties with a world pose and `height_m`: they are drawn here as one
// instanced trunk/crown and one instanced pole/head per kind.
// ponytail: the masterplan faces each site replaces (its masterplan_overlap.json) are not cut yet, so a site's paving sits on the
// masterplan ground and the Daiba station overlaps the masterplan's station box; the tree and lamp shapes are stand-ins for the kit's.
import * as T from 'three';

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
