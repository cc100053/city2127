// Guest character scan, off the main thread: one camera picture in, three cues out. The picture is closed and its pixels dropped as soon
// as the cues are read; nothing here stores or sends it.
import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import { HAND_WASM_BASE } from './hand/landmarker.ts';
import { readCues, type Cues } from './scanLook.ts';

export const SCAN_MODEL_PATH = '/hand/selfie_multiclass_256x256.tflite';
export type ScanAnswer = { cues?: Cues; ms: number } | { error: string };

let segmenter: Promise<ImageSegmenter> | undefined;
const canvas = new OffscreenCanvas(1, 1), pen = canvas.getContext('2d', { willReadFrequently: true })!;
async function read(bitmap: ImageBitmap): Promise<ScanAnswer> {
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
    const cues = readCues({ width, height, pixels: data, parts });
    data.fill(0);
    return { cues, ms: performance.now() - from };
  } catch (error) { return { error: String(error).slice(0, 200) }; }
  finally { bitmap.close(); }
}
self.onmessage = ({ data }: MessageEvent<ImageBitmap>) => { void read(data).then(answer => self.postMessage(answer)); };
