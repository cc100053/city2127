// The 2027 city's trees (TREE27_* Empties, src/odaiba2027.ts), after Odaiba's Symbol Promenade: zelkova avenues (a trunk forking into a
// fan of separate leaf masses), tiered dawn redwoods for `columnar`, and evergreen pines leaning with the sea breeze on the waterfront.
// Shrubs, hedges and groundcover are trunkless low planting (≈ 225–260 triangles, modelled in metres).
// Each tree variety is one geometry 1 m tall (≈ 325–405 triangles), trunk and crown together, so a root draws one InstancedMesh per variety.
// Greens, bark and the light-top/dark-underside shading are vertex colours; each instance adds its own tint, width and heading, all
// from a hash of its position, so every load plants the same city.
import * as T from 'three';

export type TreePose = { position: T.Vector3; quaternion: T.Quaternion; height: number; kind: string };
type P3 = readonly [number, number, number];
type Build = { position: number[]; normal: number[]; color: number[]; index: number[] };

/** Small seeded generator (mulberry32). */
function random(seed: number) {
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const start = (): Build => ({ position: [], normal: [], color: [], index: [] });
function vertex(b: Build, p: T.Vector3, n: T.Vector3, color: T.Color, shade: number) {
  b.position.push(p.x, p.y, p.z);
  b.normal.push(n.x, n.y, n.z);
  b.color.push(color.r * shade, color.g * shade, color.b * shade);
  return b.position.length / 3 - 1;
}
function finish(b: Build) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(b.position, 3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(b.normal, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(b.color, 3));
  geometry.setIndex(b.index);
  return geometry;
}

/** An open tapering tube through `points` ([x, y, z, radius]). */
function limb(b: Build, points: readonly (readonly [number, number, number, number])[], sides: number, color: T.Color) {
  const at = points.map(([x, y, z]) => new T.Vector3(x, y, z)), last = at.length - 1;
  const along = at[last].clone().sub(at[0]).normalize();
  const ref = Math.abs(along.y) > .8 ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0);
  const rings = at.map((p, k) => {
    const t = at[Math.min(last, k + 1)].clone().sub(at[Math.max(0, k - 1)]).normalize();
    const u = ref.clone().cross(t).normalize(), v = t.clone().cross(u);
    return Array.from({ length: sides }, (_, j) => {
      const a = j / sides * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      return vertex(b, p.clone().addScaledVector(n, points[k][3]), n, color, 1 - .3 * k / last);
    });
  });
  for (let k = 0; k < last; k++) for (let j = 0; j < sides; j++) {
    const next = (j + 1) % sides;
    b.index.push(rings[k][j], rings[k][next], rings[k + 1][j], rings[k][next], rings[k + 1][next], rings[k + 1][j]);
  }
}

const G = (1 + Math.sqrt(5)) / 2;
const ICO = ([[-1, G, 0], [1, G, 0], [-1, -G, 0], [1, -G, 0], [0, -1, G], [0, 1, G], [0, -1, -G], [0, 1, -G], [G, 0, -1], [G, 0, 1], [-G, 0, -1], [-G, 0, 1]] as const)
  .map(([x, y, z]) => new T.Vector3(x, y, z).normalize());
const ICO_FACES = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
  3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];

/** How a crown is lit: its heart (normals lean away from it) and the heights between which it goes from shaded to bright. */
type Crown = { heart: T.Vector3; low: number; high: number; color: T.Color };
const shadeAt = (crown: Crown, y: number) => T.MathUtils.lerp(.5, 1.12, T.MathUtils.smoothstep(y, crown.low, crown.high));

/** One irregular leaf mass, flatter underneath (20 triangles). */
function clump(b: Build, crown: Crown, centre: P3, radius: P3, rand: () => number) {
  const c = new T.Vector3(...centre), first = b.position.length / 3, own = .94 + .12 * rand();
  const turn = new T.Quaternion().setFromEuler(new T.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28));
  for (const corner of ICO) {
    const d = corner.clone().applyQuaternion(turn), r = .82 + .36 * rand();
    const p = new T.Vector3(d.x * radius[0], d.y * radius[1] * (d.y < 0 ? .65 : 1), d.z * radius[2]).multiplyScalar(r).add(c);
    const n = d.clone().multiplyScalar(.65).addScaledVector(p.clone().sub(crown.heart).normalize(), .4).normalize();
    vertex(b, p, n, crown.color, shadeAt(crown, p.y) * own * (.95 + .13 * d.y));
  }
  for (const i of ICO_FACES) b.index.push(first + i);
}

