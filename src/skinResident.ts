import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { skinFollow } from './skinFollow.ts';

/** Polyfork's 31-joint humanoid (asset/models/resident-polyfork-cast): every rigid resident joint name → its bone. three.js strips the
 *  dots from glTF node names, so `upperArm.L` arrives as `upperArmL`; the kid rigs use `armL`/`legL`. */
export const POLYFORK_BONE: Record<string, string> = {
  hips: 'Hips', torso: 'Spine', head: 'Head',
  upperArmL: 'LeftArm', lowerArmL: 'LeftForeArm', handL: 'LeftHand', upperArmR: 'RightArm', lowerArmR: 'RightForeArm', handR: 'RightHand',
  upperLegL: 'LeftUpLeg', lowerLegL: 'LeftLeg', footL: 'LeftFoot', upperLegR: 'RightUpLeg', lowerLegR: 'RightLeg', footR: 'RightFoot',
  armL: 'LeftArm', armR: 'RightArm', legL: 'LeftUpLeg', legR: 'RightUpLeg',
};
/** [rigid joint, bone] pairs for the rigid joints found by `lookup` under the given names (missing ones are skipped), parents first. */
export const polyforkJoints = (lookup: (name: string) => T.Object3D | undefined, names: readonly string[], key = (name: string) => name) =>
  names.flatMap(name => { const joint = lookup(name); return joint ? [[joint, POLYFORK_BONE[key(name)]] as const] : []; });
/** Length of Polyfork's own `Idle` clip (seconds); it keeps the unmapped spine, neck and shoulders breathing. */
export const POLYFORK_IDLE_SECONDS = 2.5;
export const polyforkIdleTime = (seconds: number) => ((seconds % POLYFORK_IDLE_SECONDS) + POLYFORK_IDLE_SECONDS) % POLYFORK_IDLE_SECONDS;

/** Polyfork palm centre beyond the hand bone (metres at figure scale 1). */
export const HAND_REACH = .07;

export type SkinOptions = {
  url: string;
  /** The rigid figure's root: the skinned figure is added under it and every rotation is measured in its frame. */
  space: T.Object3D;
  /** Rigid joints to copy and their Polyfork bones, parents first (polyforkJoints). */
  joints: readonly (readonly [T.Object3D, string])[];
  /** Rigid meshes under this node are hidden once the skinned figure is in, except the props listed in `props`. */
  rigid: T.Object3D;
  /** Rigid props that stay visible: each moves onto the anchor of its rigid parent joint (it keeps its local transform). */
  props?: readonly T.Object3D[];
  /** Figure placement in `space` (feet at the origin unless the space is a hips node) and uniform scale to the rigid height. */
  offset?: T.Vector3Tuple;
  scale?: number;
  /** A rigid hips node that translates (a kneel, a sit): its move from rest, in `space`, is applied to the Hips bone, scaled by the
   *  ratio of the two hip heights. */
  hips?: T.Object3D;
};

/**
 * A found Polyfork resident driven by a rigid-part rig (the six residents before 2026-12-02). Loads the GLB, adds it under the rigid
 * root, hides the rigid meshes and returns the per-frame drive: Polyfork Idle at beat time for every bone, then each mapped bone takes
 * its rigid joint's rotation (skinFollow). The reference pose is Idle at 0 with straight elbows and wrists (the rigid rest has straight
 * arms; Idle's bent elbow would add to every gesture). A failed load returns null and the rigid figure stays (resident-scene: keep a
 * fallback).
 */
