// Big screen (`/opening/?screen`, rex 2026-12-02): follows the survey server's `screen-stage` events
// (survey/src/shared/screenStage.ts). Times arrive relative to sending, so the screen needs no shared clock.

const RETRY_MS = 2000;
/** The flight ends this long before the city starts the result and takes its camera back. */
export const SCREEN_HANDOVER_MS = 150;

export function connectScreen(url, onStage) {
  const open = () => {
    const socket = new WebSocket(url);
    socket.onmessage = message => {
      let event;
      try { event = JSON.parse(message.data); } catch { return; }
      if (event?.type === 'screen-stage' && typeof event.stage === 'string' && Number.isFinite(event.elapsedMs)) onStage(event, performance.now());
    };
    // A lost link drops back to the city: the city page keeps its own survey socket and plays results on its own.
    socket.onclose = () => { onStage({ type: 'screen-stage', stage: 'city', elapsedMs: 0, exploreOpen: [] }, performance.now()); setTimeout(open, RETRY_MS); };
  };
  open();
}
