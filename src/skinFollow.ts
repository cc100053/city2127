import * as T from 'three';

/**
 * Drives a skinned character from a rigid-part resident rig. Each frame, every mapped bone takes the rotation its rigid
 * node has made since rest (measured in `space`, the figure root), applied on top of the bone's own reference pose.
 * Rigid rest = all node rotations zero; bone reference = the skeleton as it stands when `skinFollow` is called
 * (pose it first, e.g. an Idle clip at t = 0, so the arms hang as the rigid rest does).
 * Pairs must be listed parents first, so each bone reads an up-to-date parent.
 */
export function skinFollow(space: T.Object3D, pairs: readonly (readonly [rigid: T.Object3D, bone: T.Object3D])[]) {
  const q = new T.Quaternion(), inv = new T.Quaternion(), parent = new T.Quaternion();
  /** Rotation of `o` in `space`'s frame. */
  const local = (o: T.Object3D, out: T.Quaternion) => out.copy(inv.copy(space.getWorldQuaternion(q)).invert()).multiply(o.getWorldQuaternion(q));
  const saved = pairs.map(([rigid]) => rigid.rotation.clone());
  for (const [rigid] of pairs) rigid.rotation.set(0, 0, 0);
  space.updateMatrixWorld(true);
  const rest = pairs.map(([rigid, bone]) => ({ rigidInv: local(rigid, new T.Quaternion()).invert(), bone: local(bone, new T.Quaternion()) }));
  pairs.forEach(([rigid], i) => rigid.rotation.copy(saved[i]));
  space.updateMatrixWorld(true);
  const delta = new T.Quaternion(), target = new T.Quaternion();
  return () => {
    space.updateMatrixWorld(true);
    pairs.forEach(([rigid, bone], i) => {
      local(rigid, delta).multiply(rest[i].rigidInv); // what the rigid node did since rest
      target.copy(delta).multiply(rest[i].bone);
      local(bone.parent!, parent).invert();
      bone.quaternion.copy(parent.multiply(target));
      bone.updateMatrixWorld(true);
    });
  };
}
