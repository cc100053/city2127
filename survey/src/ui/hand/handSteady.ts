// Steadier hand reading for real rooms (rex 2026-12-12: unsteady when the body is off to the side and the hand reaches in, and in
// front of a busy background). DOM-free so the node tests run it. Every check here is switched by the staff console's `hand.*` knobs
// (shared/showTuning.ts); `hand.on` 0 gives back the reading of 2026-12-12 exactly (STEADY_OFF).
import type { Landmark } from './handPointer.ts';

export type Steady = {
  /** Finger curl from MediaPipe's 3D world landmarks (metres, hand-centred) instead of the flat picture: a palm turned edge-on or
   *  fingers pointing at the lens no longer read as curled. */
  depth: boolean;
  /** A hand with a point this close to the picture's edge (fraction of the picture; 0 = only points outside it) is cut off: its hidden
   *  fingers are guessed, so it may move the cursor but never starts or confirms a grab. Negative: no check. */
  edge: number;
  /** A hand lost for up to this long keeps its state, and an open palm keeps its cursor (ms). */
  gapMs: number;
  /** An open palm lost for a moment keeps its cursor (blind) instead of dropping it. */
  holdOpen: boolean;
  /** Hands whose palm (wrist to middle knuckle) is shorter than this fraction of the picture's height are ignored: people far behind. */
  minSize: number;
  /** A grab is confirmed only after this many results in a row read as a fist, on top of the time (one noisy result is not a grab). */
  fistFrames: number;
};

/** The reading before 2026-12-12. */
export const STEADY_OFF: Steady = { depth: false, edge: -1, gapMs: 300, holdOpen: false, minSize: 0, fistFrames: 1 };

/** MediaPipe options the worker applies live (HandLandmarker.setOptions). */
export type DetectOptions = { numHands: number; minHandDetectionConfidence: number; minHandPresenceConfidence: number; minTrackingConfidence: number };
export const DETECT_OFF: DetectOptions = { numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 };
export const sameDetect = (a: DetectOptions, b: DetectOptions) =>
  a.numHands === b.numHands && a.minHandDetectionConfidence === b.minHandDetectionConfidence
  && a.minHandPresenceConfidence === b.minHandPresenceConfidence && a.minTrackingConfidence === b.minTrackingConfidence;

/** True when any point of the hand lies within `margin` of the picture's edge or outside it (normalized landmarks). */
export function edgeCut(lm: Landmark[], margin: number): boolean {
  if (margin < 0) return false;
  const lo = margin, hi = 1 - margin;
  return lm.some(p => p.x < lo || p.x > hi || p.y < lo || p.y > hi);
}

/** Palm length (wrist to middle knuckle) over the picture's height. */
export function palmSize(lm: Landmark[], frameW = 640, frameH = 480): number {
  return Math.hypot((lm[0].x - lm[9].x) * frameW, (lm[0].y - lm[9].y) * frameH) / Math.max(1, frameH);
}
