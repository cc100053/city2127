// JP street kit for 2027 Odaiba (Pass 8): procedural, shared models of today's Tokyo road furniture. Every part is one shared geometry and
// one shared material, drawn as instances (src/streetFurniture27.ts); every sign face is a region of one canvas atlas. No GLB: the 2027 city
// GLBs sit at the 60 MB budget. Units metres; a part's front faces local +z (yaw = atan2(face.x, face.z)), its foot at the origin.
//   JP_SIGNAL_VEHICLE   horizontal 3-lamp LED head (green · yellow · red from the driver's left), hoods, hanger
//   JP_SIGNAL_ARROW     green right-turn arrow unit, hung under the red lamp
//   JP_SIGNAL_PEDESTRIAN two-lamp head: red standing figure over green walking figure; push-button box
//   JP_STREETLIGHT_SINGLE / _DOUBLE / _WALKWAY / _GARDEN   arterial, median, footway and park lights (A–D)
//   JP_SIGN_DIRECTION_BLUE, JP_SIGN_EXPRESSWAY_GREEN, JP_SIGN_REGULATORY, JP_SIGN_PARKING   boards (atlas regions)
//   JP_GUARDRAIL (横断防止柵), JP_BOLLARD, JP_BUS_STOP (pole, shelter), area map board
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Part = [T.BufferGeometry, T.Matrix4?];
const m4 = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(1, 1, 1));
/** Parts merged into one geometry (non-indexed, normals kept). */
export function merge(parts: Part[]) {
  return mergeGeometries(parts.map(([g, m]) => { const c = (g.index ? g.toNonIndexed() : g.clone()); if (m) c.applyMatrix4(m); c.deleteAttribute('uv'); return c; }))!;
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0): Part => [new T.BoxGeometry(w, h, d), m4(x, y, z, ry)];
const cyl = (r0: number, r1: number, h: number, x = 0, y = 0, z = 0, seg = 10, rx = 0, rz = 0): Part => [new T.CylinderGeometry(r1, r0, h, seg), m4(x, y + h / 2, z, 0, rx, rz)];

// ── Materials (shared) ────────────────────────────────────────────────────────────────────────────────────────────────────────
const std = (color: string, roughness = .55, metalness = .35) => new T.MeshStandardMaterial({ color, roughness, metalness });
export const MAT = {
  /** Signal and sign poles: Tokyo's light grey galvanised steel. */
  steel: std('#9aa0a4', .45, .55),
  /** Street-light poles: the darker warm grey of the bay-area arterials. */
  lampPole: std('#6f7477', .5, .55),
  housing: std('#34383c', .6, .2),
  concrete: std('#b2aea4', .9, 0),
  signBack: std('#a3a8ab', .5, .5),
  fence: std('#e8e9e6', .5, .3),
  bollard: std('#3d4247', .55, .3),
  shelterGlass: new T.MeshStandardMaterial({ color: '#9cb7c4', roughness: .1, metalness: .1, transparent: true, opacity: .35, depthWrite: false }),
  shelterRoof: std('#d9dcdc', .45, .3),
  /** Street-light luminaires: unlit by day; `setStreetLights` raises them at night. */
  luminaire: new T.MeshStandardMaterial({ color: '#e9e7e0', roughness: .35, emissive: '#fff1d8', emissiveIntensity: 0 }),
};

/** Lens material: its emissive is the instance colour, so one instanced draw lights each lamp as the controller says. */
function lensMaterial(map: T.Texture | null) {
  const material = new T.MeshStandardMaterial({ color: '#141618', roughness: .25, metalness: 0, emissive: '#ffffff', emissiveMap: map });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      #ifdef USE_COLOR
      totalEmissiveRadiance *= vColor;
      #endif`).replace('#include <color_fragment>', '');
  };
  material.customProgramCacheKey = () => `jp-lens-${map ? map.uuid : 'plain'}`;
  return material;
}

