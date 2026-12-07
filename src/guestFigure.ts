// The guest character's figure (src/guestJourney.ts says where it is): a found Polyfork resident (asset/models/resident-polyfork-cast,
// CC BY 4.0) wearing the guest's three cues: top colour, hairstyle, glasses or mask (survey/src/shared/guestLook.ts). Its own Idle and
// Walk clips, with the wave, the flight and the small gestures laid over them by pointing its limbs.
import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GENERIC_LOOK, type GuestLook, type Hair } from '../survey/src/shared/guestLook.ts';
import type { GuestFrame } from './guestJourney.ts';

const BODY = new URL('../asset/models/resident-polyfork-cast/resident-itsuki-polyfork.glb', import.meta.url).href;
const LONG = new URL('../asset/models/resident-polyfork-cast/resident-shino-polyfork.glb', import.meta.url).href;
const SHORT = new URL('../asset/models/resident-polyfork-courier/resident-polyfork-courier.glb', import.meta.url).href;
const TONE = { dark: '#2b2523', brown: '#6b4630', light: '#c9a56b' } as const;
/** Looks awaiting rex's pick (2026-12-08): head size, flight pose, wave. The first of each is the default. */
export const GUEST_STYLES = { build: ['soft', 'natural', 'toy'], flight: ['glide', 'reach', 'float'], wave: ['big', 'both', 'small'] } as const;
export type GuestStyle = { [K in keyof typeof GUEST_STYLES]: typeof GUEST_STYLES[K][number] };
const HEAD = { soft: 1.22, natural: 1, toy: 1.6 };

type Limb = readonly [bone: string, child: string];
const ARM = { L: [['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand']], R: [['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand']] } as const satisfies Record<string, readonly Limb[]>;
const LEG = { L: [['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot']], R: [['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot']] } as const satisfies Record<string, readonly Limb[]>;

const skinned = (root: T.Object3D, name: string) => {
  const found = root.getObjectByName(name);
  if (!(found instanceof T.SkinnedMesh)) throw new Error(`guest figure: no ${name}`);
  return found;
};
/** A head part of another resident, in its head bone's frame, so it can hang on any resident's head. */
function headPart(gltf: GLTF, name: string) {
  const mesh = skinned(gltf.scene, name), geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[mesh.skeleton.bones.findIndex(b => b.name === 'Head')]);
  for (const key of ['skinIndex', 'skinWeight', 'color']) geometry.deleteAttribute(key);
  return geometry;
}

