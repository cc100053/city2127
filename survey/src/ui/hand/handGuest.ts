// Hand control layer for the guest page, lazy-loaded by guestDebugView.ts for `/guest`. Only `?hand` requests the camera.
// Grab-only: an open palm moves the cursor (palm centre) and previews what is under it; closing that hand selects (handGrab.ts).
// Lowered hand, no hand or a fist that was not an open palm before = rest (no cursor, nothing fires). Every screen from 住民登録 to the handoff is drawn by
// the 住民の窓 hologram stage (./ui/); only session errors fall back to the M3 skin over the
// page's own DOM. Either way the page's own controls do the work (start button, radios, form submit), so flow, timers and server
// calls stay in guestDebugView.ts. Touch keeps working; failures fall back to touch-only. `&dev-hand` (DEV-ONLY)
// feeds synthetic hands for tests; `&tune` shows the tuning panel, `&fps` a frame meter.
import './handGuest.css';
import { HandPointer, percentile, type Landmark, type Point } from './handPointer.ts';
import { TargetGate, nearestBox } from './handTargets.ts';
import { Grab } from './handGrab.ts';
import { synthHand, type Pose } from './handPose.ts';
import type { HandFrame, HandTracker } from './handTracker.ts';
import { Stage } from './ui/stage.ts';
import { RegisterPage } from './ui/page1Register.ts';
import { QuestionPage } from './ui/page2Question.ts';
import { ReviewPage } from './ui/page3Review.ts';
import { LookUpPage } from './ui/page4LookUp.ts';
import { HandoffPage } from './ui/page5Handoff.ts';
import { TourPage, type TourActions } from './ui/page6Tour.ts';
import { EndingPage } from './ui/page7Ending.ts';
import { T, mountTunePanel } from './ui/tune.ts';
import { mountStationFrame } from './stationFrame.ts';
import type { HandView } from './ui/types.ts';
import type { GuestLook } from '../../shared/guestLook.ts';
import { tuned } from '../../shared/showTuning.ts';
import { createGuestScan, type ScanReport } from '../guestScan.ts';
import { mountScanDebug } from '../scanDebug.ts';
import { mountHandSound, sfx } from './handSound.ts';
import { DETECT_OFF, HandCount, STEADY_OFF, palmSize, sameDetect, type DetectOptions, type Steady } from './handSteady.ts';

// Staff console `hand.*` (shared/showTuning.ts), read on every result so a change applies at once; `hand.on` 0 = the reading of 2026-12-12.
const steadyOn = () => tuned('hand.on') > 0;
const steadyNow = (): Steady => steadyOn() ? {
  depth: tuned('hand.depth') > 0, edge: tuned('hand.edge') > 0 ? tuned('hand.edge') : -1, top: tuned('hand.top'), gapMs: tuned('hand.gap') * 1000,
  holdOpen: true, minSize: tuned('hand.minSize'), fistFrames: tuned('hand.frames'),
} : STEADY_OFF;
/** `hand.hands` 1 with `hand.auto`: two while a far hand is in the picture (HandCount, fed in onHandFrame). */
const handCount = new HandCount();
let autoCount: 1 | 2 = 1;
const detectNow = (): DetectOptions => steadyOn() ? {
  numHands: tuned('hand.hands') >= 2 || (tuned('hand.auto') > 0 && autoCount === 2) ? 2 : 1, minHandDetectionConfidence: tuned('hand.detect'), minHandPresenceConfidence: tuned('hand.presence'), minTrackingConfidence: tuned('hand.track'),
} : DETECT_OFF;
const smoothNow = () => steadyOn() ? { minCutoff: tuned('hand.smooth'), beta: tuned('hand.beta') } : { minCutoff: 1, beta: 0.01 };

export type HandGuestOptions = {
  app: HTMLElement;
  /** Hand presence and hand actions count as guest activity (the page's resetIdleTimer). */
  onActivity: () => void;
  /** Latest public head count (the stage reads it from the view). */
  cityGuestCount?: () => number | undefined;
  /** The page's view hook: the listener is called after every render and state change. */
  subscribe: (listener: (view: HandView) => void) => void;
  /** DEV-ONLY: feed synthetic landmarks through window.__handDev instead of the camera. */
  dev?: boolean;
  /** Time-jump tour (pivot P2): 次へ and the palm's turn go to the server (POST /api/tour). */
  tour?: TourActions;
  onHover?: (questionId: string, optionId: string | null) => void;
  /** The guest character's cues, after each picture and once the answers are sent (ui/guestScan.ts). */
  onLook?: (look: GuestLook) => void;
};

const COOLDOWN_MS = 600, PICK_MS = 500, SNAP_PX = 48, ACTIVITY_MS = 1000, LOG_EVERY_MS = 10_000;
/** Camera start that hangs (iOS sometimes never settles getUserMedia or play()) counts as a failure, so the page can retry. */
const CAMERA_TIMEOUT_MS = 20_000;
/** Watchdog: the worker answers every camera frame (hand or not), so a healthy tracker is never this quiet. The first result after a
 *  (re)start may take a GPU warm-up. */
