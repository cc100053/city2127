// DEV-only 源 (Gen), the Q05-A reverse-AC tower's resident (docs/RESIDENT_SCENE_PLAN.md #q05a-gen, rex 2026-12-03): the Polyfork
// Professor on his own clips (src/clipResident.ts), his straw hat and flask, three children, posed by genTimeline.ts. Shown only
// while the tower stands. Entry points:
//   `?rotation&genTime=3.2`   the scene held at that second, through its own camera (stage and light reviews)
//   `?rotation&genBeat`       the beat on its own clock from the q05:tower headline pose (reels: `__residentSeek`)
//   `?…&residentDemo` / `?rotation&genDemo=6`   the live hook: after a Q05-A headline's building change (src/main.ts), once.
// A night result borrows the city clock at noon for the beat and gives it back (src/residentClock.ts).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SHOTS } from './headlineCamera.ts';
import {
  AXIS, BENCH, GEN_BEAT, GEN_HOUR, GEN_KIDS, GEN_SCENE, PINWHEEL_KID, genBeat, genCamera, genPose, kidPose, pinwheelAngle, type GenPose,
} from './genTimeline.ts';
import { bakedFigures, loadClipResident, type ClipResident } from './clipResident.ts';
import { borrowHour, needsDaylight, releaseHour } from './residentClock.ts';

export const GEN_LINE = '芝生は涼しい。熱は、空へ引っ越しただけ。';
const SKIN_URL = new URL('../asset/models/resident-polyfork-cast/resident-gen-polyfork.glb', import.meta.url).href;
const KID_URLS = ['kid-itsuki-a-polyfork', 'kid-haru-polyfork', 'kid-gen-polyfork'].map(n => new URL(`../asset/models/resident-polyfork-cast/${n}.glb`, import.meta.url).href);
const KID_SCALES = [.96, 1.0, 1.0];
/** The pinwheel (resident-gen-set) and the straw hat (resident-shino's worn hat, a library part of her rig). */
const SET_URL = new URL('../asset/models/resident-gen-set/gen-set.glb', import.meta.url).href;
const HAT_URL = new URL('../asset/models/resident-shino/resident-shino.glb', import.meta.url).href;
const TOWER = 'q05a-reverse-ac-2127';
const LAWN = BENCH.lawn;
/** Beat-local exposure lift on the hot paving (the sun-white ground of shot 1). */
export const HOT_EXPOSURE = .08;
const FILL = 14;

