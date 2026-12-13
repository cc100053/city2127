import * as THREE from 'three';

// Idle screen, option A (rex 2026-12-06): with no guest the big screen holds 2027 hero for IDLE_DELAY s, then the camera
// sweeps a wide arc round the Fuji TV sphere, left of hero only (rex: a wide arc, not a full circle; 2026-12-11: the ball always
// in view) while the light drifts from noon to late afternoon near hero and back; at the far end the sun glints on the ball. When a guest starts, the arrival takes the camera from wherever the sweep left it: the offset
// unwinds over the arrival's first TAKEOVER s (the short way round, before the glass); the light comes back to noon over
// HOUR_BACK s, mostly while the guest is already in the venue, so the sun does not race across the city during the dive.

export const IDLE_DELAY = 1.5;
/** Sweep from hero out to −ARC and back round the vertical axis through IDLE_PIVOT, once per PERIOD s (peak ≈ 1.31°/s). rex 2026-12-09
 *  after the real-device test: ±60° swung too far, 30° by default; staff set it live on the phone console (`idle.arc`, showTuning.ts).
 *  rex 2026-12-11: the Fuji TV ball always in view, so the sweep never turns right of hero, where Fuji TV's own tower moves in
 *  front of the sphere. Share of the sphere's disc seen on the live idle pose (ray grid, 2026-12-11): −30° 100 %, −20° 93 %,
 *  −10° 74 %, 0° (hero) 43 %, +4° 34 % (a sliver on screen), +8° 24 %, +10° 15 %. */
export const ARC = THREE.MathUtils.degToRad(30);
export const PERIOD = 72;
/** The sweep turns round the 2027 Fuji TV sphere's plan centre (rex 2026-12-11, idle polish A), so the sphere stays in view
 *  as we look right over the waterfront on the way out and left along the guideway on the way back. */
export const IDLE_PIVOT = new THREE.Vector3(14, 135, 44);
/** Seconds over which the sweep, the breathing and the light grow from the still hero. */
export const RAMP = 4;
/** Push in twice, once on each leg. Rise to the wide Fuji view at the outer turn. */
export const DOLLY = .18, DOLLY_PERIOD = PERIOD / 2;
export const LIFT = 60, LIFT_PERIOD = PERIOD;
/** Noon → PEAK_HOUR → noon, only near hero (idleOffset): out on the arc the camera faces the afternoon sun's glare on the bay. */
export const BASE_HOUR = 12, PEAK_HOUR = 16.5;
/** Seconds from the guest's start: the pose offset is gone by TAKEOVER (the glass is at 2.75 s, the room dissolves in from 2.45 s). */
export const TAKEOVER = 1.9;
/** Idle-only zoom (rex 2026-12-12, WP2): the hero's FOV 42 narrows to 42 + ZOOM_FOV = 36 and the aim drops ZOOM_DROP m, so the
 *  city fills the frame and the sky halves; grown with the sweep's ramp and unwound with its pose inside TAKEOVER, so the arrival
 *  and the 2127 hero are untouched. `zoom` in the offset is the share applied (0–1). */
export const ZOOM_FOV = -6, ZOOM_DROP = 14;
/** ZOOM_DROP is measured on the hero aim, HERO_REACH m from the hero camera; nearer aims (the arrival's is 40 m out) drop in proportion,
 *  so the gaze tilts by the same ≈ 0.9°. */
export const HERO_REACH = 910;
export const HOUR_BACK = 6;
export const CTA_IN = [2, 4];

const { smoothstep, smootherstep } = THREE.MathUtils;
const wave = (e, period) => (1 - Math.cos(2 * Math.PI * e / period)) / 2;

/** The idle offset `e` s after the sweep started: yaw (rad), distance scale, lift (m) and hour. 0 at e = 0. `arc`: how far left
 *  the sweep turns (rad). The light warms only as the camera comes back within WARM_ARC of hero, facing away from the afternoon
 *  sun (on the far side the bay glares, 2026-12-06 stills, from 13.5 h), and not on the first way out: noon at hero at the start. */
export function idleOffset(e, arc = ARC) {
  if (!(e > 0)) return { yaw: 0, scale: 1, lift: 0, hour: BASE_HOUR, zoom: 0, pan: 0 };
  const grow = smoothstep(e, 0, RAMP), out = wave(e, PERIOD);
  return {
    zoom: grow,
    pan: Math.min(1, arc / ARC) * grow * Math.sin(2 * Math.PI * e / PERIOD),
    yaw: -arc * grow * out,
    scale: 1 - DOLLY * grow * wave(e, DOLLY_PERIOD),
    lift: LIFT * grow * wave(e, LIFT_PERIOD),
    hour: BASE_HOUR + (PEAK_HOUR - BASE_HOUR) * smoothstep(e, PERIOD / 2, PERIOD * .8) * Math.max(0, 1 - out / WARM) ** 1.5,
  };
}
/** Share of the way out within which the light warms: a quarter, 7.5° of the default 30°. */
const WARM = .25;

/** Sun glint on the sphere, 0–1: catches as the sweep nears its far end, where the whole ball stands clear of Fuji TV's towers
 *  (near hero the tower hides the side the sun mirrors from). `arc`: the sweep's half-width now (rad). */
export const glintOf = (offset, arc = ARC) => offset && arc > 0 ? smoothstep(-offset.yaw / arc, .6, .97) : 0;

/** The offset left over `t` s into the arrival, from the offset the guest found. */
export function takeoverOffset(found, t) {
  const k = 1 - smootherstep(t, 0, TAKEOVER), h = 1 - smootherstep(t, 0, HOUR_BACK);
  return { pan: found.pan * k, yaw: found.yaw * k, scale: 1 + (found.scale - 1) * k, lift: found.lift * k, hour: BASE_HOUR + (found.hour - BASE_HOUR) * h, zoom: (found.zoom ?? 0) * k };
}

const _v = new THREE.Vector3(), _axis = new THREE.Vector3(0, 1, 0);
/** Moves a city pose (pos and aim, in place) by the offset round `pivot`: turned, drawn in and lifted together; the idle zoom
 *  lowers the aim alone (the gate's pan passes no `zoom`). */
export function applyOffset(pos, aim, offset, pivot) {
  for (const p of [pos, aim]) p.copy(_v.copy(p).sub(pivot).applyAxisAngle(_axis, offset.yaw).multiplyScalar(offset.scale).add(pivot)).setY(p.y + offset.lift);
  if (!offset.zoom) return;
  // The arrival looks just 40 m ahead. Scale both aim shifts to its reach so the handoff keeps the same gaze.
  const reach = pos.distanceTo(aim), pan = offset.pan ?? 0;
  // Shift by about a third of the half-frame. Tilt down further over the waterfront to clear the CTA.
  aim.addScaledVector(_v.subVectors(aim, pos).cross(_axis).normalize(), reach * .215 * pan);
  aim.y -= reach * (ZOOM_DROP / HERO_REACH * offset.zoom + (.135 + .02 * pan) * pan ** 2);
}
/** The FOV under the idle zoom. */
export const zoomedFov = (fov, offset) => fov + ZOOM_FOV * (offset?.zoom ?? 0);

/** Call to action: in as the sweep starts, out at once when a guest starts. */
export function ctaOpacity(e) {
  return e > 0 ? smoothstep(e, CTA_IN[0], CTA_IN[1]) : 0;
}
