import * as THREE from 'three';
import { DWELL_MAX_S } from '../survey/src/shared/timeJump.ts';

// Building shots (rex 2026-12-10, sample of three): a stop that has a shot list cuts inside its stay instead of gliding past the
// close-up. The leg in (TOUR_FLY_S) is the establishing shot; the stay opens on the function hero, which a 次へ at the shortest stay
// (DWELL_MIN_S) still shows whole, and cuts to the resident shot (the guest and their crowd beside it, people handling the building).
// Every shot keeps moving: the camera runs from `from` towards `to` at the pace of `span` s right up to its cut (past `to` where the
// shot is longer than its span: rex 2026-12-11, 10 s stops), eases to a stop past that (a held stay, up to 20 s) and runs back along the
// same line before the arrival (the leg in lands on that line). Untouched, a stop is 0–4 s function hero and 4–10 s resident shot, or
// 0–4 / 4–7 / 7–10 s with three shots.
// The animated mechanism's loop is cut to the same clock (src/tourBeat.ts BEAT_AT), so each shot holds whole cycles.
// Pure in `held` (s after the arrival), like the glide it replaces.

/** The stop's card fades in this long after the arrival (rex 2026-12-11; it waited for the function hero before). */
export const CARD_S = 1;
/** The function hero's length (rex 2026-12-11 for 10 s stops; 3.6 s on 4–8 s stops). */
export const HERO_S = 4;
/** The function hero's pace: it covers its line in this many seconds and runs on along it to the cut (authored for 3.6 s heroes). */
const HERO_PACE = 3.6;

/** Per stop: shots in order, each `[until (held s), from {p, t}, to {p, t}, span s, fov°, orbit?]`; the last runs on to the end of the
 *  stay. `orbit`: the camera circles the aim from `from` to `to` instead of running straight. */
