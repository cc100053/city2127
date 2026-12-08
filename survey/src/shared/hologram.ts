// The guest's hologram on the iPad (rex 2026-12-07): at a tour stop listed here the iPad shows the building as a hologram, and turning it
// turns the big screen's camera round the real one (never the building). iPad, server and big screen share these rules; the feel
// constants and the switch are `holo.*` in showTuning.ts. Every other stop, and the switch off, keeps the card and the ◀ ▶ turn.
import { tuned } from './showTuning.ts';
import { DWELL_MIN_S } from './timeJump.ts';

/** Degrees round the stop's own close-up: `yaw` as three.js turns about +Y, `pitch` up. */
export type Turn = { yaw: number; pitch: number };
export const NO_TURN: Turn = { yaw: 0, pitch: 0 };

/**
 * SAMPLE (rex checks it before any other model gets one): the two reset-state buildings (Q01–Q04 are drawn first after a reset, A is their
 * initial option) with open air round them (4 m at the least: Q04-A's low left corner passes over a roof). `root`: the model's name in the city scene, `radius`: metres round the stop's aim
 * that the baked form keeps (scripts/bakeHologram.mjs); `foot`: where the building meets the ground, from the aim (x, z, half width, and how
 * far its legs spread): low parts outside it (ground, trees, furniture) are left out; `yaw`: own limits where a neighbour stands nearer than `holo.yaw`.
 * Rollout: add the row, run the bake, run tests/hologram.test.ts (it fails where the camera has no room; narrow `yaw` there).
 */
export const HOLOGRAMS: Readonly<Record<string, { root: string; radius: number; foot: readonly [x: number, z: number, reach: number, legs?: number]; yaw?: readonly [number, number] }>> = {
  Q01A: { root: 'q12a-sky-port-tower-2127', radius: 26, foot: [-5, -6, 17.5] },
  Q04A: { root: 'q04a-suspended-pod-tower', radius: 34, foot: [-3, 5, 7, 13] },
};
export const hasHologram = (id: string) => !!tuned('holo.on') && Object.hasOwn(HOLOGRAMS, id);

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Down goes half as far as up: below the close-up stand the street and the roofs. */
export function clampTurn(id: string, { yaw, pitch }: Turn): Turn {
  const most = tuned('holo.yaw'), [left, right] = HOLOGRAMS[id]?.yaw ?? [-most, most], tip = tuned('holo.pitch');
  return { yaw: clamp(yaw, Math.max(-most, left), Math.min(most, right)), pitch: clamp(pitch, -tip / 2, tip) };
}
/** Seconds after the arrival at which stop `index` unlocks: the resident scene reads first, and at the first stop the guest's own wave. */
export const unlockAt = (index: number) =>
  Math.max(tuned('holo.unlock'), index === 0 && tuned('guest.on') ? Math.min(DWELL_MIN_S, tuned('guest.closeUp') + tuned('guest.widen')) : 0);
