import * as THREE from 'three';
import { wingedAirTaxiParts } from '../src/mobility.ts';

const { clamp } = THREE.MathUtils;
const PASS_START = 9.68;
const PASS_END = 11.15;

/** A mid-distance shuttle in the DEV city, after the window recognition beat. */
export function buildHoloExterior(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.name = 'holo-opening-exterior';
  root.matrixAutoUpdate = false;
  root.visible = false;
  // Window-local route from the city side across to the open water.
  const departure = new THREE.Vector3(123, -18, 115);
  const arrival = new THREE.Vector3(38, -27.3, -239);
  const heading = Math.atan2(arrival.x - departure.x, arrival.z - departure.z);
  const shuttle = new THREE.Group();
  shuttle.name = 'holo-opening-shuttle';
  shuttle.scale.setScalar(4);
  const shell = new THREE.MeshStandardMaterial({ color: '#367a8e', roughness: .65 });
  for (const { geometry, material } of wingedAirTaxiParts(shell)) shuttle.add(new THREE.Mesh(geometry, material));
  root.add(shuttle);
  scene.add(root);

  return {
    hide() { root.visible = false; },
    update(t: number, windowToCity: number[]) {
      root.matrix.fromArray(windowToCity);
      root.matrixWorldNeedsUpdate = true;
      const pass = clamp((t - PASS_START) / (PASS_END - PASS_START), 0, 1);
      root.visible = t > PASS_START && t < PASS_END;
      shuttle.position.lerpVectors(departure, arrival, pass);
      shuttle.rotation.set(.03, heading, -.24 * Math.sin(Math.PI * pass));
    },
  };
}