export const SHOT_LISTS = {
  // Q01-A sky-port tower: from the bay side at berth height, a pod backs into its berth while its guide ring blinks (BEAT_AT);
  // then (rex 2026-12-11: the old foot shot showed a blank wall) beside the berth at its height, the same pod waiting a moment, sliding
  // out and flying off over the bay towards the far shore, the camera turning after it (on the tour it leaves at 4.5 s, src/rotationMotion.ts).
  Q01A: [
    [HERO_S, { p: [-372, 34, -22], t: [-440, 40, -84] }, { p: [-378, 35, -28], t: [-440, 40, -84] }, HERO_PACE, 44],
    [Infinity, { p: [-400, 50, -98], t: [-434, 41, -85] }, { p: [-399, 50.5, -96], t: [-420, 46, -77] }, 4.4, 35],
  ],
  // Q01-B water station: down the indoor canal, the foil boat setting down and sidestepping into its berth beside the market;
  // then from the quay among the waiting passengers, the boat lying in its berth.
  Q01B: [
    [HERO_S, { p: [-432, 11, -137], t: [-432, 8, -97] }, { p: [-432, 9.5, -131], t: [-432, 8, -97] }, HERO_PACE, 50],
    [Infinity, { p: [-460, 2.3, -132.4], t: [-432, 6, -97] }, { p: [-459, 2.3, -130.5], t: [-432, 6, -97] }, 4.4, 50],
  ],
  // Q01-C sea-ramp station: low over the water beside the ramp, the train breaking the surface with water streaming off it;
  // then from the water off the platform's end, the guest among the passengers and the train climbing in under the glass beside them.
  Q01C: [
    [HERO_S, { p: [-480, 4, -170], t: [-456, 1, -140] }, { p: [-476, 3.8, -165], t: [-456, 1, -140] }, HERO_PACE, 48],
    [Infinity, { p: [-466, 3.2, -118], t: [-460, 4, -95] }, { p: [-465, 3.2, -116], t: [-460, 4, -95] }, 4.4, 55],
  ],
  // Q02-A water terraces: from the north, the falls and the water wheels turning (continuous);
  // then from the promenade among the residents listening to the water.
  Q02A: [
    [HERO_S, { p: [-376, 12, -212], t: [-372, 12, -168] }, { p: [-370, 11, -206], t: [-372, 12, -168] }, HERO_PACE, 50],
    [Infinity, { p: [-337.4, 2.3, -178.2], t: [-372, 7, -168] }, { p: [-336, 2.3, -176], t: [-372, 7, -168] }, 4.4, 50],
  ],
  // Q02-B bay flower: at the petals' height, circling the flower (rex 2026-12-10) as a light packet runs down the beam into the aperture
  // (BEAT_AT, src/bayFlower.ts);
  // then from above (rex 2026-12-10: the job did not read from the side), the crown turning after the beam and each packet's ring
  // of light running out across the solar petals.
  Q02B: [
    [HERO_S, { p: [-110, 25, -430], t: [-175, 28, -480] }, { p: [-93.1, 21, -483.5], t: [-175, 28, -480] }, HERO_PACE, 50, 'orbit'],
    [Infinity, { p: [-143, 108, -446], t: [-175, 8, -480] }, { p: [-150, 98, -453], t: [-175, 8, -480] }, 4.4, 50],
  ],
  // Q02-C fusion plant: side-on at the tube's height, the two pulses meet and the chamber flashes (cycle 3.6 s, flash at held 2.0);
  // then from the fence walk, low, behind the guest and the residents who stopped to watch the next flash (held 5.6).
  Q02C: [
    [HERO_S, { p: [386, 25, -318], t: [312, 14, -390] }, { p: [376, 21, -332], t: [310, 14, -392] }, HERO_PACE, 40],
    [Infinity, { p: [355, 2.4, -411], t: [318, 13, -386] }, { p: [351, 2.4, -407], t: [317, 13, -385] }, 4.4, 50],
  ],
  // Q03-A drawer housing: across the forecourt at the facade's middle, a drawer carrying its car down the masts to the street;
  // then from the forecourt beside the guest, the car rolling out to its lit stop.
  Q03A: [
    [HERO_S, { p: [-107, 11, 25], t: [-107, 10, 73] }, { p: [-115, 10.5, 30], t: [-107, 9, 73] }, HERO_PACE, 46],
    [Infinity, { p: [-98, 2.3, 47], t: [-107, 7, 73] }, { p: [-100, 2.3, 48], t: [-107, 7, 73] }, 4.4, 55],
  ],
  // Q03-B engawa car housing: from the loop road's corner, a shared egg car backing down into its socket under the eave;
  // then on the engawa beside the guest, its flap dropping into a step and its roof opening into a tatami room.
  Q03B: [
    [HERO_S, { p: [-124, 6.2, 58], t: [-103, 4, 79] }, { p: [-118, 6, 54], t: [-103, 4, 79] }, HERO_PACE, 46],
    [Infinity, { p: [-110, 2.3, 58], t: [-103, 2.4, 79] }, { p: [-107.6, 2.3, 57], t: [-103, 2.4, 79] }, 4.4, 50],
  ],
  // Q03-C garden eave: low from the garden's south-west corner, the lit eave bay and the car pod pulling up under it (car loop 11 → 15 s);
  // then beside the guest's group in the garden, the caller boarding the waiting car (loop 15 → 19 s).
  Q03C: [
    [HERO_S, { p: [-131, 7, 46], t: [-105, 4, 73] }, { p: [-127, 6.2, 50], t: [-105, 3.6, 73] }, HERO_PACE, 44],
    [Infinity, { p: [-113, 2.3, 55.5], t: [-106.5, 2.4, 71.5] }, { p: [-111, 2.2, 57.5], t: [-106.8, 2.3, 71.5] }, 4.4, 46],
  ],
  // Q04-A pod tower: from the plaza's edge above the trees, circling up under the hanging rooms, the lit capsules riding the tubes
  // to the bridges (fourteen tubes out of step, so one is always docking);
  // then behind the guest on the south lawn, looking up the core to the rooms.
  Q04A: [
    [HERO_S, { p: [-370, 6, 140], t: [-407, 30, 170] }, { p: [-362, 9, 162], t: [-407, 31, 170] }, HERO_PACE, 55, 'orbit'],
    [Infinity, { p: [-413, 1.6, 125], t: [-404, 17, 165] }, { p: [-411, 1.9, 127], t: [-404, 18, 165] }, 4.4, 62],
  ],
  // Q04-B sky village: at the trunk's height, circling the tree past the platforms with a house and garden each, a cabin riding the glass
  // trunk between them;
  // then beside one family's sky garden, the house, its lawn and table in the air over the allotments.
  Q04B: [
    [HERO_S, { p: [-360, 18, 200], t: [-407, 18, 175] }, { p: [-374, 19, 214], t: [-407, 19, 175] }, HERO_PACE, 50, 'orbit'],
    [Infinity, { p: [-385, 22, 175], t: [-400, 18, 185] }, { p: [-386, 21.2, 177.6], t: [-400, 18, 185] }, 4.4, 55],
  ],
  // Q04-C five round floors: level with the floors, sliding past the open storeys and their long shared tables;
  // then on the plaza behind the guest's group, the residents at the long outdoor tables under the floors.
  Q04C: [
    [HERO_S, { p: [-372, 14, 168], t: [-407, 12, 175] }, { p: [-372, 14, 182], t: [-407, 12, 175] }, HERO_PACE, 45],
    [Infinity, { p: [-434, 1.8, 137], t: [-412, 12, 168] }, { p: [-432.5, 1.8, 135], t: [-412, 12, 168] }, 4.4, 55],
  ],
  // Q05-A reverse air conditioner (rex 2026-12-11: the whole tower first, then details, 3–4 positions): from the south over the park,
  // pushing in on the whole tower, its cool lawn ring, the crown and the heat plume;
  // then on the cool lawn at the tower's foot, tilting up from the ice-blue intake louvres along the amber heat spiral in the glass core
  // (north-west of the foot, the one patch of the lawn with open sky over it: a short stay's leg climbs out clear of the park's crowns);
  // then at the crown, the heat leaving into the plume over the city.
  Q05A: [
    [HERO_S, { p: [-216, 38, -232], t: [-210, 40, -135] }, { p: [-212, 27, -205], t: [-210, 39, -135] }, HERO_PACE, 59],
    [7, { p: [-222, 1.7, -127.8], t: [-210, 6, -136] }, { p: [-221.3, 2.6, -128.5], t: [-210, 32, -136] }, 2.4, 62],
    [Infinity, { p: [-232, 35, -156], t: [-210, 54, -135] }, { p: [-231, 37, -155], t: [-210, 60, -135] }, 2.2, 55],
  ],
  // Q05-C snow cloud: low outside the ring, circling as the snow falls from the cloud's underside onto the people in the plaza;
  // then inside the snow beside the guest, children and elders catching it.
  Q05C: [
    [HERO_S, { p: [-238, 5, -168], t: [-210, 14, -138] }, { p: [-245, 4, -150], t: [-210, 14, -138] }, HERO_PACE, 50, 'orbit'],
    [Infinity, { p: [-205, 1.6, -150], t: [-212, 6, -136] }, { p: [-203.4, 1.6, -147.7], t: [-212, 6.5, -136] }, 4.4, 55],
  ],
  // Q06-A turning-shell shelter: from across the park, the closed shell swinging round the glass terraces (on the tour the sweep runs in
  // 4 s from 0.4 s into the stay, src/rotationMotion.ts);
  // then across the plaza behind the guest, the turned shell and the glass terraces beside it.
  Q06A: [
    [HERO_S, { p: [-466.5, 14, 168.4], t: [-409, 20, 268] }, { p: [-462, 13, 166], t: [-409, 20, 268] }, HERO_PACE, 50],
    [Infinity, { p: [-462, 2.5, 205], t: [-418, 14, 262] }, { p: [-460, 2.5, 203.5], t: [-418, 14.5, 262] }, 4.4, 60],
  ],
  // Q06-B floating civic hall: low across the basin by the fishermen's boardwalk, the tide coming in: the water and the float rise
  // together up the guide pillar (2.4 m on the tour, src/rotationMotion.ts);
  // then on the boardwalk behind the guest, the float's edge still rising up the gauge on its guide pillar.
  Q06B: [
    [HERO_S, { p: [-290.6, 5, -257], t: [-230, 8, -222] }, { p: [-286, 5.4, -252], t: [-230, 8, -222] }, HERO_PACE, 50],
    [Infinity, { p: [-275, 4.5, -215], t: [-240, 6, -224] }, { p: [-276.5, 4.6, -217], t: [-240, 6.3, -224] }, 4.4, 58],
  ],
  // Q06-C vortex power station: along the guide walls, the rotors turning in their mouths under the white vortex;
  // then on the walk below the gallery, the people who came out to watch the wind.
  Q06C: [
    [HERO_S, { p: [-402.6, 10, -242.5], t: [-355, 18, -270] }, { p: [-409, 10, -258], t: [-355, 18, -270] }, HERO_PACE, 50, 'orbit'],
    [Infinity, { p: [-374, 1.7, -226], t: [-356, 10, -262] }, { p: [-372, 1.7, -225], t: [-356, 10.5, -262] }, 4.4, 55],
  ],
  // Q07-A cable floors (rex 2026-12-11: the old shots did not say what the building is for): from the south-west over the square, the
  // whole thing beside the old office blocks it replaced: floors held in the air by struts and cables, nothing stacked under them;
  // then from the market's edge looking up, the open square under the floating floors (no columns, the market where the old ground
  // floor stood) and the cables running up to them;
  // then from below against open sky, the glass lift climbing the outer strut towards the bridges (BEAT_AT: it leaves the street 0.5 s in).
  Q07A: [
    [HERO_S, { p: [250, 25, -160], t: [296, 20, -108] }, { p: [258, 23, -152], t: [296, 20, -108] }, HERO_PACE, 50],
    [7, { p: [272, 2, -82], t: [296, 16, -108] }, { p: [273, 2.2, -83.5], t: [296, 21, -108] }, 2.4, 60],
    [Infinity, { p: [322, 5, -78], t: [309, 18, -89.5] }, { p: [321.5, 6, -78.5], t: [309, 27, -89.5] }, 2.2, 55],
  ],
  // Q07-B egg-pod tower: close along the old column grid, the new egg rooms hung in the old frame;
  // then at the foot beside the guest's group, a ground pod with its door and the residents by the beds.
  Q07B: [
    [HERO_S, { p: [334, 6, -68.7], t: [302, 16, -107] }, { p: [345, 6.5, -80], t: [302, 16, -107] }, HERO_PACE, 50],
    [Infinity, { p: [328, 1.6, -90], t: [310, 8, -105] }, { p: [329.5, 1.6, -91.5], t: [310, 8.5, -105] }, 4.4, 55],
  ],
  // Q07-C added storeys: circling below the old tower, up to the new light storeys on top where the crane drones set the next slab
  // down (BEAT_AT);
  // then at the old entrance among the people going in and out.
  Q07C: [
    [HERO_S, { p: [331.4, 12, -31.8], t: [304, 50, -107] }, { p: [304, 12, -27], t: [304, 52, -107] }, HERO_PACE, 50, 'orbit'],
    [Infinity, { p: [326, 1.6, -88], t: [306, 12, -106] }, { p: [327.5, 1.6, -89.5], t: [306, 12.5, -106] }, 4.4, 55],
  ],
  // Q08-A light furnace: circling low by the pool, up the glass feed tubes to the sphere where the sparks swirl;
  // then at the pool's edge, the people in the warm water under the furnace's legs.
  Q08A: [
    [HERO_S, { p: [620, 6, -290], t: [577, 40, -251] }, { p: [628, 7, -268], t: [577, 40, -251] }, HERO_PACE, 55, 'orbit'],
    [Infinity, { p: [600, 3, -300], t: [580, 8, -262] }, { p: [597.5, 3, -299], t: [580, 8.5, -262] }, 4.4, 58],
  ],
  // Q08-B material bank: over the plaza strips, the library wall with sorted material pulsing along the glass while the forming arm
  // sets a slat (BEAT_AT);
  // then along the glass gallery, the jig flashing and the cart leaving with the bench, people on the plaza below.
  Q08B: [
    [HERO_S, { p: [577, 25, -300], t: [577, 10, -250] }, { p: [570, 22, -295], t: [577, 11, -250] }, HERO_PACE, 55],
    [Infinity, { p: [600, 10, -295], t: [585, 14, -255] }, { p: [598, 9.5, -293.5], t: [585, 14.5, -255] }, 4.4, 55],
  ],
  // Q08-C spiral hill: circling at the channel's height, the old things in the spiral trough turning from white mycelium to dark soil;
  // then on the hilltop, the vegetable beds the soil feeds and the people tending them under the trees.
  Q08C: [
    [HERO_S, { p: [515, 32, -215], t: [577, 22, -251] }, { p: [512, 31, -240], t: [577, 22, -251] }, HERO_PACE, 55, 'orbit'],
    [Infinity, { p: [560, 44, -262], t: [590, 40, -245] }, { p: [561.5, 44, -260], t: [590, 40.5, -245] }, 4.4, 60],
  ],
  // Q09-A calendar hall: from the west, side-on to the two thick walls as they lower like drawbridges into stands (BEAT_AT replays the
  // opening as the camera comes in, src/calendarHall.ts), the audience filing up the end steps and in at the door;
  // then above the lawn terraces, people climbing from the hall floor into their rows (rex 2026-12-12: they walk in from outside).
  Q09A: [
    [HERO_S, { p: [-5, 10, -318], t: [43, 12, -300] }, { p: [-3, 10.5, -314], t: [43, 12, -300] }, HERO_PACE, 50],
    [Infinity, { p: [5, 14, -335], t: [43, 6, -305] }, { p: [7.5, 14, -336], t: [43, 6.5, -305] }, 4.4, 55],
  ],
  // Q09-B reconfigurable hall (rex 2026-12-11: the old shots did not show what it does): first the whole hall from above the south
  // plaza, the glass roof over the oak floor and the rooms; then inside, from beside the stage, the floor rows rising into today's
  // tiers in front of the camera and the room walls behind them sliding to today's sizes (BEAT_AT: rows 1–9 s, walls 2.5–8 s);
  // then back above the roof, today's tiers and rooms as a whole (and so a long stop's leg starts over the roofs).
  Q09B: [
    [HERO_S, { p: [43, 30, -338], t: [45, 0, -302] }, { p: [44, 26, -334], t: [45, 0, -302] }, HERO_PACE, 50],
    [7, { p: [64.5, 3.4, -301], t: [40, 1.2, -300] }, { p: [62.5, 3, -300.3], t: [40, .6, -300] }, 4, 62],
    [Infinity, { p: [47, 30, -329], t: [48, 0, -300] }, { p: [47, 32, -331], t: [48, 0, -300] }, 2.2, 48],
  ],
  // Q09-C airship module shelf: looking up at the airship lowering a room on its winch to the shelf (BEAT_AT);
  // then in front of the shelf among the people waiting to go in, the forks drawing the room into its cell.
  Q09C: [
    [HERO_S, { p: [0, 20, -345], t: [40, 32, -310] }, { p: [4, 18, -348], t: [40, 31, -310] }, HERO_PACE, 55],
    [Infinity, { p: [55, 1.7, -345], t: [40, 12, -310] }, { p: [52.5, 1.7, -345.5], t: [40, 12.5, -310] }, 4.4, 58],
  ],
  // Q05-B breathing leaf: sinking towards the leaf's edge, the mist curtains falling from the leaves onto the people in their shade;
  // then beside the guest stretching in the mist, looking up through the glowing veins as the leaf breathes out.
  Q05B: [
    [HERO_S, { p: [-241, 14, -171], t: [-210, 13, -135] }, { p: [-235, 10.5, -164], t: [-210, 12, -135] }, HERO_PACE, 48],
    [Infinity, { p: [-223, 2.2, -157.5], t: [-212, 6, -140] }, { p: [-221.5, 2.1, -155.5], t: [-211.5, 7, -139] }, 4.4, 46],
  ],
};

