// Guest character scan: the three cues (shared/guestLook.ts) from one camera picture and its segmentation. Pure: no camera, no model.
// Anything it is not sure of is left out, and several pictures vote (`voteLook`).
import { GENERIC_LOOK, type GuestLook, type Hair } from '../shared/guestLook.ts';

/** MediaPipe selfie multiclass categories. */
export const PART = { background: 0, hair: 1, body: 2, face: 3, clothes: 4, other: 5 } as const;
export type Picture = { width: number; height: number; /** RGBA */ pixels: Uint8ClampedArray; /** One PART a pixel. */ parts: Uint8Array;
  /** Where the hand that works the iPad is (0–1 of the picture, the camera's own unmirrored frame), when one is tracked. */ hand?: { x: number; y: number } };
type Pair = { topMode: 'layered' | 'two-tone'; top: string; accent: string };
/** What one picture says; a missing field: not sure. */
export type Cues = { top?: string; pair?: Pair; hair?: Hair; /** The cap's colour, when the hair is `covered`. */ cap?: string; tone?: GuestLook['tone']; glasses: boolean; mask: boolean; /** Rim pixels over the face's width² (the glasses' evidence). */ rims?: number };
type Box = { x0: number; x1: number; y0: number; y1: number; area: number };

/** The guest's face. With several people in view (rex 2026-12-09), the one whose hand works the iPad: of the faces at least a third the
 *  size of the largest, the one nearest across to that hand. Without a hand, the largest (the nearest person). Glasses and a mask join a
 *  face's pieces; the box is the skin's alone. */
function nearestFace({ width, height, parts, hand }: Picture): Box | undefined {
  const faces: Box[] = [];
  const joins = (i: number) => parts[i] === PART.face || parts[i] === PART.other;
  const seen = new Uint8Array(width * height), stack: number[] = [];
  for (let start = 0; start < parts.length; start++) {
    if (seen[start] || parts[start] !== PART.face) continue;
    const box = { x0: width, x1: 0, y0: height, y1: 0, area: 0 };
    seen[start] = 1; stack.push(start);
    while (stack.length) {
      const i = stack.pop()!, x = i % width, y = (i - x) / width;
      if (parts[i] === PART.face) { box.area++; box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y); }
      for (const [n, ok] of [[i - 1, x > 0], [i + 1, x < width - 1], [i - width, y > 0], [i + width, y < height - 1]] as const) if (ok && !seen[n] && joins(n)) { seen[n] = 1; stack.push(n); }
    }
    faces.push(box);
  }
  const largest = Math.max(0, ...faces.map(f => f.area));
  const near = (f: Box) => Math.abs((f.x0 + f.x1) / 2 - hand!.x * width) / (f.x1 - f.x0 + 1);
  return hand ? faces.filter(f => f.area >= largest / 3).sort((a, b) => near(a) - near(b))[0] : faces.find(f => f.area === largest);
}
const luma = (r: number, g: number, b: number) => .2126 * r + .7152 * g + .0722 * b;
const hex = (rgb: readonly number[]) => '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

/** A quarter of a grey-world balance and a lift for dark rooms: the hall's coloured light goes, a red shirt that fills the picture stays red. */
function balance({ pixels, parts }: Picture) {
  const sum = [0, 0, 0]; let n = 0, light = 0;
  for (let i = 0; i < parts.length; i += 3) {
    const p = i * 4; light += luma(pixels[p], pixels[p + 1], pixels[p + 2]);
    if (parts[i] === PART.clothes) continue;
    sum[0] += pixels[p]; sum[1] += pixels[p + 1]; sum[2] += pixels[p + 2]; n++;
  }
  const grey = (sum[0] + sum[1] + sum[2]) / 3 || 1, mean = light / (parts.length / 3), lift = Math.min(2.2, Math.max(1, (105 / Math.max(mean, 1)) ** .7));
  return n ? sum.map(v => Math.min(1.6, Math.max(.65, grey / (v || 1))) ** .25 * lift) : [lift, lift, lift];
}

