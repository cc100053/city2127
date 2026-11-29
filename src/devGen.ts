// DEV-only 源 (Gen), the Q05-A reverse-AC tower's resident (docs/handoffs/resident-gen.md): gen.glb and gen-set.glb staged at the
// tower's NE louvres (survey stage s045), posed by genTimeline.ts. Shown only while the tower stands. Three entry points:
//   `?rotation&genTime=3.2`   the set held at that action second (stage and light reviews; `cityPose` frames it)
//   `?rotation&genBeat`       the camera beat on its own clock from the q05:tower headline pose (reels: `__residentSeek`)
//   `?…&residentDemo`         the live hook: after a Q05-A headline's building change (src/main.ts), the beat plays once.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SHOTS } from './headlineCamera.ts';
import { GEN_ACTION, GEN_BEAT, GEN_SHOTS, genBeat, genPath, genPose, kidPose, type GenPose } from './genTimeline.ts';

export const GEN_LINE = '芝生は涼しい。熱は、空へ引っ越しただけ。';
const GEN_URL = new URL('../asset/models/resident-gen/gen.glb', import.meta.url).href;
const SET_URL = new URL('../asset/models/resident-gen-set/gen-set.glb', import.meta.url).href;
const TOWER = 'q05a-reverse-ac-2127';
/** Tower axis (world x, z) and the paved ring's top (y): build_reverse_ac.py ground() at the NE PARK lot (−210, 0, −135). */
const AXIS = [-210, -135] as const, PAVING = .55, PATH = .53; // the white path in from the rim sits 2 cm lower
const deg = T.MathUtils.degToRad;
const polar = (bearing: number, r: number) => [AXIS[0] + r * Math.cos(deg(bearing)), AXIS[1] + r * Math.sin(deg(bearing))] as const;
/** Staging (bearings are atan2(z − axis z, x − axis x) in degrees). Gen kneels in front of the louvre bay centred on 48.75° (fins every
 *  7.5°), his right side to the louvres so the wiping arm reaches sideways and his face stays three-quarters to the s045 camera. */
export const STAGE = {
  gen: polar(48.75, 9.55), heading: 95,
  /** He walks in along the paving from this bearing (degrees, world) off the kneel spot, facing his way, and turns to `heading`. */
  walkFrom: -40,
  /** The child stands on the white path, between Gen and the camera, so Gen's glance turns his face toward the lens. */
  kid: [-202.70, -127.73], kidHeading: 130,
  /** Toolbox in Gen space (x his left, z his front), set down at his right hand. */
  toolbox: [-.5, .2], toolboxYaw: 35,
  /** Dust film on the bay's ice-blue bell just above the plinth ring: radius, height and backward tilt following the bell's slope there. */
  dust: { bearing: 48.75, r: 8.29, y: 1.15, tilt: 63, width: .9 },
} as const;
const FILL = 22; // one fill for day and night (the skill's face-luminance rule): a soft spot from the camera side onto his face

