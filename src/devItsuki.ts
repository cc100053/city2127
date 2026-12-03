// DEV-only `?rotation&itsuki`: after a live Q05-B result's building change, the camera visits 樹 (Itsuki), a regular under the giant
// leaf, for one resident scene (src/itsukiTimeline.ts, rex 2026-12-03), then eases back to hero. She is the Polyfork Barista on her
// own clips (src/clipResident.ts). The accepted leaf GLB is not edited: the chilling cord, the drink and its net bag are scene parts.
// A night result borrows the city clock at sunset for the scene (the mist still falls) and gives it back (src/residentClock.ts).
import * as T from 'three';
import {
  CHILL, ITSUKI_CAMERAS, ITSUKI_CAPTION, ITSUKI_ENTER, ITSUKI_HANG_SPOT, ITSUKI_HOOK, ITSUKI_HOUR, ITSUKI_SCENE, ITSUKI_TIP, WALL_SEAT,
  itsukiCamera, itsukiPose, itsukiVeinGlow, type ItsukiPose,
} from './itsukiTimeline.ts';
import { BREATHING_LEAF_MOVING, breathingLeafGlow } from './breathingLeaf.ts';
import { bakedFigures, loadClipResident, type ClipResident } from './clipResident.ts';
import { borrowedWeight, borrowHour, releaseHour } from './residentClock.ts';

const SKIN_URL = new URL('../asset/models/resident-polyfork-cast/resident-itsuki-polyfork.glb', import.meta.url).href;
const SKIN_SCALE = .95;
/** The clock comes back over this many seconds after the scene (it switched at the cut in). */
const RESTORE = 1.5;
const DROPS = 80;

type Hooks = { cancelHeadline: () => void; returnHome: () => void; hideLabel: () => void };