/** Where a ray from inside leaves the triangles `from`–`to` of the index, so leaves sit on the real surface, neither buried nor afloat. */
function surface(b: Build, origin: T.Vector3, dir: T.Vector3, from: number, to: number) {
  const ray = new T.Ray(origin, dir), hit = new T.Vector3();
  const corner = (i: number) => new T.Vector3().fromArray(b.position, b.index[i] * 3);
  for (let i = from; i < to; i += 3) if (ray.intersectTriangle(corner(i), corner(i + 1), corner(i + 2), false, hit)) return hit;
  return null;
}

/** A small blunt leaf mass grown onto a bigger one at `base`; its open back is buried in it (15 triangles). */
function sprig(b: Build, crown: Crown, base: T.Vector3, out: T.Vector3, size: number, rand: () => number) {
  const u = new T.Vector3(rand() - .5, rand() - .5, rand() - .5).cross(out).normalize(), v = out.clone().cross(u), sides = 5;
  const own = .94 + .12 * rand();
  const put = (reach: number, rise: number, a: number) => {
    const d = u.clone().multiplyScalar(Math.cos(a) * reach).addScaledVector(v, Math.sin(a) * reach).addScaledVector(out, rise);
    const p = base.clone().addScaledVector(d, size), n = d.normalize().multiplyScalar(.6).add(out).normalize();
    return vertex(b, p, n, crown.color, shadeAt(crown, p.y) * own * (.97 + .1 * n.y));
  };
  const ring = (reach: number, rise: number) => Array.from({ length: sides }, (_, j) =>
    put(reach * (.8 + .4 * rand()), rise + .25 * (rand() - .5), (j + .5 * (rand() - .5)) / sides * Math.PI * 2));
  const foot = ring(.85, -.45), rim = ring(1, .25), top = put(.2, .75, rand() * 6.28);
  for (let j = 0; j < sides; j++) {
    const next = (j + 1) % sides;
    b.index.push(foot[j], foot[next], rim[next], foot[j], rim[next], rim[j], rim[j], rim[next], top);
  }
}

/** Leaf length as a share of the `size` a tuft is given. */
const TUFT_LENGTH = .35;
/** A spray of three small leaves at `base`, so the outline is leaves rather than a ball. Drawn from both sides (12 triangles). */
function tuft(b: Build, crown: Crown, base: T.Vector3, out: T.Vector3, size: number, rand: () => number) {
  const length = size * TUFT_LENGTH, side = new T.Vector3(rand() - .5, rand() - .5, rand() - .5).cross(out).normalize();
  const face = side.clone().cross(out), n = out.clone().setY(out.y + .25).normalize(), shade = shadeAt(crown, base.y);
  for (const k of [-1, 0, 1]) {
    const dir = out.clone().addScaledVector(side, k * .8 + (rand() - .5) * .4).addScaledVector(face, (rand() - .5) * .7).normalize();
    const long = length * (.7 + .3 * rand()), foot = base.clone().addScaledVector(side, k * length * .3);
    const across = dir.clone().cross(face).normalize().multiplyScalar(long * .34), middle = foot.clone().addScaledVector(dir, long * .55);
    const i = vertex(b, foot, n, crown.color, shade * .92);
    vertex(b, middle.clone().sub(across), n, crown.color, shade);
    vertex(b, foot.clone().addScaledVector(dir, long), n, crown.color, shade * 1.06);
    vertex(b, middle.add(across), n, crown.color, shade);
    b.index.push(i, i + 1, i + 2, i, i + 2, i + 3, i, i + 2, i + 1, i, i + 3, i + 2);
  }
}