/** Canvas textures for the lamps: a grid of LED dots, and the two pedestrian figures (standing above, walking below). */
function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; draw(g);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const ledTexture = () => canvas(128, 128, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  for (let y = 6; y < 128; y += 11) for (let x = 6 + (y % 2 ? 5 : 0); x < 128; x += 11) {
    if (Math.hypot(x - 64, y - 64) > 60) continue;
    const r = g.createRadialGradient(x, y, 0, x, y, 5); r.addColorStop(0, '#fff'); r.addColorStop(1, '#555');
    g.fillStyle = r; g.beginPath(); g.arc(x, y, 4.4, 0, Math.PI * 2); g.fill();
  }
});
/** The Japanese pedestrian figures (hatted): standing in the top half, walking in the bottom half, white on black. */
const figureTexture = () => canvas(128, 256, g => {
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round';
  const person = (cx: number, top: number, walk: boolean) => {
    g.beginPath(); g.ellipse(cx, top + 16, 15, 7, 0, 0, Math.PI * 2); g.fill();         // hat brim
    g.beginPath(); g.arc(cx, top + 22, 10, 0, Math.PI * 2); g.fill();                    // head
    g.lineWidth = 15; g.beginPath(); g.moveTo(cx, top + 40); g.lineTo(cx + (walk ? 5 : 0), top + 76); g.stroke(); // body
    g.lineWidth = 9;
    if (walk) {
      g.beginPath(); g.moveTo(cx, top + 44); g.lineTo(cx - 20, top + 66); g.moveTo(cx + 2, top + 44); g.lineTo(cx + 22, top + 60); g.stroke();
      g.lineWidth = 11; g.beginPath(); g.moveTo(cx + 5, top + 76); g.lineTo(cx - 18, top + 112); g.moveTo(cx + 5, top + 76); g.lineTo(cx + 26, top + 110); g.stroke();
    } else {
      g.beginPath(); g.moveTo(cx - 6, top + 44); g.lineTo(cx - 12, top + 76); g.moveTo(cx + 6, top + 44); g.lineTo(cx + 12, top + 76); g.stroke();
      g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 5, top + 76); g.lineTo(cx - 7, top + 114); g.moveTo(cx + 5, top + 76); g.lineTo(cx + 7, top + 114); g.stroke();
    }
  };
  person(64, 6, false); person(62, 134, true);
});

// ── Signal heads ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** Lamp centres across a vehicle head, from the driver's left: green, yellow, red (Japanese order). Head centre at the origin. */
export const LAMP_X = [-.4, 0, .4] as const;
export function signalParts() {
  const lens = lensMaterial(ledTexture()), figure = figureTexture(), pedLens = lensMaterial(figure);
  // Vehicle head: thin LED housing 1.25 × 0.4 × 0.15, a hood over each lamp, a hanger up to the arm (0.5 m above the centre).
  const vehicle = merge([box(1.25, .4, .15), ...LAMP_X.map(x => box(.34, .025, .2, x, .17, .14)), box(.06, .32, .06, 0, .36, -.02), box(.5, .05, .08, 0, .5, -.02)]);
  const disc = new T.CircleGeometry(.15, 20).translate(0, 0, .078);
  // Arrow unit under the red lamp: a 0.4 m square housing and a green arrow pointing right.
  const arrowUnit = merge([box(.4, .4, .15, LAMP_X[2], -.45, 0), box(.05, .08, .05, LAMP_X[2], -.22, 0)]);
  const shape = new T.Shape([[-.13, -.035], [.02, -.035], [.02, -.085], [.13, 0], [.02, .085], [.02, .035], [-.13, .035]].map(([x, y]) => new T.Vector2(x, y)));
  const arrow = new T.ShapeGeometry(shape).translate(LAMP_X[2], -.45, .078);
  // Pedestrian head: two 0.36 m lamps stacked in one housing, hood over each, a side bracket to its pole.
  const ped = merge([box(.42, .82, .2), box(.4, .025, .18, 0, .4, .12), box(.4, .025, .18, 0, -.01, .12), box(.08, .08, .34, 0, .2, -.25), box(.08, .08, .34, 0, -.2, -.25)]);
  const pedPlane = (top: boolean) => {
    const g = new T.PlaneGeometry(.32, .36), uv = g.attributes.uv as T.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, top ? .5 + uv.getY(i) * .5 : uv.getY(i) * .5);
    return g.translate(0, top ? .2 : -.2, .102);
  };
  const button = merge([box(.18, .3, .1, 0, 0, 0), box(.07, .07, .02, 0, -.04, .06)]);
  return { vehicle, disc, arrowUnit, arrow, ped, pedTop: pedPlane(true), pedBottom: pedPlane(false), button, lens, pedLens };
}
/** Unit pole (1 m tall, scaled by its height), footing, and a unit arm along +x (1 m, scaled by its length). */
export function poleParts() {
  return {
    pole: merge([cyl(.13, .1, 1, 0, 0, 0, 12), cyl(.15, .15, .06, 0, .97, 0, 12)]),
    footing: merge([box(.62, .12, .62, 0, .03, 0)]),
    arm: merge([[new T.CylinderGeometry(.07, .085, 1, 10), m4(.5, 0, 0, 0, 0, Math.PI / 2)]]),
    post: merge([cyl(.035, .035, 1, 0, 0, 0, 8)]),
  };
}

