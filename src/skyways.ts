import * as T from 'three';
import { arc, bake, box, skyGlass, leaf, leafyCrown, paint, stone, trail } from './cityRig.ts';
import { megaSeam, megaShell } from './megastructures.ts';
const trim = megaShell; // r1 (P3): white engineered members, one material family with the megastructures
import { changeSites, DECK_PLAZA, gardenDecks, midDecks, PARK_SOUTH_LANDING, promenadeTails } from './layout.ts';
import { routes } from './mobility.ts';
import { clearOfMega, inMega } from './megaFootprints.ts';
import layout from './odaiba-layout.json' with { type: 'json' };
import { shoreRoomBays } from './waterRooms.ts';
import { BED_HEIGHT, benchRing, fountain, raisedBeds } from './parkKit.ts';

type P3 = [number, number, number];
const waterfall = new T.MeshStandardMaterial({ color: '#f3fbff', emissive: '#d8f0ff', emissiveIntensity: .6, roughness: .25, transparent: true, opacity: .85 });
const foam = new T.MeshBasicMaterial({ color: '#f4fbff', transparent: true, opacity: .55, depthWrite: false });
const cherry = paint('#efc2cf', .8);
// Promenade boardwalk: the environment's sidewalk finish.
const paving = paint('#ddd8cc', .78);
const crown = leafyCrown(1), pole = new T.CylinderGeometry(1, 1, 1, 10);

// Skyway network (metres, deck top): a ring around the 151 m tower east of DECKS, a link into the Fuji chassis ring floor (61 m),
// on to a ring around Grand Nikko (92 m, above Hilton's 83 m roof) and two suspended glass spheres. Routed clear of every
// survey site, the 113/151 m context towers and the Fuji chassis members; west of each site's line of sight from the hero pose.
const RINGS: { centre: P3; radius: number }[] = ([
  { centre: [259, 90, -351], radius: 50 },
  { centre: [-240, 92, 178], radius: 100 },
] as { centre: P3; radius: number }[]).filter(r => !inMega(r.centre[0], r.centre[2], r.radius));
const SPHERES: { centre: P3; radius: number; deck?: number }[] = ([
  { centre: [160, 92, 40], radius: 20, deck: 28 },
  { centre: [-80, 100, 180], radius: 22, deck: 30 },
  { centre: [-300, 104, 40], radius: 17, deck: 26 },
] as { centre: P3; radius: number; deck?: number }[]).filter(r => !inMega(r.centre[0], r.centre[2], r.radius + 8));
// Road fix (owner 2026-11-20): links end on a ring, sphere or chassis at both ends. The Nikko-ring stub, the front-left link out over the
// bay and the sweepway lost an end (the Nikko ring gave way to a megastructure; the others ran out of frame), so they are gone.
const LINKS: (readonly (readonly [number, number, number])[])[] = ([
  [[276.3, 90, -304.1], [300, 78, -240], [285, 67, -150], [262, 62, -60], [215, 62, 0], [140, 62, 20], [70, 62.5, 14], [12.3, 63, 7.6]],
  [[-41.3, 63, 47.8], [-75, 64, 50], [-120, 79, 94], [-159.4, 92, 118.9]],
  [[-291.6, 102, 59.3], [-285, 97, 75], [-280, 92, 86.3]],
  ...midDecks,
] as (readonly (readonly [number, number, number])[])[]).filter(clearOfMega); // P1: nothing stands inside a megastructure footprint

