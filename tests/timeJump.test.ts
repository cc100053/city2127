// 2027→2127 sample (pivot P1, src/timeJump.ts): the wave hides 2127-only roots outside its radius and shows the 2027 blocks there.
import assert from './assert.ts';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene } from 'three';
import { createTimeJump, is2127Root, WAVE_ORIGIN, WAVE_REACH } from '../src/timeJump.ts';

assert.ok(is2127Root('q05a-reverse-ac-2127') && is2127Root('q05-park-surround-2127') && is2127Root('sky-ring-architecture'));
assert.ok(is2127Root('drawer-housing-2127') && is2127Root('megastructures') && is2127Root('regional-air-trails'));
assert.ok(!is2127Root('q08-streets') && !is2127Root('q07-forecourt') && !is2127Root('fuji-civic-chassis') && !is2127Root('street-network'));

const scene = new Scene();
const at = (name: string, x: number, y: number, z: number) => {
  const root = new Group(); root.name = name;
  const mesh = new Mesh(new BoxGeometry(4, 4, 4), new MeshBasicMaterial()); mesh.position.set(x, y, z);
  root.add(mesh); scene.add(root); root.updateMatrixWorld(true); return mesh;
};
const near = at('q05a-reverse-ac-2127', WAVE_ORIGIN.x + 100, 10, WAVE_ORIGIN.z);
const far = at('q04a-suspended-pod-tower', WAVE_ORIGIN.x + 900, 10, WAVE_ORIGIN.z);
const street = at('fixed-kit', WAVE_ORIGIN.x + 900, 2, WAVE_ORIGIN.z), ring = at('fixed-kit', WAVE_ORIGIN.x, 250, WAVE_ORIGIN.z + 300);
const kept = at('street-network', WAVE_ORIGIN.x + 900, 0, WAVE_ORIGIN.z);
const jump = createTimeJump(scene);
const shown = (mesh: Mesh) => mesh.layers.test(new Scene().layers);

jump.set(0, 10);
assert.ok(!shown(near) && !shown(far) && !shown(ring), '2027 everywhere: every 2127 root is hidden');
assert.ok(shown(street) && shown(kept), 'street furniture and the shared city stay');
const blocks = scene.getObjectByName('timejump-2027-blocks')!;
assert.ok(blocks.children.length > 0 && blocks.children.every(block => block.visible), '2027 shows a block on every land lot');

jump.set(500, 11);
assert.ok(shown(near) && !shown(far), 'the wave has passed the near root only');
assert.ok(scene.getObjectByName('timejump-wave')!.visible, 'the wave shows while it runs');

jump.set(WAVE_REACH, 12);
assert.ok(shown(near) && shown(far) && shown(ring) && blocks.children.every(block => !block.visible), '2127 everywhere');
assert.ok(!scene.getObjectByName('timejump-wave')!.visible);
console.log('timeJump: ok');
