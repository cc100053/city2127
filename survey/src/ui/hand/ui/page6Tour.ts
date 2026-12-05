// 住民の窓, time-jump tour (pivot P2, mock ② approved by rex 2026-12-05): while the big screen shows one of the guest's four buildings,
// the iPad shows its hologram card, the guest's own option and the effect line of its result caption. 次へ is locked for the shortest
// stay (4 s) and counts down to the longest (10 s), when the server moves on by itself; an open palm held left or right of centre
// turns the camera round the building, a pinch on 次へ flies on. Touch: hold ◀ / ▶, tap 次へ.
import { DWELL_MAX_S, DWELL_MIN_S } from '../../../shared/timeJump.ts';
import { TOUR_COPY } from '../../../shared/tourCopy.ts';
import { nearestBox } from '../handTargets.ts';
import { BLUEPRINTS, cardArt } from './cardArt.ts';
import { H, W, type Stage, type StageFrame } from './stage.ts';
import type { HandView } from './types.ts';

export type TourActions = { tourNext(): void; tourOrbit(direction: -1 | 0 | 1): void };

export const NUMBERS = ['①', '②', '③', '④'];
/** Palm further than this from the centre (fraction of half the stage width) turns the camera. */
const ORBIT_DEAD = 0.3;
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

/** The hologram card of one answer (tour page and 結び): owner art with its wireframe, else a blueprint drawing. */
export function holoCardHtml(questionId: string, optionId: string, index: number, caption: string) {
  const art = cardArt(questionId, optionId);
  const body = art ? `<div class="tr-art" style="background-image:url(${art.pic})"></div><div class="tr-art tr-wire" style="background-image:url(${art.wire})"></div>`
    : `<svg class="tr-bp" viewBox="0 0 200 200">${BLUEPRINTS[Math.max(0, optionId.charCodeAt(0) - 65) % 3]}</svg>`;
  return `<div class="tr-tag"><span>${esc(questionId)}-${esc(optionId)}</span><span>${art ? 'BUILD OK' : '構想中'}</span></div>${body}
    <div class="tr-scan"></div><div class="tr-lines"></div><div class="tr-num">${NUMBERS[index] ?? ''}</div><div class="tr-cap">${esc(caption)}</div>
    <i class="tr-brk tl"></i><i class="tr-brk tr"></i><i class="tr-brk bl"></i><i class="tr-brk br"></i>`;
}

export class TourPage {
  readonly name = 'tour';
  private root = document.createElement('div');
  private view?: HandView;
  private key = '';
  private next?: HTMLElement;
  private hint?: HTMLElement;
  private stay?: HTMLElement;
  private hintText = '';
  private hover = false;
  private direction: -1 | 0 | 1 = 0;
  private held: -1 | 0 | 1 = 0;

  constructor(private stage: Stage, private actions: TourActions) { this.root.className = 'p2 hx-tour'; }

  mount() { this.stage.page.append(this.root); this.stage.root.dataset.page = 'tour'; this.key = ''; }
  unmount() { this.turn(0); this.root.remove(); this.root.replaceChildren(); this.next = undefined; }
  debug() { return { key: this.key, direction: this.direction, hover: this.hover, stay: +this.stayed().toFixed(1) }; }

  /** Seconds the camera has been on this stop (negative while flying to it). */
  private stayed() { const tour = this.view?.tour; return tour ? (performance.now() - tour.arriveAt) / 1000 : 0; }

