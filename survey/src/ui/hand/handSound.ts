// The iPad's sound (rex 2026-12-11, survey/src/shared/sound.ts): small soft clicks near the guest's hand; the big screen carries the
// film-like cues. iOS starts audio only inside a touch, so the first tap on the iPad (staff, once after each load) turns it on;
// until then a small 音声 mark shows in the corner while the console's 音 switch is on. `&mute` keeps it silent.
import { createSound, keyOf, noteOf, type CueName, type CueOptions } from '../../shared/sound.ts';
import { tuned } from '../../shared/showTuning.ts';

const sound = createSound('ipad');
const muted = new URLSearchParams(location.search).has('mute');
let mix = '', badge: HTMLElement | undefined;

function syncMix() {
  const key = `${tuned('sound.on')}|${tuned('sound.ipad')}`;
  if (key === mix) return;
  mix = key;
  sound.setMix({ on: !muted && tuned('sound.on') > 0, volume: tuned('sound.ipad') });
}
/** Plays an iPad cue (no-op until the first tap). `gap` ms rate-limits repeats of the same key. */
export function sfx(name: CueName, o: CueOptions = {}, gap = 0, key?: string) {
  syncMix();
  sound.play(name, o, 0, gap, key);
}
/** Tonight's sound (the console's 音の版 2) adds the iPad's turn, edge, unlock and lost-scan cues; 1 is round one exactly. */
export const round2 = () => tuned('sound.round') >= 2;
/** The answer's note: the same pitch the big screen prints with, in the chosen BGM's key (shared/sound.ts noteOf). */
export const answerNote = (questionId: string, optionId: string, index: number) => noteOf(questionId, optionId, index, keyOf(tuned('sound.bgmTrack')));

/** Unlock on the first touch and show the 音声 mark until then; call once from the hand layer. */
export function mountHandSound(parent: HTMLElement) {
  badge = document.createElement('button');
  badge.setAttribute('type', 'button');
  badge.className = 'hand-sound-off';
  badge.textContent = '音声：タップでオン';
  parent.append(badge);
  const unlock = () => { sound.unlock(); syncMix(); setTimeout(update, 200); };
  for (const type of ['pointerdown', 'touchend'] as const) addEventListener(type, unlock, { passive: true });
  const update = () => { if (badge) badge.hidden = muted || sound.running || !(tuned('sound.on') > 0); };
  setInterval(update, 1000); update();
}
