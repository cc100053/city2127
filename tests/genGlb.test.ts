import assert from './assert.ts';
import { readFileSync } from 'node:fs';

// Parses the real gen.glb (asset/models/resident-gen): rigid-part node names and hierarchy, one visible mouth, triangle and material budget.
const buffer = readFileSync(new URL('../asset/models/resident-gen/gen.glb', import.meta.url));
assert.equal(buffer.readUInt32LE(0), 0x46546c67, 'glTF binary magic');
const jsonLength = buffer.readUInt32LE(12);
const gltf = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8'));
const names: string[] = gltf.nodes.map((node: { name: string }) => node.name);
const byName = new Map(gltf.nodes.map((node: { name: string }) => [node.name, node]));
const parentOf = new Map<string, string>();
for (const node of gltf.nodes) for (const child of node.children ?? []) parentOf.set(gltf.nodes[child].name, node.name);

const chain: Record<string, string> = { hips: 'ROOT_GEN', torso: 'hips', head: 'torso', hair: 'head', mouth_neutral: 'head', mouth_smile: 'head', mouth_wistful: 'head', headlamp: 'head',
  'upperArm.L': 'torso', 'upperArm.R': 'torso', 'lowerArm.L': 'upperArm.L', 'lowerArm.R': 'upperArm.R', 'hand.L': 'lowerArm.L', 'hand.R': 'lowerArm.R', cloth: 'hand.L',
  'upperLeg.L': 'hips', 'upperLeg.R': 'hips', 'lowerLeg.L': 'upperLeg.L', 'lowerLeg.R': 'upperLeg.R', 'foot.L': 'lowerLeg.L', 'foot.R': 'lowerLeg.R',
  toolbox: 'hand.R', toolbox_lid: 'toolbox' };
for (const [node, parent] of Object.entries(chain)) assert.equal(parentOf.get(node), parent, `${node} hangs from ${parent}`);
assert.ok(!gltf.skins && !gltf.animations, 'rigid parts only: no skin, no animation');
const shown = (n: string) => ((byName.get(n) as { scale?: number[] }).scale ?? [1, 1, 1])[0] > 0.5;
assert.deepEqual(['mouth_neutral', 'mouth_smile', 'mouth_wistful'].filter(shown), ['mouth_neutral'], 'exactly one mouth visible: the flat default');
assert.ok(!shown('headlamp'), 'headlamp hidden by default');

let tris = 0;
for (const mesh of gltf.meshes) for (const primitive of mesh.primitives) tris += gltf.accessors[primitive.indices].count / 3;
assert.ok(tris <= 2700, `triangle budget ${tris}`);
assert.ok(gltf.materials.length <= 15 && gltf.materials.every((m: { name: string }) => m.name.startsWith('res_')), 'at most 15 role materials');
assert.ok(buffer.length < 200_000, `small GLB (${buffer.length} bytes)`);
console.log(`gen.glb: PASS (${names.length} nodes, ${tris} tris, ${gltf.materials.length} materials, ${buffer.length} bytes)`);
