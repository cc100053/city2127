// HAL223 station frame (rex 2026-12-02, R3): a glowing band round the iPad screen in the same light language as the
// venue model's A/B pads (shared/stationPhase.ts): idle white breathing, answering cyan, sent blue with a light running
// round the frame, result in the colour the guest's orb flies in on the shared screen. Derived from the page's own
// screen, so it needs no socket. A fixed overlay that never takes input. Breathing animates opacity and the lap light
// spins a masked layer (transform); colour changes transition border and shadow once per phase.
import { PHASE_COLORS, RESULT_NEUTRAL, SENT_HOLD_MS, type StationPhaseName } from '../../shared/stationPhase.ts';
import type { GuestScreen, HandView } from './ui/types.ts';

export function framePhase(screen: GuestScreen): StationPhaseName {
  switch (screen) {
    // 'starting': the guest pressed start and the station session is being reserved (the server's answering).
    case 'starting': case 'question': case 'review': return 'answering';
    case 'submitting': case 'waiting': return 'sent';
    case 'result': case 'handoff': return 'result';
    default: return 'idle';
  }
}

export function mountStationFrame() {
  const root = document.createElement('div');
  root.className = 'station-frame';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="sf-glow"></div><div class="sf-run"><div class="sf-spin"></div></div>';
  document.body.append(root);
  // A send stays blue for one lap before the result colour, as the venue pads do (server resultAt).
  let sentAt = 0, latest: HandView | undefined, hold: number | undefined;
  const apply = (view: HandView) => {
    latest = view;
    let phase = framePhase(view.screen);
    const now = performance.now();
    if (phase === 'sent' && root.dataset.phase !== 'sent') sentAt = now;
    if (phase === 'result' && root.dataset.phase === 'sent' && now - sentAt < SENT_HOLD_MS) {
      phase = 'sent';
      clearTimeout(hold);
      hold = window.setTimeout(() => { if (latest) apply(latest); }, SENT_HOLD_MS - (now - sentAt));
    }
    const color = phase === 'result' ? view.result?.color ?? RESULT_NEUTRAL : PHASE_COLORS[phase];
    if (root.dataset.phase !== phase) root.dataset.phase = phase;
    root.style.setProperty('--sf', color);
  };
  return apply;
}
