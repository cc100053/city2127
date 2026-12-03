// Easing for clip-driven resident scenes (resident-cinematic rule 5: anticipation, a fast move with a little overshoot, a hold).
// Shared by genTimeline.ts and itsukiTimeline.ts.
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const sm = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
/** 0 before `a`, 1 after `b`, smooth between. */
export const ramp = (t: number, a: number, b: number) => sm((t - a) / (b - a));
/** Up over [a0, a1], held, down over [b0, b1]. */
export const hold = (t: number, a0: number, a1: number, b0: number, b1: number) => ramp(t, a0, a1) * (1 - ramp(t, b0, b1));
/** A move with anticipation (dips `back` the other way first) and a small overshoot before it settles; continuous in u. */
export const act = (u: number, back = .12, over = .08) => {
  const c = clamp01(u);
  if (c < .2) return -back * Math.sin(Math.PI * c / .2);
  const v = (c - .2) / .8;
  return sm(v) + over * Math.max(0, Math.sin(2 * Math.PI * (v - .5)));
};
/** Shortest-way blend of two yaws (radians). */
export const mixYaw = (a: number, b: number, w: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * w;
