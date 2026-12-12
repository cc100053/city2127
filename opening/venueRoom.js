import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VOTE_PADS, VOTE_TABLET, VOTE_DEMO, voteLightState } from './voteLights.js';
import venueUrl from '../asset/models/venue-22f-forum/venue-22f-forum.glb?url';
import monitorUrl from '../asset/models/venue-22f-forum/hal223-monitor.jpg?url';
import monitorCityUrl from '../asset/models/venue-22f-forum/hal223-monitor-2127.mp4?url';

// Stylised-real 22F Forum (style round 1, `?solid`): the HAL223 neighbourhood from the Blender GLB, lit by the
// window wall behind the guest. Same window-local metres as holoRoom.js.
const FLOOR = -2.4;
const BOOTH_X = [-31.65, -28.4, -25.15, -18.85, -15.6, -12.35, -5.9, -2.65, .6, 6.85, 10.1, 13.35];
const ROWS = [
  [5.28, -1, [407, 408, 409, 410, 411, 412, 203, 226, 227, 458, 446, 445]],
  [6.03, 1, [413, 414, 415, 416, 417, 418, 204, 224, 225, 457, 447, 448]],
  [10.97, -1, [419, 420, 421, 422, 423, 424, 205, 222, 223, 456, 449, null]],
  [11.72, 1, [425, 426, 427, 428, 429, 201, 206, 219, 220, 455, 450, null]],
  [16.68, -1, [462, 463, 464, 465, 466, 207, 208, 209, 221, 454, 451, 210]],
];