type ChestBin = { sum: number[]; count: number; zones: number[] };
/** The most common colour of the clothes under the face, not their average: stripes and a logo do not turn it to mud. */
function topColours(picture: Picture, face: Box, gain: readonly number[]): Pick<Cues, 'top' | 'pair'> {
  const { width, height, pixels, parts } = picture, w = face.x1 - face.x0 + 1, mid = (face.x0 + face.x1) / 2;
  // Preserve the original whole-window vote. For a second colour, use only the
  // upper chest and require evidence on both sides of the selected guest.
  const chest = new Map<number, ChestBin>(), zones = [0, 0, 0], shoulders = [0, 0];
  const bins = new Map<number, number[]>(), sum = [0, 0, 0]; let n = 0;
  for (let y = face.y1; y < height; y++) for (let x = Math.max(0, Math.round(mid - w * 1.3)); x < Math.min(width, mid + w * 1.3); x++) {
    const i = y * width + x;
    if (parts[i] !== PART.clothes) continue;
    const rgb = [0, 1, 2].map(c => Math.min(255, pixels[i * 4 + c] * gain[c])), max = Math.max(...rgb), min = Math.min(...rgb), chroma = max - min;
    const hue = chroma < 1 ? 0 : max === rgb[0] ? ((rgb[1] - rgb[2]) / chroma + 6) % 6 : max === rgb[1] ? (rgb[2] - rgb[0]) / chroma + 2 : (rgb[0] - rgb[1]) / chroma + 4;
    // Greys by lightness, colours by hue, whatever the folds' shade.
    const bin = chroma < 10 + max * .1 ? 100 + Math.floor(max / 64) : Math.round(hue * 2) % 12, seen = bins.get(bin) ?? [0, 0, 0, 0];
    rgb.forEach((v, c) => { seen[c] += v; sum[c] += v; }); seen[3]++; bins.set(bin, seen); n++;
    if (y - face.y1 <= 1.65 * w) {
      const zone = x < mid - .34 * w ? 0 : x > mid + .34 * w ? 2 : 1;
      if (Math.abs(x - mid) >= .75 * w) shoulders[x < mid ? 0 : 1]++;
      const group = chest.get(bin) ?? { sum: [0, 0, 0], count: 0, zones: [0, 0, 0] };
      for (let c = 0; c < 3; c++) group.sum[c] += rgb[c];
      group.count++; group.zones[zone]++; zones[zone]++;
      chest.set(bin, group);
    }
  }
  if (n < w * w * .25) return {};
  const [best, [r, g, b, count]] = [...bins.entries()].sort((a, z) => z[1][3] - a[1][3])[0];
  // A dark colour in a dim hall: each pixel is too dull to call (a deep green read as black on the iPad, rex 2026-12-09), but the whole
  // top together still leans one way. Black and grey cloth averages out neutral.
  const mean = sum.map(v => v / n), chroma = Math.max(...mean) - Math.min(...mean);
  const top = best >= 100 && chroma >= 7 && chroma >= Math.max(...mean) * .16
    ? findable(mean, true) : findable([r / count, g / count, b / count]);
  if (Math.min(...shoulders) < Math.max(12, w * w * .08)) return { top };
  const pair = chestPair(chest, zones, w);
  return pair ? { top, pair } : { top };
}

function chestPair(chest: Map<number, ChestBin>, zones: number[], width: number): Pair | undefined {
  const total = zones[0] + zones[1] + zones[2];
  if (Math.min(...zones) < Math.max(24, width * width * .13) || chest.size < 2) return;
  const [[a, first], [b, second]] = [...chest].sort((x, y) => y[1].count - x[1].count);
  if (second.count < total * .18 || first.count + second.count < total * .8) return;
  // Adjacent hue bins and nearby greys often come from folds or lighting.
  if (a < 100 && b < 100 && [1, 11].includes(Math.abs(a - b))) return;
  const mean = (group: ChestBin) => group.sum.map(c => c / group.count);
  const x = mean(first), y = mean(second);
  if (Math.max(...x.map((c, i) => Math.abs(c - y[i]))) < (a >= 100 && b >= 100 ? 105 : 58)) return;
  const main = findable(x), accent = findable(y);
  if (gap(main, accent) < 130) return;
  const sides = (group: ChestBin) => Math.min(group.zones[0] / zones[0], group.zones[2] / zones[2]);
  const jacket = (outer: ChestBin, inner: ChestBin) => sides(outer) >= .68 && inner.zones[1] / zones[1] >= .62;
  if (jacket(first, second)) return { topMode: 'layered', top: main, accent };
  if (jacket(second, first)) return { topMode: 'layered', top: accent, accent: main };
  // Repeated colours across the width (stripes or panels), not a logo or bystander.
  if (sides(first) >= .15 && sides(second) >= .15) return { topMode: 'two-tone', top: main, accent };
}
/** A shirt in a hall is duller than the same shirt in the city's sun: a colour is made clearer, black and white stay readable. */
function findable(rgb: number[], coloured = false) {
  const max = Math.max(...rgb), min = Math.min(...rgb), light = luma(rgb[0], rgb[1], rgb[2]), grey = !coloured && max - min < 10 + max * .1;
  if (grey) return hex(Array(3).fill(light > 150 ? 244 : Math.max(34, light * .85)));
  const boost = Math.min(1.6, Math.max(1, 150 / (max - min))), out = rgb.map(v => light + (v - light) * boost), top = Math.max(...out, 1), want = Math.min(240, Math.max(150, top * 1.3));
  return hex(out.map(v => Math.max(0, v) * want / top));
}

