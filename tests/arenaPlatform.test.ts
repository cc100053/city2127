// R6 zone B: in 2127 the TOYOTA ARENA's ground stays as an open platform joined to the shore, and belongs to the 2127 side of the wave.
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import assert from './assert.ts';
import { ARENA_EDGE, arenaPlatform, onArenaPlatform } from '../src/arenaPlatform.ts';
import { ariakeLink, bayChannels, bayCruisers, ferryLane } from '../src/layout.ts';
import { inPolygon } from '../src/overlapCut.ts';
import { isSharedRoot } from '../src/timeJump.ts';

const root = arenaPlatform(); root.updateMatrixWorld(true);
root.traverse(o => { if (o instanceof T.Mesh) (o.material as T.Material).side = T.DoubleSide; });
const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
const top = (x: number, z: number) => { ray.set(new T.Vector3(x, 1.75, z), down); return ray.intersectObject(root, true)[0]?.point.y; };

// The outline is the delivered foundation's outer edge.
const data = readFileSync(new URL('../asset/models/odaiba2027/odaiba2027_mid.glb', import.meta.url));
const loader = new GLTFLoader().register(parser => ({ name: 'plain', loadMaterial: (i: number) => Promise.resolve(new T.MeshBasicMaterial({ name: parser.json.materials[i].name })) }));
const { scene } = await loader.parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, '');
const p = (scene.getObjectByName('Z27_B_arena_ground') as T.Mesh).geometry.attributes.position;
for (const [x, z] of ARENA_EDGE) assert.ok(Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i) - x, p.getZ(i) - z)).some(d => d < .05), `foundation corner ${x},${z}`);

// Whole, and joined to the sea wall's top (0.12 m plus the shore's own rise); above the green island (0.8 m) wherever that lies under it.
const middle: [number, number] = [780, 25];
for (const [x, z] of [...ARENA_EDGE.slice(1, 4).map(([x, z]) => [T.MathUtils.lerp(x, middle[0], .05), T.MathUtils.lerp(z, middle[1], .05)]), middle, [698, -60], [698, 60], [698, 130]]) assert.ok(top(x, z) !== undefined, `hole in the platform at ${x},${z}`);
assert.ok(Math.abs(top(692.6, 60)! - .125) < .06, 'level with the sea wall at the join');
for (let x = 740; x < 890; x += 10) for (let z = -90; z < 150; z += 10) if (inPolygon(x, z, ARENA_EDGE as [number, number][])) assert.ok(top(x, z)! > .95, `too low for the island at ${x},${z}`);
assert.ok(onArenaPlatform(692, 20) && !onArenaPlatform(692, -120) && !onArenaPlatform(692, 180) && !onArenaPlatform(-430, 20), 'the parapet opens only along the platform');

// 2127 only: neither shared by both eras nor named as part of 2027.
assert.ok(!isSharedRoot(root.name) && !root.name.startsWith('z27-'), 'belongs to 2127');
// Boats (300 m runs, 25 m either side) and the Ariake viaduct stay off it.
const clear = (x: number, z: number, what: string) => assert.ok(!inPolygon(x, z, ARENA_EDGE as [number, number][]) && ARENA_EDGE.every(([a, b]) => Math.hypot(a - x, b - z) > 25), what);
for (const [x, z, yaw] of bayCruisers) for (let d = -150; d <= 150; d += 10) clear(x + Math.sin(yaw) * d, z + Math.cos(yaw) * d, `cruiser at ${x},${z}`);
for (const lane of [...bayChannels, ferryLane, ariakeLink]) for (let i = 1; i < lane.length; i++) for (let u = 0; u <= 1; u += .05) clear(T.MathUtils.lerp(lane[i - 1][0], lane[i][0], u), T.MathUtils.lerp(lane[i - 1][2], lane[i][2], u), 'boat lane or viaduct');
console.log('arenaPlatform: ok');
