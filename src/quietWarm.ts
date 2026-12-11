// 重載後的暖機補完 (rex 2026-12-11: "can't we keep drawing them on the voting section?"; "render the first 4 questions models, then the
// other"). After a reload mid-journey the big screen warms only that guest's journey (opening/opening.js warmJourney) so it comes back
// fast; the models it skipped warm here, out of sight, a few meshes at a time while the screen idles or the next guest answers. A step
// compiles each mesh's programs as the frame draws them (whole, then as the wave's cut clone, src/timeJumpCut.ts) and uploads their
// textures. Nothing is drawn, so nothing shows: the cost is the compile itself, kept to a small budget per frame. A normal live boot
// does the same with all 27 (rex 2026-12-11: the idle city shows as soon as the journey's own moments are warm).
import type * as T from 'three';
import { cutMaterial, cuttable } from './timeJumpCut.ts';

const drawable = (o: T.Object3D) => !!((o as T.Mesh).isMesh || (o as T.Points).isPoints || (o as T.Line).isLine || (o as T.Sprite).isSprite);
/** A cut clone already (its own key ends in the side's tag): cloning it again would compile a program the city never draws. */
const isCutClone = (m: T.Material) => /\|tjcut-?1$/.test(m.customProgramCacheKey());
/** Meshes per compile call: each call also gathers the scene's lights once. */
const BATCH = 8;

export type QuietWarmHooks = {
  /** Compiles every drawable `items` lists, as the frame would draw it (main.ts: renderer.compile into the scene's own target). */
  compile: (items: readonly T.Object3D[]) => void;
  /** Uploads one texture (main.ts: renderer.initTexture). */
  upload: (texture: T.Texture) => void;
  now?: () => number;
};

export function createQuietWarm({ compile, upload, now = () => performance.now() }: QuietWarmHooks) {
  /** Drawables still to warm, the next first. */
  let queue: T.Object3D[] = [];
  const queued = new WeakSet<T.Object3D>(), uploaded = new WeakSet<T.Texture>();
  function textures(material: T.Material) {
    for (const [key, value] of Object.entries(material)) {
      const texture = value as T.Texture | null;
      // The scene's environment is the PMREM the frame already draws with; a material's own envMap goes the same way.
      if (key === 'envMap' || !texture?.isTexture || uploaded.has(texture)) continue;
      uploaded.add(texture);
      upload(texture);
    }
  }
  function warm(items: T.Object3D[]) {
    compile(items);
    // The wave draws a 2127 mesh on its cut clone while the front runs through it: swapped for this compile only, in the same task.
    const swapped: [T.Mesh, T.Mesh['material']][] = [];
    for (const item of items) {
      const mesh = item as T.Mesh, own = mesh.material, list = [own].flat();
      if (!mesh.isMesh || !own || !list.every(cuttable) || list.some(isCutClone)) continue;
      swapped.push([mesh, own]);
      mesh.material = Array.isArray(own) ? own.map(m => cutMaterial(m, 1)) : cutMaterial(own, 1);
    }
    try { if (swapped.length) compile(swapped.map(([mesh]) => mesh)); }
    finally { for (const [mesh, own] of swapped) mesh.material = own; }
    for (const item of items) for (const material of [(item as T.Mesh).material].flat()) if (material) textures(material);
  }
  return {
    /** Queues the drawables under `roots`, in order, after those already waiting; `first` puts them (or what is left of them) ahead. */
    add(roots: Iterable<T.Object3D>, first = false) {
      const fresh: T.Object3D[] = [];
      for (const root of roots) root.traverse(o => { if (drawable(o) && (first ? queue.includes(o) || !queued.has(o) : !queued.has(o))) fresh.push(o); });
      for (const o of fresh) queued.add(o);
      if (first) { const ahead = new Set(fresh); queue = [...fresh, ...queue.filter(o => !ahead.has(o))]; }
      else queue.push(...fresh);
    },
    /** Warms what is still waiting under `roots` at once, whatever the budget (a guest's models as their journey starts); returns how
     *  many drawables that took. */
    now(roots: Iterable<T.Object3D>) {
      const due = new Set<T.Object3D>();
      for (const root of roots) root.traverse(o => { if (drawable(o) && (queue.includes(o) || !queued.has(o))) due.add(o); });
      for (const o of due) queued.add(o);
      queue = queue.filter(o => !due.has(o));
      const list = [...due];
      for (let i = 0; i < list.length; i += BATCH) warm(list.slice(i, i + BATCH));
      return list.length;
    },
    /** Warms queued drawables in batches until `budget` ms have gone (0: none, only the count); returns how many are left. */
    step(budget: number) {
      const start = now();
      while (queue.length && (now() - start < budget)) warm(queue.splice(0, BATCH));
      return queue.length;
    },
    get left() { return queue.length; },
  };
}
