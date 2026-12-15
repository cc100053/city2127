// The exhibition timetable: two trains go back and forth on one track without ever leaving it.
// They keep their order. The front one runs on past U08 and waits there while the rear one turns back at U08; at the other end the
// rear one waits past U06 while the front one turns back at U06. Pure functions, like track.js; stateAt() reads the result.
import { T, planRun } from './track.js';

const STOP = T.LOCK * .7 + T.DOOR_OPEN + T.HOLD + T.DOOR_CLOSE + T.GATE_LAG + T.LOCK;
const CLEAR = 10;      // seconds between one train leaving a place and the next one setting off for it
const SPACE = 64;      // metres between train centres at the ends; a train is 53.6 m long
const HALF = 28;       // from a train's centre to the end of the track

function timetable(p, stops, wait) {
  const ev = [], n = stops.length, runs = stops.map((a, i) => planRun(p, a.s, stops[(i + 1) % n].s)); let t = 0;
  const add = e => { e.t0 = t; t += e.T; ev.push(e); };
  stops.forEach((a, i) => {
    add({ kind: 'dwell', line: p.id, st: a.st, s: a.s, T: a.doors ? STOP : wait, doors: a.doors, arrive: runs[(i + n - 1) % n].dir, leave: runs[i].dir });
    add({ kind: 'run', line: p.id, from: a.st, st: stops[(i + 1) % n].st, run: runs[i], T: runs[i].dur });
  });
  return { ev, period: t };
}

/** [front, rear]: services for stateAt(service, time + service.offset). `start` is when the front train stops at Daiba. */
export function makeShuttle(p) {
  const at = p.stops.map((q, st) => ({ st, s: q.s, doors: true })), [a, b, c] = at;
  const low = { st: 0, s: Math.max(HALF, a.s - SPACE), doors: false }, high = { st: 2, s: Math.min(p.length - HALF, c.s + SPACE), doors: false };
  const wait = STOP + 2 * CLEAR, ways = [[a, b, c, high, c, b], [low, a, b, c, b, a]];
  let [front, rear] = ways.map(w => timetable(p, w, wait));
  // Equal periods, or the two would drift together: the quicker one waits longer past its end station.
  const gap = front.period - rear.period, rearWait = wait + Math.max(0, gap);
  if (gap > 0) rear = timetable(p, ways[1], rearWait); else front = timetable(p, ways[0], wait - gap);
  // The rear train leaves its waiting place CLEAR seconds after the front one has left U06.
  const start = front.ev.find(e => e.kind === 'dwell' && e.st === 1).t0;
  return [{ ...front, offset: 0, start }, { ...rear, offset: rearWait - STOP - CLEAR, start }];
}
