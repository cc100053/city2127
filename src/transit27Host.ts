// Our fixes to the team's transit27 package (fd4e09c7) live here, outside the package,
// so a new delivery of src/transit27/ can replace it as a whole.
import type * as T from 'three';
import { prepare } from './transit27/index.js';
import { clearHotelJunction } from './roadEdges27.ts';
import { fitTrench } from './trench27.ts';
import type { Transit } from './traffic27.ts';

/** The package's prepare(), then the trench and hotel-junction fixes on its detail city, and the asphalt the hotel road reuses. */
export async function prepareTransit27(roots: T.Object3D[]): Promise<Transit> {
  const given = [...roots];
  const transit = await prepare(roots as T.Group[]);
  // The package adds its detail city as `z27-exhibition`. The roots passed in already had both fixes (odaiba2027.ts),
  // and the trench fix tints the road colours, so it must not run on them twice.
  const exhibition = roots.find(root => root.name === 'z27-exhibition');
  if (!exhibition) {
    console.warn('2027 transit: no z27-exhibition root; trench and hotel junction left as delivered');
    return transit;
  }
  fitTrench(exhibition);
  clearHotelJunction(exhibition);
  // The package's own ground order: the roots passed in, then its city; LOD viaducts and instances are not ground.
  let asphalt: T.Material | undefined;
  for (const root of [...given, exhibition]) root.traverse(o => {
    if (asphalt || !(o as T.Mesh).isMesh || (o as T.InstancedMesh).isInstancedMesh) return;
    for (let p: T.Object3D | null = o; p; p = p.parent) if (/^Z27_[AB]_viaduct/.test(p.name)) return;
    const material = (o as T.Mesh).material as T.Material;
    if (o.name.startsWith('Z27_A_roads') && material.name === 'z27_road') asphalt = material;
  });
  return { ...transit, asphalt };
}