function label(text, color, width, weight = 600) {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.font = `${weight} ${text.length > 11 ? 96 : 150}px "Hiragino Sans", system-ui, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 128, 950);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, .25),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.scale.set(width, width, 1);
  return mesh;
}

// One batched set of dim standby displays. The existing dark GLB inserts remain the bezels.
// Positions follow future_booth in build_venue.py.
function standbyDisplays() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 224;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 224);
  sky.addColorStop(0, '#102435'); sky.addColorStop(1, '#295367');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 224);
  // Quiet contours like the ripples on the bay. No extra copy or animation beside the main monitor.
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    ctx.strokeStyle = i === 4 ? '#8cbfc6' : '#49798b';
    ctx.beginPath(); ctx.moveTo(0, 72 + i * 10);
    ctx.bezierCurveTo(180, 172 + i * 7, 294, -42 + i * 16, 512, 80 + i * 7);
    ctx.stroke();
  }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const screens = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.32, .57),
    new THREE.MeshBasicMaterial({ map, toneMapped: false }), ROWS.length * BOOTH_X.length);
  const pose = new THREE.Object3D();
  screens.count = 0;
  for (const [z, facing, ids] of ROWS) ids.forEach((id, i) => {
    if (id === 223) return;
    pose.position.set(BOOTH_X[i], FLOOR + 1.34, z - facing * (.35 - .075));
    pose.rotation.y = facing < 0 ? Math.PI : 0;
    pose.updateMatrix();
    screens.setMatrixAt(screens.count++, pose.matrix);
  });
  return screens;
}

export async function loadVenueRoom(renderer) {
  const gltf = await new GLTFLoader().loadAsync(venueUrl);
  const group = new THREE.Group();
  group.name = '22F フォーラム（実体）';
  const room = gltf.scene;
  room.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = !/glow|amber|glass/.test(o.name);
    const m = o.material;
    if (m.map) m.map.anisotropy = 8;
    // Keep the woven aisle stripes below the light seam and the tablet in the value hierarchy.
    if (m.name === 'venue_stripe') m.color.set('#63859a');
    if (m.name === 'venue_panel') m.color.set('#c3d3dc');
    if (m.name === 'venue_frost') m.color.set('#d7e8eb');
    if (/glass/.test(o.name)) { m.transparent = true; m.depthWrite = false; }
  });
  group.add(room, standbyDisplays());
  oneCradle(room);

  // North daylight through the window wall, a low sky fill, and stage spots from the lighting bars
  // (8.75 m up) pooling on the booth rows around the guest.
  const sun = new THREE.DirectionalLight('#e4ecf6', 1.1);
  sun.position.set(-4, 14, -16); sun.target.position.set(-6, -2.4, 9);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 18, bottom: -18, near: 1, far: 70 });
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  group.add(sun, sun.target);
  group.add(new THREE.HemisphereLight('#cfdbe8', '#26303c', .6));
  const spot = (x, z, tx, tz, power, shadow) => {
    const light = new THREE.SpotLight('#fff1dc', power, 0, THREE.MathUtils.degToRad(20), .6, 2);
    light.position.set(x, FLOOR + 8.4, z); light.target.position.set(tx, FLOOR + .9, tz);
    if (shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.0005; light.shadow.normalBias = .02; }
    group.add(light, light.target);
  };
  for (const x of [-12.35, -5.9, -2.65, .6, 6.85, 10.1]) {
    spot(x, 8.6, x, 10.9, x === .6 ? 150 : 110, x === .6 || x === -2.65);   // faces of the 222/223 row
    spot(x, 8.6, x, 6.1, 90, false);                                        // faces of the 224/225 row
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  for (const [z, facing, ids] of ROWS) {
    ids.forEach((id, i) => {
      if (id === 223) return;   // rex's own booth: hal223Dressing()
      const x = BOOTH_X[i];
      // 2127 booths (build_venue.py future_booth) carry their number on a plate floating over the arch.
      const sign = label(`HAL${id}`, '#344e5b', .68, 600);
      sign.renderOrder = 1; // draw over the translucent frost
      sign.position.set(x, FLOOR + 2.87, z - facing * .35 + facing * .035);
      if (facing === -1) sign.rotation.y = Math.PI;
      group.add(sign);
    });
  }
  const dressing = hal223Dressing();
  group.add(dressing);
  const path = buildRoutePath(new URLSearchParams(location.search).get('path') ?? '4');
  group.add(path.mesh);
  // `?survey` (stationSync.js): the pads follow the real stations on their own clock instead of a demo timeline.
  const params = new URLSearchParams(location.search);
  const tablet = hal223Tablets(params.get('hal') ?? (params.has('survey') ? 'live' : null));
  group.add(tablet.mesh);
  group.userData = { environment, hal223: tablet, monitor: dressing.userData.monitor, update: t => { path.update(t); tablet.update(t); } };
  return group;
}

// The guest's route from HAL223 to the exit pane (holoCamera's waypoints), set into the carpet three ways
// for rex to choose (`?path=1|2|3|4`):
//   1 brass inlay: two 1.6 cm champagne-metal strips, no light of its own, catching the stage spots;
//   2 light seam: a 2 cm continuous white seam with one slow pulse running toward the window;
//   3 light wash: a 1.1 m soft-edged pool of warm light along the route, fading toward the glass;
//   4 blue strip (rex 12-02): the seam in a deep electric blue, 6 cm, with a halo on the carpet and the pulse kept.
// The last points run the strip under the exit pane to the camera's crossing line (x = 0), where the frame ring starts.
const ROUTE = [[0, 8.75], [1.6, 8.55], [2.9, 7.4], [3.3, 6], [3.3, 4.5], [2.2, 2.8], [-.4, 1.55], [-.5, .75], [0, .15]];
// Window crossing (rex 12-02, option 2): the looping pulse gives way to one launch pulse that runs the whole route ahead
// of the camera, then the light splits at the pane's foot and traces its frame up both sides to meet at the top just
// before the camera passes through at 7 s. Outside, holoPortal.ts lights the same blue on the city's frame; nothing
// leaves the window (the vote lights carry the flight out, rex 12-02).
const LAUNCH = [4.95, 6.15], TRACE = [6.15, 6.85], RING_FADE = [10.8, 12.2];
// Exit pane in window-local metres (holoCamera FUJI_EXIT.bounds), the ring set a little inside it, just indoors.
const PANE = { left: -4.31, right: 1.31, bottom: -2.24, top: 5.99 }, RING_INSET = .12, RING_Z = .16;

function ribbon(curve, width, y, segments = 240, offset = 0) {
  const positions = [], uvs = [], index = [];
  const length = curve.getLength();
  for (let i = 0; i <= segments; i++) {
    const u = i / segments, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const nx = -t.z * width / 2, nz = t.x * width / 2;
    const ox = -t.z * offset, oz = t.x * offset;
    positions.push(p.x + ox + nx, y, p.z + oz + nz, p.x + ox - nx, y, p.z + oz - nz);
    uvs.push(u * length, 0, u * length, 1);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return { geometry, length };
}

function buildRoutePath(mode) {
  const curve = new THREE.CatmullRomCurve3(ROUTE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const time = { value: 0 };
  if (mode === '1') {
    // Two fine strips 7 cm apart, like a hotel-lobby inlay.
    const material = new THREE.MeshStandardMaterial({ color: '#cbb48a', metalness: .95, roughness: .25, side: THREE.DoubleSide });
    const mesh = new THREE.Group();
    for (const offset of [-.035, .035]) {
      const strip = new THREE.Mesh(ribbon(curve, .016, FLOOR + .005, 240, offset).geometry, material);
      strip.receiveShadow = true;
      mesh.add(strip);
    }
    return { mesh, update() {} };
  }
  const wide = mode === '3', blue = mode === '4';
  const { geometry, length } = ribbon(curve, wide ? 1.1 : blue ? .06 : .02, FLOOR + .006);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { time, length: { value: length }, wide: { value: wide ? 1 : 0 }, blue: { value: blue ? 1 : 0 },
      tint: { value: new THREE.Color(blue ? '#2f7bff' : '#e6f5ff') } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform float time, length, wide, blue;
      uniform vec3 tint;
      varying vec2 vUv;
      void main() {
        float along = vUv.x / length;
        // The blue strip runs on into the frame ring, so only its start fades.
        float ends = smoothstep(0., .04, along) * (blue > .5 ? 1. : smoothstep(1., .9, along));
        if (wide > .5) {
          // Soft pool: gaussian across the band, gently brighter near the guest, warm white.
          float across = exp(-pow((vUv.y - .5) * 4.2, 2.));
          float level = .2 * across * ends * mix(1., .5, along);
          gl_FragColor = vec4(vec3(1., .93, .82) * level, 1.);
        } else {
          // Seam: steady low glow plus one pulse that runs to the window every 4 s. Before the crossing the loop
          // fades and a brighter launch pulse runs the route once; the window end stays lit after it.
          float head = fract(time / 4.) * 1.3 - .15;
          float loop = 1. - blue * smoothstep(${(LAUNCH[0] - .4).toFixed(2)}, ${LAUNCH[0].toFixed(2)}, time);
          float pulse = exp(-pow((along - head) * 7., 2.)) * loop;
          float launchHead = (time - ${LAUNCH[0].toFixed(2)}) / ${(LAUNCH[1] - LAUNCH[0]).toFixed(2)} * 1.1 - .05;
          float launch = exp(-pow((along - launchHead) * 9., 2.)) * step(time, ${(LAUNCH[1] + .4).toFixed(2)});
          float wake = .8 * smoothstep(launchHead, launchHead - .25, along) * step(${LAUNCH[0].toFixed(2)}, time);
          float level = (.5 + 3.2 * pulse + blue * (4.5 * launch + wake)) * ends;
          gl_FragColor = vec4(tint * level, 1.);
        }
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  if (blue) {
    // A soft blue spill either side of the strip, as if the light sits just under the carpet.
    const halo = new THREE.Mesh(ribbon(curve, .8, FLOOR + .005).geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
      uniforms: { length: { value: length } },
      vertexShader: material.vertexShader,
      fragmentShader: `
        uniform float length;
        varying vec2 vUv;
        void main() {
          float along = vUv.x / length;
          float ends = smoothstep(0., .04, along) * smoothstep(1., .9, along);
          float across = exp(-pow((vUv.y - .5) * 7., 2.));
          gl_FragColor = vec4(vec3(.18, .45, 1.) * .22 * across * ends, 1.);
        }`,
    }));
    const both = new THREE.Group(); both.add(halo, mesh, frameRing(time, material.vertexShader));
    return { mesh: both, update: t => { time.value = t; } };
  }
  return { mesh, update: t => { time.value = t; } };
}

// The exit pane's frame ring: from the strip's end on the floor up to the pane's foot, then round both sides to meet at
// the top centre. `u` runs 0→1 along each half, so both halves arrive together whatever the pane's offset.
function frameRing(time, vertexShader) {
  const l = PANE.left + RING_INSET, r = PANE.right - RING_INSET, b = PANE.bottom + RING_INSET, t = PANE.top - RING_INSET;
  const positions = [], uvs = [], half = .06;
  for (const side of [[[0, FLOOR + .006], [0, b], [l, b], [l, t], [0, t]], [[0, FLOOR + .006], [0, b], [r, b], [r, t], [0, t]]]) {
    const lengths = side.slice(1).map(([x, y], i) => Math.hypot(x - side[i][0], y - side[i][1]));
    const total = lengths.reduce((a, c) => a + c, 0);
    let run = 0;
    side.slice(1).forEach(([x1, y1], i) => {
      const [x0, y0] = side[i], dx = (x1 - x0) / lengths[i], dy = (y1 - y0) / lengths[i];
      // Each quad overhangs its ends by half the width so the corners close.
      const a = [x0 - dx * half, y0 - dy * half], c = [x1 + dx * half, y1 + dy * half], nx = -dy * half, ny = dx * half;
      const u0 = run / total, u1 = (run + lengths[i]) / total;
      for (const [[x, y], u, v] of [[a, u0, 0], [c, u1, 0], [c, u1, 1], [a, u0, 0], [c, u1, 1], [a, u0, 1]]) {
        positions.push(x + (v ? nx : -nx), y + (v ? ny : -ny), RING_Z);
        uvs.push(u, v);
      }
      run += lengths[i];
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const ring = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { time }, vertexShader,
    fragmentShader: `
      uniform float time;
      varying vec2 vUv;
      void main() {
        float head = (time - ${TRACE[0].toFixed(2)}) / ${(TRACE[1] - TRACE[0]).toFixed(2)};
        float lit = smoothstep(head + .01, head - .01, vUv.x);
        float front = exp(-pow((vUv.x - head) / .05, 2.)) * step(0., head) * step(head, 1.08);
        float fade = 1. - smoothstep(${RING_FADE[0].toFixed(1)}, ${RING_FADE[1].toFixed(1)}, time);
        float core = 1. - abs(vUv.y - .5) * 1.6;
        gl_FragColor = vec4(mix(vec3(.18, .48, 1.), vec3(.75, .88, 1.), front) * (2.4 * lit + 5. * front) * core * fade, 1.);
      }`,
  }));
  ring.name = 'exit-frame-ring';
  ring.frustumCulled = false;
  return ring;
}

// rex's HAL223 booth (build_venue.py hal223_table): the counter faces the window, centre x 0.6, back wall at z 11.32.
const HAL = { x: .6, back: 11.32, top: FLOOR + .9 };

/** One pad, one cradle (rex 2026-12-12): the GLB still has build_venue.py's two pad cradles, 0.6 m either side of the counter's
 *  centre, merged into the booth's meshes. At load the right one (x 1.2) moves to the centre under the pad and the left one (x 0)
 *  folds to a point, so the booth needs no rebuild. ponytail: a re-export of the venue should drop the second cradle itself. */
function oneCradle(room) {
  const z = VOTE_TABLET.z + .01, inv = new THREE.Matrix4(), p = new THREE.Vector3();
  const inPuck = (x0, v) => Math.abs(v.x - x0) < .17 && Math.abs(v.z - z) < .115 && v.y > HAL.top - .002 && v.y < HAL.top + .031;
  room.updateMatrixWorld(true);
  room.traverse(o => {
    if (!o.isMesh || !/^(hal_body|venue_metal)/.test(o.name) && !/^(hal_body|venue_metal)/.test(o.material?.name ?? '')) return;
    const position = o.geometry.attributes.position;
    inv.copy(o.matrixWorld).invert();
    let moved = 0;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      if (inPuck(HAL.x + .6, p)) p.x -= .6;
      else if (inPuck(HAL.x - .6, p)) p.set(HAL.x - .6, HAL.top, z);
      else continue;
      p.applyMatrix4(inv); position.setXYZ(i, p.x, p.y, p.z); moved++;
    }
    if (moved) { position.needsUpdate = true; o.geometry.computeBoundingSphere(); o.geometry.computeBoundingBox(); }
  });
}

/** Caption bar text, the cabinet's name badge and the 65" monitor's picture (the shared screen's hero view). */
function hal223Dressing() {
  const group = new THREE.Group();
  group.name = 'HAL223 キャプション・モニター';
  const canvas = document.createElement('canvas'); canvas.width = 2048; canvas.height = 208;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f8ff'; ctx.font = '700 92px "Hiragino Sans", system-ui, sans-serif';
  ctx.fillText('Mind craft ― 選択の積み重ねでつくる都市 ―', 1024, 80, 1960);
  ctx.fillStyle = '#8fdcff'; ctx.font = '500 34px "Hiragino Sans", system-ui, sans-serif';
  ctx.fillText('「マイン」ではなく「マインド」クラフト　この町お台場の未来をあなたの選択で変えていこう！100年後の街は個人が決める！', 1024, 162, 1960);
  const plane = (map, w, h, x, y, z) => {
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    mesh.position.set(x, y, z); mesh.rotation.y = Math.PI;   // faces the window side, where the guest stands
    group.add(mesh);
    return mesh;
  };
  plane(new THREE.CanvasTexture(canvas), 1.96, .19, HAL.x, FLOOR + 2, HAL.back - .1145).material.transparent = true;
  const screen = plane(new THREE.TextureLoader().load(monitorUrl), 1.428, .803, HAL.x, FLOOR + 1.4165, HAL.back - .0905);
  screen.material.color.setScalar(.85);
  screen.name = 'HAL223 モニター';
  group.userData.monitor = screen;
  const badge = label('HAL223', '#9fe2ff', .44, 700);
  badge.position.set(HAL.x + .7, FLOOR + .72, HAL.back - .7 + .02 - .0125);
  badge.rotation.y = Math.PI;
  group.add(badge);
  // rex 12-02 "a little more light": a soft cool key over the guest's head onto the counter and wall, and a cyan
  // spill from the counter's lit edge onto the carpet in front of it.
  const key = new THREE.SpotLight('#eaf4ff', 30, 0, THREE.MathUtils.degToRad(30), .75, 2);
  key.position.set(HAL.x, FLOOR + 4.2, HAL.back - 2.4); key.target.position.set(HAL.x, FLOOR + 1.1, HAL.back - .3);
  const spill = new THREE.PointLight('#5fd8ff', .6, 2.2, 2);
  spill.position.set(HAL.x, FLOOR + .2, HAL.back - 1.3);
  group.add(key, key.target, spill);
  return group;
}

// Station light language (rex 12-02): the same colours will be drawn on the real iPads (R3).
const PHASES = {
  idle: { color: '#dff4ff', level: .7, breathe: .25, screen: .35 },
  answering: { color: '#38d6ff', level: 1.3, breathe: .15, screen: 1 },
  sent: { color: '#2f6bff', level: 1.8, breathe: 0, screen: 1 },
  result: { color: '#2f6bff', level: 1.4, breathe: .1, screen: .9 },
};
// Seconds after a send: the light's lap of the pad edge; the particles lift off the glass over EMIT seconds, swirl up
// round the rising vote lights and trail them along the camera's route out of the window (rex 12-02: they lead the
// view out to the real city, not to the monitor). TRAIL is how far behind its light the last particle runs.
const LAP = .45, EMIT = .6;
export const TRAIL = .9;
/** Half width and height of a resident pad's glass (m). */
const PAD = { W: .13, H: .095 };

/** Demo timelines for the opening (`?hal=` picks one); R3 replaces them with the stations' live events.
 *  default: A answers, sends at .55 s (its lights rise at 1 s), shows the result colour from 2 s; B rests.
 *  both: B sends too, its particles rise in their own plume. */
function demoEvents(mode) {
  const a = [['answering', 0], ['sent', .55], ['result', 2, VOTE_DEMO.color]];
  if (mode === 'both') return { A: a, B: [['answering', 0], ['sent', .8], ['result', 2.25, '#ffb347']] };
  if (mode === 'idle' || mode === 'live') return { A: [['idle', 0]], B: [['idle', 0]] };
  return { A: a, B: [['idle', 0]] };
}

export function glowTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d'), g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** Lines of `text` that fit `width` at the context's font, broken anywhere (Japanese has no spaces), at most `max` lines. */
function wrap(ctx, text, width, max) {
  const lines = [''];
  for (const ch of text) {
    const line = lines[lines.length - 1];
    if (ctx.measureText(line + ch).width > width && line) {
      if (lines.length === max) { lines[max - 1] = line.slice(0, -1) + '…'; return lines; }
      lines.push(ch);
    } else lines[lines.length - 1] = line + ch;
  }
  return lines;
}

/** The pad's screen, the iPad's page as the big screen knows it (rex 2026-12-12: the booth's iPad live), in the iPad's own words
 *  (survey/src/ui/hand/ui: page1Register, page2Question, page5Handoff). `draw(page)` repaints only
 *  when the page changes: `{ kind: 'scan' }`, `{ kind: 'question', index, text, options, pick, gold }` (pick: the chosen card or −1,
 *  gold 0…1 its flash; text '' and options [] while the question is not known yet), `{ kind: 'sent' }`; null: the outline. */
function padScreen() {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 752;
  const ctx = canvas.getContext('2d'), font = (weight, size) => `${weight} ${size}px "Hiragino Sans", system-ui, sans-serif`;
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  let shown = undefined;
  const dots = (index, y) => {
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i <= index ? '#9fe8ff' : 'rgba(160,220,255,.3)'; ctx.beginPath(); ctx.arc(452 + i * 40, y, 12, 0, Math.PI * 2); ctx.fill(); }
  };
  const draw = page => {
    const key = JSON.stringify(page && { ...page, gold: page.gold === undefined ? undefined : Math.round(page.gold * 8) });
    if (key === shown) return;
    shown = key;
    ctx.clearRect(0, 0, 1024, 752);
    ctx.fillStyle = 'rgba(8,24,40,.92)'; ctx.fillRect(0, 0, 1024, 752);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = '#e8f8ff'; ctx.font = font(600, 64); ctx.fillText('住民の声', 60, 112);
    ctx.fillStyle = 'rgba(160,220,255,.35)'; ctx.fillRect(60, 156, 904, 5);
    if (page?.kind === 'scan' || page?.kind === 'sent') {
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#bff2ff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(512, 380, 110, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#e8f8ff'; ctx.font = font(600, 56);
      ctx.fillText(page.kind === 'scan' ? '手のひらをかざして住民登録' : '上の画面をご覧ください', 512, 610);
      ctx.fillStyle = '#9fdcff'; ctx.font = font(400, 40);
      ctx.fillText(page.kind === 'scan' ? '2127年の台場へようこそ' : 'あなたの声が、いま街に届いています', 512, 680);
      if (page.kind === 'sent') dots(3, 380);
      else { ctx.fillStyle = 'rgba(160,230,255,.35)'; ctx.beginPath(); ctx.arc(512, 380, 70, 0, Math.PI * 2); ctx.fill(); }
      map.needsUpdate = true;
      return;
    }
    const index = page?.index ?? 2;
    ctx.fillStyle = '#9fdcff'; ctx.font = font(400, 44); ctx.textAlign = 'right'; ctx.fillText(`Q ${index + 1} / 4`, 964, 108);
    ctx.textAlign = 'left'; ctx.fillStyle = '#f2fbff'; ctx.font = font(600, 46);
    if (page?.text) wrap(ctx, page.text, 904, 2).forEach((line, i) => ctx.fillText(line, 60, 236 + i * 62));
    else { ctx.fillStyle = 'rgba(200,240,255,.45)'; ctx.fillRect(60, 200, 700, 30); ctx.fillRect(60, 258, 480, 30); }
    for (let i = 0; i < 3; i++) {
      const x = 60 + i * 308, picked = page?.pick === i, gold = picked ? page.gold ?? 1 : 0;
      ctx.lineWidth = picked ? 10 : 5;
      ctx.strokeStyle = picked ? `rgba(255,${Math.round(214 + 30 * (1 - gold))},${Math.round(120 + 135 * (1 - gold))},1)` : 'rgba(160,220,255,.6)';
      ctx.fillStyle = picked ? `rgba(255,200,90,${(.18 + .3 * gold).toFixed(2)})` : 'rgba(120,200,255,.1)';
      ctx.beginPath(); ctx.roundRect(x, 340, 288, 330, 28); ctx.fill(); ctx.stroke();
      const label = page?.options?.[i];
      if (label) {
        ctx.fillStyle = picked ? '#fff3d6' : '#dff4ff'; ctx.font = font(500, 34);
        wrap(ctx, label, 248, 6).forEach((line, k) => ctx.fillText(line, x + 20, 396 + k * 46));
      } else {
        ctx.fillStyle = 'rgba(200,240,255,.6)'; ctx.fillRect(x + 40, 560, 196, 20); ctx.fillRect(x + 40, 600, 124, 16);
        ctx.beginPath(); ctx.arc(x + 144, 460, 66, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(200,240,255,.6)'; ctx.lineWidth = 6; ctx.stroke();
      }
    }
    dots(index - 1 + (page?.pick >= 0 ? 1 : 0), 712);
    map.needsUpdate = true;
  };
  draw(null);
  return { map, draw };
}

// The vote-light trails, per vote light: [particles, size (m), brightness]: fine sparks and larger soft motes.
export const TRAIL_CLOUDS = [[96, .03, 3.5], [20, .075, 1.4]];
const hash = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** One trail cloud's particles for the four lights (light i % 4): its lag behind its light, the spot on the pad's glass it lifts
 *  from, and its own swirl. Shared with opening/rideLights.js, which carries the same particles on out of the glass. */
export const trailSeeds = perLight => Array.from({ length: 4 * perLight }, (_, i) => ({
  light: i % 4, lag: TRAIL * Math.pow(hash(i), 1.4), at: [(hash(i + 1) - .5) * 1.7 * PAD.W, (hash(i + 2) - .5) * 1.7 * PAD.H],
  angle: hash(i + 3) * Math.PI * 2, radius: .03 + .11 * hash(i + 4), spin: (2.2 + 2 * hash(i + 5)) * (hash(i + 6) < .5 ? -1 : 1),
  lift: .6 + .6 * hash(i + 7), twinkle: 9 + 14 * hash(i + 8),
}));
/** A cloud of `count` glow points; vertex colours carry the fade. Additive in colour only: alpha stays as it was, so over the
 *  window hole (alpha 0, the city shows through) the particles add light instead of printing dark specks. */
export function trailPoints(count, size, map) {
  const points = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ size, map, vertexColors: true,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    toneMapped: false }));
  // Limit a mote crossing the lens to 6% of the frame height instead of a full-screen wash.
  points.material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <logdepthbuf_vertex>', `
      gl_PointSize = min(gl_PointSize, .12 * scale);
      #include <logdepthbuf_vertex>`);
  };
  points.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  points.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  points.frustumCulled = false;
  return points;
}

