// Hand pointer logic (M1): turns HandLandmarker results into a screen cursor, pinch edges and dwell selection.
// With a Grab (handGrab.ts, the guest page) closing the hand selects instead of the pinch (the spike page).
// DOM-free so the node tests run it directly; times are milliseconds on the performance.now() clock.

import type { Grab } from './handGrab.ts';
import { STEADY_OFF, palmSize, type Steady } from './handSteady.ts';

export type Point = { x: number; y: number };
export type Landmark = { x: number; y: number; z?: number };

/** One-Euro filter (Casiez et al. 2012) for one coordinate; t in seconds. */
export class OneEuro {
  private x?: number;
  private dx = 0;
  private t?: number;
  private minCutoff: number;
  private beta: number;
  private readonly dCutoff: number;
  constructor(minCutoff = 1.0, beta = 0.01, dCutoff = 1.0) { this.minCutoff = minCutoff; this.beta = beta; this.dCutoff = dCutoff; }
  reset() { this.x = undefined; this.t = undefined; this.dx = 0; }
  /** Changes the smoothing live (the staff console's `hand.smooth` and `hand.beta`). */
  set(minCutoff: number, beta: number) { this.minCutoff = minCutoff; this.beta = beta; }
  filter(value: number, t: number): number {
    if (this.x === undefined || this.t === undefined || t <= this.t) { this.x = value; this.t = t; this.dx = 0; return value; }
    const dt = t - this.t;
    const alpha = (cutoff: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    const rawDx = (value - this.x) / dt;
    this.dx += alpha(this.dCutoff) * (rawDx - this.dx);
    this.x += alpha(this.minCutoff + this.beta * Math.abs(this.dx)) * (value - this.x);
    this.t = t;
    return this.x;
  }
}

export type HandBox = { area: number; cx: number; cy: number };

export function handBox(landmarks: Landmark[]): HandBox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of landmarks) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  return { area: (maxX - minX) * (maxY - minY), cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

/**
 * Sticky choice of the controlling hand: the hand nearest the previous one keeps control unless another is
 * `stealRatio` larger by bounding-box area; with no previous hand (or it vanished) the largest hand wins.
 */
export function pickHand(boxes: HandBox[], previous: HandBox | undefined, stealRatio = 1.3, matchDistance = 0.2): number {
  if (!boxes.length) return -1;
  let largest = 0;
  for (let i = 1; i < boxes.length; i++) if (boxes[i].area > boxes[largest].area) largest = i;
  if (!previous) return largest;
  let kept = -1, best = matchDistance;
  boxes.forEach((b, i) => { const d = Math.hypot(b.cx - previous.cx, b.cy - previous.cy); if (d < best) { best = d; kept = i; } });
  if (kept < 0) return largest;
  return largest !== kept && boxes[largest].area > boxes[kept].area * stealRatio ? largest : kept;
}

/** Maps the mirrored index fingertip from the central active zone of the camera frame to screen pixels. */
export function zoneToScreen(tip: Landmark, width: number, height: number, zone = 0.6, top?: number): Point {
  // `top` (handSteady.ts): the frame height that maps to the screen's top; the bottom stays at the zone's end.
  const margin = (1 - zone) / 2, clamp = (v: number) => Math.min(1, Math.max(0, v));
  const y = top === undefined ? (tip.y - margin) / zone : (tip.y - top) / Math.max(0.05, margin + zone - top);
  return { x: clamp((1 - tip.x - margin) / zone) * width, y: clamp(y) * height };
}

/** Palm centre: midway between the index and middle finger MCP joints (steady while the fingertips pinch). */
export function palmCentre(lm: Landmark[]): Landmark {
  return { x: (lm[5].x + lm[9].x) / 2, y: (lm[5].y + lm[9].y) / 2 };
}

/** Thumb-tip to index-tip distance over palm size (wrist to middle-finger MCP), in camera pixels. */
export function pinchRatio(lm: Landmark[], frameW = 640, frameH = 480): number {
  const d = (a: Landmark, b: Landmark) => Math.hypot((a.x - b.x) * frameW, (a.y - b.y) * frameH);
  const palm = d(lm[0], lm[9]);
  return palm > 0 ? d(lm[4], lm[8]) / palm : Infinity;
}

/** Pinch with hysteresis: closes below `on`, opens above `off`. Returns true on the closing edge only. */
export class Pinch {
  closed = false;
  private readonly on: number;
  private readonly off: number;
  constructor(on = 0.25, off = 0.4) { this.on = on; this.off = off; }
  reset() { this.closed = false; }
  /** Another hand took over: if it is already pinched, it has to open first. */
  adopt(ratio: number) { this.closed = ratio < this.off; }
  update(ratio: number): boolean {
    if (!this.closed && ratio < this.on) { this.closed = true; return true; }
    if (this.closed && ratio > this.off) this.closed = false;
    return false;
  }
}

/** Timestamped cursor positions; `at(t)` returns the newest sample not after t (the oldest if none is). */
export class History {
  private samples: { t: number; p: Point }[] = [];
  private readonly keepMs: number;
  constructor(keepMs = 500) { this.keepMs = keepMs; }
  clear() { this.samples = []; }
  push(t: number, p: Point) {
    this.samples.push({ t, p });
    while (this.samples.length > 2 && this.samples[0].t < t - this.keepMs) this.samples.shift();
  }
  at(t: number): Point | undefined {
    for (let i = this.samples.length - 1; i >= 0; i--) if (this.samples[i].t <= t) return this.samples[i].p;
    return this.samples[0]?.p;
  }
}

export function percentile(values: number[], q: number): number {
  if (!values.length) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
}

/**
 * Dwell/pinch selection gate. A card arms once the cursor is on it; dwelling `dwellMs` or a pinch selects it.
 * After a select every card waits `cooldownMs`, and the selected card re-arms only after the cursor leaves it.
 */
export class SelectGate {
  private card = -1;
  private since = 0;
  private cooldownUntil = 0;
  private blocked = -1;
  private readonly dwellMs: number;
  private readonly cooldownMs: number;
  constructor(dwellMs = 1000, cooldownMs = 600) { this.dwellMs = dwellMs; this.cooldownMs = cooldownMs; }
  /** Feeds the hovered card (-1 = none); returns the card selected by dwell, or -1. */
  hover(card: number, now: number): number {
    if (card !== this.blocked) this.blocked = -1;
    if (card !== this.card) { this.card = card; this.since = now; }
    if (!this.armed(now)) { this.since = now; return -1; }
    if (now - this.since >= this.dwellMs) return this.select(card, now);
    return -1;
  }
  /** Dwell progress 0..1 for the hovered card. */
  progress(now: number): number { return this.armed(now) ? Math.min(1, (now - this.since) / this.dwellMs) : 0; }
  /** Pinch on a card: selects at once if that card is armed. */
  pinch(card: number, now: number): number {
    if (card < 0 || now < this.cooldownUntil || card === this.blocked) return -1;
    return this.select(card, now);
  }
  private armed(now: number) { return this.card >= 0 && now >= this.cooldownUntil && this.card !== this.blocked; }
  private select(card: number, now: number) {
    this.cooldownUntil = now + this.cooldownMs; this.blocked = card; this.since = now;
    return card;
  }
}

/**
 * Display-rate cursor: landmark updates arrive at 15-30 Hz and some tens of ms late, so the render loop
 * extrapolates the last filtered sample along its velocity. The look-ahead cap is fixed when a number is given;
 * 'auto' adapts it to 1.2x the measured update interval (EMA), at most `autoMaxMs`, so the cursor keeps moving
 * until the next update instead of stopping and jumping.
 */
export class Predictor {
  private last?: { t: number; p: Point };
  private v: Point = { x: 0, y: 0 };
  private interval?: number;
  private readonly fixed?: number;
  private readonly autoMaxMs: number;
  constructor(maxAheadMs: number | 'auto' = 'auto', autoMaxMs = 80) {
    if (maxAheadMs !== 'auto') this.fixed = maxAheadMs;
    this.autoMaxMs = autoMaxMs;
  }
  /** Current look-ahead cap in ms. */
  get cap(): number { return this.fixed ?? Math.min(this.autoMaxMs, 1.2 * (this.interval ?? 33)); }
  /** Measured update interval in ms (EMA), undefined before two close updates. */
  get updateInterval(): number | undefined { return this.interval; }
  clear() { this.last = undefined; this.v = { x: 0, y: 0 }; }
  push(t: number, p: Point) {
    if (this.last && t > this.last.t) {
      const dt = t - this.last.t;
      if (dt < 200) {
        this.v = { x: (p.x - this.last.p.x) / dt, y: (p.y - this.last.p.y) / dt };
        this.interval = this.interval === undefined ? dt : this.interval + 0.1 * (dt - this.interval);
      } else this.v = { x: 0, y: 0 };
    } else if (!this.last) this.v = { x: 0, y: 0 };
    this.last = { t, p };
  }
  at(now: number): Point | undefined {
    if (!this.last) return undefined;
    const ahead = Math.min(this.cap, Math.max(0, now - this.last.t));
    return { x: this.last.p.x + this.v.x * ahead, y: this.last.p.y + this.v.y * ahead };
  }
}

/** A hand this far (camera frame fractions) from the one seen at most SWAP_MS ago is another hand. */
const SWAP_DISTANCE = 0.2, SWAP_MS = 300;

export type PointerOptions = {
  minCutoff?: number; beta?: number; predictMs?: number | 'auto'; pinchLookbackMs?: number; zone?: number;
  /** What drives the cursor: the index fingertip (spike) or the palm centre between index and middle MCP, which stays put while pinching. */
  anchor?: 'index-tip' | 'palm';
  /** Select by closing the hand instead of by pinching. */
  grab?: Grab;
  /** Read on every result (handSteady.ts); without it the reading is that of 2026-12-12. */
  steady?: () => Steady;
  /** Read on every result: One-Euro smoothing of the cursor (minCutoff: lower is calmer; beta: higher follows fast moves sooner). */
  smoothing?: () => { minCutoff: number; beta: number };
};
export type PointerUpdate = {
  /** The controlling hand's landmarks, undefined when no hand is seen. */
  landmarks?: Landmark[];
  /** True on the frame the controlling hand disappears. */
  lost: boolean;
  /** Screen point to select at when a pinch closes on this frame (the cursor ~100 ms earlier). */
  pinchAt?: Point;
  /** Screen point to select at when a grab is confirmed on this frame (the cursor just before the hand began to close). */
  grabAt?: Point;
  pinchRatio: number;
};

/**
 * One controlling hand turned into a cursor: sticky largest hand, mirrored active-zone mapping, One-Euro
 * smoothing, pinch with hysteresis (cursor frozen while closed) and display-rate prediction.
 */
export class HandPointer {
  private readonly fx: OneEuro;
  private readonly fy: OneEuro;
  private readonly history = new History();
  readonly predictor: Predictor;
  readonly pinch = new Pinch();
  private readonly lookback: number;
  private readonly zone: number;
  private readonly anchor: 'index-tip' | 'palm';
  private readonly grab?: Grab;
  private readonly steady: () => Steady;
  private readonly smoothing?: () => { minCutoff: number; beta: number };
  private prevBox?: HandBox;
  /** The last hand seen and when, kept through a dropout so a different hand is told from the same one coming back. */
  private lastHand?: { box: HandBox; t: number };
  private frozen?: Point;
  present = false;
  /** The hand is lost for a moment inside a grab: the cursor stays, but a hold must not go on filling. */
  blind = false;
  constructor(options: PointerOptions = {}) {
    this.fx = new OneEuro(options.minCutoff ?? 1.0, options.beta ?? 0.01);
    this.fy = new OneEuro(options.minCutoff ?? 1.0, options.beta ?? 0.01);
    this.predictor = new Predictor(options.predictMs ?? 'auto');
    this.lookback = options.pinchLookbackMs ?? 100;
    this.zone = options.zone ?? 0.6;
    this.anchor = options.anchor ?? 'index-tip';
    this.grab = options.grab;
    this.steady = options.steady ?? (() => STEADY_OFF);
    this.smoothing = options.smoothing;
  }
  reset() {
    this.present = false; this.blind = false; this.prevBox = undefined; this.frozen = undefined; this.grab?.reset();
    this.fx.reset(); this.fy.reset(); this.history.clear(); this.predictor.clear(); this.pinch.reset();
  }
  /**
   * Feeds one inference result captured at `t` (ms). The cursor area is `screenW`×`screenH` px from (`originX`, `originY`).
   * `world` holds each hand's 3D world landmarks in the same order as `hands`, when the tracker sends them.
   */
  update(hands: Landmark[][], t: number, screenW: number, screenH: number, frameW = 640, frameH = 480, originX = 0, originY = 0, world?: Landmark[][]): PointerUpdate {
    const steady = this.steady();
    if (this.smoothing) { const { minCutoff, beta } = this.smoothing(); this.fx.set(minCutoff, beta); this.fy.set(minCutoff, beta); }
    if (steady.minSize > 0 && hands.length) {
      // People far behind the guest: their hands are small in the picture and never take the cursor.
      const keep = hands.map((h, i) => i).filter(i => palmSize(hands[i], frameW, frameH) >= steady.minSize);
      if (keep.length < hands.length) { hands = keep.map(i => hands[i]); world = world && keep.map(i => world![i]); }
    }
    if (!hands.length) {
      const lost = this.present;
      if (this.grab?.miss(t)) {
        // Inside the gap a grab keeps its frozen cursor and (with holdOpen) an open palm keeps its cursor; neither fills a hold.
        this.blind = this.present = this.grab.frozen || (steady.holdOpen && this.present && this.grab.state === 'open');
        return { lost: lost && !this.present, pinchRatio: NaN };
      }
      this.reset();
      return { lost, pinchRatio: NaN };
    }
    this.present = true; this.blind = false;
    const boxes = hands.map(handBox), pick = pickHand(boxes, this.prevBox);
    const lm = hands[pick];
    // The tracker follows one hand and may jump to another (a second hand, a neighbour's): a jump no hand makes between two results
    // starts a new cursor, and a pinch that hand already holds selects nothing (it would pick whatever the first hand pointed at).
    // A closing hand shrinks its box, so with the palm anchor the jump is measured at the palm.
    const centre = palmCentre(lm), box = this.anchor === 'palm' ? { ...boxes[pick], cx: centre.x, cy: centre.y } : boxes[pick], last = this.lastHand, ratio = pinchRatio(lm, frameW, frameH);
    if (last && t - last.t < SWAP_MS && Math.hypot(box.cx - last.box.cx, box.cy - last.box.cy) > SWAP_DISTANCE) {
      this.reset(); this.present = true; this.pinch.adopt(ratio);
    }
    this.prevBox = box; this.lastHand = { box, t };
    const zoned = zoneToScreen(this.anchor === 'palm' ? centre : lm[8], screenW, screenH, this.zone, steady.top === STEADY_OFF.top ? undefined : steady.top), raw = { x: zoned.x + originX, y: zoned.y + originY };
    const p = { x: this.fx.filter(raw.x, t / 1000), y: this.fy.filter(raw.y, t / 1000) };
    this.history.push(t, p);
    this.predictor.push(t, p);
    if (this.grab) {
      const was = this.grab.frozen, fired = this.grab.update(lm, t, frameW, frameH, world?.[pick]);
      if (!this.grab.frozen) this.frozen = undefined;
      else if (!was) this.frozen = this.history.at(t - this.lookback) ?? p;
      return { landmarks: lm, lost: false, grabAt: fired ? this.frozen : undefined, pinchRatio: ratio };
    }
    let pinchAt: Point | undefined;
    if (this.pinch.update(ratio)) pinchAt = this.frozen = this.history.at(t - this.lookback) ?? p;
    if (!this.pinch.closed) this.frozen = undefined;
    return { landmarks: lm, lost: false, pinchAt, pinchRatio: ratio };
  }
  /** Cursor for a render frame at `now`: frozen while pinched or grabbing, otherwise predicted; undefined without a hand. */
  cursorAt(now: number): Point | undefined {
    if (!this.present) return undefined;
    return this.frozen ?? this.predictor.at(now);
  }
}