/** Gen and his props in the world; `pose(t, night)` sets every node for action second t. */
export function createGenScene(scene: T.Scene) {
  const root = new T.Group();
  root.name = 'resident-gen';
  root.visible = false;
  scene.add(root);
  if (import.meta.env.DEV) Object.assign(window, { __genRoot: root });
  const gen = new T.Group(), kid = new T.Group();
  root.add(gen, kid);
  gen.position.set(STAGE.gen[0], PAVING, STAGE.gen[1]);
  const yaw = (heading: number) => Math.PI / 2 - deg(heading); // heading: the world bearing the figure faces
  gen.rotation.y = yaw(STAGE.heading);
  kid.position.set(STAGE.kid[0], PATH, STAGE.kid[1]);
  kid.rotation.y = yaw(STAGE.kidHeading);
  const fill = new T.SpotLight('#fff3e6', FILL, 9, .32, .7, 1.4);
  fill.castShadow = false;
  const head = new T.Vector3();
  root.add(fill, fill.target);
  const lamp = new T.SpotLight('#ffe7b8', 0, 6, .38, .6, 1.4);
  root.add(lamp, lamp.target);
  const n: Record<string, T.Object3D> = {};
  const toolboxHome = new T.Matrix4();
  let ready = false, dustMat: T.MeshStandardMaterial | null = null, beamMat: T.MeshBasicMaterial | null = null;
  const loader = new GLTFLoader();
  Promise.all([loader.loadAsync(GEN_URL), loader.loadAsync(SET_URL)]).then(([g, s]) => {
    gen.add(g.scene);
    kid.add(s.scene.getObjectByName('kid')!);
    for (const o of [g.scene, kid]) o.traverse(c => { n[c.name] = c; if (c instanceof T.Mesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; } });
    toolboxHome.compose(n.toolbox.position, n.toolbox.quaternion, n.toolbox.scale);
    const dust = s.scene.getObjectByName('dust')!, beam = s.scene.getObjectByName('beam')!;
    n.dust = dust; n.beam = beam;
    // the dust film lies on the bay: x along the circle, y up the louvre slope, z out of it
    const { bearing, r, y, tilt, width } = STAGE.dust, out = new T.Vector3(Math.cos(deg(bearing)), 0, Math.sin(deg(bearing)));
    const along = new T.Vector3(out.z, 0, -out.x), up = new T.Vector3(0, 1, 0);
    const normal = out.clone().multiplyScalar(Math.cos(deg(tilt))).addScaledVector(up, Math.sin(deg(tilt)));
    const slope = up.clone().multiplyScalar(Math.cos(deg(tilt))).addScaledVector(out, -Math.sin(deg(tilt)));
    dust.matrix.makeBasis(along, slope, normal).setPosition(AXIS[0] + r * out.x - along.x * width / 2, y, AXIS[1] + r * out.z - along.z * width / 2);
    dust.matrix.decompose(dust.position, dust.quaternion, dust.scale);
    dust.scale.set(width, 1, 1);
    root.add(dust);
    dust.traverse(c => { if (c instanceof T.Mesh) { dustMat = c.material as T.MeshStandardMaterial; dustMat.transparent = true; dustMat.depthWrite = false; c.renderOrder = 3; } });
    n.head.add(beam);
    beam.position.set(0, .285, .19);
    beam.rotation.x = deg(22); // tipped down onto the louvre in front of him
    beam.traverse(c => { if (c instanceof T.Mesh) { beamMat = new T.MeshBasicMaterial({ color: '#ffe2a8', transparent: true, opacity: .3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }); c.material = beamMat; c.castShadow = false; c.renderOrder = 4; } });
    ready = true;
  }).catch(error => console.warn('gen.glb / gen-set.glb did not load', error));

  const set = (name: string, [x, y, z]: readonly number[]) => n[name]?.rotation.set(deg(x), deg(y), deg(z));
  const shown = (name: string, on: boolean) => n[name]?.scale.setScalar(on ? 1 : 1e-4);
  let toolboxOnGround = false, clothRight = false;
  // gen.glb builds the cloth at the left wrist pivot; the same local place in the right hand mirrors it closely enough
  const reparent = (child: T.Object3D, parent: T.Object3D) => { parent.add(child); child.position.set(0, 0, 0); child.rotation.set(0, 0, 0); };
  function pose(p: GenPose, night: boolean) {
    if (!ready) return;
    const from = deg(STAGE.walkFrom);
    gen.position.set(STAGE.gen[0] - Math.cos(from) * p.walk, PAVING, STAGE.gen[1] - Math.sin(from) * p.walk);
    gen.rotation.y = yaw(STAGE.heading + p.turn);
    n.hips.position.y = p.hips;
    set('upperLegL', [p.upperLegL, 0, 0]); set('lowerLegL', [p.lowerLegL, 0, 0]); set('upperLegR', [p.upperLegR, 0, 0]); set('lowerLegR', [p.lowerLegR, 0, 0]);
    set('torso', p.torso); set('head', p.head);
    set('upperArmR', p.upperArmR); set('lowerArmR', p.lowerArmR); set('upperArmL', p.upperArmL); set('lowerArmL', p.lowerArmL);
    shown('mouth_neutral', p.mouth === 'neutral'); shown('mouth_smile', p.mouth === 'smile'); shown('mouth_wistful', p.mouth === 'wistful');
    // props change hands: the toolbox goes to the ground at his right, the cloth to the right hand (and back when a seek rewinds)
    if (p.toolboxDown !== toolboxOnGround) {
      toolboxOnGround = p.toolboxDown;
      if (toolboxOnGround) {
        gen.add(n.toolbox);
        n.toolbox.position.set(STAGE.toolbox[0], 0, STAGE.toolbox[1]);
        n.toolbox.rotation.set(0, deg(STAGE.toolboxYaw), 0);
      } else { n.handR.add(n.toolbox); toolboxHome.decompose(n.toolbox.position, n.toolbox.quaternion, n.toolbox.scale); }
    }
    set('toolbox_lid', [p.lid, 0, 0]);
    if (p.clothRight !== clothRight) { clothRight = p.clothRight; reparent(n.cloth, clothRight ? n.handR : n.handL); }
    if (n.dust) { n.dust.scale.x = STAGE.dust.width * Math.max(1e-3, p.dust); n.dust.visible = p.dust > .002; }
    if (dustMat) dustMat.opacity = .92 * Math.min(1, p.dust * 1.6);
    // headlamp: night only (he works alone after dark)
    shown('headlamp', night);
    if (n.beam) n.beam.visible = night;
    lamp.intensity = night ? 14 : 0;
    root.updateMatrixWorld(true);
    n.head.getWorldPosition(head);
    head.y += .2;
    fill.position.set(GEN_SHOTS.s045.position[0] + .6, GEN_SHOTS.s045.position[1] + 1.4, GEN_SHOTS.s045.position[2] - .4);
    fill.target.position.copy(head);
    if (night) { n.beam?.getWorldPosition(lamp.position); lamp.target.position.set(...n.dust.position.toArray() as [number, number, number]); }
    const k = kidPose(p.t);
    kid.position.y = PATH + k.bounce;
    set('kid_armR', [k.armR, 0, 0]); set('kid_armL', [k.armL, 0, -10]); set('kid_head', k.head);
    set('pinwheel', [-k.armR, 50, 0]); // the stick stays upright in the raised fist, the blades turned toward the camera
    kid.visible = !night; // after dark he works alone (owner-accepted night target)
    n.pinwheel_blades?.rotation.set(0, 0, k.spin);
  }
  const towerUp = () => !!scene.getObjectByName(TOWER)?.visible;
  return {
    root, get ready() { return ready; }, towerUp,
    pose(t: number, night: boolean) { root.visible = towerUp(); pose(genPose(t), night); },
    /** Head position on screen (0..1) for face-luminance probes. */
    probe(camera: T.Camera) { const v = head.clone().project(camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, head: head.toArray() }; },
  };
}
export type GenScene = ReturnType<typeof createGenScene>;
// three.js strips the dots from node names: hand.R -> handR, upperArm.L -> upperArmL, kid_arm.R -> kid_armR

