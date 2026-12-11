// Big screen reloaded while a guest's journey runs (integration-hardening D2): before its loading veil lifts the page draws the
// whole journey, and live also all 27 models (opening.js warmJourney), so the audience watched the veil for most of what was left.
// The page asks the survey server first: when a journey is on, it warms that guest's journey only and rejoins it; the other models
// are drawn on the next full boot. The server greets every new socket with the current `screen-stage` (survey/src/server/server.ts).

import { journeyPlan } from '../survey/src/shared/timeJump.ts';

/** The server's current stage, or null when it does not answer within `ms` (a missing server never holds up the boot). */
export function probeStage(url, ms = 3000) {
  return new Promise(resolve => {
    let socket, timer;
    const done = event => {
      clearTimeout(timer);
      if (socket) { socket.onmessage = socket.onerror = socket.onclose = null; try { socket.close(); } catch { /* already closed */ } }
      resolve(event);
    };
    timer = setTimeout(() => done(null), ms);
    try { socket = new WebSocket(url); } catch { done(null); return; }
    socket.onmessage = message => {
      let event;
      try { event = JSON.parse(message.data); } catch { return; }
      if (event?.type === 'screen-stage' && typeof event.stage === 'string' && Number.isFinite(event.elapsedMs)) done(event);
    };
    socket.onerror = socket.onclose = () => done(null);
  });
}

/** The journey the screen should rejoin: a `journey` stage with the guest's answers that has not reached its planned end. */
export function runningJourney(event) {
  const j = event?.stage === 'journey' ? event.journey : null;
  if (!j || !Array.isArray(j.stops) || !j.stops.length || !j.shown || !Number.isFinite(event.elapsedMs)) return null;
  const { end } = journeyPlan(j.dwells ?? [], j.holds ?? [], j.gate ?? undefined);
  return event.elapsedMs / 1000 < end ? j : null;
}

/** The guest's four answers as the city's tour takes them (`cityTourStops`). */
export const journeyAnswers = j => Object.fromEntries(j.stops.map(s => [s.questionId, s.optionId]));
