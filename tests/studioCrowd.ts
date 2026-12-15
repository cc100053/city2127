// A Studio crowd read as one fleet: pedestrians draws one instanced fleet per body (src/residentCrowd.ts residentBodies), and
// person i is a slot in their body's fleet. Tests that walk a crowd by person index read it through this view.
import type { InstancedMesh, Material, Matrix4, Object3D } from 'three';
import { residentBodies } from '../src/residentCrowd.ts';

export function studioCrowd(root: Object3D, name: string) {
  const fleets = root.children.filter(o => o.name === name) as InstancedMesh[];
  const count = fleets.reduce((n, f) => n + f.count, 0), bodies = residentBodies(name, count);
  const slots = bodies.map((b, i) => bodies.slice(0, i).filter(x => x === b).length);
  const fleetOf = (i: number) => fleets.find(f => (f.material as Material).name === 'studio-' + bodies[i])!;
  const attribute = (key: string) => ({
    getX: (i: number) => fleetOf(i).geometry.getAttribute(key).getX(slots[i]),
    getY: (i: number) => fleetOf(i).geometry.getAttribute(key).getY(slots[i]),
    getZ: (i: number) => fleetOf(i).geometry.getAttribute(key).getZ(slots[i]),
    getW: (i: number) => fleetOf(i).geometry.getAttribute(key).getW(slots[i]),
  });
  return {
    name, count, fleets,
    getMatrixAt: (i: number, out: Matrix4) => fleetOf(i).getMatrixAt(slots[i], out),
    geometry: { getAttribute: attribute },
    get visible() { return fleets.some(f => f.visible); },
  };
}
