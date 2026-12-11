// The guest's hologram on the iPad (rex 2026-12-07): at a tour stop listed here the iPad shows the building as a hologram, and turning it
// turns the big screen's camera round the real one (never the building). iPad, server and big screen share these rules; the feel
// constants and the switch are `holo.*` in showTuning.ts. Every other stop, and the switch off, keeps the card and the ◀ ▶ turn.
import { tuned } from './showTuning.ts';

/** Degrees round the stop's own close-up: `yaw` as three.js turns about +Y, `pitch` up. */
export type Turn = { yaw: number; pitch: number };
export const NO_TURN: Turn = { yaw: 0, pitch: 0 };

/**
 * The 27 buildings (rex 2026-12-08: the line look, the building only). For the bake (scripts/bakeHologram.mjs): `root`: the model's name in
 * the city scene; `radius`: metres round the stop's aim that hold the whole building; `foot`: where it meets the ground, from the aim (x, z,
 * half width, and how far its legs spread), so low parts outside it (ground, trees, furniture) are left out, default all of `radius`;
 * `floor`: metres a low part has to rise above (2.5); `thick`: metres it has to measure in height (battens would only flicker); `without`: materials left out (glass that would hide what the city shows through it,
 * plants, people, effects). `yaw`: own limits where a neighbour, in any of its three options, would fill or block the big screen
 * (scripts/hologramRoom.mjs measures it in the live city).
 * A new or changed model: the row, the bake, look at the form, the measurement, tests/hologram.test.ts.
 */
export const HOLOGRAMS: Readonly<Record<string, { root: string; radius: number; foot?: readonly [x: number, z: number, reach: number, legs?: number]; floor?: number; thick?: number; without?: string; yaw?: readonly [number, number] }>> = {
  Q01A: { root: 'q12a-sky-port-tower-2127', radius: 26, foot: [-5, -6, 17.5] },
  Q01B: { root: 'q12b-water-station-2127', radius: 60 },
  Q01C: { root: 'q12c-sea-ramp-station-2127', radius: 70 },
  Q02A: { root: 'q02a-hydro-terrace', radius: 48, yaw: [-18, 15] },
  Q02B: { root: 'Q02B_Receiver', radius: 110, yaw: [-35, 2] },
  Q02C: { root: 'q02c-fusion-pulse-2127', radius: 100 },
  Q03A: { root: 'drawer-housing-2127', radius: 40, without: 'glazing', yaw: [-35, 15] },
  Q03B: { root: 'q03b-engawa-car-housing-2127', radius: 45, foot: [-1, 4, 27, 30], without: 'deck|tatami|kit_', yaw: [-35, 22] },
  Q03C: { root: 'q03c-garden-eave-housing-2127', radius: 50, thick: .35, without: 'slat|kit_|bloom|fruit|^car_', yaw: [-35, 22] },
  Q04A: { root: 'q04a-suspended-pod-tower', radius: 34, foot: [-3, 5, 7, 13] },
  Q04B: { root: 'q04b-sky-village', radius: 48, without: 'kit_wood|bark|leaf|flower|sidewalk' },
  Q04C: { root: 'q04c-shared-floor-residence', radius: 48, without: 'curtain|linen|duvet|food|cup|chair|kit_|ceramic|rail_wire|paving|sidewalk' },
  Q05A: { root: 'q05a-reverse-ac-2127', radius: 30, foot: [0, 0, 11], without: 'drone|lawn|plinth|seam|cloth|green|leaf|wood|flow$|skin', yaw: [-14, 32] },
  Q05B: { root: 'q05b-breathing-leaf-2127', radius: 34, without: 'mist|plinth|lawn|crown|bark|rock|ring|cloth|stream|aqua|white|wood|green|skin|slate|dark' },
  Q05C: { root: 'q05c-snow-cloud-2127', radius: 34, without: 'crown|bark|plinth|lawn|green|leaf|snow|water|fog|haze|flow|cloth|skin|wood|white' },
  Q06A: { root: 'q11a-rotating-shell-shelter', radius: 80, without: 'in_|plaza|^plain', yaw: [-30, 35] },
  Q06B: { root: 'q11b-floating-civic', radius: 70, without: '^plain' },
  Q06C: { root: 'q11c-vortex-power-station', radius: 90, foot: [0, 0, 45], without: 'lawn|paving|in_|^plain|cloud|vortex_(mist|band|skirt)', yaw: [-8, 35] },
  Q07A: { root: 'q06a-tensegrity-floors-2127', radius: 45, yaw: [-25, 32] },
  Q07B: { root: 'pod-frame-tower-2127', radius: 45 },
  Q07C: { root: 'q06c-strata-tower-2127', radius: 45 },
  Q08A: { root: 'q10a-solar-furnace-nocrown', radius: 106, foot: [0, 0, 57, 61], without: 'in_|lawn|paving|coping|pool|groove|power_line|ripple|water|walkway|mist' },
  Q08B: { root: 'q10b-material-bank', radius: 110, without: 'in_(green|leaf|wood)|lawn|paving|plaza' },
  Q08C: { root: 'q10c-spiral-soil-hill', radius: 118, foot: [0, 0, 65, 92], without: 'plaza|mist|veil|station|dark_panel|lift', yaw: [-35, 18] },
  Q09A: { root: 'q08a-calendar-hall-2127', radius: 45 },
  Q09B: { root: 'q08b-reconfigurable-hall-2127', radius: 40, without: 'roof_glass' },
  Q09C: { root: 'q08c-module-shelf-2127', radius: 50, without: 'kit_wood' },
};
export const hasHologram = (id: string) => !!tuned('holo.on') && Object.hasOwn(HOLOGRAMS, id);

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Down goes half as far as up: below the close-up stand the street and the roofs. */
export function clampTurn(id: string, { yaw, pitch }: Turn): Turn {
  const most = tuned('holo.yaw'), [left, right] = HOLOGRAMS[id]?.yaw ?? [-most, most], tip = tuned('holo.pitch');
  return { yaw: clamp(yaw, Math.max(-most, left), Math.min(most, right)), pitch: clamp(pitch, -tip / 2, tip) };
}
/** The building's own turn, left and right (degrees, `yaw` as clampTurn gives it). */
export function turnRange(id: string): [number, number] {
  return [clampTurn(id, { yaw: -99, pitch: 0 }).yaw, clampTurn(id, { yaw: 99, pitch: 0 }).yaw];
}
/** The palm's place sets the angle (rex 2026-12-11, `holo.palm` 1; 0 is the older speed): `x` −1…1 across the iPad, still in the middle
 *  PALM_DEAD, the building's own limit at PALM_REACH of the way to either edge. The palm right of the middle turns the near side right,
 *  like a finger dragged that way: `yaw` towards its lower end. */
export const PALM_DEAD = 0.08, PALM_REACH = 0.85;
export function palmYaw(id: string, x: number) {
  const k = Math.min(1, Math.max(0, Math.abs(x) - PALM_DEAD) / (PALM_REACH - PALM_DEAD)), [low, high] = turnRange(id);
  return k && (x > 0 ? low : high) * k;
}
/** Seconds after the arrival at which stop `index` unlocks (the same for every stop since the first stop's dive onto the guest went, rex 2026-12-10). */
export const unlockAt = (_index: number) => tuned('holo.unlock');
