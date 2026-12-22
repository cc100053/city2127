import { fileURLToPath } from 'node:url';
// 2027→2127 sample (pivot P1, src/timeJump.ts): the wave hides 2127-only roots outside its radius and shows the 2027 blocks there.
import assert from './assert.ts';
import './cityHooks.test.ts';
import { pedestrians, pedestrians2027 } from '../src/mobility.ts';
import { BoxGeometry, Group, type Material, Mesh, MeshBasicMaterial, MeshStandardMaterial, Scene } from 'three';
import { createTimeJump, cutState, GROUND_RINGS, is2127Root, PILLAR_HEIGHT, WAVE_ORIGIN, WAVE_REACH } from '../src/timeJump.ts';
import { cutShader, cutUniforms } from '../src/timeJumpCut.ts';

assert.ok(is2127Root('q05a-reverse-ac-2127') && is2127Root('q05-park-surround-2127') && is2127Root('sky-ring-architecture'));
assert.ok(is2127Root('drawer-housing-2127') && is2127Root('megastructures') && is2127Root('regional-air-trails'));
assert.ok(is2127Root('masterplan-2127-overlap-daiba'));
assert.ok(!is2127Root('q08-streets') && !is2127Root('q07-forecourt') && !is2127Root('fuji-civic-chassis') && !is2127Root('street-network'));

const scene = new Scene();
const at = (name: string, x: number, y: number, z: number) => {
  const root = new Group(); root.name = name;
  const mesh = new Mesh(new BoxGeometry(4, 4, 4), new MeshBasicMaterial()); mesh.position.set(x, y, z);
  root.add(mesh); scene.add(root); root.updateMatrixWorld(true); return mesh;
};
const near = at('q05a-reverse-ac-2127', WAVE_ORIGIN.x + 100, 10, WAVE_ORIGIN.z);
const far = at('q04a-suspended-pod-tower', WAVE_ORIGIN.x + 900, 10, WAVE_ORIGIN.z);
const street = at('fixed-kit', WAVE_ORIGIN.x + 900, 2, WAVE_ORIGIN.z), ring = at('fixed-kit', WAVE_ORIGIN.x, 250, WAVE_ORIGIN.z + 300);
const kept = at('street-network', WAVE_ORIGIN.x + 900, 0, WAVE_ORIGIN.z);
// The housing lots' models sit one level down, in the 'housing-background' root.
const housing = new Group(); housing.name = 'housing-background'; scene.add(housing);
const eave = at('q03c-garden-eave-housing-2127', WAVE_ORIGIN.x - 150, 10, WAVE_ORIGIN.z + 40);
housing.add(eave.parent!); housing.updateMatrixWorld(true);
const jump = createTimeJump(scene);
const shown = (mesh: Mesh) => mesh.layers.test(new Scene().layers);

jump.set(0, 10);
assert.ok(!shown(near) && !shown(far) && !shown(ring) && !shown(eave), '2027 everywhere: every 2127 root is hidden');
assert.ok(shown(street) && shown(kept), 'street furniture and the shared city stay');
const blocks = scene.getObjectByName('timejump-2027-blocks')!;
assert.ok(blocks.children.length > 0 && blocks.children.every(block => block.visible), '2027 shows a block on every land lot');
{
  // 答一題 (src/answerHolo.ts): a 2027 root under an answer's hologram draws its cut clone (which leaves the lot empty), and its own again after.
  const block = blocks.children[0] as Mesh, own = block.material;
  jump.holes([[block.position.x, block.position.z, 20, 1]]);
  jump.set(0, 10.1);
  assert.ok((block.material as MeshStandardMaterial).customProgramCacheKey().endsWith('tjcut-1') && cutUniforms.tjHoles.value[0].z === 20, 'hole: the 2027 block is cut');
  jump.holes([]);
  jump.set(0, 10.2);
  assert.ok(block.material === own && cutUniforms.tjHoles.value.every(h => h.z === 0), 'no hole: its own material again');
}