function puppet(source: GLTF) {
  const root = new T.Group(), body = clone(source.scene), mixer = new T.AnimationMixer(body);
  root.add(body); root.rotation.order = 'YXZ';
  const play = (name: string) => { const clip = T.AnimationClip.findByName(source.animations, name); if (!clip) throw new Error(`guest figure: no ${name} clip`); const action = mixer.clipAction(clip); action.play(); return { action, length: clip.duration }; };
  const idle = play('Idle'), walk = play('Walk');
  const bones = new Map<string, T.Object3D>();
  body.traverse(o => { if (o instanceof T.Bone) bones.set(o.name, o); if (o instanceof T.Mesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  const bone = (name: string) => { const b = bones.get(name); if (!b) throw new Error(`guest figure: no bone ${name}`); return b; };
  const a = new T.Vector3(), b = new T.Vector3(), to = new T.Vector3(), q = new T.Quaternion(), parent = new T.Quaternion(), self = new T.Quaternion(), whole = new T.Quaternion();
  return {
    root, body, bone,
    /** Clips at their own time: `steps` metres walked, `walking` 0–1. */
    clips(time: number, steps: number, walking: number) {
      idle.action.weight = 1 - walking; walk.action.weight = walking;
      idle.action.time = time % idle.length; walk.action.time = steps / 1.35 * walk.length % walk.length;
      mixer.update(0); root.updateMatrixWorld(true);
    },
    /** Turns `limb` towards `dir` (figure frame: +z front, +x its left), `w` of the way. */
    point([name, child]: Limb, dir: readonly [number, number, number], w: number) {
      if (w <= 0) return;
      const limb = bone(name);
      a.setFromMatrixPosition(limb.matrixWorld); b.setFromMatrixPosition(bone(child).matrixWorld).sub(a).normalize();
      to.set(...dir).normalize().applyQuaternion(root.getWorldQuaternion(whole));
      q.setFromUnitVectors(b, to); self.identity().slerp(q, w);
      limb.parent!.getWorldQuaternion(parent);
      limb.quaternion.premultiply(parent.clone().invert().multiply(self).multiply(parent));
      limb.updateMatrixWorld(true);
    },
  };
}

export async function createGuestFigure(scene: T.Scene) {
  const loader = new GLTFLoader(), [base, long, short] = await Promise.all([BODY, LONG, SHORT].map(url => loader.loadAsync(url)));
  const group = new T.Group(); group.name = 'guest-character'; group.visible = false;
  const plain = (color: string, roughness = .75) => new T.MeshStandardMaterial({ color, roughness });
  const guest = puppet(base), top = plain(GENERIC_LOOK.top), hairMaterial = plain(TONE.dark), head = guest.bone('Head');
  const dress = (who: typeof guest, shirt: T.Material, legs: T.Material, hair: T.Material) => {
    for (const name of ['gear_belt', 'gear_belt_pouch']) who.body.getObjectByName(name)?.removeFromParent();
    const strip = (name: string, material: T.Material) => { const mesh = skinned(who.body, name); mesh.material = material; return mesh; };
    strip('attach-top-mesh', shirt); strip('attach-bottom-mesh', legs);
    return strip('attach-hair-mesh', hair);
  };
  const bun = dress(guest, top, plain('#39424f'), hairMaterial);
  // Head parts in the body's bind pose (metres, figure frame), hung on its head bone.
  const bind = bun.skeleton.boneInverses[bun.skeleton.bones.findIndex(b => b.name === 'Head')];
  const onHead = (geometry: T.BufferGeometry, material: T.Material, local = false) => {
    const mesh = new T.Mesh(local ? geometry : geometry.applyMatrix4(bind), material);
    mesh.castShadow = true; mesh.frustumCulled = false; head.add(mesh);
    return mesh;
  };
  const cap = plain('#3b4656');
  const hairs: Record<Hair, T.Object3D[]> = {
    short: [onHead(headPart(short, 'attach-hair-mesh'), hairMaterial, true), onHead(new T.SphereGeometry(.112, 20, 10, 0, 7, 0, 1.5).scale(1, .95, 1.08).translate(0, 1.6, 0), hairMaterial)],
    long: [onHead(headPart(long, 'attach-hair-mesh'), hairMaterial, true)],
    tied: [bun],
    covered: [onHead(headPart(short, 'attach-hair-mesh'), hairMaterial, true), onHead(headPart(short, 'attach-hat-mesh'), cap, true)],
  };
  const frame = plain('#15181d', .4), rim = (x: number) => new T.TorusGeometry(.027, .0045, 6, 20).translate(x, 1.602, .128);
  const glasses = [rim(-.037), rim(.037), new T.BoxGeometry(.022, .005, .005).translate(0, 1.606, .13), new T.BoxGeometry(.004, .006, .12).translate(-.098, 1.606, .07), new T.BoxGeometry(.004, .006, .12).translate(.098, 1.606, .07)].map(g => onHead(g, frame));
  const mask = [onHead(new T.SphereGeometry(.075, 18, 12, 0, Math.PI, .55, 1.9).scale(1, .8, .8).translate(0, 1.525, .07), plain('#f4f6f8', .9))];
  const people = ['#8d97a3', '#b9b2a6', '#6f7c86'].map((shirt, i) => {
    const who = puppet(base);
    dress(who, plain(shirt), plain(['#4b5058', '#5a5048', '#38404a'][i]), plain(['#2b2523', '#5a4334', '#1f1d1e'][i]));
    group.add(who.root); who.root.visible = false;
    return who;
  });
  group.add(guest.root); scene.add(group);

  let style: GuestStyle = { build: 'soft', flight: 'glide', wave: 'big' };
  const setLook = (look: GuestLook) => {
    top.color.set(look.top); hairMaterial.color.set(TONE[look.tone]);
    // Every part stays in the scene and only its visibility changes, so a new guest compiles nothing.
    for (const [name, parts] of Object.entries(hairs)) for (const part of parts) part.visible = false;
    for (const part of hairs[look.hair]) part.visible = true;
    for (const part of glasses) part.visible = look.glasses;
    for (const part of mask) part.visible = look.mask;
  };
  setLook(GENERIC_LOOK);

  function gesture(who: typeof guest, act: GuestFrame['act'], time: number, w: number) {
    const s = Math.sin(time * 1.7), slow = Math.sin(time * .9);
    if (act === 'talk') { who.point(ARM.R[0], [-.35, -.85, .35], w); who.point(ARM.R[1], [.1 + .2 * s, .15 + .25 * slow, 1], w * .9); }
    if (act === 'point') { who.point(ARM.R[0], [-.35, .15 + .05 * slow, 1], w * smoothPulse(time, 6)); who.point(ARM.R[1], [-.25, .35, 1], w * smoothPulse(time, 6)); }
    if (act === 'stretch') for (const [side, x] of [['L', 1], ['R', -1]] as const) { who.point(ARM[side][0], [x * (.55 + .15 * slow), 1, 0], w); who.point(ARM[side][1], [x * (-.1 + .25 * slow), 1, .05], w); }
    if (act === 'gaze' || act === 'point') who.point(['Neck', 'Head'], [.12 * slow, 1, -.22], w * .7);
  }
  return {
    group, setLook,
    setStyle(next: Partial<GuestStyle>) { style = { ...style, ...next }; },
    set(f: GuestFrame | null) {
      group.visible = !!f;
      if (!f) return;
      const { root } = guest, g = 1 - f.fly, walking = f.act === 'stroll' ? g * (1 - f.wave) : 0;
      root.position.set(...f.position); root.scale.setScalar(f.scale);
      const lean = style.flight === 'float' ? f.lean * .35 : f.lean;
      root.rotation.set(lean, f.yaw, -f.bank);
      guest.clips(f.time, f.walked, walking);
      head.scale.setScalar(HEAD[style.build]);
      if (f.fly > 0) {
        const flutter = Math.sin(f.time * 3.1) * .07, reach = style.flight === 'reach';
        for (const [side, x] of [['L', 1], ['R', -1]] as const) {
          const forward = reach && side === 'R';
          guest.point(ARM[side][0], forward ? [x * .25, 1, .1] : style.flight === 'float' ? [x * .8, -.35, .1] : [x * .62, -.75, -.3], f.fly);
          guest.point(ARM[side][1], forward ? [x * .05, 1, .1] : style.flight === 'float' ? [x * .7, -.1, .35] : [x * .5, -.85, -.35], f.fly);
          guest.point(LEG[side][0], [x * .09, -1, x * flutter - .08 + (side === 'R' ? .22 : 0)], f.fly);
          guest.point(LEG[side][1], [x * .05, -1, x * flutter - (side === 'R' ? .55 : .2)], f.fly);
        }
        // Prone, it still looks where it flies.
        guest.point(['Neck', 'Head'], [0, 1, -.55], f.fly * (style.flight === 'float' ? .2 : .8));
      }
      if (f.wave > 0) {
        const swing = Math.sin(f.time * 9.5) * (style.wave === 'small' ? .28 : .5), small = style.wave === 'small';
        for (const [side, x] of style.wave === 'both' ? [['L', 1], ['R', -1]] as const : [['R', -1]] as const) {
          guest.point(ARM[side][0], small ? [x * .4, -.8, .35] : [x * .8, .55, .2], f.wave);
          guest.point(ARM[side][1], small ? [x * (.35 + swing), 1, .45] : [x * .25 + swing, 1, .12], f.wave);
        }
      }
      gesture(guest, f.act, f.time, g * (1 - f.wave));
      people.forEach((who, i) => {
        const at = f.crowd[i];
        who.root.visible = !!at;
        if (!at) return;
        who.root.position.set(...at.position); who.root.rotation.y = at.yaw;
        who.clips(f.time + i * .9, 0, 0);
        gesture(who, f.act === 'talk' && i ? 'talk' : 'gaze', f.time + i * 2.3, .8);
      });
    },
  };
}
/** 0–1–0 over the first 60 % of every `period` s. */
const smoothPulse = (time: number, period: number) => { const u = (time % period) / period / .6; return u > 1 ? 0 : Math.min(1, Math.sin(Math.PI * u) * 1.8); };
