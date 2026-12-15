import * as THREE from 'three';
export function populate(lib, trees, props, empties){
  const perSpecies = {};
  for (const L of [trees, props].filter(Boolean)) {
    L.scene.updateMatrixWorld(true);
    L.scene.traverse(o => {
      if (!o.isMesh) return;
      let r = o; while (r.parent && !(r.userData && r.userData.species)) r = r.parent;
      const sp = r.userData.species || o.userData.species;
      if (!sp) return;
      const lod = r.userData.lod ?? o.userData.lod ?? -1;
      if (lod >= 0 && lod !== 2) return;
      const local = new THREE.Matrix4().copy(r.matrixWorld).invert().multiply(o.matrixWorld);
      (perSpecies[sp] ||= []).push({ geometry: o.geometry, material: o.material, local });
    });
  }
  const fallback = { tree: 'round', lamp: 'road', bollard: 'pedestrian' }, groups = {};
  for (const e of empties) {
    const sp = e.userData.species || fallback[e.userData.proxy];
    (groups[sp] ||= []).push(e.matrixWorld);
  }
  const m4 = new THREE.Matrix4();
  for (const [sp, mats] of Object.entries(groups)) {
    for (const part of perSpecies[sp] || []) {
      const im = new THREE.InstancedMesh(part.geometry, part.material, mats.length);
      mats.forEach((w, i) => im.setMatrixAt(i, m4.multiplyMatrices(w, part.local)));
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); lib.add(im);
    }
  }

}
