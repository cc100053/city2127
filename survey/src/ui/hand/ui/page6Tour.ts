// 住民の窓, time-jump tour (pivot P2, mock ② approved by rex 2026-12-05): while the big screen shows one of the guest's four buildings,
// the iPad shows its hologram card, the guest's own option and the effect line of its result caption. 次へ is locked for the shortest
// stay (4 s) and counts down to the longest (8 s), when the server moves on by itself; an open palm held left or right of centre
// turns the camera round the building, a grab on 次へ flies on. Touch: hold ◀ / ▶, tap 次へ.
// A building with a hologram (shared/hologram.ts) stands there instead of the card and the ◀ ▶ row: after the first seconds a ring of light
// leaves its foot once and a drag turns it, the big screen's camera with it; an open palm turns it slowly the same way. While a finger is on it, and
// for a second after, the palm does nothing. No WebGL2 or no form: the card and ◀ ▶.
import { DWELL_MAX_S, DWELL_MIN_S } from '../../../shared/timeJump.ts';
import { clampTurn, hasHologram, NO_TURN, unlockAt, type Turn } from '../../../shared/hologram.ts';
import { tuned } from '../../../shared/showTuning.ts';
import { TOUR_COPY } from '../../../shared/tourCopy.ts';
import { tourTitle } from '../../../shared/tourTitles.ts';
import { nearestBox } from '../handTargets.ts';
import { BLUEPRINTS, cardArt } from './cardArt.ts';
import { HoloView, loadForm } from './holoView.ts';
import { H, W, type Stage, type StageFrame } from './stage.ts';
import type { HandView } from './types.ts';
import { sfx } from '../handSound.ts';

export type TourActions = { tourNext(): void; tourOrbit(direction: -1 | 0 | 1): void; tourTurn(stop: number, turn: Turn): void;
  /** The ending's gate (page7Ending.ts): the grab sends the wave back; the palm moves the city, −1…1. */
  tourRelease(): void; tourPan(x: number): void };