// ── Street lights (A arterial, B median double, C walkway, D garden) ────────────────────────────────────────────────────────
/** Pole and luminaire for each type, arm towards +x. Heights: A 10 m, B 10 m, C 4.5 m, D 0.9 m (scaled per lamp to its own height). */
export function lightParts() {
  const head = (x: number, y: number, ry = 0) => [box(.78, .12, .34, x, y, 0, ry), box(.6, .02, .26, x, y - .065, 0, ry)];
  const single = merge([cyl(.13, .085, 10, 0, 0, 0, 12), cyl(.24, .24, .4, 0, 0, 0, 12),
    [new T.TorusGeometry(1.1, .055, 6, 12, Math.PI / 2), m4(.0, 8.9, 0, 0, 0, 0)], box(1.2, .1, .1, 1.4, 10.0, 0)]);
  const double = merge([cyl(.14, .09, 10, 0, 0, 0, 12), cyl(.25, .25, .4, 0, 0, 0, 12),
    [new T.TorusGeometry(1.1, .055, 6, 12, Math.PI / 2), m4(0, 8.9, 0)], [new T.TorusGeometry(1.1, .055, 6, 12, Math.PI / 2), m4(0, 8.9, 0, Math.PI)],
    box(1.2, .1, .1, 1.4, 10.0, 0), box(1.2, .1, .1, -1.4, 10.0, 0)]);
  const walkway = merge([cyl(.07, .055, 4.2, 0, 0, 0, 10), cyl(.14, .14, .3, 0, 0, 0, 10), cyl(.2, .2, .05, 0, 4.48, 0, 14)]);
  const garden = merge([cyl(.09, .09, .72, 0, 0, 0, 12), cyl(.1, .1, .04, 0, .86, 0, 12)]);
  return {
    single, double, walkway, garden,
    singleHead: merge(head(2.1, 10.0)), doubleHead: merge([...head(2.1, 10.0), ...head(-2.1, 10.0)]),
    walkwayHead: merge([cyl(.16, .16, .18, 0, 4.3, 0, 14)]), gardenHead: merge([cyl(.095, .095, .14, 0, .72, 0, 12)]),
  };
}

// ── Kerbside ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
/** A 2 m guard-fence bay along +x: two posts, top and mid rails (横断防止柵, white pipe). */
export const fenceBay = () => merge([cyl(.03, .03, .85, 0, 0, 0, 6), [new T.CylinderGeometry(.025, .025, 2, 6), m4(1, .82, 0, 0, 0, Math.PI / 2)],
  [new T.CylinderGeometry(.02, .02, 2, 6), m4(1, .45, 0, 0, 0, Math.PI / 2)]]);