/** A bun on the crown: the hair's outline stops widening at the bun's foot, then widens again over the head. A round head only widens. */
function bun({ width, parts }: Picture, face: Box) {
  const w = face.x1 - face.x0 + 1, rows: number[] = [];
  for (let y = Math.max(0, Math.round(face.y0 - w * 1.2)); y < face.y0 + w * .3; y++) {
    let n = 0;
    for (let x = Math.max(0, Math.round(face.x0 - w * .4)); x < Math.min(width, face.x1 + w * .4); x++) if (parts[y * width + x] === PART.hair) n++;
    if (n || rows.length) rows.push(n);
  }
  const step = Math.max(3, Math.round(w * .085)), most = Math.max(...rows, 1);
  return most > w * .6 && rows.some((n, i) => i < w * .7 && n > w * .2 && rows[i + step] !== undefined && rows[i + step] <= n + 1 && Math.max(...rows.slice(i + step)) > n * 1.2);
}

/** What a picture holds, for the `&scandebug` check on the iPad and the dev log: numbers only, never pixels. */
export type PictureFacts = { width: number; height: number; /** Pixels of each PART. */ parts: number[]; face?: { x0: number; y0: number; w: number; h: number; area: number; minArea: number };
  /** Clothes pixels in the top's window under the face, and how many it needs; their mean colour, balanced (#rrggbb). */ clothes?: number; clothesNeed?: number; clothesMean?: string;
  /** The second look at the head alone (source px square), its face and what it says of glasses. */ head?: { side: number; w?: number; h?: number; glasses?: boolean; rims?: number } };
export function pictureFacts(picture: Picture): PictureFacts {
  const { width, height, parts } = picture, counts = Object.values(PART).map(() => 0);
  for (const p of parts) counts[p]++;
  const face = nearestFace(picture), facts: PictureFacts = { width, height, parts: counts };
  if (!face) return facts;
  const w = face.x1 - face.x0 + 1, mid = (face.x0 + face.x1) / 2;
  facts.face = { x0: face.x0, y0: face.y0, w, h: face.y1 - face.y0 + 1, area: face.area, minArea: Math.round(width * height * .006) };
  const gain = balance(picture), sum = [0, 0, 0];
  let n = 0;
  for (let y = face.y1; y < height; y++) for (let x = Math.max(0, Math.round(mid - w * 1.3)); x < Math.min(width, mid + w * 1.3); x++) {
    const i = y * width + x;
    if (parts[i] !== PART.clothes) continue;
    for (let c = 0; c < 3; c++) sum[c] += Math.min(255, picture.pixels[i * 4 + c] * gain[c]);
    n++;
  }
  facts.clothes = n; facts.clothesNeed = Math.ceil(w * w * .25); if (n) facts.clothesMean = hex(sum.map(v => v / n));
  return facts;
}