const additive = (color, map) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity: 0, depthWrite: false,
  blending: THREE.AdditiveBlending, toneMapped: false });

function roundedRect(w, h, r) {
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r); shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h); shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);
  return shape;
}

/** Rounded frame band from (w, h) inward by t. */
function frameShape(w, h, t, r = 0) {
  const outer = r ? roundedRect(w, h, r) : roundedRect(w, h, 1e-4);
  const inner = roundedRect(w - t, h - t, Math.max(1e-4, r - t));
  outer.holes.push(new THREE.Path(inner.getPoints(8).reverse()));
  return new THREE.ShapeGeometry(outer, 8);
}

/** Point at fraction f round a w x h rectangle (pad-local), from bottom-centre toward the guest's right, then up. */
function aroundFrame(f, w, h) {
  let d = ((f % 1) + 1) % 1 * 4 * (w + h);
  const legs = [[w, 1, 0, 0, -h], [2 * h, 0, 1, w, -h], [2 * w, -1, 0, w, h], [2 * h, 0, -1, -w, h], [w, 1, 0, -w, -h]];
  for (const [len, dx, dy, x0, y0] of legs) {
    if (d <= len) return [x0 + dx * d, y0 + dy * d];
    d -= len;
  }
  return [0, -h];
}

/** The booth's resident pad (rex 12-02, Gemini target A): a glass pad floating tilted 50° toward the guest (for
 *  hand gestures) over a dark cradle, with a light ring round its edge, an oval halo and a light pool on the counter.
 *  One pad, centred on the counter (rex 2026-12-12; the vote lights rise from it, VOTE_TABLET); station A's events drive it
 *  (the legacy B station has no pad of its own). The ring shows the station's
 *  phase (PHASES). A send runs a light once round the pad; then particles lift off the glass, swirl up round the
 *  rising vote lights (voteLights.js) and trail them out of the window. `events` drive it,
 *  `{ A: [[phase, at, colour?], ...], B }`: a demo timeline (opening time) or, from R3, live events (`push`). */