jump.set(500, 11);
assert.ok(shown(near) && !shown(far), 'the wave has passed the near root only');
// rex 2026-12-06: the front cuts a root per pixel where it stands (src/timeJumpCut.ts), no whole-root swap or rise.
jump.set(100, 11.5);
assert.ok(shown(near) && jump.partial.includes(near.parent!) && near.parent!.scale.y === 1, 'the front on the near root: shown, cut, not scaled');
assert.equal(cutUniforms.tjRadius.value, 100);
assert.ok(near.material.customProgramCacheKey().endsWith('tjcut1') && near.customDepthMaterial, 'its material and shadow carry the 2127 cut');
{
  // A surface draws its own material while it is whole, and the clone, kept up to date with it, only under the front.
  const block = blocks.children[0] as Mesh, d = Math.hypot(block.position.x - WAVE_ORIGIN.x, block.position.z - WAVE_ORIGIN.z);
  assert.ok(!near.userData.tjCut && (far.material as MeshBasicMaterial).customProgramCacheKey() === new MeshBasicMaterial().customProgramCacheKey(), 'far from the front: its own material');
  jump.set(d, 11.52);
  assert.ok((block.material as MeshStandardMaterial).customProgramCacheKey().endsWith('tjcut-1'), 'the 2027 block under the front carries the 2027 cut');
  jump.set(100, 11.55);
}
assert.equal(cutState(WAVE_ORIGIN.x + 100, WAVE_ORIGIN.z, 10, 50, 1), 'hide');
assert.equal(cutState(WAVE_ORIGIN.x + 100, WAVE_ORIGIN.z, 10, 105, -1), 'cut');
assert.equal(cutState(WAVE_ORIGIN.x + 100, WAVE_ORIGIN.z, 10, 200, -1), 'hide');
const glsl = { vertexShader: 'void main() {\n#include <project_vertex>\n}', fragmentShader: 'void main() {\n#include <dithering_fragment>\n}', uniforms: {} };
cutShader(glsl, -1);
assert.ok(glsl.vertexShader.includes('vTjXZ=tjW.xz;') && glsl.fragmentShader.includes('if(-1.0*tjD>0.)discard;') && 'tjRadius' in glsl.uniforms, 'cut GLSL');
// Only the 2027 side leaves an answer's lot empty (src/answerHolo.ts).
assert.ok(glsl.fragmentShader.includes('tjHoles[i]') && 'tjHoles' in glsl.uniforms, '2027 side: lot holes');
const glsl2127 = { vertexShader: glsl.vertexShader.replace(/^[\s\S]*?void main/, 'void main'), fragmentShader: 'void main() {\n#include <dithering_fragment>\n}', uniforms: {} };
cutShader(glsl2127, 1);
assert.ok(!glsl2127.fragmentShader.includes('tjHoles[i]'), '2127 side: no holes');
jump.set(500, 11.6);
assert.ok(!jump.partial.length || !jump.partial.includes(near.parent!));
assert.ok(scene.getObjectByName('timejump-wave')!.visible, 'the wave shows while it runs');

jump.set(WAVE_REACH, 12);
assert.ok(shown(near) && shown(far) && shown(ring) && shown(eave) && blocks.children.every(block => !block.visible), '2127 everywhere');
assert.ok(!scene.getObjectByName('timejump-wave')!.visible);
console.log('timeJump: ok');

