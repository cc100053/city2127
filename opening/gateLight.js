// WP4 (rex 2026-12-12): the ending's light. Back on 2127 hero, while the gate waits for the guest's grab, the city runs a day → dusk →
// night loop on its own (the fist does not drive it, and it adds no time: it only runs while the gate is open anyway). The grab freezes
// it, the wave takes the city back to 2027 at that hour (so a night grab shows the 2027 night), and once the screen is back to idle the
// light returns to noon after a short hold: forward through dawn from evening or night, straight back from the afternoon.

/** The loop's keys, [seconds after the gate opened, hour]: noon, afternoon, sunset, night held, small hours, sunrise, noon (36 = noon
 *  next day). The city's daylight turns over between about 17.2 and 18.5 (src/dayCycle.ts, and 5.5–6.8 at dawn), so each gets 8 s. */
export const GATE_DAY = [[0, 12], [3, 15], [6, 17.4], [14, 18.6], [17, 21], [21, 21], [24, 29.4], [32, 30.6], [35, 36]];
export const GATE_DAY_S = GATE_DAY[GATE_DAY.length - 1][0];
/** After the journey: the screen holds the hour it came home at for HOME_HOLD s, then eases to noon over HOME_RISE s. */
export const HOME_HOLD = 3, HOME_RISE = 6;

const smooth = k => k * k * (3 - 2 * k);
/** The loop's hour (0–24) `u` s after the gate opened, `base` the page's own hour (noon). */
export function gateHour(u, base = 12) {
  const v = ((u % GATE_DAY_S) + GATE_DAY_S) % GATE_DAY_S;
  let i = 1;
  while (GATE_DAY[i][0] < v) i++;
  const [t0, h0] = GATE_DAY[i - 1], [t1, h1] = GATE_DAY[i], h = h0 + (h1 - h0) * smooth((v - t0) / (t1 - t0)) + base - 12;
  return ((h % 24) + 24) % 24;
}
/** Hour offset from `wanted` that starts the way home from `hour`: forward through the night (negative, run down to 0) from evening
 *  and night, straight back from the day. `dusk`: the hour from which it goes forward. Add it to `wanted` and wrap to 0–24 before
 *  sending it to the city. */
export function homeOffset(hour, wanted, dusk = 19) {
  return hour >= dusk || hour < 6 ? -(((wanted - hour) % 24) + 24) % 24 : hour - wanted;
}
/** Wraps a running hour to the city's 0–24. */
export const wrapHour = h => ((h % 24) + 24) % 24;