  update(view: HandView) {
    this.view = view;
    const tour = view.tour;
    this.stage.setDots(view.slots.map(s => ({ id: s.id, letter: s.chosen })), -1);
    if (view.result) this.stage.hudLabel.textContent = `暮らしの声 #${view.result.ordinal}`;
    const key = tour ? `${tour.index}:${tour.arrived}` : '';
    if (!tour || key === this.key) return;
    const fresh = !this.key.startsWith(`${tour.index}:`);
    this.key = key;
    if (fresh) {
      const copy = TOUR_COPY[tour.questionId + tour.optionId], last = tour.index + 1 >= tour.total;
      this.root.innerHTML = `<div class="tr-card">${holoCardHtml(tour.questionId, tour.optionId, tour.index, copy?.place ?? '')}</div>
        <p class="tr-fly">FLYING ▸ 次の建物へ</p>
        <div class="tr-text"><p class="p2-eyebrow">${NUMBERS[tour.index] ?? ''}／${tour.total} ・ 2127年の台場${copy ? ` ・ ${esc(copy.place)}` : ''}</p>
          <h1 class="tr-h">${esc(tour.label)}</h1>${copy ? `<p class="tr-effect">${esc(copy.effect)}</p>` : ''}
          <p class="tr-sub">上の画面で、あなたの選んだ暮らしをご覧ください。</p></div>
        <div class="tr-orbit"><span class="hx-ol" data-act="orbit-l">◀</span><span class="tr-om">手のひらを左右に動かすと、建物のまわりを回ります</span><span class="hx-or" data-act="orbit-r">▶</span></div>
        <div class="tr-next is-locked" data-act="next"><span class="tr-nt">${last ? '結びへ' : '次へ'}</span><small></small><i class="tr-stay"></i>
          <i class="p2-brk tl"></i><i class="p2-brk tr"></i><i class="p2-brk bl"></i><i class="p2-brk br"></i></div>`;
      this.next = this.root.querySelector<HTMLElement>('.tr-next')!;
      this.hint = this.next.querySelector('small')!; this.stay = this.next.querySelector<HTMLElement>('.tr-stay')!; this.hintText = '';
      this.root.querySelector('.tr-text')!.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    this.root.classList.toggle('is-flying', !tour.arrived);
  }

  /** 次へ is locked until the shortest stay has passed (the server would hold the stop that long anyway). */
  private get open() { return !!this.view?.tour?.arrived && this.stayed() >= DWELL_MIN_S; }

  tap(el: HTMLElement) {
    const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'next' && this.open) this.actions.tourNext();
    else if (act === 'orbit-l' || act === 'orbit-r') { this.held = act === 'orbit-l' ? -1 : 1; this.turn(this.held); }
  }
  release() { if (this.held) { this.held = 0; this.turn(0); } }

  frame(f: StageFrame) {
    const arrived = !!this.view?.tour?.arrived, open = this.open, cursor = f.cursor, t = this.stayed();
    this.paintNext(arrived, open, t);
    const over = !!(cursor && this.next && open && nearestBox(cursor, [this.stage.rect(this.next)], 40) === 0);
    if (over !== this.hover) { this.hover = over; this.next?.classList.toggle('is-hover', over); }
    if (f.pinch && over) this.actions.tourNext();
    this.stage.setCursor(cursor, f.pinchClosed ? 'pinch' : over ? 'over' : '');
    if (this.held) return;
    const nx = cursor ? (cursor.x / W - 0.5) * 2 : 0;
    const dir = arrived && cursor && !over && cursor.y < H - 200 && Math.abs(nx) > ORBIT_DEAD ? (nx < 0 ? -1 : 1) : 0;
    this.turn(dir);
  }

  /** 次へ: locked look and countdown for the shortest stay, then the time left before the stop moves on by itself. */
  private paintNext(arrived: boolean, open: boolean, t: number) {
    if (!this.next || !this.hint || !this.stay) return;
    this.next.classList.toggle('is-locked', !open);
    const text = !arrived ? '移動中…' : !open ? `もう少しご覧ください ・ ${Math.max(1, Math.ceil(DWELL_MIN_S - t))}`
      : `つまむと次へ ・ ${Math.max(0, Math.ceil(DWELL_MAX_S - t))} 秒で自動`;
    if (text !== this.hintText) { this.hintText = text; this.hint.textContent = text; }
    this.stay.style.transform = `scaleX(${arrived ? Math.min(1, Math.max(0, t / DWELL_MAX_S)).toFixed(4) : 0})`;
  }

  private turn(direction: -1 | 0 | 1) {
    if (direction === this.direction) return;
    this.direction = direction;
    this.root.querySelector('.hx-ol')?.classList.toggle('is-on', direction < 0);
    this.root.querySelector('.hx-or')?.classList.toggle('is-on', direction > 0);
    this.root.querySelector('.tr-card')?.classList.toggle('is-turn-l', direction < 0);
    this.root.querySelector('.tr-card')?.classList.toggle('is-turn-r', direction > 0);
    this.actions.tourOrbit(direction);
  }
}
