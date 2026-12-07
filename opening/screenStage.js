// Big screen (`/opening/?screen`, rex 2026-12-02): follows the survey server's `screen-stage` events
// (survey/src/shared/screenStage.ts). Times arrive relative to sending, so the screen needs no shared clock.

const RETRY_MS = 2000;

/** `onProposal(latest, receivedAt)`: each live result as it is recorded (the city's `latestProposal`), so the fly-out
 *  knows which pad sent it and its result light's colour before the city plays it. */
/** `onOrbit(event)`: the time-jump guest's turn round a building (`tour-orbit`, survey/src/shared/timeJump.ts); `onTurn(event)`: their hologram's angle (`tour-turn`). */
export function connectScreen(url, onStage, onProposal = () => {}, onOrbit = () => {}, onTurn = () => {}) {
  const open = () => {
    const socket = new WebSocket(url);
    socket.onmessage = message => {
      let event;
      try { event = JSON.parse(message.data); } catch { return; }
      const latest = event?.type === 'city-state-updated' ? event.view?.latestProposal : null;
      if (latest?.displayAt) onProposal(latest, performance.now());
      if (event?.type === 'screen-stage' && typeof event.stage === 'string' && Number.isFinite(event.elapsedMs)) onStage(event, performance.now());
      if (event?.type === 'tour-orbit') onOrbit(event);
      if (event?.type === 'tour-turn') onTurn(event);
    };
    // A lost link drops back to the city: the city page keeps its own survey socket and plays results on its own.
    socket.onclose = () => { onStage({ type: 'screen-stage', stage: 'city', elapsedMs: 0, exploreOpen: [] }, performance.now()); setTimeout(open, RETRY_MS); };
  };
  open();
}