// rex 2026-12-09: with the team's whole 2027 city in, 2027 is that city alone (and its own movers): the 2127 base and boats go too, only sea, sky and far bay stay.
{
  const { isSharedRoot } = await import('../src/timeJump.ts');
  const { PointLight, Color } = await import('three');
  assert.ok(['', 'bay-context', 'z27-movers-boats', 'timejump-wave', 'guest-character', 'holo-opening-window', 'screen-flight-fx'].every(isSharedRoot));
  assert.ok(!['fuji-civic-chassis', 'street-network', 'odaiba-environment', 'fixed-kit', 'street-cars', 'q08-streets', 'energy-city', 'water-taxis', 'water-taxi-wakes', 'bay-shuttles', 'bay-shuttle-wakes'].some(isSharedRoot));
  const scene = new Scene();
  const add = (name: string, x: number, parent: Scene | Group = scene) => {
    const root = new Group(), mesh = new Mesh(new BoxGeometry(4, 4, 4), new MeshStandardMaterial()); root.name = name; mesh.position.set(x, 2, WAVE_ORIGIN.z);
    root.add(mesh); parent.add(root); root.updateMatrixWorld(true); return mesh;
  };
  const x = WAVE_ORIGIN.x + 100, fuji = add('fuji-civic-chassis', x), street = add('fixed-kit', x), boat = add('water-taxis', x);
  const housing = new Group(); housing.name = 'housing-background'; scene.add(housing);
  const flat = add('', x, housing), light = new PointLight(); fuji.parent!.add(light);
  const jump = createTimeJump(scene), team = new Group(); team.name = 'z27-city-core';
  team.add(new Mesh(new BoxGeometry(4, 4, 4), new MeshStandardMaterial())); team.children[0].position.set(x, 2, WAVE_ORIGIN.z);
  jump.set(0, 10);
  assert.ok(shown(fuji) && scene.getObjectByName('timejump-2027-blocks'), 'until it is in (or when it fails to load) the stand-in 2027 stands');
  jump.fullCity([team]);
  assert.ok(!shown(fuji) && !shown(street) && !shown(flat) && !shown(boat) && team.visible && !scene.getObjectByName('timejump-2027-blocks'), '2027 is the team\'s city alone');
  assert.ok(light.layers.test(new Scene().layers), 'the light count never changes');
  // A model that streams into a root already measured follows it.
  const late = add('late', x); fuji.parent!.add(late.parent!);
  jump.set(0, 12);
  assert.ok(!shown(late), 'a late child is hidden with its root');
  jump.set(100, 13);
  const own = new Color('#123456');
  assert.ok(shown(fuji) && team.visible && jump.partial.includes(team), 'both eras under the front');
  jump.set(WAVE_REACH, 14);
  (fuji.material as MeshStandardMaterial).color.copy(own); (fuji.material as MeshStandardMaterial).emissiveIntensity = .25;
  assert.ok(shown(fuji) && shown(late) && !team.visible && !(fuji.material as MeshStandardMaterial).customProgramCacheKey().includes('tjcut'), '2127 draws its own materials');
  jump.set(100, 15);
  const cut = fuji.material as MeshStandardMaterial;
  assert.ok(cut.customProgramCacheKey().includes('tjcut') && cut.color.equals(own) && cut.emissiveIntensity === .25, 'the clone shows what the city did to the material since');
  jump.set(WAVE_REACH, 16); jump.warm(true); jump.set(WAVE_REACH, 17);
  assert.ok((fuji.material as MeshStandardMaterial).customProgramCacheKey().includes('tjcut') && !team.visible, 'the warm-up draws the clones of what is in sight');
  jump.warm(false); jump.set(WAVE_REACH, 18);
  assert.ok(!(fuji.material as MeshStandardMaterial).customProgramCacheKey().includes('tjcut'), 'and gives the city its own materials back');
  console.log('timeJump full 2027 city: ok');
}

// Part (b): every one of the 27 options gives a tour stop with a close-up, the guest's option text and an effect line.
const { tourStops } = await import('../src/timeJumpTour.ts');
const { loadRotationSetFile } = await import('../survey/src/survey/questionLoader.ts');
const set = loadRotationSetFile(fileURLToPath(new URL('../survey/src/survey/questions.rotation.v1.json', import.meta.url)));
for (const question of set.questions) for (const option of question.options) {
  const [stop] = tourStops(set, { [question.id]: option.id });
  assert.ok(stop, `${question.id}${option.id} has a tour stop`);
  assert.ok(stop.label === option.label.trim().replace(/[。.]$/, '') && stop.effect.endsWith('。') && stop.place, `${question.id}${option.id} copy`);
  assert.ok(stop.position.every(Number.isFinite) && stop.target.every(Number.isFinite), `${question.id}${option.id} pose`);
}
assert.equal(tourStops(set, { Q01: 'A', Q05: 'B', Q07: 'C', Q09: 'A' }).length, 4);
console.log('timeJump tour: ok');

// Part (c): the bay water carries the mirror inputs, and its fragment code guards the divide (a NaN there blooms into black blocks).
const { MIRROR_GLSL, waterMirror } = await import('../src/timeJumpMirror.ts');
assert.ok(MIRROR_GLSL.includes('mp.w > .001 ?') && waterMirror.amount.value === 0 && waterMirror.drop.value.z < 0, 'mirror off until the ending');
console.log('timeJump mirror: ok');