const NO_RESULT_MS = 4000, FIRST_RESULT_MS = 12_000;
/** Rejects after `ms`; a value that arrives later goes to `late` (a camera stream to stop). */
function withTimeout<T>(promise: Promise<T>, ms: number, what: string, late?: (value: T) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; reject(new Error(`${what}: no answer within ${ms / 1000} s`)); }, ms);
    promise.then(value => { clearTimeout(timer); if (timedOut) late?.(value); else resolve(value); },
      error => { clearTimeout(timer); reject(error); });
  });
}
const TARGETS = 'button, label.guest-choice, .guest-review-row';
/** The self-hosted runtime the hand worker loads (landmarker.ts, module wasm loader) and, last, the guest scan's model (guestScanWorker.ts). */
const HAND_RUNTIME = ['/hand/wasm/vision_wasm_module_internal.js', '/hand/wasm/vision_wasm_module_internal.wasm', '/hand/hand_landmarker.task'];
const SCAN_MODEL = '/hand/selfie_multiclass_256x256.tflite';

/** Downloads the hand runtime into the HTTP cache (the server sends max-age=86400), one file at a time; never rejects. The scan model follows
 *  in the background. A failed fetch is left to the worker, which reports it as before. */
async function warmHandRuntime() {
  for (const url of HAND_RUNTIME) await fetch(url).then(r => r.arrayBuffer()).catch(() => undefined);
  void fetch(SCAN_MODEL).then(r => r.arrayBuffer()).catch(() => undefined);
}

const HOLO_SCREENS = new Set(['welcome', 'starting', 'arriving', 'question', 'review', 'submitting', 'waiting', 'result', 'tour', 'handoff']);

