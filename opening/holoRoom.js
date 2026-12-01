import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FUJI_EXIT, HOLO_FLY, HOLO_PATH } from './holoCamera.js';

const teal = '#7fd6c4', tech = '#dff3ff';
const HOLO_AMBER = '#e8b874';
export const HOLO_BACKDROP = '#070b0c';
const floor = -2.4, ceiling = floor + 12;
const west = -33.6, east = 15.55, south = 17.298;
const columns = [-33, -23.35, -20.15, -10.6, -7.4, 2.2, 5.4, 14.95];
const FLOOR_BANDS = [2.08, 5.6];

export const HOLO_ALIGNMENT = {
  window: {
    x: 0, y: 0, z: 0, yaw: 0,
    width: FUJI_EXIT.bounds.right - FUJI_EXIT.bounds.left,
    height: FUJI_EXIT.bounds.top - FUJI_EXIT.bounds.bottom,
  },
  city: { fly: HOLO_FLY },
  path: HOLO_PATH,
};

// Booth centres traced from the four rows on the 22F floor plan, west to east.
const boothX = [-31.65, -28.4, -25.15, -18.85, -15.6, -12.35, -5.9, -2.65, .6, 6.85, 10.1, 13.35];
const boothRows = [
  [.62, 1, [401, 402, 403, 404, 405, 406, 202, 460, 461, 459, 453, 444]],
  [5.28, -1, [407, 408, 409, 410, 411, 412, 203, 226, 227, 458, 446, 445]],
  [6.03, 1, [413, 414, 415, 416, 417, 418, 204, 224, 225, 457, 447, 448]],
  [10.97, -1, [419, 420, 421, 422, 423, 424, 205, 222, 223, 456, 449, null]],
  [11.72, 1, [425, 426, 427, 428, 429, 201, 206, 219, 220, 455, 450, null]],
  [16.68, -1, [462, 463, 464, 465, 466, 207, 208, 209, 221, 454, 451, 210]],
];

