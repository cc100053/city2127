// A resident beat that must play in daylight borrows the city clock (rex 2026-12-03): on a night result 源 plays at noon and 樹 at
// sunset, and the clock comes back once the beat ends. The beat sets the borrowed hour and its weight from its own beat time each
// frame (reels freeze the city clock, so nothing here reads wall time); every exit (end, cancel, a new result) calls `release`.
// src/main.ts passes its hour (the held `?hour=` too) through `residentHour` before lighting the frame.

let target = 12, weight = 0;

/** Borrow the clock: `hour` at `w` (0 the city's own hour .. 1 the borrowed one). */
export function borrowHour(hour: number, w: number) { target = hour; weight = Math.min(1, Math.max(0, w)); }
export function releaseHour() { weight = 0; }
export const borrowedWeight = () => weight;

/** The hour to light the frame with: the city's `hour`, turned toward the borrowed one along the shorter way round the dial. */
export function residentHour(hour: number, to = target, w = weight) {
  if (w <= 0) return hour;
  const diff = ((to - hour) % 24 + 36) % 24 - 12;
  return ((hour + diff * w) % 24 + 24) % 24;
}
/** Night at the result: the beat borrows the clock only when the city is dark (`dark` = 1 − daylight). */
export const needsDaylight = (dark: number) => dark > .5;