/** Box-section deck along a curve, `top` at the curve and `depth` below it; outward winding, flat-shaded quads. */
export function deck(curve: T.Curve<T.Vector3>, width: number, depth: number, samples: number) {
  const up = new T.Vector3(0, 1, 0), p = new T.Vector3(), t = new T.Vector3(), side = new T.Vector3(), rings: T.Vector3[][] = [];
  for (let i = 0; i <= samples; i++) {
    curve.getPointAt(i / samples, p); curve.getTangentAt(i / samples, t);
    side.crossVectors(up, t).setY(0).normalize().multiplyScalar(width / 2);
    rings.push([p.clone().add(side), p.clone().sub(side), p.clone().sub(side).setY(p.y - depth), p.clone().add(side).setY(p.y - depth)]);
  }
  const position: number[] = [];
  for (let i = 0; i < samples; i++) for (let k = 0; k < 4; k++) {
    const a = rings[i][k], b = rings[i][(k + 1) % 4], c = rings[i + 1][(k + 1) % 4], d = rings[i + 1][k];
    position.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...d.toArray());
  }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(position, 3)); geometry.computeVertexNormals();
  return geometry;
}
/** Tube offset sideways from a curve (light trails on both deck faces). */
export function offsetTube(curve: T.Curve<T.Vector3>, offset: number, dy: number, radius: number, closed: boolean) {
  const up = new T.Vector3(0, 1, 0), n = closed ? 120 : 80;
  const points = Array.from({ length: closed ? n : n + 1 }, (_, i) => {
    const u = i / n, side = new T.Vector3().crossVectors(up, curve.getTangentAt(u)).setY(0).normalize();
    return curve.getPointAt(u).addScaledVector(side, offset).add(new T.Vector3(0, dy, 0));
  });
  return new T.TubeGeometry(new T.CatmullRomCurve3(points, closed), n * 2, radius, 5, closed);
}

/** The lit edge without the stretch where the park drive's landing meets the west walk. */
function openAtLanding(tube: T.TubeGeometry) {
  const p = tube.getAttribute('position'), index = tube.getIndex()!, kept: number[] = [], { z0, z1 } = PARK_SOUTH_LANDING, per = tube.parameters.radialSegments * 6;
  const { points } = tube.parameters.path as T.CatmullRomCurve3, inDoor = (i: number) => p.getZ(i) > z0 && p.getZ(i) < z1 && p.getX(i) > -284 && p.getX(i) < -274;
  if (!points.some(q => q.z > z0 && q.z < z1 && q.x > -284 && q.x < -274)) return tube;
  const n = tube.parameters.radialSegments + 1, gone = Array.from({ length: index.count / per }, (_, s) => Array.from({ length: per }, (_, i) => index.getX(s * per + i)).some(inDoor));
  gone.forEach((cut, s) => {
    if (!cut) { for (let i = 0; i < per; i++) kept.push(index.getX(s * per + i)); return; }
    // Close the open end on either side of the gap.
    for (const ring of [...(s && !gone[s - 1] ? [s] : []), ...(s + 1 < gone.length && !gone[s + 1] ? [s + 1] : [])]) for (let k = 2; k < n - 1; k++) { const a = ring * n, b = a + k - 1, c = a + k; kept.push(a, b, c, a, c, b); }
  });
  tube.setIndex(kept);
  return tube;
}

const solids = layout.buildings.map(b => { const [min, max] = b.boundsBlender; return { x0: min[0], x1: max[0], z0: -max[1], z1: -min[1] }; });
const guideSamples = routes().guideway.getSpacedPoints(80);
/** A pier may stand here: open ground outside landmarks, survey lots and the Yurikamome deck. */
export const pierFree = (x: number, z: number) =>
  solids.every(s => x < s.x0 - 3 || x > s.x1 + 3 || z < s.z0 - 3 || z > s.z1 + 3) &&
  Object.values(changeSites).every(s => Math.abs(x - s.x) > s.w * s.scale / 2 + 12 || Math.abs(z - s.z) > s.d * s.scale / 2 + 12) &&
  guideSamples.every(g => Math.hypot(g.x - x, g.z - z) > 12);

