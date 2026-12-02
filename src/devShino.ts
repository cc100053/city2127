// DEV-only `?rotation&shino`: after a live Q05-C result's building change, the camera visits 志乃 (Shino), 81, at the snow-cloud
// fountain's south-west snow edge for one resident beat (src/shinoTimeline.ts), then eases back to hero. Rigs:
// asset/models/resident-shino (her, and the set: the kit bench, a night lantern, her grandson Haru, one meltwater drop).
// The accepted snow-cloud GLB is not edited. At night the beat dims the exposure (genuinely darker than the city's night; the
// lantern-side key light keeps her face readable); the main loop resets the exposure every frame, so nothing outlives the beat.
import * as T from 'three';
import { addCityModel } from './modelAssets.ts';
import { SHOTS } from './headlineCamera.ts';
import {
  HARU_START, SHINO_BEAT, SHINO_BENCH, SHINO_BENCH_YAW, SHINO_CAMERA, SHINO_CAPTION, SHINO_DURATION, SHINO_EARLY, SHINO_LEAD, SHINO_SIT_DROP, SHINO_SPOT,
  shinoBeatCamera, shinoPose, type ShinoPose,
} from './shinoTimeline.ts';
import { loadSkinnedResident, polyforkJoints, type SkinnedResident } from './skinResident.ts';

const SHINO_URL = new URL('../asset/models/resident-shino/resident-shino.glb', import.meta.url).href;
const SET_URL = new URL('../asset/models/resident-shino/shino-set.glb', import.meta.url).href;
// Shino and Haru on found Polyfork models (asset/models/resident-polyfork-cast), scaled to the rigid heights (1.50 m, 1.32 m);
// `shinoRigid` keeps the rigid figures.
const SKIN_URL = new URL('../asset/models/resident-polyfork-cast/resident-shino-polyfork.glb', import.meta.url).href;
const HARU_URL = new URL('../asset/models/resident-polyfork-cast/kid-haru-polyfork.glb', import.meta.url).href;
const SKIN_SCALE = .9, HARU_SCALE = 1.1;
/** The straw hat on the Polyfork head (the rigid hat was sized for the rigid head). */
const HAT_SCALE = 1.25;
/** Night beat: exposure multiplier at full dark, and the key light (lantern side) on her face. */
export const SHINO_NIGHT_EXPOSURE = .5;
const KEY = { day: 1.2, night: 34 };
/** Haru's hips height above the ground (kid() builds the rig at 1.32 m on the hips of a 1.66 m figure at 0.86 m). */
const HARU_HIPS = .86 * 1.32 / 1.66;
/** Her hips height above the ground, standing (build_shino.py). */
const HIPS = .78;

type Hooks = { cancelHeadline: () => void; returnHome: () => void; hideLabel: () => void };

