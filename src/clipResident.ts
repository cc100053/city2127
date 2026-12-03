import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HAND_REACH } from './skinResident.ts';

/**
 * A found Polyfork resident played by its own clips (resident-scene step 7: clips first, then fine-tune). Each frame the scene asks
 * for a blend of the GLB's clips (`Idle`, `Walk`, `Run`) at given clip times, then turns bones by small figure-space offsets for the
 * gestures the clips lack (a fan, a sit, a reach), parents first. Everything is set from beat time: reels, Undo and reset stay
 * frame-exact. Unlike skinResident.ts there is no rigid rig behind the figure.
 *
 * Figure space: the GLB root's frame (the figure faces +z, its left is +x, y up). A bend of −θ about x swings a thigh forward,
 * +θ about x leans the spine forward, −θ about z raises the right arm sideways and +θ the left.
 */
export type ClipMix = Partial<Record<'Idle' | 'Walk' | 'Run', readonly [time: number, weight: number]>>;
/** Figure-space rotation offsets in degrees ([x, y, z], applied as x, then y, then z), keyed by bone name. */
export type BoneOffsets = Record<string, readonly [number, number, number]>;
const ORDER = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm',
  'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'Face_Jaw', 'Face_MouthL', 'Face_MouthR', 'Face_LidL', 'Face_LidR'];