export const bollard = () => merge([cyl(.07, .065, .8, 0, 0, 0, 10), cyl(.075, .075, .05, 0, .8, 0, 10)]);
export const signPost = () => merge([cyl(.035, .035, 1, 0, 0, 0, 8)]);
/** Bus shelter (open front +z): roof, back glass, two posts, bench. */
export function shelterParts() {
  return { frame: merge([box(.08, 2.4, .08, -1.8, 1.2, -.6), box(.08, 2.4, .08, 1.8, 1.2, -.6), box(3.4, .4, .32, 0, .45, -.35)]),
    roof: merge([box(4, .1, 1.7, 0, 2.45, 0)]), glass: merge([box(3.6, 1.9, .03, 0, 1.25, -.66)]) };
}

// ── Sign atlas ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const JP_BLUE = '#1f4e9e', JP_GREEN = '#17693a', JP_RED = '#d0202a';
const FONT = '"IBM Plex Sans JP","Hiragino Sans","Yu Gothic","Meiryo",sans-serif';
export type Region = { u0: number; v0: number; u1: number; v1: number };
/** One 4096² canvas; signs claim rows of regions (shelf packing) and draw themselves there. */
export function createAtlas(size = 4096) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080'; g.fillRect(0, 0, size, size);
  let x = 0, y = 0, row = 0;
  const texture = new T.CanvasTexture(c); texture.colorSpace = T.SRGBColorSpace; texture.anisotropy = 8;
  const material = new T.MeshStandardMaterial({ map: texture, roughness: .45, metalness: .05, emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: .02, side: T.FrontSide });
  return {
    texture, material, g,
    /** A w × h pixel region, drawn by `draw` in local pixels. */
    region(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): Region {
      if (x + w > size) { x = 0; y += row + 4; row = 0; }
      if (y + h > size) throw new Error('jp sign atlas is full');
      g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore();
      const r = { u0: x / size, v0: 1 - (y + h) / size, u1: (x + w) / size, v1: 1 - y / size };
      x += w + 4; row = Math.max(row, h); texture.needsUpdate = true;
      return r;
    },
  };
}
/** A flat board face w × h (metres) facing +z, centred at the origin, its uvs on `r`. `shape`: rect, circle, triangle (point down), octagon. */
export function face(w: number, h: number, r: Region, shape: 'rect' | 'circle' | 'down' = 'rect') {
  let g: T.BufferGeometry;
  if (shape === 'circle') g = new T.CircleGeometry(w / 2, 28);
  else if (shape === 'down') g = new T.ShapeGeometry(new T.Shape([new T.Vector2(-w / 2, h / 2), new T.Vector2(w / 2, h / 2), new T.Vector2(0, -h / 2)]));
  else g = new T.PlaneGeometry(w, h);
  const p = g.attributes.position as T.BufferAttribute, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = r.u0 + (p.getX(i) / w + .5) * (r.u1 - r.u0); uv[i * 2 + 1] = r.v0 + (p.getY(i) / h + .5) * (r.v1 - r.v0); }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}
/** The board's back and edge: a thin metal plate of the same outline behind the face. */
export function back(w: number, h: number, shape: 'rect' | 'circle' | 'down' = 'rect', depth = .03) {
  if (shape === 'circle') return merge([[new T.CylinderGeometry(w / 2, w / 2, depth, 28), m4(0, 0, -depth / 2 - .002, 0, Math.PI / 2)]]);
  if (shape === 'down') return merge([[new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-w / 2, h / 2), new T.Vector2(w / 2, h / 2), new T.Vector2(0, -h / 2)]), { depth, bevelEnabled: false }), m4(0, 0, -depth - .002)]]);
  return merge([box(w, h, depth, 0, 0, -depth / 2 - .002)]);
}