function skyway(root: T.Object3D, curve: T.Curve<T.Vector3>, closed: boolean) {
  const length = curve.getLength(), samples = Math.ceil(length / 3);
  root.add(new T.Mesh(deck(curve, 9, 2.6, samples), trim));
  for (const side of [-4.65, 4.65]) {
    root.add(new T.Mesh(offsetTube(curve, side, -1.1, .75, closed), megaSeam));
    root.add(new T.Mesh(parapet(curve, side * .98, samples), stone));
  }
  for (const p of piers(curve)) {
    const pier = new T.Mesh(pole, trim); pier.scale.set(1.5, p.y - 2.6, 1.5); pier.position.set(p.x, (p.y - 2.6) / 2, p.z); root.add(pier);
    box(root, [7, 1.6, 3], [p.x, p.y - 3.2, p.z], trim, .3);
  }
}
/** Where a skyway's piers stand: every 64 m along it, where `pierFree` allows. */
function piers(curve: T.Curve<T.Vector3>) {
  const length = curve.getLength(), out: T.Vector3[] = [];
  for (let d = 30; d < length - 10; d += 64) { const p = curve.getPointAt(d / length); if (pierFree(p.x, p.z)) out.push(p); }
  return out;
}
/** Every skyway pier's foot (world x, z; 1.5 m radius): ground layouts keep water and trees off them (src/eastBayPark.ts). */
export const skywayPiers = () => [...RINGS.map(circle), ...LINKS.map(points => new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal')),
  ...gardenDecks.map(points => new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal'))].flatMap(piers).map(p => [p.x, p.z] as const);
/** 1.1 m parapet strip standing on the deck edge. */
function parapet(curve: T.Curve<T.Vector3>, offset: number, samples: number) {
  const up = new T.Vector3(0, 1, 0);
  const points = Array.from({ length: samples + 1 }, (_, i) => {
    const u = i / samples, side = new T.Vector3().crossVectors(up, curve.getTangentAt(u)).setY(0).normalize();
    return curve.getPointAt(u).addScaledVector(side, offset).setY(curve.getPointAt(u).y + 1.1);
  });
  return deck(new T.CatmullRomCurve3(points), .3, 1.1, samples);
}

function sphere(root: T.Object3D, [x, y, z]: P3, r: number, deckRadius?: number) {
  const g = new T.Group(); g.position.set(x, y, z); root.add(g);
  g.add(new T.Mesh(new T.SphereGeometry(r, 48, 24), skyGlass));
  // Hairline mullions (r5 pass 3): the panel grid reads only up close, so from the hero pose the sphere is one silver ball, not a geodesic dome.
  for (let i = 0; i < 6; i++) { const rib = new T.Mesh(new T.TorusGeometry(r + .05, .09, 4, 64), trim); rib.rotation.y = i * Math.PI / 6; g.add(rib); }
  for (const f of [-.5, 0, .5]) { const lat = new T.Mesh(new T.TorusGeometry(Math.sqrt(1 - f * f) * r + .05, .11, 4, 64), trim); lat.rotation.x = Math.PI / 2; lat.position.y = f * r; g.add(lat); }
  const equator = new T.Mesh(new T.TorusGeometry(r + .15, .22, 6, 96), megaSeam); equator.rotation.x = Math.PI / 2; g.add(equator);
  // Cradle and a single mast with three splayed struts to the ground.
  arc(g, r * .45, r * .8, 1.4, [0, -r * .78, 0], trim);
  const mast = new T.Mesh(pole, trim); mast.scale.set(2, y - r * .7, 2); mast.position.set(0, -(y + r * .7) / 2, 0); g.add(mast);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + .4, foot = new T.Vector3(Math.cos(a) * 16, -y, Math.sin(a) * 16), top = new T.Vector3(0, -r * .8, 0);
    const strut = new T.Mesh(pole, trim); strut.position.copy(foot).add(top).multiplyScalar(.5); strut.scale.set(.8, foot.distanceTo(top), .8);
    strut.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), top.sub(foot).normalize()); g.add(strut);
  }
  // Narrow equatorial walk (where skyway links dock) with a lit outer band; the lower half of the sphere stays visible.
  arc(g, r + .2, r + 4.5, 1.2, [0, -r * .12 - 1.2, 0], trim);
  const band = new T.Mesh(new T.TorusGeometry(r + 4.6, .4, 6, 72), trail); band.rotation.x = Math.PI / 2; band.position.y = -r * .12 - .6; g.add(band);
  if (deckRadius) {
    // Promenade ring under the sphere (not at its equator), so the whole silver sphere stays visible from above; lit at its outer edge.
    // An open annulus on four spokes (not a solid disc), so the silver sphere reads whole against the city below.
    const y = -r * .78 - 2.6;
    arc(g, deckRadius - 2, deckRadius + 4.5, 2.6, [0, y, 0], trim);
    arc(g, deckRadius + 4.4, deckRadius + 4.9, .5, [0, y + 1, 0], trail);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4, m = (r * .45 + deckRadius) / 2; const spoke = box(g, [deckRadius - r * .45, 1.6, 2.4], [Math.cos(a) * m, y + 1.2, -Math.sin(a) * m], trim, .2); spoke.rotation.y = a; }
  }
}