// Part (d), route C: the ride leaves the HAL223 pane, goes through the giant loop's centre and ends on hero.
const { ridePose, LOOP, RIDE } = await import('../src/timeJumpRide.ts');
const { HERO_SETTLED_POSITION, HERO_TARGET } = await import('../src/heroCamera.ts');
const { Vector3 } = await import('three');
const v = (a: readonly number[]) => new Vector3(...a);
assert.ok(v(ridePose(0).position).distanceTo(v([-51, 143, 59.83])) < 5, 'the ride starts at the window');
const end = ridePose(RIDE);
assert.ok(v(end.position).distanceTo(v(HERO_SETTLED_POSITION)) < .5 && v(end.target).distanceTo(v(HERO_TARGET)) < 1 && end.fov === 42, 'ends on hero');
let throughLoop = Infinity;
for (let t = 10; t < 12; t += .02) throughLoop = Math.min(throughLoop, v(ridePose(t).position).distanceTo(v(LOOP.centre)));
assert.ok(throughLoop < 8, `the ride passes through the loop's centre (${throughLoop.toFixed(1)} m)`);
for (let t = 0; t < RIDE; t += .05) assert.ok(v(ridePose(t + .05).position).distanceTo(v(ridePose(t).position)) < 25, `no jump at ${t.toFixed(2)} s`);
// Out of the glass the camera leaves at the room's pace and swells smoothly (rex 2026-12-06: no jump as the lights leave the window).
const { rideCourse } = await import('../src/timeJumpRide.ts');
const pace = (t: number) => rideCourse(t + .01).position.distanceTo(rideCourse(t - .01).position) / .02;
assert.ok(pace(.01) < 6, `leaves the glass at the room's pace (${pace(.01).toFixed(1)} m/s)`);
for (let t = .05; t < 2.5; t += .05) assert.ok(Math.abs(pace(t + .05) - pace(t)) / .05 < 200, `no surge at ${t.toFixed(2)} s`);
// rex 2026-12-06, after the reference flight: slow on the loop, fast between subjects, a long landing that runs on into hero's drift.
{
  const { heroDrift } = await import('../src/timeJumpRide.ts');
  for (let t = 7.7; t < 9.6; t += .05) assert.ok(pace(t) > 8 && pace(t) < 22, `the loop is the slowest beat at ${t.toFixed(2)} s (${pace(t).toFixed(0)} m/s)`);
  for (let t = 2.6; t < 7.2; t += .05) assert.ok(pace(t) > 35, `faster before it at ${t.toFixed(2)} s`);
  assert.ok(pace(13) > 150, 'fast over the bay');
  for (let t = 14.6; t < RIDE - .1; t += .05) assert.ok(pace(t + .05) < pace(t) + .5 && (pace(t) - pace(t + .05)) / .05 < 150, `lands without braking hard at ${t.toFixed(2)} s`);
  const drift = v(heroDrift(.5)).distanceTo(v(heroDrift(-.5)));
  assert.ok(Math.abs(pace(RIDE - .02) - drift) < 1 && drift > 5, `lands at the drift's speed (${pace(RIDE - .02).toFixed(1)} m/s)`);
  // Level on a subject, banked only where it looks along a turn; never a whip.
  const look = (t: number) => { const p = ridePose(t); return v(p.target).sub(v(p.position)).normalize(); };
  const roll = (t: number) => Math.asin(v(ridePose(t).up).dot(look(t).cross(new Vector3(0, 1, 0)).normalize())) * 180 / Math.PI;
  for (const [from, to] of [[2.4, 10.4], [14, RIDE]]) for (let t = from; t < to; t += .1) assert.ok(Math.abs(roll(t)) < .1, `level at ${t.toFixed(1)} s`);
  assert.ok(Math.abs(roll(11.8)) > 3, 'banks in the turn over the north shore');
  for (let t = 1; t < RIDE; t += .05) assert.ok(look(t).angleTo(look(t + .05)) / .05 * 180 / Math.PI < 125, `no whip at ${t.toFixed(2)} s`);
}
// P4: the dive keeps 15 m or more from the round drone-port tower west of Fuji (centre (−124, 156), r 16 m, roof 52 m; it used to pass
// 2–4 m over the roof). The browser ray probe of the whole dive (2026-12-05) found 20 m or more from every mesh over 1–4.8 s.
for (let t = 1; t < 4.5; t += .02) {
  const [x, y, z] = ridePose(t).position, out = Math.max(0, Math.hypot(x + 124, z - 156) - 16), up = Math.max(0, y - 52);
  assert.ok(Math.hypot(out, up) >= 15, `clear of the round tower at ${t.toFixed(2)} s`);
}
// rex 2026-12-08: the wave follows the ride's beats (src/timeJumpWave.ts): no step in its speed, never standing still in the frame, and the
// ride's train and airship are drawn by it on camera.
{
  const { waveRadius, WAVE_KEYS } = await import('../src/timeJumpWave.ts');
  const { trainCar, airshipAt, TRAIN, TRAFFIC_OUT } = await import('../src/timeJumpRide.ts');
  assert.ok(waveRadius(0) === 0 && waveRadius(RIDE) === WAVE_REACH, 'all 2027 at the glass, all 2127 on hero');
  for (const [t, r] of WAVE_KEYS) assert.ok(Math.abs(waveRadius(t) - r) < 1e-6, `key at ${t} s`);
  const speed = (t: number) => (waveRadius(t + .01) - waveRadius(t - .01)) / .02;
  for (let t = .35; t < 16.9; t += .05) {
    assert.ok(speed(t) > 5, `runs on at ${t.toFixed(2)} s`);
    assert.ok(Math.abs(speed(t + .05) - speed(t)) < 12 + speed(t) * .25, `no step in speed at ${t.toFixed(2)} s`);
  }
  for (let t = 8; t < 11; t += .1) assert.ok(speed(t) > 30, `still running while the ride hangs before the loop (${t.toFixed(1)} s)`);
  const out = (p: InstanceType<typeof Vector3>) => Math.hypot(p.x - WAVE_ORIGIN.x, p.z - WAVE_ORIGIN.z);
  // rex 2026-12-09: 2027's AQUA CiTY stands where the dive goes through: from its edge on the camera is inside the wave, and so is the train it chases.
  for (let t = 1.95; t < 8.5; t += .05) assert.ok(out(v(ridePose(t).position)) + 8 < waveRadius(t), `the wave is ahead of the camera at ${t.toFixed(2)} s`);
  for (let i = 0; i < TRAIN.cars; i++) assert.ok(out(trainCar(2, i)) < waveRadius(2), 'the train is there when the chase frames it');
  assert.ok(out(airshipAt(7.4)) > waveRadius(7.4) + 30 && out(airshipAt(8.4)) + 10 < waveRadius(8.4), 'and the airship as the loop frames it');
  const along = airshipAt(1).sub(airshipAt(0)).normalize();
  for (let t = 7; t < TRAFFIC_OUT; t += .05) for (let m = -30; m <= 30; m += 5)
    assert.ok(airshipAt(t).addScaledVector(along, m).distanceTo(v(ridePose(t).position)) > 45, `clear of the airship at ${t.toFixed(2)} s`);
}
console.log('timeJump ride: ok');

