// Venue opening demo (standalone, DEV only): a Gaussian-splat scan of the exhibition room, a slow turn to its window,
// the view outside opening onto 2127 Odaiba, then a flight through the window that lands on the hero pose.
// Two layers: the city page (`/`, DEV) in an iframe underneath, the splat room on a transparent canvas above.
// One camera pose drives both: the room is authored in window-local metres (window centre at the origin, outward = -Z),
// and the window frame is placed in city metres on Fuji before the camera flies to hero.
import { cameraV2 } from './cameraV2.js';
import '../src/fonts.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SparkRenderer, SplatMesh, SplatEdit, SplatEditSdf, SplatEditSdfType, SplatEditRgbaBlendMode } from './vendor/spark.module.js';
import { HERO_SETTLED_POSITION, HERO_TARGET } from '../src/heroCamera.ts';
import {
  ARRIVAL_CROSS, ARRIVAL_DURATION, ARRIVAL_LAND, ARRIVAL_ROOM_TIME, CROSS_WINDOW, FUJI_EXIT, PULL_BACK, holoArrivalReveal, holoArrivalShot, holoRoomShot, holoCityFlight,
  HANDOFF_LEAD, holoResultFlight, resultFlightFx, resultFlightLights, resultFlightRoomAim,
} from './holoCamera.js';
import { buildHoloRoom, HOLO_ALIGNMENT, HOLO_BACKDROP } from './holoRoom.js';
import { loadVenueRoom, monitorFeed } from './venueRoom.js';
import { connectStations } from './stationSync.js';
import { connectScreen } from './screenStage.js';
import { CLOSE_UP_MS, FLY_BACK_MS, LIGHT_LAND_MS } from '../survey/src/shared/screenStage.ts';
import { resultColor, RESULT_NEUTRAL } from '../survey/src/shared/stationPhase.ts';
import { CARD_S } from './tourShots.js';
import { DWELL_MAX_S, ENDING_S, GATE_FLY_S, GATE_GRAB_PROMPT_S, GRIP_STALE_S, gripStep, journeyPlan, NO_GATE, PILLARS_S, RIDE_S, stayOf, tourOrder } from '../survey/src/shared/timeJump.ts';
import { buildVoteLights, JOURNEY_AT, VOTE_PADS, voteLightHandoff } from './voteLights.js';
import { ORB_COLORS, ORB_STOP, orbLanding } from '../src/timeJumpOrbs.ts';
import { PILLAR_HEIGHT, WAVE_ORIGIN, WAVE_REACH } from '../src/timeJump.ts';
import { waveBack, waveRadius as waveAt } from '../src/timeJumpWave.ts';
import { createRideLights } from './rideLights.js';
import { burst, passTime, popScale, ringOf } from './landingMarks.js';
import { answeringFor, cutsOf, LOT, lotAt, PICK_FLASH, printAt, printDirection, SAMPLE_PICKS, sinceCut } from './answerBuild.js';
import rotationSet from '../survey/src/survey/questions.rotation.v1.json';
import { tourCamera } from './tourCamera.js';
import { heroDrift, ridePose } from '../src/timeJumpRide.ts';
import { createScreenSound, trainMotion, panOf, PILLAR_UP, REVEAL_RIDE, waveCover } from './screenSound.js';
import { GUEST_STYLES, guestAt } from '../src/guestJourney.ts';
import { readLook } from '../survey/src/shared/guestLook.ts';
import { applyTuning, readTuning, tuned } from '../survey/src/shared/showTuning.ts';
import { NO_TURN } from '../survey/src/shared/hologram.ts';
import { applyOffset, BASE_HOUR, clockText, ctaOpacity, glintOf, IDLE_DELAY, IDLE_PIVOT, idleOffset, takeoverOffset, zoomedFov } from './idleOrbit.js';
import { gateHour, HOME_HOLD, HOME_RISE, homeOffset, wrapHour } from './gateLight.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const params = new URLSearchParams(location.search);
const STORE = 'city2127.opening.alignment';
// `?screen`: the exhibition's big screen. The city (`/?survey&venue`) idles on hero; the survey server's `screen-stage`
// events fly it into the HAL223 venue while a guest answers and back out when they send (screenStage.js).
const screenLive = params.has('screen');
if (screenLive) { params.set('solid', ''); if (!params.has('survey')) params.set('survey', ''); }
// `?timejump&answers=Q01A,Q05B,Q07C,Q09A` (pivot P1 sample, rex 2026-12-05): one guest's run without the server or iPad. The city
// waits in the stand-in 2027, the camera flies into HAL223, holds while the guest answers, flies out through the window as the
// wave from Fuji rewrites the city into 2127 with the guest's four options (the other five questions on A), and lands on hero.
const timeJump = params.has('timejump');
if (timeJump) params.set('solid', '');
// `?screen&timejump` (pivot P2): the live big screen of the time-jump exhibition. The survey server (SURVEY_TIMEJUMP=1) runs one
// guest's journey at a time (survey/src/shared/timeJump.ts); this page plays it on the P1 sample's timeline from the server's stage
// events, sets the city's nine options for each guest and forwards the iPad's turn round a building.
const timeJumpLive = timeJump && screenLive;
const preview = import.meta.env.DEV && !screenLive ? params.get('cameraV2') : null;
const take = timeJump ? cameraV2(preview === 'legacy' || ['A', 'B', 'C'].includes(preview) ? preview : 'A-fast') : null;
// The faster pullback is still easing during the four landings.
const landings = ORB_COLORS.map((_, i) => take ? take.elapsed(orbLanding(i)) : orbLanding(i));
const landing = i => landings[i];
const arrivalPreview = (params.has('arrival') || screenLive || timeJump) && !params.has('align');

// All lengths in metres, angles in degrees. `alignment.json` (if present) overrides these; the panel's export writes that file.
const DEFAULTS = {
  splat: './samples/painted_bedroom.spz',
  scan: { rotX: 180, rotY: 0, rotZ: 0, scale: 1, maxScale: 0, pruneNear: 2 },            // scan orientation fix (Scaniverse/most .spz are y-down)
  window: { x: 2.56, y: 0.5, z: -4.8, yaw: -45, width: 1.75, height: 1.9 }, // window centre and outward heading in the corrected scan (sample: the round window)
  // Camera path in window-local metres (window centre = 0, inside = +Z). The guest's spot is `dist` behind the glass and `side`
  // across, at `eye` height, looking `look` degrees away from the window (180 = at their booth) and `pitch` down; it turns to
  // the window, climbs to `fly` (over booths and heads) and glides out through the window centre. Venue: dist ≈ 9.5, look 180.
  path: { dist: 3.4, side: 0.6, eye: 0, fly: 0.6, look: 180, pitch: -12, fov: 62 },
  // Where the room sits in 2127: a window on the Fuji civic building (anchor 'fuji'), found by a ray toward the building at
  // `height`, from compass `bearing` (deg, 0 = +Z, -90 = west, the face the hero camera sees), shifted `lateral` along the facade.
  // The camera leaves `clear` metres outside the glass, flies `out` metres out and `rise` up while turning back (`turn` ±1 picks
  // the side), and lands on hero after `fly` seconds. Anchor 'hero' instead floats the window `back`/`lift` behind the hero camera.
  city: { anchor: 'fuji', bearing: -90, height: 150, lateral: 30, clear: 1.5, out: 220, rise: 60, turn: 1, fly: 4.5, back: 55, lift: 12 },
  hole: { shape: 'round', inset: 0.3, soft: 0.12, depth: 60, wall: 0.4, corridor: 0 }, // corridor: metres of air in front of the window cleared of floaters with the glass // shape 'round' (cylinder, arched/round windows) or 'box' (window bay in a glass wall)
  timeoutSec: 20,
};

const deg = THREE.MathUtils.degToRad, clamp01 = x => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = x => { x = clamp01(x); return x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };
const easeIn = x => clamp01(x) ** 2;
const merge = (base, over) => { const out = structuredClone(base); for (const k in over ?? {}) out[k] = typeof base[k] === 'object' && base[k] ? { ...base[k], ...over[k] } : over[k]; return out; };

let roomMode = arrivalPreview || params.get('room') === 'holo' ? 'holo' : 'scan';
let scanCfg = structuredClone(DEFAULTS), scanConfigPromise;
const holoCfg = merge(DEFAULTS, HOLO_ALIGNMENT);
function readScanConfig() {
  return scanConfigPromise ??= (async () => {
    try {
      const r = await fetch(`./alignment${params.has('preset') ? '.' + params.get('preset') : ''}.json`, { cache: 'no-store' });
      if (r.ok) scanCfg = merge(scanCfg, await r.json());
    } catch { /* defaults */ }
    try {
      const saved = localStorage.getItem(STORE);
      if (saved && !params.has('fresh')) scanCfg = merge(scanCfg, JSON.parse(saved));
    } catch { /* defaults */ }
    if (params.has('splat')) {
      scanCfg.splat = params.get('splat');
      if (!params.has('preset')) scanCfg.scan.rotX = 0; // Scaniverse exports are y-up
    }
  })();
}
if (roomMode === 'scan') await readScanConfig();
let cfg = roomMode === 'holo' ? holoCfg : scanCfg;

const veil = document.getElementById('veil'), statusEl = document.getElementById('status');
const roomToggle = document.getElementById('roomToggle');
const roomNames = { scan: 'スキャン', holo: 'ホロ' };
let statusMessage = '';
const log = msg => { statusMessage = msg; showStatus(); console.info('[opening]', msg); };
function showStatus() {
  statusEl.textContent = [roomNames[roomMode], statusMessage].filter(Boolean).join(' ｜ ');
}

// ── City layer ────────────────────────────────────────────────────────────────
const cityFrame = document.getElementById('city');
const surveyArg = () => params.get('survey') ? `=${encodeURIComponent(params.get('survey'))}` : '';
// The big screen's city takes the host page's render quality (`&quality=low`, scripts/start-windows.ps1).
const qualityArg = () => ['quality', 'scale'].filter(key => params.get(key)).map(key => `&${key}=${encodeURIComponent(params.get(key))}`).join('');
// B3 shape B is the city's default Fuji; pass `fuji=classic` (or `vertical`) and `fujiShape=original|A|B` through to the city frame.
const fujiArg = (['classic', 'vertical'].includes(params.get('fuji')) ? `&fuji=${params.get('fuji')}` : '')
  + (['original', 'A', 'B'].includes(params.get('fujiShape')) ? `&fujiShape=${params.get('fujiShape')}` : '');
cityFrame.src = params.get('city') ?? (screenLive && !timeJump ? `/?survey${surveyArg()}&venue${qualityArg()}`
  : timeJump ? `/?rotation&nopanel&venue&hour=${params.get('hour') ?? 12}&jump=${timeJumpJumps()}${qualityArg()}${fujiArg}` : `/?hour=11${fujiArg}`);
const cityReady = new Promise(resolve => {
  const poll = () => {
    const w = cityFrame.contentWindow, canvas = w?.document?.querySelector('#app canvas');
    if (typeof w?.cityPose === 'function' && canvas?.dataset.fps) resolve(w); else setTimeout(poll, 250);
  };
  cityFrame.addEventListener('load', poll, { once: true });
});

const HERO_POS = new THREE.Vector3(...HERO_SETTLED_POSITION), HERO_AIM = new THREE.Vector3(...HERO_TARGET);
const HERO_DIR = HERO_AIM.clone().sub(HERO_POS).normalize(), HERO_DIST = HERO_AIM.distanceTo(HERO_POS);
const FUJI_CENTRE = new THREE.Vector3(35, 0, 40); // plan centre of the fuji-civic-chassis bounds (x −66…137, z −65…145)
const isHoloPath = path => path === holoCfg.path;
const configFor = path => isHoloPath(path) ? holoCfg.city : scanCfg.city;
const duration = () => CROSS_WINDOW + configFor(flightPath ?? cfg.path).fly;
const playbackDuration = () => timeJump ? tourPlan().end : arrivalPreview ? ARRIVAL_DURATION : duration();
const scanWindow = { matrix: new THREE.Matrix4(), atFuji: false };
const holoWindow = { matrix: new THREE.Matrix4(), inverse: new THREE.Matrix4(), atFuji: false };
const frameFor = path => isHoloPath(path) ? holoWindow : scanWindow;

// Window-local → city: a level frame at the glass whose -Z is its outward heading.
function levelFrame(matrix, at, outward) {
  matrix.makeRotationY(Math.atan2(-outward.x, -outward.z)).setPosition(at);
}
function placeWindowInCity(path = cfg.path) {
  const frame = frameFor(path), c = configFor(path);
  if (frame === holoWindow) {
    if (frame.atFuji) return true;
    const front = new THREE.Vector3(...FUJI_EXIT.outward).multiplyScalar(4).add(new THREE.Vector3(...FUJI_EXIT.point));
    const hit = fujiHit(FUJI_EXIT.point, front.toArray());
    if (hit?.glass && hit.normal[0] < -.99 && Math.abs(hit.point[0] - FUJI_EXIT.point[0]) < .02) {
      levelFrame(frame.matrix, new THREE.Vector3(...hit.point), new THREE.Vector3(...hit.normal));
      frame.inverse.copy(frame.matrix).invert();
      frame.atFuji = true;
      return true;
    }
  } else if (c.anchor === 'fuji') {
    const out = new THREE.Vector3(Math.sin(deg(c.bearing)), 0, Math.cos(deg(c.bearing))), side = new THREE.Vector3(-out.z, 0, out.x);
    const from = FUJI_CENTRE.clone().addScaledVector(out, 400).addScaledVector(side, c.lateral).setY(c.height);
    const hit = fujiHit(from.clone().addScaledVector(out, -400).toArray(), from.toArray());
    if (hit) {
      levelFrame(frame.matrix, new THREE.Vector3(...hit.point), new THREE.Vector3(...hit.normal));
      frame.atFuji = true;
      return true;
    }
  }
  const flat = new THREE.Vector3(HERO_DIR.x, 0, HERO_DIR.z).normalize();
  levelFrame(frame.matrix, HERO_POS.clone().addScaledVector(flat, -c.back).add(new THREE.Vector3(0, c.lift, 0)), flat);
  frame.atFuji = false;
  return c.anchor !== 'fuji' || (frame === holoWindow && city && !city.cityScene);
}

// ── Room layer ────────────────────────────────────────────────────────────────
const canvas = document.getElementById('room');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, Number(params.get('dpr') ?? 1.5)));
renderer.setSize(innerWidth, innerHeight, false);
renderer.setClearColor(0x000000, 0);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(cfg.path.fov, innerWidth / innerHeight, 0.02, 400);
let spark = null, holo = null, holoBackdrop = null;