/** The leaf masses of a crown, with `sprigs` smaller ones and `tufts` leaf sprays of `size` staggered over their outer side. */
function foliage(b: Build, crown: Crown, masses: readonly { centre: P3; radius: P3 }[], sprigs: number, tufts: number, size: number, rand: () => number) {
  const skin = b.index.length, span = ICO_FACES.length;
  for (const { centre, radius } of masses) clump(b, crown, centre, radius, rand);
  for (let i = 0; i < sprigs + tufts; i++) {
    const m = i % masses.length, { centre, radius } = masses[m], c = new T.Vector3(...centre);
    const out = c.clone().sub(crown.heart).normalize().multiplyScalar(.7)
      .add(new T.Vector3(rand() - .5, rand() * .7 - .2, rand() - .5).multiplyScalar(1.8)).normalize();
    const base = surface(b, c, out, skin + m * span, skin + (m + 1) * span)
      ?? new T.Vector3(out.x * radius[0], out.y * radius[1], out.z * radius[2]).multiplyScalar(.82).add(c);
    if (i < sprigs) sprig(b, crown, base, out, radius[1] * (.34 + .26 * rand()), rand);
    else tuft(b, crown, base, out, size * (.8 + .4 * rand()), rand);
  }
}

/** Zelkova: a short trunk forking into a fan of limbs, each carrying its own leaf mass at its own height, sky between them. */
function zelkova(seed: number, shape: { fork: number; limbs: number; spread: number; y: number; step: number; mass: number; top: number; green: string }) {
  const b = start(), rand = random(seed), bark = new T.Color('#75695b');
  const crown: Crown = { heart: new T.Vector3(0, shape.y - .08, 0), low: shape.y - .16, high: .93, color: new T.Color(shape.green) };
  limb(b, [[0, 0, 0, .031], [.006, shape.fork, 0, .022]], 5, bark);
  const masses: { centre: P3; radius: P3 }[] = [];
  for (let i = 0; i < shape.limbs; i++) {
    const a = (i + .5 * rand()) / shape.limbs * Math.PI * 2, reach = shape.spread * (.88 + .24 * rand());
    const y = shape.y + shape.step * (i * 2 % shape.limbs) / (shape.limbs - 1), r = shape.mass * (.84 + .3 * rand());
    const centre: P3 = [Math.cos(a) * reach, y, Math.sin(a) * reach];
    masses.push({ centre, radius: [r, r * .78, r] });
    limb(b, [[0, shape.fork - .02, 0, .016], [centre[0] * .92, y, centre[2] * .92, .005]], 3, bark);
  }
  for (const side of [1, -1]) {
    const r = shape.mass * (.92 + .16 * rand());
    masses.push({ centre: [side * shape.spread * .36, shape.top + side * .025, side * shape.spread * (rand() - .5) * .7], radius: [r, r * .72, r] });
  }
  foliage(b, crown, masses, 7, 10, .085, rand);
  return finish(b);
}

