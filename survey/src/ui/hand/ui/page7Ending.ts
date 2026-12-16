// 住民の窓, time-jump 結び (pivot P2, mock ③ approved by rex 2026-12-05): while the big screen plays the ending (時の波、還る), the guest's four
// answers land as hologram cards in tour order (①–④ as the big screen visited them), each with the share of residents who chose the same
// (shown from the start, rex 2026-12-11; the card under the hand lights up). Above them the resident portrait, one phrase from the guest's
// most distinctive answer, and under them one closing line on the other buildings' majority vote (rex 2026-12-15). With no hand movement
// for OFFER_MS (10 s, rex 2026-12-11; 20 s touch only) the page dissolves into page 1, where the lock follows the rest of this journey
// (journeyLock.ts) until the big screen is back on 2027.
// Before the cards, the gate (rex 2026-12-10, shared/timeJump.ts): the big screen holds 2127 on hero while the guest's open palm moves
// the city left and right; closing the hand (or the touch button) sends the wave back, and only then do the cards land. No countdown
// (rex 2026-12-11): seeing no hand for GATE_NO_HAND_S after the gate opens, the page releases it itself; while it sees one (or a finger
// drags) it pings the server every GATE_PING_S so the gate holds; otherwise the server lets it go GATE_S after the last sign of the guest.
// A finger dragged across the gate moves the city the same way as the palm (rex 2026-12-11), and the dot on the arc stays where the city is.
// The grab is a hold (rex 2026-12-12): the closed fist fills the amber ring over `gate.hold` s (1.5 s, staff console 1–2 s) and the wave
// goes back when it is full; opening the hand drains it. The big screen fills the same ring under its prompt (`grip`, shared/timeJump.ts).
// The touch button, the no-hand rule and staff still release at once.
import { GATE_GRAB_PROMPT_S, GATE_NO_HAND_S, GATE_PING_S, GRIP_REPEAT_S, gripStep, planOf } from '../../../shared/timeJump.ts';
import { tuned } from '../../../shared/showTuning.ts';
import { TOUR_COPY } from '../../../shared/tourCopy.ts';
import { portraitOf } from '../../../shared/residentPortrait.ts';
import { nearestBox } from '../handTargets.ts';
import type { Point } from '../handPointer.ts';
import { DRAG_WINS_MS, holoCardHtml, PALM_MOVE } from './page6Tour.ts';
import { W, type Stage, type StageFrame } from './stage.ts';
import { T } from './tune.ts';
import openUrl from '../assets/gate-open.webp?url';
import fistUrl from '../assets/gate-fist.webp?url';
import type { HandView } from './types.ts';
import { round2, sfx } from '../handSound.ts';

export type EndingActions = { nextGuest(): void; release(): void; pan(x: number): void; grip(on: boolean): void };
const OFFER_MS = 10_000, TOUCH_OFFER_MS = 20_000, RING = { x: 320, y: 410 };
/** The cards' closing line, the same for every guest and for touch (rex 2026-12-15, wording A): 決まっていきます stays true while the
 *  first guests still see initial options. ほかの建物 is a deliberate simplification: only the other five lots are voted. */
const CLOSING = '光る4つは、あなたの声。ほかの建物は、住民みんなの多数決で決まっていきます。';
/** The closed fist and its full ring stay this long before the cards (ms). */
const GATE_HELD_MS = 700;
/** A grab this soon after the gate page appears is the tour's last 結びへ still in the hand, not the guest's answer (ms). */
const GATE_GRAB_AFTER_MS = 800;
/** The amber ring's circumference (its stroke-dasharray). */
const RING_LENGTH = 578;
/** The palm's pan: the middle of the stage is still, its edges ±1; sent only on a change this big. */
const PAN_DEAD = 0.08, PAN_STEP = 0.03;
// Gate art, design B (rex 2026-12-10, Gemini target `ending-gesture/gemini/B-minimal*.jpg`): one outline hand over the Odaiba skyline,
// an arc under it whose dot follows the palm, then the same hand closing inside an amber ring.
// The hands are cut straight from the targets (rex 2026-12-10: 「100% copy target」), outline, glow and creases included.
const HAND_OPEN = `<img class="te-open" alt="" src="${openUrl}">`;
const HAND_FIST = `<img class="te-fist" alt="" src="${fistUrl}">`;
const SKYLINE = '<svg class="te-sky" viewBox="0 0 1000 200" preserveAspectRatio="none"><path d="M0 182H1000M40 182V122H70V182M80 182V92H104V182M114 182V142H150V182M160 182V62H180V182M190 182V116H210V182'
  + 'M224 182V102H304V182M224 132H304M264 102V182M330 182V136H360V182M372 182V150H400V182M560 152H880M640 182V70M760 182V70M570 152Q605 122 640 72Q700 140 760 72Q795 122 830 152'
  + 'M880 182V112H910V182M920 182V132H958V182M966 182V148H990V182"/><circle cx="264" cy="100" r="16"/></svg>';
