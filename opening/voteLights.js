import * as THREE from 'three';
import { holoRoomShot } from './holoCamera.js';

export { CROSS_WINDOW } from './holoCamera.js';

// The guest's vote lights (rex 12-02, opening demo, `?solid`): four lights rise from the HAL223 tablet, run just ahead of
// the camera along its own route, leave through the exit pane first, and in the city the result question's light flies
// on to its lot and lands with a scan ring while the other three fade (the vote journey's language, src/voteJourney.ts).
// The demo result is fixed (Q05, NE PARK, environment green); the survey wiring is its own task.
// Everything here is in window-local metres (window centre at the origin, inside = +Z, floor y = −2.4), so the room canvas
// and the city iframe compute the same positions from t alone.

/** Light origin: the centre of the one resident pad, centred on rex's HAL223 counter (rex 2026-12-12: one iPad, venueRoom.js HAL.x).
 *  Counter top 0.9 m; the pad floats tilted 50° toward the guest, its centre 13 cm over the counter (venueRoom.js). */
export const VOTE_TABLET = { x: .6, y: -2.4 + 1.033, z: 10.86 };
/** The pad each legacy station's lights rise from: both are the one pad now. */
export const VOTE_PADS = { A: VOTE_TABLET.x, B: VOTE_TABLET.x };
export const VOTE_DEMO = { lot: [-210, 0, -135], radius: 24, color: '#5fe08a' };

const NEUTRAL = '#fff1d6';
const FADE = [7.4, 8.2];         // the three neutral lights, once out in the air
const RESULT_OUT = FADE[0] - .3; // the result light leaves the line out of the window for its lot
// The result light reaches its lot as the lot comes into the pull-back's frame (≈11.5 s); its scan ring grows for 1 s,
// finishing as hero settles at 12.5 s, and the light stays on the lot as a lantern (the vote journey's mark).
export const LAND = 11.5;
const SCAN = 1;
// Each light moves on its own (rex 12-02: not four lights rising and moving as one). Per light:
//   rise: [leaves the screen (s), seconds to rise, hover height (m)]; join: [starts for the route (s), seconds to get there];
//   lead: [seconds of the camera's route it runs ahead, swing (s), rate] — so lights drop back and overtake;
//   across / up: [offset (m), swing (m), rate] weaving side to side and bobbing; size (m); drift: where a neutral one leaves.
// The first is the result question's light.
/** Each light's rise ([leaves the screen, seconds to rise, height]) and side (across[0], m), for the sound (screenSound lightsGo). */
export const lightRise = () => LIGHTS.map(l => ({ rise: l.rise, across: l.across[0] }));
const LIGHTS = [
  { rise: [1, .6, .5], join: [1.75, 1.3], lead: [.95, .25, 1.3], across: [0, .25, .9], up: [-.2, .12, 1.7], size: .34 },
  { rise: [1.18, .45, .65], join: [1.6, 1], lead: [1.25, .4, 1.1], across: [-.5, .3, 1.4], up: [.05, .15, 2.1], size: .2, drift: [-4, 3.5] },
  { rise: [1.05, .7, .4], join: [2, 1.5], lead: [.7, .3, 1.6], across: [.45, .25, 1.2], up: [.1, .1, 1.9], size: .2, drift: [3, 2] },
  { rise: [1.32, .5, .75], join: [1.85, 1.2], lead: [1.05, .45, .8], across: [.1, .4, 1], up: [.3, .15, 1.5], size: .2, drift: [.5, 5] },
];
export const PHASE = [0, 2.1, 4.2, 1.3];

const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const wave = ([base, swing, rate], t, phase) => base + swing * Math.sin(rate * t + phase);
const next = new THREE.Vector3(), side = new THREE.Vector3();

/** Light i on its run ahead of the camera at t (window-local). */
function follow(i, t) {
  const light = LIGHTS[i], phase = PHASE[i], lead = wave(light.lead, t, phase);
  const pos = holoRoomShot(t + lead).pos, step = holoRoomShot(t + lead + .05).pos;
  next.subVectors(step, pos).setY(0);
  if (next.lengthSq() < 1e-8) next.set(0, 0, -1);
  side.set(-next.z, 0, next.x).normalize();
  return pos.addScaledVector(side, wave(light.across, t, phase + 1)).setY(pos.y + wave(light.up, t, phase + 2) - .15);
}

