// Module Web Worker: runs HandLandmarker (VIDEO mode, 1 or 2 hands) off the main thread so ~25 ms inference never blocks a render frame.
// Protocol (see handTracker.ts): init -> ready; frame (transferred ImageBitmap) -> result | error.
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import { createHandLandmarker, type Delegate } from './landmarker.ts';
import type { DetectOptions } from './handSteady.ts';

type Point3 = { x: number; y: number; z: number };
export type WorkerIn =
  | { type: 'init'; preferGpu: boolean; numHands: number; detect?: DetectOptions }
  | { type: 'frame'; id: number; t: number; bitmap: ImageBitmap }
  /** Live change of the hand count and confidence thresholds (staff console `hand.*`). */
  | { type: 'options'; detect: DetectOptions };
export type WorkerOut =
  | { type: 'ready'; delegate: Delegate; gpuError?: string; offscreen: boolean }
  /** `world`: each hand's 3D world landmarks (metres, hand-centred), same order as `landmarks`. */
  | { type: 'result'; id: number; t: number; landmarks: Point3[][]; world: Point3[][]; inferMs: number; width: number; height: number }
  | { type: 'delegate'; delegate: Delegate; reason: string }
  | { type: 'error'; id?: number; message: string; fatal: boolean };

const post = (message: WorkerOut) => (self as unknown as Worker).postMessage(message);
let landmarker: HandLandmarker | undefined, delegate: Delegate = 'CPU', lastT = -1, numHands = 1, detect: DetectOptions | undefined;
/** A setOptions in progress: frames wait for it, so no inference runs while the graph is being changed. */
let applying: Promise<void> | undefined;
function apply(next: DetectOptions) {
  const run = (applying ?? Promise.resolve()).then(() => landmarker?.setOptions(next))
    .catch(error => post({ type: 'error', message: `options: ${String(error).slice(0, 120)}`, fatal: false }))
    .finally(() => { if (applying === run) applying = undefined; });
  applying = run;
}
const copy = (hands: { x: number; y: number; z: number }[][] | undefined) => (hands ?? []).map(h => h.map(p => ({ x: p.x, y: p.y, z: p.z })));

self.onmessage = async (event: MessageEvent<WorkerIn>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    try {
      numHands = msg.numHands; detect = msg.detect;
      const asked = detect, made = await createHandLandmarker(msg.preferGpu, true, numHands, asked);
      landmarker = made.landmarker; delegate = made.delegate;
      if (detect && detect !== asked) apply(detect); // changed while the model loaded
      post({ type: 'ready', delegate, offscreen: typeof OffscreenCanvas !== 'undefined', ...(made.gpuError ? { gpuError: made.gpuError } : {}) });
    } catch (error) { post({ type: 'error', message: `init: ${String(error)}`, fatal: true }); }
    return;
  }
  if (msg.type === 'options') {
    detect = msg.detect; numHands = msg.detect.numHands;
    if (landmarker) apply(msg.detect);
    return;
  }
  const { bitmap } = msg;
  try {
    if (applying) await applying;
    if (!landmarker) throw new Error('not ready');
    const t = Math.max(msg.t, lastT + 0.001); lastT = t; // VIDEO mode needs strictly increasing timestamps
    const t0 = performance.now();
    const result = landmarker.detectForVideo(bitmap, t);
    post({ type: 'result', id: msg.id, t: msg.t, landmarks: copy(result.landmarks), world: copy(result.worldLandmarks),
      inferMs: performance.now() - t0, width: bitmap.width, height: bitmap.height });
  } catch (error) {
    if (delegate === 'GPU' && landmarker) {
      // A GPU context loss or shader failure: rebuild once on CPU and keep going.
      const reason = String(error).slice(0, 120);
      try { landmarker.close(); } catch { /* already broken */ }
      landmarker = undefined;
      try {
        landmarker = (await createHandLandmarker(false, true, numHands, detect)).landmarker; delegate = 'CPU';
        post({ type: 'delegate', delegate, reason });
      } catch (e) { post({ type: 'error', message: `cpu rebuild: ${String(e)}`, fatal: true }); return; }
    }
    post({ type: 'error', id: msg.id, message: `detect: ${String(error)}`, fatal: false });
  } finally { bitmap.close(); }
};
