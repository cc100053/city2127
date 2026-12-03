// Q01 station vehicles (rotationMotion.ts): the C train stands at the platform with its doors open, starts the loop inside the
// tunnel and climbs nose up; the B boat runs in on its foils and stands hull-borne at B2; the A pod docks 2.835 m inside its turn
// point. Fake models carry the GLB node names and authored poses; the train path is the station's own JSON.
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { Group, Object3D, Quaternion, Vector3 } from 'three';
import { ROTATION_MOVERS } from '../src/rotationMotion.ts';

const node = (parent: Object3D, name: string, position: [number, number, number] = [0, 0, 0]) => {
  const object = new Object3D();
  object.name = name;
  object.position.set(...position);
  parent.add(object);
  return object;
};
const near = (actual: Vector3, expected: Vector3, message: string) => assert.ok(actual.distanceTo(expected) < 1e-3, `${message}: ${actual.toArray()} vs ${expected.toArray()}`);

// C: the train on its path.
{
  const model = new Group(), path = JSON.parse(readFileSync(new URL('../asset/models/q12c-sea-ramp-station-2127/q12c_train_path.json', import.meta.url), 'utf8'));
  const cars = ['train_lead', 'train_mid', 'train_tail'].map(name => node(model, name));
  const [leafA, leafB] = ['q12c_psd_leaves_a', 'q12c_psd_leaves_b'].map(name => node(model, name));
  model.userData.q12cTrainPath = path;
  const mover = ROTATION_MOVERS['q12c-sea-ramp-station-2127'];
  assert.ok(['train_lead', 'train_mid', 'train_tail'].every(name => mover.names.includes(name)), 'the train cars stay out of the bake');
  const motion = mover.prepare(model);
  assert.ok(motion, 'C has a motion once its train and path are loaded');
  // The stops lie every 0.5 m from s −10.2, so s 0 falls between two of them.
  const at = (s: number) => {
    const i = path.points.findIndex((point: { s: number }) => point.s > s), [a, b] = [path.points[i - 1], path.points[i]];
    return new Vector3(...a.three).lerp(new Vector3(...b.three), (s - a.s) / (b.s - a.s));
  };
  // Prepared at the platform (18 s): cars at s 0, 10, 20, doors open.
  cars.forEach((car, k) => { near(car.position, at(10 * k), `car ${k} at the platform`); assert.ok(car.visible, `car ${k} shown`); });
  assert.ok(Math.abs(leafA.position.z - .8) < 1e-6 && Math.abs(leafB.position.z + .8) < 1e-6, 'platform doors open at the stop');
  motion!(0);
  assert.ok(cars.every(car => !car.visible), 'the loop starts with the train inside the tunnel');
  assert.ok(Math.abs(leafA.position.z) < 1e-6, 'doors closed while the train runs');
  motion!(7); // lead at s 50, on the 25° ramp
  near(cars[0].position, at(50), 'lead car on the ramp at 7 s');
  const nose = new Vector3(0, 0, 1).applyQuaternion(cars[0].quaternion);
  assert.ok(Math.abs(Math.asin(nose.y) - 25 * Math.PI / 180) < .02, `lead climbs nose up at 25° (${(Math.asin(nose.y) * 180 / Math.PI).toFixed(1)}°)`);
  motion!(36 - 7);
  near(cars[0].position, at(50), 'the run back down mirrors the arrival');
  assert.equal(ROTATION_MOVERS['q12c-sea-ramp-station-2127'].prepare(new Group()), undefined, 'no train, no motion');
}

// B: the foil boat.
{
  const model = new Group(), boat = node(model, 'q12b_boat_arrive', [2, -1.2, -26.5]), wake = node(model, 'q12b_wake', [2, -2.53, -26.5]);
  const motion = ROTATION_MOVERS['q12b-water-station-2127'].prepare(model);
  assert.ok(motion, 'B has a motion');
  near(boat.position, new Vector3(6.75, -2.45, 8), 'held at berth B2, hull-borne');
  assert.ok(!wake.visible, 'no wake at the berth');
  motion!(10);
  assert.ok(Math.abs(boat.position.y + 1.2) < 1e-6 && boat.position.z > -100 && boat.position.z < -2.25 && wake.visible, 'foilborne on the run in, wake on');
  assert.ok(Math.abs(wake.position.y - boat.position.y + 1.33) < 1e-6 && Math.abs(wake.position.z - boat.position.z) < 1e-6, 'the wake follows the boat');
  motion!(1.5);
  near(boat.position, new Vector3(2, -1.2, -100), 'turns far out on the bay');
  motion!(35);
  assert.ok(Math.abs(boat.rotation.y - 3 * Math.PI) < 1e-6 && boat.position.z < -24, 'runs back out bow first');
}

// A: the pods.
{
  const model = new Group(), arrive = node(model, 'q12a_pod_arrive', [7.04, 38.4, 23.21]), depart = node(model, 'q12a_pod_depart', [27.2, 72, 22.4]);
  arrive.quaternion.copy(new Quaternion(0, -.866, 0, .5).normalize());
  arrive.rotation.setFromQuaternion(arrive.quaternion);
  const motion = ROTATION_MOVERS['q12a-sky-port-tower-2127'].prepare(model);
  assert.ok(motion, 'A has a motion');
  const out = new Vector3(0, 0, -1).applyQuaternion(new Quaternion(0, -.866, 0, .5).normalize());
  const dock = new Vector3(7.04, 38.4, 23.21).addScaledVector(out, -2.835).add(new Vector3(0, -.3, 0));
  near(arrive.position, dock, 'L06 pod docked at 15 s');
  motion!(0);
  near(depart.position, dock.clone().add(new Vector3(0, 28.8, 0)), 'L12 pod docked half a loop later');
}

console.log('q01Motion: PASS');
