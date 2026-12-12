import assert from './assert.ts';
import * as THREE from 'three';
import { ARRIVAL_LAND, ARRIVAL_ROOM_TIME, CROSS_WINDOW, FUJI_EXIT, resultFlightPlan } from '../opening/holoCamera.js';
import { JOURNEY_AT, lightDiameter } from '../opening/voteLights.js';
import { FLY_OUT, shotTimeline } from '../src/resultTimeline.ts';
import { HAL223_WINDOW } from '../src/voteJourney.ts';
import { CLOSE_UP_MS, FLY_BACK_MS, FLY_IN_MS, FLY_OUT_MS, HERO_RETURN_MS, LIGHT_LAND_MS } from '../survey/src/shared/screenStage.ts';

// A light passing close to the lens must not turn the whole room green.
for (const fov of [35, 65]) {
  const projectionY = new THREE.PerspectiveCamera(fov).projectionMatrix.elements[5];
  assert.equal(lightDiameter(.26, 5, projectionY), .26);
  assert.equal(lightDiameter(.26, -.1, projectionY), 0);
  const depth = .08, diameter = lightDiameter(.26, depth, projectionY);
  assert.ok(Math.abs(diameter * projectionY / (2 * depth) - .18) < 1e-6);
}

// The server times the big screen's venue flights (survey/src/shared/screenStage.ts); the screen plays them with the
// opening's arrival and the city's close-up return, and every vote leaves the venue's exit pane.
assert.deepEqual([...HAL223_WINDOW], FUJI_EXIT.point, 'vote journeys leave the HAL223 exit pane');
assert.equal(FLY_IN_MS, ARRIVAL_LAND * 1000, 'fly-in = the opening arrival');
assert.equal(FLY_OUT_MS, Math.round((JOURNEY_AT - ARRIVAL_ROOM_TIME) * 1000), 'fly-out = the room route until the result light leaves the glass');
assert.equal(CLOSE_UP_MS, Math.round(shotTimeline().hold * 1000), 'the fly-out hands over as the headline camera reaches the close-up');
assert.equal(FLY_BACK_MS, ARRIVAL_LAND * 1000, 'fly-back = the arrival reversed');
assert.equal(HERO_RETURN_MS, FLY_OUT * 1000, 'a result hands back after its close-up returns to hero');
assert.ok(LIGHT_LAND_MS / 1000 > CROSS_WINDOW - JOURNEY_AT && LIGHT_LAND_MS < CLOSE_UP_MS, 'the result light lands after the camera is out and before the hand-over');

// The fly-out's generic arc (rex 2026-12-02): to a lot east of the exit pane it stays above Fuji's frame, light and camera alike.
const windowToCity = new THREE.Matrix4().makeTranslation(...(FUJI_EXIT.point as [number, number, number])).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
const fuji = { min: [-63, 0, -10], max: [140, 180, 120] };
const plan = resultFlightPlan({ windowToCity, site: [200, 40], shot: { position: [230, 60, 90], target: [200, 6, 40] }, heroPos: new THREE.Vector3(0, 300, 600),
  heroAim: new THREE.Vector3(), roomFov: 64, depart: JOURNEY_AT, land: JOURNEY_AT + LIGHT_LAND_MS / 1000, end: JOURNEY_AT + CLOSE_UP_MS / 1000, fuji });
for (let t = JOURNEY_AT; t <= plan.end; t += .05) {
  for (const p of [plan.light(t), ...(t >= CROSS_WINDOW + .3 ? [plan.camera(t).pos] : [])]) {
    const over = p.x <= plan.start.x + 3 || p.x > fuji.max[0] + 15 || p.z < fuji.min[2] - 15 || p.z > fuji.max[2] + 15 || p.y > fuji.max[1] + 15;
    assert.ok(over, `t ${t.toFixed(2)}: ${p.toArray().map(v => v.toFixed(0))} clears Fuji`);
  }
}
assert.ok(plan.camera(plan.end).pos.distanceTo(new THREE.Vector3(230, 60, 90)) < 1e-6, 'the fly-out ends on the close-up');
assert.ok(plan.camera(CROSS_WINDOW).pos.distanceTo(plan.start) < 1e-6, 'and leaves from the glass');
console.log('screen flight constants ok');
