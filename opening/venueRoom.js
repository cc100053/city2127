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
      const face = z - facing * .35 + facing * (future ? .02 : .075);
      const sign = label(`HAL${id}`, featured ? '#e8b874' : '#2c3a40', .62, 700);
      sign.position.set(x, FLOOR + (future ? 2.39 : 1.89), face);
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
    [6.4, 10.45, 14.45].forEach((z, lane) => {
      for (const side of [-1, 1]) {
        const plate = label(`${n}-${'ABC'[lane]}`, '#3a4448', .5, 700);
        plate.position.set(EAST - 4 - (n - 2) * 5.25 + side * .025, FLOOR + 8.835, z);
        plate.rotation.y = side * Math.PI / 2;
        group.add(plate);
      }
    });
  }
  group.userData = { environment };
  return group;
}
