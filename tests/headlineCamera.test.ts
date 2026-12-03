import assert from './assert.ts';
import { Group, PerspectiveCamera, Spherical, Vector3 } from 'three';
import { DISPLAY_MS, RESULT_LEASE_MS } from '../survey/src/shared/displayTiming.ts';
import { emptyEnergyConfiguration, type EnergyConfiguration } from '../survey/src/shared/energy.ts';
import { deriveExhibitionLayout } from '../survey/src/shared/cityView.ts';
import { LABEL_LIFT, labelScreenPosition } from '../src/voiceLabel.ts';
import { NEW_LOT_MODELS, NEW_LOT_OPTIONS, NEW_LOT_QUESTIONS } from '../src/newRotationLots.ts';
import { HeadlineCamera, SHOTS, VIEWPOINT_COVERAGE, headlineShot, shotStage, shotTimeline, type ShotId } from '../src/headlineCamera.ts';
import { HERO_SETTLED_POSITION, HERO_TARGET } from '../src/heroCamera.ts';
import { ARRIVAL_SECONDS } from '../src/voteJourney.ts';
import { SHELF_TRANSITION_SECONDS, headlineTransitionSeconds } from '../src/siteBuilders/shelfTimeline.ts';
import { reasonDelayMs } from '../src/resultTimeline.ts';
import { SITE_TRANSITION_SECONDS } from '../src/siteBuilders/siteRuntime.ts';
import { energyChangedPart, residentResult } from '../src/surveyAtmosphere.ts';
import { AutomationDistrict, ConcentrationDistrict, SharingDistrict } from '../src/districtMeters.ts';
import type { ExhibitionProposal } from '../src/surveyView.ts';
const zero = { automation: 0, environmentalPriority: 0, publicSharing: 0, urbanConcentration: 0 };
const layout = deriveExhibitionLayout(zero);
const proposal: ExhibitionProposal = { id:'p',runId:'r',guestSessionId:'g',ordinal:1,questionSetVersion:4,algorithmVersion:2,
  answers:[],votes:zero,revisionBefore:0,revisionAfter:1,submittedAt:'2026-10-27T00:00:00Z',beforeScores:zero,afterScores:zero,beforeLayout:layout,afterLayout:layout,cityChanges:[] };
