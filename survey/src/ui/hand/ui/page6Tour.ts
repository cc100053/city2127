// 住民の窓, time-jump tour (pivot P2, mock ② approved by rex 2026-12-05): while the big screen shows one of the guest's four buildings,
// the iPad shows its hologram card, the building's short name and one plain line (TOUR_PAD, rex 2026-12-16: the big screen keeps the
// full title and effect line, the iPad is what a presenter glances at; an option without one falls back to those). 次へ is locked for the shortest
// stay (4 s) and counts down to the longest (8 s), when the server moves on by itself; an open palm held left or right of centre
// turns the camera round the building, a grab on 次へ flies on. Touch: hold ◀ / ▶, tap 次へ.
// A building with a hologram (shared/hologram.ts) stands there instead of the card and the ◀ ▶ row: after the first seconds a ring of light
// leaves its foot once, a hint line appears and a drag turns it, the big screen's camera with it. The open palm sets the angle by its place
// (rex 2026-12-11: the middle is the front, near the edges the building's own limits; `holo.palm` 0 brings back the earlier slow turn while
// held off-centre). An arc under the form shows the angle, the front and the building's own limits, its end amber while the turn is at one.
// While a finger is on it, for a second after, and until the hand moves away or goes, the palm does nothing. No WebGL2 or no form: the card and ◀ ▶.
// Locked (flying to it, and its first `holo.unlock` seconds; rex 2026-12-11): a lock stands on the form, its ring filling until the form can
// turn, then it opens and fades as the ring of light leaves the foot; a touch while locked nudges it.
import { DWELL_MAX_S, DWELL_MIN_S } from '../../../shared/timeJump.ts';
import { clampTurn, hasHologram, NO_TURN, palmYaw, turnRange, unlockAt, type Turn } from '../../../shared/hologram.ts';
import { tuned } from '../../../shared/showTuning.ts';
import { TOUR_COPY } from '../../../shared/tourCopy.ts';
import { TOUR_PAD } from '../../../shared/tourPad.ts';
import { tourTitle } from '../../../shared/tourTitles.ts';
import { nearestBox } from '../handTargets.ts';
import { BLUEPRINTS, cardArt } from './cardArt.ts';
import { HoloView, loadForm } from './holoView.ts';
import { H, W, type Stage, type StageFrame } from './stage.ts';
import type { HandView } from './types.ts';
import { answerNote, round2, sfx } from '../handSound.ts';
import type { Point } from '../handPointer.ts';

export type TourActions = { tourNext(): void; tourOrbit(direction: -1 | 0 | 1): void; tourTurn(stop: number, turn: Turn): void;
  /** The ending's gate (page7Ending.ts): the grab sends the wave back; the palm moves the city, −1…1. */
  tourRelease(): void; tourPan(x: number): void;
  /** The gate's grip: the hand closed (`true`, repeated) or opened. */
  tourGrip(on: boolean): void };

export const NUMBERS = ['①', '②', '③', '④'];
/** Palm further than this from the centre (fraction of half the stage width) turns the camera. */
const ORBIT_DEAD = 0.3;
/** The palm waits this long after a finger (ms); the angle is repeated this often, so the big screen knows the iPad is there (ms). */
export const DRAG_WINS_MS = 1000; const REPEAT_MS = 1000, PULSE_MS = 1100;
/** The angle eases to the palm's place over about this (ms), so a hand's first frame or a jitter never jumps the big screen. */
const PALM_EASE_MS = 160;
/** After a drag the palm waits until the hand has moved this far (stage px) or gone: the finger's own hand hovering there must not undo the drag. */
export const PALM_MOVE = 120;
/** The lock on a form that cannot turn yet: a padlock in a ring that fills over the wait (circumference of r 29). */
const LOCK_RING = 182.2;
const LOCK = `<div class="tr-lock"><svg viewBox="0 0 64 64"><circle class="tr-lockb" cx="32" cy="32" r="29"/><circle class="tr-lockc" cx="32" cy="32" r="29" transform="rotate(-90 32 32)"/>
  <path class="tr-shackle" d="M24 29v-6a8 8 0 0 1 16 0v6"/><rect x="20" y="29" width="24" height="17" rx="3"/><path class="tr-key" d="M32 35v5"/></svg></div>`;