/** Dawn redwood: a straight leader through drooping, ragged tiers that narrow to a point. */
function metasequoia(seed: number) {
  const b = start(), rand = random(seed), tiers = 8, rim = 8;
  const crown: Crown = { heart: new T.Vector3(0, .4, 0), low: .05, high: .95, color: new T.Color('#647b4b') };
  const tips: T.Vector3[] = [];
  limb(b, [[0, 0, 0, .026], [0, .5, 0, .014], [0, .97, 0, .003]], 5, new T.Color('#7b5c49'));
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = T.MathUtils.lerp(.17, .86, t), r = T.MathUtils.lerp(.175, .05, t) * (.9 + .2 * rand()), h = T.MathUtils.lerp(.2, .14, t);
    const turn = rand() * Math.PI, shade = shadeAt(crown, y + h / 2), x = (rand() - .5) * .016, z = (rand() - .5) * .016;
    const apex = vertex(b, new T.Vector3(x, y + h, z), new T.Vector3(0, 1, 0), crown.color, shade * .82);
    const under = vertex(b, new T.Vector3(x, y + h * .3, z), new T.Vector3(0, -1, 0), crown.color, shade * .55);
    const edge = Array.from({ length: rim }, (_, j) => {
      const a = turn + j / rim * Math.PI * 2, long = j % 2 === 0, reach = r * (long ? .95 + .2 * rand() : .62 + .14 * rand());
      const p = new T.Vector3(x + Math.cos(a) * reach, y + (long ? -.012 : .03) + .02 * rand(), z + Math.sin(a) * reach);
      if (long) tips.push(p);
      return vertex(b, p, new T.Vector3(Math.cos(a), .55, Math.sin(a)).normalize(), crown.color, shade * (long ? 1.12 : .86));
    });
    for (let j = 0; j < rim; j++) {
      const next = (j + 1) % rim;
      b.index.push(apex, edge[next], edge[j], under, edge[j], edge[next]);
    }
  }
  for (let i = 0; i < 14; i++) {
    // On the tips of the tiers, from the lowest up: they break the points, where further in the short leaves would be hidden.
    const t = (i + .5) / 14, tip = tips[Math.floor(t * tips.length)], out = tip.clone().setY(0).normalize().setY(.12).normalize();
    tuft(b, crown, tip.clone().multiply(new T.Vector3(.95, 1, .95)), out, T.MathUtils.lerp(.07, .035, t), rand);
  }
  return finish(b);
}

/** Shore pine: a trunk bent to leeward (+x) under flat, separate pads of needles; `mirror` flips it across the wind. */
function pine(seed: number, mirror: 1 | -1, green: string) {
  const b = start(), rand = random(seed), bark = new T.Color('#6b5547');
  const crown: Crown = { heart: new T.Vector3(.1, .55, 0), low: .46, high: .93, color: new T.Color(green) };
  limb(b, [[0, 0, 0, .034], [.03, .28, .012 * mirror, .026], [.1, .56, -.012 * mirror, .018], [.18, .84, 0, .007]], 5, bark);
  const pads: { centre: P3; radius: P3 }[] = ([[.2, .89, 0, .18], [.31, .74, .11, .17], [.02, .72, -.12, .14], [.28, .62, -.16, .16], [.12, .54, .19, .14], [-.1, .61, .04, .11]] as const)
    .map(([x, y, z, r]) => ({ centre: [x + (rand() - .5) * .05, y + (rand() - .5) * .03, z * mirror] as const, radius: [r * 1.15, r * .5, r * .88] as const }));
  for (const [i, y, x] of [[1, .6, .11], [3, .48, .08], [4, .4, .06]]) {
    const [px, py, pz] = pads[i].centre;
    limb(b, [[x, y, 0, .012], [px, py - .01, pz, .004]], 3, bark);
  }
  foliage(b, crown, pads, 6, 10, .07, rand);
  return finish(b);
}

// The low planting is modelled in metres at Empty scale 1, its foot a little under the ground so no edge floats.

/** Shrub: one leaf mass with three lower ones leaning out of it, all rooted in the ground (≈ 1 m tall, 1.6 m wide, no trunk). */
function shrub(seed: number) {
  const b = start(), rand = random(seed);
  const crown: Crown = { heart: new T.Vector3(0, .05, 0), low: -.25, high: .85, color: new T.Color('#5f7848') };
  const masses: { centre: P3; radius: P3 }[] = [
    { centre: [.03, .26, -.02], radius: [.54, .62, .5] },
    { centre: [.42, .12, .14], radius: [.42, .46, .4] },
    { centre: [-.34, .12, .28], radius: [.44, .5, .4] },
    { centre: [-.12, .1, -.42], radius: [.46, .42, .36] },
  ];
  foliage(b, crown, masses, 4, 10, .16, rand);
  return finish(b);
}