// P2: the server's journey clock agrees with the opening's flight constants, and its tour order with the 2127 hero shot.
{
  const { CROSS_WINDOW, ARRIVAL_ROOM_TIME } = await import('../opening/holoCamera.js');
  const shared = await import('../survey/src/shared/timeJump.ts');
  const { RIDE: rideS } = await import('../src/timeJumpRide.ts');
  assert.ok(Math.abs(shared.EXIT_S - (CROSS_WINDOW - ARRIVAL_ROOM_TIME)) < 1e-9, 'EXIT_S is the room route from the landing pose to the glass');
  assert.equal(shared.RIDE_S, rideS);
  const { tourStops } = await import('../src/timeJumpTour.ts');
  const { ROTATION_SET } = await import('../src/devRotation.ts');
  const { HERO_SETTLED_POSITION, HERO_TARGET } = await import('../src/heroCamera.ts');
  const { Vector3 } = await import('three');
  const eye = new Vector3(...HERO_SETTLED_POSITION), dir = new Vector3(...HERO_TARGET).sub(eye).normalize();
  const right = new Vector3().crossVectors(dir, new Vector3(0, 1, 0)).normalize();
  const across = (key: string) => { const [stop] = tourStops(ROTATION_SET, { [key.slice(0, 3)]: key[3] }); return new Vector3(...stop.target).sub(eye).dot(right); };
  const order = shared.TOUR_ORDER as readonly string[];
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++)
    if (order[i].slice(0, 3) !== order[j].slice(0, 3)) assert.ok(across(order[i]) <= across(order[j]), `${order[i]} before ${order[j]} left to right`);
  console.log('timeJump P2 order and clock: ok');
  // The 住民の窓 tour copy (generated into the survey package) matches the city's result copy for all 27 options.
  const { tourCopyTable } = await import('../scripts/handTourCopy.ts');
  const { TOUR_COPY } = await import('../survey/src/shared/tourCopy.ts');
  assert.deepEqual({ ...TOUR_COPY }, tourCopyTable(), 'survey/src/shared/tourCopy.ts is stale: node --experimental-strip-types scripts/handTourCopy.ts');
  assert.equal(Object.keys(TOUR_COPY).length, 27);
  console.log('timeJump hand tour copy: ok');
  // Tour card titles (rex 2026-12-11): every tour option has its own building line, distinct from the short survey option text.
  const { TOUR_TITLES } = await import('../survey/src/shared/tourTitles.ts');
  assert.deepEqual(Object.keys(TOUR_TITLES).sort(), [...order].sort(), 'one tour title per TOUR_ORDER key');
  for (const key of order) {
    const [stop] = tourStops(ROTATION_SET, { [key.slice(0, 3)]: key[3] });
    assert.equal(stop.title, TOUR_TITLES[key], `${key} stop title`);
    assert.notEqual(stop.title, stop.label, `${key} title differs from the option text`);
  }
  console.log('timeJump tour titles: ok');
  // iPad tour text (rex 2026-12-16): a short name and one plain line per option, shorter than the big screen's card.
  const { TOUR_PAD } = await import('../survey/src/shared/tourPad.ts');
  assert.deepEqual(Object.keys(TOUR_PAD).sort(), [...order].sort(), 'one iPad tour text per TOUR_ORDER key');
  for (const [key, { name, line }] of Object.entries(TOUR_PAD)) {
    assert.ok(name.length > 0 && name.length <= 14, `${key} iPad name fits one line`);
    assert.ok(line.length > 0 && line.length <= 30, `${key} iPad line stays short`);
  }
  console.log('timeJump iPad tour text: ok');
}