// Fill the room canvas except where a ray leaves through the window. Ray/plane
// intersection keeps the cutout correct even when the glass is inside the camera's near plane.
function buildHoloBackdrop() {
  const { left, right, bottom, top } = FUJI_EXIT.bounds;
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: {
      rays: { value: new THREE.Matrix4() }, eye: { value: camera.position },
      opening: { value: new THREE.Vector4(left, right, bottom, top) }, color: { value: new THREE.Color(HOLO_BACKDROP) },
    },
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = position.xy;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: `
      uniform mat4 rays;
      uniform vec3 eye, color;
      uniform vec4 opening;
      varying vec2 screen;
      void main() {
        vec3 ray = (rays * vec4(screen, 0., 1.)).xyz;
        if (ray.z < 0.) {
          vec2 hit = eye.xy - eye.z * ray.xy / ray.z;
          if (hit.x > opening.x && hit.x < opening.y && hit.y > opening.z && hit.y < opening.w) discard;
        }
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  fill.frustumCulled = false;
  fill.visible = false;
  fill.renderOrder = -2;
  return fill;
}

// scene (window-local) → windowInv (undo window pose) → scanRoot (orientation fix) → splat
const windowInv = new THREE.Group(), scanRoot = new THREE.Group();
scene.add(windowInv); windowInv.add(scanRoot);
// The hole: a box beyond the window plane whose splats fade to nothing (MULTIPLY, opacity 0 deletes them).
const hole = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: scanCfg.hole.soft });
const holeBox = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 1 });
hole.add(holeBox); scene.add(hole);
// Everything outside the wall (beyond `hole.wall`) goes with the glass, so the camera can fly straight through the frame
// with the room fully opaque: nothing of the scan is left ahead of it, and the room simply slides out past the edges of frame.
const beyond = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: .05 });
const beyondBox = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 1 });
beyond.add(beyondBox); scene.add(beyond);
// Phone scans leave floaters (curtains, hanging things, ghosts) in the air just inside the window; `hole.corridor` clears a
// window-sized box of them with the glass so the last metres of the glide stay clean.
const corridor = new SplatEdit({ rgbaBlendMode: SplatEditRgbaBlendMode.MULTIPLY, softEdge: .15 });
const corridorBox = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 1 });
corridor.add(corridorBox); scene.add(corridor);
function updateRoom(t, open = 0, layer = roomMode, reveal = null) {
  if (layer === 'holo') { holo.userData.update(t, reveal); venue?.userData.update(t); return; }
  // Dense splat glass stays opaque until alpha is nearly gone.
  holeBox.opacity = beyondBox.opacity = corridorBox.opacity = (1 - open) ** 3;
  fadeLarge(open);
}
// Alignment gizmo: the window rectangle and its outward arrow (align mode only).
const gizmo = new THREE.Group();
const rectGeo = new THREE.BufferGeometry().setFromPoints([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [-.5, -.5]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
const rect = new THREE.Line(rectGeo, new THREE.LineBasicMaterial({ color: 0x33ddff, depthTest: false }));
gizmo.add(rect, new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(), 1, 0xff8833));
gizmo.renderOrder = 10; gizmo.visible = false; scene.add(gizmo);

function applyAlignment() {
  const { scan, window: w, hole: h } = scanCfg;
  scanRoot.rotation.set(deg(scan.rotX), deg(scan.rotY), deg(scan.rotZ), 'YXZ');
  scanRoot.scale.setScalar(scan.scale);
  const pose = new THREE.Matrix4().compose(new THREE.Vector3(w.x, w.y, w.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), deg(w.yaw)), new THREE.Vector3(1, 1, 1));
  windowInv.matrixAutoUpdate = false; windowInv.matrix.copy(pose.invert()); windowInv.matrixWorldNeedsUpdate = true;
  beyondBox.position.set(0, 0, -h.wall - h.depth / 2); beyondBox.scale.set(h.depth, h.depth, h.depth / 2);
  corridorBox.position.set(0, 0, h.corridor / 2); corridorBox.scale.set(w.width / 2, w.height / 2, Math.max(.001, h.corridor / 2)); corridor.visible = h.corridor > 0;
  holeBox.position.set(0, 0, -h.depth / 2 + h.inset);
  if (h.shape === 'round') { // cylinder along Z: radius from the narrower side, half-length in scale.y
    holeBox.type = SplatEditSdfType.CYLINDER; holeBox.rotation.set(Math.PI / 2, 0, 0);
    holeBox.radius = Math.max(.01, Math.min(w.width, w.height) / 2 - h.soft); holeBox.scale.set(1, h.depth / 2, 1);
  } else {
    holeBox.type = SplatEditSdfType.BOX; holeBox.rotation.set(0, 0, 0); holeBox.radius = 0;
    holeBox.scale.set(Math.max(.01, w.width / 2 - h.soft), Math.max(.01, w.height / 2 - h.soft), h.depth / 2);
  }
  hole.softEdge = h.soft;
  rect.scale.set(cfg.window.width, cfg.window.height, 1);
  const { left, right, bottom, top } = FUJI_EXIT.bounds;
  if (roomMode === 'holo') rect.position.set((left + right) / 2, (bottom + top) / 2, 0);
  else rect.position.set(0, 0, 0);
  routeCache.delete(scanCfg.path);
  placeWindowInCity();
}

let splat = null;
// Phone scans carry a few huge, soft splats (background fill) that cover the view whenever the camera gets close, and SplatEdit
// only tests centres, so the window cut cannot remove them. `scan.maxScale` (metres, 0 = off) hides those wider than it whose
// centre lies within `scan.pruneNear` metres of the window plane (window-local z), where the camera flies; the rest of the
// room keeps them, since there they are wall fill.
// They fade with the glass (in ~10 steps, each a texture upload), so the room stays whole until the window opens.
let pruned = [], pruneStep = -1;
function fadeLarge(open) {
  const ps = splat?.packedSplats, step = Math.round(clamp01(open) * 10); if (!ps || !pruned.length || step === pruneStep) return;
  pruneStep = step;
  for (const [i, o] of pruned) { const s = ps.getSplat(i); ps.setSplat(i, s.center, s.scales, s.quaternion, o * (1 - step / 10), s.color); }
  ps.needsUpdate = true;
}
function pruneLarge() {
  const ps = splat?.packedSplats, limit = scanCfg.scan.maxScale; if (!ps || !limit) return;
  scanRoot.updateMatrix(); const toLocal = windowInv.matrix.clone().multiply(scanRoot.matrix), p = new THREE.Vector3(), near = scanCfg.scan.pruneNear ?? 1e9;
  const hide = [];
  fadeLarge(0);
  ps.forEachSplat((i, c, sc, q, o) => { if (Math.max(sc.x, sc.y, sc.z) > limit && p.copy(c).applyMatrix4(toLocal).z < near) hide.push([i, o]); });
  pruned = hide; pruneStep = -1;
  log(`大きすぎるスプラット ${pruned.length.toLocaleString()} 点を窓と一緒に消します（> ${limit} m）`);
}
let scanLoad;
async function loadSplat(source) {
  const request = {};
  scanLoad = request;
  let mesh, timeoutId;
  try {
    const opts = source instanceof File ? { fileBytes: await source.arrayBuffer(), fileName: source.name } : { url: source };
    mesh = new SplatMesh(opts);
    const timeout = new Promise((_, reject) => {
      timeoutId = setTimeout(() => reject(new Error(`timeout ${scanCfg.timeoutSec}s`)), scanCfg.timeoutSec * 1000);
    });
    await Promise.race([mesh.initialized, timeout]);
    if (!mesh.packedSplats?.numSplats && !mesh.splats?.getNumSplats?.()) throw new Error('empty splat');
    if (scanLoad !== request) return false;
    if (!spark) { spark = new SparkRenderer({ renderer }); scene.add(spark); }
    spark.visible = roomMode === 'scan';
    if (splat) { scanRoot.remove(splat); splat.dispose?.(); }
    splat = mesh;
    scanRoot.add(splat);
    pruned = []; pruneStep = -1;
    applyAlignment();
    pruneLarge();
    log(`スプラット読込: ${source instanceof File ? source.name : source}（${(mesh.packedSplats?.numSplats ?? mesh.splats.getNumSplats()).toLocaleString()} 点）`);
    return true;
  } finally {
    clearTimeout(timeoutId);
    // A timed-out mesh may still finish decoding. Only successfully selected meshes reach the scene.
    if (mesh && mesh !== splat) mesh.initialized.then(() => mesh.dispose?.(), () => mesh.dispose?.());
  }
}
// `?solid`: the stylised-real venue model (style round) stands in for the hologram's lines.
let venue = null, composer = null, voteLights = null, monitor = null;
function drawRoom() {
  if (venue?.visible) composer.render(); else renderer.render(scene, camera);
}
// `?survey` (R3): the HAL223 pads follow the real A/B stations, and the opening holds at the guest's view (Space plays).
const surveyParam = params.get('survey');
const liveStations = surveyParam !== null && params.has('solid');
const surveyUrl = () => /^wss?:\/\//.test(surveyParam) ? surveyParam : `ws://${location.hostname}:8787/ws`;
async function prepareVenueRoom() {
  venue = await loadVenueRoom(renderer);
  if (liveStations) connectStations(venue.userData.hal223, surveyUrl());
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .3, .3, 1.6);
  // Add the glow to colour only, so the open exit pane stays transparent to the city iframe.
  Object.assign(bloom.blendMaterial, {
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
  composer.addPass(bloom);
  // The booth monitor (venueRoom.js monitorFeed): a loop of the 2027 city; `&monitor=live` mirrors the big screen,
  // `&monitor=still` keeps the 2027 picture.
  const output = new OutputPass(), draw = output.render.bind(output);
  monitor = monitorFeed(renderer, venue.userData.monitor, params.get('monitor') ?? 'city');
  output.render = (r, write, read, ...rest) => { monitor.copy(read.texture); draw(r, write, read, ...rest); };
  composer.addPass(output);
  addEventListener('resize', () => composer.setSize(innerWidth, innerHeight));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  scene.environment = venue.userData.environment;
  scene.environmentIntensity = .35;
  scene.add(venue);
  voteLights = buildVoteLights(scene);
  if (timeJump) venue.userData.hal223.carry(TJ_LIGHTS);
  showRoomLayer(roomMode);
}
function showRoomLayer(layer) {
  if (holo) holo.visible = layer === 'holo' && !venue;
  if (venue) venue.visible = layer === 'holo';
  if (spark) spark.visible = layer === 'scan';
  windowInv.visible = layer === 'scan';
}
function prepareHoloRoom() {
  if (holo) return;
  holo = buildHoloRoom(holoCfg);
  holoBackdrop = buildHoloBackdrop();
  scene.add(holo, holoBackdrop);
}
function showRoom(next) {
  roomMode = next;
  cfg = next === 'holo' ? holoCfg : scanCfg;
  if (next === 'holo') prepareHoloRoom();
  showRoomLayer(next);
  roomToggle.setAttribute('aria-pressed', String(next === 'holo'));
  roomToggle.dataset.room = next;
  if (next === 'holo') document.body.classList.remove('marking');
  showStatus();
  applyAlignment();
  buildPanel();
  if (next === 'holo') prepareHoloCity();
}

// ── Timeline: a pure function of t ───────────────────────────────────────────
const _fwd = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const GLIDE_END_SPEED = 1.6;
// Glide curve in window-local metres (y = 0 plane): start (side, dist) → `path.route` waypoints → a point on the window axis
// → the window centre → 2 m outside. Cached per alignment.
const routeCache = new WeakMap();
function route(p) {
  if (routeCache.has(p)) return routeCache.get(p);
  const V = (x, z) => new THREE.Vector3(x, 0, z), axis = Math.min(1.6, p.dist * .35);
  const way = (p.route ?? []).filter(([, z]) => z > axis + .3).map(([x, z]) => V(x, z));
  const pts = [V(p.side, p.dist), ...way, V(0, axis), V(0, 0), V(0, -2)];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), length = curve.getLength();
  // Arc length to the window centre (the second-to-last control point): sample densely and take the closest.
  const n = 400; let best = 0, bd = Infinity;
  for (let i = 0; i <= n; i++) { const q = curve.getPointAt(i / n), d = Math.hypot(q.x, q.z); if (d < bd) { bd = d; best = i / n; } }
  const result = { curve, length, toWindow: best * length, end: curve.getPointAt(1) };
  routeCache.set(p, result);
  return result;
}
/** Room-local camera pose and layer mix at time t (seconds, 0–duration()). */
export function roomShot(t, p = cfg.path) {
  if (isHoloPath(p)) return take ? take.room(t) : holoRoomShot(t, holoWindow.atFuji, timeJump ? -1 : 1);
  // 0–1.2 s: the guest's own view of the booth. 1.2–3.2 s: turn round to the window while climbing to fly height.
  // 2.6–7 s: one glide that reaches the glass at 7 s whatever the room size, still moving (Hermite: starts at rest, ends at
  // GLIDE_END_SPEED × average speed), lining up with the window centre on the last stretch, then carries on at that speed.
  // The glass (and everything beyond the wall) dissolves during the glide, so the camera passes the frame with the room opaque.
  // The glide follows `route` (a smooth curve start → marked waypoints → on the window axis → through the window), measured
  // by arc length; after the turn the camera looks along the curve a little ahead.
  const turn = easeInOut((t - 1.2) / 2), climb = easeInOut((t - 1.6) / 2.2), x = (t - 2.6) / 4.4, v = GLIDE_END_SPEED;
  const g = x <= 0 ? 0 : x < 1 ? (v - 2) * x ** 3 + (3 - v) * x ** 2 : 1 + v * (x - 1);
  const R = route(p), sAt = g * R.toWindow, at = s => s <= R.length ? R.curve.getPointAt(s / R.length) : R.end.clone().add(new THREE.Vector3(0, 0, R.length - s));
  const flat = at(sAt), ahead = at(sAt + .9).sub(flat), rem = R.toWindow - sAt;
  const approach = 1 - smooth(.3, 2.2, rem), z = flat.z;
  const pos = new THREE.Vector3(flat.x, THREE.MathUtils.lerp(THREE.MathUtils.lerp(p.eye, p.fly, climb), 0, approach), z);
  const look0 = deg(p.look), along = Math.atan2(-ahead.x, -ahead.z);
  let dy = Math.atan2(Math.sin(along - look0), Math.cos(along - look0));
  if (Math.abs(dy) > deg(170) && Math.sign(dy) !== Math.sign(-look0 || 1)) dy -= Math.sign(dy) * 2 * Math.PI; // turn the way `look` implies
  const yaw = look0 + dy * turn, pitch = deg(p.pitch) * (1 - turn);
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  const fly = scanCfg.city.fly;
  return { pos, dir, hole: smooth(.3, .85, x), roomAlpha: 1 - smooth(.5, 1.2, -z), toHero: easeInOut((t - 7.3) / (fly - .3)), turn: easeInOut((t - 7.7) / 2.4) };
}
const yawPitch = d => [Math.atan2(d.x, d.z), Math.asin(THREE.MathUtils.clamp(d.y, -1, 1))];
/** City pose for t: the room pose mapped through the window, blended into hero after the window. */
export function cityShot(t, path = cfg.path) {
  const s = roomShot(t, path), c = configFor(path);
  const { matrix: windowToCity, atFuji } = frameFor(path);
  const hologram = isHoloPath(path);
  if (hologram && t >= CROSS_WINDOW) {
    const flight = holoCityFlight(t, { windowToCity, city: c, heroPos: HERO_POS, heroAim: HERO_AIM, roomFov: path.fov, atFuji });
    return { ...s, local: s.pos, ...flight };
  }

  // The scan keeps its existing forward offset. The measured hologram bay uses the same eye on both layers.
  const start = new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z - (hologram && atFuji ? 0 : c.clear)).applyMatrix4(windowToCity);
  if (hologram) {
    const aim = start.clone().addScaledVector(s.dir.clone().transformDirection(windowToCity), 40);
    return { ...s, local: s.pos, pos: start, aim, fov: path.fov };
  }

  const k = s.toHero;
  const bend = new THREE.Vector3(0, c.rise, -c.out).applyMatrix4(windowToCity);
  const pos = start.clone().multiplyScalar((1 - k) ** 2).addScaledVector(bend, 2 * k * (1 - k)).addScaledVector(HERO_POS, k * k);
  // Heading by yaw/pitch, so turning back to face the building (often 150°+) goes round the chosen side, never through a flip.
  // Turn back early to look at the building we came out of (the hero aim), then keep it framed while pulling back to hero.
  const [y0, p0] = yawPitch(s.dir.clone().transformDirection(windowToCity)), [y1, p1] = yawPitch(HERO_AIM.clone().sub(pos).normalize());
  let dy = Math.atan2(Math.sin(y1 - y0), Math.cos(y1 - y0));
  if (Math.abs(dy) > deg(150) && Math.sign(dy) !== Math.sign(c.turn)) dy -= Math.sign(dy) * 2 * Math.PI;
  const yaw = y0 + dy * s.turn, pitch = THREE.MathUtils.lerp(p0, p1, s.turn);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const aim = pos.clone().addScaledVector(dir, THREE.MathUtils.lerp(40, HERO_DIST, k));
  if (s.toHero >= 1) { pos.copy(HERO_POS); aim.copy(HERO_AIM); }
  return { ...s, local: s.pos, pos, aim, fov: THREE.MathUtils.lerp(path.fov, 42, k) };
}