function hal223Tablets(mode) {
  const mesh = new THREE.Group();
  mesh.name = 'HAL223 パッド';
  const tilt = THREE.MathUtils.degToRad(50);
  const glow = glowTexture(), padPage = padScreen(), screenMap = padPage.map;
  const { W, H } = PAD, R = .018;
  const top = HAL.top, foot = new THREE.Vector3(HAL.x, top + .02, HAL.back - .25);
  const glassMat = new THREE.MeshStandardMaterial({ color: '#a9dcff', roughness: .08, metalness: .2, transparent: true, opacity: .35 });
  const tablets = ['A'].map((station, s) => {
    const pad = new THREE.Group();
    pad.name = `パッド ${station}`;
    const glass = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(W, H, R), { depth: .006, bevelEnabled: false, curveSegments: 6 }), glassMat);
    glass.position.z = -.006;
    const screen = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(W - .008, H - .008, R - .006), 6),
      new THREE.MeshBasicMaterial({ map: screenMap, transparent: true, toneMapped: false }));
    // ShapeGeometry UVs are in shape units: map them onto the canvas.
    const uv = screen.geometry.attributes.uv, pos = screen.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + W) / (2 * W), (pos.getY(i) + H) / (2 * H));
    screen.position.z = .0008;
    const ring = new THREE.Mesh(frameShape(W + .004, H + .004, .007, R + .004), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    ring.position.z = .001;
    const halo = new THREE.Mesh(frameShape(W + .03, H + .03, .034, R + .03), additive('#ffffff'));
    halo.position.z = .0005;
    const comet = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1), additive('#ffffff', glow));
    comet.position.z = .002;
    pad.add(glass, screen, ring, halo, comet);
    const x = VOTE_PADS[station];
    pad.position.set(x, VOTE_TABLET.y, VOTE_TABLET.z);
    pad.rotation.set(-(Math.PI / 2 - tilt), Math.PI, 0, 'YXZ');
    // Oval halo ring hovering round the pad's foot, and the light pool on the counter under it.
    const oval = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 64).rotateX(-Math.PI / 2), additive('#ffffff'));
    oval.scale.set(.2, 1, .13); oval.position.set(x, top + .045, VOTE_TABLET.z + .01);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), additive('#ffffff', glow));
    pool.scale.set(.32, 1, .22); pool.position.set(x, top + .031, VOTE_TABLET.z + .01);
    mesh.add(pad, oval, pool);
    return { station, s, pad, screen, ring, halo, comet, oval, pool, x };
  });
  // Particles: per station, four trails (one per vote light) of sparks and motes. Each has its light, its lag behind
  // it, a spot on the glass it lifts from, and its own swirl. Vertex colours carry the fade (additive: black is unseen).
  const particles = (perLight, size, bright) => {
    const seeds = trailSeeds(perLight), points = trailPoints(tablets.length * seeds.length, size, glow);
    mesh.add(points);
    return { seeds, bright, points };
  };
  const clouds = TRAIL_CLOUDS.map(([perLight, size, bright]) => particles(perLight, size, bright));
  const blue = new THREE.Color('#4f8dff'), tint = new THREE.Color(), lightColor = new THREE.Color(), onPad = new THREE.Vector3();
  const lightsAt = new Map();
  // Big screen (`?screen`): the send being flown out ({ station, sentAt, exitAt, color }, `flight()`), else null.
  let flight = null;
  // The time jump (`carry`): the lights keep their own colours and the trails stay on to the glass, where opening/rideLights.js
  // carries them on through the ride with these same seeds.
  let carry = undefined;
  const lightPos = t => {   // vote light positions at t (window-local), memoised per frame
    const key = Math.round(t * 240);
    const options = flight ? { padX: tablets[0].x, color: flight.color, exit: true } : carry;
    if (!lightsAt.has(key)) lightsAt.set(key, voteLightState(Math.max(0, t), null, options));
    return lightsAt.get(key);
  };

  const events = demoEvents(mode), live = mode === 'live';
  const lastEvent = (list, t) => list.reduce((best, e) => e[1] <= t ? e : best, null);
  const lastSend = (list, t) => list.reduce((best, e) => e[0] === 'sent' && e[1] <= t ? e[1] : best, -Infinity);
  const color = new THREE.Color(), white = new THREE.Color('#ffffff'), p = new THREE.Vector3();
  const smooth = THREE.MathUtils.smoothstep;
  return {
    mesh,
    /** Add a station event at time `at` on the clock `update` is driven with (live: `clock()`). */
    push(station, phase, at, colour) { events[station] = [...(events[station] ?? []), [phase, at, colour]]; },
    /** Live (R3, stationSync.js): replace a station's events, `[[phase, at, colour?], ...]` on `clock()`. */
    set(station, list) { events[station] = list; },
    live,
    /** Live pads keep their own clock (seconds): the opening's time restarts on play and stands still when held. */
    clock: () => performance.now() / 1000,
    /** Big screen: a send flying out. `station` 'A'/'B'; `sentAt` on `clock()`; `exitAt(clock)` the opening time of the
     *  fly-out at that moment (its vote lights); `color` the result light's. Its particles swirl round those lights and
     *  trail them out of the glass (the R2b look, on the flight's clock); null ends it. */
    flight(next) { flight = next; },
    /** The time jump: `options` (voteLightState's, the four colours) for the lights the trails follow, kept on to the glass. */
    carry(options) { carry = options; },
    /** The iPad's page as the big screen knows it (padScreen's `draw`). */
    page: padPage.draw,
    update(t) {
      if (live) t = performance.now() / 1000;
      for (const tab of tablets) {
        const list = events[tab.station] ?? [];
        const [phase, at, tint] = lastEvent(list, t) ?? ['idle', 0];
        const flown = Boolean(flight);
        const look = PHASES[phase], age = t - at, sent = flown ? t - flight.sentAt : t - lastSend(list, t);
        color.set(look.color);
        if (phase === 'result' && tint) color.lerp(new THREE.Color(tint), smooth(age, 0, .8));
        let level = look.level + look.breathe * Math.sin(t * 1.6 + tab.s * 2);
        const burst = phase === 'sent' || phase === 'result' ? Math.exp(-Math.max(0, sent) / .45) : 0;
        level += 1.6 * burst;
        tab.pad.position.y = VOTE_TABLET.y + .003 * Math.sin(t * 1.9 + tab.s * 1.7);   // the pad floats
        tab.ring.material.color.copy(color).multiplyScalar(level);
        tab.halo.material.color.copy(color).multiplyScalar(1.6);
        tab.halo.material.opacity = Math.min(1, .3 + .35 * (level - .6));
        tab.oval.material.color.copy(color).multiplyScalar(1.4);
        tab.oval.material.opacity = Math.min(1, .35 + .3 * (level - .6));
        tab.pool.material.color.copy(color);
        tab.pool.material.opacity = Math.min(.9, .25 + .25 * (level - .6));
        tab.screen.material.color.setScalar(look.screen).lerp(white, .6 * burst).multiplyScalar(1 + burst);
        const lap = sent >= 0 && sent < LAP + .15;
        tab.comet.visible = lap;
        if (lap) {
          const [cx, cy] = aroundFrame(Math.min(1, sent / LAP), W + .0005, H + .0005);
          tab.comet.position.set(cx, cy, .002);
          tab.comet.material.color.set('#9fc4ff').multiplyScalar(3);
          tab.comet.material.opacity = 1 - smooth(sent, LAP, LAP + .15);
        }
        tab.sent = sent;
        tab.flown = flown;
      }
      lightsAt.clear();
      for (const { seeds, bright, points } of clouds) {
        const pos = points.geometry.attributes.position.array, col = points.geometry.attributes.color.array;
        for (const tab of tablets) {
          const base = tab.s * seeds.length;
          seeds.forEach((seed, i) => {
            const k = (base + i) * 3, sent = tab.sent, emerge = sent - seed.lag * EMIT / TRAIL;
            if (!(sent >= 0 && emerge >= 0 && sent < 9)) { col[k] = col[k + 1] = col[k + 2] = 0; return; }
            // Where it lifts from: a spot on the pad's glass.
            onPad.set(seed.at[0], seed.at[1], .004).applyEuler(tab.pad.rotation).add(tab.pad.position);
            // Where it swirls: round its vote light, lagging behind it (A); B's own plume simply rises and fades.
            // Live sends have no vote lights to follow yet (the cut to the venue is its own task): both pads plume.
            const tt = t - seed.lag;
            const light = tab.flown ? lightPos(flight.exitAt(tt))[seed.light] : tab.station === 'A' && !live ? lightPos(tt)[seed.light] : null;
            if (light) p.copy(light.pos);
            else p.set(tab.x, VOTE_TABLET.y + .1 + .35 * Math.max(0, sent - seed.lag) * seed.lift, VOTE_TABLET.z);
            const radius = seed.radius * (1 - .7 * smooth(sent, .7, 2.4)) + .012, a = seed.angle + seed.spin * tt;
            p.x += radius * Math.cos(a); p.z += radius * Math.sin(a); p.y += .35 * radius * Math.sin(a * 1.7);
            p.lerpVectors(onPad, p, THREE.MathUtils.smootherstep(emerge, 0, .8));
            pos[k] = p.x; pos[k + 1] = p.y; pos[k + 2] = p.z;
            // Brightness: newest brightest, a twinkle, fading in as it lifts off (B's plume fades out over 2.5 s).
            let level = bright * Math.pow(1 - seed.lag / TRAIL, 1.3) * smooth(emerge, 0, .2) * (.65 + .35 * Math.sin(seed.twinkle * t + seed.angle));
            // The trails go out through the glass with the camera, then leave the vote lights to carry on in the city.
            if (light) level *= Math.min(1, light.level * 1.4 + (1 - smooth(sent, .8, 1.6))) * (tab.flown || carry ? 1 : 1 - smooth(t, 6.4, 7.2));
            else level *= 1 - smooth(sent, 1.2, 2.5);
            tint.copy(blue).lerp(light ? lightColor.set(light.color) : blue, smooth(sent, 1, 2.4));
            col[k] = tint.r * level; col[k + 1] = tint.g * level; col[k + 2] = tint.b * level;
          });
        }
        points.geometry.attributes.position.needsUpdate = points.geometry.attributes.color.needsUpdate = true;
      }
    },
  };
}

