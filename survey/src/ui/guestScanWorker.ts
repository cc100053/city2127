// Guest character scan, off the main thread: one camera picture in, three cues out. The picture is closed and its pixels dropped as soon
// as the cues are read; nothing here stores or sends it.
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import { HAND_WASM_BASE } from './hand/landmarker.ts';
import { pictureFacts, readCues, type Cues, type PictureFacts } from './scanLook.ts';

export const SCAN_MODEL_PATH = '/hand/selfie_multiclass_256x256.tflite';
/** `facts` and `mask` (the part of each pixel, no colour) only when asked for (`&scandebug`, the dev log). */
export type ScanAnswer = { cues?: Cues; ms: number; source?: [number, number]; facts?: PictureFacts; mask?: Uint8Array } | { error: string };
export type ScanAsk = { bitmap: ImageBitmap; debug?: boolean };

let segmenter: Promise<ImageSegmenter> | undefined;
const canvas = new OffscreenCanvas(1, 1), pen = canvas.getContext('2d', { willReadFrequently: true })!;
async function read({ bitmap, debug }: ScanAsk): Promise<ScanAnswer> {
  try {
    // CPU: a few pictures a guest, and the hand tracker keeps the GPU.
    segmenter ??= FilesetResolver.forVisionTasks(HAND_WASM_BASE, true).then(files => ImageSegmenter.createFromOptions(files, {
      baseOptions: { modelAssetPath: SCAN_MODEL_PATH, delegate: 'CPU' }, runningMode: 'IMAGE', outputCategoryMask: true, outputConfidenceMasks: false }));
    const model = await segmenter, from = performance.now();
    const height = 256, width = Math.round(height * bitmap.width / bitmap.height);
    canvas.width = width; canvas.height = height; pen.drawImage(bitmap, 0, 0, width, height);
    const { data } = pen.getImageData(0, 0, width, height), result = model.segment(canvas as unknown as HTMLCanvasElement);
    const mask = result.categoryMask, parts = mask ? new Uint8Array(mask.getAsUint8Array()) : undefined, size = mask && [mask.width, mask.height];
    result.close();
    pen.clearRect(0, 0, width, height);
    if (!parts || size![0] !== width || size![1] !== height) return { error: `mask ${size}` };
    const picture = { width, height, pixels: data, parts }, cues = readCues(picture), facts = pictureFacts(picture);
    data.fill(0);
    return { cues, ms: performance.now() - from, source: [bitmap.width, bitmap.height], facts, ...debug ? { mask: parts } : {} };
  } catch (error) { return { error: String(error).slice(0, 200) }; }
  finally { bitmap.close(); }
}
self.onmessage = ({ data }: MessageEvent<ScanAsk>) => { void read(data).then(answer => (self as unknown as Worker).postMessage(answer, 'mask' in answer && answer.mask ? [answer.mask.buffer as ArrayBuffer] : [])); };