let city = null, flightPath = null, transition = null, rendered = null;
let holoExterior, holoExteriorReady, setHoloPortal, holoPortalReady, flightFx, flightFxReady;
function prepareHoloCity() {
  if (!holoWindow.atFuji) return;
  if (city?.cityOpeningExterior) {
    holoExteriorReady ??= city.cityOpeningExterior()
      .then(exterior => { holoExterior = exterior; })
      .catch(error => console.warn('[opening] Exterior props unavailable:', error));
  }
  // The big screen's fly-out effects (air taxi, drone swarm, speed lines) live in the city's scene too.
  if (screenLive && city?.cityOpeningFlightFx) {
    flightFxReady ??= city.cityOpeningFlightFx()
      .then(fx => { flightFx = fx; })
      .catch(error => console.warn('[opening] Flight effects unavailable:', error));
  }
  if (city?.cityOpeningPortal) {
    holoPortalReady ??= city.cityOpeningPortal({
      windowToCity: holoWindow.matrix.elements, bounds: FUJI_EXIT.bounds, solid: params.has('solid'),
      // The big screen hands its lights to the city's own vote journey at the glass (voteLights.js JOURNEY_AT).
      // The time jump's ride never looks back: there the frame only flashed white beside the camera at the glass (rex 2026-12-19).
      exitFrame: params.has('solid') && !timeJump, voteLights: params.has('solid') && !screenLive,
    }).then(setActive => { setHoloPortal = setActive; })
      .catch(error => console.warn('[opening] Window portal unavailable:', error));
  }
  return Promise.all([holoExteriorReady, holoPortalReady]);
}
const lookRotation = new THREE.Matrix4(), eye = new THREE.Vector3();
function blendDirection(from, to, weight) {
  const orient = dir => new THREE.Quaternion().setFromRotationMatrix(lookRotation.lookAt(eye, dir, _up));
  return new THREE.Vector3(0, 0, -1).applyQuaternion(orient(from).slerp(orient(to), weight));
}
function renderAt(t) {
  const path = t < CROSS_WINDOW ? cfg.path : flightPath ?? cfg.path;
  const s = cityShot(t, path);
  if (transition) {
    const k = smooth(transition.start, transition.end, performance.now());
    const { pose } = transition;
    s.dir = blendDirection(pose.dir, s.dir, k);
    const aimDir = blendDirection(pose.aim.clone().sub(pose.pos), s.aim.clone().sub(s.pos), k);
    const aimDistance = s.aim.distanceTo(s.pos);
    s.pos.lerp(pose.pos, 1 - k);
    s.aim.copy(s.pos).addScaledVector(aimDir, aimDistance);
    s.local.lerp(pose.local, 1 - k);
    s.fov = THREE.MathUtils.lerp(pose.fov, s.fov, k);
    if (k === 1) transition = null;
  }
  drawShot(s, t, isHoloPath(path) ? 'holo' : 'scan');
  cityUi(smooth(duration() - 1.4, duration(), t));
}
/** Window-local metres: beyond this the camera is out in the city even behind the pane's plane (the venue is ≈ 12 m deep). */
const ROOM_REACH = 40;
/** Seconds before the arrival crosses the glass over which the room canvas dissolves in. */
const ENTER_FADE = .3;
// Both layers for one pose. `roomTime` drives the room; `reveal` replaces its sweep during the arrival.
function drawShot(s, t, layer, { roomTime = t, reveal = null, near, outside = 0 } = {}) {
  rendered = { t, pose: s };
  canvas.dataset.time = t.toFixed(3);
  camera.fov = s.fov;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const atRealWindow = layer === 'holo' && holoWindow.atFuji;
  camera.up.copy(s.up ?? _up);
  if (atRealWindow) {
    camera.position.copy(s.pos).applyMatrix4(holoWindow.inverse);
    camera.lookAt(_fwd.copy(s.aim).applyMatrix4(holoWindow.inverse));
  } else {
    camera.position.copy(s.local);
    camera.lookAt(_fwd.copy(camera.position).add(s.dir));
  }
  showRoomLayer(layer);
  updateRoom(roomTime, s.hole, layer, reveal);
  // Indoors the room canvas draws the vote lights; from the crossing on the city iframe does (holoPortal.ts).
  voteLights?.update(roomTime, camera, layer === 'holo' && !reveal && roomTime < CROSS_WINDOW, flightLights ?? TJ_LIGHTS);

  // Inside = behind the pane's plane and near it: a fly-out to a lot east of Fuji crosses that plane far outside the room.
  const inRoom = camera.position.z > 0 && camera.position.length() < ROOM_REACH;
  // `outside`: the room canvas's opacity while the camera is still outside the glass (the arrival's dissolve).
  const roomAlpha = atRealWindow ? (inRoom ? 1 : outside) : s.roomAlpha;
  canvas.style.opacity = String(roomAlpha);
  if (holoBackdrop) {
    holoBackdrop.visible = layer === 'holo' && inRoom;
    if (holoBackdrop.visible) {
      camera.updateMatrixWorld();
      holoBackdrop.material.uniforms.rays.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    }
  }
  placeBackdrop(s, layer);
  if (roomAlpha > 0) drawRoom();
  setHoloPortal?.(atRealWindow, roomTime, reveal);
  if (atRealWindow && !reveal && t >= CROSS_WINDOW) holoExterior?.update(t, holoWindow.matrix.elements);
  else holoExterior?.hide();
  near ??= atRealWindow ? THREE.MathUtils.lerp(.02, 2, smooth(7.45, 7.95, t)) : 2;
  city?.cityPose?.(s.pos.toArray(), s.aim.toArray(), s.fov, near, s.up?.toArray());
}
function renderPlayback(t) {
  if (timeJump && holoWindow.atFuji) { timeJumpFrame(t); return; }
  if (!arrivalPreview) { renderAt(t); return; }
  // Without the measured Fuji pane there is no route in: hold the R5 eye-level pose.
  if (!holoWindow.atFuji) { renderAt(ARRIVAL_ROOM_TIME); canvas.dataset.time = t.toFixed(3); return; }

  arrivalFrame(t);
}
function arrivalFrame(t) {
  const frame = { windowToCity: holoWindow.matrix, cityToWindow: holoWindow.inverse, heroPos: HERO_POS, heroAim: HERO_AIM };
  const { shot: s, clock } = take ? take.arrival(t, frame) : { shot: holoArrivalShot(t, frame), clock: t };
  // Keep depth precision for the wide shot; open the near plane only as the camera reaches the wall.
  const near = THREE.MathUtils.clamp(Math.abs(s.local.z) * .04, .02, 2);
  // The room canvas (its own tone mapping and bloom) dissolves in over the city's copy of the venue while the pane still
  // fills the frame, instead of replacing it in one frame at the glass (rex 2026-12-02: the light jumped on entering).
  // Inside, the city has only Fuji's own interior, so the dissolve must finish before the crossing.
  const outside = smooth(ARRIVAL_CROSS - ENTER_FADE, ARRIVAL_CROSS, clock);
  // Live idle (opening/idleOrbit.js): the wide arc round the Fuji TV sphere, and on a guest's start its offset unwinding into the arrival.
  if (idle.offset) { applyOffset(s.pos, s.aim, idle.offset, IDLE_PIVOT); s.fov = zoomedFov(s.fov, idle.offset); }
  idle.pose = { y: s.pos.y, fov: s.fov };
  drawShot(s, t, 'holo', { roomTime: ARRIVAL_ROOM_TIME, reveal: holoArrivalReveal(clock), near, outside });
  cityUi(1 - smooth(.15, .45, t));
}

// ── Time jump (`?timejump`) ──────────────────────────────────────────────────
/** The guest's answers (`answers=Q01A,Q05B,…`, four of the nine) and the city's `jump` list: the rest of the nine on option A. */
function timeJumpAnswers() {
  return Object.fromEntries((params.get('answers') ?? 'Q01A,Q05B,Q07C,Q09A').split(',').map(item => item.trim().toUpperCase())
    .filter(item => /^Q0[1-9][ABC]$/.test(item)).map(item => [item.slice(0, 3), item[3]]));
}
function timeJumpJumps() {
  const answers = timeJumpAnswers();
  return Array.from({ length: 9 }, (_, i) => `Q0${i + 1}`).map(q => `${q}:${answers[q] ?? 'A'}`).join(',');
}
/** Seconds on the sample's clock: 2027 hero, the arrival, the venue while the guest answers (`answer=` s), the fly-out from the
 *  R5 room pose (ARRIVAL_ROOM_TIME) to hero, then a hold on 2127 hero. */
/** Part (d)'s 4D ride, seconds (src/timeJumpRide.ts RIDE). */
const RIDE = RIDE_S + (take?.extra ?? 0);
// 答一題，大屏即刻起一座樓 (rex 2026-12-10; opening/answerBuild.js): in the sample each of the four picks cuts to its 2027 lot, where the
// building is printed as a hologram, and back. `&picks=3,8.5,14,19.5` (seconds after landing in HAL223); `&nobuild` keeps the old hold.
// Live (`?screen&timejump`), the iPad sends each pick (`answer-pick`, survey/src/shared/timeJump.ts) and the cut follows it at once.
const answerBuild = timeJump && !params.has('nobuild');
const answerPicks = (params.get('picks')?.split(',').map(Number).filter(Number.isFinite) ?? SAMPLE_PICKS).slice(0, 4);
const TJ = (() => {
  const pre = 2, arrive = pre, inVenue = arrive + (take?.land ?? ARRIVAL_LAND), exit = inVenue + (answerBuild && !timeJumpLive ? answeringFor(answerPicks) : Number(params.get('answer') ?? 6));
  // Through the glass the 4D ride (part d, RIDE s) takes over from the room's route and ends on hero; the wave leaves Fuji with it.
  const cross = exit + CROSS_WINDOW - ARRIVAL_ROOM_TIME, hero = cross + RIDE;
  return { pre, arrive, inVenue, exit, cross, hero, entry: take?.entry ?? ARRIVAL_CROSS, elapsed: take?.elapsed, waveDelay: take?.waveDelay, train: take && trainMotion(take) };
})();
/** Wave radius (m) at sample time t: nothing before the glass, then out of Fuji with the ride (src/timeJumpWave.ts). */
const rideWave = e => waveAt(take ? take.waveBeat(e) : e);
const waveRadius = t => rideWave(t - TJ.cross);
/** Seconds before the crossing over which the 2027 window's glass fades: passing through it whole, its reflection left the sky in one
 *  frame, grey-blue to black at night (rex 2026-12-19). Whole again outside, where the ride no longer sees it. */
const GLASS_FADE = [.8, .1];
const exitGlass = t => t < TJ.cross ? 1 - smooth(TJ.cross - GLASS_FADE[0], TJ.cross - GLASS_FADE[1], t) : 1;
let sampleHour = null;
function timeJumpFrame(t) {
  const { fly: e, wave } = endingClock(t);
  const radius = e >= 0 ? endingRadius(wave) : waveRadius(t);
  // rex 2026-12-05: one continuous world through the glass. 2027 keeps its own colour before and after the window (no grey, no white
  // flash); the wave's front and a passing lift just behind it (src/timeJumpGrade.ts) carry the change, then 2127 settles to normal.
  const lift = params.has('nofilter') || e >= 0 ? 0 : 1;
  city?.cityTimeJump?.(radius, lift);
  city?.cityExitGlass?.(exitGlass(t));
  cityFrame.style.filter = '';
  // rex 2026-12-12 (WP2): no year at the top left, in idle or in the ending; the idle status bar says 記録 2027.
  padFrame(t);
  if (params.has('capture')) monitor?.seek(t);
  // The ending's light loop in the sample (live: renderTimeJumpLive), unless `&hour=` or staff hold it.
  if (!timeJumpLive && !params.has('hour')) { const h = journeyHour(t); if (h !== sampleHour) { sampleHour = h; city?.cityHour?.(h); } }
  const onLot = answerBuild && answerFrame(t);
  if (onLot) { /* a lot is on screen: answerFrame posed the city */ }
  else if (t < TJ.inVenue) arrivalFrame(Math.max(0, t - TJ.arrive));
  else if (t < TJ.exit) arrivalFrame(take?.land ?? ARRIVAL_LAND);
  else if (t < TJ.cross) renderAt(ARRIVAL_ROOM_TIME + t - TJ.exit);
  else if (t < TJ.hero) rideFrame(t - TJ.cross);
  else tourFrame(t);
  if (t < TJ.cross || t >= TJ.hero) { city?.cityTimeJumpRide?.(null); rideFx.style.opacity = '0'; }
  tourOverlay(t);
  endingFrame(t);
  guestFrame(t);
  soundFrame(t, onLot);
  // The city's HUD still tells the resident story of the rotation version (「あなたも、この街の住民です」): it stays off in the sample
  // until the new copy (P5).
  cityUi(0);
}

// 答一題，大屏即刻起一座樓: the guest's answers in pick order (timeJumpAnswers keeps the URL's order), each one's hologram on its 2027
// lot from its cut until the ride is over (the wave turns each into its building as it passes), and the lot shot while one prints.
const answerCuts = cutsOf(answerPicks);
const answerFlash = Object.assign(document.createElement('div'), { id: 'answerFlash' });
const answerLabel = Object.assign(document.createElement('div'), { id: 'answerLabel' });
if (answerBuild) document.body.append(answerFlash, answerLabel);
const answerIds = () => Object.entries(timeJumpAnswers()).slice(0, 4).map(([q, o]) => q + o);
// Sound (rex 2026-12-11, opening/screenSound.js): each answer's note (its question, option and pick order), heard as its hologram
// prints and again on the tour; `?mute` starts silent, the staff console's 音 switch and sliders set the mix.
const screenSound = timeJump ? createScreenSound(params, TJ.entry) : null;
const soundNotes = new Map();
function soundFrame(t, onLot) {
  if (!screenSound || !['play', 'tjlive', 'seek'].includes(mode)) return;
  const picks = timeJumpLive ? livePicks.list.map((p, i) => p && { id: p.id, i }).filter(Boolean) : answerIds().map((id, i) => ({ id, i }));
  const notes = picks.map(({ id, i }) => { const f = screenSound.noteOf(id.slice(0, 3), id[3], i); soundNotes.set(id, f); return f; });
  const stopNotes = tour.stops.map((s, i) => soundNotes.get(s.question + s.option) ?? screenSound.noteOf(s.question, s.option, i));
  const src = answerBuild ? answerSource(t) : null;
  // The wave covers the camera: the city around the camera is 2127 (the ride's wave out, the ending's wave back).
  let in2127 = t >= TJ.cross + waveCover();
  if (take && t >= TJ.cross && t < TJ.hero) {
    const [x, , z] = take.pose(t - TJ.cross).position;
    in2127 = waveRadius(t) > Math.hypot(x - WAVE_ORIGIN.x, z - WAVE_ORIGIN.z);
  }
  if (in2127 && t >= tourPlan().back) {
    const cam = journeyCamera(t).pos;
    in2127 = endingRadius(endingClock(t).wave) > Math.hypot(cam.x - WAVE_ORIGIN.x, cam.z - WAVE_ORIGIN.z);
  }
  screenSound.frame({ t, live: timeJumpLive, onLot, in2127,
    answers: src && { cuts: src.cuts, notes, v: src.v, ids: src.ids },
    journey: { TJ, plan: tour.stops.length ? tourPlan() : null, ending: ENDING, cardS: CARD_S, landing, notes: stopNotes, landPan, ids: tour.stops.map(s => s.question + s.option) } });
}
/** A pillar's screen side as it rises (the sound's land cue), from the camera at that moment; memoised per tour. */
const landPans = new Map();
function landPan(i) {
  const stop = tour.stops[i];
  if (!stop) return undefined;
  const key = `${stop.question}${stop.option}|${i}`;
  if (!landPans.has(key)) {
    const cam = journeyCamera(TJ.cross + landing(i) + PILLAR_UP);
    landPans.set(key, panOf({ position: cam.pos.toArray(), target: cam.aim.toArray(), fov: cam.fov }, { x: stop.aim.x, y: 60, z: stop.aim.z }));
  }
  return landPans.get(key);
}
const answerCamera = new THREE.PerspectiveCamera(50, 16 / 9, 2, 20000);
/** The lot shot: the tour stop's side and height, pulled back until the hologram's top and foot rings sit inside the frame (room
 *  for the year above and the line below), pushing in a little while it prints. */
const answerRing = (site, y) => Array.from({ length: 8 }, (_, i) => new THREE.Vector3(site.centre[0] + site.radius * Math.cos(i * Math.PI / 4), y, site.centre[2] + site.radius * Math.sin(i * Math.PI / 4)));
function answerAim(pos, aim, fov) {
  answerCamera.aspect = innerWidth / innerHeight; answerCamera.fov = fov; answerCamera.position.copy(pos); answerCamera.lookAt(aim);
  answerCamera.updateProjectionMatrix(); answerCamera.updateMatrixWorld();
}
function answerPose(stop, site, e) {
  const h = site.top - site.base, aim = new THREE.Vector3(site.centre[0], site.base + h * .5, site.centre[2]);
  const dir = printDirection(stop.pos.clone().sub(stop.aim), site.id), fov = 50, rings = [...answerRing(site, site.top), ...answerRing(site, site.base)];
  let far = Math.max(stop.pos.distanceTo(stop.aim) * 1.2, h * .6);
  for (let i = 0; i < 40; i++) {
    answerAim(aim.clone().addScaledVector(dir, far), aim, fov);
    if (rings.every(q => { const p = q.clone().project(answerCamera); return p.z < 1 && Math.abs(p.x) < .8 && p.y < .62 && p.y > -.62; })) break;
    far *= 1.08;
  }
  far *= 1.05 - .05 * smooth(0, LOT, e);
  return { pos: aim.clone().addScaledVector(dir, far), aim, fov };
}
/** The answers to print and when: the sample's from its URL on the sample clock; live, the guest's picks as the iPad sends them
 *  (`answer-pick`), on the wall clock. `answering`: the venue holds (a lot may take the screen); `shown`: the holograms stand. */
function answerSource(t) {
  if (!timeJumpLive) {
    const ids = answerIds(), stopOf = id => tour.stops.find(s => s.question + s.option === id);
    return { ids, cuts: answerCuts, v: t - TJ.inVenue, answering: t >= TJ.inVenue && t < TJ.exit, shown: t < TJ.hero, stopOf,
      color: id => { const i = tour.stops.indexOf(stopOf(id)); return i >= 0 ? ORB_COLORS[i] : undefined; } };
  }
  const picks = livePicks.list.filter(Boolean), ids = picks.map(p => p.id);
  // The tour's colours: stop i of the server's tour order (the journey's own once it starts) takes ORB_COLORS[i].
  const order = tourOrder(Object.fromEntries(picks.map(p => [p.id.slice(0, 3), p.id[3]]))).map(s => s.questionId + s.optionId);
  return { ids, cuts: picks.map(p => p.cut), v: (liveClock ?? performance.now()) / 1000, answering: live.stage === 'venue',
    shown: live.stage === 'venue' || live.stage === 'fly-in' || live.stage === 'journey' && t < TJ.hero,
    stopOf: id => livePicks.stops.get(id), color: id => order.includes(id) ? ORB_COLORS[order.indexOf(id)] : undefined };
}
/** The booth's iPad live (rex 2026-12-12, venueRoom.js padScreen): the page the guest's iPad shows, from the same picks as the
 *  holograms. A hover mirrors the current question and orange card without printing. A pick flashes gold until the cut. */