/** A street shot under a roof leaves sideways before the leg climbs: from the stay's end, pose and aim slide on the level to `to`
 *  (x, z) over `s` s, starting and ending at rest relative to the shot; `leaving` (1 → 0) holds the leg's climb back
 *  (opening/tourCamera.js) until the slide is done, so the climb starts in the open.
 *  Q01-C: the platform-end shot stands under the station's canopy (roof grid 25–30 m); straight up cut through it (rex 2026-12-11). */
const EXITS = { Q01C: { to: [-500, -128], s: 1 } };

const V = a => new THREE.Vector3(...a);
const lists = Object.fromEntries(Object.entries(SHOT_LISTS).map(([key, shots]) =>
  [key, shots.map(([until, from, to, span, fov, orbit]) => ({ until, from: { p: V(from.p), t: V(from.t) }, to: { p: V(to.p), t: V(to.t) }, span, fov, orbit: !!orbit }))]));
const ring = (p, c) => ({ a: Math.atan2(p.z - c.z, p.x - c.x), r: Math.hypot(p.x - c.x, p.z - c.z) });
/** Along an arc round the aim (an orbit shot): angle, distance and height in step, the short way round. */
function arc(from, to, u) {
  const c = from.t.clone().lerp(to.t, u), a = ring(from.p, from.t), b = ring(to.p, to.t);
  const turn = Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a)), angle = a.a + turn * u, r = a.r + (b.r - a.r) * u;
  return new THREE.Vector3(c.x + Math.cos(angle) * r, from.p.y + (to.p.y - from.p.y) * u, c.z + Math.sin(angle) * r);
}

