import * as THREE from 'three';

// Building shots (rex 2026-12-10, sample of three): a stop that has a shot list cuts inside its stay instead of gliding past the
// close-up. The leg in (TOUR_FLY_S) is the establishing shot; the stay opens on the function hero, which a 次へ at the shortest stay
// (DWELL_MIN_S) still shows whole, and cuts to the resident shot (the guest and their crowd beside it, people handling the building).
// Every shot keeps moving: the camera drifts from `from` to `to` over `span` s, eases to a stop past it (a held stay, up to 20 s) and
// runs back along the same line before the arrival (the leg in lands on that line). The hero is the shot the card waits for (HERO_S).
// The animated mechanism's loop is cut to the same clock (src/tourBeat.ts BEAT_AT), so each shot holds whole cycles.
// Pure in `held` (s after the arrival), like the glide it replaces.

/** The card fades in once the function hero is over, so the viewer guesses the function before reading it (rex 2026-12-10). */
export const HERO_S = 3.6;

/** Per stop: shots in order, each `[until (held s), from {p, t}, to {p, t}, span s, fov°]`; the last runs on to the end of the stay. */
export const SHOT_LISTS = {
  // Q02-C fusion plant: side-on at the tube's height, the two pulses meet and the chamber flashes (cycle 3.6 s, flash at held 2.0);
  // then from the fence walk, low, behind the guest and the residents who stopped to watch the next flash (held 5.6).
  Q02C: [
    [HERO_S, { p: [386, 25, -318], t: [312, 14, -390] }, { p: [376, 21, -332], t: [310, 14, -392] }, HERO_S, 40],
    [Infinity, { p: [355, 2.4, -411], t: [318, 13, -386] }, { p: [351, 2.4, -407], t: [317, 13, -385] }, 4.4, 50],
  ],
  // Q03-C garden eave: low from the garden's south-west corner, the lit eave bay and the car pod pulling up under it (car loop 11 → 15 s);
  // then beside the guest's group in the garden, the caller boarding the waiting car (loop 15 → 19 s).
  Q03C: [
    [HERO_S, { p: [-131, 7, 46], t: [-105, 4, 73] }, { p: [-127, 6.2, 50], t: [-105, 3.6, 73] }, HERO_S, 44],
    [Infinity, { p: [-113, 2.3, 55.5], t: [-106.5, 2.4, 71.5] }, { p: [-111, 2.2, 57.5], t: [-106.8, 2.3, 71.5] }, 4.4, 46],
  ],
  // Q05-B breathing leaf: sinking towards the leaf's edge, the mist curtains falling from the leaves onto the people in their shade;
  // then beside the guest stretching in the mist, looking up through the glowing veins as the leaf breathes out.
  Q05B: [
    [HERO_S, { p: [-241, 14, -171], t: [-210, 13, -135] }, { p: [-235, 10.5, -164], t: [-210, 12, -135] }, HERO_S, 48],
    [Infinity, { p: [-223, 2.2, -157.5], t: [-212, 6, -140] }, { p: [-221.5, 2.1, -155.5], t: [-211.5, 7, -139] }, 4.4, 46],
  ],
};

const V = a => new THREE.Vector3(...a);
const lists = Object.fromEntries(Object.entries(SHOT_LISTS).map(([key, shots]) =>
  [key, shots.map(([until, from, to, span, fov]) => ({ until, from: { p: V(from.p), t: V(from.t) }, to: { p: V(to.p), t: V(to.t) }, span, fov }))]));

/** Whether `stop` cuts inside its stay. */
export const hasShots = stop => !!stop && !!lists[stop.question + stop.option];

/** How far along its line a shot is `s` s after it starts: steady over `span`, easing to a stop 1.5 spans… past it, and back along
 *  the line before it starts (the leg's approach) at most one span. */
function along(s, span) {
  const u = s / span;
  if (u > 1) return 1 + .35 * (1 - Math.exp(-(u - 1) / .35));
  if (u < 0) return -(1 - Math.exp(u));
  return u;
}

/** The camera `held` s after the stop's arrival, or undefined where the stop has no shot list. */
export function shotPose(stop, held) {
  const shots = stop && lists[stop.question + stop.option];
  if (!shots) return undefined;
  let start = 0, n = 0;
  while (n < shots.length - 1 && held >= shots[n].until) start = shots[n++].until;
  const { from, to, span, fov } = shots[n], u = along(held - start, span);
  return { pos: from.p.clone().lerp(to.p, u), aim: from.t.clone().lerp(to.t, u), fov, shot: n };
}