assert.equal(headlineShot(undefined), null);
assert.equal(headlineShot({ socketId:'se',focal:true,district:false,low:true }), 'se:focal-low');
assert.equal(headlineShot({ socketId:'se',focal:true,district:false }), 'se:focal');
assert.equal(headlineShot({ socketId:'nw',focal:true,district:false,low:true }), 'nw:focal-low');
assert.equal(headlineShot({ socketId:'nw',focal:true,district:false }), 'nw:focal');
for (const socketId of ['ne','sw'] as const) assert.equal(headlineShot({ socketId,focal:true,district:false,low:true }), `${socketId}:focal`, 'no pushed-in shot for other sites');
assert.equal(headlineShot({ socketId:'se',focal:true,district:true,low:true }), 'se:district');
for (const socketId of ['nw', 'ne', 'sw', 'se'] as const) {
  assert.equal(headlineShot({ socketId, focal:true,district:false }), `${socketId}:focal`);
  for (const focal of [false,true]) assert.equal(headlineShot({ socketId,focal,district:true }), `${socketId}:district`);
  assert.equal(residentResult(proposal,[{socketId,focal:true,district:true}]).place,residentResult(proposal,[{socketId,focal:false,district:true}]).place);
}
const cases: [EnergyConfiguration, EnergyConfiguration, ShotId, string, string][] = [];
for (const [part,value,shot,place] of [
  ['waterGardens',1,'energy:garden','海辺の蓄電庭園'], ['receiver','large','energy:farm','受電テラス農園'],
  ['flywheel',true,'energy:ring','フジテレビ前・蓄電環'], ['island',true,'energy:island','沖のエネルギー島'],
] as const) {
  const before=emptyEnergyConfiguration(),after={...before,[part]:value};
  cases.push([before,after,shot,place,part],[after,before,shot,place,part]);
}
cases.push([{...emptyEnergyConfiguration(),waterGardens:1},{...emptyEnergyConfiguration(),waterGardens:2},'energy:garden2','海辺の蓄電庭園','waterGardens']);
// Simultaneous differences preserve the card's priority, including removal.
cases.push([{waterGardens:1,receiver:'large',flywheel:true,island:true},emptyEnergyConfiguration(),'energy:garden','海辺の蓄電庭園','waterGardens']);
cases.push([{...emptyEnergyConfiguration(),receiver:'small',flywheel:true,island:true},emptyEnergyConfiguration(),'energy:wing','沖の受電翼','receiver']);
cases.push([{...emptyEnergyConfiguration(),flywheel:true,island:true},emptyEnergyConfiguration(),'energy:ring','フジテレビ前・蓄電環','flywheel']);
for (const [before,after,shot,place,part] of cases) {
  const change={socketId:'ne' as const,focal:false,district:true,energy:{before,after}};
  assert.equal(headlineShot(change),shot);assert.equal(energyChangedPart(before,after),part);
  assert.equal(residentResult(proposal,[change]).place,place);
}
assert.equal(energyChangedPart(emptyEnergyConfiguration(),emptyEnergyConfiguration()),null);
const t=shotTimeline();
assert.equal(t.flyIn,ARRIVAL_SECONDS);assert.equal(t.flyOut,DISPLAY_MS/1000);assert.ok(t.done<RESULT_LEASE_MS/1000);
assert.ok(t.change>=t.hold && t.changeEnd<=t.flyOut);
assert.ok(Math.abs(t.changeEnd-t.change-SITE_TRANSITION_SECONDS)<1e-9);
assert.ok(Math.abs(t.change-5.12)<1e-9 && Math.abs(t.changeEnd-8.12)<1e-9);
assert.ok(Math.abs(reasonDelayMs(DISPLAY_MS,false)-8120)<1e-6);
assert.equal(reasonDelayMs(DISPLAY_MS,true),0);
// SW shelf sequence (owner 2026-11-13): only a SW focal headline runs the longer 5 s change; every other site keeps 3 s. Reading time (change end -> fly-out at 13 s) stays about 3 s.
assert.equal(headlineTransitionSeconds({socketId:'sw',focal:true},SITE_TRANSITION_SECONDS),SHELF_TRANSITION_SECONDS);
for(const id of ['nw','ne','se'])assert.equal(headlineTransitionSeconds({socketId:id,focal:true},SITE_TRANSITION_SECONDS),SITE_TRANSITION_SECONDS);
assert.equal(headlineTransitionSeconds({socketId:'sw',focal:false},SITE_TRANSITION_SECONDS),SITE_TRANSITION_SECONDS);
const sw=shotTimeline(DISPLAY_MS,SHELF_TRANSITION_SECONDS);
assert.ok(Math.abs(sw.changeEnd-10.12)<1e-9&&sw.flyOut-sw.changeEnd>=2.85&&sw.flyOut===13&&sw.done===15,'shelf sequence ends ~2.9 s before the fly-out; hero return stays 13-15 s');
assert.ok(Math.abs(reasonDelayMs(DISPLAY_MS,false,SHELF_TRANSITION_SECONDS)-10120)<1e-6);
assert.equal(reasonDelayMs(DISPLAY_MS-101,false),0);
assert.equal(shotStage(3),'fly-in','the flight starts after the vote journey');
assert.deepEqual([0,t.flyIn,t.hold,t.flyOut,t.done].map(elapsed=>shotStage(elapsed)),['journey','fly-in','hold','fly-out','done']);
assert.equal(Object.keys(SHOTS).length, 48);
for (const [id, pose] of Object.entries(SHOTS)) {
  const p=new Vector3(...pose.position),target=new Vector3(...pose.target);
  // No elevation or heading rule (owner 2026-11-05): each building's clear sightline decides its angle; only distance is bounded.
  assert.ok(p.distanceTo(target)>=40&&p.distanceTo(target)<=450,id);
  if(id.endsWith(':district')) assert.ok(p.distanceTo(target)<=260,id);
}
const camera=new PerspectiveCamera(42),controls={target:new Vector3(...HERO_TARGET),enabled:true,update(){}};
camera.position.set(...HERO_SETTLED_POSITION);
const controller=new HeadlineCamera(camera,controls),first={socketId:'ne' as const,focal:true,district:false};
controller.play([first],10);assert.equal(controller.active,true);assert.equal(controls.enabled,false);
controller.update(10);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);
controller.update(10+t.hold);assert.deepEqual(camera.position.toArray(),SHOTS['ne:focal'].position);
controller.update(10+t.flyOut);
const pushed=new Vector3(...SHOTS['ne:focal'].position).lerp(new Vector3(...SHOTS['ne:focal'].target),.07);
assert.ok(camera.position.distanceTo(pushed)<1e-8, 'hold pushes in by seven percent');
controller.update(10+t.flyOut+1e-6);assert.ok(camera.position.distanceTo(pushed)<1e-6, 'fly-out starts without a jump');
const interrupted=camera.position.clone(),aim=controls.target.clone();
controller.play([{socketId:'sw',focal:false,district:true}],20);controller.update(20);
assert.ok(camera.position.equals(interrupted));assert.ok(controls.target.equals(aim));
controller.update(20+2);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);
controller.update(20+t.hold);assert.deepEqual(camera.position.toArray(),SHOTS['sw:district'].position);
controller.cancel();assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);assert.deepEqual(controls.target.toArray(),HERO_TARGET);assert.equal(controls.enabled,true);
for (const changes of [[],[first]]) {
  controller.play(changes,30,DISPLAY_MS-101);assert.equal(controller.active,false);
}
assert.equal(shotTimeline(9950).flyOut,9.95);
controller.play([first],35,9950);controller.update(35+9.96);assert.notDeepEqual(camera.position.toArray(),SHOTS['ne:focal'].position,'fly-out follows the actual remaining card slot');
controller.play([first],40);controller.update(40+t.done);assert.equal(controller.active,false);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);
console.log('PASS: 13 headline shots, card location priority, timing, interruption, catch-up and immediate cancel.');