/** Big screen (`?screen`): each light fades as it leaves through the glass, where the city's vote journey
 *  (src/voteJourney.ts, launched from the HAL223 window at the result's display time) carries it on. */
export const glassFade = z => smooth(-.8, .3, z);

/** Big screen: the four room lights at t as the city takes them over (holoCamera.js resultFlightLights `handoff`): position
 *  in the city via `windowToCity`, the room sprite's size, and `inside`, the share the room canvas still draws (glassFade). */
export function voteLightHandoff(t, windowToCity, options) {
  return voteLightState(t, null, options).map(({ pos, size }) => ({ inside: glassFade(pos.z), size, pos: pos.applyMatrix4(windowToCity) }));
}

/** Window-local positions, sizes and brightness of the four lights at t; `lot` is the result lot in window-local metres.
 *  `padX`: the pad the lights rise from (default A); `color`: the result light's colour; `exit`: fade out at the glass
 *  instead of flying on into the city (the big screen hands them to the city's vote journey). `colors`: one colour per light, all
 *  the same size and kept on past the glass (the time jump, src/timeJumpOrbs.ts takes them on in the city). */
export function voteLightState(t, lot, { padX = VOTE_TABLET.x, color = VOTE_DEMO.color, exit = false, colors = null } = {}) {
  return LIGHTS.map((light, i) => {
    const [born, riseTime, height] = light.rise, rise = smooth(born, born + riseTime, t), phase = PHASE[i];
    // Over the tablet each hovers at its own height with a small loop of its own, before peeling off for the route.
    const hover = new THREE.Vector3(padX + .12 * Math.sin(2.3 * t + phase), VOTE_TABLET.y + .08 + height * rise,
      VOTE_TABLET.z - .05 + .1 * Math.cos(2.3 * t + phase));
    const [joinStart, joinTime] = light.join;
    const pos = hover.lerp(follow(i, t), THREE.MathUtils.smootherstep(t, joinStart, joinStart + joinTime));
    let level = rise * (.75 + .25 * Math.sin(t * 5 + phase));
    if (exit) level *= glassFade(pos.z);
    else if (colors) { /* every light carries on out of the glass */ }
    else if (i === 0 && lot && t > RESULT_OUT) {
      // The result light leaves the straight line out of the window and arcs down onto its lot.
      const start = follow(0, RESULT_OUT);
      const out = start.clone().add(new THREE.Vector3(0, 30, -60));
      const over = lot.clone().add(new THREE.Vector3(0, 90, 0));
      const u = THREE.MathUtils.smootherstep(t, RESULT_OUT, LAND);
      pos.copy(new THREE.CubicBezierCurve3(start, out, over, lot).getPoint(u));
      pos.y += 6 * smooth(LAND, LAND + .6, t);   // settle into a lantern just over the lot
      level = t < LAND ? 1 : 1 - .45 * smooth(LAND, LAND + SCAN, t);
    } else if (i > 0 && !exit) {
      // Each neutral light peels away its own way as it fades.
      const k = smooth(FADE[0], FADE[1], t);
      pos.x += light.drift[0] * k; pos.y += light.drift[1] * k;
      level *= 1 - k;
    }
    return { pos, size: colors ? .26 : light.size, level, color: colors ? colors[i] : i === 0 ? color : NEUTRAL };
  });
}

/** Big screen: opening time at which the result light leaves through the glass. The city's vote journey launches
 *  then (survey FLY_OUT_MS counts from the landing pose to here; tests/screenFlight.test.ts). */
export const JOURNEY_AT = (() => {
  let t = 4;
  while (t < 8 && voteLightState(t, null, { exit: true })[0].pos.z > 0) t += .01;
  return Math.round(t * 100) / 100;
})();

export function glowMap() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffffffcc'); r.addColorStop(1, '#fff0');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// A near-lens vote light may cover at most 18% of screen height. In perspective the
// visible world height at depth d is 2d divided by the projection matrix's Y scale.
export const lightDiameter = (size, depth, projectionY) => Math.min(size, Math.max(0, depth) * .36 / projectionY);

/** Comet tail (rex 2026-12-12, the old vote journey's look, src/voteJourney.ts): TAIL points behind each light along where it was
 *  over the last TAIL_S seconds, shrinking and fading from the head (the head's glow is the light's own sprite). */
