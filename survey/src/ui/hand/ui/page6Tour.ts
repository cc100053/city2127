// 住民の窓, time-jump tour (pivot P2, plan「2127 展示細節」③④): while the big screen shows one of the guest's four buildings, the iPad
// shows its number and the guest's own option, an open palm held left or right of centre turns the camera round the building, and
// a pinch on 次へ flies on to the next one (idle moves on by itself after the longest stay). Touch: hold ◀ / ▶, tap 次へ.
import { nearestBox } from '../handTargets.ts';
import { H, W, type Stage, type StageFrame } from './stage.ts';
import type { HandView } from './types.ts';

export type TourActions = { tourNext(): void; tourOrbit(direction: -1 | 0 | 1): void };

const NUMBERS = ['①', '②', '③', '④'];
/** Palm further than this from the centre (fraction of half the stage width) turns the camera. */
const ORBIT_DEAD = 0.3;
const esc = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

export class TourPage {
  readonly name = 'tour';
  private root = document.createElement('div');
  private view?: HandView;
  private key = '';
  private next?: HTMLElement;
  private hover = false;
  private direction: -1 | 0 | 1 = 0;
  private held: -1 | 0 | 1 = 0;

  constructor(private stage: Stage, private actions: TourActions) { this.root.className = 'p2 hx-tour'; }

  mount() { this.stage.page.append(this.root); this.stage.root.dataset.page = 'tour'; this.key = ''; }
  unmount() { this.turn(0); this.root.remove(); this.root.replaceChildren(); this.next = undefined; }
  debug() { return { key: this.key, direction: this.direction, hover: this.hover }; }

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
      this.root.innerHTML = `<div class="hx-htext"><p class="p2-eyebrow">${NUMBERS[tour.index] ?? ''}／${tour.total} ・ 2127年の台場</p>
        <h1 class="p2-q hx-hh">${esc(tour.label)}</h1><p class="hx-sub">上の画面で、あなたの選んだ暮らしをご覧ください。</p></div>
        <div class="hx-orbit"><span class="hx-ol" data-act="orbit-l">◀</span><span class="hx-om">手のひらを左右に動かすと、建物のまわりを回ります</span><span class="hx-or" data-act="orbit-r">▶</span></div>
        <div class="hx-submit hx-tnext" data-act="next"><div class="hx-sface"><span class="hx-st">${tour.index + 1 < tour.total ? '次へ' : '未来の結びへ'}</span>
          <small>つまむと次の建物へ</small></div><i class="p2-brk tl"></i><i class="p2-brk tr"></i><i class="p2-brk bl"></i><i class="p2-brk br"></i></div>`;
      this.next = this.root.querySelector<HTMLElement>('.hx-tnext')!;
      this.root.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    this.root.classList.toggle('is-flying', !tour.arrived);
  }

  tap(el: HTMLElement) {
    const act = el.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'next' && this.view?.tour?.arrived) this.actions.tourNext();
    else if (act === 'orbit-l' || act === 'orbit-r') { this.held = act === 'orbit-l' ? -1 : 1; this.turn(this.held); }
  }
  release() { if (this.held) { this.held = 0; this.turn(0); } }

  frame(f: StageFrame) {
    const arrived = !!this.view?.tour?.arrived, cursor = f.cursor;
    const over = !!(cursor && this.next && arrived && nearestBox(cursor, [this.stage.rect(this.next)], 40) === 0);
    if (over !== this.hover) { this.hover = over; this.next?.classList.toggle('is-hover', over); }
    if (f.pinch && over) this.actions.tourNext();
    this.stage.setCursor(cursor, f.pinchClosed ? 'pinch' : over ? 'over' : '');
    if (this.held) return;
    const nx = cursor ? (cursor.x / W - 0.5) * 2 : 0;
    this.turn(arrived && cursor && !over && cursor.y < H - 180 && Math.abs(nx) > ORBIT_DEAD ? (nx < 0 ? -1 : 1) : 0);
  }

  private turn(direction: -1 | 0 | 1) {
    if (direction === this.direction) return;
    this.direction = direction;
    this.root.querySelector('.hx-ol')?.classList.toggle('is-on', direction < 0);
    this.root.querySelector('.hx-or')?.classList.toggle('is-on', direction > 0);
    this.actions.tourOrbit(direction);
  }
}