function padFrame(t) {
  const pad = venue?.userData.hal223;
  if (!pad || !answerBuild) return;
  const { ids, cuts, v } = answerSource(t);
  const before = timeJumpLive ? live.stage === 'city' : t < TJ.arrive;
  if (before) { pad.page({ kind: 'scan' }); return; }
  const done = cuts.filter(cut => v >= cut).length;
  const id = ids[done], picked = id && v >= cuts[done] - PICK_FLASH ? 'ABC'.indexOf(id[3]) : -1;
  // A guest can revisit a card even after all four answers. Confirmation always wins over a preview.
  const preview = timeJumpLive && live.stage === 'venue' && picked < 0 ? livePicks.preview : null;
  if (preview && (preview.index === done || preview.hover >= 0)) { pad.page(preview); return; }
  if (done >= 4) { pad.page({ kind: 'sent' }); return; }
  const question = id && rotationSet.questions.find(q => q.id === id.slice(0, 3));
  pad.page({ kind: 'question', index: done, text: question?.text ?? '', options: question?.options.map(o => o.label) ?? [], pick: picked,
    gold: picked >= 0 ? 1 - smooth(cuts[done] - PICK_FLASH, cuts[done], v) * .5 : 0 });
}
/** Draws the holograms for time t and, while a lot is on screen, its shot. Returns true when it drew the lot. */
function answerFrame(t) {
  const { ids, cuts, v, answering, shown, stopOf, color } = answerSource(t);
  // Shown from each cut until the ride lands on 2127 hero (by then the wave has passed every lot); hidden again for the ending.
  city?.cityAnswerHolos?.(ids.map((id, i) => ({ id, print: shown && v >= cuts[i] ? printAt(v - cuts[i]) : 0, level: shown && v >= cuts[i] ? 1 : 0, color: color(id) })));
  const since = answering ? sinceCut(v, cuts) : Infinity;
  answerFlash.style.opacity = since < .5 ? (Math.exp(-since / .12)).toFixed(3) : '0';
  answerFlash.style.setProperty('--y', `${(smooth(0, .22, since) * 100).toFixed(1)}%`);
  const on = answering ? lotAt(v, cuts) : null;
  const id = on && ids[on.index], stop = id && stopOf(id), site = id && city?.cityAnswerHoloSite?.(id);
  if (!on || !stop || !site) { answerLabel.style.opacity = '0'; return false; }
  const pose = answerPose(stop, site, on.e);
  setHoloPortal?.(false); holoExterior?.hide();
  canvas.style.opacity = '0';
  rendered = { t, pose };
  city?.cityPose?.(pose.pos.toArray(), pose.aim.toArray(), pose.fov, 2);
  // One short line under the building: its number and the guest's own option.
  // Below the lowest point of the hologram's foot ring, so it never lies across the building.
  answerAim(pose.pos, pose.aim, pose.fov);
  const foot = answerRing(site, site.base).map(q => q.project(answerCamera)), low = Math.min(...foot.map(q => q.y));
  const p = new THREE.Vector3(site.centre[0], site.base, site.centre[2]).project(answerCamera);
  const y = Math.min(.88, Math.max(.2, (1 - low) / 2 + .02));
  if (answerLabel.dataset.id !== id) { answerLabel.dataset.id = id; answerLabel.innerHTML = `<span>${on.index + 1}／4</span>${stop.label}`; }
  answerLabel.style.transform = `translate(${((p.x + 1) / 2 * innerWidth).toFixed(1)}px, ${(y * innerHeight).toFixed(1)}px) translate(-50%, 0)`;
  answerLabel.style.opacity = String(smooth(.9, 1.4, on.e) * (1 - smooth(LOT - .25, LOT, on.e)));
  return true;
}

// Guest character (rex 2026-12-07; src/guestJourney.ts): the guest as a resident who flies with the camera, faces us at the first building
// and stays at the fourth. Optional: `guest.on` (survey/src/shared/showTuning.ts, here `&tune=guest.on:0`) off, a figure that did not load or any
// error leaves the journey exactly as it is without it. `&look=2f80ed,long,brown,glasses,mask,cap:e8b21f` and `&guestStyle=toy`: the sample's cues and review look.
readTuning(params.get('tune'));
const guest = { loaded: false, on: false };
const sampleLook = () => {
  const words = params.get('look')?.split(',') ?? [];
  const [topMode, accent] = (params.get('palette') ?? '').split(',');
  return readLook({ topMode, accent: accent && `#${accent}`, top: words[0] && `#${words[0]}`, hair: words[1], tone: words[2], glasses: words.includes('glasses'), mask: words.includes('mask'), cap: words.find(w => w.startsWith('cap:'))?.replace('cap:', '#') });
};
async function loadGuest() {
  if (!tuned('guest.on')) return;
  guest.asked = true;
  guest.on = guest.loaded = await city?.cityGuestLoad?.() ?? false;
  const style = params.get('guestStyle');
  city?.cityGuestLook?.(null, { build: GUEST_STYLES.build.includes(style) ? style : GUEST_STYLES.build[0] });
}
/** The staff console's values, live (survey/src/shared/console.ts). A page opened with `&tune=guest.on:0` loads the figure when it is first switched on. */
function onTuning(values) {
  applyTuning(values);
  if (tuned('guest.on') && !guest.asked) void loadGuest().then(() => { guest.on = false; });
}
/** The camera the figure flies with, at any time of the journey. */
function journeyCamera(t) {
  if (t >= TJ.hero) return tourPose(t);
  const { position, target, fov } = (take?.pose ?? ridePose)(Math.max(0, t - TJ.cross));
  return { pos: new THREE.Vector3(...position), aim: new THREE.Vector3(...target), fov };
}
function guestFrame(t) {
  if (!guest.loaded) return;
  const plan = tourPlan(), was = guest.on;
  // The switch may not cut the first stop's camera move in two: it waits until that stop is behind.
  if (t < plan.start || t > plan.stops[0].leave + 3) guest.on = !!tuned('guest.on');
  if (!guest.on && !was) return;
  let frame = null;
  // Retain the guest's choreography on the traffic clock and the camera on elapsed time.
  const cross = take && t >= TJ.cross ? t < TJ.hero ? t - take.rideBeat(t - TJ.cross) : TJ.cross + take.extra : TJ.cross;
  try { frame = guest.on ? guestAt(t, cross, plan, tour.stops, journeyCamera) : null; } catch (error) { console.warn('guest character: off.', error); guest.loaded = guest.on = false; }
  // It belongs to 2127: the returning wave takes it as it passes.
  if (frame && t >= plan.back && Math.hypot(frame.position[0] - WAVE_ORIGIN.x, frame.position[2] - WAVE_ORIGIN.z) > endingRadius(endingClock(t).wave)) frame = null;
  if (city?.cityGuest?.(frame) === false) guest.loaded = guest.on = false;
}

// Part (d), the 4D ride (src/timeJumpRide.ts): the city poses the camera, its train and its airship for ride time e; the page adds
// speed lines (rex 2026-12-06: no dark edges, no shake).
let rideLights = null;
const rideFx = Object.assign(document.createElement('div'), { id: 'rideFx' });
rideFx.innerHTML = '<div class="lines"></div>';
if (timeJump) document.body.append(rideFx);
function rideFrame(e) {
  const beat = take ? take.rideBeat(e) : e;
  const original = city?.cityTimeJumpRide?.(beat);
  const pose = take ? take.pose(e) : original;
  if (!pose) return;
  setHoloPortal?.(false); holoExterior?.hide();
  rendered = { t: e, pose: { pos: new THREE.Vector3(...pose.position), aim: new THREE.Vector3(...pose.target), fov: pose.fov, up: pose.up } };
  city?.cityPose?.(pose.position, pose.target, pose.fov, 2, pose.up);
  // The room canvas carries the vote lights and their trails on over the city, unchanged (opening/rideLights.js).
  canvas.style.opacity = tour.orbs ? '1' : '0';
  if (tour.orbs) (rideLights ??= createRideLights(renderer)).draw(beat, pose, tour.orbs, holoWindow.inverse, TJ_LIGHTS, e);
  rideFx.style.opacity = '1';
  rideFx.firstChild.style.opacity = String(pose.speed * .55);
  rideFx.firstChild.style.transform = `rotate(${(e * 97 % 360).toFixed(1)}deg)`;
}

// Part (b), the tour: the guest's four buildings lit as pillars on 2127 hero, then one close-up each, in screen order left to right.
// Each stop flies in for TOUR_FLY_S s and stays `dwell` s (`&dwell=`, default the untouched stay; live: → moves on early, ← → hold to
// circle the building); the camera itself is opening/tourCamera.js, then the ending (part c) takes the camera back to hero. Untouched, 10 s per stop (rex 2026-12-11), idle moves on;
// the guest's hologram turns hold it up to 20 s (rex 2026-12-09, shared/timeJump.ts HOLD_S).
const ORBIT_SPEED = .35;
const tour = { stops: [], dwell: [], gate: NO_GATE, orbit: 0, live: -1, orbs: null };
const tourDwell = Math.min(DWELL_MAX_S, Number(params.get('dwell') ?? DWELL_MAX_S));
/** `&dwells=7,10,4.5,10`: each stop's stay, as a live journey's server log gives it (a recording of that guest's run). */
const sampleDwells = () => Array.from({ length: 4 }, (_, i) => Number(params.get('dwells')?.split(',')[i]) || tourDwell);
/** `&gate=2`: the guest closes the hand 2 s after the camera is back on hero (absent: the gate's longest untouched wait). */
const sampleGate = () => ({ release: params.has('gate') ? Math.max(0, Number(params.get('gate')) || 0) : null, hold: null });
/** The first guest's wave stood still for half a second (measured 2026-12-07): the cut's shaders compile, and textures upload, the first time
 *  a frame draws them. So the loading veil covers real frames of the whole journey's clock (fly-in, the way out of the room, the ride, hero
 *  with its pillars, the ending): the same pipeline, so the same programs (renderer.compile would build variants the composer never uses). */
async function warmJourney() {
  const drawn = () => new Promise(done => cityFrame.contentWindow.requestAnimationFrame(() => cityFrame.contentWindow.requestAnimationFrame(done)));
  const { release } = tourPlan(), from = performance.now(), every = (a, b, step) => Array.from({ length: Math.ceil((b - a) / step) }, (_, i) => a + i * step);
  const times = [...every(TJ.arrive, TJ.inVenue, .8), ...answerBuild ? answerCuts.map(cut => TJ.inVenue + cut + 1.5) : [], ...every(TJ.exit, TJ.cross, .4), TJ.cross - .1, TJ.cross - .02, ...every(TJ.cross + .1, TJ.hero, .5), TJ.hero + 1, ...every(release + .2, release + 3.2, .6)];
  // Each moment twice: every surface on its cut clone, then as the journey draws it (src/timeJump.ts `warm`).
  const both = async t => { for (const on of [true, false]) { city.cityTimeJumpWarm?.(on); renderPlayback(t); await drawn(); } };
  for (const t of times) { if (mode === 'skipped') return; await both(t); }
  // Live, a guest can bring in any of the 27 models: each option's nine on the ride and in their own close-ups, then the page's own set again.
  if (timeJumpLive || params.has('warm')) {
    const questions = Array.from({ length: 9 }, (_, i) => `Q0${i + 1}`), own = timeJumpAnswers(), set = option => Object.fromEntries(questions.map(q => [q, option ?? own[q] ?? 'A']));
    for (const option of ['A', 'B', 'C']) {
      city.cityRotationShown?.(set(option));
      await new Promise(done => setTimeout(done, 400));
      for (const t of every(TJ.cross + .1, TJ.hero, .5)) { if (mode === 'skipped') return; await both(t); }
      city.cityTimeJumpRide?.(null); city.cityTimeJump?.(WAVE_REACH, 0);
      for (const { position, target } of await city.cityTourStops?.(set(option)) ?? []) { city.cityPose(position, target, 58, 2); await drawn(); }
    }
    city.cityRotationShown?.(set());
  }
  city.cityGuestLook?.(sampleLook());
  performance.measure('warm-journey', { start: from });
}
async function prepareTour() {
  const stops = await city?.cityTourStops?.(timeJumpAnswers()) ?? [];
  const right = new THREE.Vector3().crossVectors(HERO_DIR, _up).normalize();
  tour.stops = stops.map(stop => ({ ...stop, pos: new THREE.Vector3(...stop.position), aim: new THREE.Vector3(...stop.target) }))
    .sort((a, b) => a.aim.clone().sub(HERO_POS).dot(right) - b.aim.clone().sub(HERO_POS).dot(right));
  tour.dwell = sampleDwells(); tour.gate = sampleGate();
  tour.orbs = orbSetup();
}
/** rex 2026-12-05: the room's four vote lights are the guest's four answers, one colour each, and fly on out of the glass to their
 *  lots (src/timeJumpOrbs.ts). Light i lands on stop ORB_STOP[i] and takes that stop's colour. */
const TJ_LIGHTS = timeJump ? { colors: ORB_STOP.map(stop => ORB_COLORS[stop]) } : undefined;
function orbSetup() {
  if (tour.stops.length < 4) return null;
  return {
    route: take,
    start: voteLightHandoff(CROSS_WINDOW, holoWindow.matrix, TJ_LIGHTS).map(light => light.pos.toArray()),
    lot: ORB_STOP.map(stop => tour.stops[stop].aim.toArray()), stop: [...ORB_STOP],
  };
}
/** Start and end times of the pillars, each stop's arrival and departure, the ending and the glide home: the server's journey clock
 *  (survey/src/shared/timeJump.ts journeyPlan) on the sample's, whose send is TJ.exit. */
function tourPlan() {
  const plan = journeyPlan(tour.dwell, [], tour.gate), at = s => TJ.exit + s + (take?.extra ?? 0);
  return { start: at(plan.start), stops: plan.stops.map(s => ({ arrive: at(s.arrive), leave: at(s.leave) })), back: at(plan.back), gate: at(plan.gate), release: at(plan.release), end: at(plan.end) };
}
const heroPose = () => ({ pos: HERO_POS.clone(), aim: HERO_AIM.clone() });
/** 2127 hero from the ride's landing on: the slow turn it lands in (src/timeJumpRide.ts heroDrift). */
const heroGlide = t => ({ pos: new THREE.Vector3(...heroDrift(Math.max(0, t - TJ.hero))), aim: HERO_AIM.clone() });
/** The ending's flight back to hero (the tour's own legs: opening/tourCamera.js): it rises first, crosses well above both (clear of the towers between stops) and comes down onto the
 *  next, the aim swinging over with it. A cubic Bézier whose two inner controls stand `lift` m over the higher end. */
function arcPose(from, to, k) {
  const e = k * k * k * (k * (k * 6 - 15) + 10), lift = THREE.MathUtils.clamp(from.pos.distanceTo(to.pos) * .5, 90, 220);
  const top = Math.max(from.pos.y, to.pos.y) + lift;
  const c1 = from.pos.clone().setY(top), c2 = to.pos.clone().setY(top);
  const pos = from.pos.clone().multiplyScalar((1 - e) ** 3).addScaledVector(c1, 3 * e * (1 - e) ** 2)
    .addScaledVector(c2, 3 * e * e * (1 - e)).addScaledVector(to.pos, e ** 3);
  const a = smooth(.05, .85, k), aim = from.aim.clone().lerp(to.aim, a);
  return { pos, aim };
}
// The guest's hologram (survey/src/shared/hologram.ts, switch `holo.on`): the camera follows the angle they give it on the iPad a moment
// later, stays where they let go, and comes back to the stop's own line on the leg out. `heard`: the iPad's last message (it repeats the
// angle every second); silence brings the camera back and the tour goes on. `openingTurn(stop, yaw°, pitch°, since)` sets it for a capture.
const holoTurn = { stop: -1, yaw: 0, pitch: 0, to: NO_TURN, since: undefined, heard: 0 };
const resetHolo = () => Object.assign(holoTurn, { stop: -1, yaw: 0, pitch: 0, to: NO_TURN, since: undefined });
window.openingTurn = (stop, yaw, pitch = 0, since) => Object.assign(holoTurn, { stop, yaw, pitch, to: { yaw, pitch }, since });
function onHoloTurn({ stop, yaw, pitch }, now) {
  if (!tuned('holo.on') || live.stage !== 'journey' || !tour.stops[stop] || ![yaw, pitch].every(Number.isFinite)) return;
  const t = liveTime(now), { arrive, leave } = tourPlan().stops[stop];
  if (t < arrive || t >= leave) return;
  if (holoTurn.stop !== stop) { resetHolo(); holoTurn.stop = stop; }
  // Once the gaze is on its way to the next building it goes on: turning back for a late touch would swing the picture twice.
  if (holoTurn.since === undefined && (yaw || pitch) && (tourPose(t).gone ?? 0) < .1) holoTurn.since = t;
  holoTurn.to = { yaw, pitch }; holoTurn.heard = now;
}
function holoFrame(t, dt, now) {
  const stop = tourPlan().stops[holoTurn.stop];
  if (!stop || t >= stop.leave) return;
  const lost = !tuned('holo.on') || now - holoTurn.heard > tuned('holo.lost') * 1000, to = lost ? NO_TURN : holoTurn.to;
  const k = 1 - Math.exp(-dt / Math.max(.001, lost ? tuned('holo.recentre') / 3 : tuned('holo.lag')));
  holoTurn.yaw += (to.yaw - holoTurn.yaw) * k; holoTurn.pitch += (to.pitch - holoTurn.pitch) * k;
}
function guestTurn(i, time) {
  const yaw = i === tour.live ? tour.orbit : 0;
  if (i !== holoTurn.stop) return { yaw, pitch: 0 };
  const { leave } = tourPlan().stops[i], k = THREE.MathUtils.DEG2RAD * (1 - THREE.MathUtils.smootherstep(time, leave, leave + tuned('holo.recentre')));
  return { yaw: yaw + holoTurn.yaw * k, pitch: holoTurn.pitch * k, since: holoTurn.since };
}
function tourPose(t) {
  const plan = tourPlan(), stops = tour.stops;
  if (!stops.length) return heroGlide(t);
  const pose = tourCamera(t, plan, stops, heroGlide, guestTurn);
  if (pose) return pose;
  // The ending stays on hero, where the next guest's fly-in starts: no glide home.
  const e = t - plan.back;
  if (e >= ENDING.fly) return panned(heroPose());
  const last = tourCamera(plan.back - 1e-4, plan, stops, heroGlide, guestTurn);
  return { ...arcPose(last, heroPose(), e / ENDING.fly), fov: THREE.MathUtils.lerp(last.fov, 42, smooth(0, 1, e / ENDING.fly)) };
}
function tourFrame(t) {
  panFrame(t);
  const { pos, aim, fov = 42 } = tourPose(t);
  canvas.style.opacity = '0'; setHoloPortal?.(false); holoExterior?.hide();
  rendered = { t, pose: { pos, aim } };
  city?.cityPose?.(pos.toArray(), aim.toArray(), fov, 2);
}

