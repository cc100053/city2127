import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VOTE_TABLET } from './voteLights.js';
import venueUrl from '../asset/models/venue-22f-forum/venue-22f-forum.glb?url';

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
    if (/glass/.test(o.name)) { m.transparent = true; m.depthWrite = false; }
  });
  group.add(room);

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
      const x = BOOTH_X[i], featured = id === 223;
      // 2127 booths (build_venue.py future_booth) carry their number on a plate floating over the arch.
      const future = !featured;
      const face = z - facing * .35 + facing * (future ? .035 : .075);
      const sign = label(`HAL${id}`, featured ? '#e8b874' : '#2c3a40', .62, 700);
      sign.position.set(x, FLOOR + (future ? 2.87 : 1.89), face);
      if (facing === -1) sign.rotation.y = Math.PI;
      group.add(sign);
      if (featured) {
        for (const [text, y, color, width] of [['Mind craft', 1.42, '#eef7ff', 1.2], ['選択の積み重ねでつくる都市', 1.16, '#7fd6c4', 1.25]]) {
          const line = label(text, color, width);
          line.position.set(x, FLOOR + y, face - facing * .01);
          if (facing === -1) line.rotation.y = Math.PI;
          group.add(line);
        }
      }
    });
  }
  const path = buildRoutePath(new URLSearchParams(location.search).get('path') ?? '4');
  group.add(path.mesh);
  const tablet = voteTablet();
  group.add(tablet.mesh);
  group.userData = { environment, update: t => { path.update(t); tablet.update(t); } };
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

// Placeholder tablet on HAL223's left-front tabletop corner, where the vote lights rise from (voteLights.js VOTE_TABLET).
// The HAL223 table task replaces it with rex's two-iPad table. Its screen wakes at .6 s and flares as the lights leave.
function voteTablet() {
  const mesh = new THREE.Group();
  mesh.name = 'HAL223 タブレット（仮）';
  const tilt = Math.atan2(.165, .175);   // the hologram tablet's lean, screen toward the guest
  const body = new THREE.Mesh(new THREE.BoxGeometry(.25, .012, .19), new THREE.MeshStandardMaterial({ color: '#1d2329', roughness: .35, metalness: .4 }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(.225, .165).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#0b1014', toneMapped: false }));
  screen.position.y = .0065;
  body.castShadow = true;
  mesh.add(body, screen);
  mesh.position.set(VOTE_TABLET.x, VOTE_TABLET.y, VOTE_TABLET.z);
  mesh.rotation.x = -tilt;   // screen toward the guest (−Z): near edge low, far edge high
  const dark = new THREE.Color('#0b1014'), lit = new THREE.Color('#9fe8c8');
  return {
    mesh,
    update(t) {
      const wake = THREE.MathUtils.smoothstep(t, .6, 1), flare = Math.exp(-Math.pow((t - 1.3) / .35, 2));
      screen.material.color.copy(dark).lerp(lit, .55 * wake).multiplyScalar(1 + 1.6 * flare);
    },
  };
}
