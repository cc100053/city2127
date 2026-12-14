// 答一題，大屏即刻起一座樓 (rex 2026-12-10): the timing of one answer's build, on the venue's clock. The guest picks (a 0.5 s gold flash
// on the iPad), the big screen cuts hard to that option's 2027 lot, a scan line prints the building as a hologram, the shot holds, and
// the screen cuts back to HAL223. A pick made while the last lot is still on screen cuts straight on to the next lot. Pure in time,
// so a recording can seek. The hologram stays on its lot, glowing, until the wave turns it into the 2127 building (src/answerHolo.ts).

/** Seconds from the pick to the cut: the iPad's gold flash. */
export const PICK_FLASH = .5;
/** Seconds from the cut to the first printed layer (the ring lands first), the print itself, and the hold before the cut back. */
export const RING = .3, PRINT = 2.5, HOLD = .5;
/** Seconds on the lot, from the cut to the cut back. */
export const LOT = RING + PRINT + HOLD;
/** The sample's picks, seconds after landing in HAL223 (`&picks=`): the guest reading and answering four questions. */
export const SAMPLE_PICKS = [3, 8.5, 14, 19.5];
/** Seconds the venue holds after the last cut back before the send. */
export const BEFORE_SEND = 1.5;

/** The cut of each pick (venue seconds). */
export const cutsOf = picks => picks.map(p => p + PICK_FLASH);
/** Seconds from landing to the send for these picks. */
export const answeringFor = picks => Math.max(0, ...cutsOf(picks)) + LOT + BEFORE_SEND;

/** The lot on screen at venue time `t`: { index, e } (e seconds since its cut) or null in the venue. A later cut ends an earlier lot. */
export function lotAt(t, cuts) {
  let on = null;
  cuts.forEach((cut, index) => { if (t >= cut && t < cut + LOT) on = { index, e: t - cut }; });
  return on;
}
/** How far the scan line has printed `e` seconds after the cut: 0 until the ring lands, 1 at the top, and on past 1 as the line settles. */
export const printAt = e => Math.max(0, (e - RING) / PRINT);
/** Every hard cut (venue seconds): into each lot, and back to the venue unless the next lot took over first. */
export const cutTimes = cuts => cuts.flatMap((cut, i) => cuts[i + 1] !== undefined && cuts[i + 1] < cut + LOT ? [cut] : [cut, cut + LOT]);
/** Seconds since the last hard cut at or before `t`, for the flash: Infinity before the first. */
export const sinceCut = (t, cuts) => Math.min(Infinity, ...cutTimes(cuts).filter(at => t >= at).map(at => t - at));

/** A tour can look up from the street. Backing away on that line would put the print camera underground.
 *  Look over the elevated paths at the housing lots. Face Q07A from the south to clear the tower on its west. */
export function printDirection(direction, id) {
  if (id === 'Q07A') direction.set(0, 1, 1);
  const elevation = id.startsWith('Q03') ? Math.PI / 4 : Math.PI / 7;
  const horizontal = Math.hypot(direction.x, direction.z);
  return direction.setY(Math.max(direction.y, horizontal * Math.tan(elevation))).normalize();
}