/** `drop`: name prefixes of baked gear meshes this scene leaves off (round-2 work gear still in the cast GLBs). */
export async function loadClipResident(url: string, space: T.Object3D, scale = 1, drop: readonly string[] = []) {
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    const figure = gltf.scene, mixer = new T.AnimationMixer(figure);
    figure.scale.setScalar(scale);
    figure.traverse(o => { if (o instanceof T.Mesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; if (drop.some(d => o.name.startsWith(d))) o.visible = false; } });
    space.add(figure);
    const bones = new Map<string, T.Object3D>();
    figure.traverse(o => bones.set(o.name, o));
    const bone = (name: string) => {
      const b = bones.get(name);
      if (!b) throw new Error(`${url} is missing ${name}`);
      return b;
    };
    const actions = new Map<string, T.AnimationAction>();
    for (const clip of gltf.animations) { const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); actions.set(clip.name, a); }
    const durations = Object.fromEntries(gltf.animations.map(c => [c.name, c.duration])) as Record<string, number>;
    const hips = bone('Hips');
    const q = new T.Quaternion(), fq = new T.Quaternion(), pq = new T.Quaternion(), bq = new T.Quaternion(), e = new T.Euler();
    const sw = new T.Vector3(), ew = new T.Vector3(), ww = new T.Vector3(), end = new T.Vector3(), td = new T.Vector3(), hp = new T.Vector3(), elbow = new T.Vector3();
    const fs = new T.Vector3(), dirW = new T.Vector3(), qa = new T.Quaternion(), qb = new T.Quaternion(), qp = new T.Quaternion();
    const arm = (side: 'Left' | 'Right') => [bone(`${side}Arm`), bone(`${side}ForeArm`), bone(`${side}Hand`)] as const;
    const palm = (side: 'Left' | 'Right', out: T.Vector3) => {
      const [, fore, hand] = arm(side);
      fore.getWorldPosition(ew); hand.getWorldPosition(ww);
      return out.copy(ww).addScaledVector(dirW.subVectors(ww, ew).normalize(), HAND_REACH * figure.getWorldScale(fs).x);
    };
    const turn = (b: T.Object3D, from: T.Vector3, to: T.Vector3, w: number) => {
      qa.setFromUnitVectors(from.normalize(), to.normalize());
      b.getWorldQuaternion(qb); b.parent!.getWorldQuaternion(qp);
      b.quaternion.slerp(qp.invert().multiply(qa).multiply(qb), w);
      b.updateMatrixWorld(true);
    };
    // Anchors: a child of a bone whose world rotation is the figure's own at the Idle rest (y up, z forward), so props are placed in
    // figure-like axes and still follow the bone.
    const anchors = new Map<string, T.Object3D>();
    mixer.clipAction(gltf.animations.find(c => c.name === 'Idle') ?? gltf.animations[0]).setEffectiveWeight(1);
    mixer.setTime(0);
    figure.updateMatrixWorld(true);
    // The mixer writes a channel only when its value changed since its last write, so the lift and offsets added after it would pile
    // up frame on frame: each frame first puts every bone back to the clip pose it was left at, then lets the mixer move it on.
    const clipPose = [...bones.values()].map(b => [b, b.position.clone(), b.quaternion.clone()] as const);
    const anchor = (name: string) => {
      let a = anchors.get(name);
      if (!a) {
        const b = bone(name);
        a = new T.Object3D();
        a.name = `${name}-anchor`;
        a.quaternion.copy(b.getWorldQuaternion(new T.Quaternion()).invert().multiply(figure.getWorldQuaternion(new T.Quaternion())));
        const s = b.getWorldScale(new T.Vector3()), f = figure.getWorldScale(new T.Vector3());
        a.scale.set(f.x / s.x, f.y / s.y, f.z / s.z);
        b.add(a);
        anchors.set(name, a);
      }
      return a;
    };
    for (const name of ['Head', 'LeftHand', 'RightHand', 'Spine2', 'Hips']) anchor(name);
    return {
      figure, bone, durations,
      /** A figure-axes child of the bone (made at load for Head, hands, Spine2 and Hips). */
      anchor,
      /** Clip blend, the hips' lift (metres in figure space, added to the clip's) and the bone offsets for this frame. */
      pose(mix: ClipMix, offsets: BoneOffsets = {}, hipsLift: readonly [number, number, number] = [0, 0, 0]) {
        let total = 0;
        for (const [name, a] of actions) {
          const m = mix[name as keyof ClipMix], w = m ? m[1] : 0;
          a.setEffectiveWeight(w);
          if (m) a.time = ((m[0] % durations[name]) + durations[name]) % durations[name];
          total += w;
        }
        if (total <= 0) { const idle = actions.get('Idle')!; idle.setEffectiveWeight(1); idle.time = 0; }
        for (const [b, p, r] of clipPose) { b.position.copy(p); b.quaternion.copy(r); }
        mixer.update(0);
        for (const [b, p, r] of clipPose) { p.copy(b.position); r.copy(b.quaternion); }
        hips.position.x += hipsLift[0]; hips.position.y += hipsLift[1]; hips.position.z += hipsLift[2];
        figure.updateMatrixWorld(true);
        figure.getWorldQuaternion(fq);
        for (const name of ORDER) {
          const o = offsets[name];
          if (!o || (!o[0] && !o[1] && !o[2])) continue;
          const b = bone(name);
          // world delta = F · R · F⁻¹, new local = parentWorld⁻¹ · delta · world
          q.setFromEuler(e.set(T.MathUtils.degToRad(o[0]), T.MathUtils.degToRad(o[1]), T.MathUtils.degToRad(o[2]), 'XYZ'));
          q.premultiply(fq).multiply(qa.copy(fq).invert());
          b.getWorldQuaternion(bq); b.parent!.getWorldQuaternion(pq);
          b.quaternion.copy(pq.invert().multiply(q).multiply(bq));
          b.updateMatrixWorld(true);
        }
      },
      /** Palm centre of a hand (world). */
      palm,
      /** Two-bone reach of an arm onto `target` (world), blended by `w`, after `pose`; the elbow goes toward `hint`. Returns the miss. */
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
    };
  } catch (error) {
    console.warn(`${url} did not load`, error);
    return null;
  }
}
export type ClipResident = NonNullable<Awaited<ReturnType<typeof loadClipResident>>>;