/** Clipped hedge along local x. The masterplan sets its pieces 2.4 m apart on that axis; both ends share one section, so a row joins up. */
function hedge(seed: number) {
  const b = start(), rand = random(seed), spans = 6, half = 1.22;
  const crown: Crown = { heart: new T.Vector3(0, .4, 0), low: -.35, high: .9, color: new T.Color('#566f43') };
  // Section as [z, y], from the foot of one side over the top to the foot of the other.
  const section = [[-.4, -.12], [-.43, .42], [-.35, .82], [0, .9], [.35, .82], [.43, .42], [.4, -.12]] as const;
  const rows = Array.from({ length: spans + 1 }, (_, s) => section.map(([z, y]) => {
    const loose = s % spans ? .09 : 0, n = new T.Vector3(0, y < .5 ? .12 : 1.6 * (y - .4), z / .43).normalize();
    const p = new T.Vector3((s / spans * 2 - 1) * half, y + (y > 0 ? (rand() - .5) * loose : 0), z + (rand() - .5) * loose);
    return vertex(b, p, n, crown.color, shadeAt(crown, p.y) * (.94 + .12 * rand()));
  }));
  for (let s = 0; s < spans; s++) for (let j = 0; j < section.length - 1; j++) {
    const [a, c, d, e] = [rows[s][j], rows[s][j + 1], rows[s + 1][j], rows[s + 1][j + 1]];
    b.index.push(a, c, d, d, c, e);
  }
  for (const end of [1, -1]) {
    const cap = section.map(([z, y]) => vertex(b, new T.Vector3(end * half, y, z), new T.Vector3(end, 0, 0), crown.color, shadeAt(crown, y) * .95));
    for (let j = 1; j < cap.length - 1; j++) b.index.push(cap[0], cap[end > 0 ? j : j + 1], cap[end > 0 ? j + 1 : j]);
  }
  const skin = b.index.length;
  for (let i = 0; i < 12; i++) {
    const z = (rand() - .5) * .7, out = new T.Vector3((rand() - .5) * .8, 1, z).normalize();
    const inside = new T.Vector3(((i + rand()) / 6 - 1) * 1.12, .4, z);
    tuft(b, crown, surface(b, inside, UP, 0, skin) ?? inside.clone().setY(.83), out, .1 + .05 * rand(), rand);
  }
  return finish(b);
}

/** Groundcover: a flat, ragged-edged mat with short leaves standing out of it (≈ 2.3 m across, under .3 m tall). */
function groundcover(seed: number) {
  const b = start(), rand = random(seed), rim = 11;
  const crown: Crown = { heart: new T.Vector3(0, -.6, 0), low: -.35, high: .3, color: new T.Color('#6a7f4c') };
  const ring = (radius: number, y: number, rough: number, slope: number) => Array.from({ length: rim }, (_, j) => {
    const a = (j + (rand() - .5) * .5) / rim * Math.PI * 2, r = radius * (1 + (rand() - .5) * rough), h = y + (y > 0 ? (rand() - .5) * .07 : 0);
    const n = new T.Vector3(Math.cos(a) * slope, 1, Math.sin(a) * slope).normalize();
    return vertex(b, new T.Vector3(Math.cos(a) * r, h, Math.sin(a) * r), n, crown.color, shadeAt(crown, h) * (.92 + .16 * rand()));
  });
  const centre = vertex(b, new T.Vector3(0, .17, 0), UP, crown.color, shadeAt(crown, .17));
  const inner = ring(.68, .14, .3, .25), outer = ring(1.12, -.05, .4, .7);
  for (let j = 0; j < rim; j++) {
    const next = (j + 1) % rim;
    b.index.push(centre, inner[next], inner[j], inner[j], inner[next], outer[next], inner[j], outer[next], outer[j]);
  }
  const skin = b.index.length;
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = .88 * Math.sqrt((i + .5) / 16), out = new T.Vector3(Math.cos(a) * .7, 1, Math.sin(a) * .7).normalize();
    const below = new T.Vector3(Math.cos(a) * r, -1, Math.sin(a) * r);
    tuft(b, crown, surface(b, below, UP, 0, skin) ?? below.clone().setY(r < .6 ? .12 : .04), out, .12 + .06 * rand(), rand);
  }
  return finish(b);
}

