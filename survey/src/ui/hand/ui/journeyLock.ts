// 住民の窓, time jump (pivot P2 mock ①, rex 2026-12-05): while the previous guest's journey plays on the big screen, the start page's ring
// is shut by an amber mechanical lock and a progress bar follows that journey (到着, ①–④, 結び) to its end; then the blades swing out
// (OPEN) and page 1's scanner takes over. Driven only by shared/timeJump.ts journeyPlan, the same clock as the server and the big screen.
import { journeyPlan, NO_GATE, type Gate } from '../../../shared/timeJump.ts';
import { C } from './stage.ts';
import type { HandView } from './types.ts';

type Journey = NonNullable<HandView['journey']>;
const BLADES = 8;

/** The journey as the bar's segments: [label, from, to] in journey seconds. */
export function journeySegments(dwells: readonly (number | null)[], holds: readonly (number | null)[] = [], gate: Gate = NO_GATE) {
  const plan = journeyPlan(dwells, holds, gate), marks = ['①', '②', '③', '④'];
  return [['到着', 0, plan.start] as const, ...plan.stops.map((s, i) => [marks[i], i ? plan.stops[i - 1].leave : plan.start, s.leave] as const),
    ['結び', plan.back, plan.end] as const].map(([label, from, to]) => ({ label, from, to }));
}

export class JourneyLock {
  /** The lock drawing, centred on a point of the page (stage px). */
  readonly ring: HTMLElement;
  /** Progress bar and remaining time (placed by the page under its copy). */
  readonly bar: HTMLElement;
  private segs: HTMLElement[] = [];
  private left: HTMLElement;
  private word: SVGTextElement;
  private key = '';

  constructor(cx: number, cy: number, size: number) {
    this.ring = document.createElement('div');
    this.ring.className = 'jl-ring';
    Object.assign(this.ring.style, { left: `${cx - size / 2}px`, top: `${cy - size / 2}px`, width: `${size}px`, height: `${size}px` });
    const blade = (i: number) => `<g transform="rotate(${i * 360 / BLADES})"><path class="jl-blade" d="M0 -62 L40 -140 L86 -110 Z" fill="#182022" stroke="${C.amber}" stroke-opacity=".6"/></g>`;
    this.ring.innerHTML = `<svg viewBox="-200 -200 400 400"><g fill="none">
        <circle r="186" stroke="${C.amber}" stroke-opacity=".3" stroke-dasharray="2 9" stroke-width="10"/>
        <circle r="150" stroke="${C.mute}" stroke-opacity=".5"/><circle class="jl-spin" r="120" stroke="${C.teal}" stroke-opacity=".4" stroke-dasharray="4 6"/></g>
      ${Array.from({ length: BLADES }, (_, i) => blade(i)).join('')}
      <circle r="58" fill="${C.ink}" stroke="${C.amber}"/><path class="jl-shackle" d="M-18 -4v-14a18 18 0 0 1 36 0v14" fill="none" stroke="${C.amber}" stroke-width="4"/>
      <rect x="-26" y="-6" width="52" height="40" rx="4" fill="${C.amber}"/><text class="jl-word" y="96" text-anchor="middle">LOCK</text></svg>`;
    this.word = this.ring.querySelector('text')!;
    this.bar = document.createElement('div');
    this.bar.className = 'jl-bar';
    this.bar.innerHTML = '<div class="jl-track"></div><div class="jl-lab"></div><div class="jl-left"></div>';
    this.left = this.bar.querySelector('.jl-left')!;
  }

  /** Lay out the bar for this journey's stays (they change as 次へ decides them and the guest's turns hold them). */
  private build(dwells: readonly (number | null)[], holds: readonly (number | null)[], gate: Gate) {
    const segs = journeySegments(dwells, holds, gate), track = this.bar.querySelector('.jl-track')!, lab = this.bar.querySelector('.jl-lab')!;
    track.innerHTML = segs.map(s => `<div class="jl-seg" style="flex:${(s.to - s.from).toFixed(2)}"><i></i></div>`).join('');
    lab.innerHTML = segs.map(s => `<span style="flex:${(s.to - s.from).toFixed(2)}">${s.label}</span>`).join('');
    this.segs = Array.from(track.querySelectorAll<HTMLElement>('.jl-seg i'));
  }

  /** Progress of `journey` at `now` (performance.now()); undefined: the journey is over, the bar shows full. */
  step(journey: Journey | undefined, now: number) {
    const dwells = journey?.dwells ?? [], holds = journey?.holds ?? [], gate = journey?.gate ?? NO_GATE;
    const key = `${dwells.join(',')}|${holds.join(',')}|${gate.release},${gate.hold}`;
    if (key !== this.key || !this.segs.length) { this.key = key; this.build(dwells, holds, gate); }
    const t = journey ? (now - journey.t0) / 1000 : Infinity, segs = journeySegments(dwells, holds, gate), end = segs[segs.length - 1].to;
    segs.forEach((s, i) => { this.segs[i].style.transform = `scaleX(${Math.max(0, Math.min(1, (t - s.from) / (s.to - s.from))).toFixed(4)})`; });
    this.left.textContent = t < end ? `JOURNEY ・ 残り ${Math.max(0, Math.ceil(end - t))} 秒` : 'JOURNEY END';
  }

  /** Shut (a journey runs) or open (blades swing out). */
  set open(on: boolean) {
    this.ring.classList.toggle('is-open', on);
    this.word.textContent = on ? 'OPEN' : 'LOCK';
  }
}