const ARC = '<svg class="te-arc" viewBox="0 0 1000 170"><path class="te-ticks" d="M140 40Q500 160 860 40"/><path d="M140 40Q500 160 860 40"/>'
  + '<path class="te-arrow" d="M92 22L126 34L112 64M908 22L874 34L888 64"/><circle class="te-dot" r="11" cx="500" cy="100"/></svg>';
/** The dot on ARC's curve for the palm at x (−1…1). */
function arcPoint(x: number) { const u = (x + 1) / 2, a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u; return [a * 140 + b * 500 + c * 860, a * 40 + b * 160 + c * 40]; }

type Card = { el: HTMLElement; rect: ReturnType<Stage['rect']> };

export class EndingPage {
  readonly name = 'ending';
  private root = document.createElement('div');
  private view?: HandView;
  private cards: Card[] = [];
  private rendered = '';
  private hover = -1;
  private touchHover = -1;
  private idle = 0;
  private last?: Point;
  private tracking = true;
  private leaving = 0;
  private idleText = '';
  /** The gate page is up (`at`: when, performance.now()); `panned`: the pan last sent (`sentAt`: when, performance.now()); `noHand`: ms
   *  without a hand since the gate opened; `fill`: the grip's ring 0…1, `armed`: the closed hand is a grab made on this page, `gripAt`: when
   *  the grip was last sent (performance.now(); −Infinity: the hand is open as far as the screen knows). */
  private gate?: { at: number; panned: number; sentAt: number; noHand: number; released: boolean; x: number; held?: number; touched?: boolean;
    fill: number; armed: boolean; gripAt: number };
  /** The finger dragging across the gate. */
  private finger?: number;
  /** After a finger (as on the tour page): when it lifted, and null until the next frame with a hand, then that hand's place;
   *  the palm waits DRAG_WINS_MS and while the hand stays near (PALM_MOVE), so the finger's own hand does not undo the drag. */
  private fingerEnd = -Infinity;
  private quiet?: Point | null;

  constructor(private stage: Stage, private actions: EndingActions) {
    this.root.className = 'p2 te';
    this.root.addEventListener('pointerdown', event => {
      if (!this.gate || this.gate.released || this.finger !== undefined || !(event.target as HTMLElement).closest('.te-gate')) return;
      this.finger = event.pointerId; this.gate.touched = true; this.quiet = null;
      this.root.setPointerCapture(event.pointerId);
      this.fingerPan(event);
    });
    this.root.addEventListener('pointermove', event => { if (event.pointerId === this.finger) this.fingerPan(event); });
    for (const type of ['pointerup', 'pointercancel'] as const) this.root.addEventListener(type, event => { if (event.pointerId === this.finger) { this.finger = undefined; this.fingerEnd = performance.now(); } });
  }

  /** The finger's place across the gate, its middle still and its edges ±1, like the palm across the stage. */
  private fingerPan(event: PointerEvent) {
    const gate = this.root.querySelector<HTMLElement>('.te-gate');
    if (!gate || !this.gate || this.gate.released || !this.gateClock()) return;
    const box = this.stage.rect(gate), x = this.stage.toStage({ x: event.clientX, y: event.clientY }).x;
    this.steer((x - (box.left + box.w / 2)) / (box.w / 2));
  }
  /** `nx` −1…1 to the city's pan, sent on a change of PAN_STEP or more. */
  private steer(nx: number) {
    const gate = this.gate!, x = Math.sign(nx) * Math.min(1, Math.max(0, Math.abs(nx) - PAN_DEAD) / (1 - PAN_DEAD));
    if (Math.abs(x - gate.panned) >= PAN_STEP || (x !== gate.panned && Math.abs(x) === 1)) { gate.panned = x; gate.sentAt = performance.now(); this.actions.pan(Math.round(x * 100) / 100); }
  }