// Any next live result returns smoothly, even when its proposal has no headline.
for (const interruptedAt of [t.hold, t.flyOut + .5]) {
  controller.play([first],0);controller.update(interruptedAt);
  const before=camera.position.clone(),target=controls.target.clone();
  controller.play([],20);controller.update(20);
  assert.ok(camera.position.equals(before));assert.ok(controls.target.equals(target));
  assert.equal(controller.active,true);assert.equal(controls.enabled,false);
  controller.update(21);assert.ok(camera.position.distanceTo(before.clone().lerp(new Vector3(...HERO_SETTLED_POSITION),.5))<1e-8);
  controller.update(22);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);assert.deepEqual(controls.target.toArray(),HERO_TARGET);
  assert.equal(controller.active,false);assert.equal(controls.enabled,true);
  controller.update(20+t.hold);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION,'no fly-in after a no-headline return');
}
controller.play([],30);assert.equal(controller.active,false);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);
controller.play([first],40);controller.update(40+t.hold);const caught=camera.position.clone();controller.play([],50,5000);
assert.ok(camera.position.equals(caught)&&controller.active,'catch-up eases back instead of cutting');
controller.update(50+1);assert.ok(camera.position.distanceTo(caught.clone().lerp(new Vector3(...HERO_SETTLED_POSITION),.5))<1e-8);
controller.update(50+2);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);assert.equal(controller.active,false);
// A snapshot, reset or Undo off hero (attract drift, staff orbit) eases back too; at hero it settles at once.
camera.position.set(-300,160,-470);controls.target.set(0,60,0);const drifted=camera.position.clone();
controller.returnHome(60);controller.update(60);assert.ok(camera.position.equals(drifted)&&controller.active&&!controls.enabled);
controller.update(62);assert.deepEqual(camera.position.toArray(),HERO_SETTLED_POSITION);assert.deepEqual(controls.target.toArray(),HERO_TARGET);assert.equal(controls.enabled,true);
controller.returnHome(70);assert.equal(controller.active,false,'already at hero: no flight');
// The landing pose is the one OrbitControls keeps (maxPolarAngle 1.42 in main.ts), so the next controls.update() cannot lift the camera.
{
  const cam=new PerspectiveCamera(42),ctl={target:new Vector3(...HERO_TARGET),enabled:true,update(){const s=new Spherical().setFromVector3(cam.position.clone().sub(ctl.target));s.phi=Math.min(s.phi,1.42);cam.position.copy(ctl.target).add(new Vector3().setFromSpherical(s));}};
  ctl.update();const flight=new HeadlineCamera(cam,ctl);flight.play([first],0);
  for(let f=0;f<=t.done*60+2;f++){const before=cam.position.clone();ctl.update();flight.update(f/60);assert.ok(cam.position.distanceTo(before)<12,`frame ${f} moves ${cam.position.distanceTo(before).toFixed(2)} m`);}
  const landed=cam.position.clone();ctl.update();assert.ok(cam.position.distanceTo(landed)<1e-6,'no lift after landing');
}
console.log('PASS: no-headline interruptions preserve the first frame in hold/fly-out and return without another fly-in.');

