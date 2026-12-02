import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import venueUrl from '../asset/models/venue-22f-forum/venue-22f-forum.glb?url';

// Stylised-real 22F Forum (style round 1, `?solid`): the HAL223 neighbourhood from the Blender GLB, lit by the
// window wall behind the guest. Same window-local metres as holoRoom.js.
const FLOOR = -2.4;
const BOOTH_X = [-18.85, -15.6, -12.35, -5.9, -2.65, .6, 6.85, 10.1];
const ROWS = [
  [5.28, -1, [410, 411, 412, 203, 226, 227, 458, 446]],
  [6.03, 1, [416, 417, 418, 204, 224, 225, 457, 447]],
  [10.97, -1, [422, 423, 424, 205, 222, 223, 456, 449]],
  [11.72, 1, [428, 429, 201, 206, 219, 220, 455, 450]],
  [16.68, -1, [465, 466, 207, 208, 209, 221, 454, 451]],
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

  // Soft north daylight through the window wall behind the guest, a low sky fill, and the hall's own
  // stage spots on the lighting bars (8.75 m up) pooling on the booths, HAL223 brightest.
  const sun = new THREE.DirectionalLight('#dfe8f4', .9);
  sun.position.set(4, 12, -14); sun.target.position.set(0, -2.4, 10);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 60 });
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02;
  group.add(sun, sun.target);
  group.add(new THREE.HemisphereLight('#cfdbe8', '#26303c', .55));
  const spot = (x, z, tx, tz, power, shadow) => {
    const light = new THREE.SpotLight('#fff1dc', power, 0, THREE.MathUtils.degToRad(17), .55, 2);
    light.position.set(x, FLOOR + 8.75, z); light.target.position.set(tx, FLOOR + .9, tz);
    if (shadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.0005; light.shadow.normalBias = .02; }
    group.add(light, light.target);
  };
  spot(.6, 6.4, .6, 10.7, 260, true);        // HAL223
  spot(-2.65, 6.4, -2.65, 10.7, 150, true);  // HAL222
  spot(6.85, 6.4, 6.85, 10.7, 130, false);   // HAL456
  spot(-5.9, 6.4, -5.9, 10.7, 130, false);   // HAL205
  spot(.6, 14.4, .6, 16.4, 110, false);      // back row
  spot(-5.9, 14.4, -5.9, 16.4, 110, false);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  for (const [z, facing, ids] of ROWS) {
    ids.forEach((id, i) => {
      const x = BOOTH_X[i], featured = id === 223;
      const face = z - facing * .35 + facing * .075;
      const sign = label(`HAL${id}`, featured ? '#e8b874' : '#2c3a40', .62, 700);
      sign.position.set(x, FLOOR + 1.89, face);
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
  group.userData = { environment };
  return group;
}