type Box = { min: number[]; max: number[] };
/** Connected pieces (triangles sharing a vertex position) of a mesh, as world boxes with their triangle lists. */
function pieces(mesh: T.Mesh) {
  const g = mesh.geometry, p = g.attributes.position, at = (i: number) => g.index ? g.index.getX(i) : i, n = (g.index ? g.index.count : p.count) / 3;
  const up = new Int32Array(n).map((_, i) => i), find = (i: number) => { while (up[i] !== i) { up[i] = up[up[i]]; i = up[i]; } return i; };
  const seen = new Map<string, number>(), v = new T.Vector3();
  for (let t = 0; t < n; t++) for (let j = 0; j < 3; j++) {
    const i = at(t * 3 + j), key = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`, o = seen.get(key);
    if (o === undefined) seen.set(key, t); else { const a = find(o), b = find(t); if (a !== b) up[a] = b; }
  }
  const out = new Map<number, Box & { tris: number[] }>();
  for (let t = 0; t < n; t++) {
    const r = find(t), b = out.get(r) ?? { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], tris: [] };
    out.set(r, b); b.tris.push(t);
    for (let j = 0; j < 3; j++) { v.fromBufferAttribute(p, at(t * 3 + j)).applyMatrix4(mesh.matrixWorld); [v.x, v.y, v.z].forEach((a, k) => { b.min[k] = Math.min(b.min[k], a); b.max[k] = Math.max(b.max[k], a); }); }
  }
  return { at, list: [...out.values()] };
}

/** The Q05 park GLBs bake blocky scale figures into their merged `fixed-kit` meshes: bodies and heads in their own cloth and skin
 *  meshes, hair and shoes mixed into the dark, slate, wood and white ones. A resident scene in the park hides them while it plays:
 *  `figures(true)` hides the cloth and skin meshes and swaps the others to an index without the small pieces standing in a figure's
 *  column (hair, shoes, sleeves; bench legs and seats are larger and stay); `figures(false)` restores both. */
export function bakedFigures(scene: T.Object3D, material = /^q05[abcs]_/, body = /_(cloth|skin)/, parts = /_(dark|slate|wood|white)$/) {
  const trimmed = new Map<T.Mesh, T.BufferAttribute | null>();
  let hidden: T.Mesh[] = [];
  const trim = (kits: T.Mesh[]) => {
    const figures = kits.filter(m => body.test((m.material as T.Material).name)).flatMap(m => pieces(m).list);
    const inFigure = (b: Box) => figures.some(f => Math.hypot((b.min[0] + b.max[0] - f.min[0] - f.max[0]) / 2, (b.min[2] + b.max[2] - f.min[2] - f.max[2]) / 2) < .35
      && b.min[1] > f.min[1] - .6 && b.max[1] < f.max[1] + .6);
    for (const m of kits) {
      if (!parts.test((m.material as T.Material).name) || trimmed.has(m)) continue;
      const { at, list } = pieces(m), keep: number[] = [];
      for (const b of list) {
        const [w, h, d] = [0, 1, 2].map(k => b.max[k] - b.min[k]);
        const small = Math.max(w, h, d) < .35 || (h < .2 && Math.max(w, d) < .6) || (w < .2 && d < .2 && h < .6);
        if (!(small && inFigure(b))) for (const t of b.tris) keep.push(at(t * 3), at(t * 3 + 1), at(t * 3 + 2));
      }
      trimmed.set(m, keep.length < (m.geometry.index?.count ?? m.geometry.attributes.position.count) ? new T.BufferAttribute(new Uint32Array(keep), 1) : null);
    }
  };
  return (hide: boolean) => {
    if (hide === hidden.length > 0) return;
    if (hide) {
      const byModel = new Map<T.Object3D, T.Mesh[]>();
      scene.traverse(o => { if (o instanceof T.Mesh && o.name === 'fixed-kit' && o.parent && material.test((o.material as T.Material).name)) byModel.set(o.parent, [...(byModel.get(o.parent) ?? []), o]); });
      scene.updateMatrixWorld(true);
      for (const kits of byModel.values()) {
        if (kits.some(m => !trimmed.has(m) && parts.test((m.material as T.Material).name))) trim(kits);
        for (const m of kits) {
          if (body.test((m.material as T.Material).name)) { if (m.visible) { m.visible = false; hidden.push(m); } continue; }
          const index = trimmed.get(m);
          if (index) { m.userData.fullIndex = m.geometry.index; m.geometry.setIndex(index); hidden.push(m); }
        }
      }
    } else {
      for (const m of hidden) { if (body.test((m.material as T.Material).name)) m.visible = true; else m.geometry.setIndex(m.userData.fullIndex ?? null); }
      hidden = [];
    }
  };
}