/** Held set for stage and light reviews: `?rotation&genTime=t` (seconds of action). */
export function startGenReview(scene: T.Scene, params: URLSearchParams, camera: T.Camera) {
  const gen = createGenScene(scene), held = Number(params.get('genTime'));
  Object.assign(window, { cityGen: () => ({ ready: gen.ready, tower: gen.towerUp(), ...gen.probe(camera) }) });
  return (now: number, dark: number) => gen.pose(Number.isFinite(held) ? held : now % GEN_ACTION, dark > .5);
}

type Controls = { target: T.Vector3 };
/** The camera beat: `start(changeEnd)` after a live Q05-A headline; `frame` blends the headline camera with the resident path. */
export function startGenDemo(scene: T.Scene, camera: T.PerspectiveCamera, controls: Controls) {
  const gen = createGenScene(scene), fov = camera.fov, position = new T.Vector3(), target = new T.Vector3(), base = new T.Vector3(), baseTarget = new T.Vector3();
  const box = document.createElement('div');
  box.lang = 'ja';
  box.style.cssText = 'position:fixed;left:44px;bottom:44px;z-index:4;max-width:600px;padding:14px 20px;border-radius:10px;background:#f9f8f0e6;color:#2f3d36;font:600 22px/1.5 system-ui,"Noto Sans JP",sans-serif;pointer-events:none;box-shadow:0 8px 30px #38432b26';
  box.textContent = GEN_LINE;
  box.hidden = true;
  document.body.append(box);
  let phase: 'idle' | 'beat' = 'idle', from = 0, held = 0; // held: the action second shown between beats (the end pose after one)
  const setFov = (value: number) => { if (Math.abs(camera.fov - value) > 1e-3) { camera.fov = value; camera.updateProjectionMatrix(); } };
  const card = () => document.querySelector<HTMLElement>('.resident-panel');
  const end = () => { phase = 'idle'; setFov(fov); box.hidden = true; const c = card(); if (c) c.style.opacity = ''; last = { ...last, phase, blend: 0 }; };
  let last = { phase: 'idle' as string, u: 0, blend: 0, action: 0, path: 0, headline: false };
  Object.assign(window, { cityGenDemo: () => ({ ...last, ...gen.probe(camera), tower: gen.towerUp() }) });
  return {
    gen,
    start(changeEnd: number) { phase = 'beat'; from = changeEnd; held = 0; },
    cancel() { if (phase === 'beat') end(); },
    get active() { return phase === 'beat'; },
    /** `headlineActive`: the headline camera still owns the shot (it is extended by GEN_BEAT); `u` overrides the clock (reels). */
    frame(now: number, dark: number, headlineActive: boolean, u = now - from) {
      if (phase !== 'beat') { gen.pose(held, dark > .5); return; }
      const beat = genBeat(u);
      if (!headlineActive || beat.done) { held = beat.action; end(); gen.pose(held, dark > .5); return; }
      gen.pose(beat.action, dark > .5);
      if (u < 0) return;
      const p = genPath(beat.path), w = beat.blend;
      position.set(...p.position); target.set(...p.target);
      base.copy(camera.position); baseTarget.copy(controls.target);
      // The headline camera sits high and far at the tower; the blend runs on a quadratic through a point above Gen, so the move comes down
      // over the lawn rather than through the trees.
      const control = base.clone().lerp(position, .5).add(new T.Vector3(0, 10, 0));
      camera.position.copy(base).multiplyScalar((1 - w) * (1 - w)).addScaledVector(control, 2 * (1 - w) * w).addScaledVector(position, w * w);
      controls.target.copy(baseTarget).lerp(target, w);
      camera.lookAt(controls.target);
      setFov(T.MathUtils.lerp(fov, p.fov, w));
      box.hidden = !beat.caption;
      const c = card();
      if (c) c.style.opacity = (1 - w).toFixed(3);
      last = { phase, u, blend: w, action: beat.action, path: beat.path, headline: headlineActive };
    },
  };
}

/** `?rotation&genBeat`: the beat on its own clock, starting from the q05:tower headline pose (no vote, no headline camera); a reel seeks it. */
export function startGenBeatReel(scene: T.Scene, camera: T.PerspectiveCamera, controls: Controls & { enabled: boolean }) {
  const demo = startGenDemo(scene, camera, controls), shot = SHOTS['q05:tower'];
  controls.enabled = false;
  let started: number | undefined, sought: number | undefined;
  Object.assign(window, { __residentSeek: (t?: number) => { if (t !== undefined) sought = t; return { ready: demo.gen.ready && demo.gen.towerUp(), duration: GEN_BEAT }; } });
  return (now: number, dark: number) => {
    if (!demo.gen.ready || !demo.gen.towerUp()) { demo.gen.pose(0, dark > .5); return; }
    started ??= now;
    camera.position.set(...shot.position); controls.target.set(...shot.target); camera.lookAt(controls.target);
    if (!demo.active) demo.start(started);
    const u = sought ?? (now - started) % (GEN_BEAT + 2);
    if (u >= GEN_BEAT) { demo.cancel(); demo.start(started); }
    demo.frame(now, dark, true, Math.min(u, GEN_BEAT - 1e-3));
  };
}