export function mountHandGuest({ app, onActivity, subscribe, dev = false, tour: tourActions, onLook, onHover }: HandGuestOptions) {
  app.classList.add('guest--hand');
  document.body.classList.add('guest-page--hand');
  const params = new URLSearchParams(location.search);
  const layer = document.createElement('div');
  layer.className = 'hand-layer';
  layer.innerHTML = `
<div class="hand-cursor" aria-hidden="true"></div>
<p class="hand-state" role="status"><span class="hand-state-dot"></span><span class="hand-state-text"></span></p>
<p class="hand-status" role="status" hidden></p>
<div class="hand-rotate" role="alert" hidden>
  <svg class="hand-rotate-pad" viewBox="0 0 120 120" aria-hidden="true"><rect x="38" y="22" width="44" height="76" rx="7"/><circle cx="60" cy="90" r="2.4"/></svg>
  <p class="hand-rotate-title">iPadを横向きにしてください</p>
  <p class="hand-rotate-sub">PLEASE TURN THE IPAD TO LANDSCAPE</p>
</div>`;
  document.body.append(layer);
  mountHandSound(layer);
  const $ = <T extends Element>(selector: string) => layer.querySelector<T>(selector)!;
  const cursorEl = $<HTMLElement>('.hand-cursor'), stateEl = $<HTMLElement>('.hand-state'), stateText = $<HTMLElement>('.hand-state-text');
  const statusEl = $<HTMLElement>('.hand-status');
  const setStatus = (text: string) => { statusEl.textContent = text; statusEl.hidden = !text; };
  // Hand control is landscape only (rex 2026-12-11): in portrait iOS turns the camera picture too and the stage letterboxes, so the
  // cursor drifts. Portrait pauses the camera behind a rotate prompt; back in landscape the camera restarts and the cursor starts fresh.
  const portraitQuery = matchMedia('(orientation: portrait)');
  const touchOnly = !params.has('hand');
  let portrait = !touchOnly && portraitQuery.matches;
  const rotateEl = $<HTMLElement>('.hand-rotate');
  rotateEl.hidden = !portrait;

  // ---- 住民の窓 stage: acts through the page's own controls ------------------------------------------------
  const station = params.get('station');
  const stage = new Stage(station === 'A' || station === 'B' ? `STATION ${station}` : 'ODAIBA', touchOnly);
  const click = (el: HTMLElement | null | undefined) => { onActivity(); el?.click(); };
  const form = () => app.querySelector<HTMLFormElement>('form.guest-form');
  const pageActions = {
    hover: onHover,
    start: () => click(app.querySelector<HTMLElement>('[data-auto-action="start"]:not(:disabled)')),
    keepAlive: () => click(app.querySelector<HTMLElement>('.guest-notice--warn button')),
    choose: (optionId: string) => {
      const input = Array.from(app.querySelectorAll<HTMLInputElement>('.guest-choice input')).find(item => item.value === optionId);
      if (input && !input.checked) click(input); else onActivity();
    },
    advance: () => { const f = form(); if (f?.querySelector('input:checked')) f.requestSubmit(); },
    prev: () => click(Array.from(app.querySelectorAll<HTMLButtonElement>('.guest-form .guest-actions button')).find(b => b.textContent === '前の質問へ')),
    edit: (index: number) => click(app.querySelectorAll<HTMLElement>('.guest-review-row button:not(:disabled)')[index]),
    submit: () => click(app.querySelector<HTMLElement>('[data-auto-action="submit"]:not(:disabled)')),
    explore: (target: 'sky-ring' | 'space-elevator' | null) => click(Array.from(app.querySelectorAll<HTMLButtonElement>('.guest-actions button'))
      .find(b => b.textContent === (target === 'sky-ring' ? '空の環を見る' : target === 'space-elevator' ? '軌道エレベーターを見る' : '戻る'))),
    nextGuest: () => click(Array.from(app.querySelectorAll<HTMLButtonElement>('.guest-actions button')).find(b => b.textContent === 'はじめる画面へ')),
  };
  const register = new RegisterPage(stage, pageActions), questions = new QuestionPage(stage, pageActions), review = new ReviewPage(stage, pageActions);
  const lookUp = new LookUpPage(stage), handoff = new HandoffPage(stage, pageActions);
  const tourPage = new TourPage(stage, {
    tourNext: () => { onActivity(); tourActions?.tourNext(); },
    tourOrbit: direction => { onActivity(); tourActions?.tourOrbit(direction); },
    tourTurn: (stop, turn) => { onActivity(); tourActions?.tourTurn(stop, turn); },
    tourRelease: () => { onActivity(); tourActions?.tourRelease(); },
    tourPan: x => { onActivity(); tourActions?.tourPan(x); },
    tourGrip: on => { onActivity(); tourActions?.tourGrip(on); },
  });
  const ending = new EndingPage(stage, { ...pageActions,
    release: () => { onActivity(); tourActions?.tourRelease(); }, pan: (x: number) => { onActivity(); tourActions?.tourPan(x); },
    grip: (on: boolean) => { onActivity(); tourActions?.tourGrip(on); } });
  type Page = RegisterPage | QuestionPage | ReviewPage | LookUpPage | HandoffPage | TourPage | EndingPage;
  let view: HandView | undefined, current: Page | undefined, scanView: (next: HandView) => void = () => {};
  const pageFor = ({ screen, timeJump }: HandView): Page => screen === 'question' ? questions : screen === 'review' || screen === 'submitting' ? review
    : screen === 'waiting' || screen === 'result' ? lookUp : screen === 'tour' ? tourPage : screen === 'handoff' ? (timeJump ? ending : handoff) : register;
  /** A stage page threw: this guest finishes on the page's own (M3) screens; the next guest's welcome retries the stage. */
  let broken = false;
  /** The DEV log endpoint answered 404 (SURVEY_DEV_HAND unset): stop posting. */
  let logOff = touchOnly;
  const holoOn = () => !broken && !!view && HOLO_SCREENS.has(view.screen) && !view.needsPage;
  function apply(next: HandView) {
    const on = holoOn();
    const want = on ? pageFor(next) : undefined;
    if (want !== current) { current?.unmount(); current = want; current?.mount(); }
    stage.show(on);
    document.body.classList.toggle('guest-page--holo', on);
    current?.update(next);
  }
  function stageFailed(where: string, error: unknown) {
    if (broken) return;
    broken = true;
    console.error('[hand] stage', where, error);
    postLog({ kind: 'hand-error', where, page: current?.name, screen: view?.screen, message: String((error as Error)?.message ?? error).slice(0, 300),
      stack: String((error as Error)?.stack ?? '').slice(0, 1500) });
    try { current?.unmount(); } catch { /* already failing */ }
    current = undefined;
    stage.show(false);
    document.body.classList.remove('guest-page--holo');
    // Hand mode leaves the handoff timeout to the stage; on the page's own handoff screen, keep its 20 s offer.
    setTimeout(() => { if (broken && view?.screen === 'handoff' && !view.exploring) pageActions.nextGuest(); }, 20_000);
  }
  const stationFrame = mountStationFrame();
  subscribe(next => {
    stationFrame(next);
    if (broken && next.screen === 'welcome' && view?.screen !== 'welcome') broken = false;
    view = next;
    try { apply(next); } catch (error) { stageFailed(`update ${next.screen}`, error); }
    try { scanView(next); } catch (error) { console.warn('[scan]', error); }
  });
  addEventListener('error', event => postLog({ kind: 'hand-error', where: 'window', screen: view?.screen, message: String(event.message).slice(0, 300),
    stack: `${event.filename}:${event.lineno}:${event.colno} ${String((event.error as Error)?.stack ?? '').slice(0, 1200)}` }));
  addEventListener('unhandledrejection', event => postLog({ kind: 'hand-error', where: 'promise', screen: view?.screen,
    message: String((event.reason as Error)?.message ?? event.reason).slice(0, 300), stack: String((event.reason as Error)?.stack ?? '').slice(0, 1500) }));
  stage.root.addEventListener('pointerdown', event => {
    onActivity();
    const el = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (el && current) current.tap(el);
  });
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, () => { if (current && 'release' in current) current.release(); });
  if (params.has('tune')) mountTunePanel(stage.root);
  // `&fps` also shows the hand's size in the picture (palm length / picture height, for `hand.minSize`) and `cut` for a hand at the edge.
  if (params.has('fps')) { stage.enableFps(); stage.fpsExtra = () => ` · infer ${inferFps.toFixed(0)} Hz · ${grab.state} ${grab.openness.toFixed(2)}${grab.cut ? ' cut' : ''} · size ${handSize.toFixed(3)} · hands ${detectSent.numHands}`; }

  function postLog(body: Record<string, unknown>) {
    if (logOff || dev) return;
    fetch('/api/dev/hand-spike-log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => { if (r.status === 404) logOff = true; }).catch(() => { /* offline */ });
  }

  const grab = new Grab(T, steadyNow), pointer = new HandPointer({ anchor: 'palm', grab, steady: steadyNow, smoothing: smoothNow });
  let handSize = 0, detectSent: DetectOptions = DETECT_OFF;
  const gate = new TargetGate<HTMLElement>(Infinity, COOLDOWN_MS); // grab-only: hovering never fires
  let landmarks: Landmark[] | undefined, frameSize = { w: 640, h: 480 }, pendingGrab: Point | undefined;
  let cursorNow: Point | undefined;
  let wasControlling = false;
  let pose: Pose = 'rest', lastActivity = 0, screenKey = '', hovered: HTMLElement | null = null, pickedAt = 0;
  const stats = { grab: 0, handLost: 0, frames: 0, get registered() { return register.registrations; } };

  // ---- M3 targets (review, handoff and other page screens) ---------------------------------------------------
  const usable = (t: HTMLElement) => {
    if (t.matches('.guest-review-row')) return !!t.querySelector('button:not(:disabled)');
    if (t.matches('button')) return !(t as HTMLButtonElement).disabled && !t.closest('.guest-review-row') && t.getClientRects().length > 0;
    return true;
  };
  function targetAt(p: Point): HTMLElement | null {
    const hit = document.elementFromPoint(p.x, p.y)?.closest<HTMLElement>(TARGETS);
    const direct = hit && app.contains(hit) ? (hit.closest<HTMLElement>('.guest-review-row') ?? hit) : null;
    if (direct && usable(direct)) return direct;
    const targets = Array.from(app.querySelectorAll<HTMLElement>(TARGETS)).filter(usable);
    const index = nearestBox(p, targets.map(t => t.getBoundingClientRect()), SNAP_PX);
    return index >= 0 ? targets[index] : null;
  }
  function activate(target: HTMLElement, now: number) {
    stats.grab++;
    onActivity();
    if (target.matches('label.guest-choice')) {
      // Only when the page's own question screen is in charge (session errors): pick, then advance.
      const input = target.querySelector<HTMLInputElement>('input');
      if (input && !input.checked) input.click();
      pickedAt = now;
    } else if (target.matches('.guest-review-row')) target.querySelector<HTMLButtonElement>('button')?.click();
    else target.click();
  }

  // ---- hand frames ----------------------------------------------------------------------------------------
  let staleAt = -Infinity;
  function onHandFrame(frame: HandFrame) {
    if (portrait) return;
    // A portrait picture in landscape is a stream left over from before the turn: start the camera again (at most every 3 s).
    if (!dev && frame.height > frame.width && active && frame.t - staleAt > 3000) {
      staleAt = frame.t;
      postLog({ kind: 'hand-event', event: 'stale-portrait-frame', frame: `${frame.width}x${frame.height}`, screenSize: `${innerWidth}x${innerHeight}` });
      pause(); void resume();
      return;
    }
    stats.frames++;
    frameSize = { w: frame.width || 640, h: frame.height || 480 };
    // Holo pages: the cursor covers only the stage's box (DOM pages keep the whole screen).
    const area = holoOn() ? stage.box : { x: 0, y: 0, w: innerWidth, h: innerHeight };
    const up = pointer.update(frame.landmarks, frame.t, area.w, area.h, frameSize.w, frameSize.h, area.x, area.y, frame.world);
    if (up.landmarks) handSize = palmSize(up.landmarks, frameSize.w, frameSize.h);
    autoCount = handCount.update(frame.landmarks, frame.t, frameSize.w, frameSize.h, steadyOn() ? tuned('hand.minSize') : 0);
    const detect = detectNow();
    if (tracker && !sameDetect(detect, detectSent)) { detectSent = detect; tracker.setDetect(detect); }
    if (up.lost) stats.handLost++;
    if (tracker) tracker.handPresent = pointer.present;
    landmarks = up.landmarks;
    if (up.grabAt) pendingGrab = up.grabAt;
  }

  // ---- the one render loop (owned by the stage) -------------------------------------------------------------
  let renderCount = 0, renderFps = 0, fpsStart = performance.now(), resultsAt = 0, inferFps = 0;
  function frame(now: number, dt: number, real: number) {
    renderCount++;
    const screen = app.dataset.screen ?? '';
    const key = `${screen}|${app.querySelector('h1')?.textContent ?? ''}`;
    if (key !== screenKey) { screenKey = key; pickedAt = 0; }
    // A palm stays in control while it closes and while the fist holds.
    pose = grab.state === 'rest' ? 'rest' : 'palm';
    const grabAt = pendingGrab, closed = grab.state === 'closed';
    pendingGrab = undefined;
    const controlling = active && pose === 'palm' && pointer.present;
    const cursor = controlling ? pointer.cursorAt(now) : undefined;
    if (controlling && !wasControlling) sfx('palm', {}, 1500);
    wasControlling = controlling;
    cursorNow = cursor;
    if (pointer.present && now - lastActivity > ACTIVITY_MS) { lastActivity = now; onActivity(); }

    const holo = holoOn() && !!current;
    if (holo) {
      if (grabAt && controlling) { stats.grab++; onActivity(); }
      try {
        current!.frame({
          now, dt, cursor: cursor && stage.toStage(cursor), present: active && pointer.present,
          grab: controlling && grabAt ? stage.toStage(grabAt) : undefined, grabClosed: closed, blind: pointer.blind,
          landmarks: active ? landmarks : undefined, frameW: frameSize.w, frameH: frameSize.h, tracking: active,
        });
      } catch (error) { stageFailed(`frame ${current?.name}`, error); }
      stage.setPose(controlling);
    }

    // M3 pointing cursor, preview and grab over the page's DOM (never on holo screens: hidden buttons stay inert).
    const domCursor = !holo ? cursor : undefined;
    const target = domCursor ? targetAt(domCursor) : null;
    gate.hover(target, now);
    if (!holo && controlling && grabAt) { const fired = gate.grab(targetAt(grabAt), now); if (fired) activate(fired, now); }
    if (pickedAt && now - pickedAt > PICK_MS) { pickedAt = 0; const f = form(); if (f?.querySelector('input:checked')) f.requestSubmit(); }
    if (target !== hovered) { hovered?.classList.remove('is-hand-hover'); target?.classList.add('is-hand-hover'); hovered = target; }
    layer.classList.toggle('has-cursor', !!domCursor);
    if (domCursor) {
      cursorEl.style.transform = `translate3d(${domCursor.x}px,${domCursor.y}px,0)`;
      cursorEl.classList.toggle('is-grabbed', closed);
    }
    const handOn = active && !holo;
    stateEl.hidden = !handOn;
    stateEl.classList.toggle('is-point', controlling);
    stateText.textContent = controlling ? '操作中 — 手を下ろすと休止' : '休止中 — 手のひらを向けると操作';

    if (!touchOnly) trace(now, real, screen);
    if (now - fpsStart >= 1000) {
      const span = (now - fpsStart) / 1000, results = tracker?.results ?? stats.frames;
      renderFps = renderCount / span; inferFps = (results - resultsAt) / span; resultsAt = results; renderCount = 0; fpsStart = now;
    }
  }

  // ---- source: camera + tracker, or DEV landmarks ---------------------------------------------------------
  let tracker: HandTracker | undefined, active = false, Tracker: typeof HandTracker | undefined;
  if (touchOnly) {
    stage.start(frame);
    return;
  }
  const video = document.createElement('video');
  video.muted = true; video.playsInline = true; video.autoplay = true; video.setAttribute('playsinline', '');
  video.className = 'hand-video';
  layer.append(video);
  let stream: MediaStream | undefined, devPicture: ImageBitmap | undefined;
  // `&cam=960` / `&cam=1280`: a finer camera (4:3, the same view) for the scan's head crop; the hand tracker reads every frame of it, so
  // check `&fps` on the iPad before making it the default (rex 2026-12-09).
  const CAMERA_WIDTH = Math.min(1920, Math.max(320, Number(params.get('cam')) || 640));
  // Guest character (`guest.on` 0, live from the staff console, or `&noscan`: off): reads the running camera while the guest answers; never asks for one of its own.
  // Every scan step goes to the dev log (numbers only; SURVEY_DEV_HAND=1); `&scandebug` also shows them on the iPad (scanDebug.ts).
  const scanPanel = params.has('scandebug') ? mountScanDebug(() => stream) : undefined;
  const scanReport = (r: ScanReport) => {
    scanPanel?.(r);
    const { mask: _mask, headMask: _head, ...answer } = r.step === 'answer' ? r.answer as Record<string, unknown> : {};
    postLog({ kind: 'scan', step: r.step, ...'detail' in r ? { detail: r.detail } : {}, ...r.step === 'answer' ? { answer, look: r.look } : {},
      video: [video.videoWidth, video.videoHeight], ua: navigator.userAgent.slice(0, 160) });
  };
  const scan = onLook && !params.has('noscan') ? createGuestScan(() => devPicture ?? (stream ? video : undefined), onLook, scanReport, !!scanPanel, () => landmarks?.[0] && { x: landmarks[0].x, y: landmarks[0].y }) : undefined;
  if (scan) questions.setNote(scan.note);
  scanView = next => {
    if (!scan) return;
    if (!tuned('guest.on')) { scan.reset(); return; }
    if (next.scanning && (stream || devPicture)) scan.begin();
    else if (next.timeJump && (next.screen === 'waiting' || next.screen === 'result' || next.screen === 'tour')) { const look = scan.take(); if (look) onLook!(look); }
    else if (next.screen === 'welcome') scan.reset();
  };
  const stopCamera = () => { stream?.getTracks().forEach(t => t.stop()); stream = undefined; video.srcObject = null; };
  async function startCamera(owner: HandTracker) {
    const next = await withTimeout(navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: CAMERA_WIDTH }, height: { ideal: CAMERA_WIDTH * 3 / 4 }, frameRate: { ideal: 30 } } }),
      CAMERA_TIMEOUT_MS, 'getUserMedia', late => late.getTracks().forEach(t => t.stop()));
    // A worker failure may have retired this attempt while the camera prompt was still open.
    if (tracker !== owner) { next.getTracks().forEach(t => t.stop()); return; }
    stream = next;
    // iOS ends the camera track on its own (another app or Control Center took the camera, a long dim): start it again at once.
    for (const track of next.getVideoTracks()) track.addEventListener('ended', () => { if (stream === next) recover('camera track ended'); });
    video.srcObject = next;
    await withTimeout(video.play(), CAMERA_TIMEOUT_MS, 'video.play');
  }
  function rest() { pointer.reset(); pendingGrab = undefined; landmarks = undefined; if (tracker) tracker.handPresent = false; }
  // A failure used to leave the page on touch until a reload (rex 2026-12-20: hands stopped until Safari was closed and opened). Now the
  // page stays usable by touch and retries the camera and tracker by itself; only a refused or missing camera stays on touch.
  const RETRY_MS = [2000, 5000, 10_000, 20_000, 30_000];
  let retryTimer = 0, retries = 0;
  const permanent = (reason: string) => /insecure context|NotAllowedError|SecurityError|NotFoundError/.test(reason);
  function scheduleRetry() {
    clearTimeout(retryTimer);
    retryTimer = window.setTimeout(() => void retry(), RETRY_MS[Math.min(retries, RETRY_MS.length - 1)]);
    retries++;
  }
  let failReason = '';
  function fail(reason: string) {
    failReason = reason;
    // Invalidate both halves of startup together. A pending init must never be reused by a retry.
    active = false; tracker?.dispose(); tracker = undefined; stopCamera(); rest();
    layer.classList.add('is-failed');
    setStatus('手の操作は利用できません。画面をタッチして操作してください。');
    console.warn('[hand] touch only:', reason);
    postLog({ kind: 'hand-event', event: 'failed', reason: reason.slice(0, 200), retry: !permanent(reason), retries, screen: app.dataset.screen });
    if (!dev && !permanent(reason)) scheduleRetry();
  }
  async function retry() {
    retryTimer = 0;
    if (!layer.classList.contains('is-failed')) return;
    if (resuming || portrait || document.visibilityState !== 'visible') { scheduleRetry(); return; }
    resuming = true;
    try { await setup(); postLog({ kind: 'hand-event', event: 'recovered', retries, screen: app.dataset.screen }); retries = 0; }
    catch (error) { fail(`retry: ${String(error)}`); }
    finally { resuming = false; }
  }
  let resuming = false, started = false, runningSince = 0;
  async function resume() {
    if (active || resuming || !started || portrait || layer.classList.contains('is-failed') || document.visibilityState !== 'visible' || !tracker) return;
    resuming = true;
    const owner = tracker;
    try {
      await startCamera(owner);
      if (tracker !== owner) return;
      owner.start(); active = true; runningSince = performance.now(); setStatus('');
    } catch (error) { if (tracker === owner) fail(`camera: ${String(error)}`); }
    finally { resuming = false; }
  }
  function pause() { active = false; tracker?.pause(); stopCamera(); rest(); }
  /** Back from the background, a turn to landscape: resume, or retry at once if the hands had failed. */
  function wake() {
    if (!layer.classList.contains('is-failed')) { void resume(); return; }
    if (!resuming && !dev && !permanent(failReason)) { retries = 0; scheduleRetry(); }
  }
  let recoverAt = -Infinity;
  /** The camera or tracker went quiet without an error: start the camera and the frame pump again (at most every 5 s). */
  function recover(reason: string) {
    const now = performance.now();
    if (!started || resuming || now - recoverAt < 5000) return;
    recoverAt = now;
    console.warn('[hand] recover:', reason);
    postLog({ kind: 'hand-event', event: 'recover', reason, mode: tracker?.mode, screen: app.dataset.screen });
    pause(); void resume();
  }
  function onOrientation() {
    if (portraitQuery.matches === portrait) return;
    portrait = portraitQuery.matches;
    rotateEl.hidden = !portrait;
    postLog({ kind: 'hand-event', event: 'orientation', orientation: portrait ? 'portrait' : 'landscape', angle: screen.orientation?.angle,
      screen: app.dataset.screen, screenSize: `${innerWidth}x${innerHeight}` });
    stage.fit();
    if (dev) { rest(); return; }
    if (portrait) pause();
    else wake();
  }
  portraitQuery.addEventListener('change', onOrientation);
  addEventListener('resize', onOrientation);

  if (dev) {
    // DEV-ONLY test hook: holds a synthetic hand ('palm', or 'rest' = a fist) with its palm centre at a screen point.
    let held: { x: number; y: number; pose: Pose } | undefined;
    const toCamera = (x: number, y: number) => ({ tx: 1 - 0.2 - 0.6 * (x / innerWidth), ty: 0.2 + 0.6 * (y / innerHeight) });
    setInterval(() => {
      const hands = held ? (() => { const { tx, ty } = toCamera(held.x, held.y); return [synthHand(tx, ty, held.pose)]; })() : [];
      onHandFrame({ t: performance.now(), landmarks: hands, width: 640, height: 480 });
    }, 33);
    (window as unknown as { __handDev: unknown }).__handDev = {
      hold(x: number, y: number, options: { pose?: Pose } = {}) { held = { x, y, pose: options.pose ?? 'palm' }; },
      release() { held = undefined; },
      /** The guest character's camera picture (null: no camera). */
      async picture(url: string | null) { devPicture = url ? await createImageBitmap(await (await fetch(url)).blob()) : undefined; if (view) scanView(view); },
      scan: () => scan?.state(),
      /** Simulate a stage page error (the guest then finishes on the page's own screens). */
      failStage() { stageFailed('dev test', new Error('simulated stage error')); },
      /** Viewport point of a stage point (the stage is letterboxed and scaled). */
      fromStage(x: number, y: number) { const r = stage.el.getBoundingClientRect(); return { x: r.left + x * stage.scale, y: r.top + y * stage.scale }; },
      state: () => ({ screen: app.dataset.screen, present: pointer.present, pose, grab: stats.grab, registered: stats.registered,
        holo: holoOn() && current ? { page: current.name, ...current.debug() } : undefined }),
    };
    active = true;
  } else if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    fail('insecure context');
  } else {
    setStatus('手の操作を準備しています…');
    resuming = true;
    void setup().catch(error => fail(String(error))).finally(() => { resuming = false; });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') pause(); else wake(); });
    // Back-forward cache (Safari): the camera is gone after a restore even though nothing paused it.
    addEventListener('pagehide', () => pause());
    addEventListener('pageshow', event => { if (event.persisted) wake(); });
    // Watchdog: a camera that stopped sending frames (muted, paused by iOS) never errors, so the tracker would just go quiet.
    // Two quiet checks in a row, so one long frame (a page build that blocked the thread) does not restart the camera.
    let quiet = 0;
    setInterval(() => {
      if (!active || resuming || portrait || document.visibilityState !== 'visible' || !tracker?.isWorker) { quiet = 0; return; }
      const now = performance.now(), track = stream?.getVideoTracks()[0];
      if (!track || track.readyState === 'ended') { recover('camera track ended'); return; }
      if (video.paused) void video.play().catch(() => { /* the no-result rule below restarts the camera */ });
      const since = Math.max(tracker.lastResultAt, runningSince, tracker.readyAt), limit = tracker.warming ? FIRST_RESULT_MS : NO_RESULT_MS;
      quiet = now - since > limit ? quiet + 1 : 0;
      if (quiet >= 2) { quiet = 0; recover(`no hand result for ${Math.round(now - since)} ms${track.muted ? ' (camera muted)' : ''}${video.paused ? ' (video paused)' : ''}`); }
    }, 1000);
  }
  stage.start(frame);

  /** Loads the tracker (first time, or again after it failed) and starts the camera. */
  async function setup() {
    if (!Tracker) {
      // Warm the HTTP cache first (one download at a time, on the page, so it finishes even if the worker gives up), then start
      // the worker, which then reads the cache and its READY timer no longer counts the download (rex 2026-12-11).
      await warmHandRuntime();
      Tracker = (await import('./handTracker.ts')).HandTracker;
    }
    // Each attempt owns its worker and camera. Only publish success when both are ready.
    const made: HandTracker = new Tracker(video, { path: 'worker', numHands: 1, workerRestarts: 2,
      onResult: result => { if (tracker === made) onHandFrame(result); },
      onError: message => console.warn('[hand]', message), onFailed: reason => { if (tracker === made) fail(`tracker: ${reason}`); } });
    tracker = made;
    detectSent = detectNow(); made.setDetect(detectSent);
    await Promise.all([made.init(), startCamera(made)]);
    if (tracker !== made || !made.isWorker || !stream) throw new Error('hand startup interrupted');
    made.start(); active = true; started = true; runningSince = performance.now();
    layer.classList.remove('is-failed'); setStatus('');
    if (portrait) pause(); // turned while loading: wait for landscape
  }

  // ---- optional dev stats (endpoint exists only with SURVEY_DEV_HAND=1) -------------------------------------
  let sentUserAgent = false;
  postLog({ kind: 'hand-event', event: 'load', build: 'holo3-grab', screen: app.dataset.screen, screenSize: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, userAgent: navigator.userAgent });

  // ---- stall trace: the last 30 s at 100 ms, posted as `hand-stall` the moment a freeze-like state shows ------------
  const TRACE_FIELDS = ['t', 'screen', 'page', 'state', 'grab', 'pose', 'seen', 'openness', 'x', 'y', 'mode', 'inFlightMs', 'sinceResultMs', 'maxFrameMs'];
  const ring: unknown[][] = [];
  let gapDump: { trigger: string; at: number } | undefined;
  let lastSample = 0, maxFrame = 0, restSince = 0, busySince = 0, lastDump = -Infinity, lastMode = '';
  function dump(trigger: string, now: number) {
    if (now - lastDump < 15_000) return;
    lastDump = now;
    postLog({ kind: 'hand-stall', trigger, build: 'holo3-grab', screen: app.dataset.screen, mode: tracker?.mode, fallbackReason: tracker?.fallbackReason || undefined,
      restarts: tracker?.restarts, fields: TRACE_FIELDS, ring: ring.slice() });
  }
  function trace(now: number, real: number, screen: string) {
    maxFrame = Math.max(maxFrame, real);
    // A rAF gap is dumped a second later, so the trace also shows what the page did right after it.
    if (real > 500 && !gapDump) gapDump = { trigger: `raf gap ${Math.round(real)} ms`, at: now + 1000 };
    if (gapDump && now >= gapDump.at) { dump(gapDump.trigger, now); gapDump = undefined; }
    const mode = tracker?.mode ?? (layer.classList.contains('is-failed') ? 'failed' : dev ? 'dev' : 'starting');
    if (mode !== lastMode) { if (lastMode) postLog({ kind: 'hand-event', event: 'tracker-mode', previous: lastMode, mode, reason: tracker?.fallbackReason || undefined, screen }); lastMode = mode; }
    if (now - lastSample < 100) return;
    lastSample = now;
    const info = holoOn() && current ? { page: current.name, ...current.debug() } as Record<string, unknown> : undefined;
    const state = info ? Object.entries(info).filter(([k]) => k !== 'page').map(([k, v]) => `${k}=${Array.isArray(v) ? v.join('/') : v}`).join(' ') : '';
    const sinceResult = tracker?.lastResultAt ? Math.round(now - tracker.lastResultAt) : -1, inFlight = tracker?.inFlightSince ? Math.round(now - tracker.inFlightSince) : 0;
    ring.push([Math.round(now), screen, info?.page ?? 'dom', state, grab.state, pose, pointer.present ? 1 : 0, +grab.openness.toFixed(2),
      cursorNow ? Math.round(cursorNow.x) : null, cursorNow ? Math.round(cursorNow.y) : null, mode, inFlight, sinceResult, Math.round(maxFrame)]);
    maxFrame = 0;
    while (ring.length > 300) ring.shift();
    if (active && tracker && sinceResult > 1000 && document.visibilityState === 'visible') dump(`no tracker result for ${sinceResult} ms`, now);
    restSince = pointer.present && pose === 'rest' ? restSince || now : 0;
    if (restSince && now - restSince > 5000) dump('hand seen but resting > 5 s', now);
    busySince = info?.busy === true ? busySince || now : 0;
    if (busySince && now - busySince > 4000) dump('page busy > 4 s', now);
  }
  const r1 = (v: number) => Number.isFinite(v) ? +v.toFixed(1) : undefined;
  setInterval(() => {
    if (logOff || dev) return;
    const body = {
      kind: 'hand-guest', build: 'holo3-grab', restarts: tracker?.restarts, screen: app.dataset.screen, pose, mode: tracker?.mode ?? (layer.classList.contains('is-failed') ? 'failed' : 'starting'),
      fallbackReason: tracker?.fallbackReason || undefined, renderFps: r1(renderFps), inferFps: r1(inferFps),
      inferP50: r1(percentile(tracker?.inferMs ?? [], 0.5)), inferP95: r1(percentile(tracker?.inferMs ?? [], 0.95)),
      rttP50: r1(percentile(tracker?.roundTripMs ?? [], 0.5)), framesSent: tracker?.framesSent, framesDropped: tracker?.framesDropped,
      handPresent: pointer.present, steady: steadyOn() ? 1 : 0, ...stats, screenSize: `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
      ...(sentUserAgent ? {} : { userAgent: navigator.userAgent }),
    };
    fetch('/api/dev/hand-spike-log', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      .then(r => { if (r.ok) sentUserAgent = true; else if (r.status === 404) logOff = true; })
      .catch(() => { /* offline: try again next tick */ });
  }, LOG_EVERY_MS);
}
