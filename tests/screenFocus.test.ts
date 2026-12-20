import assert from './assert.ts';
import { createScreenSound } from '../opening/screenSound.js';
import { setTuning } from '../survey/src/shared/showTuning.ts';

const events = new EventTarget();
let focused = true;
const page = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => focused });
Object.assign(globalThis, { window: events, document: page, addEventListener: events.addEventListener.bind(events) });

const screen = createScreenSound(new URLSearchParams());
let on, resumes = 0;
screen.sound.setMix = mix => { on = mix.on; };
screen.sound.unlock = () => { resumes++; };
const frame = () => screen.frame({ live: true, t: 0, journey: { TJ: { exit: 30, cross: 35 }, plan: null, notes: [] } });
frame();
assert.equal(on, true);
focused = false;
events.dispatchEvent(new Event('blur'));
assert.equal(on, false);
// hasFocus still returns false during the focus event.
events.dispatchEvent(new Event('focus'));
focused = true;
frame();
frame();
assert.equal(on, true);
assert.equal(resumes, 1);

page.hidden = true;
page.dispatchEvent(new Event('visibilitychange'));
assert.equal(on, false);
setTuning('sound.focus', 0);
frame();
assert.equal(on, true);
page.hidden = false;
page.dispatchEvent(new Event('visibilitychange'));
assert.equal(resumes, 2); // Same mix, but a suspended context still needs resuming.
setTuning('sound.on', 0);
events.dispatchEvent(new Event('pageshow'));
assert.equal(on, false);