  mount() { this.stage.page.append(this.root); this.stage.root.dataset.page = 'ending'; this.rendered = ''; this.leaving = 0; this.root.style.opacity = ''; this.gate = undefined; }
  unmount() { this.root.getAnimations().forEach(a => a.cancel()); this.root.remove(); this.root.replaceChildren(); this.cards = []; this.hover = this.touchHover = -1; this.gate = undefined; this.finger = undefined; this.quiet = undefined; this.fingerEnd = -Infinity; }
  debug() { return { hover: this.hover, idleLeft: Math.round(this.offerMs - this.idle), leaving: this.leaving > 0, cards: this.cards.length, ...this.gate ? { gate: { ...this.gate, ...this.gateClock() } } : {} }; }

  /** The gate on the journey's clock: `t` journey s, `open` the gate opened, `left` s until it lets the wave go by itself; null: past it. */
  private gateClock() {
    const j = this.view?.journey;
    if (!j?.own) return null;
    const plan = planOf(j), t = (performance.now() - j.t0) / 1000;
    return t < plan.release ? { t, open: t >= plan.gate, grab: t >= plan.gate + GATE_GRAB_PROMPT_S, left: plan.release - t } : null;
  }

  private get offerMs() { return this.tracking ? OFFER_MS : TOUCH_OFFER_MS; }

  update(view: HandView) {
    this.view = view;
    const r = view.result;
    if (!r) return;
    this.stage.hudLabel.textContent = `暮らしの声 #${r.ordinal}`;
    this.stage.setDots(view.slots.map(s => ({ id: s.id, letter: s.chosen })), -1);
    // The closed fist and its full ring stay GATE_HELD_MS after the grab before the cards (rex 2026-12-10: the fist is seen).
    const held = this.gate?.held !== undefined && performance.now() < this.gate.held;
    const key = held || (this.gateClock() && !this.gate?.released) ? `gate:${r.ordinal}` : `${r.ordinal}`;
    if (key !== this.rendered) { if (key.startsWith('gate')) this.renderGate(r.ordinal); else this.render(view); }
  }

