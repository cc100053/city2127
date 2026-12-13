import { pose, body } from "./motion.js";
import { bake, model, cast, crowdBatches } from "./resident.js";
import assert from "node:assert/strict";
let max = 0,
  delta = 0;
for (const v4 of [false, true]) {
  for (const seatHeight of [0.4, 0.425])
    for (let i = 0; i <= 768; i++) {
      const t = i / 48,
        p = pose(t, seatHeight, v4);
      if (t === 7) assert(Math.abs(p.hip.y - seatHeight - 0.092) < 1e-6);
      for (const j of [4, 14]) {
        // Both segments of each limb must keep their lengths throughout the take.
        for (const [k, length] of [
          [j, body.thigh],
          [j + 2, body.shin],
          [j + 6, 0.302 * body.arms],
          [j + 8, 0.268 * body.arms],
        ]) {
          assert(
            Math.abs(p.lines[k].distanceTo(p.lines[k + 1]) - length) < 1e-6,
            String(t),
          );
        }
        const len = p.lines[j].distanceTo(p.lines[j + 1]);
        max = Math.max(max, len);
        const foot = p.lines[j + 4];
        assert(foot.y >= 0.079);
        if (i)
          delta = Math.max(
            delta,
            foot.distanceTo(pose((i - 1) / 48, seatHeight, v4).lines[j + 4]),
          );
        if (t >= 4 && t <= 12)
          assert(foot.distanceTo(pose(7, seatHeight, v4).lines[j + 4]) < 1e-6);
      }
    }
}
console.log({ max, delta });
assert(max < 0.321 && delta < 0.075);
for (const v4 of [false, true]) {
  const limits = v4 ? [1200, 750, 250, 110, 20] : [1100, 800, 300, 110, 20];
  const atlas = bake(0.4, v4);
  assert.equal(atlas.image.width, 48);
  assert.equal(atlas.image.height, 769);
  assert(atlas.image.data.every(Number.isFinite));
  for (const style of v4 ? Object.keys(cast) : ["v4"]) {
    const counts = limits.map((limit, i) => {
      const { position, joint, color } = model(i, v4, style).attributes;
      assert.equal(position.count, joint.count);
      assert.equal(position.count, color.count);
      if (i < 2) assert.equal(joint.array.filter(j => j === 1.5).length, 24);
      assert(joint.array.every(j => j >= 0 && j < 12));
      assert(position.array.every(Number.isFinite));
      const triangles = position.count / 3;
      assert(triangles <= limit, `LOD${i}: ${triangles} > ${limit}`);
      return triangles;
    });
    if (v4 && style === "v4") assert.deepEqual(counts, [1194, 750, 240, 104, 20]);
    console.log(v4 ? style : "V3", counts);
  }
}

const styles = Object.keys(cast);
const atlas = bake(0.425, true);
const rows = Array.from({ length: 100 }, (_, i) => [i, 0, i / 10, styles[i % styles.length]]);

for (let lod = 0; lod < 5; lod++) {
  const groups = [[], [], [], [], []];
  groups[lod] = rows;
  const meshes = crowdBatches(groups, true, atlas, { value: 7 });
  assert.equal(meshes.length, lod < 3 ? styles.length : 1);
  assert.equal(meshes.reduce((n, m) => n + m.count, 0), rows.length);
  for (const mesh of meshes) {
    assert(mesh.isInstancedMesh);
    assert(mesh.material.uniforms.atlas.value === atlas);
    const a = mesh.geometry.attributes;
    assert.equal(a.offset.count, mesh.count);
    if (lod >= 3) {
      assert(a.role.array.includes(0));
      assert.equal(a.coat.count, rows.length);
      assert.equal(new Set(a.coat.array.filter((_, i) => i % 3 === 0)).size, styles.length);
    }
  }
}