// Sign faces. Each draws into its region: (g, w, h) pixels; text in IBM Plex Sans JP (bundled), English in the same face.
const fit = (g: CanvasRenderingContext2D, text: string, size: number, max: number, weight = 700) => {
  let s = size; do { g.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (g.measureText(text).width > max && s > 10);
};
const roundRect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export type GuideEntry = { turn: 'left' | 'straight' | 'right'; ja: string; en: string };
/** 108系 junction guide (blue): a white junction arrow with each way's place in Japanese and English. 640 × 384 px. */
export function drawGuide(entries: readonly GuideEntry[]) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = JP_BLUE; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff'; g.lineWidth = 10; roundRect(g, 10, 10, w - 20, h - 20, 22); g.stroke();
    // Arrow: stem from the bottom to the junction, branches only where there is an exit.
    const cx = w / 2, cy = h * .56, has = (t: string) => entries.some(e => e.turn === t);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 30; g.lineCap = 'butt';
    g.beginPath(); g.moveTo(cx, h - 26); g.lineTo(cx, cy); g.stroke();
    const head = (x: number, y: number, dx: number, dy: number) => {
      g.beginPath(); g.moveTo(x + dx * 34, y + dy * 34); g.lineTo(x - dy * 30, y + dx * 30); g.lineTo(x + dy * 30, y - dx * 30); g.closePath(); g.fill();
    };
    if (has('straight')) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, 120); g.stroke(); head(cx, 120, 0, -1); }
    if (has('left')) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 150, cy); g.stroke(); head(cx - 150, cy, -1, 0); }
    if (has('right')) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 150, cy); g.stroke(); head(cx + 150, cy, 1, 0); }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
    for (const e of entries) {
      const [x, y, max] = e.turn === 'straight' ? [cx, 72, w - 80] : e.turn === 'left' ? [118, cy - 52, 200] : [w - 118, cy - 52, 200];
      fit(g, e.ja, e.turn === 'straight' ? 48 : 44, max); g.fillText(e.ja, x, y);
      fit(g, e.en, 24, max, 600); g.fillText(e.en, x, y + 30);
    }
  };
}
/** Shuto Expressway green board: route mark (B or 11) in a white hexagon, number badge, Japanese place, subline, English, arrow. 768 × 384 px. */
export function drawExpressway(b: { route: string; number?: string; ja: string; sub?: string; en: string; arrow: 'straight' | 'right' }) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = JP_GREEN; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff'; g.lineWidth = 10; roundRect(g, 10, 10, w - 20, h - 20, 22); g.stroke();
    // Route mark: white hexagon, green route letter/number.
    const hx = 92, hy = 96, r = 56;
    g.fillStyle = '#fff'; g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(hx + r * Math.cos(a), hy + r * Math.sin(a)); } g.closePath(); g.fill();
    g.fillStyle = JP_GREEN; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, b.route, 62, 80, 700); g.fillText(b.route, hx, hy + 3);
    if (b.number) { g.fillStyle = '#fff'; roundRect(g, 30, 168, 124, 52, 10); g.fill(); g.fillStyle = JP_GREEN; fit(g, b.number, 40, 110); g.fillText(b.number, 92, 195); }
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    fit(g, b.ja, 76, w - 330); g.fillText(b.ja, 180, 120);
    if (b.sub) { fit(g, b.sub, 40, w - 330, 600); g.fillText(b.sub, 180, 182); }
    fit(g, b.en, 28, w - 230, 600); g.fillText(b.en, 40, h - 52);
    // Arrow on the right: straight up, or a right bend (exit).
    const ax = w - 96, ay = 210; g.strokeStyle = '#fff'; g.lineWidth = 26;
    g.beginPath(); g.moveTo(ax, ay + 110);
    if (b.arrow === 'straight') { g.lineTo(ax, ay - 70); g.stroke(); g.beginPath(); g.moveTo(ax, ay - 130); g.lineTo(ax - 44, ay - 66); g.lineTo(ax + 44, ay - 66); g.fill(); }
    else { g.lineTo(ax - 20, ay); g.lineTo(ax + 22, ay - 60); g.stroke(); g.beginPath(); g.moveTo(ax + 50, ay - 104); g.lineTo(ax - 4, ay - 82); g.lineTo(ax + 44, ay - 44); g.fill(); }
  };
}
/** 交差点名: white Japanese over its romaji on blue. 512 × 160 px. */
export const drawName = (ja: string, en: string) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = JP_BLUE; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#fff'; g.textAlign = 'center'; fit(g, ja, 70, w - 40); g.fillText(ja, w / 2, 86); fit(g, en, 34, w - 40, 600); g.fillText(en, w / 2, 134);
};
/** Regulatory and instruction signs (道路標識), by kind; 256 px square regions. */
export function drawRegulatory(kind: string, text = '') {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    const c = w / 2, r = w / 2 - 4;
    g.fillStyle = '#a3a8ab'; g.fillRect(0, 0, w, h);
    const disc = (fill: string, ring?: string, ringW = 0) => { g.fillStyle = ring ?? fill; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill(); if (ring) { g.fillStyle = fill; g.beginPath(); g.arc(c, c, r - ringW, 0, Math.PI * 2); g.fill(); } };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    switch (kind) {
      case 'stop': { // 一時停止 (330-A): red inverted triangle, white rim, 止まれ and STOP
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(2, 2); g.lineTo(w - 2, 2); g.lineTo(c, h - 2); g.closePath(); g.fill();
        g.fillStyle = JP_RED; g.beginPath(); g.moveTo(16, 10); g.lineTo(w - 16, 10); g.lineTo(c, h - 26); g.closePath(); g.fill();
        g.fillStyle = '#fff'; fit(g, '止まれ', 64, 170); g.fillText('止まれ', c, 64); fit(g, 'STOP', 32, 100); g.fillText('STOP', c, 112); break;
      }
      case 'noEntry': disc(JP_RED); g.fillStyle = '#fff'; g.fillRect(36, c - 22, w - 72, 44); break; // 進入禁止 (303)
      case 'speed': disc('#fff', JP_RED, 26); g.fillStyle = '#1b4ea3'; fit(g, text, 132, 170, 700); g.fillText(text, c, c + 6); break; // 最高速度 (323)
      case 'noStopping': disc(JP_BLUE, JP_RED, 24); g.strokeStyle = JP_RED; g.lineWidth = 24; g.beginPath(); g.moveTo(c - 70, c - 70); g.lineTo(c + 70, c + 70); g.moveTo(c + 70, c - 70); g.lineTo(c - 70, c + 70); g.stroke(); break; // 駐停車禁止 (315)
      case 'crossing': { // 横断歩道 (407-A): blue square, white triangle, walking figure over stripes
        g.fillStyle = JP_BLUE; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(c, 26); g.lineTo(w - 26, h - 30); g.lineTo(26, h - 30); g.closePath(); g.fill();
        g.fillStyle = '#111'; for (let k = 0; k < 4; k++) g.fillRect(56 + k * 38, h - 62, 22, 22);
        g.beginPath(); g.arc(c + 6, 92, 13, 0, Math.PI * 2); g.fill(); g.lineCap = 'round'; g.strokeStyle = '#111'; g.lineWidth = 12;
        g.beginPath(); g.moveTo(c + 4, 108); g.lineTo(c - 2, 150); g.lineTo(c - 22, 182); g.moveTo(c - 2, 150); g.lineTo(c + 20, 182); g.moveTo(c + 2, 116); g.lineTo(c - 22, 140); g.moveTo(c + 4, 116); g.lineTo(c + 26, 136); g.stroke(); break;
      }
      case 'bikeWalk': { // 自転車及び歩行者専用 (325の3): blue disc, white cyclist and adult with child
        disc(JP_BLUE); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 9; g.lineCap = 'round';
        for (const x of [c - 64, c - 10]) { g.beginPath(); g.arc(x, 92, 22, 0, Math.PI * 2); g.stroke(); }
        g.beginPath(); g.moveTo(c - 64, 92); g.lineTo(c - 40, 62); g.lineTo(c - 10, 92); g.moveTo(c - 40, 62); g.lineTo(c - 34, 46); g.stroke();
        g.beginPath(); g.arc(c - 38, 30, 9, 0, Math.PI * 2); g.fill();
        for (const [x, s] of [[c + 22, 1], [c + 62, .75]] as const) {
          g.beginPath(); g.arc(x, 132 + (1 - s) * 30, 12 * s, 0, Math.PI * 2); g.fill(); g.lineWidth = 11 * s;
          g.beginPath(); g.moveTo(x, 146 + (1 - s) * 30); g.lineTo(x, 190); g.moveTo(x, 190); g.lineTo(x - 12 * s, 222); g.moveTo(x, 190); g.lineTo(x + 12 * s, 222); g.stroke();
        }
        g.lineWidth = 6; g.beginPath(); g.moveTo(c + 30, 170); g.lineTo(c + 54, 176); g.stroke(); break;
      }
      case 'parking': g.fillStyle = JP_BLUE; g.fillRect(4, 4, w - 8, h - 8); g.fillStyle = '#fff'; fit(g, 'P', 200, 200); g.fillText('P', c, c + 8); break; // 駐車場 (404)
      case 'noParkingPlate': // auxiliary plate under 駐停車禁止 (補助標識): white, black text
        g.fillStyle = '#fff'; g.fillRect(4, 4, w - 8, h - 8); g.strokeStyle = '#111'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
        g.fillStyle = '#111'; fit(g, text, 44, w - 40); g.fillText(text, c, c); break;
    }
  };
}
/** Toei bus stop plate: round, white with the green band, stop name and romaji. 256 px. */
export const drawBusStop = (ja: string, en: string) => (g: CanvasRenderingContext2D, w: number) => {
  const c = w / 2; g.fillStyle = '#a3a8ab'; g.fillRect(0, 0, w, w);
  g.fillStyle = '#1d8a4e'; g.beginPath(); g.arc(c, c, c - 4, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(c, c, c - 22, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1d8a4e'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, '都営バス', 30, 160); g.fillText('都営バス', c, 64);
  g.fillStyle = '#111'; fit(g, ja, 46, 190); g.fillText(ja, c, c + 6); fit(g, en, 22, 180, 600); g.fillText(en, c, c + 50);
};
/** Area map (周辺案内図): the 2027 plan around `centre`, north up, landmarks labelled, 現在地 marked. 512 × 640 px. */
export function drawAreaMap(plan: (x: number, z: number) => number, centre: readonly [number, number], labels: readonly { ja: string; at: readonly [number, number] }[]) {
  return (g: CanvasRenderingContext2D, w: number, h: number) => {
    g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, w, h); g.fillStyle = JP_BLUE; g.fillRect(0, 0, w, 86);
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; fit(g, '周辺案内図', 44, 300); g.fillText('周辺案内図', 24, 36); fit(g, 'Area Map', 26, 200, 600); g.fillText('Area Map', 24, 70);
    const span = 700, top = 100, size = h - top - 20, px = size / span, colours = ['#a8d0e6', '#d8e6c8', '#ffffff', '#8b9097', '#efe0c8'];
    const x0 = (w - size) / 2;
    for (let r = 0; r < size; r += 3) for (let k = 0; k < size; k += 3) {
      const v = plan(centre[0] - span / 2 + k / px, centre[1] - span / 2 + r / px); g.fillStyle = colours[v] ?? '#ccc'; g.fillRect(x0 + k, top + r, 3, 3);
    }
    g.fillStyle = '#222'; g.textAlign = 'center';
    for (const l of labels) {
      const lx = x0 + (l.at[0] - centre[0] + span / 2) * px, ly = top + (l.at[1] - centre[1] + span / 2) * px;
      if (lx < x0 + 30 || lx > x0 + size - 30 || ly < top + 14 || ly > top + size - 14) continue;
      fit(g, l.ja, 22, 150, 700); g.fillText(l.ja, lx, ly);
    }
    g.fillStyle = JP_RED; g.beginPath(); g.arc(w / 2, top + size / 2, 11, 0, Math.PI * 2); g.fill();
    fit(g, '現在地', 24, 120); g.fillText('現在地', w / 2, top + size / 2 - 24);
    g.fillStyle = '#222'; g.beginPath(); g.moveTo(w - 40, top + 14); g.lineTo(w - 52, top + 44); g.lineTo(w - 28, top + 44); g.fill(); fit(g, 'N', 20, 30); g.fillText('N', w - 40, top + 58);
  };
}
