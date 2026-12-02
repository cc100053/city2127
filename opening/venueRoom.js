import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VOTE_TABLET } from './voteLights.js';
import venueUrl from '../asset/models/venue-22f-forum/venue-22f-forum.glb?url';
import monitorUrl from '../asset/models/venue-22f-forum/hal223-monitor.jpg?url';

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
      if (id === 223) return;   // rex's own booth: hal223Dressing()
      const x = BOOTH_X[i];
      // 2127 booths (build_venue.py future_booth) carry their number on a plate floating over the arch.
      const sign = label(`HAL${id}`, '#2c3a40', .62, 700);
      sign.position.set(x, FLOOR + 2.87, z - facing * .35 + facing * .035);
      if (facing === -1) sign.rotation.y = Math.PI;
      group.add(sign);
    });
  }
  group.add(hal223Dressing());
  const path = buildRoutePath(new URLSearchParams(location.search).get('path') ?? '4');
  group.add(path.mesh);
  const tablet = hal223Tablets();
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

// rex's HAL223 booth (build_venue.py hal223_table): the counter faces the window, centre x 0.6, back wall at z 11.32.
const HAL = { x: .6, back: 11.32, top: FLOOR + .9 };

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

/** The booth's two iPads on their stands: A on the guest's left (where the vote lights rise, VOTE_TABLET), B on the
 *  right. Each has a light frame round the screen, white and breathing at rest (R2 drives it from the stations).
 *  Demo timeline as before: A's screen wakes at .6 s and flares as the lights leave at 1.3 s. */
function hal223Tablets() {
  const mesh = new THREE.Group();
  mesh.name = 'HAL223 iPad A/B';
  const tilt = THREE.MathUtils.degToRad(43);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#2a2e33', roughness: .3, metalness: .7 });
  const dark = new THREE.Color('#0b1014'), lit = new THREE.Color('#9fe8c8'), rest = new THREE.Color('#dff4ff');
  const tablets = ['A', 'B'].map(station => {
    const tablet = new THREE.Group();
    tablet.name = `iPad ${station}`;
    const body = new THREE.Mesh(new THREE.BoxGeometry(.2477, .1785, .0064), bodyMat);
    body.position.z = -.0032; body.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(.229, .16), new THREE.MeshBasicMaterial({ color: dark.clone(), toneMapped: false }));
    screen.position.z = .0004;
    // Light frame: a thin bright band just outside the screen glass (the real iPads draw the same frame on screen).
    const outer = new THREE.Shape(), w = .2477 / 2 + .004, h = .1785 / 2 + .004, t = .005;
    outer.moveTo(-w, -h); outer.lineTo(w, -h); outer.lineTo(w, h); outer.lineTo(-w, h); outer.lineTo(-w, -h);
    const hole = new THREE.Path();
    hole.moveTo(-w + t, -h + t); hole.lineTo(-w + t, h - t); hole.lineTo(w - t, h - t); hole.lineTo(w - t, -h + t); hole.lineTo(-w + t, -h + t);
    outer.holes.push(hole);
    const frame = new THREE.Mesh(new THREE.ShapeGeometry(outer), new THREE.MeshBasicMaterial({ color: rest.clone(), toneMapped: false }));
    frame.position.z = .0006;
    tablet.add(body, screen, frame);
    // Screen toward the guest (−Z), leaning back: local +Y runs up and away from the guest.
    tablet.position.set(station === 'A' ? VOTE_TABLET.x : 2 * HAL.x - VOTE_TABLET.x, VOTE_TABLET.y, VOTE_TABLET.z);
    tablet.rotation.set(-(Math.PI / 2 - tilt), Math.PI, 0, 'YXZ');
    mesh.add(tablet);
    return { screen, frame };
  });
  return {
    mesh,
    update(t) {
      const wake = THREE.MathUtils.smoothstep(t, .6, 1), flare = Math.exp(-Math.pow((t - 1.3) / .35, 2));
      tablets[0].screen.material.color.copy(dark).lerp(lit, .25 + .45 * wake).multiplyScalar(1 + 1.6 * flare);
      tablets[1].screen.material.color.copy(dark).lerp(lit, .25);
      tablets.forEach(({ frame }, i) => frame.material.color.copy(rest).multiplyScalar(.65 + .3 * Math.sin(t * 1.6 + i * 2)));
    },
  };
}
