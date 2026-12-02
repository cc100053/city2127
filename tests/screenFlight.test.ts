import assert from './assert.ts';
import { ARRIVAL_LAND, ARRIVAL_ROOM_TIME, FUJI_EXIT } from '../opening/holoCamera.js';
import { JOURNEY_AT } from '../opening/voteLights.js';
import { FLY_OUT, shotTimeline } from '../src/resultTimeline.ts';
import { HAL223_WINDOW } from '../src/voteJourney.ts';
import { CLOSE_UP_MS, FLY_BACK_MS, FLY_IN_MS, FLY_OUT_MS, HERO_RETURN_MS } from '../survey/src/shared/screenStage.ts';

// The server times the big screen's venue flights (survey/src/shared/screenStage.ts); the screen plays them with the
// opening's arrival and the city's close-up return, and every vote leaves the venue's exit pane.
assert.deepEqual([...HAL223_WINDOW], FUJI_EXIT.point, 'vote journeys leave the HAL223 exit pane');
assert.equal(FLY_IN_MS, ARRIVAL_LAND * 1000, 'fly-in = the opening arrival');
assert.equal(FLY_OUT_MS, Math.round((JOURNEY_AT - ARRIVAL_ROOM_TIME) * 1000), 'fly-out = the room route until the result light leaves the glass');
assert.equal(CLOSE_UP_MS, Math.round(shotTimeline().hold * 1000), 'the fly-out hands over as the headline camera reaches the close-up');
assert.equal(FLY_BACK_MS, ARRIVAL_LAND * 1000, 'fly-back = the arrival reversed');
assert.equal(HERO_RETURN_MS, FLY_OUT * 1000, 'a result hands back after its close-up returns to hero');
console.log('screen flight constants ok');
