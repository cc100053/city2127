// The guest character's figure (src/guestJourney.ts says where it is), wearing the guest's three cues: top colour, hairstyle, glasses or
// mask (survey/src/shared/guestLook.ts). `guest.model` 1: the chibi built to the owner's design sheet (asset/models/guest-chibi), its parts
// swapped by name; 0: the found Polyfork resident it replaced (asset/models/resident-polyfork-cast, CC BY 4.0). Both play the Polyfork
// Idle and Walk clips on the same skeleton, with the flight and the small gestures laid over them by pointing its limbs.
import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { GENERIC_LOOK, type GuestLook, type Hair } from '../survey/src/shared/guestLook.ts';
import { attitude, type GuestFrame, type GuestStyle } from './guestJourney.ts';

const BODY = new URL('../asset/models/resident-polyfork-cast/resident-itsuki-polyfork.glb', import.meta.url).href;
const CAP = new URL('../asset/models/resident-polyfork-courier/resident-polyfork-courier.glb', import.meta.url).href;
const CHIBI = new URL('../asset/models/guest-chibi/guest-chibi.glb', import.meta.url).href;
/** The chibi's parts for each cue, by node name (asset/models/guest-chibi/build.py). */
const CHIBI_HAIR: Record<Hair, string[]> = {
  short: ['hair_short'], long: ['hair_bob'], tied: ['hair_ponytail', 'hair_ponytail_tail'], messy: ['hair_messy', 'hair_messy_tufts'],
  covered: ['hair_short', 'acc_cap', 'acc_cap_seams', 'acc_cap_brim', 'acc_cap_button'],
};
const CHIBI_GLASSES = ['acc_glasses'], CHIBI_MASK = ['acc_mask', 'acc_mask_loops'];
/** The chibi's big head hangs forward on the adult Walk clip: lifted this much (radians) while it walks. */
const CHIBI_LIFT = .24;
const TONE = { dark: '#2b2523', brown: '#6b4630', light: '#c9a56b' } as const;
const HEAD = { soft: 1.22, natural: 1, toy: 1.6 };

type Limb = readonly [bone: string, child: string];
const ARM = { L: [['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand']], R: [['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand']] } as const satisfies Record<string, readonly Limb[]>;
const LEG = { L: [['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot']], R: [['RightUpLeg', 'RightLeg'], ['RightLeg', 'RightFoot']] } as const satisfies Record<string, readonly Limb[]>;

const skinned = (root: T.Object3D, name: string) => {
  const found = root.getObjectByName(name);
  if (!(found instanceof T.SkinnedMesh)) throw new Error(`guest figure: no ${name}`);
  return found;
};
/** The resident's own hair without its ponytail (everything behind the back of the head), in the head bone's frame. */
function cropped(mesh: T.SkinnedMesh, inverse: T.Matrix4) {
  const geometry = mesh.geometry.toNonIndexed(), p = geometry.getAttribute('position'), n = geometry.getAttribute('normal'), keep: number[] = [];
  for (let i = 0; i < p.count; i += 3) if (Math.min(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2)) > -.125) keep.push(i, i + 1, i + 2);
  const out = new T.BufferGeometry(), take = (a: T.BufferAttribute | T.InterleavedBufferAttribute) => new T.Float32BufferAttribute(keep.flatMap(i => [a.getX(i), a.getY(i), a.getZ(i)]), 3);
  out.setAttribute('position', take(p)); out.setAttribute('normal', take(n));
  return out.applyMatrix4(inverse);
}
/** A head part of another resident, in its head bone's frame, so it can hang on any resident's head. */
function headPart(gltf: GLTF, name: string) {
  const mesh = skinned(gltf.scene, name), geometry = mesh.geometry.clone();
  geometry.applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[mesh.skeleton.bones.findIndex(b => b.name === 'Head')]);
  for (const key of ['skinIndex', 'skinWeight', 'color']) geometry.deleteAttribute(key);
  return geometry;
}