/** Whether `stop` cuts inside its stay. */
export const hasShots = stop => !!stop && !!lists[stop.question + stop.option];

/** How far along its line a shot is `s` s after it starts: steady at one line per `span` s up to its cut `length` s in, easing to a stop
 *  0.35 lines past that, and back along the line before it starts (the leg's approach) at most one line. */
function along(s, span, length) {
  const u = s / span, end = length / span;
  if (u > end) return end + .35 * (1 - Math.exp(-(u - end) / .35));
  if (u < 0) return -(1 - Math.exp(u));
  return u;
}

/** The camera `held` s after the stop's arrival, or undefined where the stop has no shot list. `stay` (s): when the stop is left; the leg
 *  out flies from the shot on screen then, which runs on past its cut instead of cutting under the leg. */
export function shotPose(stop, held, stay = Infinity) {
  const shots = stop && lists[stop.question + stop.option];
  if (!shots) return undefined;
  let start = 0, n = 0;
  while (n < shots.length - 1 && held >= shots[n].until && shots[n].until < stay) start = shots[n++].until;
  const { until, from, to, span, fov, orbit } = shots[n], u = along(held - start, span, Math.min(until, DWELL_MAX_S) - start);
  const pose = { pos: orbit ? arc(from, to, u) : from.p.clone().lerp(to.p, u), aim: from.t.clone().lerp(to.t, u), fov, shot: n };
  const exit = EXITS[stop.question + stop.option];
  if (exit && n === shots.length - 1) {
    const end = held > stay ? shotPose(stop, stay, stay).pos : pose.pos, k = THREE.MathUtils.smoothstep(held - stay, 0, exit.s);
    const slide = new THREE.Vector3(exit.to[0] - end.x, 0, exit.to[1] - end.z).multiplyScalar(k);
    pose.pos.add(slide); pose.aim.add(slide);
    pose.leaving = 1 - k;
  }
  return pose;
}