export function readCues(picture: Picture): Cues | undefined {
  const { width, height, pixels, parts } = picture, face = nearestFace(picture);
  if (!face || face.area < width * height * .006) return undefined;
  const gain = balance(picture), w = face.x1 - face.x0 + 1, h = face.y1 - face.y0 + 1;
  const count = (part: number, x0: number, x1: number, y0: number, y1: number) => {
    let n = 0;
    for (let y = Math.max(0, Math.round(y0)); y < Math.min(height, y1); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(width, x1); x++) if (parts[y * width + x] === part) n++;
    return n;
  };
  const cues: Cues = { glasses: false, mask: false, ...topColours(picture, face, gain) };
  // A mask hides the lower face: what is left of the face is wide, and something that is no skin hangs right under it.
  const under = (part: number) => count(part, face.x0 + w * .2, face.x1 - w * .2, face.y0 + w * .75, face.y0 + w * 1.15) / (w * .6 * w * .4);
  cues.mask = h < w * .95 && under(PART.other) + under(PART.clothes) > .55;
  const chin = cues.mask ? face.y0 + w * 1.25 : face.y1;
  const area = w * w, above = (part: number) => count(part, face.x0 - w * .3, face.x1 + w * .3, face.y0 - w * .9, face.y0 + w * .12) / area;
  const below = count(PART.hair, face.x0 - w, face.x1 + w, chin, chin + w * 1.2) / area, crown = above(PART.hair), hat = above(PART.other) + above(PART.clothes);
  if (hat > .12 && hat > crown) {
    cues.hair = 'covered';
    // The cap's colour: what covers the crown, balanced and made findable like the top.
    const sum = [0, 0, 0];
    let n = 0;
    for (let y = Math.max(0, Math.round(face.y0 - w * .9)); y < Math.min(height, face.y0 + w * .12); y++) for (let x = Math.max(0, Math.round(face.x0 - w * .3)); x < Math.min(width, face.x1 + w * .3); x++) {
      const i = y * width + x;
      if (parts[i] !== PART.other && parts[i] !== PART.clothes) continue;
      for (let c = 0; c < 3; c++) sum[c] += Math.min(255, pixels[i * 4 + c] * gain[c]);
      n++;
    }
    if (n) cues.cap = findable(sum.map(v => v / n));
  }
  else if (below > .16) cues.hair = 'long';
  else if (crown > .04) cues.hair = bun(picture, face) ? 'tied' : 'short';
  let light = 0, n = 0;
  for (let y = Math.max(0, Math.round(face.y0 - w)); y < Math.min(height, chin + w); y += 2) for (let x = Math.max(0, Math.round(face.x0 - w * .6)); x < Math.min(width, face.x1 + w * .6); x += 2) {
    const i = y * width + x;
    if (parts[i] === PART.hair) { light += luma(pixels[i * 4] * gain[0], pixels[i * 4 + 1] * gain[1], pixels[i * 4 + 2] * gain[2]); n++; }
  }
  if (n > 20) cues.tone = light / n > 135 ? 'light' : light / n > 82 ? 'brown' : 'dark';
  // Only glasses the model itself sets apart from the skin: thin rims it takes for skin are left out.
  // The eyes measured up from the chin: a fringe hides the forehead and shortens the face from the top (rex's iPad, 2026-12-09).
  const eyes = cues.mask ? [face.y0 + h * .1, face.y1] : [Math.max(face.y0, face.y1 - w * 1.05), face.y1 - w * .45];
  // A rim has skin (or a fringe: rex's iPad, 2026-12-09) above and skin below it in its column; a cap's brim has no forehead, a mask's edge no cheek.
  const rims = [0, 0], mid = (face.x0 + face.x1) / 2;
  for (let x = face.x0; x <= face.x1; x++) {
    let brow = false, rim = 0;
    for (let y = face.y0; y <= face.y1; y++) {
      const part = parts[y * width + x];
      if (part === PART.face) { brow = true; rims[x < mid ? 0 : 1] += rim; rim = 0; }
      else if (part === PART.hair && y < eyes[0]) brow = true;
      else if (brow && part === PART.other && y >= eyes[0] && y < eyes[1]) rim++;
    }
  }
  // Big rims anywhere, or a thin line the model caught over both eyes (the head crop shows a fine frame that way).
  cues.rims = Math.round(1000 * (rims[0] + rims[1]) / (w * w)) / 1000;
  cues.glasses = cues.rims > .025 || (cues.rims > .008 && Math.min(...rims) > w * w * .002);
  return cues;
}

function gap(a: string, b: string) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [1, 3, 5].reduce((sum, i) => sum + Math.abs(channel(a, i) - channel(b, i)), 0);
}

/** Keep the two colours from one real frame together. Equal-area stripes can
 * exchange first and second place, but the jacket and its lining cannot. */
function votePair(seen: readonly Cues[], count: number): Pair | undefined {
  const pairs = seen.flatMap(c => c.top && c.pair ? [c.pair] : []);
  const close = (x: string, y: string) => gap(x, y) <= 85;
  const matches = (a: Pair, b: Pair) => a.topMode === b.topMode && (
    (close(a.top, b.top) && close(a.accent, b.accent)) ||
    (a.topMode === 'two-tone' && close(a.top, b.accent) && close(a.accent, b.top)));
  return pairs.find(a => pairs.filter(b => matches(a, b)).length >= Math.max(2, count * 2 / 3));
}

/** The look most of the pictures agree on, or undefined without a top colour. Glasses and a mask need two thirds of them. */
export function voteLook(seen: readonly Cues[]): GuestLook | undefined {
  const tops = seen.flatMap(c => c.top ?? []);
  if (!tops.length) return undefined;
  // The colour nearest to all the others.
  const middle = (all: string[]) => all.map(c => [c, all.reduce((s, other) => s + gap(c, other), 0)] as const).sort((a, b) => a[1] - b[1])[0]?.[0];
  const top = middle(tops)!, cap = middle(seen.flatMap(c => c.cap ?? [])) ?? GENERIC_LOOK.cap;
  const most = <V extends string>(values: V[], fallback: V) => { const n = (v: V) => values.filter(x => x === v).length; return [...new Set(values)].sort((a, b) => n(b) - n(a))[0] ?? fallback; };
  const sure = (key: 'glasses' | 'mask') => seen.filter(c => c[key]).length >= seen.length * 2 / 3;
  return { top, ...votePair(seen, tops.length), hair: most(seen.flatMap(c => c.hair ?? []), GENERIC_LOOK.hair), tone: most(seen.flatMap(c => c.tone ?? []), GENERIC_LOOK.tone), glasses: sure('glasses'), mask: sure('mask'), cap };
}
