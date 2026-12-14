import * as T from 'three';
import { AUTHORED_LOTS as LOTS } from './layout.ts';
import { loadRotationLotModel, loadOriginalStormShelter } from './rotationLotModels.ts';
import { Q06_A, Q06_B, type Point } from './q06ShoreSite.ts';
export { q06AccessClearance } from './q06ShoreSite.ts';

export type Q06Review = 'base' | 'a' | 'b' | 'c';

export function q06ReviewState(value: string | null): Q06Review | null {
  return value === 'base' || value === 'a' || value === 'b' || value === 'c' ? value : null;
}

function envelopePlan(scene: T.Scene, option: Q06Review) {
  const c = LOTS['storm-island'];
  for (const { x, z, radius, id, color } of [
    { x: Q06_A.center[0], z: Q06_A.center[2], radius: Q06_A.radius, id: 'a', color: '#eea350' },
    { x: Q06_B.center[0], z: Q06_B.center[2], radius: Q06_B.radius, id: 'b', color: '#40efde' },
    { x: c.x, z: c.z, radius: c.size / 2, id: 'c', color: '#b990ff' },
  ]) {
    const outline = new T.Mesh(new T.RingGeometry(radius - 1.1, radius + 1.1, 160),
      new T.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, transparent: true, opacity: option === id ? .95 : .74, toneMapped: false }));
    outline.name = 'q06-plan-' + id;
    outline.rotation.x = -Math.PI / 2;
    outline.position.set(x, .48, z);
    outline.renderOrder = 40;
    scene.add(outline);
  }
}

export function q06Camera(option: Q06Review, view: string | null): {position: Point; target: Point; fov: number} {
  if (view === 'plan') return { position: [-639, 730, 437], target: [-639, 0, 424], fov: 41 };
  if (view === 'detail' && option === 'a') return { position: [-667, 120, 245], target: [-511, 10, 262], fov: 48 };
  if (view === 'detail' && option === 'b') return { position: [-614, 32, 462], target: [-605, 6, 415], fov: 50 };
  if (view === 'detail' && option === 'c') return { position: [-592, 62, 613], target: [-634, 13, 531], fov: 48 };
  return { position: [-1050, 365, 815], target: [-648, 16, 429], fov: 49 };
}

export async function mountQ06Review(scene: T.Scene, option: Q06Review, params: URLSearchParams) {
  const storm = option === 'base' ? loadOriginalStormShelter(scene) : loadRotationLotModel(scene, 'Q06',
    option === 'a' ? 'A' : option === 'b' ? 'B' : 'C', params.get('q06Lift') === 'upper');
  const settled = await Promise.all([storm, loadRotationLotModel(scene, 'Q04', 'A')]);
  for (const model of settled) model.visible = true;
  if (params.get('q06View') === 'plan') envelopePlan(scene, option);
}