/** Gen, his props and the children in the world; `pose(t)` sets everything for scene second t. */
export function createGenScene(scene: T.Scene) {
  const root = new T.Group();
  root.name = 'resident-gen';
  root.visible = false;
  scene.add(root);
  if (import.meta.env.DEV) Object.assign(window, { __genRoot: root });
  const gen = new T.Group();
  root.add(gen);
  let skin: ClipResident | null = null;
  const kids: (ClipResident | null)[] = [];
  const kidSpaces = KID_URLS.map(() => { const g = new T.Group(); root.add(g); return g; });
  // His flask (steel, dark cap; base at its origin), the cap a separate part so it can come off in his left hand.
  // ponytail: built here, not a library prop, until a second resident needs one.
  const flask = new T.Group(), cap = new T.Group();
  flask.name = 'gen-flask'; cap.name = 'gen-flask-cap';
  const steel = new T.MeshStandardMaterial({ color: '#b9c3c9', roughness: .3, metalness: .7 }), capMat = new T.MeshStandardMaterial({ color: '#27313a', roughness: .5 });
  flask.add(new T.Mesh(new T.CylinderGeometry(.042, .045, .22, 16).translate(0, .11, 0), steel), new T.Mesh(new T.CylinderGeometry(.03, .034, .02, 16).translate(0, .23, 0), steel));
  cap.add(new T.Mesh(new T.CylinderGeometry(.032, .036, .05, 16).translate(0, .025, 0), capMat));
  root.add(flask, cap);
  let hat: T.Object3D | null = null, pinwheel: T.Object3D | null = null, blades: T.Object3D | null = null;
  const fill = new T.SpotLight('#fff3e6', FILL, 10, .3, .7, 1.4);
  fill.castShadow = false;
  root.add(fill, fill.target);
  // The coat hem: the lower coat's vertices pulled toward the tower (uHem), with a flutter. Bind space of the coat mesh.
  const hemUniforms = { uHem: { value: 0 }, uHemDir: { value: new T.Vector3() }, uHemTime: { value: 0 }, uHemTop: { value: 0 }, uHemBottom: { value: 0 } };
  let coat: T.Mesh | null = null;
  let ready = false;
  const loader = new GLTFLoader();
  Promise.all([Promise.all([loadClipResident(SKIN_URL, gen, 1, ['gear_towel']), ...KID_URLS.map((u, i) => loadClipResident(u, kidSpaces[i], KID_SCALES[i]))]), loader.loadAsync(SET_URL), loader.loadAsync(HAT_URL)])
    .then(([[g, ...k], set, shino]) => {
      skin = g; kids.push(...k);
      pinwheel = set.scene.getObjectByName('pinwheel') ?? null;
      blades = set.scene.getObjectByName('pinwheel_blades') ?? null;
      if (pinwheel) { pinwheel.removeFromParent(); pinwheel.position.set(0, 0, 0); pinwheel.rotation.set(0, 0, 0); root.add(pinwheel); }
      hat = shino.scene.getObjectByName('hatworn') ?? null;
      if (hat) { hat.removeFromParent(); hat.scale.setScalar(1.3); hat.visible = true; root.add(hat); }
      for (const o of [pinwheel, hat]) o?.traverse(c => { if (c instanceof T.Mesh) { c.castShadow = true; c.frustumCulled = false; } });
      if (g) {
        g.figure.traverse(o => { if (o instanceof T.Mesh && o.name === 'attach-coat-mesh') coat = o; });
        const c = coat as T.Mesh | null;
        if (c) {
          c.geometry.computeBoundingBox();
          const box = c.geometry.boundingBox!;
          hemUniforms.uHemBottom.value = box.min.y; hemUniforms.uHemTop.value = box.min.y + .42 * (box.max.y - box.min.y);
          const mat = (c.material as T.Material).clone();
          mat.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, hemUniforms);
            shader.vertexShader = 'uniform float uHem; uniform vec3 uHemDir; uniform float uHemTime; uniform float uHemTop; uniform float uHemBottom;\n'
              + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
              float hemW = smoothstep(uHemTop, uHemBottom, position.y);
              hemW *= hemW;
              transformed += uHemDir * hemW * uHem * (0.11 + 0.035 * sin(uHemTime * 9.0 + position.x * 30.0 + position.z * 17.0));`);
          };
          c.material = mat;
        }
      }
      ready = true;
    }).catch(error => console.warn('Gen scene did not load', error));

  const yawQ = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), w = new T.Vector3(), q = new T.Quaternion(), m = new T.Matrix4(), m2 = new T.Matrix4();
  const head = new T.Vector3(), hint = new T.Vector3(), toTower = new T.Vector3();
  /** Hat in his left hand (figure-like hand-anchor axes): held by the brim, crown toward the hand's back, the brim facing his face. */
  const HAT_IN_HAND = new T.Matrix4().compose(new T.Vector3(0, -.16, .05), new T.Quaternion().setFromEuler(new T.Euler(1.35, 0, 0)), new T.Vector3(1, 1, 1));
  /** Hat on his head (head-anchor axes): crown over the skull. */
  const HAT_ON_HEAD = new T.Matrix4().compose(new T.Vector3(0, .17, -.02), new T.Quaternion().setFromEuler(new T.Euler(-.08, 0, 0)), new T.Vector3(1, 1, 1));
  const place = (o: T.Object3D, world: T.Matrix4) => { o.matrix.copy(world); o.matrix.decompose(o.position, o.quaternion, o.scale); o.scale.setScalar(o === hat ? 1.3 : 1); };
  const blend = (a: T.Matrix4, b: T.Matrix4, k: number, out: T.Matrix4) => {
    const pa = new T.Vector3(), qa = new T.Quaternion(), sa = new T.Vector3(), pb = new T.Vector3(), qb = new T.Quaternion();
    a.decompose(pa, qa, sa); b.decompose(pb, qb, sa);
    return out.compose(pa.lerp(pb, k), qa.slerp(qb, k), new T.Vector3(1, 1, 1));
  };

  function pose(p: GenPose, t: number) {
    if (!ready || !skin) return;
    gen.position.set(p.x, p.ground, p.z);
    gen.rotation.set(0, p.yaw, 0);
    skin.pose(p.clips, p.offsets, p.hipsLift);
    root.updateMatrixWorld(true);
    // Flask: hangs from his right hand while he walks; on the bench it stands on his right thigh in his hand, then goes to his mouth.
    const palmR = skin.palm('Right', v);
    if (p.sip > 0) {
      skin.bone('Head').getWorldPosition(head);
      yawQ.setFromAxisAngle(up, p.yaw);
      const mouth = w.set(0, .02, .17).applyQuaternion(yawQ).add(head);
      hint.set(-1, -1, -.2).applyQuaternion(yawQ);
      skin.reach('Right', mouth, p.sip, hint);
      skin.palm('Right', palmR);
    }
    yawQ.setFromAxisAngle(up, p.yaw);
    q.setFromEuler(new T.Euler(-1.1 * p.sip, 0, 0)).premultiply(yawQ);                 // tipped toward his mouth
    flask.position.copy(palmR).add(w.set(0, -.17 + .1 * p.sit, 0).applyQuaternion(q));
    flask.quaternion.copy(q);
    flask.updateMatrixWorld(true);
    // Cap: on the flask until he twists it off with his left hand (the hand reaches the cap first), then held in that hand.
    const capTop = flask.localToWorld(new T.Vector3(0, .24, 0));
    if (p.flaskReach > 0) {
      hint.set(1, -1, -.2).applyQuaternion(yawQ);
      skin.reach('Left', w.copy(capTop).add(new T.Vector3(0, .04, 0)), p.flaskReach, hint);
    }
    const palmL = skin.palm('Left', new T.Vector3());
    cap.position.copy(capTop).lerp(palmL.add(new T.Vector3(0, -.03, 0)), Math.min(1, p.open * 1.6) * (p.open > .3 ? 1 : 0));
    cap.quaternion.copy(flask.quaternion).multiply(new T.Quaternion().setFromAxisAngle(up, 6 * p.open));
    // Hat: left hand while he fans, then onto his head.
    if (hat) {
      const inHand = m.multiplyMatrices(skin.anchor('LeftHand').matrixWorld, HAT_IN_HAND);
      const onHead = m2.multiplyMatrices(skin.anchor('Head').matrixWorld, HAT_ON_HEAD);
      place(hat, blend(inHand, onHead, p.hatToHead, new T.Matrix4()));
    }
    // Coat hem: toward the tower, in the coat mesh's own frame.
    if (coat) {
      const c = coat as T.Mesh;
      c.getWorldPosition(v);
      toTower.set(AXIS[0] - v.x, 0, AXIS[1] - v.z).normalize().applyQuaternion(c.getWorldQuaternion(q).invert());
      const s = c.getWorldScale(w).x;
      hemUniforms.uHemDir.value.copy(toTower).divideScalar(s);
      hemUniforms.uHem.value = p.hem;
      hemUniforms.uHemTime.value = t;
    }
    // Children.
    GEN_KIDS.forEach((_, i) => {
      const k = kidPose(t, i), body = kids[i];
      kidSpaces[i].visible = k.shown;
      if (!body || !k.shown) return;
      kidSpaces[i].position.set(k.x, LAWN, k.z);
      kidSpaces[i].rotation.set(0, k.yaw, 0);
      body.pose(k.clips);
    });
    const pk = kids[2], space = kidSpaces[2];
    space.visible = t >= 8 && t < GEN_SCENE;
    if (pk && pinwheel) {
      space.position.set(PINWHEEL_KID.at[0], LAWN, PINWHEEL_KID.at[1]);
      const face = Math.atan2(AXIS[0] - PINWHEEL_KID.at[0], AXIS[1] - PINWHEEL_KID.at[1]);
      space.rotation.set(0, face, 0);
      const bounce = Math.abs(Math.sin(t * 5.2)) * 6;
      pk.pose({ Idle: [t, 1] }, { RightArm: [-150 - bounce, 0, -8], RightForeArm: [-10, 0, 0], Head: [-16, 0, 0], LeftArm: [-12, 0, 14] });
      space.updateMatrixWorld(true);
      pk.palm('Right', v);
      pinwheel.position.copy(v);
      pinwheel.quaternion.setFromAxisAngle(up, face);                                       // the blades face the tower's louvres
      pinwheel.visible = space.visible;
      if (blades) blades.rotation.set(0, 0, pinwheelAngle(t));
    }
    // Face fill from the camera side.
    root.updateMatrixWorld(true);
    skin.bone('Head').getWorldPosition(head);
    const cam = genCamera(t).position;
    fill.position.set(cam[0], cam[1] + 1.4, cam[2]).lerp(head, .35);
    fill.target.position.copy(head);
  }
  const towerUp = () => !!scene.getObjectByName(TOWER)?.visible, figures = bakedFigures(scene);
  /** The scene on or off; the park's baked scale figures hide while it shows (they stood beside his bench and on his path). */
  const show = (on: boolean) => { root.visible = on && towerUp(); figures(root.visible); };
  return {
    root, get ready() { return ready; }, towerUp, show,
    pose(t: number) { show(true); pose(genPose(t), t); },
    /** Head position on screen (0..1) for face-luminance probes, and the hand-to-prop gaps. */
    probe(camera: T.Camera) {
      const s = head.clone().project(camera);
      return { x: (s.x + 1) / 2, y: (1 - s.y) / 2, head: head.toArray().map(n => +n.toFixed(2)), coat: !!coat };
    },
  };
}
export type GenScene = ReturnType<typeof createGenScene>;

type Controls = { target: T.Vector3 };
const aim = (camera: T.PerspectiveCamera, controls: Controls, c: ReturnType<typeof genCamera>) => {
  camera.position.set(...c.position); controls.target.set(...c.target); camera.lookAt(controls.target);
  if (Math.abs(camera.fov - c.fov) > 1e-3) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
};

/** Held scene for stage and light reviews: `?rotation&genTime=t` (scene seconds), framed by the scene's own camera. */
export function startGenReview(scene: T.Scene, params: URLSearchParams, camera: T.PerspectiveCamera, controls: Controls & { enabled: boolean }, renderer: T.WebGLRenderer) {
  const gen = createGenScene(scene);
  let held = Number(params.get('genTime'));
  controls.enabled = false;
  const near = camera.near;
  Object.assign(window, { cityGen: () => ({ ready: gen.ready, tower: gen.towerUp(), ...gen.probe(camera) }), genHold: (t: number) => { held = t; } });
  return (now: number) => {
    const t = Number.isFinite(held) ? held : now % GEN_SCENE;
    gen.pose(t);
    if (!params.has('genFree')) { aim(camera, controls, genCamera(t)); camera.near = .1; camera.updateProjectionMatrix(); } else camera.near = near;
    renderer.toneMappingExposure *= 1 + HOT_EXPOSURE * genPose(t).hot;
  };
}

/** The camera beat: `start(changeEnd)` after a live Q05-A headline; `frame` blends the headline camera with the scene camera. */
export function startGenDemo(scene: T.Scene, camera: T.PerspectiveCamera, controls: Controls, renderer: T.WebGLRenderer) {
  const gen = createGenScene(scene), fov = camera.fov, near = camera.near, position = new T.Vector3(), target = new T.Vector3(), base = new T.Vector3(), baseTarget = new T.Vector3();
  const box = document.createElement('div');
  box.lang = 'ja';
  box.style.cssText = 'position:fixed;left:44px;bottom:44px;z-index:4;max-width:600px;padding:14px 20px;border-radius:10px;background:#f9f8f0e6;color:#2f3d36;font:600 22px/1.5 system-ui,"Noto Sans JP",sans-serif;pointer-events:none;box-shadow:0 8px 30px #38432b26';
  box.textContent = GEN_LINE;
  box.hidden = true;
  document.body.append(box);
  let phase: 'idle' | 'beat' = 'idle', from = 0, borrow: boolean | null = null;
  const setLens = (f: number, n: number) => { if (Math.abs(camera.fov - f) > 1e-3 || camera.near !== n) { camera.fov = f; camera.near = n; camera.updateProjectionMatrix(); } };
  const card = () => document.querySelector<HTMLElement>('.resident-panel');
  const end = () => { phase = 'idle'; borrow = null; releaseHour(); setLens(fov, near); box.hidden = true; root(false); const c = card(); if (c) c.style.opacity = ''; last = { ...last, phase, blend: 0 }; };
  const root = (on: boolean) => gen.show(on);
  let last = { phase: 'idle' as string, u: 0, blend: 0, scene: 0, shot: '', headline: false, borrowed: false };
  Object.assign(window, { cityGenDemo: () => ({ ...last, ...gen.probe(camera), tower: gen.towerUp() }) });
  return {
    gen,
    start(changeEnd: number) { phase = 'beat'; from = changeEnd; borrow = null; },
    cancel() { if (phase === 'beat') end(); },
    get active() { return phase === 'beat'; },
    /** `headlineActive`: the headline camera still owns the shot (it is extended by GEN_BEAT); `u` overrides the clock (reels). */
    frame(now: number, dark: number, headlineActive: boolean, u = now - from) {
      if (phase !== 'beat') { root(false); return; }
      const beat = genBeat(u);
      if (!headlineActive || beat.done) { end(); return; }
      if (u < 0) return;
      // A night result borrows noon for the beat: latched on the beat's first frame (before the borrowed hour lights anything).
      borrow ??= needsDaylight(dark);
      const w = beat.blend;
      if (borrow) borrowHour(GEN_HOUR, w); else releaseHour();
      gen.pose(beat.scene);
      const p = genCamera(beat.scene);
      position.set(...p.position); target.set(...p.target);
      base.copy(camera.position); baseTarget.copy(controls.target);
      // The headline camera sits high and far on the tower's other side, so a straight move would cut through it: the blend runs on a
      // quadratic through a point pushed 70 m sideways (on the side the tower is not) and 25 m up, swinging round the tower.
      const control = base.clone().lerp(position, .5), side = new T.Vector3(position.z - base.z, 0, base.x - position.x).normalize();
      const toAxis = new T.Vector3(AXIS[0] - control.x, 0, AXIS[1] - control.z);
      if (side.dot(toAxis) > 0) side.negate();
      control.addScaledVector(side, 70).add(new T.Vector3(0, 25, 0));
      camera.position.copy(base).multiplyScalar((1 - w) * (1 - w)).addScaledVector(control, 2 * (1 - w) * w).addScaledVector(position, w * w);
      controls.target.copy(baseTarget).lerp(target, w);
      camera.lookAt(controls.target);
      setLens(T.MathUtils.lerp(fov, p.fov, w), w > .5 ? .1 : near);
      // beat-local: the main loop sets the exposure every frame before this, so scaling it here never leaks past the beat
      renderer.toneMappingExposure *= 1 + HOT_EXPOSURE * genPose(beat.scene).hot * w;
      box.hidden = !beat.caption;
      const c = card();
      if (c) c.style.opacity = (1 - w).toFixed(3);
      last = { phase, u, blend: w, scene: beat.scene, shot: p.shot, headline: headlineActive, borrowed: !!borrow };
    },
  };
}

/** `?rotation&genBeat`: the beat on its own clock, starting from the q05:tower headline pose (no vote, no headline camera); a reel seeks it.
 *  `&genNight` plays it as a night result (the city clock borrowed at noon). */
export function startGenBeatReel(scene: T.Scene, camera: T.PerspectiveCamera, controls: Controls & { enabled: boolean }, renderer: T.WebGLRenderer, params: URLSearchParams) {
  const demo = startGenDemo(scene, camera, controls, renderer), shot = SHOTS['q05:tower'];
  controls.enabled = false;
  let started: number | undefined, sought: number | undefined;
  Object.assign(window, { __residentSeek: (t?: number) => { if (t !== undefined) sought = t; return { ready: demo.gen.ready && demo.gen.towerUp(), duration: GEN_BEAT }; } });
  return (now: number, dark: number) => {
    if (!demo.gen.ready || !demo.gen.towerUp()) return;
    started ??= now;
    camera.position.set(...shot.position); controls.target.set(...shot.target); camera.lookAt(controls.target);
    if (!demo.active) demo.start(started);
    const u = sought ?? (now - started) % (GEN_BEAT + 2);
    if (u >= GEN_BEAT) { demo.cancel(); demo.start(started); }
    demo.frame(now, params.has('genNight') ? 1 : dark, true, Math.min(u, GEN_BEAT - 1e-3));
  };
}
