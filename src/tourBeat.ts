// Tour beats (building shots, rex 2026-12-10): a building whose mechanism runs on a loop longer than a shot, or whose cycle must not be
// cut in the middle, plays it on the tour's clock instead of the city's while it is a stop: the big screen tells the city when each of
// the guest's stops arrives (opening/opening.js → `cityTourBeats`), and the building's motion reads its loop time from here. Outside a
// tour, and for buildings without a beat, the loop runs on the city clock as before.

/** Loop time (s) of each beat-locked building at the moment its stop arrives: the shot list (opening/tourShots.js) is cut to it.
 *  Q02-C: the pulses leave the end halls 0.6 s into the stay, so the first shot sees a whole 3.6 s cycle, flash included.
 *  Q03-C: the car is 8 s into its 12 s run in, so it pulls up under the lit eave during the first shot and waits while the resident boards.
 *  Q05-B: the leaf breathes in through the first shot and out through the second (5 s breath, trough at loop 3.75 s).
 *  Q01-A: the arriving pod has turned at the berth mouth and backs in to dock (11–13.5 s) in the first shot; it slides out in the second.
 *  Q01-B: the foil boat sets down and sidesteps into its berth (to 17 s) in the first shot and lies there through the second.
 *  Q01-C: the train breaks the surface (s 74 → 50) in the first shot and climbs to the gate through the second.
 *  Q02-B: a light packet lands in the aperture 1.3 s into the stay, and every 1.2 s after (src/bayFlower.ts).
 *  Q03-A: a drawer sets its car down at the street (14 s) in the first shot; the car rolls out to its stop (17–22 s) in the second.
 *  Q03-B: a shared egg car backs down into its socket (15–27 s) in the first shot; its flap drops and its roof opens into a tatami room
 *  (27.5–29.5 s) in the second. */
export const BEAT_AT: Readonly<Record<string, number>> = { Q02C: 3, Q03C: 11, Q05B: 2.5, Q01A: 10, Q01B: 13, Q01C: 4, Q02B: 0, Q03A: 12, Q03B: 22 };

const origins = new Map<string, number>();

/** City time (s) at which each building's stop arrives (`null`: not on the tour). */
export function setTourBeats(arrivals: Readonly<Record<string, number | null>>) {
  for (const [key, at] of Object.entries(arrivals)) {
    if (!(key in BEAT_AT)) continue;
    if (at === null || !Number.isFinite(at)) origins.delete(key);
    else origins.set(key, at);
  }
}

/** The loop clock `key`'s motion reads at city time `now`: its stop's beat while it is on a tour, else `now` itself. */
export function beatClock(key: string, now: number) {
  const origin = origins.get(key);
  return origin === undefined ? now : now - origin + BEAT_AT[key];
}
