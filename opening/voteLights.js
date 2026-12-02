import * as THREE from 'three';
import { holoRoomShot } from './holoCamera.js';

export { CROSS_WINDOW } from './holoCamera.js';

// The guest's vote lights (rex 12-02, opening demo, `?solid`): four lights rise from the HAL223 tablet, run just ahead of
// the camera along its own route, leave through the exit pane first, and in the city the result question's light flies
// on to its lot and lands with a scan ring while the other three fade (the vote journey's language, src/voteJourney.ts).
// The demo result is fixed (Q05, NE PARK, environment green); the survey wiring is its own task.
// Everything here is in window-local metres (window centre at the origin, inside = +Z, floor y = −2.4), so the room canvas
// and the city iframe compute the same positions from t alone.

/** Light origin: the screen of the placeholder tablet on HAL223's left-front tabletop corner (as the guest faces the booth).
 *  The HAL223 table task (rex's concept: two iPads, left-front and right-front) should keep the left one's screen here. */
export const VOTE_TABLET = { x: 1.2, y: -2.4 + .815, z: 10.82 };
export const VOTE_DEMO = { lot: [-210, 0, -135], radius: 24, color: '#5fe08a' };

const NEUTRAL = '#fff1d6';
const LEAD = .9;                 // seconds of the camera's route the lights run ahead
const RISE = [1, .12];           // first light leaves the screen at 1 s, the rest .12 s apart
const JOIN = [1.75, 3];          // from hovering over the tablet onto the route ahead
const FADE = [7.4, 8.2];         // the three neutral lights, once out in the air
// The result light reaches its lot as the lot comes into the pull-back's frame (≈11.5 s); its scan ring grows for 1 s,
// finishing as hero settles at 12.5 s, and the light stays on the lot as a lantern (the vote journey's mark).
export const LAND = 11.5;
const SCAN = 1;
// Per light: across-route offset, height offset (m) and world size (m). The first is the result question's light.
const LIGHTS = [[0, -.2, .34], [-.42, .02, .2], [.42, .02, .2], [0, .26, .2]];

const smooth = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const ahead = new THREE.Vector3(), next = new THREE.Vector3(), side = new THREE.Vector3();

/** Window-local positions, sizes and brightness of the four lights at t; `lot` is the result lot in window-local metres. */
export function voteLightState(t, lot) {
  const lead = holoRoomShot(t + LEAD).pos, step = holoRoomShot(t + LEAD + .05).pos;
  next.subVectors(step, lead).setY(0);
  if (next.lengthSq() < 1e-8) next.set(0, 0, -1);
  side.set(-next.z, 0, next.x).normalize();
  return LIGHTS.map(([across, up, size], i) => {
    const born = RISE[0] + i * RISE[1], rise = smooth(born, born + .55, t);
    const hover = new THREE.Vector3(VOTE_TABLET.x + across * .45, VOTE_TABLET.y + .08 + .5 * rise + up * .4, VOTE_TABLET.z - .05);
    ahead.copy(lead).addScaledVector(side, across).add(new THREE.Vector3(0, up - .15, 0));
    const pos = hover.lerp(ahead, THREE.MathUtils.smootherstep(t, JOIN[0] + i * .08, JOIN[1] + i * .08));
    let level = rise * (.75 + .25 * Math.sin(t * 5 + i * 1.7));
    if (i === 0 && lot && t > FADE[0] - .3) {
      // The result light leaves the straight line out of the window and arcs down onto its lot.
      const start = holoRoomShot(FADE[0] - .3 + LEAD).pos.add(new THREE.Vector3(0, up - .15, 0));
      const out = start.clone().add(new THREE.Vector3(0, 30, -60));
      const over = lot.clone().add(new THREE.Vector3(0, 90, 0));
      const u = THREE.MathUtils.smootherstep(t, FADE[0] - .3, LAND);
      pos.copy(new THREE.CubicBezierCurve3(start, out, over, lot).getPoint(u));
      pos.y += 6 * smooth(LAND, LAND + .6, t);   // settle into a lantern just over the lot
      level = t < LAND ? 1 : 1 - .45 * smooth(LAND, LAND + SCAN, t);
    } else if (i > 0) {
      pos.y += 3 * smooth(FADE[0], FADE[1], t);
      level *= 1 - smooth(FADE[0], FADE[1], t);
    }
    return { pos, size, level, color: i === 0 ? VOTE_DEMO.color : NEUTRAL };
  });
}

function glowMap() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.25, '#ffffffcc'); r.addColorStop(1, '#fff0');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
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
  parent.add(group);
  return {
    group,
    /** `camera` in the same space as `parent`'s world; `show` false hides everything. */
    update(t, camera, show = true) {
      group.visible = show && t > RISE[0];
      if (!group.visible) return;
      group.updateMatrixWorld();
      const state = voteLightState(t, lot);
      state.forEach(({ pos, size, level, color }, i) => {
        const sprite = sprites[i];
        sprite.position.copy(pos);
        local.copy(pos).applyMatrix4(group.matrixWorld);
        const scale = Math.max(size, camera.position.distanceTo(local) * minAngle * (i ? .6 : 1));
        sprite.scale.setScalar(scale * (i ? 1 : 1.15 + .15 * Math.sin(t * 4)));
        if (daylight) { sprite.material.color.set(color); sprite.material.opacity = Math.min(1, level); }
        else sprite.material.color.set(color).multiplyScalar(1.6 * level);
        sprite.visible = level > .002;
      });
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