const circle = ({ centre: [x, y, z], radius }: { centre: P3; radius: number }) =>
  new T.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2; return new T.Vector3(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius); }), true, 'centripetal');

/** Round floating terraces stepping into the bay off the north shore, each with a small waterfall on its seaward face. */
function shoreTerraces(root: T.Object3D) {
  shoreRoomBays().forEach(({ sx, sz, yaw, r }, n) => {
    const OUT = 46;
    const g = new T.Group(); g.position.set(sx, 0, sz); g.rotation.y = yaw; root.add(g);
    const c = new T.Group(); c.position.set(-OUT, 0, 0); c.rotation.y = n * 1.7; g.add(c);
    // Tall white drum (2.8 m above the water) so the terrace reads as a raised island with a visible rim, as in the target.
    const L = 2.4;
    arc(c, 0, r, 4, [0, -1.2, 0], stone);
    arc(c, r - .5, r + .3, .6, [0, .4 + L, 0], trim);
    arc(c, 0, r - .6, .25, [0, .4 + L, 0], leaf);
    arc(c, 0, r * .62, 2.2, [0, .4 + L, 0], stone);
    arc(c, r * .62 - .4, r * .62 + .2, .5, [0, 2.6 + L, 0], trim);
    arc(c, 0, r * .6 - .4, .3, [0, 2.6 + L, 0], leaf);
    // r9 pass 3: nine trees (three on the upper tier, six round the rim) so each island reads as a lush palm grove (target v2).
    for (let k = 0; k < 9; k++) {
      const a = k < 3 ? k * 2.09 + n : (k - 3) * 1.047 + n + .5, rr = k < 3 ? r * .3 : r * .78, top = (k < 3 ? 2.9 : .65) + L, s = 1.6 + (k % 3) * .5;
      // Mostly palms (target v2's seaside palms): a tall slim trunk under a wide, flat crown; every fourth tree a round cherry.
      const palm = (k + n) % 4 !== 0, h = palm ? 5.5 + (k % 2) * 1.5 : 2.2;
      const trunk = new T.Mesh(pole, trim); trunk.scale.set(palm ? .3 : .25, h, palm ? .3 : .25); trunk.position.set(Math.cos(a) * rr, top + h / 2, Math.sin(a) * rr); c.add(trunk);
      const tree = new T.Mesh(crown, palm ? leaf : cherry); tree.position.set(Math.cos(a) * rr, top + h + (palm ? .3 : s * .7), Math.sin(a) * rr);
      if (palm) tree.scale.set(s * 1.5, s * .4, s * 1.5); else tree.scale.set(s * 1.2, s, s * 1.2);
      c.add(tree);
    }
    // Waterfalls on the seaward side: an upper sheet onto the drum, then three wide sheets down the drum into the sea, each with foam.
    const fall = new T.Group(); fall.rotation.y = -c.rotation.y; c.add(fall);
    box(fall, [.35, 2.2, 3.4], [-r * .62 - .2, 1.5 + L, 0], waterfall, .1);
    for (const a of [-.45, 0, .45]) {
      const sheet = new T.Group(); sheet.rotation.y = a; fall.add(sheet);
      // r9 pass 3: wider sheets and foam so the cascades read at hero distance (target v2's white falls off each island).
      box(sheet, [.35, 4.1, 6.2], [-r - .4, .75, 0], waterfall, .1);
      arc(sheet, 0, 4.6, .05, [-r - 2.4, -.72, 0], foam);
    }
    // Footbridge back to the tidal edge.
    box(g, [OUT - 12 - r, .5, 2.4], [-(OUT + 12 - r) / 2, 1.2, 0], trim, .15);
    // Its landing: a ramp over the marsh shelves onto the upper stone terrace (the bridge used to stop in mid-air 12 m out).
    const ramp = box(g, [Math.hypot(10.8, 1.47), .3, 2.4], [-6.6, .565, 0], trim, .05); ramp.rotation.z = -Math.atan2(1.47, 10.8);
  });
}

