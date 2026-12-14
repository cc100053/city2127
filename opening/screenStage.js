// Big screen (`/opening/?screen`, rex 2026-12-02): follows the survey server's `screen-stage` events
// (survey/src/shared/screenStage.ts). Times arrive relative to sending, so the screen needs no shared clock.

import { STATUS_MS } from '../survey/src/shared/console.ts';

const RETRY_MS = 2000;

/** What the staff console shows of this page: frames drawn a second (the city's frame shares this thread) and its last error. */
function screenStatus() {
  let frames = 0, from = performance.now(), error;
  const count = () => { frames++; requestAnimationFrame(count); };
  requestAnimationFrame(count);
  addEventListener('error', event => { if (event.message) error = String(event.message).slice(0, 160); });
  return () => {
    const now = performance.now(), fps = Math.round(frames * 1000 / Math.max(1, now - from));
    frames = 0; from = now;
    return { type: 'client-status', role: 'screen', fps, ...error ? { error } : {} };
  };
}

/** `onProposal(latest, receivedAt)`: each live result as it is recorded (the city's `latestProposal`), so the fly-out
 *  knows which pad sent it and its result light's colour before the city plays it. */
/** `onOrbit(event)`: the time-jump guest's turn round a building (`tour-orbit`, survey/src/shared/timeJump.ts); `onTurn(event)`: their hologram's angle (`tour-turn`);
 *  `onTuning(values)`: the staff console's live switches and constants (`show-tuning`); with it the page also reports itself.
 *  `onLight(mode)`: staff's day/night setting, auto, day or night. `onPan(event)`: the guest's pan at the ending's gate (`tour-pan`);
 *  `onPick(event, receivedAt)`: the guest's pick while answering (`answer-pick`); `onGrip(event)`: their grip at the gate (`tour-grip`). */
export function connectScreen(url, onStage, onProposal = () => {}, onOrbit = () => {}, onTurn = () => {}, onTuning, onLight, onPan = () => {}, onPick, onGrip = () => {}, onHover) {
  let current;
  if (onTuning) { const status = screenStatus(); setInterval(() => { const text = JSON.stringify(status()); if (current?.readyState === 1) current.send(text); }, STATUS_MS); }
  const open = () => {
    const socket = current = new WebSocket(url);
    socket.onmessage = message => {
      let event;
      try { event = JSON.parse(message.data); } catch { return; }
      const latest = event?.type === 'city-state-updated' ? event.view?.latestProposal : null;
      if (latest?.displayAt) onProposal(latest, performance.now());
      if (event?.type === 'screen-stage' && typeof event.stage === 'string' && Number.isFinite(event.elapsedMs)) onStage(event, performance.now());
      if (event?.type === 'tour-orbit') onOrbit(event);
      if (event?.type === 'tour-turn') onTurn(event);
      if (event?.type === 'tour-pan') onPan(event);
      if (event?.type === 'tour-grip' && typeof event.on === 'boolean') onGrip(event);
      if (event?.type === 'answer-hover' && typeof event.questionId === 'string' && (event.optionId === null || typeof event.optionId === 'string') && Number.isInteger(event.index)) onHover?.(event);
      if (event?.type === 'answer-pick' && typeof event.questionId === 'string' && typeof event.optionId === 'string' && Number.isInteger(event.index)) onPick?.(event, performance.now());
      if (event?.type === 'show-tuning' && event.values) onTuning?.(event.values);
      if (event?.type === 'city-state-snapshot' && event.displayMode) onLight?.(event.displayMode);
    };
    // A lost link drops back to the city: the city page keeps its own survey socket and plays results on its own.
    // `lost`: this `city` is the page's own, not the server's (the time jump plays a running journey on to its end instead).
    socket.onclose = () => { onStage({ type: 'screen-stage', stage: 'city', elapsedMs: 0, exploreOpen: [], lost: true }, performance.now()); setTimeout(open, RETRY_MS); };
  };
  open();
}
