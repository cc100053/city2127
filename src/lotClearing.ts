// The 2027 ground round an answer's hologram (src/answerHolo.ts; rex 2026-12-27, R7): nothing is ever cut in half. Inside the circle the
// trees and street lamps go whole, and so does what stands on the question's own lot (the GLB's LOT27_* parts); cars, people, boats,
// footbridges and the buildings round it stay whole, and so does the ground.
import * as T from 'three';

/** A circle kept clear while a hologram stands there: plan x, z and radius (m). */
export type LotCircle = readonly [x: number, z: number, radius: number];
export const inCircles = (circles: readonly LotCircle[], x: number, z: number) => circles.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r);

/** Instances that stand on one foot: `<root>-trees-*`, and the `<root>-lamps` group with its light pools (src/odaiba2027.ts). */
const PLANTED = /-(trees|lamps|pools)\b/, LOT = /^LOT27_/;
/** A lot part no higher than this (m) is its ground, and stays. */
const GROUND = .8;

type Planted = { mesh: T.InstancedMesh; home: Float32Array; at: [number, number][]; gone: boolean[] };
type LotPart = { mesh: T.Mesh; x: number; z: number };

export function createLotClearing() {
  const planted: Planted[] = [], lots: LotPart[] = [];
  let circles: readonly LotCircle[] = [], key = '';
  const none = new T.Matrix4().makeScale(0, 0, 0), m = new T.Matrix4(), p = new T.Vector3(), box = new T.Box3(), centre = new T.Vector3();
  function plant({ mesh, home, at, gone }: Planted) {
    let changed = false;
    at.forEach(([x, z], i) => {
      const hide = inCircles(circles, x, z);
      if (hide === gone[i]) return;
      gone[i] = hide; changed = true;
      m.fromArray(home, i * 16);
      // Shrunk to nothing on its own foot.
      mesh.setMatrixAt(i, hide ? none.setPosition(m.elements[12], m.elements[13], m.elements[14]) : m);
    });
    if (changed) mesh.instanceMatrix.needsUpdate = true;
  }
  const lot = ({ mesh, x, z }: LotPart) => { mesh.visible = !inCircles(circles, x, z); };
  return {
    /** Takes in a 2027 root, its matrices up to date. */
    add(root: T.Object3D) {
      root.traverse(object => {
        const mesh = object as T.InstancedMesh;
        if (mesh.isInstancedMesh && (PLANTED.test(mesh.name) || PLANTED.test(mesh.parent?.name ?? ''))) {
          // Measured with every instance standing: the culling bounds must not shrink with a cleared lot.
          mesh.computeBoundingBox(); mesh.computeBoundingSphere();
          const at = Array.from({ length: mesh.count }, (_, i): [number, number] => { mesh.getMatrixAt(i, m); p.setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld); return [p.x, p.z]; });
          planted.push({ mesh, home: (mesh.instanceMatrix.array as Float32Array).slice(), at, gone: at.map(() => false) });
          plant(planted.at(-1)!);
        }
        if (!LOT.test(object.name) || LOT.test(object.parent?.name ?? '')) return;
        box.setFromObject(object).getCenter(centre);
        object.traverse(o => {
          if (!(o as T.Mesh).isMesh || box.setFromObject(o).max.y <= GROUND) return;
          lots.push({ mesh: o as T.Mesh, x: centre.x, z: centre.z });
          lot(lots.at(-1)!);
        });
      });
    },
    /** The circles to keep clear now; the same list again costs nothing. */
    set(next: readonly LotCircle[]) {
      const now = next.map(c => c.join()).join(';');
      if (now === key) return;
      key = now; circles = next.map(([x, z, r]) => [x, z, r] as const);
      planted.forEach(plant); lots.forEach(lot);
    },
    /** Whether the plan point is kept clear now. */
    covers: (x: number, z: number) => inCircles(circles, x, z),
  };
}
