// Guest character scan on the iPad (住民の窓, `/guest?hand`, time jump only). While the guest answers, a note says what the camera reads and
// offers to leave it; if they do not, a few pictures from the hand tracker's running camera give three cues (shared/guestLook.ts).
// Pictures stay in this page's worker for the moment it takes to read one, are never stored or sent, and the cues go to the big screen
// with the guest's own journey and are gone with it. No face is recognised or measured. Any failure is silent: the generic resident flies.
import type { GuestLook } from '../shared/guestLook.ts';
import type { ScanAnswer } from './guestScanWorker.ts';
import { voteLook, type Cues } from './scanLook.ts';

/** The note stands this long before the first picture; pictures come this far apart; this many are enough. */
const NOTICE_MS = 5000, EVERY_MS = 2500, PICTURES = 5;

export type ScanSource = () => HTMLVideoElement | ImageBitmap | undefined;
/** `note` goes on the question page, `changed` tells it when the note comes or goes. */
export function createGuestScan(source: ScanSource, changed: () => void) {
  const note = document.createElement('div');
  note.className = 'guest-scan'; note.hidden = true;
  note.innerHTML = '<p><b>2127年の街を、あなたの分身が飛びます。</b><br>カメラで服の色・髪型・眼鏡やマスクだけを読み取ります。映像は保存も送信もしません。</p><button type="button" data-act="noscan">分身に映さない</button>';
  let worker: Worker | undefined, timer = 0, seen: Cues[] = [], guest = 0, declined = false, running = false, failures = 0;
  const show = (on: boolean) => { if (note.hidden === on) { note.hidden = !on; changed(); } };
  /** No picture without the note in front of the guest. */
  const told = () => note.isConnected && note.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const stop = () => { running = false; clearTimeout(timer); };
  note.querySelector('button')!.addEventListener('click', () => { declined = true; seen = []; stop(); show(false); });

  async function picture(of: number) {
    if (!running || of !== guest) return;
    if (!told()) { timer = window.setTimeout(() => void picture(of), NOTICE_MS); return; }
    const next = () => { if (running && of === guest && seen.length < PICTURES && failures < 4) timer = window.setTimeout(() => void picture(of), EVERY_MS); };
    try {
      const from = source();
      if (!from || (from instanceof HTMLVideoElement && from.readyState < 2)) return next();
      const bitmap = await createImageBitmap(from);
      if (!running || of !== guest) return bitmap.close();
      worker ??= new Worker(new URL('./guestScanWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<ScanAnswer>) => {
        if (!running || of !== guest) return;
        if ('error' in data) { failures++; console.warn('[scan]', data.error); } else if (data.cues) seen.push(data.cues);
        next();
      };
      worker.onerror = event => { event.preventDefault(); failures = 4; worker?.terminate(); worker = undefined; };
      worker.postMessage(bitmap, [bitmap]);
    } catch { failures++; next(); }
  }
  return {
    note,
    /** A guest is answering. Repeated calls for the same guest do nothing. */
    begin() {
      if (running || declined || seen.length) return;
      running = true; failures = 0; show(true);
      const of = ++guest;
      timer = window.setTimeout(() => void picture(of), NOTICE_MS);
    },
    /** The answers are sent: the look, or undefined (declined, no camera, nothing sure). The cues are dropped here. */
    take(): GuestLook | undefined {
      const look = declined ? undefined : voteLook(seen);
      stop(); seen = []; show(false);
      return look;
    },
    /** Back on the start screen: nothing of the last guest is left. */
    reset() { stop(); seen = []; declined = false; show(false); guest++; },
    /** For the DEV page's checks. */
    state: () => ({ running, declined, pictures: seen.length, failures }),
  };
}