// Live district positions choose a covered authored shot; ties rotate, and missing positions fall back.
const point = (slot: string) => ({slot,x:0,y:0,z:0,r:1});
const picker=new HeadlineCamera(new PerspectiveCamera(42),{target:new Vector3(...HERO_TARGET),enabled:true,update(){}});
const district = {socketId:'sw' as const,focal:false,district:true};
assert.equal(picker.play([{...district,points:[point('sw:room1')]}],100),'sw:stage-rooms-east');
assert.equal(picker.play([{...district,points:[point('sw:room1'),point('sw:room4')]}],101),'sw:stage-rooms-west', 'equal coverage rotates to the least recently used stage');
assert.equal(picker.play([{...district,points:[point('sw:room4'),point('sw:court2'),point('sw:court7')]}],102),'sw:stage-courts-west', 'coverage count wins over least recent use');
assert.equal(picker.play([{...district,points:[]}],103),'sw:district');
assert.equal(picker.play([{...district,focalOnly:true,points:[point('sw:room1')]}],104),'sw:focal');

// Stages follow the live districts: every covered slot still exists (footprint filters renumber slots) and lies within the stage's frame radius of its target.
{
  const sw = new SharingDistrict(new Group()), se = new ConcentrationDistrict(new Group()), nw = new AutomationDistrict(new Group());
  const live = Object.fromEntries([
    ...nw.bays.map((p, i) => [`nw:bay${i + 1}`, p] as const), ...sw.bays.map((p, i) => [`sw:room${i + 1}`, p] as const), ...sw.courts.map((p, i) => [`sw:court${i + 1}`, p] as const),
    ...se.towers.map((p, i) => [`se:tower${i + 1}`, p] as const), ...se.pods.map((p, i) => [`se:pod${i + 1}`, p] as const),
  ]);
  for (const [stage, covered] of Object.entries(VIEWPOINT_COVERAGE)) {
    const [x, , z] = SHOTS[stage as ShotId].target;
    for (const slot of covered) {
      assert.ok(Object.hasOwn(live, slot), `${slot} is a live slot`);
      assert.ok(slot.startsWith(stage.slice(0, 3)) && Math.hypot(x - live[slot].x, z - live[slot].z) <= 220, `${stage} frames ${slot}`);
    }
  }
  assert.equal(new Set(Object.values(VIEWPOINT_COVERAGE).flat()).size, Object.values(VIEWPOINT_COVERAGE).flat().length, 'a slot belongs to one stage');
}
assert.equal(picker.play([{...district,points:[point('sw:unknown')]}],105),'sw:district');
const tie = new HeadlineCamera(new PerspectiveCamera(42),{target:new Vector3(...HERO_TARGET),enabled:true,update(){}});
const two = {...district,points:[point('sw:room1'),point('sw:room4')]};
assert.equal(tie.play([two],0),'sw:stage-rooms-east');
assert.equal(tie.play([two],1,DISPLAY_MS-101),null);
assert.equal(tie.play([two],2),'sw:stage-rooms-west','catch-up must not change rotation');
assert.equal(picker.play([{socketId:'nw' as const,focal:false,district:true,points:[point('nw:street')]}],106),'nw:district','a slot outside every stage falls back to the district shot');

