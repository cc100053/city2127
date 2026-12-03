// DEV-only `?rotation&itsuki`: after a live Q05-B result's building change, the camera visits 樹 (Itsuki), who knows the giant
// leaf best, for one resident beat (src/itsukiTimeline.ts), then eases back to hero. Rigs: asset/models/resident-itsuki. The accepted
// leaf GLB is not edited: the dry tip is a runtime fade of its own mist vertex alpha near the tip, restored when the beat ends.
import * as T from 'three';
import { addCityModel } from './modelAssets.ts';
import { BREATHING_LEAF, BREATHING_LEAF_MOVING } from './breathingLeaf.ts';
import {
  ITSUKI_CAMERAS, ITSUKI_CAPTION, ITSUKI_ENTER, ITSUKI_POST, POST_BUTTON, ITSUKI_RIM, ITSUKI_STOOL, ITSUKI_TRICKLE, ITSUKI_KIDS, ITSUKI_STEM, ITSUKI_STEM_SPOT, ITSUKI_TIP, ITSUKI_TIP_SPOT,
  itsukiDuration, itsukiPose, type ItsukiPose,
} from './itsukiTimeline.ts';
import { loadSkinnedResident, polyforkJoints, type SkinnedResident } from './skinResident.ts';

const ITSUKI_URL = new URL('../asset/models/resident-itsuki/resident-itsuki.glb', import.meta.url).href;
const SET_URL = new URL('../asset/models/resident-itsuki/itsuki-set.glb', import.meta.url).href;
// Itsuki and the two children on found Polyfork models (asset/models/resident-polyfork-cast), scaled to the rigid heights (1.66 m;
// 1.12 and 1.22 m); `itsukiRigid` keeps the rigid figures.
const SKIN_URL = new URL('../asset/models/resident-polyfork-cast/resident-itsuki-polyfork.glb', import.meta.url).href;
const KID_URLS = ['kid-itsuki-a-polyfork', 'kid-itsuki-b-polyfork'].map(name => new URL(`../asset/models/resident-polyfork-cast/${name}.glb`, import.meta.url).href);
const SKIN_SCALE = .95, KID_SCALES = [.96, 1.02];
const KID_HEIGHTS = [1.12, 1.22];
const LOT: [number, number, number] = [-210, 0, -135];
/** Mist vertices within GAP_INNER metres (horizontal) of the tip go fully dry; the fade ends at GAP_OUTER. */
const GAP_INNER = 1.25, GAP_OUTER = 2.3;
const FLAKES = 26;

type Hooks = { cancelHeadline: () => void; returnHome: () => void; hideLabel: () => void };