// P3: the masterplan faces a 2027 site replaces move into a twin mesh (src/overlapCut.ts).
{
  const { cutOverlap, inPolygon } = await import('../src/overlapCut.ts');
  const { PlaneGeometry } = await import('three');
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.ok(inPolygon(5, 5, square) && !inPolygon(15, 5, square));
  // A 40 m plane at y = 0 in 4 × 4 cells, centred on x 0, z 0: the cut square is masterplan X 0–10, Y 0–10, i.e. x 0–10, z −10–0.
  const root = new Group(), plane = new Mesh(new PlaneGeometry(40, 40, 4, 4).rotateX(-Math.PI / 2), new MeshBasicMaterial());
  plane.name = 'STATIONS'; root.add(plane);
  const total = plane.geometry.index!.count;
  const cut = cutOverlap(root, [{ name: 'box', poly: square, z: null, objects: null, islands: ['STATIONS'] }], 'masterplan-2127-overlap');
  const twin = cut.children[0] as Mesh;
  assert.equal(twin.geometry.index!.count, 6, 'one cell (two triangles) lies inside');
  assert.equal(plane.geometry.index!.count, total - 6);
  assert.ok(twin.material === plane.material && twin.geometry.attributes.position === plane.geometry.attributes.position);
  const ranged = cutOverlap(root, [{ name: 'high', poly: [[-20, -20], [20, -20], [20, 20], [-20, 20]], z: [5, 9], objects: ['STATIONS'], islands: [] }], 'x');
  assert.equal(ranged.children.length, 0, 'faces outside the z range stay');
  console.log('timeJump overlap cut: ok');
}