/** The angle arc under the hologram: its whole width is ±MOST_DEG (the most any building turns), so every building's limits sit where they are. */
const MOST_DEG = 35;
/** Degrees of turn between the hologram's detent clicks (round 2 sound). */
const TURN_DETENT = 5;
/** A point on the angle arc (viewBox 1000 × 130) for `yaw`: the dot goes the way the hand and the finger go (yaw falls to the right). */
function trackPoint(yaw: number) {
  const u = Math.min(1, Math.max(0, (1 - yaw / MOST_DEG) / 2)), a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u;
  return [a * 90 + b * 500 + c * 910, a * 24 + b * 96 + c * 24];
}
const trackPath = (from: number, to: number) => Array.from({ length: 25 }, (_, i) => trackPoint(from + (to - from) * i / 24))
  .map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
/** The arc for one building: the whole ±35° faint, its own turn bright, a cap at each limit, a tick at the front, and the dot. */
function trackHtml(id: string) {
  const [low, high] = turnRange(id), [fx, fy] = trackPoint(0), cap = (yaw: number, side: string) => { const [x, y] = trackPoint(yaw); return `<path class="tr-cap tr-cap-${side}" d="M${x.toFixed(1)} ${(y - 16).toFixed(1)}V${(y + 16).toFixed(1)}"/>`; };
  return `<svg class="tr-track" viewBox="0 0 1000 130"><path class="tr-all" d="${trackPath(MOST_DEG, -MOST_DEG)}"/><path class="tr-own" d="${trackPath(high, low)}"/>
    ${cap(high, 'l')}${cap(low, 'r')}<path class="tr-front" d="M${fx} ${fy - 22}V${fy + 8}"/><text x="${fx}" y="${fy + 30}">正面</text><circle class="tr-dot" r="13" cx="${fx}" cy="${fy}"/></svg>`;
}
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
  private detentAt = 0;
  private wasOpen = false;
  private held: -1 | 0 | 1 = 0;
  private holo?: HoloView;
  /** The stop whose hologram was last rebuilt after a failure. */
  private holoRetry = '';
  /** The building on this page as a hologram ('' = the card). */
  private form = '';
  private switched = false;
  private angle: Turn = NO_TURN;
  private touched = false;
  private sentAt = 0;
  private drag?: { id: number; x: number; y: number; from?: Turn };
  private dragEnd = -Infinity;
  /** The angle the palm's place asks for, while the turn eases to it. */
  private palmTo?: number;
  /** After a drag: null until the next frame with a hand, then that hand's place; the palm waits while it stays near (PALM_MOVE). */
  private quiet?: Point | null;
  private track?: { dot: SVGCircleElement; low: number; high: number; at: string; ring: SVGCircleElement; fill: string };

  constructor(private stage: Stage, private actions: TourActions) {
    this.root.className = 'p2 hx-tour';
    this.root.addEventListener('pointerdown', event => {
      if (!this.form || this.drag || !(event.target as HTMLElement).closest('.tr-holo')) return;
      if (!this.unlocked) this.root.querySelector('.tr-lock')?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' },
        { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 320, easing: 'ease-out' });
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.palmTo = undefined; this.quiet = null;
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
  unmount() { this.turn(0); this.root.remove(); this.root.replaceChildren(); this.next = undefined; this.form = ''; this.drag = undefined; this.track = undefined; }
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
      const copy = TOUR_COPY[tour.questionId + tour.optionId], pad = TOUR_PAD[tour.questionId + tour.optionId], last = tour.index + 1 >= tour.total;
      this.turn(0); this.angle = NO_TURN; this.touched = false; this.drag = undefined; this.palmTo = undefined; this.quiet = undefined; this.track = undefined;
      this.root.classList.remove('is-turnable', 'is-edge-l', 'is-edge-r');
      this.switched = hasHologram(tour.questionId + tour.optionId);
      this.form = this.hologram(tour.questionId + tour.optionId);
      this.root.innerHTML = `${this.form ? `<div class="tr-holo">${trackHtml(this.form)}${LOCK}</div>` : `<div class="tr-card">${holoCardHtml(tour.questionId, tour.optionId, tour.index, copy?.place ?? '')}</div>`}
        <p class="tr-fly">FLYING ▸ 次の建物へ</p>
        <div class="tr-text"><p class="p2-eyebrow">${tour.index + 1} / ${tour.total} ・ 2127年の台場${copy ? ` ・ ${esc(copy.place)}` : ''}</p>
          <h1 class="tr-h">${esc(pad?.name ?? tourTitle(tour.questionId, tour.optionId, tour.label))}</h1>${pad || copy ? `<p class="tr-effect">${esc(pad?.line ?? copy!.effect)}</p>` : ''}
          <p class="tr-sub">上の画面で、あなたの選んだ暮らしをご覧ください。</p></div>
        ${this.form ? `<p class="tr-hint">${this.stage.touchOnly ? "指で左右になぞって回せます" : "手のひらを左右に動かすか、指でなぞって回せます"}</p>` : `<div class="tr-orbit"><span class="hx-ol" data-act="orbit-l">◀</span><span class="tr-om">${this.stage.touchOnly ? '左右の矢印を押すと、建物のまわりを回ります' : '手のひらを左右に動かすと、建物のまわりを回ります'}</span><span class="hx-or" data-act="orbit-r">▶</span></div>`}
        <div class="tr-next is-locked" data-act="next"><span class="tr-nt">${last ? '結びへ' : '次へ'}</span><small></small><i class="tr-stay"></i>
          <i class="p2-brk tl"></i><i class="p2-brk tr"></i><i class="p2-brk bl"></i><i class="p2-brk br"></i></div>`;
      if (this.form) {
        const holo = this.root.querySelector('.tr-holo')!, [low, high] = turnRange(this.form);
        holo.prepend(this.holo!.canvas);
        this.track = { dot: holo.querySelector<SVGCircleElement>('.tr-dot')!, low, high, at: '', ring: holo.querySelector<SVGCircleElement>('.tr-lockc')!, fill: '' };
      }
      this.next = this.root.querySelector<HTMLElement>('.tr-next')!;
      this.hint = this.next.querySelector('small')!; this.stay = this.next.querySelector<HTMLElement>('.tr-stay')!; this.hintText = '';
      this.root.querySelector('.tr-text')!.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    this.root.classList.toggle('is-flying', !tour.arrived);
  }

  /** `id` when its hologram can be drawn here, else ''. */
  private hologram(id: string) {
    if (!hasHologram(id)) return '';
    // A lost GPU context or one form that failed to load used to leave every later stop on the card until a reload: start a fresh view.
    // Once per stop, so a form that keeps failing shows its card instead of rebuilding every frame.
    if (this.holo?.failed) {
      if (this.holoRetry === id) return '';
      this.holoRetry = id; this.holo.dispose(); this.holo = undefined;
    }
    try { this.holo ??= new HoloView(); } catch (error) { console.warn('[hologram]', error); return ''; }
    void this.holo.show(id);
    return id;
  }
  /** The stop's answer note for the unlock (its pick order is not on this page: the middle octave). */
  private unlockNote() { const t = this.view?.tour; return t ? answerNote(t.questionId, t.optionId, 1) : undefined; }
  private get unlocked() { const tour = this.view?.tour; return !!tour?.arrived && this.stayed() >= unlockAt(tour.index); }
  private setAngle(to: Turn) {
    const was = this.angle, now = this.angle = clampTurn(this.form, to);
    if (now.yaw === was.yaw && now.pitch === was.pitch) return;
    this.touched = true;
    // A tick as it passes the front (Android only: Safari has no vibration).
    if (Math.sign(now.yaw) !== Math.sign(was.yaw) && was.yaw) navigator.vibrate?.(8);
    // A glass detent every TURN_DETENT° (round 2), brighter the faster the hand turns; a soft knock at either end.
    if (round2()) {
      const t = performance.now(), d = Math.floor(now.yaw / TURN_DETENT);
      if (d !== Math.floor(was.yaw / TURN_DETENT)) { sfx('turnTick', { step: Math.min(1, TURN_DETENT / Math.max(1, t - this.detentAt) * 12) }, 70); this.detentAt = t; }
      const [low, high] = turnRange(this.form);
      if ((now.yaw <= low && was.yaw > low) || (now.yaw >= high && was.yaw < high)) sfx('bound', {}, 400);
    }
    this.send();
  }
  private send() { this.sentAt = performance.now(); this.actions.tourTurn(this.view!.tour!.index, this.angle); }
  /** `nx`: the palm's place across the stage, −1…1, while it may steer (undefined: no palm, or over 次へ or the bottom row). */
  private holoFrame(f: StageFrame, nx: number | undefined) {
    if (this.holo!.failed) { this.form = ''; this.key = ''; if (this.view) this.update(this.view); return; }
    const tour = this.view!.tour!, since = (this.stayed() - unlockAt(tour.index)) * 1000, open = this.unlocked;
    if (this.quiet !== undefined && !this.drag) {
      if (!f.cursor) this.quiet = undefined;
      else if (this.quiet === null) this.quiet = f.cursor;
      else if (Math.hypot(f.cursor.x - this.quiet.x, f.cursor.y - this.quiet.y) > PALM_MOVE) this.quiet = undefined;
    }
    if (open && nx !== undefined && !this.drag && this.quiet === undefined && f.now - this.dragEnd > DRAG_WINS_MS) {
      if (tuned('holo.palm')) this.palmTo = palmYaw(this.form, nx);
      else if (Math.abs(nx) > ORBIT_DEAD) {
        const speed = Math.sign(nx) * Math.min(1, (Math.abs(nx) - ORBIT_DEAD) / (1 - ORBIT_DEAD) + .25);
        this.setAngle({ ...this.angle, yaw: this.angle.yaw - speed * tuned('holo.hand') * f.dt / 1000 });
      }
    }
    if (this.palmTo !== undefined && !this.drag) {
      const gap = this.palmTo - this.angle.yaw;
      this.setAngle({ ...this.angle, yaw: Math.abs(gap) < .05 ? this.palmTo : this.angle.yaw + gap * (1 - Math.exp(-f.dt / PALM_EASE_MS)) });
      if (this.angle.yaw === this.palmTo) this.palmTo = undefined;
    }
    if (open && !this.wasOpen && round2()) sfx('unlock', { note: this.unlockNote() });
    this.wasOpen = open;
    if (open && this.touched && performance.now() - this.sentAt > REPEAT_MS) this.send();
    this.paintTrack(open);
    this.paintLock(tour.arrived ? this.stayed() / Math.max(.1, unlockAt(tour.index)) : 0);
    this.holo!.draw(this.angle, { pulse: tour.arrived ? Math.max(0, since / PULSE_MS) : 0, scale: this.stage.scale });
  }
  /** The lock's ring, 0–1 of the wait (its look and its going come from `is-turnable`). */
  private paintLock(k: number) {
    const track = this.track;
    if (!track) return;
    const fill = (LOCK_RING * (1 - Math.min(1, Math.max(0, k)))).toFixed(1);
    if (fill !== track.fill) { track.fill = fill; track.ring.style.strokeDashoffset = fill; }
  }
  /** The dot on the arc; an end turns amber while the turn is at that limit, and the hint and arc show once the form can turn. */
  private paintTrack(open: boolean) {
    const track = this.track;
    if (!track) return;
    const { yaw } = this.angle, edge = yaw <= track.low + .3 && track.low < 0 ? 'r' : yaw >= track.high - .3 && track.high > 0 ? 'l' : '';
    const at = `${yaw.toFixed(2)}|${edge}|${open}`;
    if (at === track.at) return;
    track.at = at;
    const [x, y] = trackPoint(yaw);
    track.dot.setAttribute('cx', x.toFixed(1)); track.dot.setAttribute('cy', y.toFixed(1));
    this.root.classList.toggle('is-turnable', open);
    this.root.classList.toggle('is-edge-l', edge === 'l'); this.root.classList.toggle('is-edge-r', edge === 'r');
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
    const nx = cursor ? (cursor.x / W - 0.5) * 2 : 0, steer = !!(arrived && cursor && !f.grabClosed && !over && cursor.y < H - 200);
    if (this.form) this.holoFrame(f, steer ? nx : undefined);
    else this.turn(steer && Math.abs(nx) > ORBIT_DEAD ? (nx < 0 ? -1 : 1) : 0);
  }

  /** 次へ: locked look and countdown for the shortest stay, then the time left before the stop moves on by itself. */
  private paintNext(arrived: boolean, open: boolean, t: number) {
    if (!this.next || !this.hint || !this.stay) return;
    this.next.classList.toggle('is-locked', !open);
    // The stop's stay as things stand: the longest, or longer while the guest's turns hold it (shared/timeJump.ts HOLD_S).
    const tour = this.view?.tour, stay = tour ? Math.max(DWELL_MIN_S, (tour.leaveAt - tour.arriveAt) / 1000) : DWELL_MAX_S;
    const text = !arrived ? '移動中…' : !open ? `もう少しご覧ください ・ ${Math.max(1, Math.ceil(DWELL_MIN_S - t))}`
      : `${this.stage.touchOnly ? "タッチで次へ" : "にぎると次へ"} ・ ${Math.max(0, Math.ceil(stay - t))} 秒で自動`;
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