export const NUMBERS = ['①', '②', '③', '④'];
/** Palm further than this from the centre (fraction of half the stage width) turns the camera. */
const ORBIT_DEAD = 0.3;
/** The palm waits this long after a finger (ms); the angle is repeated this often, so the big screen knows the iPad is there (ms). */
const DRAG_WINS_MS = 1000, REPEAT_MS = 1000, PULSE_MS = 1100;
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
  private holo?: HoloView;
  /** The building on this page as a hologram ('' = the card). */
  private form = '';
  private switched = false;
  private angle: Turn = NO_TURN;
  private touched = false;
  private sentAt = 0;
  private drag?: { id: number; x: number; y: number; from?: Turn };
  private dragEnd = -Infinity;

  constructor(private stage: Stage, private actions: TourActions) {
    this.root.className = 'p2 hx-tour';
    this.root.addEventListener('pointerdown', event => {
      if (!this.form || this.drag || !(event.target as HTMLElement).closest('.tr-holo')) return;
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.root.setPointerCapture(event.pointerId);
    });
    this.root.addEventListener('pointermove', event => {
      const drag = this.drag;
      if (!drag || event.pointerId !== drag.id) return;
      // Held before it unlocks: the turn counts from where the finger is then.
      if (!drag.from) { drag.x = event.clientX; drag.y = event.clientY; if (this.unlocked) drag.from = this.angle; return; }
      const k = tuned('holo.drag') / this.stage.scale;
      // The near side goes with the finger: the camera the other way round, and up as the top tips towards the guest.
      this.setAngle({ yaw: drag.from.yaw - (event.clientX - drag.x) * k, pitch: drag.from.pitch + (event.clientY - drag.y) * k });
    });
    for (const type of ['pointerup', 'pointercancel'] as const) this.root.addEventListener(type, event => { if (event.pointerId === this.drag?.id) { this.drag = undefined; this.dragEnd = performance.now(); } });
  }

  mount() { this.stage.page.append(this.root); this.stage.root.dataset.page = 'tour'; this.key = ''; }
  unmount() { this.turn(0); this.root.remove(); this.root.replaceChildren(); this.next = undefined; this.form = ''; this.drag = undefined; }
  debug() { return { key: this.key, ...this.form ? { form: this.form, yaw: +this.angle.yaw.toFixed(2), pitch: +this.angle.pitch.toFixed(2), unlocked: this.unlocked } : {}, direction: this.direction, hover: this.hover, stay: +this.stayed().toFixed(1) }; }

  /** Seconds the camera has been on this stop (negative while flying to it). */
  private stayed() { const tour = this.view?.tour; return tour ? (performance.now() - tour.arriveAt) / 1000 : 0; }

  update(view: HandView) {
    this.view = view;
    const tour = view.tour;
    this.stage.setDots(view.slots.map(s => ({ id: s.id, letter: s.chosen })), -1);
    if (view.result) this.stage.hudLabel.textContent = `暮らしの声 #${view.result.ordinal}`;
    // The guest's own four, while the camera flies to the first.
    for (const { id, chosen } of view.slots) if (chosen && hasHologram(id + chosen)) loadForm(id + chosen).catch(() => { /* the card */ });
    const key = tour ? `${tour.index}:${tour.arrived}` : '';
    // The staff console switched the hologram mid-stop: the page is drawn again with or without it.
    if (tour && this.key && hasHologram(tour.questionId + tour.optionId) !== this.switched) this.key = '';
    if (!tour || key === this.key) return;
    const fresh = !this.key.startsWith(`${tour.index}:`);
    this.key = key;
    if (fresh) {
      const copy = TOUR_COPY[tour.questionId + tour.optionId], last = tour.index + 1 >= tour.total;
      this.turn(0); this.angle = NO_TURN; this.touched = false; this.drag = undefined;
      this.switched = hasHologram(tour.questionId + tour.optionId);
      this.form = this.hologram(tour.questionId + tour.optionId);
      this.root.innerHTML = `${this.form ? '<div class="tr-holo"></div>' : `<div class="tr-card">${holoCardHtml(tour.questionId, tour.optionId, tour.index, copy?.place ?? '')}</div>`}
        <p class="tr-fly">FLYING ▸ 次の建物へ</p>
        <div class="tr-text"><p class="p2-eyebrow">${NUMBERS[tour.index] ?? ''}／${tour.total} ・ 2127年の台場${copy ? ` ・ ${esc(copy.place)}` : ''}</p>
          <h1 class="tr-h">${esc(tourTitle(tour.questionId, tour.optionId, tour.label))}</h1>${copy ? `<p class="tr-effect">${esc(copy.effect)}</p>` : ''}
          <p class="tr-sub">上の画面で、あなたの選んだ暮らしをご覧ください。</p></div>
        ${this.form ? '' : `<div class="tr-orbit"><span class="hx-ol" data-act="orbit-l">◀</span><span class="tr-om">手のひらを左右に動かすと、建物のまわりを回ります</span><span class="hx-or" data-act="orbit-r">▶</span></div>`}
        <div class="tr-next is-locked" data-act="next"><span class="tr-nt">${last ? '結びへ' : '次へ'}</span><small></small><i class="tr-stay"></i>
          <i class="p2-brk tl"></i><i class="p2-brk tr"></i><i class="p2-brk bl"></i><i class="p2-brk br"></i></div>`;
      if (this.form) this.root.querySelector('.tr-holo')!.append(this.holo!.canvas);
      this.next = this.root.querySelector<HTMLElement>('.tr-next')!;
      this.hint = this.next.querySelector('small')!; this.stay = this.next.querySelector<HTMLElement>('.tr-stay')!; this.hintText = '';
      this.root.querySelector('.tr-text')!.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    this.root.classList.toggle('is-flying', !tour.arrived);
  }

  /** `id` when its hologram can be drawn here, else ''. */
  private hologram(id: string) {
    if (!hasHologram(id) || this.holo?.failed) return '';
    try { this.holo ??= new HoloView(); } catch (error) { console.warn('[hologram]', error); return ''; }
    void this.holo.show(id);
    return id;
  }
  private get unlocked() { const tour = this.view?.tour; return !!tour?.arrived && this.stayed() >= unlockAt(tour.index); }
  private setAngle(to: Turn) {
    const was = this.angle, now = this.angle = clampTurn(this.form, to);
    if (now.yaw === was.yaw && now.pitch === was.pitch) return;
    this.touched = true;
    // A tick as it passes the front (Android only: Safari has no vibration).
    if (Math.sign(now.yaw) !== Math.sign(was.yaw) && was.yaw) navigator.vibrate?.(8);
    this.send();
  }
  private send() { this.sentAt = performance.now(); this.actions.tourTurn(this.view!.tour!.index, this.angle); }
  private holoFrame(f: StageFrame, palm: number) {
    if (this.holo!.failed) { this.form = ''; this.key = ''; if (this.view) this.update(this.view); return; }
    const tour = this.view!.tour!, since = (this.stayed() - unlockAt(tour.index)) * 1000, open = this.unlocked;
    if (open && palm && !this.drag && f.now - this.dragEnd > DRAG_WINS_MS) this.setAngle({ ...this.angle, yaw: this.angle.yaw - palm * tuned('holo.hand') * f.dt / 1000 });
    if (open && this.touched && performance.now() - this.sentAt > REPEAT_MS) this.send();
    this.holo!.draw(this.angle, { pulse: tour.arrived ? Math.max(0, since / PULSE_MS) : 0, scale: this.stage.scale });
  }

  /** 次へ is locked until the shortest stay has passed (the server would hold the stop that long anyway). */
  private get open() { return !!this.view?.tour?.arrived && this.stayed() >= DWELL_MIN_S; }

  tap(el: HTMLElement) {
    const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'next' && this.open) this.goNext();
    else if (act === 'orbit-l' || act === 'orbit-r') { this.held = act === 'orbit-l' ? -1 : 1; this.turn(this.held); }
  }
  release() { if (this.held) { this.held = 0; this.turn(0); } }
  private goNext() { sfx('tourNext', {}, 600); this.actions.tourNext(); }

  frame(f: StageFrame) {
    const arrived = !!this.view?.tour?.arrived, open = this.open, cursor = f.cursor, t = this.stayed();
    this.paintNext(arrived, open, t);
    const over = !!(cursor && this.next && open && nearestBox(cursor, [this.stage.rect(this.next)], 40) === 0);
    if (over !== this.hover) { this.hover = over; this.next?.classList.toggle('is-hover', over); if (over) sfx('hover', {}, 90); }
    if (f.grab && over) this.goNext();
    this.stage.setCursor(cursor, f.grabClosed ? 'grab' : over ? 'over' : '');
    if (this.held) return;
    const nx = cursor ? (cursor.x / W - 0.5) * 2 : 0;
    const dir = arrived && cursor && !f.grabClosed && !over && cursor.y < H - 200 && Math.abs(nx) > ORBIT_DEAD ? (nx < 0 ? -1 : 1) : 0;
    if (this.form) this.holoFrame(f, dir && dir * Math.min(1, (Math.abs(nx) - ORBIT_DEAD) / (1 - ORBIT_DEAD) + .25));
    else this.turn(dir);
  }

  /** 次へ: locked look and countdown for the shortest stay, then the time left before the stop moves on by itself. */
  private paintNext(arrived: boolean, open: boolean, t: number) {
    if (!this.next || !this.hint || !this.stay) return;
    this.next.classList.toggle('is-locked', !open);
    // The stop's stay as things stand: the longest, or longer while the guest's turns hold it (shared/timeJump.ts HOLD_S).
    const tour = this.view?.tour, stay = tour ? Math.max(DWELL_MIN_S, (tour.leaveAt - tour.arriveAt) / 1000) : DWELL_MAX_S;
    const text = !arrived ? '移動中…' : !open ? `もう少しご覧ください ・ ${Math.max(1, Math.ceil(DWELL_MIN_S - t))}`
      : `にぎると次へ ・ ${Math.max(0, Math.ceil(stay - t))} 秒で自動`;
    if (text !== this.hintText) { this.hintText = text; this.hint.textContent = text; }
    this.stay.style.transform = `scaleX(${arrived ? Math.min(1, Math.max(0, t / stay)).toFixed(4) : 0})`;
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