// Part (c), the ending 時の光、還る (rex 2026-12-06, option C of the ending review; replaces 水面倒影): after the fourth building the
// camera flies back to hero with the four pillars lit, the wave runs back into Fuji and the city returns to 2027 ring by ring, each
// pillar shrinking to a low light on its lot as the front passes it; two captions, the lights fade at the end.
// Seconds from leaving the last stop. The ending ends on hero, so the journey has no glide home (HOME_S 0).
const ENDING = { fly: GATE_FLY_S, marks: [2.8, 4.8], wave: 3, year: [2.6, 3.2], lines: [5.6, 6.5], out: [8.4, 9], end: ENDING_S };
/** The gate (rex 2026-12-10, survey/src/shared/timeJump.ts): back on hero the ending waits for the guest's grab. Two clocks on the ENDING
 *  scale: `fly` from leaving the last stop (the flight, the numbers and year coming in, the pillars lighting up), and `wave`, which
 *  stands at ENDING.fly while the gate is open and runs on from the release (the wave, the numbers going, the captions, the fade). */
function endingClock(t) {
  const plan = tourPlan(), fly = t - plan.back;
  return { fly, wave: t < plan.release ? Math.min(fly, ENDING.fly) : t - plan.release + ENDING.fly };
}
// The guest's palm at the gate swings the camera round Fuji on hero (opening/idleOrbit.js applyOffset), at most GATE_PAN_DEG each way;
// from the release it eases home, so the ending ends on hero where the next fly-in starts. `openingPan(x)` sets it for a capture.
// How far and how quickly: `gate.swing` and `gate.lag` on the staff console (showTuning.ts; 12° and .5 s until rex 2026-12-11).
const PAN_HOME = .9;
const pan = { to: 0, x: 0 };
const resetPan = () => Object.assign(pan, { to: 0, x: 0 });
window.openingPan = x => { pan.to = THREE.MathUtils.clamp(Number(x) || 0, -1, 1); };
let panAt = 0;
/** Eased on the journey clock (live it runs in real time; a capture's seeks step it frame by frame). */
function panFrame(t) {
  const dt = Math.min(.1, Math.max(0, t - panAt)); panAt = t;
  const plan = tourPlan(), open = t >= plan.back && t < plan.release, to = open ? pan.to : 0;
  pan.x += (to - pan.x) * (1 - Math.exp(-dt / (open ? tuned('gate.lag') : PAN_HOME)));
  if (t < plan.back || t >= plan.end) pan.x = pan.to = 0;
}
function panned(pose) {
  if (Math.abs(pan.x) > 1e-4) applyOffset(pose.pos, pose.aim, { yaw: deg(tuned('gate.swing')) * pan.x, scale: 1, lift: 0 }, HERO_AIM);
  return pose;
}
// Back on hero the big screen asks for the grab, the way the iPad does (the guest looks up here).
const gatePrompt = Object.assign(document.createElement('div'), { id: 'gatePrompt' });
// Two steps (rex 2026-12-10): first the move, GATE_GRAB_PROMPT_S s later the grab; the two lines cross-fade in one place. No countdown
// ring (rex 2026-12-11): the gate waits for the guest.
gatePrompt.innerHTML = '<div class="step move"><div class="t">手を、左右に動かしてみてください</div><div class="s">街が、あなたの手についてきます</div></div>'
  + '<div class="step grab"><div class="t">手をにぎって、時を還す</div><div class="s">にぎると、台場は2027年へ</div></div>'
  + '<svg class="ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/><circle class="fill" cx="50" cy="50" r="44" pathLength="1" transform="rotate(-90 50 50)"/></svg>';
if (timeJump) document.body.append(gatePrompt);
// The grip (rex 2026-12-12): while the guest's fist is closed the amber ring under the prompt fills over `gate.hold` s, as on the iPad
// (shared/timeJump.ts gripStep, on the journey clock); open, it drains; a grip not heard for GRIP_STALE_S counts as open. At the release
// it is full. A sample run's `&gate=` grab fills it over the hold before it; `openingGrip(on)` holds it for a capture.
const grip = { on: false, heard: 0, fill: 0, at: 0, pinned: false };
window.openingGrip = on => Object.assign(grip, { on: !!on, heard: Infinity, pinned: true });
const onGrip = event => { if (!grip.pinned) Object.assign(grip, { on: event.on, heard: GRIP_STALE_S }); };
function gateFrame(t) {
  const plan = tourPlan(), shown = smooth(plan.gate - .4, plan.gate + .4, t) * (1 - smooth(plan.release, plan.release + .5, t));
  gatePrompt.style.opacity = shown.toFixed(3);
  const grab = smooth(plan.gate + GATE_GRAB_PROMPT_S - .3, plan.gate + GATE_GRAB_PROMPT_S + .3, t);
  gatePrompt.querySelector('.move').style.opacity = (1 - grab).toFixed(3); gatePrompt.querySelector('.grab').style.opacity = grab.toFixed(3);
  const dt = Math.min(.1, Math.max(0, t - grip.at)), hold = tuned('gate.hold'); grip.at = t;
  grip.heard -= dt;
  grip.fill = t < plan.back ? 0 : gripStep(grip.fill, grip.on && grip.heard > 0, dt, hold);
  if (t < plan.back) Object.assign(grip, { on: false, heard: 0 });
  const sampled = params.has('gate') ? THREE.MathUtils.clamp((t - plan.release + hold) / hold, 0, 1) : 0;
  const fill = t >= plan.release ? 1 : Math.max(grip.fill, sampled);
  gatePrompt.querySelector('.ring').style.opacity = Math.max(grab, fill > 0 ? 1 : 0).toFixed(3);
  gatePrompt.querySelector('.fill').style.strokeDashoffset = (1 - fill).toFixed(4);
}
/** The returning wave's radius at ending clock e (src/timeJumpWave.ts waveBack, shared with the sound). */
function endingRadius(e) { return waveBack(e - ENDING.wave); }
/** A pillar's height in the ending: full until the returning front reaches its lot, then a lower beam (m). */
// Above the 2027 roofs from hero (a short wide one read as a can); the thin P1 beam (WP3) is depth-tested, so it rises from behind a roof.
const SEED_HEIGHT = 110;
function endingPillar(stop, e, top = PILLAR_HEIGHT) {
  const d = Math.hypot(stop.aim.x - WAVE_ORIGIN.x, stop.aim.z - WAVE_ORIGIN.z), passed = smooth(-10, 70, d - endingRadius(e));
  return top - (top - SEED_HEIGHT) * passed;
}
const ending = Object.assign(document.createElement('div'), { id: 'ending' });
ending.innerHTML = '<div>そして、今へ。</div><div>あなたが選んだ四つは、光として残る。</div>';
if (timeJump) document.body.append(ending);
function endingFrame(t) {
  const { fly: e, wave } = endingClock(t), out = 1 - smooth(ENDING.out[0], ENDING.out[1], wave);
  [...ending.children].forEach((line, i) => { line.style.opacity = String(e < 0 ? 0 : smooth(ENDING.lines[i], ENDING.lines[i] + 1, wave) * out); });
  gateFrame(t);
}
const card = Object.assign(document.createElement('div'), { id: 'tourCard' });
// P1 label cards (rex 2026-12-12, WP3) replace the ①–④ marks: the stop's number in Plex Mono and its building's name, on the beam's top.
const tourMarks = Array.from({ length: 4 }, () => Object.assign(document.createElement('div'), { className: 'tourMark' }));
if (timeJump) document.body.append(card, ...tourMarks);
const markCamera = new THREE.PerspectiveCamera(42, 16 / 9, 2, 20000);
/** When the wave front first reaches a stop's lot (journey seconds; null if it never does on the ride), kept per stop. */
const wavePass = new WeakMap();
const passOf = stop => {
  if (!wavePass.has(stop)) {
    const at = passTime(Math.hypot(stop.aim.x - WAVE_ORIGIN.x, stop.aim.z - WAVE_ORIGIN.z), rideWave, 0, RIDE);
    wavePass.set(stop, at === null ? null : TJ.cross + at);
  }
  return wavePass.get(stop);
};
/** Each beam's top (m), memoised per tour: PILLAR_HEIGHT, raised in steps where its label card would cover another's on hero, so
 *  every card stands on its own beam (WP3: two lots in line from hero put 01 and 02 on top of each other). */
const TOP_STEPS = [0, 55, 110, 165];
const pillarTopsOf = new WeakMap();
function pillarTops(stops) {
  if (pillarTopsOf.has(stops)) return pillarTopsOf.get(stops);
  const pose = heroPose(), cam = new THREE.PerspectiveCamera(pose.fov ?? 42, innerWidth / innerHeight, 2, 20000);
  cam.position.copy(pose.pos); cam.lookAt(pose.aim); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const placed = [], tops = stops.map(() => PILLAR_HEIGHT);
  const order = stops.map((stop, i) => i).sort((a, b) => stops[a].aim.clone().project(cam).y - stops[b].aim.clone().project(cam).y);
  for (const i of order) {
    labelCard(tourMarks[i], stops[i], i);
    const w = tourMarks[i].offsetWidth || 360, h = (tourMarks[i].offsetHeight || 40) + 6;
    for (const step of TOP_STEPS) {
      const p = stops[i].aim.clone().setY(PILLAR_HEIGHT + step).project(cam);
      const box = { x: (p.x + 1) / 2 * innerWidth - w / 2, y: (1 - p.y) / 2 * innerHeight - h, w, h };
      tops[i] = PILLAR_HEIGHT + step;
      if (!placed.some(o => box.x < o.x + o.w && o.x < box.x + box.w && box.y < o.y + o.h && o.y < box.y + box.h)) { placed.push(box); break; }
      if (step === TOP_STEPS.at(-1)) placed.push(box);
    }
  }
  pillarTopsOf.set(stops, tops);
  return tops;
}
function labelCard(mark, stop, i) {
  if (mark.dataset.stop === stop.question + stop.option) return;
  mark.dataset.stop = stop.question + stop.option;
  mark.innerHTML = `<em>${String(i + 1).padStart(2, '0')}</em>${stop.place}`;
}
/** Pillars, their label cards on hero and the stop's card, all from t. */
function tourOverlay(t) {
  const plan = tourPlan(), stops = tour.stops;
  // Mechanisms cut to the shot lists play their loops on the journey clock (src/tourBeat.ts).
  city?.cityTourBeats?.(Object.fromEntries(stops.map((stop, n) => [stop.question + stop.option, plan.stops[n].arrive - t])));
  // Each pillar rises as its vote light lands on the lot (src/timeJumpOrbs.ts), in the light's colour.
  const { fly: e, wave } = endingClock(t);
  // The guest's grab: the four pillars flash once as the wave starts back.
  const flash = t >= plan.release ? Math.exp(-(((t - plan.release) / .35) ** 2)) * 1.2 : 0;
  const lit = i => smooth(TJ.cross + landing(i) - .15, TJ.cross + landing(i) + .45, t);
  // Close to its own building a pillar would blind the shot: it dims while the camera stays there. In the ending they light up again
  // as the camera flies back to hero, then shrink to low lights with the returning wave and fade as the next guest's turn comes.
  // A lowered beam burns brighter (up to ×2), so all four still read over the 2027 roofs from hero.
  // Landing marks (opening/landingMarks.js, `mark.on`): each pillar flares as its light lands, rings run out round the lots.
  const marks = !!tuned('mark.on'), land = i => TJ.cross + landing(i);
  const flare = i => marks && e < 0 ? 1 + 1.5 * tuned('mark.burst') * burst(t, land(i)) : 1;
  const tops = stops.length ? pillarTops(stops) : [];
  const levels = stops.map((stop, i) => e >= 0 ? lit(i) * (.2 + .8 * smooth(.6, 2.4, e)) * (1 - smooth(ENDING.out[0], ENDING.out[1], wave)) *
    (1 + flash + (tops[i] - endingPillar(stop, wave, tops[i])) / (tops[i] - SEED_HEIGHT)) :
    lit(i) * flare(i) * (1 - .8 * (t >= plan.stops[i].arrive - 1 && t < plan.stops[i].leave + .5 ? 1 : 0)));
  const heights = e >= 0 ? stops.map((stop, i) => endingPillar(stop, wave, tops[i])) : tops;
  const points = stops.map(stop => [stop.aim.x, stop.aim.z]);
  city?.cityTimeJumpPillars?.(points, t >= TJ.cross + landing(0) - .2 ? levels : [], [...ORB_COLORS], heights);
  city?.cityTimeJumpRings?.(points, marks && e < 0 ? stops.map((stop, i) => ringOf(t, passOf(stop), land(i), ORB_COLORS[i])) : []);
  // Numbers over the pillars while the camera is on hero (before the first flight and again on the return, before the wave).
  const back = smooth(ENDING.marks[0], ENDING.marks[0] + .5, e) * (1 - smooth(ENDING.marks[1] - .6, ENDING.marks[1], wave));
  const onHero = t >= TJ.hero && t < plan.start + .6 || back > 0;
  // With landing marks each number pops in over its pillar as its light lands, still on the ride (the ride's own camera).
  const onRide = marks && t >= TJ.cross && t < TJ.hero && rendered?.pose?.fov !== undefined;
  markCamera.aspect = innerWidth / innerHeight; const seen = onRide ? rendered.pose : t >= TJ.hero ? tourPose(t) : heroPose();
  markCamera.fov = seen.fov ?? 42; markCamera.position.copy(seen.pos); markCamera.up.set(...(onRide && seen.up ? seen.up : [0, 1, 0]));
  markCamera.lookAt(seen.aim); markCamera.updateProjectionMatrix(); markCamera.updateMatrixWorld();
  tourMarks.forEach((mark, i) => {
    const stop = stops[i];
    if (!stop || !onHero && !onRide) { mark.style.opacity = '0'; return; }
    const p = stop.aim.clone().setY(tops[i]).project(markCamera);
    if (p.z > 1) { mark.style.opacity = '0'; return; }
    labelCard(mark, stop, i);
    mark.style.setProperty('--c', marks ? ORB_COLORS[i] : '#7fc8ff');
    const scale = marks ? Math.max(1, popScale(t, land(i))) : 1;
    // The card stands on the beam's top: its bottom edge centred there, popping from that point.
    mark.style.transform = `translate(${((p.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - p.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -100%) scale(${scale.toFixed(3)})`;
    mark.style.opacity = String(onRide ? smooth(land(i), land(i) + .12, t) : lit(i) * Math.max(1 - smooth(plan.start, plan.start + .6, t), back));
  });
  // The card fades in CARD_S s into the stay (rex 2026-12-11 for 10 s stops; it waited for the 3.6 s function hero before).
  const i = plan.stops.findIndex(({ arrive, leave }) => t >= arrive && t < leave), shown = i < 0 ? 0 : plan.stops[i].arrive + CARD_S;
  card.style.opacity = i < 0 ? '0' : String(smooth(shown - .2, shown + .6, t) * (1 - smooth(plan.stops[i].leave - .5, plan.stops[i].leave, t)) * (1 - smooth(.05, .35, tourPose(t).gone ?? 0)));
  if (i >= 0 && card.dataset.stop !== String(i)) {
    const stop = stops[i];
    card.dataset.stop = String(i);
    card.innerHTML = `<div class="n">${String(i + 1).padStart(2, '0')}<span>／04</span></div><div class="q">${stop.place}</div><h2>${stop.title ?? stop.label}</h2><p>${stop.effect}</p>`;
  }
}
// Live play: → moves on to the next stop now; ← / → held circle the building (keyboard stands in for the iPad's pinch and palm).
function onTourKey(e) {
  if (!timeJump || mode !== 'play') return;
  const t = (performance.now() - t0) / 1000, plan = tourPlan(), i = plan.stops.findIndex(({ arrive, leave }) => t >= arrive && t < leave);
  if (i < 0) return;
  if (e.key === 'Enter' || e.key === 'n') tour.dwell[i] = t - plan.stops[i].arrive;
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { tour.live = i; tour.orbit += (e.key === 'ArrowLeft' ? -1 : 1) * ORBIT_SPEED * .1; }
}
addEventListener('keydown', onTourKey);

