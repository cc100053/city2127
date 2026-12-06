// Living-city CU-1/CU-2 (2026-12-06): residents on the terraces, roof gardens and hall floors that the headline close-ups show, so a
// building with no moving part of its own (Q07-B pod frame tower, Q09-B reconfigurable hall, Q03-C garden eave housing) or one whose
// mechanism is too small to read at close-up range (Q04-B sky village, Q08-C spiral soil hill) still reads as lived in. The models are
// untouched. Spots are in each model root's own frame: found once by casting rays down over the model (flat, open to the sky or under
// glass, a person's width level all round), anchors at least 5 m apart with one to three people each; regenerate them the same way if a
// model changes. About half walk from anchor to anchor where a floor runs the whole way and visit whoever is there (src/walkLife.ts);
// the rest talk, use what they face or look about (src/mobility.ts crowdLife).
// They enjoy the building (BUILDING_STORIES rule 7): nobody is maintaining it.
import type { Object3D } from 'three';
import { pedestrians } from './mobility.ts';
import { walkLife } from './walkLife.ts';
import { addRotationMotion } from './rotationMotion.ts';

export const TERRACE_SPOTS: Record<string, readonly (readonly [number, number, number, number])[]> = {
  'q08b-reconfigurable-hall-2127': [[19.2,0.15,3.73,0.57],[13.8,0.15,3.73,0.02],[-2.4,0.15,0.13,0.17],[-2.1,0.15,1.29,5.89],[-15,0.15,5.53,1.14],[15.6,0.15,-5.27,5.57],[10.2,0.15,10.93,0.94],[-0.6,0.15,-7.07,2.43],[0.6,0.15,-7.07,0.93],[3,0.15,-1.67,5.31],[4.01,0.15,-1.03,6]],
  'q04b-sky-village': [[-550.8,27.93,201.8,3.24],[-551.3,27.93,202.89,6.2],[-540,16.87,187.4,1.67],[-538.99,16.87,188.05,5.95],[-543.6,24.86,203.6,3.14],[-547.2,30.67,200,1.74],[-525.6,40.86,198.2,2.92],[-524.48,40.86,197.76,0.31],[-541.8,16.86,192.8,4.84],[-540.95,16.82,193.65,0.1],[-502.2,16.82,164,5.45],[-503.03,16.86,163.13,4.62],[-502.39,16.82,162.81,6.28],[-520.2,44.12,182,1.46],[-520.61,44.12,183.13,2.2],[-521.4,44.12,181.9,3.71],[-531,24.82,169.4,2.59],[-531.14,24.82,170.59,2.61],[-550.8,3.02,214.4,2.94]],
  'q10c-spiral-soil-hill': [[218.55,4.59,337.42,2.24],[219.65,4.59,336.96,6.12],[251.11,25.84,378.5,2.66],[245.87,38.98,385.81,5.64],[245.2,39.03,386.81,4.78],[288.29,10.84,416.23,1.66],[288.4,10.89,415.04,0.73],[215.31,28.98,388.27,0.71],[239.46,8.15,456.52,0.04],[239.27,8.14,457.71,3.76],[244.07,8.23,453.18,0.52],[244.34,8.25,452.02,2.36],[208.88,3.07,357.08,0.78],[288.32,11.47,400.75,3.1],[242.5,39.32,396.69,5.87],[241.8,39.34,397.66,2.26],[243.31,39.31,395.8,3.14]],
  'q03c-garden-eave-housing-2127': [[29.2,3.4,9.05,4.27],[20.2,24.94,-10.75,4.75],[21.37,24.92,-11.03,5.97],[21.01,24.98,-9.86,2.76],[-19.4,21.37,-14.35,1.82],[-18.23,21.4,-14.07,3.23],[-20.36,21.32,-15.08,2.6],[22,24.65,-16.15,5.5],[23.12,24.61,-16.59,4.58],[25.6,17.81,-12.55,4.49],[25.23,17.81,-11.41,4.44],[25.67,17.81,-11.35,0.12],[16.6,24.71,-16.15,3.3],[17.77,24.68,-16.43,0.41],[16.88,24.76,-14.98,3.07]], // eave terraces only, not the roof (y 28)
  'pod-frame-tower-2127': [[11.96,31.49,3.73,2.06],[11.23,31.49,4.68,6.22],[1.73,31.49,-3.61,1.55],[0.68,31.49,-4.19,4.54],[8.85,31.5,-7.36,4.09],[8.28,31.49,-8.42,3.97],[7.65,31.5,-7.24,1.71],[-2.28,31.49,11.24,4.81],[-17.51,31.5,-10.76,1.73],[-1.01,31.49,3.29,1.05],[0.02,31.49,3.9,5.64],[-8.13,31.5,7.04,0.38],[-9.33,31.5,7.02,3.17],[-7.23,31.49,7.84,2],[-7.91,31.5,0.56,3.1],[-7.11,31.5,-0.34,0.57],[-9.06,31.5,0.21,0.46],[-15.22,31.49,-4.69,2.41],[-12.52,31.49,3.9,3.33],[-11.41,31.49,4.36,5.91]],
};

/** Adds the residents for `id` (a key of SPOTS) under the object of that name in `model` (or `model` itself), after its bake; their
 *  motion runs while `model` is shown. `frame`: the object whose frame the spots are in, when that is not the model's (a rotation lot
 *  model is placed turned and moved inside its lot root, and its spots were found in the root's frame: src/rotationLotModels.ts). */
export function terraceLife(model: Object3D, id: string, frame?: Object3D) {
  const spots = TERRACE_SPOTS[id];
  const host = frame ?? (model.name === id ? model : model.getObjectByName(id) ?? model);
  if (!spots) return;
  const crowd = pedestrians(host, spots.length, `${id}-terrace-people`);
  // Residents walk between anchors where a floor runs the whole way (open terrace edges: src/walkLife.ts checks the floor), and stay
  // on their spot otherwise.
  addRotationMotion(model, walkLife(crowd, spots.map(([x, y, z, yaw]) => ({ x, y, z, yaw })), 1.05, { room: host, scan: model, floor: true, errand: 0, share: .55 }));
}