/** The booth's 65" monitor (rex 2026-12-12). `mode`:
 *  - 'city' (default): a slowly swinging loop of the 2127 city, 8 s, 1024×576 (`hal223-monitor-2127.mp4`, rex: the city reads better
 *    than the big screen mirrored). Recorded from `/?rotation&nopanel&venue&hour=12` with the whole city on the 2127 side, the camera
 *    swinging ±2.9° round the hero target; its movers jump once a loop. `seek(t)` pins it to the journey clock for captures.
 *  - 'live': the big screen live: `copy(texture)` takes the frame the composer has just drawn (before its output pass, linear HDR)
 *    down to FEED pixels with a 4-tap box filter, so looking at the booth the monitor holds the booth, a mirror in a mirror. The copy
 *    is one small draw a frame (measured in docs/handoffs/pivot-2027-2127.md, WP5).
 *  - 'still': the 2027 hero picture (`hal223-monitor.jpg`). */
export const FEED = [1024, 576];
export function monitorFeed(renderer, screen, mode = 'city') {
  const show = map => {
    if (screen.material.map !== map) { screen.material.map = map; screen.material.needsUpdate = true; }
  };
  if (mode === 'city') {
    const video = Object.assign(document.createElement('video'), { src: monitorCityUrl, muted: true, loop: true, playsInline: true });
    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    video.addEventListener('loadeddata', () => show(texture), { once: true });
    void video.play().catch(() => {});
    return {
      copy() {},
      /** Captures step the journey: the loop follows its clock instead of playing on its own. */
      seek(t) {
        if (!video.paused) video.pause();
        if (video.duration) video.currentTime = (t % video.duration + video.duration) % video.duration;
      },
    };
  }
  if (mode !== 'live') return { copy() {}, seek() {} };
  const target = new THREE.WebGLRenderTarget(...FEED, { type: THREE.HalfFloatType, depthBuffer: false });
  const material = new THREE.ShaderMaterial({
    uniforms: { source: { value: null }, texel: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D source; uniform vec2 texel; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(source, vUv + texel * vec2(-.5, -.5)) + texture2D(source, vUv + texel * vec2(.5, -.5))
          + texture2D(source, vUv + texel * vec2(-.5, .5)) + texture2D(source, vUv + texel * vec2(.5, .5));
        gl_FragColor = vec4(c.rgb * .25, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material), camera = new THREE.OrthographicCamera();
  quad.frustumCulled = false;
  return {
    /** `texture`: the composed frame. Its four taps sit half an output pixel either way, each a bilinear 2 × 2. */
    copy(texture) {
      material.uniforms.source.value = texture;
      material.uniforms.texel.value.set(1 / FEED[0], 1 / FEED[1]);
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(quad, camera);
      renderer.setRenderTarget(before);
      show(target.texture);
    },
    seek() {},
  };
}
