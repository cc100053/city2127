import * as THREE from 'three';
import { wingedAirTaxiParts } from '../src/mobility.ts';

const { clamp, lerp, smoothstep, smootherstep } = THREE.MathUtils;
const PASS_START = 7.07;
const PASS_END = 8.28;

function floorSign(amber: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Floor sign needs a 2D canvas');
  ctx.fillStyle = '#0c252ddf';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#84d8cd22';
  for (let y = 12; y < 256; y += 13) ctx.fillRect(8, y, 496, 2);
  ctx.strokeStyle = amber;
  ctx.lineWidth = 9;
  ctx.strokeRect(5, 5, 502, 246);
  ctx.fillStyle = amber;
  ctx.font = 'bold 140px sans-serif';
  ctx.fillText('22F', 32, 144);
  ctx.fillStyle = '#c9eee8';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('フォーラム', 36, 220);
  ctx.beginPath();
  ctx.moveTo(415, 124);
  ctx.lineTo(465, 160);
  ctx.lineTo(415, 197);
  ctx.stroke();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Metres in the same window-local frame as the room, mounted into the DEV city for depth and lighting. */
export function buildHoloExterior(scene: THREE.Scene, { width, height }: { width: number; height: number }, amber: string) {
  const root = new THREE.Group();
  root.name = 'holo-opening-exterior';
  root.matrixAutoUpdate = false;
  root.visible = false;
  const shuttle = new THREE.Group();
  shuttle.name = 'holo-opening-shuttle';
  shuttle.scale.setScalar(4);
  for (const { geometry, material } of wingedAirTaxiParts()) shuttle.add(new THREE.Mesh(geometry, material));
  root.add(shuttle);

  const guide = new THREE.Group();
  guide.name = 'holo-opening-window-a';
  root.add(guide);
  const ink = (color: string, map: THREE.Texture | null = null) => new THREE.MeshBasicMaterial({ color, map, transparent: true, depthWrite: false, toneMapped: false });
  const gold = ink(amber), seams = ink('#83babf'), glazing = ink('#1b3c4e');
  const display = ink('#ffffff', floorSign(amber));
  function panel(name: string, x: number, y: number, z: number, w: number, h: number, material: THREE.Material) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.y = Math.PI;
    guide.add(mesh);
  }
  function bay(name: string, left: number, right: number, frame: THREE.Material, trim: number) {
    const w = right - left, mid = (left + right) / 2;
    panel(name, mid, 0, -.34, w, height, glazing);
    for (const x of [left, right]) panel('', x, 0, -.38, trim, height, frame);
    for (const y of [-height / 2, height / 2]) panel('', mid, y, -.38, w + trim, trim, frame);
  }
  // These three bays repeat the spacing of the lower window mullions seen from inside the forum.
  bay('holo-opening-neighbour', -width * 1.5, -width, seams, .12);
  bay('holo-opening-neighbour', -width, -width / 2, seams, .12);
  bay('holo-opening-neighbour', width / 2 + .2, width * 1.7, seams, .12);
  bay('holo-opening-exit', -width / 2, width / 2, gold, .21);
  panel('', 0, 0, -.38, .16, height, gold);
  panel('holo-opening-floor-sign', 7.1, 1.75, -.48, 7.8, 3.9, display);

  scene.add(root);
  return {
    hide() { root.visible = false; },
    update(t: number, windowToCity: number[]) {
      root.matrix.fromArray(windowToCity);
      root.matrixWorldNeedsUpdate = true;
      const pass = clamp((t - PASS_START) / (PASS_END - PASS_START), 0, 1);
      shuttle.visible = t > PASS_START && t < PASS_END;
      shuttle.position.set(lerp(-92, 98, pass), lerp(7, 2, pass), lerp(-52, -68, pass));
      shuttle.rotation.set(.03, Math.atan2(190, -16), -.28 * Math.sin(Math.PI * pass));
      const reveal = smootherstep(t, PASS_END, 8.62) * (1 - smoothstep(t, 9.55, 10.26));
      guide.visible = reveal > 0;
      gold.opacity = reveal;
      seams.opacity = reveal * .86;
      glazing.opacity = reveal * .86;
      display.opacity = reveal;
      root.visible = shuttle.visible || guide.visible;
    },
  };
}