const UP = new T.Vector3(0, 1, 0);
// Calm, slightly greyed greens: the city's sun and grade lift them, so nothing here may start out bright.
const VARIETIES = {
  // The avenue tree: wide open fan.
  fan: zelkova(11, { fork: .27, limbs: 5, spread: .27, y: .56, step: .17, mass: .18, top: .84, green: '#667d4b' }),
  // The same species grown close together: higher fork, narrower vase.
  vase: zelkova(29, { fork: .34, limbs: 5, spread: .2, y: .58, step: .18, mass: .165, top: .85, green: '#5c7549' }),
  // Young planting: four limbs, a small loose crown.
  young: zelkova(47, { fork: .33, limbs: 4, spread: .18, y: .56, step: .15, mass: .175, top: .83, green: '#71834f' }),
  redwood: metasequoia(61),
  pineA: pine(83, 1, '#48674c'),
  pineB: pine(97, -1, '#506b49'),
  shrub: shrub(113),
  hedge: hedge(131),
  groundcover: groundcover(149),
};
type Variety = keyof typeof VARIETIES;
/** These Empties carry a scale and no `height_m`, so `emptyHeight` hands them on as this many metres × scale; dividing gives the scale back. */
const LOW_DEFAULT_HEIGHT = 7;
const isLow = (kind: string): kind is 'shrub' | 'hedge' | 'groundcover' => kind === 'shrub' || kind === 'hedge' || kind === 'groundcover';

/** The variety a TREE27_ kind grows as; `pick` (0–1) mixes the two forms of a species. */
function varietyOf(kind: string, pick: number): Variety {
  if (isLow(kind)) return kind;
  if (kind === 'columnar') return 'redwood';
  if (kind === 'waterfront') return pick < .5 ? 'pineA' : 'pineB';
  if (kind === 'compact') return 'young';
  return pick < (kind === 'grove' ? .3 : .7) ? 'fan' : 'vase';
}

const material = new T.MeshStandardMaterial({ name: 'z27-trees', vertexColors: true, roughness: .92 });
/** Heading that turns a pine's lean (+x) to the north-north-east, away from the bay's south-westerly. */
const LEEWARD = 1.05;

/** All of one root's trees: one InstancedMesh per variety in use. Positions and heights are the Empties' own. */
export function plantTrees(name: string, trees: readonly TreePose[]) {
  const group = new T.Group();
  group.name = name;
  const planted = new Map<Variety, { matrix: T.Matrix4; tint: T.Color }[]>();
  const turn = new T.Quaternion(), scale = new T.Vector3();
  for (const { position, quaternion, height, kind } of trees) {
    const rand = random(Math.imul(Math.round(position.x * 10), 73856093) ^ Math.imul(Math.round(position.z * 10), 19349663));
    const variety = varietyOf(kind, rand()), windy = kind === 'waterfront';
    turn.setFromAxisAngle(UP, windy ? LEEWARD + (rand() - .5) * .8 : rand() * Math.PI * 2);
    if (!windy) turn.premultiply(quaternion);
    const tall = isLow(kind) ? height / LOW_DEFAULT_HEIGHT : height;
    const width = tall * (.88 + .26 * rand()), oval = .94 + .12 * rand();
    // A hedge keeps its Empty's own heading and length, so the pieces of a row stay in line and touch.
    if (kind === 'hedge') { turn.copy(quaternion); scale.set(tall, tall, tall); } else scale.set(width * oval, tall, width / oval);
    const matrix = new T.Matrix4().compose(position, turn, scale);
    // From olive to blue-green, lighter to deeper; a multiplier near 1, so the bark keeps its own colour.
    const light = .86 + .24 * rand(), warm = (rand() - .5) * .2;
    const tint = new T.Color().setRGB(light * (1 + warm), light, light * (1 - warm * .8));
    const list = planted.get(variety);
    if (list) list.push({ matrix, tint }); else planted.set(variety, [{ matrix, tint }]);
  }
  for (const [variety, list] of planted) {
    const mesh = new T.InstancedMesh(VARIETIES[variety], material, list.length);
    mesh.name = `${name}-${variety}`;
    list.forEach(({ matrix, tint }, i) => { mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, tint); });
    mesh.castShadow = variety !== 'groundcover'; // a flat mat's shadow falls under itself
    group.add(mesh);
  }
  return group;
}
