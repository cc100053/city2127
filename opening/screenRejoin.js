// Big screen reloaded while a guest's journey runs (integration-hardening D2): before its loading veil lifts the page draws the
// whole journey, and live also all 27 models (opening.js warmJourney), so the audience watched the veil for most of what was left.
// The page asks the survey server first: when a journey is on, it warms that guest's journey only and rejoins it; the other models
// warm out of sight after it, while the screen idles or the next guest answers (rex 2026-12-11, src/quietWarm.ts). The server greets every new socket with the current `screen-stage` (survey/src/server/server.ts).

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

/** The 27 options in the order their models warm after rejoining `journey`, the one most likely to reach the screen unwarmed first.
 *  A guest's pick needs no place here: it jumps the queue the moment it arrives (opening.js onAnswerPick), well before its journey.
 *  1. The other options of the rejoined guest's own questions. The next journey shows each question the next guest leaves alone on
 *     its most-voted option (survey/src/shared/timeJump.ts jumpShown), and only these four questions' leaders can have changed with
 *     the rejoined guest's votes: such a model would show on the ride with no pick to warn of it.
 *  2. The questions the next guest is likely to be asked: the server draws the least-answered (drawLeastAnswered, ties in Q order),
 *     which in a running show goes round the nine in turn, so the questions after the rejoined guest's come next.
 *  3. The rejoined guest's own answers, already warm (a cheap pass).
 *  A normal boot knows no journey: question order, which is the server's draw for a run's first guest (Q01–Q04, as rex suggested
 *  2026-12-11); after a rejoin that draw has moved on, hence the order above. */
export function quietOrder(journey) {
  const questions = Array.from({ length: 9 }, (_, i) => `Q0${i + 1}`), options = q => ['A', 'B', 'C'].map(o => q + o);
  const own = new Map((journey?.stops ?? []).map(s => [s.questionId, s.questionId + s.optionId]));
  const last = Math.max(-1, ...[...own.keys()].map(q => questions.indexOf(q)));
  const next = [...questions.slice(last + 1), ...questions.slice(0, last + 1)].filter(q => !own.has(q));
  const flipped = [...own].flatMap(([q, answer]) => options(q).filter(id => id !== answer));
  return [...new Set([...flipped, ...next.flatMap(options), ...own.values()])];
}
/** Stages the out-of-sight warm-up may run in: the idle city and the venue while a guest answers, never a fly-in, journey or fly-back. */
export const quietWarmStage = stage => stage === 'city' || stage === 'venue';
/** Milliseconds of warm-up per frame. */
export const QUIET_MS = 3;

/** Whether the models warm out of sight after the veil lifts: on every live boot (rex 2026-12-11), unless `&warm` asks for the old
 *  boot that draws all 27 before the veil lifts. */
export const quietStart = ({ live, full }) => !!live && !full;
/** The options a journey can show: its guest's four answers and the nine options standing on the ride. */
export const journeyModels = j => [...new Set([...(j?.stops ?? []).map(s => s.questionId + s.optionId), ...Object.entries(j?.shown ?? {}).map(([q, o]) => q + o)])];
