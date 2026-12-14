import * as T from 'three';
import { addCityModel } from './modelAssets.ts';
import { cityTrainRoles } from './mobility.ts';
import type { NewLotOption } from './newRotationLots.ts';

// Q01 stations (owner 2026-12-03): the three exports share one quay on the east bay. Each GLB's origin is its quay-line centre at paving
// level, sea towards local −Z (world −X after the lot yaw), with its own water 2.6 m below the paving. The lift in NEW_LOT_MODELS puts
// that water on the bay; these helpers fit the parts that meet the city's sea and ground. Their quays: src/q01Apron.ts (shared),
// q01aHarbour.ts, q01bLanding.ts, q01cLine.ts.

/** Hide the review-only and bay-coplanar parts of each export. */
export function q01StationParts(model: T.Object3D, option: NewLotOption) {
  // Removed, not hidden: the lot loader bakes every opaque mesh, visible or not.
  const hide = (name: string) => model.getObjectByName(name)?.removeFromParent();
  const lift = (name: string, dy: number) => { const part = model.getObjectByName(name); if (part) part.position.y += dy; };
  if (option === 'B') {
    // The canal water lies at the bay's own level (−0.8 m), so the city sea draws it from the mouth all the way in: the shore
    // ground over the canal is cut away (cutUnderQ01Quay in odaibaScene.ts). The boat's wake lies on the open bay.
    hide('q12b_water_mouth');
    hide('q12b_water');
    lift('q12b_wake', .05);
  }
  if (option === 'C') {
    // glTF has no hidden flag (q12-stations handoff): the drip template comes off and serves the mover's instanced streams
    // (rotationMotion.ts); the channel water (the bay's own surface) stays off.
    const drip = model.getObjectByName('q12c_drip_stream');
    if (drip instanceof T.Mesh) model.userData.q12cDrip = { geometry: drip.geometry, material: drip.material };
    hide('q12c_drip_stream');
    hide('q12c_water_channel');
    lift('q12c_foam', .05);
  }
}

const TRAIN_URL = new URL('../asset/models/train-2127/train-2127.glb', import.meta.url).href;
const TRAIN_PATH_URL = new URL('../asset/models/q12c-sea-ramp-station-2127/q12c_train_path.json', import.meta.url).href;

/** C's train: the city's train-2127 (the station GLB never contains it) and its path, under the station root in GLB metres; the
 *  Q01-C mover in rotationMotion.ts runs it. It wears the guideway trains' role materials (mobility.ts), not the GLB's raw white;
 *  if the city train has not loaded within 15 s it keeps the GLB's own. */
export async function q01Train(model: T.Object3D) {
  const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 15000));
  const [train, path, roles] = await Promise.all([addCityModel(model, TRAIN_URL, [0, 0, 0]), fetch(TRAIN_PATH_URL).then(response => response.json()),
    Promise.race([cityTrainRoles(), timeout])]);
  if (roles) train.traverse(object => {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material)) return;
    const role = roles[object.material.name];
    if (role) object.material = role;
  });
  model.userData.q12cTrainPath = path;
}
