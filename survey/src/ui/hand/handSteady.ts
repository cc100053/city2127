// Steadier hand reading for real rooms (rex 2026-12-12: unsteady when the body is off to the side and the hand reaches in, and in
// front of a busy background). DOM-free so the node tests run it. Every check here is switched by the staff console's `hand.*` knobs
// (shared/showTuning.ts); `hand.on` 0 gives back the reading of 2026-12-12 exactly (STEADY_OFF).
import type { Landmark } from './handPointer.ts';

export type Steady = {
  /** Finger curl from MediaPipe's 3D world landmarks (metres, hand-centred) instead of the flat picture: a palm turned edge-on or
   *  fingers pointing at the lens no longer read as curled. */
  depth: boolean;
  /** A hand whose wrist or a knuckle is this close to the picture's edge (fraction of the picture; 0 = only points outside it) is cut
   *  off: it may move the cursor but never starts or confirms a grab. A fingertip past this line only makes its own finger read as
   *  straight (a curled finger lies by the palm, inside the picture), so a raised hand whose fingers leave the top can still grab once
   *  they curl back in. Negative: no check, fingertips as MediaPipe guesses them. */
  edge: number;
  /** Palm height in the picture (fraction from the top) that puts the cursor at the screen's top; the bottom stays at 0.8. Lower than
   *  0.2 is never needed: 0.3 leaves room for the fingers above a hand at the top row (rex 2026-12-12). */
  top: number;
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
export const STEADY_OFF: Steady = { depth: false, edge: -1, top: 0.2, gapMs: 300, holdOpen: false, minSize: 0, fistFrames: 1 };

/** MediaPipe options the worker applies live (HandLandmarker.setOptions). */
export type DetectOptions = { numHands: number; minHandDetectionConfidence: number; minHandPresenceConfidence: number; minTrackingConfidence: number };
export const DETECT_OFF: DetectOptions = { numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 };
export const sameDetect = (a: DetectOptions, b: DetectOptions) =>
  a.numHands === b.numHands && a.minHandDetectionConfidence === b.minHandDetectionConfidence
  && a.minHandPresenceConfidence === b.minHandPresenceConfidence && a.minTrackingConfidence === b.minTrackingConfidence;

/** The wrist and the four knuckles: the points that say where the hand is, whatever its fingers do. */
export const HAND_BASE = [0, 5, 9, 13, 17] as const;
/** True when `p` lies within `margin` of the picture's edge or outside it (normalized). Negative margin: never. */
export const pastEdge = (p: Landmark, margin: number) => margin >= 0 && (p.x < margin || p.x > 1 - margin || p.y < margin || p.y > 1 - margin);
/** True when the wrist or a knuckle lies within `margin` of the picture's edge or outside it (normalized landmarks). */
export function edgeCut(lm: Landmark[], margin: number): boolean {
  return HAND_BASE.some(i => pastEdge(lm[i], margin));
}

/**
 * How many hands to ask MediaPipe for when one is set and the staff console's `hand.auto` is on. With one, MediaPipe follows the first hand it finds and
 * stops looking, so a far person's hand can hold the tracking while the guest's is ignored. A hand smaller than `minSize` asks for two
 * (both are followed, and the pointer keeps the guest's); `holdMs` after the last far hand it goes back to one, which costs less.
 */
export class HandCount {
  private farAt = -Infinity;
  update(hands: Landmark[][], t: number, frameW: number, frameH: number, minSize: number, holdMs = 3000): 1 | 2 {
    if (minSize > 0 && hands.some(h => palmSize(h, frameW, frameH) < minSize)) this.farAt = t;
    return t - this.farAt < holdMs ? 2 : 1;
  }
  reset() { this.farAt = -Infinity; }
}

/** Palm length (wrist to middle knuckle) over the picture's height. */
export function palmSize(lm: Landmark[], frameW = 640, frameH = 480): number {
  return Math.hypot((lm[0].x - lm[9].x) * frameW, (lm[0].y - lm[9].y) * frameH) / Math.max(1, frameH);
}