/** A falling-water streak map (vertical threads), scrolled by scene time so reels show it falling. */
function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 26; i++) {
    const x = (i * 23.7) % 64, y = (i * 41.3) % 128, h = 30 + (i * 13) % 50, a = .35 + (i % 4) * .16;
    const l = g.createLinearGradient(0, y, 0, y + h);
    l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(.5, `rgba(255,255,255,${a})`); l.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = l; g.fillRect(x, y, 1.6, h); g.fillRect(x, y - 128, 1.6, h);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

export function startItsuki(scene: T.Scene, camera: T.PerspectiveCamera, controls: { target: T.Vector3; enabled: boolean }, params: URLSearchParams, hooks: Hooks) {
  const root = new T.Group();
  root.name = 'itsuki-beat';
  root.visible = false;
  scene.add(root);
  const body = new T.Group();
  root.add(body);
  let skin: ClipResident | null = null;
  const ground = { spot: -.35, enter: -.35 };
  const raycaster = new T.Raycaster();
  const groundAt = (x: number, z: number, fallback: number) => {
    raycaster.set(new T.Vector3(x, 3, z), new T.Vector3(0, -1, 0));
    raycaster.camera = camera;
    const hit = raycaster.intersectObjects(scene.children, true).find(h => {
      for (let o: T.Object3D | null = h.object; o; o = o.parent) if (o === root || !o.visible) return false;
      return (h.object as T.Mesh).isMesh && !/mist/.test(h.object.name) && h.point.y < 1.2;
    });
    return hit ? hit.point.y : fallback;
  };
  loadClipResident(SKIN_URL, body, SKIN_SCALE, ['gear_belt']).then(s => { skin = s; });

  // The chilling cord: a thin line from the leaf tip into its mist, a steel ring at its foot. ponytail: scene parts until a second
  // scene needs them.
  const cordMat = new T.MeshStandardMaterial({ color: '#e9efe9', roughness: .6 });
  const cord = new T.Mesh(new T.CylinderGeometry(.006, .006, 1, 6), cordMat);
  const ring = new T.Mesh(new T.TorusGeometry(.03, .005, 6, 16), new T.MeshStandardMaterial({ color: '#c9d3d6', roughness: .3, metalness: .7 }));
  {
    const top = new T.Vector3(...ITSUKI_TIP).add(new T.Vector3(0, -.04, 0)), foot = new T.Vector3(...ITSUKI_HOOK).add(new T.Vector3(0, .03, 0));
    cord.position.copy(top).lerp(foot, .5);
    cord.scale.y = top.distanceTo(foot);
    cord.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), top.clone().sub(foot).normalize());
    ring.position.set(...ITSUKI_HOOK);
  }
  root.add(cord, ring);
  // The drink: a pale glass bottle with a cap in a white net bag with a loop handle (bag origin at the top of the loop).
  const bag = new T.Group(), bottle = new T.Group();
  bag.name = 'itsuki-bag';
  const glass = new T.MeshStandardMaterial({ color: '#cfeee8', roughness: .12, metalness: .1, transparent: true, opacity: .82 });
  const drinkMat = new T.MeshStandardMaterial({ color: '#f2b35a', roughness: .3 });
  bottle.add(new T.Mesh(new T.CylinderGeometry(.036, .038, .17, 18).translate(0, .085, 0), glass), new T.Mesh(new T.CylinderGeometry(.033, .035, .12, 18).translate(0, .065, 0), drinkMat),
    new T.Mesh(new T.CylinderGeometry(.016, .034, .05, 18).translate(0, .195, 0), glass), new T.Mesh(new T.CylinderGeometry(.017, .017, .025, 14).translate(0, .23, 0), new T.MeshStandardMaterial({ color: '#2f6f79', roughness: .5 })));
  bottle.position.y = -.42;
  const net = new T.Mesh(new T.CylinderGeometry(.045, .03, .2, 10, 4, true).translate(0, -.32, 0), new T.MeshBasicMaterial({ color: '#f4f1e8', wireframe: true }));
  const loop = new T.Mesh(new T.TorusGeometry(.06, .005, 5, 18, Math.PI).rotateZ(Math.PI).translate(0, -.06, 0), new T.MeshStandardMaterial({ color: '#f4f1e8', roughness: .8 }));
  const strings = new T.Mesh(new T.CylinderGeometry(.06, .045, .16, 6, 1, true).translate(0, -.14, 0), new T.MeshBasicMaterial({ color: '#f4f1e8', wireframe: true }));
  bag.add(bottle, net, loop, strings);
  root.add(bag);
  // Beads of water on the glass as it chills: each drop appears at its own chill threshold.
  const drops = new T.InstancedMesh(new T.SphereGeometry(.006, 10, 8), new T.MeshStandardMaterial({ color: '#eef8ff', roughness: .03, metalness: .15, emissive: '#cfe9ff', emissiveIntensity: .15, transparent: true, opacity: .78 }), DROPS);
  drops.name = 'itsuki-drops';
  bottle.add(drops);
  const hash = (n: number) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1; // scattered, not a spiral
  const dropSeeds = Array.from({ length: DROPS }, (_, i) => ({ a: hash(i + .3) * Math.PI * 2, y: .02 + hash(i + 7.1) * .165, at: hash(i + 3.7) }));
  const dummy = new T.Object3D();
  // Water running down the bottle in the mist, and a strand of the leaf's mist falling onto it (scroll from scene time).
  const streaks = streakTexture();
  const runMat = new T.MeshBasicMaterial({ color: '#f2fbff', alphaMap: streaks, transparent: true, opacity: 0, depthWrite: false });
  const run = new T.Mesh(new T.CylinderGeometry(.04, .042, .22, 18, 1, true).translate(0, .11, 0), runMat);
  bottle.add(run);
  const strandTex = streaks.clone();
  strandTex.repeat.set(3, 2.5);
  const strandMat = new T.MeshBasicMaterial({ color: '#f4fbff', alphaMap: strandTex, transparent: true, opacity: .55, depthWrite: false, side: T.DoubleSide });
  const strand = new T.Mesh(new T.PlaneGeometry(.55, 1.7).translate(0, -.85, 0), strandMat);
  strand.name = 'itsuki-strand';
  strand.position.set(ITSUKI_TIP[0], ITSUKI_TIP[1] - .05, ITSUKI_TIP[2]);
  root.add(strand);
  const fill = new T.SpotLight('#ffe2c6', 0, 8, .2, .6, 2);
  fill.name = 'itsuki-fill';
  root.add(fill, fill.target);

  const caption = document.createElement('div');
  caption.textContent = ITSUKI_CAPTION;
  caption.lang = 'ja';
  caption.style.cssText = 'position:fixed;left:44px;bottom:44px;z-index:4;padding:14px 20px;border-radius:10px;background:#f9f8f0e6;color:#2f3d36;font:600 22px/1.5 system-ui,"Noto Sans JP",sans-serif;pointer-events:none;box-shadow:0 8px 30px #38432b26';
  caption.hidden = true;
  document.body.append(caption);

  const figures = bakedFigures(scene); // the park's baked scale figures hide while she is on
  // The veins glow on scene time while she is on (held reels froze the leaf's own clock), with a swell in the cutaway.
  let vein: T.Object3D | undefined;
  const veinGlow = (k: number) => {
    vein ??= scene.getObjectByName(BREATHING_LEAF_MOVING.vein);
    const m = vein instanceof T.Mesh ? vein.material : null;
    if (m instanceof T.MeshStandardMaterial && typeof vein!.userData.glow === 'number') m.emissiveIntensity = vein!.userData.glow * k;
  };
  let last: Record<string, unknown> = { active: false };
  Object.assign(window, { cityItsuki: () => last });
  const fov = camera.fov, near = camera.near;
  let from: number | null = null, night = false, active = false, pinned: number | null = null, restoreFrom: number | null = null;
  const card = () => document.querySelector<HTMLElement>('.resident-panel');
  const end = (home: boolean, now: number) => {
    active = false; from = null; pinned = null; root.visible = false; figures(false); veinGlow(breathingLeafGlow(now).vein); caption.hidden = true; last = { active: false };
    if (camera.fov !== fov || camera.near !== near) { camera.fov = fov; camera.near = near; camera.updateProjectionMatrix(); }
    const c = card(); if (c) c.style.opacity = '';
    controls.enabled = true;
    if (borrowedWeight() > 0) restoreFrom = now; // the clock eases back while the camera returns
    if (home) hooks.returnHome();
  };

  const v = new T.Vector3(), w = new T.Vector3(), head = new T.Vector3(), hint = new T.Vector3(), yawQ = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  let miss = 0;
  const applyPose = (p: ItsukiPose) => {
    if (!skin) return;
    const y = p.place === 'wall' ? WALL_SEAT.top - .0 - .86 * SKIN_SCALE - .08 + .05 : p.place === 'walk' ? T.MathUtils.lerp(ground.enter, ground.spot, Math.min(1, p.t / 3.7)) : ground.spot;
    body.position.set(p.x, p.place === 'wall' ? y : y, p.z);
    body.rotation.set(0, p.yaw, 0);
    skin.pose(p.clips, p.offsets, p.hipsLift);
    root.updateMatrixWorld(true);
    yawQ.setFromAxisAngle(up, p.yaw);
    skin.bone('Head').getWorldPosition(head);
    // Reaches on her own bones: the bag up to the ring (shot 2) or the bottle off it (shot 5), the left palm under the dripping
    // bottle, the bottle to her right cheek, then to her mouth.
    miss = 0;
    if (p.hookReach > 0) { hint.set(-1, -.6, -.3).applyQuaternion(yawQ); miss = skin.reach('Right', v.set(...ITSUKI_HOOK).add(w.set(0, .02, 0)), p.hookReach, hint); }
    if (p.palmReach > 0) { hint.set(1, -1, -.2).applyQuaternion(yawQ); skin.reach('Left', v.set(ITSUKI_HOOK[0], ITSUKI_HOOK[1] - .58, ITSUKI_HOOK[2]), p.palmReach, hint); }
    if (p.cheek > 0 || p.drink > 0) {
      hint.set(-1, -1, -.1).applyQuaternion(yawQ);
      const cheekAt = w.set(-.1, .05, .06).applyQuaternion(yawQ).add(head), mouth = v.set(0, .02, .2).applyQuaternion(yawQ).add(head);
      skin.reach('Right', cheekAt.lerp(mouth, p.drink / Math.max(1e-6, Math.max(p.cheek, p.drink))), Math.max(p.cheek, p.drink), hint);
    }
    root.updateMatrixWorld(true);
    // The bag: on the ring while it chills, otherwise from her right palm (hanging; tipped to her mouth for the drink).
    if (p.onRing) { bag.position.set(...ITSUKI_HOOK).add(v.set(0, -.03, 0)); bag.quaternion.identity(); }
    else {
      skin.palm('Right', bag.position);
      const lift = Math.max(p.cheek, p.drink);
      // held by the bottle at the cheek and mouth: the bag's handle rides up so the bottle sits in the palm
      bag.position.y += .36 * lift;
      bag.quaternion.setFromEuler(new T.Euler(-1.15 * p.drink, 0, 0)).premultiply(yawQ);
      if (p.drink > 0) bag.position.add(w.set(0, 0, -.12 * p.drink).applyQuaternion(yawQ));
    }
    // Chill: beads appear, and water runs down the glass while it hangs in the mist.
    dropSeeds.forEach((s, i) => {
      const on = p.chill > s.at ? Math.min(1, (p.chill - s.at) * 6) : 0;
      // half sunk into the glass (radius .036–.038), drawn a little long, as beads run
      dummy.position.set(Math.cos(s.a) * .037, s.y, Math.sin(s.a) * .037);
      const size = on * (.7 + .6 * ((i * .41) % 1));
      dummy.scale.set(size, size * 1.3, size);
      dummy.updateMatrix();
      drops.setMatrixAt(i, dummy.matrix);
    });
    drops.instanceMatrix.needsUpdate = true;
    runMat.opacity = .5 * p.run;
    streaks.offset.y = p.t * .9;
    strandTex.offset.y = p.t * .6;
    strand.lookAt(camera.position.x, strand.position.y, camera.position.z);
    // Face fill from the camera side.
    const cam = itsukiCamera(p.t).position;
    fill.position.set(cam[0], cam[1] + 1.8, cam[2]).lerp(head, .45);
    fill.target.position.copy(head);
    fill.intensity = 3;
  };

  const frame = (now: number, darkness: number) => {
    if (!active && restoreFrom !== null) {
      const k = 1 - (now - restoreFrom) / RESTORE;
      if (k <= 0) { releaseHour(); restoreFrom = null; } else borrowHour(ITSUKI_HOUR, k * k * (3 - 2 * k));
    }
    if (!active || from === null || !skin) return;
    const t = pinned ?? now - from;
    if (t < 0) return;
    if (t > ITSUKI_SCENE) { end(true, now); return; }
    if (!root.visible) { hooks.cancelHeadline(); controls.enabled = false; root.visible = true; figures(true); }
    if (night) { borrowHour(ITSUKI_HOUR, 1); restoreFrom = null; }
    hooks.hideLabel();
    const p = itsukiPose(t);
    applyPose(p);
    veinGlow(itsukiVeinGlow(t));
    let fovNow: number;
    if (params.has('itsukiFree')) fovNow = camera.fov; // DEV stage surveys: the caller owns the camera
    else if (p.shot === 'insert') {
      // Insert on the chilled bottle on its ring: a long lens from 2.4 m outside and a little below, so the leaf's dark underside is
      // the whole background behind the beads; easing 8 cm closer.
      bottle.getWorldPosition(v).add(w.set(0, .1, 0));
      const u = (t - 13) / 2;
      controls.target.copy(v);
      camera.position.copy(v).addScaledVector(w.set(-2.36, -.46, 0).normalize(), 2.4 - .08 * T.MathUtils.smoothstep(u, 0, 1));
      fovNow = 9;
    } else {
      const c = itsukiCamera(t);
      camera.position.set(...c.position);
      controls.target.set(...c.target);
      fovNow = c.fov;
    }
    if (!params.has('itsukiFree')) camera.lookAt(controls.target);
    if (camera.fov !== fovNow || camera.near !== .1) { camera.fov = fovNow; camera.near = .1; camera.updateProjectionMatrix(); }
    caption.hidden = params.has('itsukiNoCaption') || !p.caption;
    const c = card(); if (c) c.style.opacity = '0';
    last = { active, t: +t.toFixed(2), night, shot: p.shot, chill: +p.chill.toFixed(2), onRing: p.onRing, ground: { ...ground }, reachMiss: +miss.toFixed(3), darkness: +darkness.toFixed(2) };
  };

  const settleGround = () => {
    ground.spot = groundAt(ITSUKI_HANG_SPOT[0], ITSUKI_HANG_SPOT[1], -.35);
    ground.enter = groundAt(ITSUKI_ENTER[0], ITSUKI_ENTER[1], -.35);
  };

  // DEV reel hook (scripts/beatReel.mjs) with `&itsukiReel` (`&itsukiNight` plays it as a night result, the clock borrowed at sunset):
  // holds the scene at `t` seconds; ready once she is in and a frame has drawn the scene.
  if (import.meta.env.DEV && params.has('itsukiReel')) Object.assign(window, { __residentSeek: (t?: number) => {
    if (t !== undefined) {
      if (!active) settleGround();
      night = params.has('itsukiNight'); active = true; pinned = t; from = 0;
    }
    return { ready: !!skin && root.visible, duration: ITSUKI_SCENE };
  } });

  return {
    /** Start the scene at clock second `at` (the building change's end); a night result borrows the clock at sunset. */
    start(at: number, dark: boolean) { night = dark; from = at; active = true; restoreFrom = null; settleGround(); },
    /** A snapshot, reset, Undo, reconnect or new result: drop the scene; the caller owns the camera. The clock eases back. */
    cancel() { if (active) end(false, from === null ? 0 : performance.now() / 1000); },
    frame,
    get active() { return active; },
    /** DEV review: hold the scene at `t` seconds without a result (`cityItsukiSeek(t, night)`); `t` null plays on. */
    seek(t: number | null, dark: boolean, now: number) {
      if (!active) settleGround();
      night = dark; active = true; pinned = t; from = now - (t ?? 0);
    },
  };
}
