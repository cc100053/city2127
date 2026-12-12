// Grab-to-confirm for the hand-controlled guest page (rex 2026-12-09: guests do not pinch). DOM-free so the node tests
// run it; times are milliseconds on the performance.now() clock, landmarks are MediaPipe's 21 normalized points.
// A fist by itself is rest. Only an open palm that is already in control and then closes, without travelling, confirms.
import { palmCentre, type Landmark } from './handPointer.ts';
import { PoseFilter, classifyPose, fingerRatio } from './handPose.ts';
import { STEADY_OFF, edgeCut, type Steady } from './handSteady.ts';

/** Read on every frame, so the `&tune` panel can change the values live. */
export type GrabTuning = {
  /** The hand is a fist below this openness… */
  grabOn: number;
  /** …and open above this one (also the open-palm threshold). */
  grabOff: number;
  /** A fist (or the release after it) has to last this long. */
  grabConfirmMs: number;
  /** Longest way from open palm to fist; a hand that stays half closed longer is resting. */
  grabCloseMs: number;
  /** Farthest the palm may travel while closing, in palm lengths (wrist to middle knuckle): more is a hand going away. */
  grabMoveMax: number;
};

/** rest = no cursor; open = palm moves the cursor; closing = cursor frozen, not yet a fist; closed = confirmed fist. */
export type GrabState = 'rest' | 'open' | 'closing' | 'closed';

const ZONE_BOTTOM = 0.85;
/** A closing or closed hand may dip a little lower than an open one, so the lowest buttons can still be held. */
const HELD_BOTTOM = 0.92;

/**
 * Tip-to-wrist over PIP-to-wrist distance of the finger that keeps the hand open: about 1.4 for a flat palm, 0.8 for
 * a fist. It is low only when the index and at least two of middle/ring/pinky are curled, so pointing is not a grab
 * and one loose finger does not prevent one. The thumb is ignored.
 */
export function handOpenness(lm: Landmark[], frameW = 640, frameH = 480, world?: Landmark[], edge = -1): number {
  const others = (['middle', 'ring', 'pinky'] as const).map(f => fingerRatio(lm, f, frameW, frameH, world, edge)).sort((a, b) => b - a);
  return Math.max(fingerRatio(lm, 'index', frameW, frameH, world, edge), others[1]);
}

export class Grab {
  state: GrabState = 'rest';
  openness = NaN;
  /** The latest hand reached the picture's edge (handSteady.ts `edge`): it may steer but not grab. */
  cut = false;
  /** Results in a row that read as a fist. */
  private fistRun = 0;
  private readonly poses = new PoseFilter(150);
  private lastSeen = 0;
  /** Where the palm was when it was last open, and its length (camera px). */
  private from = { x: 0, y: 0, size: 1 };
  private closingSince = 0;
  private shutSince?: number;
  private openSince?: number;
  private readonly tune: GrabTuning;
  private readonly steady: () => Steady;
  /** `steady` is read on every result, so the staff console's `hand.*` knobs apply at once. */
  constructor(tune: GrabTuning, steady: () => Steady = () => STEADY_OFF) { this.tune = tune; this.steady = steady; }

  /** The cursor stands still from the first curl until the hand is open again. */
  get frozen() { return this.state === 'closing' || this.state === 'closed'; }
  reset() { this.state = 'rest'; this.openness = NaN; this.cut = false; this.fistRun = 0; this.shutSince = this.openSince = undefined; this.poses.reset(); }

  /** No hand in this result. True while a short gap keeps the state; a gap never confirms or releases anything. */
  miss(t: number): boolean {
    this.shutSince = this.openSince = undefined; this.fistRun = 0;
    if (this.state !== 'rest' && t - this.lastSeen <= this.steady().gapMs) return true;
    this.reset();
    return false;
  }

  /** One frame of the controlling hand (`world`: its 3D world landmarks, if the tracker sent them); true on the frame a grab is confirmed. */
  update(lm: Landmark[], t: number, frameW = 640, frameH = 480, world?: Landmark[]): boolean {
    const { grabOff: off, grabConfirmMs: confirmMs, grabCloseMs, grabMoveMax } = this.tune;
    const steady = this.steady(), w = steady.depth && world?.length === lm.length ? world : undefined;
    const on = Math.min(this.tune.grabOn, off - 0.05);
    const palm = palmCentre(lm), x = palm.x * frameW, y = palm.y * frameH;
    const open = handOpenness(lm, frameW, frameH, w, steady.edge), cut = edgeCut(lm, steady.edge);
    this.openness = open; this.lastSeen = t; this.cut = cut;
    this.fistRun = open < on ? this.fistRun + 1 : 0;
    const from = () => { this.from = { x, y, size: Math.max(1, Math.hypot((lm[0].x - lm[9].x) * frameW, (lm[0].y - lm[9].y) * frameH)) }; };

    if (this.state === 'rest' || this.state === 'open') {
      if (this.state === 'open' && open < off && palm.y <= ZONE_BOTTOM) {
        // A hand cut off by the picture's edge has guessed fingers: it stays an open palm until it is whole again.
        if (cut) { from(); return false; }
        this.state = 'closing'; this.closingSince = t; this.shutSince = undefined;
      } else {
        this.state = this.poses.update(classifyPose(lm, frameW, frameH, ZONE_BOTTOM, off, w, steady.edge), t) === 'palm' ? 'open' : 'rest';
        from();
        return false;
      }
    }
    if (palm.y > HELD_BOTTOM) { this.reset(); return false; }
    if (this.state === 'closed') {
      if (open < off) this.openSince = undefined;
      else if (t - (this.openSince ??= t) >= confirmMs) { this.state = 'open'; this.openSince = undefined; }
      return false;
    }
    // closing
    if (open >= off) { this.state = 'open'; return false; }
    if (Math.hypot(x - this.from.x, y - this.from.y) > grabMoveMax * this.from.size) { this.reset(); return false; }
    if (open >= on || cut) {
      this.shutSince = undefined;
      if (t - this.closingSince > grabCloseMs) this.reset();
      return false;
    }
    if (t - (this.shutSince ??= t) < confirmMs || this.fistRun < steady.fistFrames) return false;
    this.state = 'closed'; this.openSince = undefined;
    return true;
  }
}
