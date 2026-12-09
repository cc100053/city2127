// Guest character scan on the iPad (住民の窓, `/guest?hand`, time jump only). While the guest answers, a few pictures from the hand tracker's
// running camera give three cues (shared/guestLook.ts). A line says what the camera reads; it does not name the character, which is the
// big screen's surprise (rex 2026-12-08, who also dropped the button to leave it). Pictures stay in this page's worker for the moment it
// takes to read one and are never stored or sent. The cues go to the server's memory, where staff may correct them on the phone console,
// and are gone with the guest's journey. No face is recognised or measured. Any failure is silent: the generic resident flies.
import type { GuestLook } from '../shared/guestLook.ts';
import type { ScanAnswer, ScanAsk } from './guestScanWorker.ts';
import { voteLook, type Cues } from './scanLook.ts';

/** The line stands this long before the first picture; pictures come this far apart; this many are enough. */
const NOTICE_MS = 5000, EVERY_MS = 2500, PICTURES = 5;

export type ScanSource = () => HTMLVideoElement | ImageBitmap | undefined;
/** Every step of the scan, for `&scandebug` on the iPad and the dev log (real-device check, rex 2026-12-09). `answer` carries the mask only with `debug`. */
export type ScanReport = { step: 'begin' | 'waiting for the line' | 'no picture' | 'taken' | 'dropped'; detail?: string } | { step: 'answer'; answer: ScanAnswer; look?: GuestLook };
/** `note` goes on the question page; `read`: what the pictures so far agree on, after each. */
/** `hand`: where the hand that works the iPad is in the camera picture now (0–1), so that with several people in view the scan reads its owner. */
export function createGuestScan(source: ScanSource, read: (look: GuestLook) => void, report?: (r: ScanReport) => void, debug = false, hand?: () => { x: number; y: number } | undefined) {
  const note = document.createElement('p');
  note.className = 'guest-scan'; note.hidden = true;
  note.textContent = 'カメラで手の動きと、服の色・髪型・眼鏡やマスクを読み取ります。映像は保存も送信もしません。';
  let worker: Worker | undefined, timer = 0, seen: Cues[] = [], guest = 0, running = false, failures = 0;
  const show = (on: boolean) => { note.hidden = !on; };
  /** No picture without the line in front of the guest. */
  // Safari before 17.4 has no checkVisibility: then the line's box and style decide.
  const told = () => note.isConnected && (note.checkVisibility ? note.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    : !note.hidden && note.getClientRects().length > 0 && getComputedStyle(note).visibility !== 'hidden' && Number(getComputedStyle(note).opacity) > 0);
  const stop = () => { running = false; clearTimeout(timer); };

  async function picture(of: number) {
    if (!running || of !== guest) return;
    if (!told()) { report?.({ step: 'waiting for the line' }); timer = window.setTimeout(() => void picture(of), NOTICE_MS); return; }
    const next = () => { if (running && of === guest && seen.length < PICTURES && failures < 4) timer = window.setTimeout(() => void picture(of), EVERY_MS); };
    try {
      const from = source();
      if (!from || (from instanceof HTMLVideoElement && from.readyState < 2)) { report?.({ step: 'no picture', detail: from ? `video readyState ${(from as HTMLVideoElement).readyState}` : 'no camera' }); return next(); }
      const bitmap = await createImageBitmap(from);
      if (!running || of !== guest) return bitmap.close();
      worker ??= new Worker(new URL('./guestScanWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<ScanAnswer>) => {
        if (!running || of !== guest) return;
        let look: GuestLook | undefined;
        if ('error' in data) { failures++; console.warn('[scan]', data.error); } else if (data.cues) { seen.push(data.cues); look = voteLook(seen); if (look) read(look); }
        report?.({ step: 'answer', answer: data, look });
        next();
      };
      worker.onerror = event => { event.preventDefault(); failures = 4; report?.({ step: 'dropped', detail: `worker: ${event.message}` }); worker?.terminate(); worker = undefined; };
      worker.postMessage({ bitmap, debug, hand: hand?.() } satisfies ScanAsk, [bitmap]);
    } catch (error) { failures++; report?.({ step: 'dropped', detail: String(error).slice(0, 200) }); next(); }
  }
  return {
    note,
    /** A guest is answering. Repeated calls for the same guest do nothing. */
    begin() {
      if (running || seen.length) return;
      running = true; failures = 0; show(true); report?.({ step: 'begin' });
      const of = ++guest;
      timer = window.setTimeout(() => void picture(of), NOTICE_MS);
    },
    /** The answers are sent: the look, or undefined (no camera, nothing sure). The cues are dropped here. */
    take(): GuestLook | undefined {
      const look = voteLook(seen);
      if (running || seen.length) report?.({ step: 'taken', detail: `${seen.length} pictures, ${failures} failures, ${look ? JSON.stringify(look) : 'no look: the generic resident'}` });
      stop(); seen = []; show(false);
      return look;
    },
    /** Back on the start screen: nothing of the last guest is left. */
    reset() { stop(); seen = []; show(false); guest++; },
    /** For the DEV page's checks. */
    state: () => ({ running, pictures: seen.length, failures }),
  };
}
