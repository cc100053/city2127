import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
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
const EAST = 15.55;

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
      // The 2127 sample booths (build_venue.py future_booth) carry their number on a plate floating over the board.
      const future = !featured && x > -8.5 && x < 9;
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
  for (let n = 2; n <= 10; n++) {
    const barX = EAST - 4 - (n - 2) * 5.25;
    if (barX > -8.5 && barX < 9) continue;   // halo lamps replace the bars in the 2127 sample zone
    [6.4, 10.45, 14.45].forEach((z, lane) => {
      for (const side of [-1, 1]) {
        const plate = label(`${n}-${'ABC'[lane]}`, '#3a4448', .5, 700);
        plate.position.set(barX + side * .025, FLOOR + 8.835, z);
        plate.rotation.y = side * Math.PI / 2;
        group.add(plate);
      }
    });
  }
  const path = buildRoutePath(new URLSearchParams(location.search).get('path') ?? '4');
  group.add(path.mesh);
  group.userData = { environment, update: path.update };
  return group;
}

// The guest's route from HAL223 to the exit pane (holoCamera's waypoints), set into the carpet three ways
// for rex to choose (`?path=1|2|3|4`):
//   1 brass inlay: two 1.6 cm champagne-metal strips, no light of its own, catching the stage spots;
//   2 light seam: a 2 cm continuous white seam with one slow pulse running toward the window;
//   3 light wash: a 1.1 m soft-edged pool of warm light along the route, fading toward the glass;
//   4 blue strip (rex 12-02): the seam in a deep electric blue, 6 cm, with a halo on the carpet and the pulse kept.
const ROUTE = [[0, 8.75], [1.6, 8.55], [2.9, 7.4], [3.3, 6], [3.3, 4.5], [2.2, 2.8], [-.4, 1.55], [-1, 1.2]];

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
    uniforms: { time, length: { value: length }, wide: { value: wide ? 1 : 0 },
      tint: { value: new THREE.Color(blue ? '#2f7bff' : '#e6f5ff') } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      uniform float time, length, wide;
      uniform vec3 tint;
      varying vec2 vUv;
      void main() {
        float along = vUv.x / length;
        float ends = smoothstep(0., .04, along) * smoothstep(1., .9, along);
        if (wide > .5) {
          // Soft pool: gaussian across the band, gently brighter near the guest, warm white.
          float across = exp(-pow((vUv.y - .5) * 4.2, 2.));
          float level = .2 * across * ends * mix(1., .5, along);
          gl_FragColor = vec4(vec3(1., .93, .82) * level, 1.);
        } else {
          // Seam: steady low glow plus one pulse that runs to the window every 4 s.
          float head = fract(time / 4.) * 1.3 - .15;
          float pulse = exp(-pow((along - head) * 7., 2.));
          float level = (.5 + 3.2 * pulse) * ends;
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
    const both = new THREE.Group(); both.add(halo, mesh);
    return { mesh: both, update: t => { time.value = t; } };
  }
  return { mesh, update: t => { time.value = t; } };
}