export function startShino(scene: T.Scene, camera: T.PerspectiveCamera, controls: { target: T.Vector3; enabled: boolean },
  renderer: T.WebGLRenderer, params: URLSearchParams, hooks: Hooks) {
  const root = new T.Group();
  root.name = 'shino-beat';
  root.visible = false;
  scene.add(root);
  let shino: T.Object3D | null = null, set: T.Object3D | null = null;
  let skin: SkinnedResident | null = null, haruSkin: SkinnedResident | null = null;
  const j: Record<string, T.Object3D> = {};
  const ground = { bench: .5, spot: .58, haru: [.5, .58, .58] as number[] };
  const raycaster = new T.Raycaster();
  const SKIP = /^q05c_(snow_|fog|haze|cloud)/;
  const groundAt = (x: number, z: number, fallback: number) => {
    raycaster.set(new T.Vector3(x, 6, z), new T.Vector3(0, -1, 0));
    raycaster.camera = camera;
    const hit = raycaster.intersectObjects(scene.children, true).find(h => {
      for (let o: T.Object3D | null = h.object; o; o = o.parent) if (o === root || !o.visible) return false;
      return h.point.y < 1.4 && (h.object as T.Mesh).isMesh && !SKIP.test(h.object.name);
    });
    return hit ? hit.point.y : fallback;
  };

  Promise.all([addCityModel(root, SHINO_URL, [0, 0, 0]), addCityModel(root, SET_URL, [0, 0, 0])]).then(async ([person, props]) => {
    for (const o of [person, props]) o.traverse(object => { object.castShadow = false; object.receiveShadow = false; j[object.name] = object; });
    // The palm snow and the drop are placed in world space each frame (above the upturned palm), so lift them out of the hand.
    for (const name of ['palmSnow', 'drop']) if (j[name]) root.attach(j[name]);
    if (!params.has('shinoRigid')) {
      // The rigid rigs still run hidden and drive the skeletons; the hat (worn and held) and the snow on her hair move onto the
      // skinned head and hand.
      skin = await loadSkinnedResident({ url: SKIN_URL, space: person, rigid: person, props: [j.hatworn, j.hatheld, j.hairSnow], scale: SKIN_SCALE,
        joints: polyforkJoints(name => j[name], ['hips', 'torso', 'head', 'upperArmL', 'lowerArmL', 'handL', 'upperArmR', 'lowerArmR', 'handR',
          'upperLegL', 'lowerLegL', 'footL', 'upperLegR', 'lowerLegR', 'footR']) });
      // The straw hat on the broader Polyfork head (head-anchor space, measured: skull x ±0.106, z −0.138…0.066, hair to y 0.206 and
      // a bun behind): 1.25× so the crown covers the hair, centred over the skull and sat down onto the hair (crown base y 0.15).
      if (skin) {
        j.hatworn?.scale.setScalar(HAT_SCALE); j.hatworn?.position.set(0, .181, -.04);
        j.hatheld?.scale.multiplyScalar(HAT_SCALE);
      }
      if (j.haruhips) haruSkin = await loadSkinnedResident({ url: HARU_URL, space: j.haruhips, rigid: j.haruhips, scale: HARU_SCALE, offset: [0, -HARU_HIPS, 0],
        joints: polyforkJoints(name => j[`haru${name}`], ['torso', 'head', 'armL', 'armR', 'legL', 'legR']) });
    }
    shino = person; set = props;
  });

  // Key light from the camera's right, low (the lantern side at night), on her face.
  const key = new T.SpotLight('#ffd9a8', 0, 9, .2, .6, 2);
  key.name = 'shino-key';
  const glow = new T.PointLight('#ffc88a', 0, 3.5, 2);                        // the lantern's own warm pool at night
  glow.name = 'shino-lantern';
  root.add(key, key.target, glow);

  const caption = document.createElement('div');
  caption.textContent = SHINO_CAPTION;
  caption.lang = 'ja';
  caption.style.cssText = 'position:fixed;left:44px;bottom:44px;z-index:4;padding:14px 20px;border-radius:10px;background:#f7f8fbe6;color:#2f3646;font:600 22px/1.5 system-ui,"Noto Sans JP",sans-serif;pointer-events:none;box-shadow:0 8px 30px #2b334326';
  caption.hidden = true;
  document.body.append(caption);

  let last: Record<string, unknown> = { active: false };
  Object.assign(window, { cityShino: () => last });
  const fov = camera.fov;
  let from: number | null = null, night = false, active = false, pinned: number | null = null;
  const card = () => document.querySelector<HTMLElement>('.resident-panel');
  const show = (name: string, on: boolean) => { const o = j[name]; if (o) o.visible = on; };
  const end = (home: boolean) => {
    // Cancelled mid-beat (Undo, a snapshot, a new result): the caller flies on from wherever the camera is, and a straight flight
    // from the bench would skim the plinth's trees, so cut back to the close-up the beat flew down from (those events are
    // immediate anyway); the normal end leaves from SHINO_EXIT, above them.
    if (!home && root.visible && start) { camera.position.set(...start.position); controls.target.set(...start.target); camera.lookAt(controls.target); }
    active = false; from = null; pinned = null; start = null; root.visible = false; caption.hidden = true; last = { active: false };
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const c = card(); if (c) c.style.opacity = '';
    controls.enabled = true;
    if (home) hooks.returnHome();
  };

  const cam = new T.Vector3(), headAt = new T.Vector3(), handAt = new T.Vector3(), face = new T.Vector3(), toHaru = new T.Vector3();
  const yawOf = (v: T.Vector3) => Math.atan2(v.x, v.z);
  const lerpAngle = (a: number, b: number, u: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u;
  const walkYaw = Math.atan2(SHINO_SPOT[0] - SHINO_BENCH[0], SHINO_SPOT[1] - SHINO_BENCH[1]);

  const applyPose = (p: ShinoPose) => {
    if (!shino || !set) return;
    // Bench and lantern.
    const bench = j.bench;
    bench.position.set(SHINO_BENCH[0], ground.bench, SHINO_BENCH[1]);
    bench.rotation.y = SHINO_BENCH_YAW;
    const lantern = j.lantern;
    const side = new T.Vector3(Math.cos(SHINO_BENCH_YAW), 0, -Math.sin(SHINO_BENCH_YAW));       // the bench's right end
    lantern.visible = p.night;
    lantern.position.set(SHINO_BENCH[0] - .62 * side.x, ground.bench + .45, SHINO_BENCH[1] - .62 * side.z);
    glow.position.copy(lantern.position).add(new T.Vector3(0, .12, 0));
    glow.intensity = p.night ? 2.2 : 0;

    // Her place: on the seat (a little back on the bench), then up and along the walk.
    const y = T.MathUtils.lerp(ground.bench, ground.spot, p.heading > 0 || p.t > 3.87 ? Math.min(1, (p.x - SHINO_BENCH[0]) / (SHINO_SPOT[0] - SHINO_BENCH[0])) : 0);
    const seatBack = new T.Vector3(-Math.sin(SHINO_BENCH_YAW), 0, -Math.cos(SHINO_BENCH_YAW)).multiplyScalar(.12 * p.sit);
    shino.position.set(p.x + seatBack.x, y - SHINO_SIT_DROP * p.sit + p.bob, p.z + seatBack.z);
    cam.set(...SHINO_CAMERA.position);
    face.set(cam.x - p.x, 0, cam.z - p.z).normalize();
    toHaru.set(p.haru.x - p.x, 0, p.haru.z - p.z).normalize();
    // Seated she faces along the bench; walking, along the walk; at the edge, between the camera and Haru (three-quarters).
    let yaw = lerpAngle(SHINO_BENCH_YAW, walkYaw, Math.min(1, p.stand * 1.4) * (p.t < 3.87 ? 1 : 0));
    if (p.t >= 3.87 || p.heading === 0 && p.stand >= 1) yaw = lerpAngle(walkYaw, yawOf(face), Math.min(1, (p.t - 3.6) / .72));
    if (p.t >= 3.87) yaw = lerpAngle(yaw, lerpAngle(yawOf(face), yawOf(toHaru), .55), p.toHaru);
    shino.rotation.y = yaw;

    // Legs: seated (thighs forward, shins down), gait.
    const thigh = -1.45 * p.sit, shin = 1.45 * p.sit;
    j.upperLegL.rotation.x = thigh + p.legs.swing;
    j.upperLegR.rotation.x = thigh - p.legs.swing;
    j.lowerLegL.rotation.x = shin + p.legs.knee * (p.legs.swing < 0 ? 1 : .2);
    j.lowerLegR.rotation.x = shin + p.legs.knee * (p.legs.swing > 0 ? 1 : .2);
    j.footL.rotation.x = j.footR.rotation.x = 0;
    // Torso and head: the push-up lean, the bend toward Haru, breath; seated she watches him (head turned toward his run).
    j.torso.rotation.set(.06 + p.lean * .5 + .18 * p.bend + .01 * p.breath, 0, 0);
    let headYaw = .03 * p.drift;
    if (p.watch > 0 && shino) {
      shino.updateMatrixWorld(true);
      const local = shino.worldToLocal(new T.Vector3(p.haru.x, 1, p.haru.z));
      headYaw += T.MathUtils.clamp(Math.atan2(local.x, local.z), -.9, .9) * p.watch * .8;
    }
    j.head.rotation.set(.04 - .5 * p.skyward + .25 * p.bend - .1 * p.watch + .01 * p.breath, headYaw, 0);
    // Arms. Seated: hands folded on the lap. Left: up to the brim, then the hat to her chest, lower later. Right: palm out.
    const swingArm = .7 * p.legs.swing;
    j.upperArmL.rotation.set(-.45 * p.sit - 2.3 * p.hatLift - .55 * p.hatAtChest - swingArm, 0, -.25 * p.sit - .3 * p.hatAtChest - .15 * p.hatLift);
    j.lowerArmL.rotation.set(-.9 * p.sit - .9 * p.hatLift - .95 * p.hatAtChest, 0, 0);
    j.upperArmR.rotation.set(-.45 * p.sit - 1.15 * p.palm + swingArm, 0, .25 * p.sit + .12 * p.palm);
    j.lowerArmR.rotation.set(-.9 * p.sit - .45 * p.palm, 0, 0);
    j.handR.rotation.set(0, -1.5 * p.palm, 0);
    skin?.pose(p.t);
    // Hat, face, snow.
    show('hatworn', p.hatOn); show('hatheld', !p.hatOn);
    for (const m of ['calm', 'smile', 'wistful']) show(`mouth${m}`, p.mouth === m);
    j.hairSnow.visible = p.hairSnow > .01;
    j.hairSnow.scale.setScalar(Math.max(.001, p.hairSnow));
    shino.updateMatrixWorld(true);
    (skin?.anchor(j.handR) ?? j.handR).getWorldPosition(handAt);
    handAt.add(new T.Vector3(0, .03, 0)).addScaledVector(new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), .05);
    j.palmSnow.visible = p.palmSnow > .01;
    j.palmSnow.position.copy(handAt);
    j.palmSnow.scale.setScalar(Math.max(.001, 2.4 * p.palmSnow));                    // ≈ 10 cm: reads at the framing's distance
    j.drop.visible = p.drop >= 0 && p.drop < 1;
    j.drop.scale.setScalar(2.2);
    j.drop.position.set(handAt.x, T.MathUtils.lerp(handAt.y - .02, ground.spot + .02, Math.max(0, p.drop)), handAt.z);

    // Haru.
    const h = p.haru, hips = j.haruhips;
    const gy = h.back ? T.MathUtils.lerp(ground.haru[1], ground.haru[2], h.backU) : T.MathUtils.lerp(ground.haru[0], ground.haru[1], h.runU);
    hips.position.set(h.x, HARU_HIPS + gy + .03 * Math.abs(Math.sin(h.phase)) * h.moving, h.z);
    const runDir = h.back ? Math.atan2(SHINO_SPOT[0] - h.x, SHINO_SPOT[1] - h.z) : Math.atan2(h.x - HARU_START[0] + 1e-3, h.z - HARU_START[1]);
    const toHer = Math.atan2(p.x - h.x, p.z - h.z);
    hips.rotation.set(0, (h.moving > .05 ? runDir : h.back || p.t > 4.41 ? toHer : runDir) + h.spin, 0);
    const swing = (h.running ? .8 : .5) * Math.sin(h.phase) * h.moving;
    j.haruarmL.rotation.set(-swing * .8 - 2.6 * h.play, 0, .25 * h.play);
    j.haruarmR.rotation.set(swing * .8 - 2.6 * h.play - .4 * h.look, 0, -.25 * h.play);
    j.haruhead.rotation.set(-.45 * h.play - .35 * h.look, 0, 0);
    if (j.harulegL) j.harulegL.rotation.x = swing;
    if (j.harulegR) j.harulegR.rotation.x = -swing;
    haruSkin?.pose(p.t);

    // Key light: low from the camera's right onto her face.
    (skin?.bone('Head') ?? j.head).getWorldPosition(headAt);
    const right = new T.Vector3().subVectors(headAt, cam).cross(new T.Vector3(0, 1, 0)).normalize();
    key.position.copy(cam).addScaledVector(right, 1.6).add(new T.Vector3(0, -.2, 0));
    key.target.position.copy(headAt);
    key.intensity = p.night ? KEY.night : KEY.day;
  };

  // Where the move-in starts: the live close-up pose at the beat's first frame (read before the headline camera lets go), or the
  // q05:cloud shot for reels and reviews.
  let start: { position: [number, number, number]; target: [number, number, number]; fov: number } | null = null;
  const reviewStart = () => ({ position: [...SHOTS['q05:cloud'].position] as [number, number, number], target: [...SHOTS['q05:cloud'].target] as [number, number, number], fov });
  const frame = (now: number, darkness: number) => {
    if (!active || from === null) return;
    const u = pinned ?? now - from;
    if (u < 0) return;
    if (u > SHINO_BEAT) { end(true); return; }
    if (!root.visible) {
      start ??= { position: camera.position.toArray() as [number, number, number], target: controls.target.toArray() as [number, number, number], fov: camera.fov };
      hooks.cancelHeadline(); controls.enabled = false; root.visible = true;
    }
    hooks.hideLabel();
    const t = Math.max(0, u - SHINO_LEAD);
    const p = shinoPose(t, night);
    applyPose(p);
    const shot = shinoBeatCamera(u, start ?? reviewStart());
    camera.position.set(...shot.position);
    controls.target.set(...shot.target);
    camera.lookAt(controls.target);
    if (camera.fov !== shot.fov) { camera.fov = shot.fov; camera.updateProjectionMatrix(); }
    // Night: genuinely darker than the city's night (the main loop resets the exposure every frame); eased in and out.
    if (night) renderer.toneMappingExposure *= T.MathUtils.lerp(1, SHINO_NIGHT_EXPOSURE, Math.min(1, u / .8, (SHINO_BEAT - u) / .5) * Math.max(darkness, .8));
    caption.hidden = params.has('shinoNoCaption') || !p.caption;
    const c = card(); if (c) c.style.opacity = '0';
    last = { active, u: +u.toFixed(2), t: +t.toFixed(2), night, ground: { ...ground }, exposure: +renderer.toneMappingExposure.toFixed(3) };
  };

  const settleGround = () => {
    // Clamped to the fountain's own levels (build_snow_cloud.py: frost ring 0.50, snowfield 0.58, drifts above): a ray cast before
    // the cloud has faded in (a reel's first seek) would otherwise land on the park it replaces.
    const clamp = (y: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, y));
    ground.bench = clamp(groundAt(SHINO_BENCH[0], SHINO_BENCH[1], .5), .5, .5);
    ground.spot = .58;                                                         // the snowfield's top: a live ray at change-end read 0.70
    const P = shinoPose(0).haru, R = shinoPose(2.5).haru, S = shinoPose(SHINO_DURATION).haru;
    // His feet sink into the drifts (a drift top is up to 0.4 m over the snowfield), so he never stands taller than her.
    ground.haru = [groundAt(P.x, P.z, .5), groundAt(R.x, R.z, .58), groundAt(S.x, S.z, .58)].map(y => clamp(y, .5, .64));
  };

  // DEV reel hook (scripts/beatReel.mjs) with `&shinoReel` (and `&shinoNight`): holds the beat at `t` seconds.
  if (import.meta.env.DEV && params.has('shinoReel')) Object.assign(window, { __residentSeek: (t?: number) => {
    if (t !== undefined) {
      if (!active) settleGround();
      night = params.has('shinoNight'); active = true; pinned = t; from = 0; start = reviewStart();
    }
    return { ready: !!shino && !!set && root.visible, duration: SHINO_BEAT };
  } });

  return {
    /** Start the beat for a building change ending at clock second `at` (it begins SHINO_EARLY s before); night when the city is dark. */
    start(at: number, dark: boolean) { night = dark; from = at - SHINO_EARLY; active = true; start = null; settleGround(); },
    /** A snapshot, reset, Undo, reconnect or new result: drop the beat; the caller owns the camera. */
    cancel() { if (active) end(false); },
    frame,
    get active() { return active; },
    /** DEV review: hold the beat at beat second `t` (move-in from q05:cloud, action from SHINO_LEAD; `cityShinoSeek(t, night)`); `t` null plays on. */
    seek(t: number | null, dark: boolean, now: number) {
      if (!active) settleGround();
      night = dark; active = true; pinned = t; from = now - (t ?? 0); start = reviewStart();
    },
  };
}