/** Road audit E (rex 2026-12-09, targets road-fix-b/gen/pin9-1.jpg, pin11-1.jpg): the planted deck from the old 151 m tower's ring to
 *  DECKS ended in the air at both ends once that tower went. Its ring end drops to the ground in a glass lift and stair tower onto a round
 *  paved plaza (fountain, raised beds, benches); its DECKS end opens onto a paved roof landing with planters and a glass lift kiosk. */
function deckLandings(root: T.Object3D) {
  const deck = gardenDecks[0], g = new T.Group(); g.name = 'deck-landings'; root.add(g);
  const [sx, sy, sz] = deck[0], [nx, , nz] = deck[1], back = Math.atan2(sx - nx, sz - nz);
  // Ring end: the tower stands just past the deck's end, its shaft on the deck's axis.
  const tx = sx + Math.sin(back) * 4, tz = sz + Math.cos(back) * 4, tower = new T.Group(); tower.position.set(tx, 0, tz); tower.rotation.y = back; g.add(tower);
  box(tower, [8, sy + 3.6, 8], [0, (sy + 3.6) / 2, 0], skyGlass, .1);
  for (const [cx, cz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) box(tower, [.6, sy + 4.2, .6], [cx, (sy + 4.2) / 2, cz], trim, .05);
  for (let y = 6; y < sy; y += 6) box(tower, [8.4, .35, 8.4], [0, y, 0], trim, .05); // stair landings showing through the glass
  box(tower, [9, .6, 9], [0, sy + 4.2, 0], trim, .1);
  box(tower, [9, .5, 9], [0, sy - .25, 0], trim, .1); // threshold level with the deck
  // The plaza lies inside the deck's curve (as the target draws it), the tower on its rim; terrain there is ~0.15 m up.
  const { x: px0, z: pz0, r: R } = DECK_PLAZA, plaza = new T.Group(); plaza.position.set(px0, .14, pz0); g.add(plaza); const toTower = Math.atan2(tx - px0, tz - pz0);
  const disc = new T.Mesh(new T.CircleGeometry(R, 64).rotateX(-Math.PI / 2), paving); disc.position.y = .06; disc.receiveShadow = true; plaza.add(disc);
  arc(plaza, R - .3, R + .1, .18, [0, .06, 0], stone);
  const f = new T.Group(); f.position.y = .06; plaza.add(f); fountain(f, 2.6, true);
  const beds: [number, number][][] = [];
  for (let k = 0; k < 4; k++) {
    const a0 = toTower + Math.PI / 2 * (k + .5) - .55, a1 = a0 + 1.1, ring: [number, number][] = [];
    for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; ring.push([Math.sin(a) * (R - 1.5), Math.cos(a) * (R - 1.5)]); }
    for (let i = 8; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 8; ring.push([Math.sin(a) * (R - 8), Math.cos(a) * (R - 8)]); }
    beds.push(ring);
    for (const t of [.2, .55, .9]) { const a = a0 + t; const tree = new T.Mesh(crown, t === .55 && k % 2 ? cherry : leaf); tree.scale.set(3, 2.6, 3); tree.position.set(Math.sin(a) * (R - 4.7), BED_HEIGHT + 4.2, Math.cos(a) * (R - 4.7)); plaza.add(tree); const trunk = new T.Mesh(pole, trim); trunk.scale.set(.3, 2.8, .3); trunk.position.set(Math.sin(a) * (R - 4.7), BED_HEIGHT + 1.4, Math.cos(a) * (R - 4.7)); plaza.add(trunk); }
  }
  const bedGroup = new T.Group(); bedGroup.position.y = .06; plaza.add(bedGroup); raisedBeds(bedGroup, beds);
  benchRing(plaza, 6.5, 8, true, toTower);
  // DECKS end: a paved roof landing past the deck's end, planters on two sides and a glass lift kiosk down into the mall.
  const [ex, ey, ez] = deck.at(-1)!, [px, , pz] = deck.at(-2)!, on = Math.atan2(ex - px, ez - pz);
  const land = new T.Group(); land.position.set(ex + Math.sin(on) * 7, 0, ez + Math.cos(on) * 7); land.rotation.y = on; g.add(land);
  box(land, [18, 3, 14], [0, ey - 1.5, 0], stone, .15);
  box(land, [18.4, .25, 14.4], [0, ey + .02, 0], paving, .05);
  // DECKS' sea-side roof lies under it since DECKS was turned (R7, rex 2026-12-27), 35.4 m up and 32.4 m past its step: a glazed lift lobby
  // stands on it and carries the landing.
  const lobby = ey - 3 - 32.3;
  box(land, [14.8, lobby, 10.8], [0, 32.3 + lobby / 2, 0], skyGlass, .08);
  for (const lx of [-7.4, 0, 7.4]) for (const lz of [-5.4, 5.4]) box(land, [.5, lobby, .5], [lx, 32.3 + lobby / 2, lz], trim, .05);
  for (const side of [-1, 1]) { box(land, [2.6, .7, 12], [side * 7.6, ey + .35, 0], stone, .1); box(land, [2.2, .1, 11.6], [side * 7.6, ey + .72, 0], leaf, .05); }
  box(land, [5, 3.4, 4], [0, ey + 1.7, 4.6], skyGlass, .08); box(land, [5.4, .3, 4.4], [0, ey + 3.5, 4.6], trim, .05);
}