// ── Live time jump (`?screen&timejump`, pivot P2) ────────────────────────────
// The server's stage picks the moment on the sample's timeline: 2027 hero between guests, the arrival while the guest starts, the
// venue while they answer, the reversed arrival if they leave without sending, and from the send the journey on its own clock,
// whose stays the iPad's 次へ shortens (stage events carry them). The guest's palm turns the camera round the stop on screen.
const live = { stage: 'city', t0: 0, journey: null, applied: '', orbit: 0, lastFrame: 0, cityAt: performance.now(), lost: false };
// 答一題，大屏即刻起一座樓, live: the guest's picks as the iPad sends them (`answer-pick`). `list[index]` (may have holes until every
// pick is in): { id ('Q05B'), cut (wall seconds) }, index the order the guest first answered that question; a changed answer replaces
// it and cuts to its new option at once. `stops`: each
// option's tour stop (camera side, option text). Gone when the next guest starts or nobody answers any more.
const livePicks = { guest: '', list: [], stops: new Map(), preview: null };
function clearPicks() { livePicks.guest = ''; livePicks.list = []; livePicks.preview = null; }
function onAnswerHover(event) {
  if (live.stage !== 'venue' && live.stage !== 'fly-in' || event.index < 0 || event.index >= 4) return;
  const question = rotationSet.questions.find(q => q.id === event.questionId);
  if (!question) return;
  if (event.guestSessionId !== livePicks.guest) { clearPicks(); livePicks.guest = event.guestSessionId; }
  livePicks.preview = { kind: 'question', index: event.index, text: question.text, options: question.options.map(o => o.label),
    hover: question.options.findIndex(o => o.id === event.optionId), pick: -1 };
}
function onAnswerPick(event, receivedAt) {
  if (live.stage !== 'venue' && live.stage !== 'fly-in' || !/^Q0[1-9]$/.test(event.questionId) || !/^[ABC]$/.test(event.optionId)) return;
  if (event.guestSessionId !== livePicks.guest) { clearPicks(); livePicks.guest = event.guestSessionId; }
  livePicks.preview = null;
  const id = event.questionId + event.optionId;
  // The lot's 2127 model is this option's (hidden on its layer until the wave): the hologram is drawn from it.
  city?.cityRotationShown?.({ [event.questionId]: event.optionId });
  if (!livePicks.stops.has(id)) void city?.cityTourStops?.({ [event.questionId]: event.optionId }).then(([stop]) => {
    if (stop) livePicks.stops.set(id, { ...stop, pos: new THREE.Vector3(...stop.position), aim: new THREE.Vector3(...stop.target) });
  });
  // The iPad's gold flash first; a pick during the fly-in waits for the landing.
  const landed = live.stage === 'fly-in' ? (live.t0 + (TJ.inVenue - TJ.arrive) * 1000) / 1000 : 0;
  livePicks.list[Math.min(3, Math.max(0, event.index))] = { id, cut: Math.max(receivedAt / 1000 + PICK_FLASH, landed) };
}
// Idle screen, option A (rex 2026-12-06; opening/idleOrbit.js): between guests the camera sweeps a wide arc round Fuji on 2027
// hero with a noon → late-afternoon light, under a call to action. A guest's start ends it at once: the arrival takes the
// camera from where the sweep left it (`found`) and the light back to noon.
// `hour`: the light last sent to the city (null: its own `?hour`); the sweep's light is relative to the page's hour.
// `arc`: the sweep's half-width now (rad), eased to the console's `idle.arc` so a slider never jerks the camera.
const idle = { offset: null, found: null, since: 0, hour: null, arc: deg(tuned('idle.arc')) };
const pageHour = Number(params.get('hour') ?? 12);
// Staff's light (/admin, the phone): auto is the page's hour with the idle sweep's drift, day noon, night 22:00.
// `off`: hours still to go after a change, run down over LIGHT_S seconds (10 h); 0 in an untouched auto, so the sweep's own light is exact.
// `gate`: the ending's loop hour last frame (opening/gateLight.js; null off it); `wait` and `rate`: the way home after it (a hold, then h/s).
const light = { mode: 'auto', shown: 'auto', hour: pageHour, off: 0, gate: null, wait: 0, rate: 0 }, LIGHT_S = 2;
/** WP4: the ending's day → dusk → night loop at journey time `t`, from the gate's opening on, frozen at the grab; null before it. */
function journeyHour(t) {
  const plan = tourPlan();
  return t < plan.gate ? null : gateHour(Math.min(t, plan.release) - plan.gate, pageHour);
}
const idleCta = Object.assign(document.createElement('div'), { id: 'idleCta' });
// S2 観測システム (rex 2026-12-12, WP2): every value is live — the city's clock (rex 2026-12-15: the hour the 2027 city shows, not the
// wall clock; it runs with the idle day, opening/idleOrbit.js idleHour), the link to the survey server, and the camera's own
// height (rex 2026-12-12: only the target and height on the left, for a cleaner screen) — no sample figures (rex: no visitor count, no next-destination line).
idleCta.innerHTML = `<div class="bar"><span class="sys"><i class="dot"></i>台場 都市観測システム</span><span><em>記録</em>2027</span>
  <span><em>時刻</em><b data-v="clock"></b></span><span class="end"><em>端末</em><b data-v="link"></b></span></div>
  <div class="tel"><div>観測対象<b class="jp">フジテレビ 球体展望室</b></div><div>観測高度<b><span data-v="alt"></span><small>m</small></b></div></div>
  <div class="panel"><div class="t">手のひらを、かざしてください。</div><div class="s">2127年の台場の暮らしを、あなたが選ぶ。</div></div>`;
const idleUi = Object.fromEntries([...idleCta.querySelectorAll('[data-v]')].map(el => [el.dataset.v, el]));
const idleText = (key, text) => { if (idleUi[key].textContent !== text) idleUi[key].textContent = text; };
/** The S2 values for this frame, `hour` the city's (0–24); only while the idle UI shows. */
function idleUiFrame(hour) {
  idleText('clock', clockText(hour));
  idleText('link', live.lost ? '接続待ち' : '待機中');
  idleCta.querySelector('.dot').classList.toggle('off', !!live.lost);
  if (idle.pose) idleText('alt', idle.pose.y.toFixed(0));
}
if (timeJump) document.body.append(idleCta);
const idleTime = now => (now - live.cityAt) / 1000 - IDLE_DELAY;
// `&idleAt=36`: start that many seconds into the sweep (the far end of the 72 s loop).
if (params.has('idleAt')) live.cityAt -= (IDLE_DELAY + Number(params.get('idleAt') || 0)) * 1000;
function onTimeJumpStage(event, receivedAt) {
  // A lost link mid-journey (the survey server restarting): the journey is a pure function of its start and stays, so it plays on
  // (renderTimeJumpLive ends it at its planned end if the server is still away) instead of cutting to 2027 and back.
  if (event.lost && live.stage === 'journey') { live.lost = true; return; }
  live.lost = false;
  if (event.stage === 'city' && live.stage !== 'city') live.cityAt = receivedAt;
  // The guest's start: the sweep's offset as they found it, unwound from then through the fly-in and into the venue.
  if (event.stage === 'fly-in' && live.stage === 'city') { idle.found = idleOffset(idleTime(receivedAt), idle.arc); idle.since = receivedAt - event.elapsedMs; }
  else if (event.stage !== 'fly-in' && event.stage !== 'venue') idle.found = null;
  // Staff started this journey again: the last run's turns are gone.
  if (event.stage === 'journey' && live.stage === 'journey' && receivedAt - event.elapsedMs - live.t0 > 1500) { tour.orbit = 0; tour.live = -1; live.orbit = 0; resetHolo(); }
  // A new guest's fly-in, or nobody answering any more: the last guest's picks are gone.
  if (event.stage === 'city' || event.stage === 'fly-back' || event.stage === 'fly-in' && live.stage !== 'fly-in') clearPicks();
  screenSound?.stage(event.stage);
  live.stage = event.stage; live.t0 = receivedAt - event.elapsedMs;
  const j = event.stage === 'journey' ? event.journey : null;
  if (!j) { live.orbit = 0; return; }
  live.journey = j;
  city?.cityGuestLook?.(readLook(j.look));
  // Each stop's stay as things stand: decided by 次へ or idle, else the longest, or longer while the guest's turns hold it.
  tour.dwell = j.dwells.map((_, i) => stayOf(j.dwells, j.holds ?? [], i));
  tour.gate = j.gate ?? NO_GATE;
  if (live.applied !== j.proposalId) { live.applied = j.proposalId; tour.orbit = 0; tour.live = -1; tour.stops = []; resetHolo(); resetPan(); void applyJourney(j); }
}
/** The guest's 2127: the city's nine options at once (hidden until the wave), then their four stops in the server's tour order. */
async function applyJourney(j) {
  city?.cityRotationShown?.(j.shown);
  const stops = await city?.cityTourStops?.(Object.fromEntries(j.stops.map(s => [s.questionId, s.optionId]))) ?? [];
  if (live.applied !== j.proposalId) return;
  tour.stops = j.stops.map(s => stops.find(stop => stop.question === s.questionId)).filter(Boolean)
    .map(stop => ({ ...stop, pos: new THREE.Vector3(...stop.position), aim: new THREE.Vector3(...stop.target) }));
  // The vote lights fly to this guest's four lots, not the ones set up at page load.
  tour.orbs = orbSetup();
  log(`時間跳躍：${j.stops.map(s => s.questionId + s.optionId).join(' → ')}`);
}
function liveTime(now) {
  const e = (now - live.t0) / 1000;
  if (live.stage === 'journey') return TJ.exit + e;
  if (live.stage === 'fly-in') return Math.min(TJ.inVenue, TJ.arrive + e);
  if (live.stage === 'venue') return TJ.inVenue;
  if (live.stage === 'fly-back') return TJ.arrive + (TJ.inVenue - TJ.arrive) * Math.max(0, 1 - e * 1000 / FLY_BACK_MS);
  return 0;
}
// Frame capture of the live screen (opening/idleOrbit.js reviews): `openingLiveAt(ms)` pins the live clock (null frees it) and
// `openingLiveStage('fly-in')` plays a server stage at that clock, so idle and takeover clips step deterministically.
let liveClock = null;
window.openingLiveAt = async ms => {
  liveClock = ms; if (mode === 'tjlive') renderTimeJumpLive();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
};
// `openingIdleAt(e)`: the live clock pinned `e` s into the idle sweep (WP2 captures of the zoom and the S2 UI).
window.openingIdleAt = e => window.openingLiveAt(live.cityAt + (IDLE_DELAY + e) * 1000);
window.openingLiveStage = stage => onTimeJumpStage({ stage, elapsedMs: 0 }, liveClock ?? performance.now());
function renderTimeJumpLive() {
  const now = liveClock ?? performance.now(), dt = Math.min(.1, (now - (live.lastFrame || now)) / 1000);
  // The server still away when the journey is over: back to 2027 on the page's own.
  if (live.lost && live.stage === 'journey' && liveTime(now) >= tourPlan().end) onTimeJumpStage({ stage: 'city', elapsedMs: 0 }, now);
  const t = liveTime(now);
  live.lastFrame = now;
  idle.arc += (deg(tuned('idle.arc')) - idle.arc) * (1 - Math.exp(-dt / 1.5));
  idle.offset = live.stage === 'city' ? idleOffset(idleTime(now), idle.arc) : idle.found ? takeoverOffset(idle.found, (now - idle.since) / 1000) : null;
  idleCta.style.opacity = live.stage === 'city' ? ctaOpacity(idleTime(now)).toFixed(3) : '0';
  const drift = idle.offset ? idle.offset.hour - BASE_HOUR : 0, gate = light.mode === 'auto' && live.stage === 'journey' ? journeyHour(t) : null;
  const wanted = light.mode === 'night' ? 22 : light.mode === 'day' ? 12 : gate ?? pageHour + (Math.abs(drift) > .002 ? drift : 0);
  if (light.mode !== light.shown) { light.shown = light.mode; light.off = light.hour - wanted; light.wait = 0; light.rate = 0; }
  // Home from the ending's loop: hold the hour the wave came back at, then the short way to noon (forward through dawn at night).
  else if (gate === null && light.gate !== null && light.mode === 'auto') { light.off = homeOffset(light.gate, wanted); light.wait = HOME_HOLD; light.rate = Math.abs(light.off) / HOME_RISE; }
  else if (light.wait > 0) light.wait -= Math.max(0, dt);
  else light.off = Math.sign(light.off) * Math.max(0, Math.abs(light.off) - (light.rate || 10 / LIGHT_S) * Math.max(0, dt));
  light.gate = gate;
  light.hour = wanted + light.off;
  if (idleCta.style.opacity !== '0') idleUiFrame(wrapHour(light.hour));
  const hour = light.hour === pageHour ? null : wrapHour(light.hour);
  if (hour !== idle.hour && (hour === null || idle.hour === null || Math.abs(hour - idle.hour) > .002)) { idle.hour = hour; city?.cityHour?.(hour); }
  // The sun's glint on the sphere at the sweep's far end (idle polish D); the city dims it by daylight, so night has none.
  const glint = glintOf(idle.offset, idle.arc);
  if (Math.abs(glint - (idle.glint ?? 0)) > .002 || (glint === 0) !== (idle.glint === 0)) { idle.glint = glint; city?.cityGlint?.(glint); }
  if (live.orbit && live.stage === 'journey') {
    const i = tourPlan().stops.findIndex(({ arrive, leave }) => t >= arrive && t < leave);
    if (i >= 0) { if (tour.live !== i) { tour.live = i; tour.orbit = 0; } tour.orbit += live.orbit * ORBIT_SPEED * dt; }
  }
  if (live.stage === 'journey') holoFrame(t, dt, now);
  renderPlayback(t);
}

// ── Big screen (`?screen`) ───────────────────────────────────────────────────
// The server's stage picks a moment of a flight: the fly-in plays the arrival and the venue holds its last pose. A send
// flies out in one take (rex 2026-12-02, option A): R5's room route from the landing pose, the sending pad's particles
// swirling round its vote lights and trailing them to the glass, where the city's own vote journey takes the lights on
// (JOURNEY_AT on this timeline, the result's display time), where the same lights fly on in the city (flightFx.ts): the result
// light arcs to its lot (landing with the city's scan ring at LIGHT_LAND_MS), the camera chasing it through the glass, then
// settling onto the close-up (holoResultFlight) as the city's headline camera reaches it (CLOSE_UP_MS) for the hand-over. The return to the city plays the arrival backwards. Outside a flight the
// city's own cameras run and the room canvas rests.
// Start unreleased: the loading frame pinned the city, so the first city frame hands it back.
let screenStage = { stage: 'city', t0: 0 }, screenReleased = false, flyOut = null, lastProposal = null, flightLights;
function onScreenStage(event, receivedAt) {
  screenStage = { stage: event.stage, t0: receivedAt - event.elapsedMs, resultAt: event.resultInMs === undefined ? undefined : receivedAt + event.resultInMs };
  // A send in the venue: its fly-out runs on past the stage change into the result, until the close-up hand-over.
  const flying = event.stage === 'fly-out' || (event.stage === 'fly-in' && screenStage.resultAt !== undefined);
  // Repeats of the same send (a reconnect's greeting) arrive with the same display time, give or take the network.
  if (flying && !(Math.abs((flyOut?.resultAt ?? -Infinity) - screenStage.resultAt) < 250)) {
    const start = event.stage === 'fly-out' ? screenStage.t0 : screenStage.t0 + ARRIVAL_LAND * 1000;
    flyOut = { start, resultAt: screenStage.resultAt, end: screenStage.resultAt + CLOSE_UP_MS };
  }
  if (event.stage === 'city' || event.stage === 'landmark' || event.stage === 'venue' || event.stage === 'fly-back') flyOut = null;
}
function onProposal(latest, receivedAt) {
  const rotation = latest.rotation;
  lastProposal = { receivedAt, station: latest.stationId ?? 'A',
    color: rotation && !rotation.visit ? resultColor(rotation.outcome) : RESULT_NEUTRAL };
}
/** Opening time of the fly-out at `now` (ms): the room route stretched from the send to the display time, then real time. */
function exitTime(now, { start, resultAt } = flyOut) {
  if (now >= resultAt) return JOURNEY_AT + (now - resultAt) / 1000;
  return ARRIVAL_ROOM_TIME + Math.max(0, (now - start) / Math.max(1, resultAt - start)) * (JOURNEY_AT - ARRIVAL_ROOM_TIME);
}
/** `{ arrival: t }` or `{ exit: t }` on those timelines, or null while the city owns the camera. */
function screenShot(now) {
  const { stage, t0 } = screenStage, land = ARRIVAL_LAND * 1000;
  if (flyOut && now >= flyOut.start) return now < flyOut.end ? { exit: exitTime(now) } : null;
  if (stage === 'fly-in') return { arrival: Math.min(ARRIVAL_LAND, (now - t0) / 1000) };
  if (stage === 'venue' || flyOut) return { arrival: ARRIVAL_LAND };
  if (stage === 'fly-back') { const t = ARRIVAL_LAND * (1 - Math.min(1, (now - t0) / FLY_BACK_MS)); return t > 0 ? { arrival: t } : null; }
  return null;
}
/** The fly-out's frame at opening time t: the room route to the glass, then chasing the result light to the close-up. */
function exitFrame(t) {
  const path = cfg.path;
  const options = { windowToCity: holoWindow.matrix, shot: city?.cityResultShot?.() ?? null, site: city?.cityResultSite?.() ?? null,
    fuji: city?.cityFujiBounds?.() ?? null, heroPos: HERO_POS, heroAim: HERO_AIM, roomFov: path.fov,
    depart: JOURNEY_AT, land: JOURNEY_AT + LIGHT_LAND_MS / 1000, end: JOURNEY_AT + CLOSE_UP_MS / 1000 };
  const lights = flyOut?.lights, handoff = lights ? time => voteLightHandoff(time, holoWindow.matrix, lights) : null;
  const shown = t >= JOURNEY_AT - HANDOFF_LEAD ? resultFlightLights(t, options, 14, handoff) : null;
  let s;
  if (t < CROSS_WINDOW) {
    s = cityShot(t, path);
    // Still in the room, the camera already turns to follow the result light out of the window.
    if (shown) s.aim = s.pos.clone().addScaledVector(resultFlightRoomAim(t, options, s.pos, s.aim.clone().sub(s.pos).normalize(), shown[0].pos), 40);
  } else {
    const flight = holoResultFlight(t, options);
    // Bank: the camera's up turned about its line of sight.
    const up = new THREE.Vector3(0, 1, 0).applyAxisAngle(flight.aim.clone().sub(flight.pos).normalize(), resultFlightFx(t, options).roll);
    s = { ...roomShot(t, path), ...flight, up };
  }
  // Out in the city (seen through the pane before the camera follows): the lights, taken over from the room's own as they
  // near the glass, and past the glass the effects.
  if (shown && flightFx) {
    const fx = resultFlightFx(t, options);
    flightFx.update({ t, camera: s.pos.toArray(), forward: fx.forward.toArray(), speed: t < CROSS_WINDOW ? 0 : fx.speed, x: fx.x,
      craft: fx.craft, swarm: fx.swarm, lights: shown, color: lights?.color ?? RESULT_NEUTRAL });
  } else flightFx?.hide();
  drawShot(s, t, 'holo');
  cityUi(smooth(CROSS_WINDOW, CROSS_WINDOW + 1, t));
}
const tablets = () => venue?.userData.hal223;
function renderScreen() {
  const now = performance.now(), shot = holoWindow.atFuji ? screenShot(now) : null;
  // The sending pad's particles follow this fly-out's lights (venueRoom.js `flight`), on the pads' clock.
  const flying = shot?.exit !== undefined && flyOut;
  if (flying && !flyOut.lights) {
    const sender = lastProposal && now - lastProposal.receivedAt < 30_000 ? lastProposal : { station: 'A', color: RESULT_NEUTRAL };
    flyOut.lights = { padX: VOTE_PADS[sender.station], color: sender.color, exit: true };
    const clockNow = tablets()?.clock() ?? now / 1000, out = flyOut;
    tablets()?.flight({ station: sender.station, color: sender.color, sentAt: clockNow - (now - out.start) / 1000,
      exitAt: clock => exitTime(now + (clock - clockNow) * 1000, out) });
  }
  if (!flying && flightLights) tablets()?.flight(null);
  flightLights = flying ? flyOut.lights : undefined;
  if (shot && !(shot.arrival <= 0)) {
    screenReleased = false;
    if (shot.exit !== undefined) exitFrame(shot.exit); else arrivalFrame(shot.arrival);
    return;
  }
  if (screenReleased) return;
  screenReleased = true;
  canvas.style.opacity = '0'; setHoloPortal?.(false); holoExterior?.hide(); flightFx?.hide(); cityUi(1);
  city?.cityRelease?.();
}
// Backdrop between the city and the room: wherever the scan has gaps, the guest sees a dark room-coloured fill, not the
// city; the city shows only through the window rectangle (projected each frame, CSS clip-path with an even-odd hole).
// It drops once the camera is at the glass, where the window fills the frame anyway.
const backdrop = document.getElementById('backdrop');
function placeBackdrop(s, layer) {
  const { window: w, hole } = scanCfg;
  const on = layer === 'scan' && s.roomAlpha > 0 && s.local.z > .35 && !hole.noBackdrop;
  backdrop.style.display = on ? 'block' : 'none'; if (!on) return;
  backdrop.style.background = hole.backdrop ?? '#2c2824';
  const W = innerWidth, H = innerHeight;
  camera.updateMatrixWorld();
  const corners = [[-w.width / 2, -w.height / 2], [w.width / 2, -w.height / 2],
    [w.width / 2, w.height / 2], [-w.width / 2, w.height / 2]]
    .map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(camera.matrixWorldInverse));
  if (corners.some(p => p.z > -.05)) { backdrop.style.display = 'none'; return; }
  const points = corners.map(p => {
    p.applyMatrix4(camera.projectionMatrix);
    return `${((p.x + 1) / 2 * W).toFixed(1)}px ${((1 - p.y) / 2 * H).toFixed(1)}px`;
  });
  backdrop.style.clipPath = `polygon(evenodd, 0 0, ${W}px 0, ${W}px ${H}px, 0 ${H}px, 0 0, ${points.join(', ')}, ${points[0]})`;
}
// Fade the city HUD in as the camera lands.
function cityUi(alpha) {
  const doc = city?.document;
  const head = doc?.head, root = doc?.documentElement;
  if (!head || !root) return;
  if (!doc.getElementById('opening-ui')) head.insertAdjacentHTML('beforeend', '<style id="opening-ui">body > :not(#app):not(script){opacity:var(--opening-ui,1)}</style>');
  root.style.setProperty('--opening-ui', alpha.toFixed(3));
}