export function startItsuki(scene: T.Scene, camera: T.PerspectiveCamera, controls: { target: T.Vector3; enabled: boolean }, params: URLSearchParams, hooks: Hooks) {
  const root = new T.Group();
  root.name = 'itsuki-beat';
  root.visible = false;
  scene.add(root);
  let itsuki: T.Object3D | null = null, set: T.Object3D | null = null;
  let skin: SkinnedResident | null = null;
  const kidSkins: (SkinnedResident | null)[] = [];
  const joints: Record<string, T.Object3D> = {};
  const kidJoints: Record<string, T.Object3D>[] = [];
  const ground = { tip: .55, enter: .3, kids: [] as [number, number][] };
  const raycaster = new T.Raycaster();
  const groundAt = (x: number, z: number, fallback: number) => {
    raycaster.set(new T.Vector3(x, 30, z), new T.Vector3(0, -1, 0));
    raycaster.camera = camera;                                                // sprites in the scene need it
    // The first visible mesh below 1.2 m that is not the beat's own: the walk, kerb or lawn (the leaf hangs higher).
    const hit = raycaster.intersectObjects(scene.children, true).find(h => {
      for (let o: T.Object3D | null = h.object; o; o = o.parent) if (o === root || !o.visible) return false;
      return h.point.y < 1.2 && (h.object as T.Mesh).isMesh;
    });
    return hit ? hit.point.y : fallback;
  };

  Promise.all([addCityModel(root, ITSUKI_URL, [0, 0, 0]), addCityModel(root, SET_URL, LOT)]).then(async ([person, props]) => {
    for (const o of [person, props]) o.traverse(object => { object.castShadow = false; object.receiveShadow = false; });
    person.traverse(object => { joints[object.name] = object; });
    // The held brush is built bristles-up in the fist; turn it about the grip so the bristles reach past the fingers.
    if (joints.brush) joints.brush.rotation.x = Math.PI;
    // Shown upright (hand pitched -π and twisted π) the screen reads upside down: turn the digits half a turn about their own
    // centre (build_itsuki.py digits(): x -0.0145…0.0099, height 2 cells of 6.2 mm).
    for (const name of ['thermo36', 'thermo27']) {
      const digits = joints[name];
      if (!digits) continue;
      digits.rotation.z = Math.PI;
      digits.position.x += 2 * -.0023;
      digits.position.y += 2 * .0062;
    }
    for (const id of ['A', 'B']) {
      const j: Record<string, T.Object3D> = {};
      props.traverse(object => { if (object.name.startsWith(`kid${id}`)) j[object.name.slice(4)] = object; });
      kidJoints.push(j);
    }
    const crust = props.getObjectByName('tip_crust') as T.Mesh | undefined;
    crust?.traverse(o => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined; if (m) { m.transparent = true; } });
    if (!params.has('itsukiRigid')) {
      // The rigid rigs still run hidden and drive the skeletons; the held brush and thermometer move onto the skinned hands.
      skin = await loadSkinnedResident({ url: SKIN_URL, space: person, rigid: person, props: [joints.brush, joints.thermo], scale: SKIN_SCALE,
        joints: polyforkJoints(name => joints[name], ['hips', 'torso', 'head', 'upperArmL', 'lowerArmL', 'handL', 'upperArmR', 'lowerArmR', 'handR',
          'upperLegL', 'lowerLegL', 'footL', 'upperLegR', 'lowerLegR', 'footR']) });
      for (const [i, id] of ['A', 'B'].entries()) {
        const body = props.getObjectByName(`kid${id}hips`), rig = kidJoints[i];
        // The kid rigs' top node is the hips (at 0.86 × height / 1.66 m above the ground): the figure hangs below it, feet on the ground.
        kidSkins[i] = body ? await loadSkinnedResident({ url: KID_URLS[i], space: body, rigid: body, scale: KID_SCALES[i], offset: [0, -.86 * KID_HEIGHTS[i] / 1.66, 0],
          joints: polyforkJoints(name => rig[name], ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) }) : null;
      }
    }
    itsuki = person; set = props;
  });

  // The leaf's flush post beside the walk (K3): a slim white post, an aqua band and a tilted panel whose button lights when she
  // presses it, sending water down the veins to wash the tip. ponytail: built here, not a library prop, until a second scene needs one.
  const post = new T.Group();
  post.name = 'itsuki-flush-post';
  const postWhite = new T.MeshStandardMaterial({ color: '#eef1ee', roughness: .45 }), postAqua = new T.MeshStandardMaterial({ color: '#56c6d8', roughness: .4 });
  const buttonMat = new T.MeshBasicMaterial({ color: '#2f6f79', toneMapped: false }), BUTTON_OFF = new T.Color('#2f6f79'), BUTTON_ON = new T.Color('#c4f8ff').multiplyScalar(2.2);
  const panel = new T.Group();
  panel.position.y = POST_BUTTON;
  panel.rotation.x = -.5; // tilted back toward her eye
  panel.add(new T.Mesh(new T.BoxGeometry(.2, .15, .03), postWhite), new T.Mesh(new T.CylinderGeometry(.035, .035, .02, 20).rotateX(Math.PI / 2).translate(0, 0, .02), buttonMat));
  post.add(new T.Mesh(new T.CylinderGeometry(.09, .11, .06, 20).translate(0, .03, 0), postWhite), new T.Mesh(new T.BoxGeometry(.1, POST_BUTTON - .05, .1).translate(0, (POST_BUTTON - .05) / 2, -.03), postWhite),
    new T.Mesh(new T.BoxGeometry(.104, .05, .104).translate(0, .72, -.03), postAqua), panel);
  root.add(post);
  /** The button's face (world), the press target. */
  const button = new T.Vector3();
  // Flakes: small salt chips washed off the rim by the water.
  const flakeMesh = new T.InstancedMesh(new T.BoxGeometry(.035, .012, .03), new T.MeshStandardMaterial({ color: '#f4f2ea', roughness: .9 }), FLAKES);
  flakeMesh.name = 'itsuki-flakes';
  root.add(flakeMesh);
  const flakeSeeds = Array.from({ length: FLAKES }, (_, i) => ({ start: i / FLAKES, dx: Math.sin(i * 2.3) * .5, dz: Math.cos(i * 1.7) * .35, spin: i * .9 }));
  const dummy = new T.Object3D();

  const glow = new T.Mesh(new T.SphereGeometry(.045, 10, 6), new T.MeshBasicMaterial({ color: '#9fd6ff', transparent: true, opacity: .8, depthWrite: false }));
  glow.name = 'itsuki-flow-front';
  glow.renderOrder = 3;
  root.add(glow);
  // Face fill, stronger at night.
  const fill = new T.SpotLight('#ffe2c6', 0, 7, .16, .6, 2);
  fill.name = 'itsuki-fill';
  root.add(fill, fill.target);

  const caption = document.createElement('div');
  caption.textContent = ITSUKI_CAPTION;
  caption.lang = 'ja';
  caption.style.cssText = 'position:fixed;left:44px;bottom:44px;z-index:4;padding:14px 20px;border-radius:10px;background:#f9f8f0e6;color:#2f3d36;font:600 22px/1.5 system-ui,"Noto Sans JP",sans-serif;pointer-events:none;box-shadow:0 8px 30px #38432b26';
  caption.hidden = true;
  document.body.append(caption);

  // The leaf's mist near the tip: original vertex alpha and a per-vertex dry weight, captured once.
  let mist: { attribute: T.BufferAttribute; base: Float32Array; weight: Float32Array; mesh: T.Mesh }[] | null = null;
  const captureMist = () => {
    const leaf = scene.getObjectByName(BREATHING_LEAF);
    if (!leaf) return null;
    leaf.updateMatrixWorld(true);
    const out: NonNullable<typeof mist> = [];
    for (const name of [BREATHING_LEAF_MOVING.mistA, BREATHING_LEAF_MOVING.mistB]) {
      const mesh = leaf.getObjectByName(name) as T.Mesh | undefined;
      const attribute = mesh?.geometry.getAttribute('color') as T.BufferAttribute | undefined;
      if (!mesh || !attribute) return null;
      const position = mesh.geometry.getAttribute('position'), p = new T.Vector3();
      const weight = new Float32Array(attribute.count);
      for (let i = 0; i < attribute.count; i++) {
        p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        const d = Math.hypot(p.x - ITSUKI_TIP[0], p.z - ITSUKI_TIP[2]);
        weight[i] = 1 - T.MathUtils.smoothstep(d, GAP_INNER, GAP_OUTER);
      }
      out.push({ attribute, base: Float32Array.from(attribute.array as ArrayLike<number>), weight, mesh });
    }
    return out;
  };
  let lastGap = -1, mistHidden = false;
  const setMist = (gap: number, hideAll: boolean) => {
    mist ??= captureMist();
    if (!mist) return;
    if (hideAll !== mistHidden) { mist.forEach(({ mesh }) => { mesh.visible = !hideAll; }); mistHidden = hideAll; }
    if (Math.abs(gap - lastGap) < 1e-3) return;
    lastGap = gap;
    for (const { attribute, base, weight } of mist) {
      const a = attribute.array as Float32Array;
      for (let i = 0; i < attribute.count; i++) a[i * 4 + 3] = base[i * 4 + 3] * (1 - gap * weight[i]);
      attribute.needsUpdate = true;
    }
  };

  let last: Record<string, unknown> = { active: false };
  Object.assign(window, { cityItsuki: () => last });
  const fov = camera.fov;
  let from: number | null = null, night = false, active = false;
  const card = () => document.querySelector<HTMLElement>('.resident-panel');
  const show = (name: string, on: boolean) => { const o = joints[name.replace(/\./g, '')]; if (o) o.visible = on; };
  const end = (home: boolean) => {
    active = false; from = null; pinned = null; root.visible = false; caption.hidden = true; last = { active: false };
    setMist(0, false);
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const c = card(); if (c) c.style.opacity = '';
    controls.enabled = true;
    if (home) hooks.returnHome();
  };

  const insertTarget = new T.Vector3(), insertFace = new T.Vector3();
  const rimPoint = new T.Vector3(), shoulder = new T.Vector3(), aimDir = new T.Vector3(), parentQ = new T.Quaternion(), aimQ = new T.Quaternion();
  const DOWN = new T.Vector3(0, -1, 0), IDENTITY = new T.Quaternion(), endPoint = new T.Vector3();
  let reachMiss = 0, reachOn = false;
  const elbowHint = new T.Vector3();
  const palmQ = new T.Quaternion().setFromEuler(new T.Euler(-.6, 0, 0));
  const face = new T.Vector3(), work = new T.Vector3(), path = new T.Vector3(), dir = new T.Vector3();
  const yawOf = (v: T.Vector3) => Math.atan2(v.x, v.z);
  const TURN = .85;
  let headTurn = 0;

  const applyPose = (p: ItsukiPose, darkness: number) => {
    if (!itsuki || !set) return;
    const j = (name: string) => joints[name.replace(/\./g, '')];
    // Place and face.
    const y = p.atStem ? ITSUKI_STEM_SPOT[1] : T.MathUtils.lerp(ground.enter, ground.tip, p.along);
    itsuki.position.set(p.x, y + p.bob + .07 * p.tiptoe + ITSUKI_STOOL[1] * p.up, p.z);
    const stool = set.getObjectByName('step_stool');
    // The post faces between her place and the tip-close camera.
    const closeCam = ITSUKI_CAMERAS.tipClose.position;
    post.position.set(ITSUKI_POST[0], ground.tip, ITSUKI_POST[1]);
    post.rotation.y = Math.atan2((ITSUKI_TIP_SPOT[0] + closeCam[0]) / 2 - ITSUKI_POST[0], (ITSUKI_TIP_SPOT[1] + closeCam[2]) / 2 - ITSUKI_POST[1]);
    post.visible = !p.atStem;
    post.updateMatrixWorld(true);
    panel.localToWorld(button.set(0, 0, .03));
    buttonMat.color.copy(BUTTON_OFF).lerp(BUTTON_ON, p.panel);
    if (stool) { stool.visible = night; stool.position.set(ITSUKI_STOOL[0] - LOT[0], ground.tip, ITSUKI_STOOL[2] - LOT[2]); stool.rotation.y = .5; stool.scale.y = ITSUKI_STOOL[1]; } // the set's stool is 1.0 m: stretched to its top
    const cam = ITSUKI_CAMERAS[p.shot === 'insert' ? 'tipClose' : p.shot].position;
    face.set(cam[0] - p.x, 0, cam[2] - p.z).normalize();
    if (p.atStem) work.set(ITSUKI_STEM[0] - p.x, 0, ITSUKI_STEM[2] - p.z).normalize();
    else work.set(ITSUKI_TIP[0] - p.x, 0, ITSUKI_TIP[2] - p.z).normalize()
      .lerp(dir.set(button.x - p.x, 0, button.z - p.z).normalize(), Math.min(1, 1.5 * p.press)).normalize(); // toward the post as she presses
    // She stays three-quarters to the camera: her body turns at most TURN off the camera line toward her work (the stem at her
    // left, the tip above and behind her), and the head turns the rest of the way.
    const delta = Math.atan2(Math.sin(yawOf(work) - yawOf(face)), Math.cos(yawOf(work) - yawOf(face)));
    // At the stem she turns to a three-quarter profile toward it, so the palm meets the stem at her side, not behind her.
    const turn = T.MathUtils.clamp(delta, -TURN, TURN) * (p.atStem ? .35 : .35 + .65 * p.toWork) * (1 - .9 * Math.min(1, p.showThermo));
    dir.set(Math.sin(yawOf(face) + turn), 0, Math.cos(yawOf(face) + turn));
    headTurn = T.MathUtils.clamp(delta - turn, -.6, .6) * p.lookUp;
    if (p.heading > 0) {
      path.set(ITSUKI_TIP_SPOT[0] - ITSUKI_ENTER[0], 0, ITSUKI_TIP_SPOT[1] - ITSUKI_ENTER[1]).normalize();
      if (night && p.t > 5.9) path.negate();                                   // the night walk leaves the way she came
      dir.lerp(path, Math.min(1, p.heading * 1.6)).normalize();
    }
    itsuki.rotation.y = yawOf(dir);

    const L = { upper: j('upperArm.L'), lower: j('lowerArm.L'), hand: j('hand.L') };
    const R = { upper: j('upperArm.R'), lower: j('lowerArm.R'), hand: j('hand.R') };
    const swingArm = .8 * p.legs.swing;                                        // arms swing against the legs
    // Left arm: into the mist (K1, away from the stems), half raised (K2), thermometer shown to the camera (K4).
    L.upper.rotation.set(-.55 * p.halfRaise - 1.15 * p.showThermo - swingArm, 0, .08 + .15 * p.halfRaise + .1 * p.showThermo + .01 * p.breath);
    L.lower.rotation.set(-.15 - .9 * p.halfRaise - .85 * p.showThermo, 0, 0);
    // Showing the thermometer: the wrist turns it upright (total pitch -π) and twists it half a turn, so the screen faces front.
    const upright = T.MathUtils.clamp(p.showThermo, 0, 1);
    L.hand.rotation.set(-.2 * p.halfRaise - 1.14 * p.showThermo, Math.PI * upright, 0);
    // Right arm: out into the falling mist (K1); the panel press (K3) and the night pat aim it at its target below.
    R.upper.rotation.set(-.35 * p.reachMist + swingArm, 0, -.08 - .95 * p.reachMist - .01 * p.breath);
    R.lower.rotation.set(-.15 - .2 * p.reachMist, 0, 0);
    R.hand.rotation.set(0, 0, .3 * p.reachMist);
    // Head and torso: look up (negative x), a puzzled tilt, breath and idle drift.
    j('head').rotation.set(.04 - .55 * p.lookUp + .01 * p.breath, .04 * p.drift + headTurn * (1 - p.heading), .14 * p.tilt);
    j('torso').rotation.set(.02 - .05 * p.lookUp + .008 * p.breath + .04 * p.moving + .12 * p.press, 0, 0);
    // Panel press (K3) / pat at night: the right arm points from the shoulder at the button or the rim.
    // K1 aims the left arm the same way, palm flat on the stem at her left side.
    const reach = Math.min(1, Math.max(p.press, p.pat, p.palm));
    const arm = p.palm > 0 ? L : R;
    if (reach > 0) {
      itsuki.updateMatrixWorld(true);
      if (p.palm > 0) rimPoint.set(...ITSUKI_STEM);
      else if (p.press > 0) rimPoint.copy(button);
      else rimPoint.set(...ITSUKI_RIM[1]);                                        // the night pat, under the tip
      arm.upper.getWorldPosition(shoulder);
      aimDir.copy(rimPoint).sub(shoulder);
      const d = aimDir.length();
      arm.upper.parent!.getWorldQuaternion(parentQ);
      aimDir.applyQuaternion(parentQ.invert()).normalize();
      aimQ.setFromUnitVectors(DOWN, aimDir);
      // Two-bone reach of the rigid rig (the skinned figure is reached again on its own bones below): upper arm a, forearm + hand b.
      // When the target is nearer than a + b the elbow bends so the end lands on it instead of passing through.
      const a = .26, b = p.palm > 0 ? .27 : .31;
      const bend = Math.acos(T.MathUtils.clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
      const lift = Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend));
      const base = arm.upper.quaternion.clone();
      let best = Infinity, pick = 1;
      for (const s of [1, -1]) {                                                  // the elbow bends whichever way meets the target
        arm.upper.quaternion.copy(base).slerp(aimQ, reach);
        arm.upper.rotateX(s * lift * reach);
        arm.lower.quaternion.copy(IDENTITY);
        arm.lower.rotateX(-s * bend * reach);
        arm.upper.updateMatrixWorld(true);
        const miss = arm.lower.localToWorld(endPoint.set(0, -b, 0)).distanceTo(rimPoint);
        if (miss < best) { best = miss; pick = s; }
      }
      arm.upper.quaternion.copy(base).slerp(aimQ, reach);
      arm.upper.rotateX(pick * lift * reach);
      arm.lower.quaternion.copy(IDENTITY);
      arm.lower.rotateX(-pick * bend * reach);
      arm.hand.quaternion.slerp(p.palm > 0 ? palmQ : IDENTITY, reach);       // flat palm turned onto the stem
      reachMiss = best;
    }
    // Legs: gait and tiptoe.
    j('upperLeg.L').rotation.x = p.legs.swing;
    j('upperLeg.R').rotation.x = -p.legs.swing;
    j('lowerLeg.L').rotation.x = p.legs.knee * (p.legs.swing < 0 ? 1 : .2);   // the leg swinging forward bends
    j('lowerLeg.R').rotation.x = p.legs.knee * (p.legs.swing > 0 ? 1 : .2);
    j('foot.L').rotation.x = j('foot.R').rotation.x = .55 * p.tiptoe;
    // Props and face.
    show('brush', p.brushInHand); show('belt.brush', !p.brushInHand);
    show('thermo', p.thermoInHand); show('belt.thermo', !p.thermoInHand);
    show('thermo.36', p.reading === 36); show('thermo.27', p.reading === 27);
    for (const m of ['calm', 'smile', 'open']) show(`mouth.${m}`, p.mouth === m);

    skin?.pose(p.t);
    reachOn = reach > .99;
    if (skin && reach > 0) {
      // The skinned arm on its own bones: the palm lands on the stem, the button or the leaf; the elbow out to her side and down.
      const side = arm === L ? 'Left' : 'Right', out = arm === L ? 1 : -1;
      elbowHint.set(out, -1, -.4).applyQuaternion(itsuki.quaternion);
      reachMiss = skin.reach(side, rimPoint, reach, elbowHint);
    }
    // Set.
    const crust = set.getObjectByName('tip_crust');
    if (crust) {
      crust.visible = p.crust > .01;
      crust.traverse(o => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined; if (m) m.opacity = p.crust; });
      crust.scale.setScalar(.6 + .4 * p.crust);
    }
    for (let k = 0; k < 6; k++) { const seg = set.getObjectByName(`tip_trickle${k}`); if (seg) seg.visible = p.trickle > k / 6; }
    // A bright bead at the water's front, travelling down the underside to the tip, then a short flash there.
    glow.visible = p.flow > 0 && p.flow < 1.0 || (p.flow >= 1 && p.t < 18.6);
    if (glow.visible) {
      const f = Math.min(p.flow, 1) * (ITSUKI_TRICKLE.length - 1), k = Math.min(Math.floor(f), ITSUKI_TRICKLE.length - 2);
      glow.position.set(...ITSUKI_TRICKLE[k]).lerp(new T.Vector3(...ITSUKI_TRICKLE[k + 1]), f - k);
      glow.position.y -= .05;
      glow.scale.setScalar(p.flow >= 1 ? 1.4 + .3 * Math.sin(p.t * 20) : 1 + .2 * Math.sin(p.t * 18));
    }
    flakeMesh.visible = p.flakes > 0 && p.flakes < 1;
    flakeSeeds.forEach((s, i) => {
      const u = T.MathUtils.clamp((p.flakes - s.start * .7) / .3, 0, 1);
      dummy.position.set(ITSUKI_TIP[0] + .6 + s.dx * .6 - .9 * s.start, ITSUKI_TIP[1] + .35 * s.start - 2.0 * u * u, ITSUKI_TIP[2] - .4 + s.dz);
      dummy.rotation.set(s.spin + 6 * u, s.spin * 2 + 4 * u, 0);
      dummy.scale.setScalar(u > 0 && u < 1 ? 1 : 0);
      dummy.updateMatrix();
      flakeMesh.setMatrixAt(i, dummy.matrix);
    });
    flakeMesh.instanceMatrix.needsUpdate = true;
    ITSUKI_KIDS.forEach((k, i) => {
      const rig = kidJoints[i], kid = p.kids[i];
      const body = set!.getObjectByName(`kid${'AB'[i]}hips`);
      if (!body || !rig) return;
      body.visible = kid.shown;
      const x = T.MathUtils.lerp(k.from[0], k.to[0], kid.u), z = T.MathUtils.lerp(k.from[1], k.to[1], kid.u);
      const gy = ground.kids[i] ? T.MathUtils.lerp(ground.kids[i][0], ground.kids[i][1], kid.u) : ground.tip;
      // The kid rigs are built at the model-frame origin: their hips node sits at the rig's hip height there.
      body.position.set(x - LOT[0], .86 * (i ? 1.22 : 1.12) / 1.66 + gy + .02 * Math.abs(Math.sin(kid.phase)) * kid.moving, z - LOT[2]);
      // glTF hips node: rotate it to face along the walk, then a little toward her as they arrive; look up into the mist.
      body.rotation.set(0, Math.atan2(k.to[0] - k.from[0], k.to[1] - k.from[1]) + .5 * kid.u, 0);
      const swing = .5 * Math.sin(kid.phase) * kid.moving;
      if (rig.legL) rig.legL.rotation.x = swing;
      if (rig.legR) rig.legR.rotation.x = -swing;
      if (rig.armL) rig.armL.rotation.x = -swing * .8;
      if (rig.armR) rig.armR.rotation.x = swing * .8;
      if (rig.head) rig.head.rotation.x = -.45 * kid.u;
      kidSkins[i]?.pose(p.t);
    });
    setMist(p.gap, night);
    // Face fill from the camera side, above her eye line.
    const head = skin?.bone('Head') ?? j('head');
    head.getWorldPosition(work);
    fill.position.set(cam[0], cam[1] + 2.2, cam[2]).lerp(work, .55);
    fill.target.position.copy(work);
    fill.intensity = night ? 7 : 2.5;
  };

  let pinned: number | null = null;
  const frame = (now: number, darkness: number) => {
    if (!active || from === null || !itsuki || !set) return; // a reel can seek before the rigs are in
    const t = pinned ?? now - from;
    if (t < 0) return;
    const duration = itsukiDuration(night);
    if (t > duration) { end(true); return; }
    if (!root.visible) { hooks.cancelHeadline(); controls.enabled = false; root.visible = true; }
    hooks.hideLabel();
    const p = itsukiPose(t, night);
    applyPose(p, darkness);
    let fovNow: number;
    if (p.shot === 'insert') {
      // Insert on the thermometer: the city camera's near plane is 2 m, so a long lens from 2.5 m on the tip-close camera's side,
      // easing 10 cm closer. A two-shot of the display and her whole face (the Polyfork head is larger than the rigid one, and a
      // frame on the display alone cut it at the edge): aimed between them, the lens just wide enough for both plus a margin.
      const thermo = joints.thermo;
      thermo.getWorldPosition(insertTarget);
      insertTarget.y += .09;                                                     // the display, above the grip
      (skin?.bone('Head') ?? joints.head).getWorldPosition(insertFace);
      insertFace.y += .1;                                                        // the face's centre, above the head joint
      const back = new T.Vector3(...ITSUKI_CAMERAS.tipClose.position).sub(insertTarget).setY(0).normalize();
      const away = 2.5 - .1 * T.MathUtils.smoothstep(p.shotU, 0, 1);
      controls.target.lerpVectors(insertTarget, insertFace, .5);
      camera.position.copy(controls.target).addScaledVector(back, away).add(new T.Vector3(0, .12, 0));
      fovNow = T.MathUtils.radToDeg(2 * Math.atan((insertTarget.distanceTo(insertFace) / 2 + .16) / away));
    } else {
      const shot = ITSUKI_CAMERAS[p.shot];
      const position = new T.Vector3(...shot.position), target = new T.Vector3(...shot.target);
      // Tilt up with her on the stool, and further while the blue water runs down to the tip.
      if (p.shot === 'tipClose') target.y += .8 * p.up + .55 * (night ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, (p.t - 15.0) / 4.0))));
      camera.position.lerpVectors(position, target, shot.push * T.MathUtils.smoothstep(p.shotU, 0, 1));
      controls.target.copy(target);
      fovNow = shot.fov;
    }
    camera.lookAt(controls.target);
    if (camera.fov !== fovNow) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
    caption.hidden = params.has('itsukiNoCaption') || !p.caption;
    const c = card(); if (c) c.style.opacity = '0';
    last = { active, t: +t.toFixed(2), night, shot: p.shot, gap: +p.gap.toFixed(2), crust: +p.crust.toFixed(2), reading: p.reading, ground: { ...ground }, reachMiss: +reachMiss.toFixed(3), contact: reachOn ? +reachMiss.toFixed(3) : null };
  };

  // Ground under her place, the entry and the children's paths (once, after the leaf and the park are in).
  const settleGround = () => {
    ground.tip = groundAt(ITSUKI_TIP_SPOT[0], ITSUKI_TIP_SPOT[1], .55);
    ground.enter = groundAt(ITSUKI_ENTER[0], ITSUKI_ENTER[1], .3);
    ground.kids = ITSUKI_KIDS.map(k => [groundAt(k.from[0], k.from[1], ground.tip), groundAt(k.to[0], k.to[1], ground.tip)]);
  };

  // DEV reel hook (scripts/beatReel.mjs) with `&itsukiReel` (and `&itsukiNight`): holds the beat at `t` seconds; ready once the rigs
  // are in and a frame has drawn the beat.
  if (import.meta.env.DEV && params.has('itsukiReel')) Object.assign(window, { __residentSeek: (t?: number) => {
    if (t !== undefined) {
      if (!active) { settleGround(); lastGap = -1; }
      night = params.has('itsukiNight'); active = true; pinned = t; from = 0;
    }
    return { ready: !!itsuki && !!set && root.visible, duration: itsukiDuration(params.has('itsukiNight')) };
  } });

  return {
    /** Start the beat at clock second `at` (the building change's end); night when the city is dark. */
    start(at: number, dark: boolean) {
      night = dark; from = at; active = true; lastGap = -1;
      settleGround();
    },
    /** A snapshot, reset, Undo, reconnect or new result: drop the beat; the caller owns the camera. */
    cancel() { if (active) end(false); },
    frame,
    get active() { return active; },
    /** DEV review: hold the beat at `t` seconds (night or day) without a result (`cityItsukiSeek(t, night)`); `t` null plays on. */
    seek(t: number | null, dark: boolean, now: number) {
      if (!active) { settleGround(); lastGap = -1; }
      night = dark; active = true; pinned = t; from = now - (t ?? 0);
    },
  };
}