/** 2127 identity at height: lit skyways, tower rings and suspended glass spheres, plus the round waterfall terraces on the bay. */
export function skyways() {
  const root = new T.Group(); root.name = 'skyways';
  // Planted decks (target v2's tree-lined middle layer): a lawn bed down the deck's middle with a tree every ~9 m, every third a cherry.
  // r8 (user): tower rings keep the bed but no trees.
  const garden = (curve: T.Curve<T.Vector3>, closed: boolean, trees = true) => {
    const length = curve.getLength(), count = trees ? Math.round(length / 9) : 0;
    root.add(new T.Mesh(deck(curve, 5.2, .45, Math.ceil(length / 3)), leaf)); root.children.at(-1)!.position.y = .45;
    for (let i = closed ? 0 : 1; i < count; i++) {
      const p = curve.getPointAt(i / count), s = 1.9 + (i % 3) * .4;
      const trunk = new T.Mesh(pole, trim); trunk.scale.set(.3, 2.6, .3); trunk.position.set(p.x, p.y + 1.5, p.z); root.add(trunk);
      const tree = new T.Mesh(crown, i % 3 === 1 ? cherry : leaf); tree.scale.set(s * 1.15, s, s * 1.15); tree.position.set(p.x, p.y + 2.6 + s * .8, p.z); root.add(tree);
    }
  };
  for (const ring of RINGS) { skyway(root, circle(ring), true); garden(circle(ring), true, false); }
  for (const points of LINKS) skyway(root, new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal'), false);
  for (const points of gardenDecks) { const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal'); skyway(root, curve, false); garden(curve, false); }
  for (const s of SPHERES) sphere(root, s.centre, s.radius, s.deck);
  // Lit blue lines at street level too (target v2): both edges of the seaside promenades, over a 7.2 m paved boardwalk whose top is the
  // walkers' level (the lawn lies 0.2–0.35 m below it, so it reads as a low raised walk rather than people on grass).
  const tails = promenadeTails.map(points => new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)), false, 'centripetal'));
  for (const walk of [...routes().promenades, ...tails]) {
    root.add(new T.Mesh(deck(walk, 7.2, .6, walk.getLength() < 60 ? 40 : 160), paving));
    for (const side of [-3.6, 3.6]) root.add(new T.Mesh(openAtLanding(offsetTube(walk, side, .25, .3, false)), trail));
  }
  shoreTerraces(root);
  const generated = new Set<T.BufferGeometry>();
  root.traverse(o => { if (o instanceof T.Mesh && o.geometry !== pole && o.geometry !== crown && o.geometry.type !== 'RoundedBoxGeometry') generated.add(o.geometry); });
  const merged = bake(root); generated.forEach(g => g.dispose()); root.clear();
  for (const mesh of merged) { mesh.name = 'skyways'; if (mesh.material === trail || mesh.material === megaSeam || mesh.material === foam || mesh.material === waterfall) mesh.castShadow = false; }
  root.add(...merged);
  deckLandings(root);
  return root;
}