// Demo audit 2026-12-07: a lot model faded in after the time jump cut its root (a guest's B/C on the live tour) must reach full
// opacity: the fade follows the cut clone on the mesh, not only the owned finish it replaced.
{
  const { ownFinishes, fadeFinishes } = await import('../src/energyRuntime.ts');
  const { applyCut } = await import('../src/timeJumpCut.ts');
  const root = new Group(), mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ opacity: 1 }));
  root.add(mesh);
  const finishes = ownFinishes(root);
  fadeFinishes(finishes, 0);
  applyCut(root, 1);
  assert.notEqual(mesh.material, finishes[0].material, 'the cut put its own clone on the mesh');
  fadeFinishes(finishes, 1);
  const drawn = mesh.material as MeshStandardMaterial;
  assert.equal(drawn.opacity, 1); assert.equal(drawn.transparent, false); assert.equal(drawn.depthWrite, true);
  console.log('timeJump cut fade: ok');
}
{ // P1 pillars (WP3, rex 2026-12-12): a beam and two ground rings per lot, all hidden by buildings in front (depth-tested), the
  // rings full size at the lot as the ending lowers the beam to its seed light.
  const scene = new Scene(), jump = createTimeJump(scene);
  jump.pillars([[10, 20], [30, 40]], [1, 0], ['#ff0000', '#00ff00'], [150, 150]);
  const beams = scene.children.filter(o => o.name === 'timejump-pillar'), grounds = scene.children.filter(o => o.name === 'timejump-pillar-ground');
  assert.equal(beams.length, 4); assert.equal(grounds.length, 4);
  for (const o of [...beams, ...grounds]) assert.ok(((o as Mesh).material as Material).depthTest, `${o.name} is depth-tested`);
  assert.ok(beams[0].visible && grounds[0].visible && !beams[1].visible && !grounds[1].visible, 'level 0 hides both');
  assert.equal(beams[0].scale.y, 150, 'the ending height'); assert.equal(grounds[0].scale.x, GROUND_RINGS[1], 'rings keep their size');
  assert.ok(grounds[0].position.x === 10 && grounds[0].position.z === 20 && grounds[0].position.y < 2, 'rings on the ground at the lot');
  jump.pillars([[10, 20]], [1]);
  assert.equal(beams[0].scale.y, PILLAR_HEIGHT, 'default height');
  console.log('timeJump P1 pillars: ok');
}

