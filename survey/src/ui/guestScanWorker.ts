// Guest character scan, off the main thread: one camera picture in, three cues out. The picture is closed and its pixels dropped as soon
// as the cues are read; nothing here stores or sends it.
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import { HAND_WASM_BASE } from './hand/landmarker.ts';
import { pictureFacts, readCues, type Cues, type Picture, type PictureFacts } from './scanLook.ts';

export const SCAN_MODEL_PATH = '/hand/selfie_multiclass_256x256.tflite';
/** `facts` and `mask` (the part of each pixel, no colour) only when asked for (`&scandebug`, the dev log). */
export type ScanAnswer = { cues?: Cues; ms: number; source?: [number, number]; facts?: PictureFacts; mask?: Uint8Array; headMask?: Uint8Array } | { error: string };
export type ScanAsk = { bitmap: ImageBitmap; debug?: boolean; hand?: { x: number; y: number } };

let segmenter: Promise<ImageSegmenter> | undefined;
const canvas = new OffscreenCanvas(1, 1), pen = canvas.getContext('2d', { willReadFrequently: true })!;
/** One segmentation of `bitmap`'s rectangle (source px), drawn `height` px high. */
function segment(model: ImageSegmenter, bitmap: ImageBitmap, [sx, sy, sw, sh]: number[], height: number): Picture | undefined {
  const width = Math.round(height * sw / sh);
  canvas.width = width; canvas.height = height; pen.drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);
  const { data } = pen.getImageData(0, 0, width, height), result = model.segment(canvas as unknown as HTMLCanvasElement);
  const mask = result.categoryMask, parts = mask ? new Uint8Array(mask.getAsUint8Array()) : undefined, ok = mask?.width === width && mask?.height === height;
  result.close();
  pen.clearRect(0, 0, width, height);
  return parts && ok ? { width, height, pixels: data, parts } : undefined;
}
async function read({ bitmap, debug, hand }: ScanAsk): Promise<ScanAnswer> {
  try {
    // CPU: a few pictures a guest, and the hand tracker keeps the GPU.
    segmenter ??= FilesetResolver.forVisionTasks(HAND_WASM_BASE, true).then(files => ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: SCAN_MODEL_PATH, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false }));
    const model = await segmenter, from = performance.now();
    const picture = segment(model, bitmap, [0, 0, bitmap.width, bitmap.height], 256);
    if (!picture) return { error: 'mask size' };
    picture.hand = hand;
    const cues = readCues(picture), facts = pictureFacts(picture);
    // Glasses: the whole picture leaves the face ~33 px wide on the iPad (2026-12-09), a rim under one pixel. A second look at the head
    // alone, from the camera's own pixels, makes the face several times larger (rex 2026-12-09).
    let head: Picture | undefined;
    if (cues && facts.face) {
      const k = bitmap.height / picture.height, { x0, y0, w, h } = facts.face, side = Math.min(bitmap.width, bitmap.height, Math.max(w, h) * 2.2 * k);
      const cx = (x0 + w / 2) * k, cy = (y0 + h * .45) * k, sx = Math.min(bitmap.width - side, Math.max(0, cx - side / 2)), sy = Math.min(bitmap.height - side, Math.max(0, cy - side / 2));
      head = segment(model, bitmap, [sx, sy, side, side], 256);
      const close = head && readCues(head);
      if (close) cues.glasses = close.glasses;
      facts.head = head ? { side: Math.round(side), ...pictureFacts(head).face, glasses: close?.glasses, rims: close?.rims } : undefined;
    }
    picture.pixels.fill(0); head?.pixels.fill(0);
    return { cues, ms: performance.now() - from, source: [bitmap.width, bitmap.height], facts, ...debug ? { mask: picture.parts, ...head ? { headMask: head.parts } : {} } : {} };
  } catch (error) { return { error: String(error).slice(0, 200) }; }
  finally { bitmap.close(); }
}
self.onmessage = ({ data }: MessageEvent<ScanAsk>) => { void read(data).then(answer => (self as unknown as Worker).postMessage(answer, 'error' in answer ? [] : [answer.mask, answer.headMask].flatMap(m => m ? [m.buffer as ArrayBuffer] : []))); };