  private renderGate(ordinal: number) {
    this.rendered = `gate:${ordinal}`;
    this.root.className = 'p2 te is-gate';
    this.gate = { at: performance.now(), panned: 0, sentAt: -Infinity, noHand: 0, released: false, x: 0, fill: 0, armed: false, gripAt: -Infinity };
    this.finger = undefined; this.quiet = undefined; this.fingerEnd = -Infinity;
    this.cards = []; this.hover = this.touchHover = -1;
    this.root.innerHTML = `<div class="te-text"><p class="p2-eyebrow">結び ・ 暮らしの声 #${ordinal}</p>
        <h1 class="te-h">${this.stage.touchOnly ? '画面を左右になぞってみてください。' : '手のひらを向けて、左右に動かしてみてください。'}</h1>
        <p class="te-sub">${this.stage.touchOnly ? '上の画面の街が、指の動きについてきます。' : '上の画面の街が、手のひらや指の動きについてきます。'}</p></div>
      <div class="te-gate"><div class="te-ring"><svg viewBox="0 0 200 200"><circle class="te-ringi" cx="100" cy="100" r="84"/><circle cx="100" cy="100" r="96"/><circle class="te-ringc" cx="100" cy="100" r="92" transform="rotate(-90 100 100)"/></svg></div>
        ${SKYLINE}<i class="te-hand">${HAND_OPEN}${HAND_FIST}</i>${ARC}</div>
      <div class="te-steps"><span class="te-s1"><b>1</b>左右に動かす</span><i></i><span class="te-s2"><b>2</b>${this.stage.touchOnly ? '2027へ還す' : 'にぎる'}</span></div>
      <div class="te-release" data-act="release">2027へ還す<i class="p2-brk tl"></i><i class="p2-brk tr"></i><i class="p2-brk bl"></i><i class="p2-brk br"></i></div>
      <div class="te-idle"><span></span></div>`;
    this.idleText = '';
    for (const s of ['.te-text', '.te-gate', '.te-steps', '.te-release']) this.root.querySelector(s)!.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  /** The guest's answer at the gate: the wave goes back; the cards land at once (the server's word follows). */
  private releaseGate(automatic = false) {
    if (!this.gate || this.gate.released) return;
    this.gate.released = true; this.gate.held = performance.now() + GATE_HELD_MS; this.gate.fill = 1;
    if (!automatic) sfx(round2() ? 'grip' : 'grab');
    this.root.classList.add('is-grab', 'is-closed');
    this.root.querySelector<SVGCircleElement>('.te-ringc')!.style.strokeDashoffset = '0';
    this.actions.release();
  }

  private gateFrame(f: StageFrame, clock: NonNullable<ReturnType<EndingPage['gateClock']>>) {
    const gate = this.gate!, cursor = f.cursor;
    if (gate.released) return; // holding the closed fist until the cards
    this.stage.setCursor(cursor, f.grabClosed ? 'grab' : '');
    // The grip: a grab made on this page (not the tour's last fist) fills the ring while the hand stays closed; a hand lost for a moment
    // pauses it; open, it drains. Full: the wave goes back.
    if (f.grab && f.now - gate.at > GATE_GRAB_AFTER_MS) gate.armed = true;
    if (!f.grabClosed && !f.blind) gate.armed = false;
    const closed = gate.armed && f.grabClosed;
    if (!f.blind) gate.fill = gripStep(gate.fill, closed, f.dt / 1000, tuned('gate.hold'));
    const now = performance.now();
    if (closed && now - gate.gripAt >= GRIP_REPEAT_S * 1000) { gate.gripAt = now; this.actions.grip(true); }
    else if (!closed && !f.blind && gate.gripAt > -Infinity) { gate.gripAt = -Infinity; this.actions.grip(false); }
    this.root.querySelector<SVGCircleElement>('.te-ringc')!.style.strokeDashoffset = (RING_LENGTH * (1 - gate.fill)).toFixed(1);
    this.root.classList.toggle('is-gripping', gate.fill > 0);
    if (gate.fill >= 1) { this.releaseGate(); return; }
    // The palm left and right of the middle moves the city (the screen eases to it). A finger wins.
    if (this.quiet !== undefined && this.finger === undefined) {
      if (!cursor) this.quiet = undefined;
      else if (this.quiet === null) this.quiet = cursor;
      else if (Math.hypot(cursor.x - this.quiet.x, cursor.y - this.quiet.y) > PALM_MOVE) this.quiet = undefined;
    }
    if (cursor && !f.grabClosed && this.finger === undefined && this.quiet === undefined && performance.now() - this.fingerEnd > DRAG_WINS_MS)
      this.steer((cursor.x / W - 0.5) * 2);
    // While a hand is seen or a finger drags, the server hears the guest every GATE_PING_S, so the gate holds (rex 2026-12-11: no cap).
    if ((f.present || this.finger !== undefined) && clock.open && performance.now() - gate.sentAt >= GATE_PING_S * 1000) {
      gate.sentAt = performance.now(); this.actions.pan(Math.round(gate.panned * 100) / 100);
    }
    // The dot follows the pan on the arc (eased like the screen's swing) and stays where the city is when the hand goes; still while the hand closes.
    const target = f.grabClosed ? gate.x : gate.panned;
    gate.x += (target - gate.x) * Math.min(1, f.dt / 180);
    const [dx, dy] = arcPoint(gate.x), dot = this.root.querySelector('.te-dot');
    dot?.setAttribute('cx', dx.toFixed(1)); dot?.setAttribute('cy', dy.toFixed(1));
    this.root.querySelector<HTMLElement>('.te-hand')!.style.transform = `translateX(${(gate.x * 26).toFixed(1)}px) rotate(${(gate.x * 6).toFixed(1)}deg)`;
    // Nobody in front of the camera: the gate does not keep the next guest waiting.
    // A guest who has used a finger here may not show a hand at all: the gate's own longest wait (or the button) lets the wave go.
    gate.noHand = f.tracking && !f.present && clock.open && !gate.touched ? gate.noHand + f.dt : 0;
    if (gate.noHand >= GATE_NO_HAND_S * 1000) { this.releaseGate(true); return; }
    // No countdown (rex 2026-12-11): the guest looks as long as they like.
    const text = !clock.open ? '2127年の全景へ…' : this.stage.touchOnly ? '「2027へ還す」をタッチすると、旅が終わります' : gate.panned ? '街を動かしています ・ にぎると2027へ' : 'ゆっくりご覧ください ・ にぎると2027へ';
    if (text !== this.idleText) { this.idleText = text; this.root.querySelector('.te-idle span')!.textContent = text; }
    this.root.classList.toggle('is-closed', f.grabClosed);
    // Second step (rex 2026-12-10): after GATE_GRAB_PROMPT_S s of the move, the grab.
    if (!this.stage.touchOnly && clock.grab !== this.root.classList.contains('is-grab')) {
      this.root.classList.toggle('is-grab', clock.grab);
      this.root.querySelector('.te-h')!.textContent = clock.grab ? '手をにぎって、時を還してください。' : '手のひらを向けて、左右に動かしてみてください。';
      this.root.querySelector('.te-sub')!.textContent = clock.grab ? 'にぎると、上の画面の台場が2027年へ還ります。' : '上の画面の街が、手のひらや指の動きについてきます。';
    }
  }

  private render(view: HandView) {
    this.root.className = 'p2 te';
    const r = view.result!;
    this.rendered = `${r.ordinal}`;
    const answers = new Map(r.answers.map(a => [a.questionId, a])), shares = new Map(r.shares.map(s => [s.questionId, s]));
    const order = view.journey?.stops.length ? view.journey.stops.map(s => s.questionId) : r.answers.map(a => a.questionId);
    // The resident portrait (rex 2026-12-15): the phrase of the guest's most distinctive answer, in the cards' order (shared/residentPortrait.ts).
    const phrase = portraitOf(order.flatMap(q => { const a = answers.get(q); return a ? [{ questionId: q, optionId: a.optionId, percent: shares.get(q)?.percent }] : []; }));
    this.root.innerHTML = `<div class="te-text"><p class="p2-eyebrow">結び ・ 暮らしの声 #${r.ordinal}</p>
        <h1 class="te-h">${phrase ? `あなたは、${phrase}、<br>2127年の住民。` : 'あなたの四つの声が、2127年の台場に加わりました。'}</h1></div>
      <div class="te-cards">${order.map((q, i) => {
        const a = answers.get(q), share = shares.get(q), place = a ? TOUR_COPY[q + a.optionId]?.place ?? a.label : '';
        const band = share?.percent === undefined ? '<span class="te-gather">この問いへの声は、<br>まだ集まり始めたところです</span>'
          : `<b>同じ選択 ${share.percent}%</b><small>${share.total}人中</small>`;
        return `<div class="te-card" data-act="card" data-i="${i}">${a ? holoCardHtml(q, a.optionId, i, place) : ''}<div class="te-share">${band}</div><i class="te-stamp">記録済み</i></div>`;
      }).join('')}</div>
      <p class="te-close">${CLOSING}</p>
      <div class="te-idle"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" fill="none" stroke="#2f3e41" stroke-width="3"/>
        <circle class="te-idlec" cx="22" cy="22" r="18" fill="none" stroke="#7fd6c4" stroke-width="3" stroke-dasharray="113.1" transform="rotate(-90 22 22)"/></svg><span></span></div>`;
    this.cards = Array.from(this.root.querySelectorAll<HTMLElement>('.te-card')).map(el => ({ el, rect: this.stage.rect(el) }));
    this.hover = this.touchHover = -1; this.idle = 0; this.idleText = '';
    // The four cards land one after another, then a field membrane passes under them.
    this.cards.forEach((c, i) => c.el.animate([{ opacity: 0, transform: 'translateY(-140px) scale(.9)' }, { opacity: 1, transform: 'none' }],
      { duration: 700, delay: 200 + i * 150, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    this.cards.forEach((c, i) => c.el.querySelector('.te-stamp')!.animate([{ opacity: 0, transform: 'scale(1.8) rotate(-8deg)' }, { opacity: 1, transform: 'rotate(-8deg)' }],
      { duration: 260, delay: 900 + i * 150, easing: 'cubic-bezier(.3,1.6,.5,1)', fill: 'backwards' }));
    setTimeout(() => { if (this.root.isConnected) this.stage.membrane(590, 460, 320, 2, 1400); }, 900 + 3 * 150);
    for (const s of ['.te-text', '.te-idle']) this.root.querySelector(s)!.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(.2,.8,.2,1)' });
    // The closing line follows the last card down.
    this.root.querySelector('.te-close')!.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 500, delay: 200 + 3 * 150 + 400, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  }

  tap(el: HTMLElement) {
    if (el.closest('[data-act="release"]')) { this.releaseGate(); return; }
    const i = Number(el.closest<HTMLElement>('[data-act="card"]')?.dataset.i ?? -1);
    this.touchHover = i === this.touchHover ? -1 : i;
    this.idle = 0;
  }

  frame(f: StageFrame) {
    this.tracking = f.tracking;
    const clock = this.rendered.startsWith('gate') ? this.gateClock() : null;
    if (clock) { this.gateFrame(f, clock); return; }
    // The server let the gate go (its longest wait, or staff): the cards.
    if (this.rendered.startsWith('gate') && this.gate?.held !== undefined && performance.now() < this.gate.held) return;
    if (this.rendered.startsWith('gate') && this.view) { this.gate!.released = true; this.update(this.view); }
    const cursor = f.cursor;
    this.stage.setCursor(cursor, f.grabClosed ? 'grab' : this.hover >= 0 ? 'over' : '');
    if (this.leaving) {
      // nextGuest is refused only by a protected journey: come back rather than stay blank.
      if (f.now - this.leaving > 2500 && this.root.isConnected) { this.leaving = 0; this.idle = 0; this.root.getAnimations().forEach(a => a.cancel()); }
      return;
    }
    const over = cursor ? nearestBox(cursor, this.cards.map(c => c.rect), 12) : -1;
    const hover = cursor ? over : this.touchHover;
    if (hover !== this.hover) { this.hover = hover; this.cards.forEach((c, i) => c.el.classList.toggle('is-hover', i === hover)); }
    // Idle: any hand movement above moveMin restarts the count.
    const speed = cursor && this.last ? Math.hypot(cursor.x - this.last.x, cursor.y - this.last.y) / Math.max(1, f.dt) * 1000 : 0;
    this.last = cursor;
    if (this.tracking && cursor && speed > T.moveMin) this.idle = 0; else this.idle += f.dt;
    const left = Math.max(0, this.offerMs - this.idle);
    this.root.querySelector<SVGCircleElement>('.te-idlec')?.setAttribute('stroke-dashoffset', (113.1 * (1 - left / this.offerMs)).toFixed(1));
    const text = `${this.stage.touchOnly ? '' : '手を下ろすと、'}${Math.ceil(left / 1000)}秒で次の方へ`;
    if (text !== this.idleText) { this.idleText = text; this.root.querySelector('.te-idle span')!.textContent = text; }
    if (left <= 0) this.leave(f.now);
  }

  /** De-res: the cards sink and fade, a membrane runs back to page 1's ring, then the page's own nextGuest. */
  private leave(now: number) {
    this.leaving = now;
    this.cards.forEach((c, i) => c.el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30px) scale(.94)' }],
      { duration: T.deresMs, delay: i * 90, easing: 'steps(12)', fill: 'forwards' }));
    for (const s of ['.te-text', '.te-close', '.te-idle']) this.root.querySelector(s)?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
    setTimeout(() => { if (this.leaving) this.stage.membrane(RING.x, RING.y, 300, 3, 1200); }, T.deresMs * 0.6);
    setTimeout(() => { if (this.leaving && this.root.isConnected) this.actions.nextGuest(); }, T.deresMs + 3 * 90 + 100);
  }
}
