// 住民の窓, time-jump 結び (pivot P2, mock ③ approved by rex 2026-12-05): while the big screen plays the ending (時の波、還る), the guest's four
// answers land as hologram cards in tour order (①–④ as the big screen visited them). Only the card under the hand shows the share of
// residents who chose the same. With no hand movement for offerMs (8 s; 20 s touch only) the page dissolves into page 1, where the
// lock follows the rest of this journey (journeyLock.ts) until the big screen is back on 2027.
import { TOUR_COPY } from '../../../shared/tourCopy.ts';
import { nearestBox } from '../handTargets.ts';
import type { Point } from '../handPointer.ts';
import { holoCardHtml } from './page6Tour.ts';
import type { Stage, StageFrame } from './stage.ts';
import { T } from './tune.ts';
import type { HandView } from './types.ts';

export type EndingActions = { nextGuest(): void };
const TOUCH_OFFER_MS = 20_000, RING = { x: 320, y: 410 };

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

  constructor(private stage: Stage, private actions: EndingActions) { this.root.className = 'p2 te'; }

  mount() { this.stage.page.append(this.root); this.stage.root.dataset.page = 'ending'; this.rendered = ''; this.leaving = 0; this.root.style.opacity = ''; }
  unmount() { this.root.getAnimations().forEach(a => a.cancel()); this.root.remove(); this.root.replaceChildren(); this.cards = []; this.hover = this.touchHover = -1; }
  debug() { return { hover: this.hover, idleLeft: Math.round(this.offerMs - this.idle), leaving: this.leaving > 0, cards: this.cards.length }; }

  private get offerMs() { return this.tracking ? T.offerMs : TOUCH_OFFER_MS; }

  update(view: HandView) {
    this.view = view;
    const r = view.result;
    if (!r) return;
    this.stage.hudLabel.textContent = `暮らしの声 #${r.ordinal}`;
    this.stage.setDots(view.slots.map(s => ({ id: s.id, letter: s.chosen })), -1);
    const key = `${r.ordinal}`;
    if (key !== this.rendered) this.render(view);
  }

  private render(view: HandView) {
    const r = view.result!;
    this.rendered = `${r.ordinal}`;
    const answers = new Map(r.answers.map(a => [a.questionId, a])), shares = new Map(r.shares.map(s => [s.questionId, s]));
    const order = view.journey?.stops.length ? view.journey.stops.map(s => s.questionId) : r.answers.map(a => a.questionId);
    this.root.innerHTML = `<div class="te-text"><p class="p2-eyebrow">結び ・ 暮らしの声 #${r.ordinal}</p>
        <h1 class="te-h">あなたの四つの声が、2127年の台場に加わりました。</h1>
        <p class="te-sub">上の画面で、街全体をご覧ください。手をかざしたカードに、同じ選択をした住民の割合が出ます。</p></div>
      <div class="te-cards">${order.map((q, i) => {
        const a = answers.get(q), share = shares.get(q), place = a ? TOUR_COPY[q + a.optionId]?.place ?? a.label : '';
        const band = share?.percent === undefined ? '<span class="te-gather">この問いへの声は、<br>まだ集まり始めたところです</span>'
          : `<b>同じ選択 ${share.percent}%</b><small>${share.total}人中</small>`;
        return `<div class="te-card" data-act="card" data-i="${i}">${a ? holoCardHtml(q, a.optionId, i, place) : ''}<div class="te-share">${band}</div><i class="te-stamp">記録済み</i></div>`;
      }).join('')}</div>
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
  }

  tap(el: HTMLElement) {
    const i = Number(el.closest<HTMLElement>('[data-act="card"]')?.dataset.i ?? -1);
    this.touchHover = i === this.touchHover ? -1 : i;
    this.idle = 0;
  }

  frame(f: StageFrame) {
    this.tracking = f.tracking;
    const cursor = f.cursor;
    this.stage.setCursor(cursor, f.pinchClosed ? 'pinch' : this.hover >= 0 ? 'over' : '');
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
    const text = `手を下ろすと、${Math.ceil(left / 1000)}秒で次の方へ`;
    if (text !== this.idleText) { this.idleText = text; this.root.querySelector('.te-idle span')!.textContent = text; }
    if (left <= 0) this.leave(f.now);
  }

  /** De-res: the cards sink and fade, a membrane runs back to page 1's ring, then the page's own nextGuest. */
  private leave(now: number) {
    this.leaving = now;
    this.cards.forEach((c, i) => c.el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(30px) scale(.94)' }],
      { duration: T.deresMs, delay: i * 90, easing: 'steps(12)', fill: 'forwards' }));
    for (const s of ['.te-text', '.te-idle']) this.root.querySelector(s)?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' });
    setTimeout(() => { if (this.leaving) this.stage.membrane(RING.x, RING.y, 300, 3, 1200); }, T.deresMs * 0.6);
    setTimeout(() => { if (this.leaving && this.root.isConnected) this.actions.nextGuest(); }, T.deresMs + 3 * 90 + 100);
  }
}
