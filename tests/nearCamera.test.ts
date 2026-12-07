import * as T from 'three';
import assert from './assert.ts';
import { clearOfCamera, NEAR, nearLimit } from '../src/nearCamera.ts';

// The limits: an air taxi (×5) 40 m, a regional craft (×9) 72 m, a drone or a train car (×1) never under 25 m; whole again further out.
assert.deepEqual([nearLimit(1), nearLimit(5), nearLimit(9)], [25, 40, 72]);
assert.ok(NEAR.whole > NEAR.gone);

const compiled = (material: T.Material) => {
  const shader = { vertexShader: T.ShaderLib.standard.vertexShader, fragmentShader: T.ShaderLib.standard.fragmentShader, uniforms: {}, defines: {} };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
};
for (const kind of ['craft', 'single', 'light'] as const) {
  const material = new T.MeshStandardMaterial();
  let own = 0;
  material.onBeforeCompile = () => { own++; };
  material.customProgramCacheKey = () => 'own';
  const shader = compiled(clearOfCamera(material, kind));
  assert.equal(own, 1, `${kind}: the material's own patch still runs`);
  assert.equal(material.customProgramCacheKey(), `own|near-${kind}`, `${kind}: its own program`);
  assert.match(shader.vertexShader, /vNearCamera=/);
  assert.match(shader.fragmentShader, /discard;/);
}
// The ride's own train shares the guideway fleet's materials beside the camera: without instancing a craft material never dissolves.
assert.match(compiled(clearOfCamera(new T.MeshStandardMaterial())).vertexShader, /#else\s*vNearCamera=vec3\(1e4\)/);
console.log('near camera: limits, stacked patches and the ride train checked');