// ── Playback, align mode, fallback ───────────────────────────────────────────
let mode = 'loading', t0 = 0, scrubT = 0;
const alignMode = () => document.body.classList.contains('align');
const orbit = new OrbitControls(camera, canvas); orbit.enabled = false; orbit.target.set(0, 0, 0);

function play() {
  if (mode === 'loading' || mode === 'skipped' || screenLive) return;
  mode = 'play'; t0 = performance.now(); canvas.style.display = ''; gizmo.visible = false;
  tour.dwell = sampleDwells(); tour.gate = sampleGate(); tour.orbit = 0; tour.live = -1; resetHolo(); resetPan();
  orbit.enabled = false; flightPath = null; transition = null;
}
function switchRoom(next) {
  if (next === roomMode || mode === 'skipped') return;
  const previous = (mode === 'play' || mode === 'seek') ? rendered : null;
  if (previous?.t >= CROSS_WINDOW) flightPath ??= cfg.path;
  showRoom(next);
  if (previous && previous.t < CROSS_WINDOW) {
    const { pose, t } = previous;
    const start = performance.now();
    transition = { pose, start, end: start + (mode === 'play' ? Math.min(500, (CROSS_WINDOW - t) * 1000) : 500) };
  }
}
let switching = false;
async function toggleRoom() {
  if (arrivalPreview || switching || mode === 'loading' || mode === 'skipped') return;
  if (roomMode === 'scan') { switchRoom('holo'); return; }
  if (splat) { switchRoom('scan'); return; }
  switching = true;
  roomToggle.setAttribute('aria-busy', 'true');
  try {
    await readScanConfig();
    if (await loadSplat(scanCfg.splat)) switchRoom('scan');
  } catch (error) {
    log(`スキャンなし：ホロで再生（${error.message}）`);
  } finally {
    switching = false;
    roomToggle.removeAttribute('aria-busy');
  }
}
let toggleTimer;
function revealRoomToggle() {
  if (roomToggle.disabled) return;
  roomToggle.classList.add('shown');
  clearTimeout(toggleTimer);
  toggleTimer = setTimeout(() => roomToggle.classList.remove('shown'), 3000);
}
addEventListener('pointermove', revealRoomToggle);
cityReady.then(frame => {
  frame.addEventListener('pointermove', revealRoomToggle);
  frame.addEventListener('keydown', arrivalPreview ? onReplayKey : onRoomKey);
});
function onRoomKey(e) {
  if (e.target?.tagName !== 'INPUT' && e.key.toLowerCase() === 'h' && !e.repeat) toggleRoom();
}
addEventListener('keydown', onRoomKey);
function onReplayKey(e) {
  if (e.key === ' ' && !e.repeat) { e.preventDefault(); play(); }
}
roomToggle.onclick = toggleRoom;
function finish() {
  mode = 'done';
  if (!arrivalPreview) {
    canvas.style.opacity = '0'; holoExterior?.hide();
    city?.cityPose?.(HERO_POS.toArray(), HERO_AIM.toArray(), 42); cityUi(1);
  }
  if (params.has('loop')) setTimeout(play, 3000);
}
function skip(reason) {
  console.warn('[opening] skipped:', reason); log(`オープニング省略: ${reason}`);
  mode = 'skipped'; canvas.style.display = 'none'; backdrop.style.display = 'none'; veil.classList.add('gone');
  roomToggle.disabled = true; holoExterior?.hide(); setHoloPortal?.(false);
  city?.cityPose?.(HERO_POS.toArray(), HERO_AIM.toArray(), 42); cityUi(1);
}

renderer.setAnimationLoop(() => {
  if (mode === 'play') {
    const t = (performance.now() - t0) / 1000;
    const end = playbackDuration();
    if (t >= end) { renderPlayback(end); finish(); } else renderPlayback(t);
  } else if (mode === 'screen') { renderScreen();
  } else if (mode === 'tjlive') { renderTimeJumpLive();
  } else if (mode === 'seek') { renderPlayback(seekT);
  } else if (mode === 'align') {
    if (orbit.enabled) {
      holoExterior?.hide();
      setHoloPortal?.(false);
      if (holoBackdrop) holoBackdrop.visible = false;
      showRoomLayer(roomMode);
      orbit.update();
      updateRoom(scrubT, roomShot(scrubT).hole);
      drawRoom();
      canvas.style.opacity = '1';
    } else renderAt(scrubT);
  }
});
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); renderer.setAnimationLoop(null); skip('WebGL コンテキスト喪失'); });

// Deterministic seek for frame capture: `await openingSeek(t)` renders both layers at t.
let seekT = 0;
const CAPTURE_CLOCK = 20; // the city's seconds at journey 0 in a capture (reviewTime's usual value)
window.openingSeek = async t => {
  if (roomMode === 'holo') await prepareHoloCity();
  if (mode === 'skipped') return;
  // A capture's city runs on its clock too (src/main.ts cityClock): the same frame for a jump and a step, people at walking speed.
  if (params.has('capture')) city?.cityClock?.(CAPTURE_CLOCK + t);
  mode = 'seek'; seekT = t; transition = null; flightPath = null; renderPlayback(t);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return rendered.pose.pos.toArray();
};
window.openingPlay = play;
window.openingDuration = playbackDuration;
// Recordings (scripts/clip.mjs, opening/record.mjs). `openingSegments()`: the time-jump sample's named parts on its own clock, from TJ and
// tourPlan, so a clip of one part stays right when a timing changes; each stop is also listed under its model id (`Q05B`).
window.openingSegments = () => {
  if (!timeJump) return { all: [0, playbackDuration()] };
  const plan = tourPlan(), reveal = TJ.cross + (take ? take.elapsed(REVEAL_RIDE) : REVEAL_RIDE);
  const parts = { all: [0, plan.end], idle: [0, TJ.arrive], arrive: [TJ.arrive, TJ.inVenue], answer: [TJ.inVenue, TJ.exit],
    flyout: [TJ.exit, TJ.hero], ride: [TJ.cross, TJ.hero], reveal: [reveal - 3, reveal + 5], hero: [TJ.hero, plan.start],
    back: [plan.back, plan.gate], gate: [plan.gate, plan.release], ending: [plan.release, plan.end] };
  plan.stops.forEach(({ arrive, leave }, i) => {
    parts[`stop${i + 1}`] = [arrive, leave];
    const s = tour.stops[i];
    if (s) parts[s.question + s.option] = [arrive, leave];
  });
  return parts;
};
// `openingSoundSweep(to)`: the page's sound log from 0 to `to` at 20 steps a second, without drawing, as a guest's playback would fire
// it (a seek only fires the last moment's cues, so a clip from mid-journey would lose the BGM's place and the beds).
window.openingSoundSweep = (to, step = .05) => {
  if (!screenSound) return [];
  screenSound.reset();
  const was = mode; mode = 'seek';
  for (let i = 0; i * step <= to + 1e-9; i++) {
    const t = i * step, v = t - TJ.inVenue;
    soundFrame(t, answerBuild && t >= TJ.inVenue && t < TJ.exit && !!lotAt(v, answerCuts));
  }
  mode = was;
  return window.openingSoundLog;
};
// Look around the room from any window-local pose (alignment surveys from scripts): `openingLook([x,y,z],[tx,ty,tz])`.
window.openingLook = async (p, at, fov = 70, t = .6) => {
  mode = 'look';
  holoExterior?.hide();
  setHoloPortal?.(false);
  if (holoBackdrop) holoBackdrop.visible = false;
  showRoomLayer(roomMode); canvas.style.opacity = '1'; updateRoom(t); gizmo.visible = params.has('align');
  camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...p); camera.lookAt(...at); drawRoom();
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
};
// First splat hit along a window-local ray, in window-local and scan (corrected) coordinates.
window.openingRay = (o, d) => {
  scene.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(new THREE.Vector3(...o), new THREE.Vector3(...d).normalize());
  const hit = splat ? ray.intersectObject(splat, false)[0] : null;
  if (!hit) return null;
  const inScan = hit.point.clone().applyMatrix4(windowInv.matrix.clone().invert());
  return { local: hit.point.toArray(), scan: inScan.toArray(), distance: hit.distance };
};
// Fuji civic building facade hit along a ray from `from` (default hero) toward `aim`, city metres: point and outward normal.
function fujiHit(aim, from = HERO_POS.toArray()) {
  const cityScene = city?.cityScene; if (!cityScene) return null;
  const meshes = []; cityScene.traverse(o => { if (o.isMesh && o.name === 'fuji-civic-chassis') meshes.push(o); });
  const o = new THREE.Vector3(...from), d = new THREE.Vector3(...aim).sub(o).normalize();
  const hit = new THREE.Raycaster(o, d, 0, 5000).intersectObjects(meshes, false)[0];
  if (!hit?.face) return null;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (n.dot(d) > 0) n.negate();
  return { point: hit.point.toArray(), normal: n.toArray(), distance: hit.distance, glass: hit.object.material.transparent };
}
window.openingFujiHit = (aim, from) => fujiHit(aim, from);
// Top-down / elevation density maps of the scan's splat centres (scan coordinates) for alignment: `openingMap(opts)` → PNG data URL.
window.openingMap = ({ plane = 'xz', band = [-0.3, 0.8], range = [-6, 6, -2, 9], px = 60, minOpacity = .3 } = {}) => {
  const [a0, a1, b0, b1] = range, W = Math.round((a1 - a0) * px), H = Math.round((b1 - b0) * px), bins = new Float32Array(W * H);
  splat.packedSplats.forEachSplat((i, c, sc, q, o) => {
    if (o < minOpacity) return;
    const [u, v, w] = plane === 'xz' ? [c.x, c.z, c.y] : plane === 'xy' ? [c.x, c.y, c.z] : [c.z, c.y, c.x];
    if (w < band[0] || w > band[1]) return;
    const x = Math.floor((u - a0) * px), y = Math.floor((b1 - v) * px);
    if (x >= 0 && x < W && y >= 0 && y < H) bins[y * W + x]++;
  });
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = cv.getContext('2d'), img = g.createImageData(W, H);
  for (let k = 0; k < bins.length; k++) { const v = Math.min(255, Math.log1p(bins[k]) * 60); img.data.set([v, v, v, 255], k * 4); }
  g.putImageData(img, 0, 0); g.fillStyle = '#f00';
  for (let u = Math.ceil(a0); u <= a1; u++) g.fillRect((u - a0) * px, 0, 1, H); g.fillStyle = '#0a0';
  for (let v = Math.ceil(b0); v <= b1; v++) g.fillRect(0, (b1 - v) * px, W, 1);
  return cv.toDataURL('image/png');
};
window.openingConfig = over => {
  if (over && roomMode === 'scan') {
    cfg = scanCfg = merge(scanCfg, over);
    applyAlignment();
    if (over.scan?.maxScale) pruneLarge();
  }
  return cfg;
};