export function buildHoloRoom(cfg) {
  const group = new THREE.Group();
  group.name = '22F フォーラム';
  const sweep = { value: 0 };
  const guest = new THREE.Vector3(cfg.path.side, cfg.path.eye, cfg.path.dist);
  const origin = guest.clone();
  const lines = [], points = [], solids = [], fixtures = [], labels = [];
  const obstacles = [];
  const edge = (batch, a, b, color, intensity = 1) => {
    batch.push(...a, ...b);
    batch.colors.push(...color.clone().multiplyScalar(intensity).toArray(), ...color.clone().multiplyScalar(intensity).toArray());
  };
  lines.colors = [];
  const green = new THREE.Color(teal), ice = new THREE.Color(tech), gold = new THREE.Color(HOLO_AMBER);
  const stroke = (a, b, color = green, level = .75) => edge(lines, a, b, color, level);
  const rect = (x, y, z, width, height, color, level) => {
    const a = [x, y, z], b = [x + width, y, z], c = [x + width, y + height, z], d = [x, y + height, z];
    edge(lines, a, b, color, level); edge(lines, b, c, color, level);
    edge(lines, c, d, color, level); edge(lines, d, a, color, level);
  };
  const box = (x, y, z, w, h, d, color = green, level = .7) => {
    const geo = new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const edges = new THREE.EdgesGeometry(geo);
    const pos = edges.getAttribute('position');
    for (let i = 0; i < pos.count; i += 2) {
      edge(lines, [pos.getX(i), pos.getY(i), pos.getZ(i)], [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)], color, level);
    }
    edges.dispose();
    solids.push(geo);
  };
  const obstacle = (name, x, y, z, w, h, d) => obstacles.push({
    name, min: [x - w / 2, y - h / 2, z - d / 2], max: [x + w / 2, y + h / 2, z + d / 2],
  });
  const lightMaterial = (material, range) => {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { sweep, sweepOrigin: { value: origin }, falloff: { value: range } });
      shader.vertexShader = 'varying vec3 roomPoint; varying float roomDepth;\n' + shader.vertexShader
        .replace('#include <project_vertex>', `#include <project_vertex>
          roomPoint = transformed;
          #ifdef USE_INSTANCING
            roomPoint = (instanceMatrix * vec4(roomPoint, 1.0)).xyz;
          #endif
          roomDepth = -mvPosition.z;`);
      shader.fragmentShader = 'varying vec3 roomPoint; varying float roomDepth; uniform float sweep, falloff; uniform vec3 sweepOrigin;\n'
        + shader.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
          float front = sweep - distance(roomPoint, sweepOrigin);
          if (front < -0.8) discard;
          float reveal = smoothstep(-0.8, 0.5, front);
          float pulse = 0.45 * exp(-front * front * 1.6);
          diffuseColor.a *= (reveal + pulse) / (1.0 + roomDepth / falloff);`);
    };
    material.customProgramCacheKey = () => 'holo-sweep';
    return material;
  };
  const additive = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, premultipliedAlpha: true };

  // A pair of vertical piers and their spandrels leave two actual openings in each deep inner column.
  for (const x of columns) {
    box(x, (floor + ceiling) / 2, 0, 1.2, 12, .65, green, .95);
    obstacle('窓柱', x, (floor + ceiling) / 2, 0, 1.2, 12, .65);
    for (const offset of [-.43, .43]) box(x + offset, (floor + ceiling) / 2, 4.28, .34, 12, 1.1, green, .98);
    for (const [bottom, top] of [[floor, 1.95], [3.5, 5.65], [7.3, ceiling]]) {
      box(x, (bottom + top) / 2, 4.28, .52, top - bottom, 1.1, green, .65);
    }
    obstacle('内柱', x, (floor + 1.95) / 2, 4.28, 1.2, 1.95 - floor, 1.1);
  }
  const { left, right, bottom, top } = FUJI_EXIT.bounds;
  for (const y of FLOOR_BANDS) {
    for (const [from, to] of [[west, left], [right, east]]) {
      box((from + to) / 2, y + .36, 2.03, to - from, .72, 4.06, green, .9);
      stroke([from, y + .27, 4.07], [to, y + .27, 4.07], ice, .66);
    }
  }

  // The window opening, its jambs and the next bays share the real curtain wall's rhythm.
  for (const [low, high] of [[floor, bottom], [bottom, top], [top, ceiling]]) {
    for (const y of [low, high]) stroke([west, y, .035], [east, y, .035], green, 1);
    for (const x of [-32.4, -28.2, -24, -19.55, -15.35, -11.2, left - FUJI_EXIT.bay,
      left, right, right + FUJI_EXIT.bay, right + FUJI_EXIT.bay * 2]) {
      stroke([x, low, .035], [x, high, .035], ice, .92);
    }
  }
  // Keep the jamb face and sill solid as the same shapes pass the edge of the lens.
  box(left - .16, (bottom + top) / 2, .10, .32, top - bottom, .74, ice, .96);
  box(right + .16, (bottom + top) / 2, .10, .32, top - bottom, .74, ice, .96);
  box((left + right) / 2, bottom - .13, .18, right - left + .64, .26, 1.05, ice, .98);
  box((left + right) / 2, top + .16, .12, right - left + .64, .32, .58, ice, .9);
  // Perforated glass above the stone wall, with full-height panel joints and recessed double doors.
  box((west + east) / 2, floor + 1.98, south + .08, east - west, 3.96, .16, green, .55);
  for (let x = west + .05; x < east; x += .105) {
    for (let y = floor + 4.09; y < ceiling; y += .12) points.push(x, y, south + .015);
  }
  for (let x = west; x <= east; x += 2.15) {
    stroke([x, floor, south - .01], [x, ceiling, south - .01], green, .37);
  }
  for (let y = floor + 4; y < ceiling; y += 1.04) stroke([west, y, south], [east, y, south], green, .42);
  for (const x of [-27.1, -14.7, .75, 10.1]) {
    rect(x - .84, floor, south - .025, 1.68, 2.6, ice, .7);
    stroke([x, floor, south - .026], [x, floor + 2.6, south - .026], green, .59);
    for (const dx of [-.1, .1]) stroke([x + dx, floor + 1, south - .03], [x + dx, floor + 1.45, south - .03], ice);
    rect(x - .16, floor + 2.72, south - .03, .32, .13, green, .95);
  }
  for (const x of [west, east]) {
    const wallX = x === west ? x + .025 : x - .025;
    box(x, (floor + ceiling) / 2, south / 2, .04, 12, south, green, .53);
    for (const z of [2.65, 8.16, 13.6]) {
      const doorTop = floor + 2.6;
      for (const dz of [-.87, 0, .87]) stroke([wallX, floor, z + dz], [wallX, doorTop, z + dz], ice, .63);
      stroke([wallX, doorTop, z - .87], [wallX, doorTop, z + .87], ice, .63);
      for (const y of [floor + 4.45, floor + 8.1]) {
        stroke([wallX, y, z - 1.65], [wallX, y, z + 1.65], green, .62);
        stroke([wallX, y + 1.6, z - 1.65], [wallX, y + 1.6, z + 1.65], green, .62);
        for (const dz of [-1.65, 0, 1.65]) stroke([wallX, y, z + dz], [wallX, y + 1.6, z + dz], green, .62);
      }
    }
  }

  // Groups of white carpet strips run towards the window, with darker spaces between each group.
  for (let start = west + 1.2; start < east - 4; start += 10) {
    for (let i = 0; i < 6; i++) {
      const x = start + i * .7;
      for (const dx of [0, .04, .08, .12]) stroke([x + dx, floor + .008, .22], [x + dx, floor + .008, south - .18], ice, .55);
    }
  }
  for (let x = west; x <= east; x += 1.2) {
    for (const dx of [0, .035]) {
      let previous = [x + dx, ceiling, 0];
      for (let i = 1; i <= 10; i++) {
        const z = south * i / 10;
        const next = [x + dx, ceiling - .32 * Math.sin(Math.PI * i / 10), z];
        stroke(previous, next, ice, .58); previous = next;
      }
    }
  }

  for (let n = 2; n <= 10; n++) {
    const x = east - 4 - (n - 2) * 5.25;
    for (const [lane, z] of [6.4, 10.45, 14.45].entries()) {
      const y = floor + 8.75;
      box(x, y, z, .22, .18, 3.03, ice, .92);
      stroke([x, y + .58, z - 1.35], [x, y + .58, z + 1.35], green, .82);
      for (const dz of [-1.35, -.45, .45, 1.35]) {
        stroke([x, y + .09, z + dz], [x, y + .58, z + dz], ice, .65);
        stroke([x, y + .58, z + dz], [x, ceiling - .25, z + dz], green, .36);
      }
      for (let lamp = 0; lamp < 7; lamp++) fixtures.push([x, y - .23, z + (lamp - 3) * .43]);
      labels.push([`${n}-${'ABC'[lane]}`, x, y + .15, z, .43, tech]);
    }
  }

  for (const [z, facing, ids] of boothRows) {
    for (const [i, id] of ids.entries()) {
      if (!id) continue;
      const x = boothX[i], featured = id === 223, close = featured || [219, 220, 222].includes(id);
      const color = featured ? gold : green, level = featured ? 1 : close ? .86 : .48;
      const back = z - facing * .35, height = z < 1 ? 1.3 : 2.1;
      box(x, floor + .7, z, 1.8, .06, .6, color, level);
      for (const dx of [-.79, .79]) {
        for (const dz of [-.23, .23]) box(x + dx, floor + .34, z + dz, .048, .68, .048, color, level * .8);
      }
      box(x, floor + height / 2, back, 1.96, height, .06, color, level);
      obstacle(`HAL${id} 背板`, x, floor + height / 2, back, 1.96, height, .06);
      obstacle(`HAL${id} テーブル`, x, floor + .365, z, 1.8, .73, .6);
      if (close) labels.push([`HAL${id}`, x, floor + 1.89, back + facing * .047, featured ? 1.08 : .65, featured ? HOLO_AMBER : teal, facing]);
      if (featured) {
        const front = back + facing * .04;
        rect(x - .83, floor + .91, front, 1.66, .75, gold, .65);
        labels.push(['Mind craft', x, floor + 1.35, front + facing * .01, 1.25, tech, facing]);
        labels.push(['選択の積み重ねでつくる都市', x, floor + 1.12, front + facing * .01, 1.28, teal, facing]);
        for (const dx of [-.53, .53]) {
          box(x + dx, floor + .91, z + facing * .045, .36, .28, .065, ice, .87);
          box(x + dx, floor + .75, z, .25, .035, .17, green, .7);
        }
        // The tablet faces the guest. Its inset glass stays dark until the vote is staged.
        const tablet = (width, inset, color) => {
          const near = z + facing * (.24 - inset), far = z + facing * (.065 + inset);
          const bottom = floor + .745 + inset, top = floor + .91 - inset;
          const left = x + .14 - width / 2, right = left + width;
          const corners = [[left, bottom, near], [right, bottom, near], [right, top, far], [left, top, far]];
          corners.forEach((corner, index) => stroke(corner, corners[(index + 1) % 4], color));
        };
        tablet(.32, 0, ice);
        tablet(.285, .016, green);
        const glass = new THREE.BoxGeometry(.32, .012, Math.hypot(.175, .165));
        glass.rotateX(facing * Math.atan2(.165, .175));
        solids.push(glass.translate(x + .14, floor + .8175, z + facing * .1525));
      }
    }
  }

  const depthOffset = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 };
  const depth = lightMaterial(new THREE.MeshBasicMaterial({ ...depthOffset, colorWrite: false }), 36);
  const solidGeometry = mergeGeometries(solids);
  group.add(new THREE.Mesh(solidGeometry, depth));
  // Make the same depth-tested surfaces opaque to the iframe, so a column can occlude the projected aperture.
  const fill = lightMaterial(new THREE.MeshBasicMaterial({
    ...depthOffset, color: '#0b1517', depthFunc: THREE.EqualDepth, depthWrite: false,
  }), 36);
  const faces = new THREE.Mesh(solidGeometry, fill);
  faces.renderOrder = 1;
  group.add(faces);
  for (const geometry of solids) geometry.dispose();
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  lineGeometry.setAttribute('color', new THREE.Float32BufferAttribute(lines.colors, 3));
  group.add(new THREE.LineSegments(lineGeometry,
    lightMaterial(new THREE.LineBasicMaterial({ ...additive, vertexColors: true }), 27)));
  const stipple = new THREE.BufferGeometry();
  stipple.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  group.add(new THREE.Points(stipple,
    lightMaterial(new THREE.PointsMaterial({ ...additive, color: teal, size: .028, opacity: .46 }), 26)));
  const lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.075, .115, .23, 8),
    lightMaterial(new THREE.MeshBasicMaterial({ ...additive, wireframe: true, color: tech, opacity: .58 }), 28), fixtures.length);
  const matrix = new THREE.Matrix4();
  fixtures.forEach((p, i) => lamps.setMatrixAt(i, matrix.makeTranslation(...p)));
  group.add(lamps);

  const stagedLabels = [];
  for (const [text, x, y, z, width, color, facing] of labels) {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.font = `600 ${text.length > 11 ? 48 : 75}px "Hiragino Sans", system-ui, sans-serif`;
    ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 64, 475);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    const material = { map, transparent: true, depthWrite: false };
    const label = facing
      ? new THREE.Mesh(new THREE.PlaneGeometry(1, .25), new THREE.MeshBasicMaterial(material))
      : new THREE.Sprite(new THREE.SpriteMaterial(material));
    if (facing === -1) label.rotation.y = Math.PI;
    label.position.set(x, y, z);
    label.scale.set(width, facing ? width : width / 4, 1);
    stagedLabels.push({ material: label.material, position: label.position });
    group.add(label);
  }

  // `reveal` ({ origin, radius }) lets the arrival run the sweep from the window instead of the guest.
  group.userData.update = (time, reveal) => {
    if (reveal) {
      origin.fromArray(reveal.origin);
      sweep.value = reveal.radius;
    } else {
      origin.copy(guest);
      sweep.value = 44 * THREE.MathUtils.smoothstep(time, 0, .6);
    }
    for (const { material, position } of stagedLabels) {
      material.opacity = THREE.MathUtils.smoothstep(sweep.value - position.distanceTo(origin), -.7, .7);
    }
  };
  group.userData.obstacles = obstacles;
  group.userData.lineCount = lines.length / 6;
  return group;
}