/** `stride`: metres one Walk cycle covers on this body's legs. */
function puppet(source: GLTF, stride = 1.35) {
  const root = new T.Group(), body = clone(source.scene), mixer = new T.AnimationMixer(body);
  root.add(body);
  const play = (name: string) => { const clip = T.AnimationClip.findByName(source.animations, name); if (!clip) throw new Error(`guest figure: no ${name} clip`); const action = mixer.clipAction(clip); action.play(); return { action, length: clip.duration }; };
  const idle = play('Idle'), walk = play('Walk');
  const bones = new Map<string, T.Object3D>();
  body.traverse(o => { if (o instanceof T.Bone) bones.set(o.name, o); if (o instanceof T.Mesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
  const bone = (name: string) => { const b = bones.get(name); if (!b) throw new Error(`guest figure: no bone ${name}`); return b; };
  /** Limbs turned in the last frame, as their clip left them: the mixer only writes what its clips change. */
  const clean = new Map<T.Object3D, T.Quaternion>();
  const a = new T.Vector3(), b = new T.Vector3(), to = new T.Vector3(), q = new T.Quaternion(), parent = new T.Quaternion(), self = new T.Quaternion(), whole = new T.Quaternion();
  return {
    root, body, bone,
    /** Clips at their own time: `steps` metres walked, `walking` 0–1. */
    clips(time: number, steps: number, walking: number) {
      for (const [limb, pose] of clean) limb.quaternion.copy(pose);
      clean.clear();
      idle.action.weight = 1 - walking; walk.action.weight = walking;
      idle.action.time = time % idle.length; walk.action.time = steps / stride * walk.length % walk.length;
      mixer.update(0); root.updateMatrixWorld(true);
    },
    /** Turns `limb` towards `dir` (figure frame: +z front, +x its left), `w` of the way. */
    point([name, child]: Limb, dir: readonly [number, number, number], w: number) {
      if (w <= 0) return;
      const limb = bone(name);
      if (!clean.has(limb)) clean.set(limb, limb.quaternion.clone());
      a.setFromMatrixPosition(limb.matrixWorld); b.setFromMatrixPosition(bone(child).matrixWorld).sub(a).normalize();
      to.set(...dir).normalize().applyQuaternion(root.getWorldQuaternion(whole));
      q.setFromUnitVectors(b, to); self.identity().slerp(q, w);
      limb.parent!.getWorldQuaternion(parent);
      limb.quaternion.premultiply(parent.clone().invert().multiply(self).multiply(parent));
      limb.updateMatrixWorld(true);
    },
    /** Turns a bone `angle` radians about an axis of the figure's frame. */
    twist(name: string, axis: readonly [number, number, number], angle: number) {
      const limb = bone(name);
      if (!clean.has(limb)) clean.set(limb, limb.quaternion.clone());
      self.setFromAxisAngle(to.set(...axis).applyQuaternion(root.getWorldQuaternion(whole)), angle);
      limb.parent!.getWorldQuaternion(parent);
      limb.quaternion.premultiply(parent.clone().invert().multiply(self).multiply(parent));
      limb.updateMatrixWorld(true);
    },
  };
}

export async function createGuestFigure(scene: T.Scene) {
  const loader = new GLTFLoader(), [base, courier, chibiSource] = await Promise.all([BODY, CAP, CHIBI].map(url => loader.loadAsync(url)));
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
  bun.visible = false;
  const onHead = (geometry: T.BufferGeometry, material: T.Material, local = false) => {
    const mesh = new T.Mesh(local ? geometry : geometry.applyMatrix4(bind), material);
    mesh.castShadow = true; mesh.frustumCulled = false; head.add(mesh);
    return mesh;
  };
  const cap = plain('#3b4656'), crop = () => onHead(cropped(bun, bind), hairMaterial, true);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const hairs: Record<Hair, T.Object3D[]> = {
    short: [crop()],
    // Loose hair to the shoulders: a curtain behind, a strand each side.
    long: [crop(), ...[box(.222, .34, .05, 0, 1.46, -.088), box(.03, .3, .12, -.113, 1.47, -.03), box(.03, .3, .12, .113, 1.47, -.03)].map(g => onHead(g, hairMaterial))],
    tied: [crop(), onHead(new T.IcosahedronGeometry(.062, 1).translate(0, 1.785, -.035), hairMaterial), onHead(new T.CylinderGeometry(.034, .04, .02, 8).translate(0, 1.735, -.035), cap)],
    covered: [onHead(headPart(courier, 'attach-hair-mesh'), hairMaterial, true), onHead(headPart(courier, 'attach-hat-mesh'), cap, true)],
    messy: [crop()],
  };
  const frame = plain('#15181d', .4), rim = (x: number) => new T.TorusGeometry(.027, .0045, 6, 20).translate(x, 1.602, .128);
  const glasses = [rim(-.037), rim(.037), new T.BoxGeometry(.022, .005, .005).translate(0, 1.606, .13), new T.BoxGeometry(.004, .006, .12).translate(-.098, 1.606, .07), new T.BoxGeometry(.004, .006, .12).translate(.098, 1.606, .07)].map(g => onHead(g, frame));
  const cloth = plain('#f4f6f8', .9), mask = [box(.15, .085, .05, 0, 1.535, .117), box(.212, .012, .1, 0, 1.56, .05), box(.212, .012, .1, 0, 1.515, .05)].map(g => onHead(g, cloth));
  // The resident's mouth is a straight line: the guest smiles.
  const smile = onHead(new T.CircleGeometry(.03, 16, Math.PI, Math.PI).translate(0, 1.528, .1085), plain('#7c2f2c', .9));
  const people = ['#8d97a3', '#b9b2a6', '#6f7c86'].map((shirt, i) => {
    const who = puppet(base);
    dress(who, plain(shirt), plain(['#4b5058', '#5a5048', '#38404a'][i]), plain(['#2b2523', '#5a4334', '#1f1d1e'][i]));
    group.add(who.root); who.root.visible = false;
    return who;
  });
  // The chibi: its legs are .57 of the resident's, so a Walk cycle covers .57 of the ground. Its own top and hair materials take the cues.
  const chibi = puppet(chibiSource, 1.35 * .57), chibiTop = plain(GENERIC_LOOK.top, .8), chibiHair = plain(TONE.dark, .8);
  // The cap takes the guest's cap colour; its seams are the same colour, darker.
  const chibiCap = plain(GENERIC_LOOK.cap, .75), chibiSeam = plain(GENERIC_LOOK.cap, .75), DIM = .55;
  chibi.body.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    const named = (m: T.Material) => ({ top: chibiTop, hair: chibiHair, cap: chibiCap, cap_seam: chibiSeam } as Record<string, T.Material>)[m.name] ?? m;
    o.material = Array.isArray(o.material) ? o.material.map(named) : named(o.material);
  });
  const part = (name: string) => { const found = chibi.body.getObjectByName(name); if (!found) throw new Error(`guest figure: no chibi ${name}`); return found; };
  const chibiParts = {
    hair: Object.fromEntries(Object.entries(CHIBI_HAIR).map(([k, names]) => [k, names.map(part)])) as Record<Hair, T.Object3D[]>,
    glasses: CHIBI_GLASSES.map(part), mask: CHIBI_MASK.map(part),
  };
  group.add(guest.root, chibi.root); scene.add(group);

  let style: GuestStyle = { build: 'soft' };
  /** null: every part at once, so the loading frames compile them all. */
  const setLook = (look: GuestLook | null) => {
    const chibiAll = [...Object.values(chibiParts.hair).flat(), ...chibiParts.glasses, ...chibiParts.mask];
    if (!look) { for (const part of [...Object.values(hairs).flat(), ...glasses, ...mask, ...chibiAll]) part.visible = true; return; }
    top.color.set(look.top); hairMaterial.color.set(TONE[look.tone]); chibiTop.color.set(look.top); chibiHair.color.set(TONE[look.tone]);
    chibiCap.color.set(look.cap); chibiSeam.color.set(look.cap).multiplyScalar(DIM);
    for (const part of chibiAll) part.visible = false;
    for (const part of chibiParts.hair[look.hair]) part.visible = true;
    for (const part of chibiParts.glasses) part.visible = look.glasses;
    for (const part of chibiParts.mask) part.visible = look.mask;
    // Every part stays in the scene and only its visibility changes, so a new guest compiles nothing.
    for (const [name, parts] of Object.entries(hairs)) for (const part of parts) part.visible = false;
    for (const part of hairs[look.hair]) part.visible = true;
    for (const part of glasses) part.visible = look.glasses;
    for (const part of mask) part.visible = look.mask;
    smile.visible = !look.mask;
  };
  setLook(GENERIC_LOOK);

  /** The Idle clip stands with its legs wide apart. */
  const atEase = (who: Puppet, w: number) => { for (const [side, x] of [['L', 1], ['R', -1]] as const) { who.point(LEG[side][0], [x * .045, -1, .02], w); who.point(LEG[side][1], [x * .01, -1, -.03], w); } };
  function gesture(who: Puppet, act: GuestFrame['act'], time: number, w: number) {
    const s = Math.sin(time * 1.7), slow = Math.sin(time * .9);
    if (act === 'talk') { who.point(ARM.R[0], [-.35, -.85, .35], w); who.point(ARM.R[1], [.1 + .2 * s, .15 + .25 * slow, 1], w * .9); }
    if (act === 'point') { who.point(ARM.R[0], [-.35, .15 + .05 * slow, 1], w * smoothPulse(time, 6)); who.point(ARM.R[1], [-.25, .35, 1], w * smoothPulse(time, 6)); }
    if (act === 'stretch') for (const [side, x] of [['L', 1], ['R', -1]] as const) { who.point(ARM[side][0], [x * (.55 + .15 * slow), 1, 0], w); who.point(ARM[side][1], [x * (-.1 + .25 * slow), 1, .05], w); }
    if (act === 'gaze' || act === 'point') who.point(['Neck', 'Head'], [.12 * slow, 1, -.22], w * .7);
  }
  /** A body that flies: prone it steers with arms and shoulders and its legs trail; where the flight slows it hangs upright, legs loose. */
  function airborne(guest: Puppet, { time: t, fly, lean, roll: turned, trail, glance, surge }: GuestFrame) {
    const prone = Math.sin(lean), hang = 1 - prone, breath = Math.sin(t * 1.9), ahead = Math.max(0, surge), back = Math.max(0, -surge);
    // A whole roll is no turn: the arms only answer the part that leans.
    const roll = Math.sin(turned) * fly;
    guest.twist('Spine', [0, 0, 1], roll * .2); guest.twist('Spine1', [0, 1, 0], roll * .18);
    guest.twist('Spine', [1, 0, 0], (-.1 * prone + .03 * breath) * fly); guest.twist('Spine2', [1, 0, 0], (-.12 * prone + .02 * breath) * fly);
    for (const [side, x] of [['L', 1], ['R', -1]] as const) {
      // Arms: out as wings, the inner one down and forward in a turn, swept back when it shoots ahead.
      const inner = x * roll, sweep = .85 - .5 * ahead + .3 * Math.abs(roll), sway = Math.sin(t * 2.3 + x), kick = Math.sin(t * 4.2) * x, late = Math.sin(t * 4.2 - .8) * x;
      guest.point(ARM[side][0], [x * (sweep * prone + .5 * hang), -.55 * prone - .8 * hang + inner * .4, (.12 + inner * .3) * prone + .12 * hang + .05 * sway], fly);
      guest.point(ARM[side][1], [x * (sweep * .8 * prone + .35 * hang), -.65 * prone - .65 * hang + inner * .35, (.05 + inner * .2) * prone + .4 * hang + .08 * Math.sin(t * 2.3 + x - .7)], fly);
      // Legs: behind the roll, a slow kick; hanging, one knee up; falling back, both swing forward.
      guest.point(LEG[side][0], [x * .1 - trail * .6, -1, (.1 * kick - .05) * prone + ((x > 0 ? .42 : .05) + .16 * Math.sin(t * 1.9 + x)) * hang + .5 * back], fly);
      guest.point(LEG[side][1], [x * .06 - trail * .9, -1, (.16 * late - .28) * prone - (x > 0 ? .55 : .3) * hang - .5 * back], fly);
    }
    // Prone, it still looks where it flies; its head is in the turn before its body.
    guest.point(['Neck', 'Head'], [roll * .25, 1, -.75 * prone], fly * .85);
    guest.twist('Head', [0, Math.cos(lean), -Math.sin(lean)], glance * fly);
  }
  return {
    group, setLook,
    setStyle(next: Partial<GuestStyle>) { style = { ...style, ...next }; },
    set(f: GuestFrame | null) {
      group.visible = !!f;
      if (!f) return;
      const small = !!f.model, who = small ? chibi : guest, g = 1 - f.fly, walking = f.act === 'stroll' ? g * (1 - f.facing) : 0;
      chibi.root.visible = small; guest.root.visible = !small;
      const { root } = who;
      root.position.set(...f.position); root.scale.setScalar(f.scale);
      attitude(f, root.quaternion);
      who.clips(f.time, f.walked, walking);
      if (!small) head.scale.setScalar(HEAD[style.build]);
      if (f.fly > 0) airborne(who, f);
      atEase(who, g * (1 - walking));
      gesture(who, f.act, f.time, g * (1 - f.facing));
      if (small && walking > 0) { who.twist('Neck', [1, 0, 0], -CHIBI_LIFT * .4 * walking); who.twist('Head', [1, 0, 0], -CHIBI_LIFT * .6 * walking); }
      people.forEach((who, i) => {
        const at = f.crowd[i];
        who.root.visible = !!at;
        if (!at) return;
        who.root.position.set(...at.position); who.root.rotation.y = at.yaw; who.root.scale.setScalar(at.scale);
        who.clips(f.time + i * .9, 0, 0);
        atEase(who, 1);
        gesture(who, f.act === 'talk' && i ? 'talk' : 'gaze', f.time + i * 2.3, .8);
      });
    },
  };
}
export type GuestFigure = Awaited<ReturnType<typeof createGuestFigure>>;
type Puppet = ReturnType<typeof puppet>;
/** 0–1–0 over the first 60 % of every `period` s. */
const smoothPulse = (time: number, period: number) => { const u = (time % period) / period / .6; return u > 1 ? 0 : Math.min(1, Math.sin(Math.PI * u) * 1.8); };