export const TAIL = 28, TAIL_S = .42;
/** Tail point k (1…TAIL) of a light with this size and brightness: its lag (s), size (m) and brightness. */
export const tailPoint = (k, size, level) => {
  const u = k / TAIL;
  return { lag: u * TAIL_S, size: size * (.8 - .6 * u), level: level * .85 * Math.pow(1 - k / (TAIL + 1), 1.5) };
};
/** Sample in playback seconds. Only the part after crossing follows the ride's warped clock. */
export function trailBeat(elapsed, lag, route) {
  const t = elapsed - lag;
  return t <= 0 ? t : route?.rideBeat(t) ?? t;
}

/** One indexed ribbon per light. Each pair of vertices spans the path at the same age, including the head.
 *  Coverage in alpha keeps the colour over a pale city. The narrow hot centre feeds the room's bloom. */
export function cometTails(lights) {
  const count = lights * (TAIL + 1) * 2, geometry = new THREE.BufferGeometry(), indices = [];
  for (const [name, size] of [['position', 3], ['offset', 3], ['tint', 4]]) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
  }
  for (let i = 0; i < lights; i++) {
    for (let k = 0; k < TAIL; k++) {
      const n = (i * (TAIL + 1) + k) * 2;
      indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
  }
  geometry.setIndex(indices);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: `attribute vec3 offset; attribute vec4 tint; varying vec4 ink; varying float across;
      void main() {
        ink = tint;
        across = float(gl_VertexID % 2) * 2. - 1.;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vec3 edge = mat3(modelViewMatrix) * offset;
        // Keep the same 14% screen-height cap as the old glow points when crossing the lens.
        float cap = max(0., -mv.z) * .14 / projectionMatrix[1][1];
        mv.xyz += edge * min(1., cap / max(.00001, length(edge)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec4 ink; varying float across;
      void main() {
        float x = abs(across), halo = 1. - smoothstep(.06, 1., x);
        float core = 1. - smoothstep(.0, .29, x);
        gl_FragColor = vec4(ink.rgb * (.92 + 1.3 * core) + .16 * core, ink.a * (.75 * halo + .25 * core));
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'vote-light-tails';
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // Heads and additive sparks shine over the coloured ribbon.
  const { position, offset, tint } = geometry.attributes;
  const normal = new THREE.Vector3(), last = new THREE.Vector3(), ray = new THREE.Vector3(), rgb = new THREE.Color();
  const toHead = new THREE.Vector3(), delta = new THREE.Vector3();
  return {
    mesh,
    update(path, eye) {
      for (let i = 0; i < lights; i++) {
        const head = path[0][i];
        toHead.subVectors(head.pos, eye).normalize();
        last.set(1, 0, 0);
        for (let k = 0; k <= TAIL; k++) {
          const { pos, size, level, color } = path[k][i];
          const before = path[Math.max(0, k - 1)][i], after = path[Math.min(TAIL, k + 1)][i];
          normal.subVectors(after.pos, before.pos).cross(ray.subVectors(pos, eye));
          // At a reversal or when looking straight down a trail, keep the last valid edge orientation.
          if (normal.lengthSq() > 1e-14) {
            normal.normalize();
            if (normal.dot(last) < 0) normal.negate();
            last.copy(normal);
          }
          // Feather under the round sprite in the view plane so the straight cut never prints through its centre.
          const distance = delta.subVectors(pos, head.pos).cross(toHead).length();
          const alpha = Math.min(1, level * 1.35) * smooth(0, Math.max(1e-6, .42 * head.size), distance);
          rgb.set(color);
          for (let j = 0; j < 2; j++) {
            const n = (i * (TAIL + 1) + k) * 2 + j, r = (j - .5) * size;
            position.setXYZ(n, pos.x, pos.y, pos.z);
            offset.setXYZ(n, last.x * r, last.y * r, last.z * r);
            tint.setXYZW(n, rgb.r, rgb.g, rgb.b, alpha);
          }
        }
      }
      position.needsUpdate = offset.needsUpdate = tint.needsUpdate = true;
    },
  };
}

/**
 * The four lights as glow sprites under `parent` (window-local). `minAngle` keeps them at least that many radians across
 * when far away, so the result light still reads as it flies to its lot. `lot` (window-local) enables the landing.
 */
export function buildVoteLights(parent, { lot = null, minAngle = 0, daylight = false } = {}) {
  // Over the pale daylight city additive glow washes out: `daylight` draws the lights and the landing over it instead.
  const blending = daylight ? THREE.NormalBlending : THREE.AdditiveBlending;
  const map = glowMap(), group = new THREE.Group(), local = new THREE.Vector3();
  group.name = 'opening-vote-lights';
  const inverse = new THREE.Quaternion();
  const sprites = LIGHTS.map(() => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map, transparent: true, depthWrite: false, blending, toneMapped: false,
    }));
    group.add(sprite);
    return sprite;
  });
  // The landing ring, flat on the lot like the vote journey's scan (a little wider band, grows over SCAN seconds).
  const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 96, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({
    color: VOTE_DEMO.color, transparent: true, depthWrite: false, blending, toneMapped: false, side: THREE.DoubleSide,
  }));
  ring.visible = false;
  // A soft green column marks the landing from the hero distance, fading upward, and stays with the lantern.
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 70, 24, 1, true).translate(0, 35, 0), new THREE.ShaderMaterial({
    uniforms: { level: { value: 0 }, color: { value: new THREE.Color(VOTE_DEMO.color) } },
    transparent: true, depthWrite: false, blending, side: THREE.DoubleSide,
    vertexShader: 'varying float h; void main() { h = position.y / 70.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float level; uniform vec3 color; varying float h; void main() { gl_FragColor = vec4(color, level * pow(1. - h, 2.)); }',
  }));
  beam.visible = false;
  if (lot) { ring.position.copy(lot).setY(lot.y + 1.5); beam.position.copy(lot); group.add(ring, beam); }
  const tails = cometTails(LIGHTS.length);
  group.add(tails.mesh);
  parent.add(group);
  return {
    group,
    /** `camera` in the same space as `parent`'s world; `show` false hides everything; `flight`: voteLightState options. */
    update(t, camera, show = true, flight = undefined) {
      group.visible = show && t > LIGHTS[0].rise[0];
      if (!group.visible) return;
      group.updateMatrixWorld();
      inverse.copy(camera.quaternion).invert();
      const state = voteLightState(t, flight ? null : lot, flight);
      state.forEach(({ pos, size, level, color }, i) => {
        const sprite = sprites[i];
        sprite.position.copy(pos);
        local.copy(pos).applyMatrix4(group.matrixWorld);
        const scale = Math.max(size, camera.position.distanceTo(local) * minAngle * (i ? .6 : 1));
        const diameter = scale * (i && !flight?.colors ? 1 : 1.15 + .15 * Math.sin(t * 4 + i));
        // Match the tail cap at the lens. The room camera looks along local -Z.
        const depth = -local.sub(camera.position).applyQuaternion(inverse).z;
        sprite.scale.setScalar(lightDiameter(diameter, depth, camera.projectionMatrix.elements[5]));
        if (daylight) { sprite.material.color.set(color); sprite.material.opacity = Math.min(1, level); }
        else sprite.material.color.set(color).multiplyScalar(1.6 * level);
        sprite.visible = level > .002;
      });
      // The tails: each light's own path over the last TAIL_S seconds (the room's lights move slowly enough not to need carrying).
      const path = Array.from({ length: TAIL + 1 }, (_, k) => {
        const then = k ? voteLightState(t - k / TAIL * TAIL_S, flight ? null : lot, flight) : state;
        return state.map(({ size, color, level }, i) => ({
          pos: then[i].pos, color, ...tailPoint(k, size, Math.min(then[i].level, level)),
        }));
      });
      tails.update(path, group.worldToLocal(local.copy(camera.position)));
      const k = (t - LAND) / SCAN;
      ring.visible = Boolean(lot) && k > 0 && k < 1;
      if (ring.visible) {
        ring.scale.setScalar(VOTE_DEMO.radius * (.35 + .95 * k));
        const strength = (1 - .6 * k) * Math.min(1, k * 8);
        if (daylight) ring.material.opacity = strength; else ring.material.color.set(VOTE_DEMO.color).multiplyScalar(4 * strength);
      }
      beam.material.uniforms.level.value = .55 * smooth(LAND, LAND + .4, t);
      beam.visible = Boolean(lot) && t > LAND;
    },
  };
}