// DEV camera comparisons. Sample in elapsed seconds, including the original beat clock used by the lights.
{
  const { orbLanding } = await import('../src/timeJumpOrbs.ts');
  const { cameraV2 } = await import('../opening/cameraV2.js');
  const { FUJI_EXIT } = await import('../opening/holoCamera.js');
  const { trainCar } = await import('../src/timeJumpRide.ts');
  const { waveRadius } = await import('../src/timeJumpWave.ts');
  const { Matrix4, MathUtils } = await import('three');
  const windowToCity = new Matrix4().makeRotationY(Math.PI / 2).setPosition(v(FUJI_EXIT.point));
  const frame = { windowToCity, cityToWindow: windowToCity.clone().invert(), heroPos: v(HERO_SETTLED_POSITION), heroAim: v(HERO_TARGET) };
  const distinct = new Set();
  assert.equal(cameraV2('other'), null);
  for (const id of ['A', 'B', 'C', 'A-fast']) {
    const route = cameraV2(id), end = RIDE + route.extra;
    const { rideBeat, elapsed, waveBeat } = route;
    const ring = elapsed(10.7);
    for (let i = 0; i < 4; i++) {
      const at = elapsed(orbLanding(i));
      assert.ok(Math.abs(rideBeat(at) - orbLanding(i)) < .00001 && at + .5 < end);
    }
    assert.equal(route.land + end, id === 'A-fast' ? 26 : 34);
    const arrival = (t: number) => route.arrival(t, frame).shot;
    const gaze = (t: number) => { const p = route.pose(t); return v(p.target).sub(v(p.position)).normalize(); };
    if (id === 'A-fast') {
      // One acceleration, then coast down through the pane. A second surge
      // between the sphere and window was visible even with continuous poses.
      let prev = arrival(0), speed = 0, slowing = false;
      for (let i = 1; i <= 6 * 120; i++) {
        const shot = arrival(i / 120), next = shot.pos.distanceTo(prev.pos) * 120;
        if (next < speed) slowing = true;
        assert.ok(!slowing || next <= speed + .001, `unexpected surge at ${i / 120}s`);
        assert.ok(Math.abs(next - speed) * 120 < 620);
        assert.ok(MathUtils.radToDeg(shot.dir.angleTo(prev.dir)) * 120 < 48);
        assert.ok(Math.abs(shot.fov - prev.fov) * 120 < 20);
        prev = shot;
        speed = next;
      }
      assert.ok(slowing && speed < 6);
    }
    assert.ok(arrival(0).pos.distanceTo(frame.heroPos) < .001);
    assert.ok(arrival(route.entry).local.distanceTo(new Vector3(0, 1.4, 0)) < .001);
    assert.ok(arrival(route.land).local.distanceTo(route.room(.6).pos) < .001);
    assert.ok(route.room(7).pos.applyMatrix4(windowToCity).distanceTo(v(route.pose(0).position)) < .001);
    assert.ok(route.room(7).dir.transformDirection(windowToCity).angleTo(gaze(0)) < .001);
    assert.ok(v(route.pose(ring).position).distanceTo(v(LOOP.centre)) < .001);
    assert.ok(v(route.pose(end).position).distanceTo(frame.heroPos) < .001 && v(route.pose(end).target).distanceTo(frame.heroAim) < .001);
    distinct.add(route.pose(elapsed(2.9)).position.map(Math.round).join());
    let wave = 0, covered = false, closest = Infinity, peak = 0, pan = 0;
    for (let n = 0; n <= end * 60; n++) {
      const t = n / 60, beat = rideBeat(t), pos = v(route.pose(t).position);
      assert.ok(Math.abs(elapsed(beat) - t) < .00001);
      assert.ok(route.course(beat).position.distanceTo(pos) < .002);
      const radius = waveRadius(waveBeat(t));
      assert.ok(radius >= wave);
      wave = radius;
      const inside = wave > Math.hypot(pos.x - WAVE_ORIGIN.x, pos.z - WAVE_ORIGIN.z);
      assert.ok(!covered || inside);
      covered = inside;
      if (beat < 5) for (let i = 0; i < 6; i++) closest = Math.min(closest, pos.distanceTo(trainCar(beat, i)));
      const turn = MathUtils.radToDeg(gaze(t).angleTo(gaze(t + 1 / 60)));
      peak = Math.max(peak, turn * 60);
      if (t >= ring - .00001 && t < ring + 3 - .00001) pan += turn;
    }
    assert.ok(covered && closest > 7 && peak < 60 && pan < 120);
    console.log('Camera V2', id, { closest, peak, pan });
  }
  assert.equal(distinct.size, 3);
}


// The Studio cast belongs to the future even when a shared street survives in the fallback.
{
  const city = new Scene(), pavement = new Group();
  pavement.name = 'street-network';
  city.add(pavement);
  const future = pedestrians(pavement, 4, 'resting-people');
  const today = new Group();
  today.name = 'z27-movers-people';
  const original = pedestrians2027(today, 4, 'z27-people');
  // Four bodies mixed in the group (src/residentCrowd.ts residentBodies): one fleet each, one person each here.
  const meshes = future.meshes, [mesh] = meshes;
  assert.equal(meshes.length, 4);
  assert.ok(meshes.every(m => m.geometry.hasAttribute('joint') && m.geometry.hasAttribute('fabric')));
  assert.ok(original.meshes.every(m => !m.geometry.hasAttribute('joint')));
  future.gait(1, 0, 0, 1);
  future.flush();
  assert.equal(meshes.filter(m => m.geometry.getAttribute('gait').getW(0) === 1).length, 1, 'person 1 sits in their own fleet');
  const wave = createTimeJump(city);
  wave.set(0, 1);
  assert.ok(meshes.every(m => !shown(m)) && pavement.layers.isEnabled(0));
  wave.set(50, 2);
  wave.fullCity([today]);
  wave.set(0, 3);
  assert.ok(!shown(mesh) && today.visible);
  wave.set(WAVE_REACH, 4);
  assert.ok(meshes.every(m => shown(m)) && !today.visible);
}
