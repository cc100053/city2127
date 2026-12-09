// Surroundings-27 (docs/handoffs/surroundings-27.md): the ground of each polished model is walkable without a step, people's routes
// stay on it and clear of what stands there, and the year ring is whole.
import assert from './assert.ts';
import { Q01A_BEDS, Q01A_BERTHS, Q01A_OUTLINE, Q01A_ROUTES, q01aGround } from '../src/q01aHarbour.ts';
import { eastOf, Q01B_BEDS, Q01B_OUTLINE, Q01B_ROUTES, Q01B_TABLES, q01bGround } from '../src/q01bLanding.ts';
import { offGlass, Q01C_BEDS, Q01C_KIOSK, Q01C_OUTLINE, Q01C_PAVING, Q01C_ROUTES, Q01C_TABLES, q01cGround } from '../src/q01cLine.ts';
import { Q08A_EDGE, Q08A_EDGES, q08aGround, Q08A_ROUTES, Q08A_SLABS } from '../src/q08aWalks.ts';
import { hillFoot, Q08C_BEDS, q08cGround, Q08C_RINGS, Q08C_ROUTES, Q08C_TABLES } from '../src/q08cPlots.ts';
import { Q08B_ROUTES, Q08B_TABLES, q08bGround } from '../src/q08bYard.ts';
import { avenue, DAYS, dayAngle, Q09A_BANNERS, Q09A_CENTRE, Q09A_RISING, Q09A_ROUTES, Q09A_STALLS, q09aGround, RING, STALL_R, TODAY } from '../src/q09aCourt.ts';
import { hallDistance, Q09B_OUTLINE, Q09B_ROOMS, Q09B_ROUTES, Q09B_TABLES, Q09B_TREES, q09bGround, ROOM } from '../src/q09bCourt.ts';
import { Q09C_OUTLINE, Q09C_PLOTS, Q09C_ROUTES, Q09C_TABLES, q09cGround } from '../src/q09cCourt.ts';
import { Q07_PITS, Q07_REACH, q07Level } from '../src/q07Ground.ts';
import { tidalEdge } from '../src/amphibiousShore.ts';
import { HYDRO_WALK } from '../src/hydroTerrace.ts';
import { movePoint } from '../src/lotPlacement.ts';
import { Q06_B_PIVOT } from '../src/q06ShoreSite.ts';
import { Q06C_PIER } from '../src/rotationLotModels.ts';
import { apronLevel, BLOCK_Y } from '../src/laneApron.ts';
import { Q03A_BAY, Q03A_COURT, q03aForecourt, q03aLit, Q03A_ROUTES, Q03A_STOPS, Q03A_TABLES, q03bEngawa, Q03B_DECK, Q03B_DECKS, Q03B_ROUTES, q03cPaths, Q03C_BAYS, Q03C_ROUTES } from '../src/q03Courts.ts';
import { Q03B_TABLES, Q03C_TABLES, q03Surface, Q03_FRONT } from '../src/q03Ground.ts';
import { basketHeight, Q04B_BED, q04bBed, q04bGardens, Q04B_HOISTS, Q04B_ROUTES, Q04B_TABLES, Q04C_DOORS, Q04C_OPEN, Q04C_ROUTES, Q04C_TABLE, q04cTable, Q04C_TREES, Q04_CENTRE, q04Ground } from '../src/q04Courts.ts';
import { Q06A_CENTRE, Q06A_DECK, Q06A_RAMPS, q06aReadyGround, Q06A_ROUNDS, Q06A_ROUTES, Q06A_SQUARE, q06aGround, q06aSurface } from '../src/q06aGround.ts';
import { q06cArm, Q06C_BANDS, Q06C_CENTRE, Q06C_FIXED, Q06C_KITES, Q06C_PATHS, Q06C_ROUTES, q06cSpiral } from '../src/q06cSpiral.ts';
import { channelQuads, Q02A_BEDS, Q02A_CHANNEL, q02aChannel, Q02A_CROSSINGS, q02aGround, Q02A_REACHES, Q02A_ROUTES, Q02A_WALK, Q02A_WALK_WATER } from '../src/q02aChannel.ts';
import { q06bDeck, q06bLevel, Q06B_CENTRE, Q06B_PATH, Q06B_RING, Q06B_ROUTES, Q06B_STEPS, q06bWalk } from '../src/q06bWalk.ts';
import { shoreDistance } from '../src/shoreBank.ts';
import { Q07A_GAMES, Q07A_ROUTES, Q07A_STALLS, Q07A_TABLES, Q07B_CRADLE, Q07B_CRADLES, Q07B_ROUTES, Q07C_ROUTES, Q07_FEET } from '../src/q07Courts.ts';
import { POD_TOWER } from '../src/layout.ts';
import { GUEST_ANCHORS } from '../src/guestAnchors.ts';
import { routeLoop, type Route } from '../src/routeWalkers.ts';
import { editIslands, islands } from '../src/meshIslands.ts';
import { Mesh, Object3D, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { depthIn, drapedPolygon, type P2 } from '../src/drapedGround.ts';
import { pathDistance } from '../src/groundKit.ts';

/** Walks every route: no step over `rise` m in 0.25 m, and `clear` holds at each point. */
function walk(name: string, routes: readonly Route[], y: (x: number, z: number) => number, rise: number, clear: (x: number, z: number, at: string) => void) {
  routes.forEach(({ path }, r) => {
    const { total, at } = routeLoop(path);
    for (let d = 0; d < total; d += .25) {
      const a = at(d), b = at(d + .25), where = `${name} route ${r} (${a.x.toFixed(1)}, ${a.z.toFixed(1)})`;
      assert.ok(Math.abs(y(b.x, b.z) - y(a.x, a.z)) <= rise, `${where}: no step`);
      clear(a.x, a.z, where);
    }
  });
}
const within = (poly: readonly P2[], x: number, z: number) => { let hit = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, az] = poly[i], [bx, bz] = poly[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit; } return hit; };

