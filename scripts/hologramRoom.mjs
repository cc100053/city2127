// What the big screen sees while a guest turns a hologram (survey/src/shared/hologram.ts `yaw`), measured in the live city, at dev time:
//   npm run dev -- --port 5180   then   node --experimental-strip-types scripts/hologramRoom.mjs [http://127.0.0.1:5180] [Q01A …] [--all]
// Every building with nine mixes of its neighbours' options between them (three each), over the tour's moves, early and late in the stay,
// tipped down, level and up, every 3° of its own range (--all: of ±35°, to choose limits). A line per building: yaw:seen/near in %, the
// worst of all those poses. seen: how much of the building nothing stands in front of (trees round its foot and its own shell count, so compare with
// 0°); near: how much of the frame is within 12 m of the lens. Fails where half of what 0° shows is hidden and the thing that hides it is that near.
import { launchBrowser } from './capture.mjs';
import { HOLOGRAMS, clampTurn } from '../survey/src/shared/hologram.ts';

const args = process.argv.slice(2), base = args.find(a => a.startsWith('http')) ?? 'http://127.0.0.1:5180', only = args.filter(a => /^Q0\d[ABC]$/.test(a));
const range = id => args.includes('--all') ? [-35, 35] : [-99, 99].map(yaw => clampTurn(id, { yaw, pitch: 0 }).yaw);
const worst = {}, browser = await launchBrowser();
try {
  for (const m of [0, 1, 2]) for (const k of [0, 1, 2]) {
    const shown = Array.from({ length: 9 }, (_, i) => `Q0${i + 1}${'ABC'[(m * (i + 1) + k) % 3]}`), ids = shown.filter(id => !only.length || only.includes(id));
    if (!ids.length) continue;
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    await page.routeWebSocket(/./, () => {});
    await page.goto(`${base}/?rotation&nopanel&hour=12&reviewTime=20&jump=${shown.map(id => `${id.slice(0, 3)}:${id[3]}`).join(',')}`);
    for (const id of shown) await page.waitForFunction(name => { for (let o = window.cityScene?.getObjectByName(name); ; o = o.parent) if (!o?.visible) return false; else if (o === window.cityScene) return !!window.cityTourStops; }, HOLOGRAMS[id].root, { timeout: 240_000 });
    await page.waitForTimeout(15_000); // build-up and fades
    for (const id of ids) {
      const rows = await page.evaluate(async ({ id, root, from, to }) => {
        const T = await import('/node_modules/.vite/deps/three.js'), { glide, stopFov, wayPast } = await import('/opening/tourCamera.js');
        const [s] = await window.cityTourStops({ [id.slice(0, 3)]: id[3] }), stop = { ...s, pos: new T.Vector3(...s.position), aim: new T.Vector3(...s.target) };
        const { cityScene: scene, cityRenderer: renderer } = window, W = 240, H = 135, target = new T.WebGLRenderTarget(W, H), pixels = new Uint8Array(W * H * 4);
        const own = new Set(), mine = [], other = [], masks = new Map();
        scene.getObjectByName(root).traverse(o => own.add(o));
        scene.traverseVisible(o => {
          if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
          const solid = o.isMesh && !o.isSkinnedMesh && ![o.material].flat()[0].transparent;
          masks.set(o, o.layers.mask); o.layers.mask = 0;
          if (solid) (own.has(o) ? mine : other).push(o);
        });
        const show = (list, on) => { for (const o of list) o.layers.mask = on ? 1 : 0; };
        const flat = color => new T.MeshBasicMaterial({ color, side: T.DoubleSide, fog: false, toneMapped: false }), white = flat(0xffffff), black = flat(0);
        const was = { background: scene.background, override: scene.overrideMaterial, clear: renderer.autoClear, target: renderer.getRenderTarget(), shadows: renderer.shadowMap.autoUpdate, colour: renderer.getClearColor(new T.Color()), alpha: renderer.getClearAlpha() };
        const lens = new T.PerspectiveCamera(stopFov(stop), W / H, 2, 3000), close = new T.PerspectiveCamera(stopFov(stop), W / H, 2, 12), out = [];
        const draw = (camera, material) => { scene.overrideMaterial = material; renderer.render(scene, camera); };
        const count = () => { renderer.readRenderTargetPixels(target, 0, 0, W, H, pixels); let n = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 127) n++; return n; };
        const ways = new Map(['arc', 'climb', 'skim', 'push'].flatMap(move => [1, -1].map(side => { const way = wayPast(stop, move, side); return [move + way.gain, way]; })));
        const yaws = [0]; for (let y = from; y < to; y += 3) yaws.push(y); yaws.push(to);
        try {
          scene.background = null; renderer.setClearColor(0, 1); renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(target);
          for (const way of ways.values()) for (const held of [2, 8]) for (const pitch of [-4, 0, 8]) for (const yaw of yaws) {
            const { pos, aim } = glide(stop, way, held, { yaw: yaw * Math.PI / 180, pitch: pitch * Math.PI / 180, own: 0 });
            for (const c of [lens, close]) { c.position.copy(pos); c.lookAt(aim); c.updateMatrixWorld(); }
            show(mine, false); show(other, true); renderer.clear(); draw(lens, black);
            show(other, false); show(mine, true); draw(lens, white); const seen = count();
            renderer.clear(); draw(lens, white); const all = count();
            show(mine, false); show(other, true); renderer.clear(); draw(close, white);
            out.push([yaw, all ? seen / all : 0, count() / (W * H)]);
          }
        } finally {
          for (const [o, mask] of masks) o.layers.mask = mask;
          scene.background = was.background; scene.overrideMaterial = was.override; renderer.autoClear = was.clear; renderer.shadowMap.autoUpdate = was.shadows;
          renderer.setRenderTarget(was.target); renderer.setClearColor(was.colour, was.alpha); target.dispose();
        }
        return out;
      }, { id, root: HOLOGRAMS[id].root, from: range(id)[0], to: range(id)[1] });
      const at = worst[id] ??= new Map();
      for (const [yaw, seen, near] of rows) { const w = at.get(yaw) ?? { seen: 1, near: 0, both: 0 }; at.set(yaw, { seen: Math.min(w.seen, seen), near: Math.max(w.near, near), both: Math.max(w.both, Math.min(near, 1 - seen)) }); }
    }
    await page.close();
  }
} finally { await browser.close(); }
let bad = 0;
for (const id of Object.keys(worst).sort()) {
  const at = [...worst[id]].sort((a, b) => a[0] - b[0]), front = worst[id].get(0).seen, fails = at.filter(([, w]) => w.seen < front / 2 && w.both > .3);
  bad += fails.length;
  console.log(`${id} ${fails.length ? 'FAIL' : 'ok'} ${at.map(([yaw, w]) => `${yaw}:${(w.seen * 100).toFixed(0)}/${(w.near * 100).toFixed(0)}`).join(' ')}`);
}
if (bad) process.exitCode = 1;