export async function loadSkinnedResident(options: SkinOptions) {
  const { url, space, joints, rigid, props = [], offset = [0, 0, 0], scale = 1, hips } = options;
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    const figure = gltf.scene, mixer = new T.AnimationMixer(figure);
    const idle = T.AnimationClip.findByName(gltf.animations, 'Idle');
    if (!idle) throw new Error(`${url} has no Idle clip`);
    const bone = (name: string) => {
      const found = figure.getObjectByName(name);
      if (!found) throw new Error(`${url} is missing bone ${name}`);
      return found;
    };
    const straight = ['LeftForeArm', 'RightForeArm', 'LeftHand', 'RightHand'].map(name => [bone(name), bone(name).quaternion.clone()] as const);
    // The action stays applied: stopping it would restore the T-pose bind.
    mixer.clipAction(idle).play();
    mixer.setTime(0);
    straight.forEach(([b, q]) => b.quaternion.copy(q));
    figure.position.set(...offset);
    figure.scale.setScalar(scale);
    figure.traverse(object => {
      if (object instanceof T.Mesh) { object.castShadow = false; object.receiveShadow = false; object.frustumCulled = false; }
    });
    const keep = new Set<T.Object3D>();
    props.forEach(prop => prop.traverse(o => keep.add(o)));
    const rigidMeshes: T.Mesh[] = [];
    rigid.traverse(object => { if (object instanceof T.Mesh && !keep.has(object)) rigidMeshes.push(object); });
    space.add(figure);
    const pairs = joints.map(([joint, name]) => [joint, bone(name)] as const);
    // Anchors: a child of each bone whose world rotation and scale equal its rigid joint's at rest (rotations zero), so a prop or a
    // hand-relative offset written for the rigid joint follows the skinned bone. Measured with the rigid joints at rest.
    const saved = pairs.map(([joint]) => joint.rotation.clone());
    pairs.forEach(([joint]) => joint.rotation.set(0, 0, 0));
    space.updateMatrixWorld(true);
    const q = new T.Quaternion(), s = new T.Vector3(), sb = new T.Vector3();
    const anchors = new Map<T.Object3D, T.Object3D>();
    for (const [joint, b] of pairs) {
      const anchor = new T.Object3D();
      anchor.name = `${joint.name}-anchor`;
      anchor.quaternion.copy(b.getWorldQuaternion(q).invert().multiply(joint.getWorldQuaternion(new T.Quaternion())));
      joint.getWorldScale(s); b.getWorldScale(sb);
      anchor.scale.set(s.x / sb.x, s.y / sb.y, s.z / sb.z);
      b.add(anchor);
      anchors.set(joint, anchor);
    }
    // Idle has no Hips translation track, so the bone's own position is reset every frame before the rigid hips' move is added.
    const hipBone = bone('Hips'), hipsHome = hipBone.position.clone(), hipsRest = new T.Vector3(), skinHipsRest = new T.Vector3();
    let ratio = 1;
    if (hips) {
      space.worldToLocal(hips.getWorldPosition(hipsRest));
      space.worldToLocal(hipBone.getWorldPosition(skinHipsRest));
      ratio = skinHipsRest.y / hipsRest.y;
    }
    pairs.forEach(([joint], i) => joint.rotation.copy(saved[i]));
    space.updateMatrixWorld(true);
    const follow = skinFollow(space, pairs);
    for (const prop of props) {
      const parent = prop.parent && anchors.get(prop.parent);
      if (parent) parent.add(prop); // same local transform, now under the skinned joint
    }
    // Layers, not `visible`: a rigid mesh may be the parent of the figure (a kid's hips) or be toggled by the scene (mouths, belt
    // copies); with every layer off it is never drawn while its children and the scene's visibility switches still work.
    rigidMeshes.forEach(mesh => mesh.layers.disableAll());
    const moved = new T.Vector3(), at = new T.Vector3();
    const sw = new T.Vector3(), ew = new T.Vector3(), ww = new T.Vector3(), end = new T.Vector3(), td = new T.Vector3(), hp = new T.Vector3(), elbow = new T.Vector3();
    const fs = new T.Vector3(), dirW = new T.Vector3(), qa = new T.Quaternion(), qb = new T.Quaternion(), qp = new T.Quaternion();
    const arm = (side: 'Left' | 'Right') => [bone(`${side}Arm`), bone(`${side}ForeArm`), bone(`${side}Hand`)] as const;
    /** Palm centre: HAND_REACH beyond the hand bone along the forearm (straight wrist), in figure-scaled metres. */
    const palm = (side: 'Left' | 'Right', out: T.Vector3) => {
      const [, fore, hand] = arm(side);
      fore.getWorldPosition(ew); hand.getWorldPosition(ww);
      return out.copy(ww).addScaledVector(dirW.subVectors(ww, ew).normalize(), HAND_REACH * figure.getWorldScale(fs).x);
    };
    /** Rotate `b` (a bone) by the world rotation that takes direction `from` to `to`, blended by `w`. */
    const turn = (b: T.Object3D, from: T.Vector3, to: T.Vector3, w: number) => {
      qa.setFromUnitVectors(from.normalize(), to.normalize());
      b.getWorldQuaternion(qb); b.parent!.getWorldQuaternion(qp);
      // new local = parentWorld⁻¹ · delta · world
      const target = qp.clone().invert().multiply(qa).multiply(qb);
      b.quaternion.slerp(target, w);
      b.updateMatrixWorld(true);
    };
    return {
      figure,
      bone,
      /** Where the given hand touches (palm centre, world). */
      palm,
      /**
       * Two-bone reach of a skinned arm onto `target` (world), blended by `w`, after `pose`: the elbow goes toward `hint` (a world
       * direction), the wrist keeps its pose. Solved on the skinned bones, whose lengths differ from the rigid rig's, so the palm (and
       * any prop on the hand anchor) lands on the target. Returns the remaining miss in metres.
       */
      reach(side: 'Left' | 'Right', target: T.Vector3, w: number, hint: T.Vector3) {
        if (w <= 0) return palm(side, end).distanceTo(target);
        const [upper, fore] = arm(side);
        figure.updateMatrixWorld(true);
        upper.getWorldPosition(sw); fore.getWorldPosition(ew);
        const a = sw.distanceTo(ew), b = ew.distanceTo(palm(side, end));
        td.subVectors(target, sw);
        const d = T.MathUtils.clamp(td.length(), Math.abs(a - b) + 1e-4, a + b - 1e-4);
        td.normalize();
        hp.copy(hint).addScaledVector(td, -hint.dot(td)).normalize();
        const cos = T.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
        elbow.copy(sw).addScaledVector(td, a * cos).addScaledVector(hp, a * Math.sqrt(1 - cos * cos));
        turn(upper, ew.sub(sw), elbow.sub(sw), w);
        fore.getWorldPosition(ew);
        palm(side, end);
        turn(fore, end.sub(ew), td.copy(target).sub(ew), w);
        return palm(side, end).distanceTo(target);
      },
      /** The anchor that stands in for a rigid joint (world rotation of the joint, at the skinned bone). */
      anchor(joint: T.Object3D) {
        const found = anchors.get(joint);
        if (!found) throw new Error(`rigid joint ${joint.name} is not mapped`);
        return found;
      },
      /** Call after the rigid rig is posed for beat second t. */
      pose(t: number) {
        hipBone.position.copy(hipsHome);
        mixer.setTime(polyforkIdleTime(t));
        if (hips) {
          space.updateMatrixWorld(true);
          space.worldToLocal(hips.getWorldPosition(moved)).sub(hipsRest).multiplyScalar(ratio);
          space.worldToLocal(hipBone.getWorldPosition(at)).add(moved);
          hipBone.parent!.worldToLocal(space.localToWorld(at));
          hipBone.position.copy(at);
        }
        follow();
      },
    };
  } catch (error) {
    console.warn(`${url} did not load; the rigid figure stays`, error);
    return null;
  }
}
export type SkinnedResident = NonNullable<Awaited<ReturnType<typeof loadSkinnedResident>>>;