// SE stage flights clear the foreground with an arc while preserving the endpoints and timing.
for (const [stage, slot, lift] of [['se:stage-east', 'se:pod4', 140], ['se:stage-south', 'se:tower3', 100]] as const) {
  const cam = new PerspectiveCamera(42), ctl = { target: new Vector3(...HERO_TARGET), enabled: true, update() {} };
  cam.position.set(...HERO_SETTLED_POSITION); const flight = new HeadlineCamera(cam, ctl);
  assert.equal(flight.play([{ socketId: 'se', focal: false, district: true, points: [point(slot)] }], 0), stage);
  flight.update(t.flyIn); assert.ok(cam.position.distanceTo(new Vector3(...HERO_SETTLED_POSITION)) < 1e-8);
  flight.update((t.flyIn + t.hold) / 2);
  const midpoint = new Vector3(...HERO_SETTLED_POSITION).lerp(new Vector3(...SHOTS[stage].position), .5); midpoint.y += lift;
  assert.ok(cam.position.distanceTo(midpoint) < 1e-8, `${stage} midpoint lift`);
  flight.update(t.hold); assert.ok(cam.position.distanceTo(new Vector3(...SHOTS[stage].position)) < 1e-8);
  flight.update((t.flyOut + t.done) / 2);
  const endPose = new Vector3(...SHOTS[stage].position).lerp(new Vector3(...SHOTS[stage].target), .07);
  const returnMid = new Vector3(...HERO_SETTLED_POSITION).lerp(endPose, .5); returnMid.y += lift;
  assert.ok(cam.position.distanceTo(returnMid) < 1e-8, `${stage} return midpoint lift`);
  flight.update(t.done); assert.ok(cam.position.distanceTo(new Vector3(...HERO_SETTLED_POSITION)) < 1e-8);
}

const outerShots: ShotId[] = NEW_LOT_QUESTIONS.flatMap(question => NEW_LOT_OPTIONS.map(option => NEW_LOT_MODELS[question][option].shot));
for (const shot of [...outerShots, 'q07:floors', 'q07:tower', 'q07:strata'] as const) {
  const office = shot.startsWith('q07:');
  const cam = new PerspectiveCamera(office ? 42 : 47, 16 / 9, .1, 18000);
  cam.position.set(...HERO_SETTLED_POSITION);
  const controls = { target: new Vector3(...HERO_TARGET), enabled: true, update() {} };
  const flight = new HeadlineCamera(cam, controls);
  flight.playShot(shot, 0);
  const anchor = new Vector3(...(SHOTS[shot].labelTarget ?? SHOTS[shot].target));
  anchor.y += LABEL_LIFT;
  for (const elapsed of office ? [3.4, 3.5, 3.8, 4, 4.2, 4.4, t.hold] : [3.5]) {
    flight.update(elapsed);
    cam.updateMatrixWorld(true);
    const tag = labelScreenPosition(anchor, cam, 1600, 900);
    assert.ok(tag.visible && tag.x > 250 && tag.x < 1100 && tag.y > 40, `${shot}: the option tag is visible at ${elapsed} s`);
  }
}
