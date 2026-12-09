import * as THREE from 'three';

// Idle screen, option A (rex 2026-12-06): with no guest the big screen holds 2027 hero for IDLE_DELAY s, then the camera
// sweeps a wide arc round Fuji TV on the hero side (rex: a wide arc, not a full circle) while the light drifts from noon to
// late afternoon and back. When a guest starts, the arrival takes the camera from wherever the sweep left it: the offset
// unwinds over the arrival's first TAKEOVER s (the short way round, before the glass); the light comes back to noon over
// HOUR_BACK s, mostly while the guest is already in the venue, so the sun does not race across the city during the dive.

export const IDLE_DELAY = 8;
/** Sweep ±ARC round the vertical axis through the hero aim, one sweep each way per PERIOD s (peak ≈ 1°/s). rex 2026-12-09 after the
 *  real-device test: ±60° swung too far, ±30° by default; staff set it live on the phone console (`idle.arc`, showTuning.ts). */
export const ARC = THREE.MathUtils.degToRad(30);
export const PERIOD = 180;
/** Seconds over which the sweep, the breathing and the light grow from the still hero. */
export const RAMP = 8;
/** The camera eases in to (1 − DOLLY) of the hero distance and lifts LIFT m, on periods that never line up with the sweep. */
export const DOLLY = .08, DOLLY_PERIOD = 97;
export const LIFT = 30, LIFT_PERIOD = 71;
/** Noon → PEAK_HOUR → noon, on the + side of the arc only: on the − side the camera faces the afternoon sun's glare on the
 *  bay (2026-12-06 stills, from 13.5 h), so the light warms only as the camera turns away from it, and is noon again by 0°. */
export const BASE_HOUR = 12, PEAK_HOUR = 16.5;
/** Seconds from the guest's start: the pose offset is gone by TAKEOVER (the glass is at 2.75 s, the room dissolves in from 2.45 s). */
export const TAKEOVER = 1.9;
export const HOUR_BACK = 6;
export const CTA_IN = [2, 4];

const { smoothstep, smootherstep } = THREE.MathUtils;
const wave = (e, period) => (1 - Math.cos(2 * Math.PI * e / period)) / 2;

/** The idle offset `e` s after the sweep started: yaw (rad), distance scale, lift (m) and hour. 0 at e = 0. `arc`: the sweep's half-width (rad). */
export function idleOffset(e, arc = ARC) {
  if (!(e > 0)) return { yaw: 0, scale: 1, lift: 0, hour: BASE_HOUR };
  const grow = smoothstep(e, 0, RAMP);
  return {
    yaw: arc * grow * Math.sin(2 * Math.PI * e / PERIOD),
    scale: 1 - DOLLY * grow * wave(e, DOLLY_PERIOD),
    lift: LIFT * grow * wave(e, LIFT_PERIOD),
    hour: BASE_HOUR + (PEAK_HOUR - BASE_HOUR) * grow * Math.max(0, Math.sin(2 * Math.PI * e / PERIOD)) ** 1.5,
  };
}

/** The offset left over `t` s into the arrival, from the offset the guest found. */
export function takeoverOffset(found, t) {
  const k = 1 - smootherstep(t, 0, TAKEOVER), h = 1 - smootherstep(t, 0, HOUR_BACK);
  return { yaw: found.yaw * k, scale: 1 + (found.scale - 1) * k, lift: found.lift * k, hour: BASE_HOUR + (found.hour - BASE_HOUR) * h };
}

const _v = new THREE.Vector3(), _axis = new THREE.Vector3(0, 1, 0);
/** Moves a city pose (pos and aim, in place) by the offset round `pivot`: turned, drawn in and lifted together. */
export function applyOffset(pos, aim, offset, pivot) {
  for (const p of [pos, aim]) p.copy(_v.copy(p).sub(pivot).applyAxisAngle(_axis, offset.yaw).multiplyScalar(offset.scale).add(pivot)).setY(p.y + offset.lift);
}

/** Call to action: in as the sweep starts, out at once when a guest starts. */
export function ctaOpacity(e) {
  return e > 0 ? smoothstep(e, CTA_IN[0], CTA_IN[1]) : 0;
}
