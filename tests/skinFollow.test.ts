import assert from './assert.ts';
import * as T from 'three';
import { skinFollow } from '../src/skinFollow.ts';

// A rigid chain (arms down) and a bone chain with different rest orientations (T-pose-like bind, posed to arms down):
// after skinFollow, every bone must have turned by the same figure-space rotation as its rigid node, parents included.
const space = new T.Group();
space.rotation.y = .7; space.position.set(3, 0, -2); // the figure root may stand anywhere
const torso = new T.Object3D(), arm = new T.Object3D(), fore = new T.Object3D();
torso.position.y = 1.1; arm.position.set(.2, .3, 0); fore.position.y = -.3;
space.add(torso); torso.add(arm); arm.add(fore);
const spine = new T.Bone(), shoulder = new T.Bone(), elbow = new T.Bone();
spine.position.y = 1.05; spine.rotation.set(.1, 0, .05); shoulder.position.set(.18, .32, 0); shoulder.rotation.z = -1.4; elbow.position.x = .28; elbow.rotation.set(.2, .1, 0);
space.add(spine); spine.add(shoulder); shoulder.add(elbow);

const pairs = [[torso, spine], [arm, shoulder], [fore, elbow]] as const;
const q = new T.Quaternion(), r = new T.Quaternion();
const inSpace = (o: T.Object3D) => r.copy(space.getWorldQuaternion(q)).invert().multiply(o.getWorldQuaternion(new T.Quaternion())).clone();
space.updateMatrixWorld(true);
const rest = pairs.map(([a, b]) => [inSpace(a), inSpace(b)]);
const follow = skinFollow(space, pairs);

const close = (a: T.Quaternion, b: T.Quaternion, label: string) => assert.ok(Math.abs(a.dot(b)) > 1 - 1e-9, `${label}: ${a.toArray()} vs ${b.toArray()}`);

// rest: bones keep their reference pose
follow();
pairs.forEach(([, b], i) => close(inSpace(b), rest[i][1], `rest bone ${i}`));

// a bow, a raised arm and a bent elbow
torso.rotation.set(.55, .2, 0); arm.rotation.set(-.3, 0, -2.5); fore.rotation.x = -1.35;
follow();
pairs.forEach(([a, b], i) => {
  const rigidDelta = inSpace(a).multiply(rest[i][0].clone().invert());
  const boneDelta = inSpace(b).multiply(rest[i][1].clone().invert());
  close(boneDelta, rigidDelta, `posed pair ${i}`);
});

// skinFollow leaves the rigid nodes as it found them
torso.rotation.set(.3, 0, 0);
const again = skinFollow(space, pairs);
assert.equal(torso.rotation.x, .3, 'rigid pose restored after capturing rest');
again();
console.log('skinFollow: ok');
