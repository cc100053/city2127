import * as THREE from 'three';
import { GATE_DAY_S, gateHour, homeOffset } from './gateLight.js';

// Idle screen, option A (rex 2026-12-06): with no guest the big screen holds 2027 hero for IDLE_DELAY s, then the camera
// sweeps a wide arc round the Fuji TV sphere, left of hero only (rex: a wide arc, not a full circle; 2026-12-11: the ball always
// in view) while the 2027 city runs through the 2127 ending's day (idleHour); at the far end the sun glints on the ball. When a guest starts, the arrival takes the camera from wherever the sweep left it: the offset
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
/** The hour the sweep starts at and the arrival comes back to. */
export const BASE_HOUR = 12;
/** The 2027 city's day (rex 2026-12-15: 2027 also turns day and night, the S2 clock shows the city's hour; then: exactly the 2127
 *  ending's day): the gate's loop (gateLight.js GATE_DAY, 35 s: quick afternoon, slow sunset, night held, quick small hours, slow
 *  sunrise, quick morning), running on its own beside the 72 s sweep. The light no longer waits for hero, so the arc may see the
 *  afternoon or morning sun on the bay (rex 2026-12-06 stills). */
export const DAY = GATE_DAY_S;
/** The S2 clock for a city hour: HH:MM in CLOCK_STEP-minute steps, so the fast city day reads as a time-lapse, not a blur
 *  (one city hour passes in about a second in the quick parts). */
export const CLOCK_STEP = 5;
export function clockText(hour) {
  const m = Math.floor((((hour % 24) + 24) % 24) * 60 / CLOCK_STEP + 1e-9) * CLOCK_STEP, pad = n => String(n).padStart(2, '0');
  return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
}
/** The city's hour (0–24) `e` s into the sweep: the 2127 ending's loop, noon at the start. */
export const idleHour = e => e > 0 ? gateHour(e, BASE_HOUR) : BASE_HOUR;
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
/** The idle day's dusk: from here the city is more night than day (src/dayCycle.ts daylight < .5), so the takeover goes on through
 *  dawn rather than back through the sunset. */
export const IDLE_DUSK = 17.85;
export const CTA_IN = [2, 4];

const { smoothstep, smootherstep } = THREE.MathUtils;
const wave = (e, period) => (1 - Math.cos(2 * Math.PI * e / period)) / 2;

/** The idle offset `e` s after the sweep started: yaw (rad), distance scale, lift (m) and hour. 0 at e = 0. `arc`: how far left
 *  the sweep turns (rad). The hour is the city's day (idleHour), noon at the start. */
export function idleOffset(e, arc = ARC) {
  if (!(e > 0)) return { yaw: 0, scale: 1, lift: 0, hour: BASE_HOUR, zoom: 0, pan: 0 };
  const grow = smoothstep(e, 0, RAMP), out = wave(e, PERIOD);
  return {
    zoom: grow,
    pan: Math.min(1, arc / ARC) * grow * Math.sin(2 * Math.PI * e / PERIOD),
    yaw: -arc * grow * out,
    scale: 1 - DOLLY * grow * wave(e, DOLLY_PERIOD),
    lift: LIFT * grow * wave(e, LIFT_PERIOD),
    hour: idleHour(e),
  };
}
/** Sun glint on the sphere, 0–1: catches as the sweep nears its far end, where the whole ball stands clear of Fuji TV's towers
 *  (near hero the tower hides the side the sun mirrors from). `arc`: the sweep's half-width now (rad). */
export const glintOf = (offset, arc = ARC) => offset && arc > 0 ? smoothstep(-offset.yaw / arc, .6, .97) : 0;

/** The offset left over `t` s into the arrival, from the offset the guest found. The light comes back to noon the way the ending
 *  comes home (gateLight.js homeOffset): straight back from the afternoon, forward through dawn once the sun is down (IDLE_DUSK, so
 *  a guest who comes at dusk never sees the sunset run backwards). The hour may run below 0; the screen wraps it. */
export function takeoverOffset(found, t) {
  const k = 1 - smootherstep(t, 0, TAKEOVER), h = 1 - smootherstep(t, 0, HOUR_BACK);
  return { pan: found.pan * k, yaw: found.yaw * k, scale: 1 + (found.scale - 1) * k, lift: found.lift * k, hour: BASE_HOUR + homeOffset(found.hour, BASE_HOUR, IDLE_DUSK) * h, zoom: (found.zoom ?? 0) * k };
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
