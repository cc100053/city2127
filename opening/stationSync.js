// HAL223 pads follow the real stations (R3, rex 2026-12-02): `?survey` (or `?survey=ws://host:port/ws`) connects to
// the survey server's monitor socket and turns its `station-phases` events (survey/src/shared/stationPhase.ts) into the
// pads' event lists on their own clock (venueRoom.js hal223Tablets, live mode). A = the guest's left pad, B = right.
// Phase events are ephemeral: the server greets a new connection only while a station is busy, so a connect snapshot
// that is not followed by a greeting means both stations rest.

const IDLE_AFTER_SNAPSHOT_MS = 300, RETRY_MS = 2000;

/** Server ISO time → seconds on the pads' clock. The exhibition PC runs both, so wall clocks agree. */
const onClock = (tablets, iso) => tablets.clock() + (Date.parse(iso) - Date.now()) / 1000;

export function stationEvents(tablets, state) {
  if (state.phase === 'answering') return [['answering', onClock(tablets, state.since)]];
  if (state.phase === 'sent') return [['sent', onClock(tablets, state.since)], ['result', onClock(tablets, state.resultAt), state.color]];
  return [['idle', tablets.clock()]];
}

export function connectStations(tablets, url) {
  const shown = { A: 'idle', B: 'idle' };
  const apply = stations => {
    for (const id of ['A', 'B']) {
      const state = stations[id] ?? { phase: 'idle' }, key = JSON.stringify(state);
      if (key === shown[id]) continue;
      shown[id] = key;
      tablets.set(id, stationEvents(tablets, state));
    }
  };
  let idleTimer;
  const open = () => {
    const socket = new WebSocket(url);
    let greeted = false;   // only the connect snapshot can mean "both rest": later ones (lighting, Undo) say nothing of stations
    socket.onmessage = message => {
      let event;
      try { event = JSON.parse(message.data); } catch { return; }
      if (event.type === 'city-state-snapshot' && !greeted) {
        greeted = true;
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => apply({}), IDLE_AFTER_SNAPSHOT_MS);
      } else if (event.type === 'station-phases') {
        clearTimeout(idleTimer);
        apply(event.stations);
      }
    };
    socket.onclose = () => setTimeout(open, RETRY_MS);
  };
  open();
}