// ── Align panel (key A, or ?align) ───────────────────────────────────────────
const FIELDS = [
  ['スキャン補正', [['scan', 'rotX', '回転 X', -180, 180, 1], ['scan', 'rotY', '回転 Y', -180, 180, 1], ['scan', 'rotZ', '回転 Z', -180, 180, 1], ['scan', 'scale', '縮尺', .1, 3, .01]]],
  ['窓（スキャン内）', [['window', 'x', '中心 X', -10, 10, .01], ['window', 'y', '中心 Y', -5, 5, .01], ['window', 'z', '中心 Z', -10, 10, .01], ['window', 'yaw', '外向き', -180, 180, 1], ['window', 'width', '幅', .2, 6, .01], ['window', 'height', '高さ', .2, 4, .01]]],
  ['カメラ経路', [['path', 'dist', '開始距離', .5, 15, .05], ['path', 'side', '横ずれ', -3, 3, .05], ['path', 'eye', '目線高さ', -1.5, 1.5, .01], ['path', 'fly', '飛行高さ', -1.5, 2, .01], ['path', 'look', '開始の向き', -180, 180, 1], ['path', 'pitch', '開始の俯角', -40, 20, 1], ['path', 'fov', '室内画角', 35, 90, 1]]],
  ['富士ビルの窓', [['city', 'bearing', '方位', -180, 180, 1], ['city', 'height', '高さ', 20, 190, 1], ['city', 'lateral', '横位置', -100, 100, 1], ['city', 'out', '飛び出し', 20, 300, 1], ['city', 'rise', '上昇', -40, 120, 1], ['city', 'turn', '旋回方向', -1, 1, 2], ['city', 'fly', '飛行秒数', 2, 8, .1]]],
  ['窓の抜き', [['hole', 'inset', '手前側', -.3, .3, .01], ['hole', 'soft', 'ぼかし', 0, .5, .01], ['hole', 'corridor', '手前の浮遊除去', 0, 4, .05]]],
];
function buildPanel() {
  const panel = document.getElementById('panel');
  panel.innerHTML = `<h2>タイムライン</h2><label>時間<input type=range id=scrub min=0 max=${duration()} step=.01 value=0><input type=number id=scrubN step=.1 value=0></label>
    <div class=row><button id=bPlay>▶ 再生</button><button id=bOrbit>自由視点</button><button id=bExport>書き出し</button><button id=bReset>初期値</button></div>
    <div class=hint>H：スキャン／ホロ切替 ／ A：パネル開閉 ／ Space：再生${roomMode === 'scan' ? ' ／ M：標記モード' : ''}</div>
    <h2>スキャンファイル</h2><input type=file id=file accept=".spz,.ply,.splat,.ksplat,.sog"><div class=hint>.spz / .ply をここに読み込むか、画面にドロップ</div>`;
  panel.querySelector('#bExport').disabled = roomMode === 'holo';
  panel.querySelector('#bReset').disabled = roomMode === 'holo';
  for (const [title, rows] of roomMode === 'scan' ? FIELDS : []) {
    panel.insertAdjacentHTML('beforeend', `<h2>${title}</h2>`);
    for (const [group, key, label, min, max, step] of rows) {
      const row = document.createElement('label');
      row.innerHTML = `${label}<input type=range min=${min} max=${max} step=${step}><input type=number step=${step}>`;
      const [range, num] = row.querySelectorAll('input');
      range.value = num.value = cfg[group][key];
      const set = v => { if (group === 'window' && key === 'y') { const d = Number(v) - cfg.window.y; cfg.path.eye -= d; cfg.path.fly -= d; } // heights stay tied to the scan origin
        cfg[group][key] = Number(v); range.value = num.value = v; applyAlignment(); save(); };
      range.oninput = () => set(range.value); num.onchange = () => set(num.value);
      panel.appendChild(row);
    }
  }
  const scrub = panel.querySelector('#scrub'), scrubN = panel.querySelector('#scrubN');
  const seek = v => { scrubT = Number(v); scrub.value = scrubN.value = scrubT; mode = 'align'; orbit.enabled = false; gizmo.visible = true; };
  scrub.oninput = () => seek(scrub.value); scrubN.onchange = () => seek(scrubN.value);
  panel.querySelector('#bPlay').onclick = play;
  panel.querySelector('#bOrbit').onclick = () => { mode = 'align'; orbit.enabled = true; gizmo.visible = true; camera.position.set(0, .3, 3); orbit.target.set(0, 0, 0); camera.fov = 60; camera.updateProjectionMatrix(); };
  panel.querySelector('#bExport').onclick = () => {
    const json = JSON.stringify({ ...cfg, splat: typeof cfg.splat === 'string' ? cfg.splat : DEFAULTS.splat }, null, 2);
    navigator.clipboard?.writeText(json).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([json + '\n'], { type: 'application/json' })), download: 'alignment.json' }); a.click();
    log('alignment.json を書き出しました（opening/ に置くと既定値になります）');
  };
  panel.querySelector('#bReset').onclick = () => { try { localStorage.removeItem(STORE); } catch {} location.reload(); };
  panel.querySelector('#file').onchange = e => e.target.files[0] && openFile(e.target.files[0]);
}
const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ ...cfg, splat: typeof cfg.splat === 'string' ? cfg.splat : undefined })); } catch { /* per-viewer convenience */ } };
async function openFile(file) {
  try {
    await readScanConfig();
    scanCfg.scan.rotX = 0; // Scaniverse exports are y-up
    if (await loadSplat(file)) {
      switchRoom('scan');
      markPts = null; marks = null; mode = 'align'; orbit.enabled = false;
    }
  } catch (e) { log(`読込失敗: ${e.message}`); }
}
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !arrivalPreview) openFile(f); });
addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement) return;
  if (arrivalPreview) { onReplayKey(e); return; }
  if (e.key === 'a' || e.key === 'A') { document.body.classList.toggle('align'); if (alignMode() && mode !== 'play') { mode = 'align'; gizmo.visible = true; } }
  if (e.key === ' ') { e.preventDefault(); play(); }
  if (e.key === 'm' || e.key === 'M') { if (document.body.classList.contains('marking')) document.body.classList.remove('marking'); else openMarks(); }
});


// ── Mark mode (key M): click the start, the first look and the window's two edges on a top-down map of the scan ──────────
// The map is a density image of splat centres (corrected scan coordinates, `mark.band` metres around eye height), so walls,
// furniture and the window gap read as in a floor plan. Scaniverse puts the scan origin where the capture began: start the
// scan at the guest's spot facing the booth and the start mark is already right. Everything else (hole, clean-up, path)
// follows from the marks.
const MARK_STEPS = [['start', '起点（観客の目線）'], ['look', '最初に見る方向（攤位）'], ['left', '窓の端 1'], ['right', '窓の端 2（順不同）'], ['route', '経路（任意・複数クリック）']];
let marks = null, markStep = 0, markPts = null, markView = null;
function scanPoints() {
  if (markPts) return markPts;
  scanRoot.updateMatrix(); const m = scanRoot.matrix, p = new THREE.Vector3(), xs = [], ys = [], zs = [];
  splat.packedSplats.forEachSplat((i, c, sc, q, o) => { if (o < .25) return; p.copy(c).applyMatrix4(m); xs.push(p.x); ys.push(p.y); zs.push(p.z); });
  return markPts = { x: Float32Array.from(xs), y: Float32Array.from(ys), z: Float32Array.from(zs) };
}
const pct = (a, q) => { const s = Float32Array.from(a).sort(); return s[Math.floor(q * (s.length - 1))]; };
function drawMarkMap() {
  const P = scanPoints(), cv = document.getElementById('markMap'), g = cv.getContext('2d'), band = cfg.mark?.band ?? [-.8, .8];
  const x0 = pct(P.x, .02) - .5, x1 = pct(P.x, .98) + .5, z0 = pct(P.z, .02) - .5, z1 = pct(P.z, .98) + .5;
  const scale = Math.min((innerWidth * .62) / (x1 - x0), (innerHeight * .8) / (z1 - z0)), W = Math.round((x1 - x0) * scale), H = Math.round((z1 - z0) * scale);
  cv.width = W; cv.height = H; markView = { x0, z0, scale };
  const bins = new Float32Array(W * H);
  for (let k = 0; k < P.x.length; k++) { if (P.y[k] < band[0] || P.y[k] > band[1]) continue; const u = Math.floor((P.x[k] - x0) * scale), v = Math.floor((P.z[k] - z0) * scale); if (u >= 0 && u < W && v >= 0 && v < H) bins[v * W + u]++; }
  const img = g.createImageData(W, H);
  for (let k = 0; k < bins.length; k++) { const v = Math.min(255, Math.log1p(bins[k]) * 70); img.data.set([v, v, v * 1.05, 255], k * 4); }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(255,255,255,.12)';
  for (let x = Math.ceil(x0); x < x1; x++) { g.beginPath(); g.moveTo((x - x0) * scale, 0); g.lineTo((x - x0) * scale, H); g.stroke(); }
  for (let z = Math.ceil(z0); z < z1; z++) { g.beginPath(); g.moveTo(0, (z - z0) * scale); g.lineTo(W, (z - z0) * scale); g.stroke(); }
  const at = ([x, z]) => [(x - x0) * scale, (z - z0) * scale], dot = (pt, col, r = 6) => { const [u, v] = at(pt); g.fillStyle = col; g.beginPath(); g.arc(u, v, r, 0, 7); g.fill(); };
  g.lineWidth = 3;
  if (marks.start && marks.look) { const [a, b] = [at(marks.start), at(marks.look)]; g.strokeStyle = '#fd4'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); dot(marks.look, '#fd4', 4); }
  if (marks.left && marks.right) {
    const [a, b] = [at(marks.left), at(marks.right)]; g.strokeStyle = '#3df'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    const w = cfg.window, n = [-Math.sin(deg(w.yaw)), -Math.cos(deg(w.yaw))], c = at([w.x, w.z]); g.strokeStyle = '#f83'; g.beginPath(); g.moveTo(...c); g.lineTo(c[0] + n[0] * 40, c[1] + n[1] * 40); g.stroke();
  }
  if (marks.start && marks.left && marks.right) {
    const way = [marks.start, ...(marks.route ?? []), [cfg.window.x, cfg.window.z]].map(at);
    g.strokeStyle = '#e4f'; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(...way[0]); way.slice(1).forEach(q => g.lineTo(...q)); g.stroke(); g.setLineDash([]);
    (marks.route ?? []).forEach(q => dot(q, '#e4f', 5));
  }
  if (marks.left) dot(marks.left, '#3df'); if (marks.right) dot(marks.right, '#3df');
  if (marks.start) dot(marks.start, '#4f6', 7);
  document.getElementById('markHint').textContent = markStep === 4 ? 'クリック：経路の通過点を順に（起点→窓）。不要なら M で閉じる' : markStep < MARK_STEPS.length ? `クリック：${MARK_STEPS[markStep][1]}` : '完了：Space で再生、項目を押して打ち直し';
}
/** Window, path and clean-up from the marks (corrected scan coordinates, metres). */
function solveMarks() {
  const { start, look, left, right } = marks; if (!left || !right || !start) return;
  const cx = (left[0] + right[0]) / 2, cz = (left[1] + right[1]) / 2, ex = right[0] - left[0], ez = right[1] - left[1], width = Math.hypot(ex, ez);
  let nx = ez / width, nz = -ex / width; // perpendicular to the window line; outward = away from the start
  if ((start[0] - cx) * nx + (start[1] - cz) * nz > 0) { nx = -nx; nz = -nz; }
  cfg.window = { ...cfg.window, x: cx, z: cz, yaw: Math.atan2(-nx, -nz) * 180 / Math.PI, width };
  // Start in window-local coordinates: inside = +Z, local x along the window from left to right as seen from inside.
  const dx = start[0] - cx, dz = start[1] - cz, dist = -(dx * nx + dz * nz), side = dx * -nz + dz * nx;
  let lookDeg = cfg.path.look;
  if (look) { const lx = look[0] - start[0], lz = look[1] - start[1], l = Math.hypot(lx, lz) || 1, ux = (lx * -nz + lz * nx) / l, uz = -(lx * nx + lz * nz) / l; lookDeg = Math.atan2(-ux, -uz) * 180 / Math.PI; }
  const toLocal = ([x, z]) => { const ax = x - cx, az = z - cz; return [ax * -nz + az * nx, -(ax * nx + az * nz)]; };
  // Heights follow the scan origin (the phone's height while scanning, where the scan is sharp): eye there, glide 0.3 m above.
  const eye = -cfg.window.y;
  cfg.path = { ...cfg.path, dist, side, look: lookDeg, route: (marks.route ?? []).map(toLocal), eye, fly: eye + .3 };
  cfg.hole = { ...cfg.hole, shape: 'box', corridor: Math.min(2, dist * .4) };
  cfg.scan = { ...cfg.scan, maxScale: cfg.scan.maxScale || .3, pruneNear: Math.min(2, dist * .4) + .5 };
  applyAlignment(); save(); pruneLarge(); buildPanel();
}
function openMarks() {
  if (roomMode !== 'scan' || !splat) return;
  if (!marks && cfg.path.dist && typeof cfg.splat === 'string' && cfg.splat !== DEFAULTS.splat) {
    // A saved alignment (preset or alignment.json): rebuild the window and route marks from it so they can be edited.
    const w = cfg.window, nx = -Math.sin(deg(w.yaw)), nz = -Math.cos(deg(w.yaw)), tx = -nz, tz = nx;
    const toScan = ([lx, lz]) => [w.x + lx * tx - lz * nx, w.z + lx * tz - lz * nz];
    marks = { start: toScan([cfg.path.side, cfg.path.dist]), look: null, left: [w.x - tx * w.width / 2, w.z - tz * w.width / 2], right: [w.x + tx * w.width / 2, w.z + tz * w.width / 2], route: (cfg.path.route ?? []).map(toScan) };
  }
  if (!marks) { marks = { start: [0, 0], look: null, left: null, right: null }; cfg.window.y = -.1; } // Scaniverse origin ≈ phone height; window centre a little below
  markStep = marks.left ? MARK_STEPS.length : 1;
  document.body.classList.add('marking'); drawMarkMap();
}
function initMarks() {
  document.body.insertAdjacentHTML('beforeend', `<div id="mark"><div class="bar"><b>標記モード</b>
    ${MARK_STEPS.map(([k, l], i) => `<button data-step="${i}">${l}</button>`).join('')}<button id="markDone">閉じる（M）</button></div>
    <div id="markHint"></div><canvas id="markMap"></canvas>
    <div class="hint">上から見たスキャン（白＝家具・壁）。窓の高さ・窓台は A パネルの「中心 Y／高さ」で調整。</div></div>`);
  const cv = document.getElementById('markMap');
  cv.addEventListener('click', e => {
    if (markStep >= MARK_STEPS.length || !markView) return;
    const r = cv.getBoundingClientRect(), u = (e.clientX - r.left) * cv.width / r.width, v = (e.clientY - r.top) * cv.height / r.height;
    const pt = [markView.x0 + u / markView.scale, markView.z0 + v / markView.scale];
    if (markStep === 4) (marks.route ??= []).push(pt);
    else {
      marks[MARK_STEPS[markStep][0]] = pt;
      markStep = markStep === 0 && marks.look ? MARK_STEPS.length : markStep + 1;
      if (markStep >= 3 && !marks.right) markStep = 3;
      if (markStep === 4 && marks.route?.length) markStep = MARK_STEPS.length;
    }
    solveMarks(); drawMarkMap();
  });
  document.querySelectorAll('#mark [data-step]').forEach(b => b.onclick = () => { markStep = Number(b.dataset.step); if (markStep === 4) { marks.route = []; solveMarks(); } drawMarkMap(); });
  document.getElementById('markDone').onclick = () => document.body.classList.remove('marking');
}
window.openingMarks = m => { if (roomMode !== 'scan') return cfg; if (!marks) cfg.window.y = -.1; marks = { ...(marks ?? { start: [0, 0] }), ...m }; markStep = MARK_STEPS.length; solveMarks(); return cfg; };

// ── Start ────────────────────────────────────────────────────────────────────
showRoom(roomMode); initMarks();
if (params.has('align')) document.body.classList.add('align');
const [splatResult, , cityResult] = await Promise.allSettled([
  roomMode === 'scan' ? loadSplat(scanCfg.splat) : null,
  // A failed model load leaves `venue` null, so the hologram plays as before.
  params.has('solid') ? prepareVenueRoom().catch(error => console.warn('venue model', error)) : null,
  Promise.race([cityReady, new Promise((_, rej) => setTimeout(() => rej(new Error('city timeout')), 180000))]),
]);
if (cityResult.status === 'fulfilled') city = cityResult.value;
if (mode !== 'skipped') {
  if (!city && alignMode() && splat) {
    veil.classList.add('gone'); mode = 'align'; gizmo.visible = true;
    log('都市なしで調整モード（都市ページが未準備）');
  } else if (!city) {
    skip('都市ページ（DEV の cityPose）が見つかりません');
  } else {
    let fallback = '';
    if (splatResult.status === 'rejected') {
      showRoom('holo');
      fallback = `スキャンなし：ホロで再生（${splatResult.reason?.message ?? splatResult.reason}） ｜ `;
    }
    // The Fuji GLB may still be streaming in. Wait for its facade before falling back to the hero-side window.
    for (let i = 0; i < 40 && mode !== 'skipped' && !placeWindowInCity(); i++) await new Promise(r => setTimeout(r, 250));
    if (mode !== 'skipped' && roomMode === 'scan' && placeWindowInCity(holoCfg.path) && holoWindow.atFuji) {
      // Warm the first H switch while the loading veil still covers both renderers.
      prepareHoloRoom();
      renderer.compile(holo, camera, scene);
      showRoomLayer(roomMode);
    }
    if (mode !== 'skipped') await prepareHoloCity();
    if (mode !== 'skipped' && timeJump) { await prepareTour(); city?.cityTimeJump?.(0, 0); await city?.cityTimeJumpRideReady?.(); await loadGuest(); await warmJourney(); }
    if (mode !== 'skipped') {
      log(fallback + (frameFor(cfg.path).atFuji ? '富士ビルの窓に配置しました' : '富士ビルが見つからないため、hero 後方の窓を使います'));
      renderPlayback(0);
      await new Promise(r => setTimeout(r, 400));
      if (mode !== 'skipped') {
        veil.classList.add('gone');
        roomToggle.disabled = arrivalPreview;
        mode = 'seek';
        if (timeJumpLive) {
          mode = 'tjlive'; renderTimeJumpLive();
          // While a capture pins the clock (openingLiveAt) it also owns the stage: a missing server's reconnects would send `city`.
          connectScreen(surveyUrl(), (event, at) => { if (liveClock === null) onTimeJumpStage(event, at); }, () => {}, event => { live.orbit = event.direction; }, event => onHoloTurn(event, performance.now()), onTuning, mode => { light.mode = mode; }, event => { pan.to = THREE.MathUtils.clamp(Number(event.x) || 0, -1, 1); }, onAnswerPick, onGrip, onAnswerHover);
        } else if (screenLive) {
          mode = 'screen'; renderScreen();
          // `&dev`: the play panel (screenPanel.js) drives the stations through the Vite proxy and shows the stage.
          const panel = params.has('dev') ? (await import('./screenPanel.js')).mountScreenPanel() : null;
          connectScreen(surveyUrl(), (event, at) => { onScreenStage(event, at); panel?.stage(event, at); }, onProposal);
        }
        else if (alignMode()) { mode = 'align'; gizmo.visible = true; }
        else if (!params.has('capture') && !liveStations) {
          if (arrivalPreview) {
            // The wide shot must be visible before the fast push starts.
            await Promise.all(veil.getAnimations().map(animation => animation.finished.catch(() => {})));
            if (mode === 'seek') play();
          } else play();
        }
      }
    }
  }
}