walk('Q01-A', Q01A_ROUTES, q01aGround, .05, (x, z, at) => {
  assert.ok(within(Q01A_OUTLINE, x, z) || Math.abs(q01aGround(x, z) + .19) < .06, `${at}: on the apron, or on the promenade it meets`);
  for (const [bx, bz] of Q01A_BERTHS) assert.ok(Math.hypot(x - bx, z - bz) > 3, `${at}: off the berth`);
  for (const [bx, bz, yaw, length, width] of Q01A_BEDS) {
    const dx = x - bx, dz = z - bz, along = dx * Math.sin(yaw) + dz * Math.cos(yaw), across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    assert.ok(Math.abs(along) > length / 2 + .2 || Math.abs(across) > width / 2 + .5, `${at}: off the seat bed`);
  }
});
const off = (x: number, z: number, at: string, spots: readonly (readonly [number, number, number])[]) => { for (const [u, v, r] of spots) assert.ok(Math.hypot(x - u, z - v) > r, `${at}: ${r} m off (${u}, ${v})`); };
const offBeds = (beds: readonly (readonly number[])[], x: number, z: number, at: string) => {
  for (const [bx, bz, yaw, length, width] of beds) { const dx = x - bx, dz = z - bz; assert.ok(Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) > length / 2 + .2 || Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) > width / 2 + .5, `${at}: off the seat bed`); }
};
// Q01-B: the slope to the doors has no step; the flight's side may rise as a stair does (0.15 m in 0.42 m), and only there.
walk('Q01-B', Q01B_ROUTES, q01bGround, .1, (x, z, at) => {
  assert.ok(within(Q01B_OUTLINE, x, z) || Math.abs(q01bGround(x, z) + .19) < .06, `${at}: on the apron, or on the promenade it meets`);
  offBeds(Q01B_BEDS, x, z, at);
  if (eastOf(x, z) < -.5) assert.ok(Math.hypot(q01bGround(x + .1, z) - q01bGround(x - .1, z), q01bGround(x, z + .1) - q01bGround(x, z - .1)) / .2 < 1 / 11.8, `${at}: no steeper than 1:12`);
  if (z < -26.4 && z > -39.4) assert.ok(Math.abs(eastOf(x, z)) > 1.6, `${at}: off the planted divider`);
  for (const [tx, tz] of Q01B_TABLES) assert.ok(Math.hypot(x - tx, z - tz) > 1.5, `${at}: off the tables`);
});
// Q01-C: the routes stay on the apron, cross the glass only between the beds, and the deck closes up to the station's own paving.
const offLine = (x: number, z: number, at: string) => {
  assert.ok(within(Q01C_OUTLINE, x, z) || Math.abs(q01cGround(x, z) + .19) < .06, `${at}: on the apron, or on the promenade it meets`);
  offBeds(Q01C_BEDS, x, z, at);
  for (const [tx, tz] of Q01C_TABLES) assert.ok(Math.hypot(x - tx, z - tz) > 1.5, `${at}: off the tables`);
  assert.ok(Math.hypot(x - Q01C_KIOSK[0], z - Q01C_KIOSK[1]) > 2.4, `${at}: off the kiosk`);
};
walk('Q01-C', Q01C_ROUTES, q01cGround, .05, (x, z, at) => { offLine(x, z, at); assert.ok(offGlass(x, z) > 0 || Math.abs(z + 48) < 1.2, `${at}: on the glass only at the crossing`); });
for (const x of [Q01C_PAVING[0] - .1, Q01C_PAVING[1] + .1]) for (let z = -109; z < -69; z += 4) assert.ok(within(Q01C_OUTLINE, x, z), `Q01-C deck beside the station at (${x}, ${z})`);
{ const [x, gy, z] = GUEST_ANCHORS.Q01C.at; offLine(x, z, 'Q01C guest'); assert.ok(Math.abs(gy - q01cGround(x, z)) < .05, 'Q01C guest feet on the deck'); }
walk('Q08-B', Q08B_ROUTES, q08bGround, .05, (x, z, at) => {
  assert.ok(Math.hypot(x, z) < 96.6, `${at}: inside the ring street's kerb`);
  for (const [tx, tz] of Q08B_TABLES) assert.ok(Math.hypot(x - tx, z - tz) > 1.6, `${at}: off the tables`);
});
walk('Q09-A', Q09A_ROUTES, q09aGround, .05, (x, z, at) => {
  for (const a of [...Q09A_STALLS, Q09A_RISING]) assert.ok(Math.hypot(x - Q09A_CENTRE[0] - Math.cos(a) * STALL_R, z - Q09A_CENTRE[1] - Math.sin(a) * STALL_R) > 1.9, `${at}: off the stalls`);
  for (const [bx, bz] of Q09A_BANNERS) assert.ok(Math.hypot(x - bx, z - bz) > .5, `${at}: off the banner posts`);
});
// Q09-B: routes keep off the hall, the rooms, tables and trees; the guest too. Q09-C: off the plots in use.
const offSets = (x: number, z: number, at: string) => {
  assert.ok(hallDistance(x, z) > .3, `${at}: off the hall`);
  for (const r of Q09B_ROOMS) { const dx = x - r.x, dz = z - r.z, d = dx * Math.sin(r.yaw) + dz * Math.cos(r.yaw), w = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw); assert.ok(Math.abs(d) > ROOM[1] / 2 + .4 || Math.abs(w) > ROOM[0] / 2 + .4, `${at}: off the rooms`); }
  for (const [tx, tz] of Q09B_TABLES) assert.ok(Math.hypot(x - tx, z - tz) > 1.5, `${at}: off the tables`);
  Q09B_TREES.forEach(([tx, tz], i) => assert.ok(Math.hypot(x - tx, z - tz) > (i > 3 ? 2.2 : 1.2), `${at}: off the trees`));
};
// Q08 in the GLB's frame: from the street's kerb in without a step, no steeper than 1:12, clear of what stands there and of the guest's camera.
const far = (x: number, z: number, r: number, deg: number) => Math.hypot(x - Math.cos(deg * Math.PI / 180) * r, z - Math.sin(deg * Math.PI / 180) * r);
walk('Q08-A', Q08A_ROUTES, q08aGround, .022, (x, z, at) => {
  const r = Math.hypot(x, z), a = Math.atan2(z, x) * 180 / Math.PI;
  assert.ok(r > 52.1 && r < 96.6, `${at}: between the benches and the kerb`);
  for (const s of Q08A_EDGES) assert.ok(r < Q08A_EDGE[0] - .3 || r > Q08A_EDGE[1] + .3 || Math.abs((a - s + 540) % 360 - 180) > 2.8, `${at}: off the warm edges`);
  for (const s of Q08A_SLABS) assert.ok(r < 57.5 || r > 60.2 || Math.abs((a - s + 540) % 360 - 180) > 5.6, `${at}: off the warm slabs`);
  assert.ok(far(x, z, 56.8, 165.4) > 2 && far(x, z, 47.8, 165.4) > 2, `${at}: clear of the guest and the street camera`);
});
walk('Q08-C', Q08C_ROUTES, q08cGround, .022, (x, z, at) => {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), off = Math.abs(Math.sin(a * 2)) * r / 2; // metres from the nearest lot axis, near it
  assert.ok(r > hillFoot(a) + .3 && r < 96.6, `${at}: outside the hill`);
  for (const [r0, r1] of Q08C_RINGS) assert.ok(r < r0 - .3 || r > r1 + .3 || off < 2.2, `${at}: off the plots`);
  for (const [r0, r1, a0, a1] of Q08C_BEDS) { const deg = (a * 180 / Math.PI + 360) % 360; assert.ok(r < r0 - .3 || r > r1 + .3 || deg < a0 - .4 || deg > a1 + .4, `${at}: off the small beds`); }
  for (const [tx, tz] of Q08C_TABLES) assert.ok(Math.hypot(x - tx, z - tz) > 1.5, `${at}: off the tables`);
  assert.ok(far(x, z, 74.4, 132.3) > 2 && far(x, z, 65.4, 132.3) > 2, `${at}: clear of the guest and the street camera`);
});
walk('Q09-B', Q09B_ROUTES, q09bGround, .06, offSets);
const offPlots = (x: number, z: number, at: string) => { for (const [tx, tz] of Q09C_TABLES) assert.ok(Math.hypot(x - tx, z - tz) > 1.5, `${at}: off the tables`); for (const [px, pz] of Q09C_PLOTS) assert.ok(Math.max(Math.abs(x - px), Math.abs(z - pz)) > 4.4, `${at}: off the plots`); };
walk('Q09-C', Q09C_ROUTES, q09cGround, .06, offPlots);
for (const [id, outline, y, off] of [['Q09B', Q09B_OUTLINE, q09bGround, offSets], ['Q09C', Q09C_OUTLINE, q09cGround, offPlots]] as const) {
  const [x, gy, z] = GUEST_ANCHORS[id].at; off(x, z, `${id} guest`); assert.ok(within(outline, x, z), `${id} guest on the court`); assert.ok(Math.abs(gy - y(x, z) - .04) < .02, `${id} guest feet on the ground: ${(y(x, z) + .04).toFixed(2)}`);
}
// The court meets the avenue's footway (0.23 m) level along its front, and the day ring never runs out onto it.
for (let x = 34.2; x < 80; x += 2) { const z = -268.5 - (x - 44.3) * .555 / .832; assert.ok(Math.abs(q09aGround(x, z) - .23) < .02, `court meets the avenue at x ${x}`); }
for (let d = 0; d < DAYS; d++) { const a = dayAngle(d); assert.ok(avenue(Q09A_CENTRE[0] + Math.cos(a) * (RING + .5), Q09A_CENTRE[1] + Math.sin(a) * (RING + .5)) > 0, `day ${d} on the court`); }
// The guest stands on today's stone.
const today = dayAngle(TODAY), { at } = GUEST_ANCHORS.Q09A;
assert.ok(Math.hypot(at[0] - Q09A_CENTRE[0] - Math.cos(today) * RING, at[2] - Q09A_CENTRE[1] - Math.sin(today) * RING) < .3, 'guest on today');
// A draped outline cut back by `keep`: a 4 m square trimmed to 0.5 m inside its edge covers 3 x 3 m.
{
  const square: P2[] = [[0, 0], [4, 0], [4, 4], [0, 4]], p = drapedPolygon(square, () => 0, 0, .5, (x, z) => depthIn(square, x, z) - .5).getAttribute('position');
  let area = 0;
  for (let i = 0; i < p.count; i += 3) area += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i)) - (p.getX(i + 2) - p.getX(i)) * (p.getZ(i + 1) - p.getZ(i))) / 2;
  assert.ok(Math.abs(area - 9) < .01, `trimmed area ${area}`);
  assert.equal(depthIn(square, 2, 2), 2); assert.equal(depthIn(square, 6, 2), -2);
}
// One piece of a merged mesh moves, another is left out, the third stays.
{
  const mesh = new Mesh(mergeGeometries([0, 10, 20].map(x => new PlaneGeometry(1, 1).translate(x, 0, 0))));
  assert.equal(islands(mesh).length, 3);
  editIslands(mesh, { drop: c => c.x > 15, shift: c => c.x > 5 ? new Vector3(0, 3, 0) : undefined });
  assert.deepEqual(islands(mesh).map(i => i.centre.toArray().map(v => Math.round(v * 100) / 100)), [[0, 0, 0], [10, 3, 0]]);
}
// The Q07 stone meets the avenue footway and the block paving flush, is never steeper than 1:12 off the platform, and its pits lie inside it, off the link.
{
  const { halfWidth: W, halfDepth: D, walkEnd, walkY, walkHalfWidth, y } = POD_TOWER, { side, back } = Q07_REACH;
  for (let u = -W; u <= W; u += 4) { assert.ok(Math.abs(q07Level(u, walkEnd) - walkY) < .001, `footway at u ${u}`); assert.ok(Math.abs(q07Level(u, -D - back) + .35) < .001, `block at u ${u}`); assert.equal(q07Level(u, 0), y); }
  for (let v = -D; v <= walkEnd; v += 2) for (const s of [-1, 1]) {
    assert.ok(Math.abs(q07Level(s * (W + side), v) + .35) < .001, `block at v ${v}`);
    assert.ok((q07Level(s * W, v) + .35) / side <= 1 / 12 + .001, `side slope at v ${v}`);
  }
  for (const [u, v] of Q07_PITS) assert.ok(Math.abs(u) < W + side - 1 && v > -D - back + 1 && v < walkEnd - 1 && (v < 0 || Math.abs(u) > walkHalfWidth + 1), `pit ${u}, ${v}`);
}
// Paving rises to a raised lane: level with its edge, 1:12.5 down to the block, and flat beyond.
{
  const level = apronLevel([[[0, .034, 0], [20, .034, 0]]], 3.1);
  assert.ok(Math.abs(level(10, 3.1) - .034) < 1e-9); assert.ok(Math.abs(level(10, 4.35) + .066) < 1e-9); assert.equal(level(10, 12), BLOCK_Y);
}
// The three ways ashore (Q02-A walk, Q06-B lift, Q06-C pier) pass over the shore walk's raised kerb and end flush on its paving, step-free.
{
  const shore = tidalEdge(); shore.updateMatrixWorld(true);
  const { foot, lift } = Q06_B_PIVOT, land = (x: number, y: number) => { const [wx, wz] = movePoint('q06b', x, foot[2]); return [wx, y, wz] as const; };
  const ends = { Q02A: [HYDRO_WALK.to, HYDRO_WALK.foot], Q06B: [land(foot[0] - 2.06, lift[1]), land(foot[0], foot[1])], Q06C: [Q06C_PIER.kerb, Q06C_PIER.foot] } as const;
  for (const [id, [top, end]] of Object.entries(ends)) {
    const hit = new Raycaster(new Vector3(end[0], 3, end[2]), new Vector3(0, -1, 0)).intersectObject(shore, true)[0];
    assert.ok(hit && Math.abs(hit.point.y - end[1]) < .02, `${id} ends on the shore walk`);
    assert.ok(top[1] > .11 && (top[1] - end[1]) / Math.hypot(end[0] - top[0], end[2] - top[2]) < 1 / 12, `${id} ramp clears the kerb and is step-free`);
  }
}
// Q07: people keep off what each building puts on the stone, 2 m clear of the street view and 1 m of the guest. Platform metres.
{
  const level = (u: number, v: number) => q07Level(u, v);
  walk('Q07-A', Q07A_ROUTES, level, .05, (u, v, at) => {
    off(u, v, at, [[-32.6, -1, 2], [-23.8, .7, 1], [0, 24, 2.4], ...Q07_FEET.map(([a, b]) => [a, b, 2.9] as const), ...Q07A_GAMES.map(([a, b]) => [a, b, 1.6] as const)]);
    for (const [a, b, turn] of Q07A_TABLES) { const [hu, hv] = turn ? [1.3, 2.9] : [2.9, 1.3]; assert.ok(Math.abs(u - a) > hu || Math.abs(v - b) > hv, `${at}: off the table at (${a}, ${b})`); }
    for (const [a, b] of Q07A_STALLS) assert.ok(Math.abs(u - a) > 1.1 || Math.abs(v - b) > 1.7, `${at}: off the stall at (${a}, ${b})`);
  });
  walk('Q07-B', Q07B_ROUTES, level, .05, (u, v, at) => off(u, v, at, [[19.9, 34.7, 2], [16.3, 26.5, 1], ...Q07B_CRADLES.map(([a, b]) => [a, b, Q07B_CRADLE + .3] as const)]));
  walk('Q07-C', Q07C_ROUTES, level, .05, (u, v, at) => off(u, v, at, [[19, 33.2, 2], [15.1, 25.1, 1]]));
}
// Q03: guests stand on the paving beside the lane; people cross it only where no car drives; the raised crossings meet deck and block at 1:12 or less.
{
  const plan = (id: 'Q03A' | 'Q03B' | 'Q03C') => { const [x, y, z] = GUEST_ANCHORS[id].at; return [-104 - x, z - 81, y] as const; };
  const houses = [['Q03A', [], Q03A_ROUTES, [4.3, -28.2]], ['Q03B', Q03B_TABLES, Q03B_ROUTES, [-5.5, -21.9]], ['Q03C', Q03C_TABLES, Q03C_ROUTES, [10.9, -22]]] as const;
  for (const [id, tables, routes, camera] of houses) {
    const [gx, gy, level] = plan(id);
    assert.ok(gy < Q03_FRONT.out, `${id} off the lane`); assert.ok(Math.abs(q03Surface(gx, gy, tables) + .04 - level) < .01, `${id} on the paving`);
    walk(id, routes, (x, y) => q03Surface(x, y, tables), .05, (x, y, at) => {
      assert.ok(Math.hypot(x - camera[0], y - camera[1]) > 2, `${at}: clear of the street view`); assert.ok(Math.hypot(x - gx, y - gy) > 1, `${at}: clear of the guest`);
      if (id === 'Q03A') for (const [a, b] of Q03A_STOPS) assert.ok(Math.abs(x - a) > Q03A_BAY[0] || y < b - Q03A_BAY[1], `${at}: off the cars' way`);
      if (id === 'Q03A') for (const [a, b] of Q03A_TABLES) assert.ok(Math.hypot(x - a, y - b) > 1.7, `${at}: off the game`);
      if (id === 'Q03B') { if (y > Q03_FRONT.out) assert.ok(Math.abs(x - Q03B_DECKS[0]) < 1.9, `${at}: over the car-free crossing`); for (const d of Q03B_DECKS) assert.ok(Math.abs(x - d) > Q03B_DECK.half || y < Q03B_DECK.far - .3 || y > Q03B_DECK.far + 4, `${at}: off the seats`); }
      if (id === 'Q03C') { assert.ok(y < Q03_FRONT.out, `${at}: off the lane`); for (const [a, b] of Q03C_BAYS) assert.ok(Math.hypot(x - a, y - b) > 2.2, `${at}: off the bay`); }
    });
    for (const c of tables) { assert.ok(Math.abs(q03Surface(c, -12, tables) - .15) < 1e-9, `${id} crossing at deck height`); for (let y = -15.6; y > -19; y -= .25) assert.ok((q03Surface(c, y, tables) - q03Surface(c, y - .25, tables)) / .25 < 1 / 12, `${id} crossing step-free at ${y}`); }
  }
  for (const s of Q03A_STOPS) assert.ok(depthIn(Q03A_COURT, ...s) > 4, 'the stop lies on the forecourt');
  for (let t = 0; t < 48; t++) { assert.equal(q03aLit(t, 1), q03aLit(t + 24, 0)); if (t >= 17 && t <= 32) assert.ok(q03aLit(t, 0), `lit while its car is out, ${t} s`); }
  for (const build of [q03aForecourt, q03bEngawa, q03cPaths]) build().traverse(o => { if (o instanceof Mesh) { const p = o.geometry.attributes.position.array; assert.ok(p.length && Number.isFinite(p[0]), `${build.name}: ${o.name} has ground`); } });
}
// Q04-B and C: people walk between the beds and through the table's openings, clear of trunk, columns, street view and guest; baskets stay on their line.
{
  const from = (x: number, z: number) => [x - Q04_CENTRE.x, z - Q04_CENTRE.z] as const, polar = (x: number, z: number) => [Math.hypot(x, z), (Math.atan2(z, x) * 180 / Math.PI + 360) % 360] as const;
  const on = (r: number, d: number) => [Math.cos(d * Math.PI / 180) * r, Math.sin(d * Math.PI / 180) * r] as const;
  for (const id of ['Q04B', 'Q04C'] as const) { const [x, y, z] = GUEST_ANCHORS[id].at, g = q04Ground(...from(x, z)); assert.ok(Math.abs(y - g) < .08, `${id} guest on the ground: ${y} over ${g}`); }
  const guest = (id: 'Q04B' | 'Q04C') => { const [x, , z] = GUEST_ANCHORS[id].at; return [...from(x, z), 1] as const; };
  const bedAt = (x: number, z: number) => { const [r, d] = polar(x, z); return r < Q04B_BED.r0 || r > Q04B_BED.r1 ? -1 : Array.from({ length: 20 }, (_, k) => k).findIndex(k => { const [a, b] = q04bBed(k, r); return d > a && d < b; }); };
  walk('Q04-B', Q04B_ROUTES, q04Ground, .05, (x, z, at) => {
    off(x, z, at, [[...from(-425.79, 126.81), 2], guest('Q04B'), [0, 0, 12.2], ...Q04B_TABLES.flatMap(d => [-9, 0, 9].map(q => [...on(14.1, d + q), 1.9] as const))]);
    assert.equal(bedAt(x, z), -1, `${at}: between the beds`);
  });
  walk('Q04-C', Q04C_ROUTES, q04Ground, .05, (x, z, at) => {
    off(x, z, at, [[...from(-431.83, 135.72), 2], guest('Q04C'), [0, 21, 2.6], [0, -21, 2.6], ...Q04C_TREES.map(([r, d]) => [...on(r, d), 2.2] as const)]);
    const [r, d] = polar(x, z); if (Math.abs(r - Q04C_TABLE.r) < 1.4) assert.ok(Q04C_OPEN.some(([a, b]) => { const q = (d - a + 720) % 360, m = 1 / r * 180 / Math.PI; return q > m && q < b - a - m; }), `${at}: through an opening`);
  });
  for (const x of Q04C_DOORS.x) walk('Q04-C door', Q04C_ROUTES, q04Ground, .05, (a, b, at) => off(a, b, at, [[x, Q04C_DOORS.z - 1, 1.5]]));
  Q04B_HOISTS.forEach(([x, z, high], i) => { assert.ok(bedAt(x, z) >= 0, `basket ${i} comes down in a bed`); for (let s = 0; s < 120; s++) { const y = basketHeight(s, i); assert.ok(y > q04Ground(x, z) + .9 && y < high - .4, `basket ${i} at ${s} s`); } });
  for (const build of [q04bGardens, q04cTable]) build(new Object3D()).traverse(o => { if (o instanceof Mesh) { const p = o.geometry.attributes.position.array; assert.ok(p.length && Number.isFinite(p[0]), `${build.name}: ${o.name} has ground`); } });
}
// Q06-A: step-free over the rail on both sides, the deck clear of the bogies at the full swing (src/rotationMotion.ts), the rounds apart on the square and off the way.
{
  const pt = (r: number, d: number) => [Math.cos(d * Math.PI / 180) * r, Math.sin(d * Math.PI / 180) * r] as const, { from, to, y } = Q06A_DECK;
  for (const [kind, low] of [['outside', undefined], ['inside', .11]] as const) { const { r0, r1, turn } = Q06A_RAMPS[kind]; for (const r of [r0 + .05, (r0 + r1) / 2, r1 - .05]) for (const [edge, s] of [[from, -1], [to, 1]] as const) {
    const step = .5, run = r * step * Math.PI / 180; for (let d = 0; d < turn - step; d += step) { const rise = q06aSurface(...pt(r, edge + s * d)) - q06aSurface(...pt(r, edge + s * (d + step))); assert.ok(rise >= 0 && rise / run <= 1 / 12 + .001, `${kind} ramp at ${r}, ${edge + s * d}: 1:${(run / rise).toFixed(1)}`); }
    const foot = pt(r, edge + s * turn); assert.ok(Math.abs(q06aSurface(...foot) - (low ?? q06aGround(...foot))) < .02, `${kind} ramp ends flush`);
  } }
  const swing = .26 * 180 / Math.PI, bogie = 5; assert.ok(from > 95 + bogie + swing && to < 236 - bogie - swing, 'no bogie reaches the deck'); assert.ok(y - 1.592 > 0 && y - 1.592 < .03, 'flush with the rail heads');
  const [gx, , gz] = GUEST_ANCHORS.Q06A.at;
  walk('Q06-A', Q06A_ROUTES, q06aSurface, .05, (x, z, at) => off(x, z, at, [[gx - Q06A_CENTRE.x, gz - Q06A_CENTRE.z, 1], ...Q06A_ROUNDS.map(([a, b, r]) => [Q06A_SQUARE.x + a, Q06A_SQUARE.z + b, r] as const)]));
  Q06A_ROUNDS.forEach(([x, z, r], i) => { assert.ok(Math.hypot(x, z) + r < Q06A_SQUARE.r, `round ${i} on the square`); Q06A_ROUNDS.slice(i + 1).forEach(([a, b, q]) => assert.ok(Math.hypot(x - a, z - b) > r + q, `round ${i} apart`)); });
  q06aReadyGround(new Object3D()).traverse(o => { if (o instanceof Mesh) assert.ok(Number.isFinite(o.geometry.attributes.position.array[0]), o.name); });
}
// Q06-C: people and kite flyers keep off the grass bands, the street view and the guest; the walk stays inside the railing.
{
  const bands = Q06C_PATHS.flatMap(d => Q06C_BANDS.map(([share, r0, r1, w]) => ({ line: q06cArm(d + share * 60, r0, r1), w }))), [gx, , gz] = GUEST_ANCHORS.Q06C.at, { x: cx, z: cz } = Q06C_CENTRE;
  const clear = (x: number, z: number, at: string) => { off(x, z, at, [[gx - cx, gz - cz, 1], [-374.73 - cx, -225.19 - cz, 2], ...Q06C_FIXED]); for (const { line, w } of bands) assert.ok(pathDistance(line, x, z) > w / 2 + .2, `${at}: off the grass`); assert.ok(Math.hypot(x, z) < 76.4, `${at}: inside the railing`); };
  walk('Q06-C', Q06C_ROUTES, () => 0, .05, clear); Q06C_KITES.forEach(([x, z], i) => clear(x, z, `kite ${i}`));
  q06cSpiral(new Object3D()).traverse(o => { if (o instanceof Mesh) assert.ok(Number.isFinite(o.geometry.attributes.position.array[0]), o.name); });
}
// Q02-A: the water only ever falls, from the head of the channel to the basin on the shore; people cross it on the slabs alone.
{
  const { from, to } = HYDRO_WALK, local = (x: number, z: number) => [-(z + 170), x + 375], [sx, sz] = local(from[0], from[2]), [ex, ez] = local(to[0], to[2]), { u, length, fall } = Q02A_WALK;
  assert.ok(Math.hypot(sx - Q02A_WALK.from[0], sz - Q02A_WALK.from[1]) < .01 && Math.hypot(sx + u[0] * length - ex, sz + u[1] * length - ez) < .01 && Math.abs(from[1] - to[1] - fall) < .001, 'Q02-A channel follows the walk');
  const levels = [...Q02A_REACHES.map(([y]) => y), Q02A_WALK_WATER[0], Q02A_WALK_WATER[1] - fall, -1.25 + .11];
  levels.forEach((y, i) => { if (i) assert.ok(y < levels[i - 1], `Q02-A water falls at ${i}: ${levels[i - 1]} to ${y}`); });
  const quads = channelQuads(), [gx, gz] = local(GUEST_ANCHORS.Q02A.at[0], GUEST_ANCHORS.Q02A.at[2]);
  const plinths = [[-25.5, -2, 1.9], [-12, -13, 4]] as const;
  for (const [x, z, r] of plinths) assert.ok(pathDistance(Q02A_CHANNEL.path, x, z) > Q02A_CHANNEL.w / 2 + Math.min(r, 1.6), 'Q02-A channel clears the tower legs');
  walk('Q02-A', Q02A_ROUTES, q02aGround, .05, (x, z, at) => {
    off(x, z, at, [[gx, gz, 1], [5.7, 38.6, 2], ...plinths]);
    if (x > -32 && quads.some(q => depthIn(q, x, z) > 0)) assert.ok(Q02A_CROSSINGS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 1.5), `${at}: crosses the water on a slab`);
    for (const [x0, x1, bz] of Q02A_BEDS) assert.ok(x < x0 - .2 || x > x1 + .2 || Math.abs(z - bz) > 1.15, `${at}: off the beds`);
  });
  q02aChannel().traverse(o => { if (o instanceof Mesh) assert.ok(Number.isFinite(o.geometry.attributes.position.array[0]), o.name); });
}
// Q06-B: the floating walk starts and ends on the promenade, never steeper than 1:12, clear of hull, masts, islets and the steps under its gangways.
{
  for (const [x, z] of [Q06B_PATH[0], Q06B_PATH.at(-1)!]) assert.ok(shoreDistance(x, z) > 1.5 && shoreDistance(x, z) < 2.6, 'Q06-B walk ends on the promenade');
  for (let d = 0; d < 20; d += .1) assert.ok(Math.abs(q06bLevel(d + .1) - q06bLevel(d)) / .1 <= 1 / 12, `Q06-B gangway slope at ${d.toFixed(1)}`);
  for (const [a, b, y] of Q06B_STEPS) if (b < 17.5) assert.ok(q06bLevel(b) > y + .08 && q06bLevel(a) > y + .08, 'Q06-B gangway over the steps');
  for (const [x, z] of Q06B_PATH) {
    assert.ok(Math.hypot(x - Q06B_CENTRE.x, z - Q06B_CENTRE.z) > 43.5 + Q06B_RING.w / 2, `Q06-B walk clears hull and masts (${x.toFixed(0)}, ${z.toFixed(0)})`);
    off(x, z, 'Q06-B walk', [[-168, -221, 9.2 + Q06B_RING.w / 2], [-219, -194, 9.2 + Q06B_RING.w / 2], [-277, -196, 4 + Q06B_RING.w / 2]]);
  }
  walk('Q06-B', Q06B_ROUTES, q06bDeck, .25 / 12, (x, z, at) => assert.ok(pathDistance(Q06B_PATH, x, z) < Q06B_RING.w / 2 - .4, `${at}: on the boards`));
  q06bWalk(new Object3D()).traverse(o => { if (o instanceof Mesh) assert.ok(Number.isFinite(o.geometry.attributes.position.array[0]), o.name); });
}
console.log('surroundings27: ok');
