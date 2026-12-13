import assert from './assert.ts';
import { BoxGeometry, Group, Mesh } from 'three';
import { GTAOShader } from 'three/addons/shaders/GTAOShader.js';
import { AO_PLAN_CLIP, dropSmallShadowCasters, renderQuality, renderScale, shadowScheduler } from '../src/renderQuality.ts';

// The default and unknown values keep the full exhibition look; only `quality=low` drops the costly passes.
const full = { pixelRatioCap: 1.5, msaaSamples: 2, ambientOcclusion: true, aoScale: .35, shadows: true, shadowHz: 4, scale: 1, shadowMinRadius: 0 };
assert.deepEqual(renderQuality(''), full);
assert.deepEqual(renderQuality('?survey&hour=15'), full);
assert.deepEqual(renderQuality('?quality=high'), full);
assert.deepEqual(renderQuality('?survey&quality=low'), { pixelRatioCap: 1, msaaSamples: 0, ambientOcclusion: false, aoScale: .5, shadows: false, shadowHz: 4, scale: 1, shadowMinRadius: 0 });
assert.equal(renderScale(''), 1);
assert.equal(renderScale('?scale=0.75'), .75);
assert.equal(renderScale('?scale=0.2'), 1);
assert.equal(renderScale('?scale=abc'), 1);
// The medium candidate: cheaper passes, 75 % resolution unless ?scale says otherwise.
const medium = renderQuality('?quality=medium');
assert.ok(medium.msaaSamples === 0 && medium.ambientOcclusion && medium.aoScale < full.aoScale && medium.shadows && medium.shadowMinRadius > 0);
assert.equal(renderScale('?quality=medium'), .75);
assert.equal(renderScale('?quality=medium&scale=0.5'), .5);
assert.equal(renderScale('?quality=medium&scale=1'), 1);
const root = new Group(), small = new Mesh(new BoxGeometry(1, 1, 1)), big = new Mesh(new BoxGeometry(1, 1, 1));
big.scale.set(10, 10, 10); small.castShadow = big.castShadow = true; root.add(small, big); root.updateMatrixWorld(true);
dropSmallShadowCasters(root, 3);
assert.ok(!small.castShadow && big.castShadow, 'only the small mesh stops casting');
// The AO plan clip patches one line of three's GTAO shader: a three upgrade that rewrites it must fail here, not silently in the venue.
assert.ok(GTAOShader.fragmentShader.includes(AO_PLAN_CLIP[0]), 'GTAO shader still has the clip-box line AO_PLAN_CLIP replaces');
console.log('renderQuality ok');


function draws(fps: number, moving: boolean, height: number) {
  const due = shadowScheduler(4);
  let count = 0;
  for (let i = 0; i < fps * 4; i++) {
    if (due(i * 1000 / fps, moving ? 15 + i / 1000 : 15, height) && i >= fps * 3) count++;
  }
  return count;
}
assert.equal(draws(60, false, .3), 4);
assert.equal(draws(60, true, .7), 12);
assert.equal(draws(60, true, .3), 20);
assert.equal(draws(24, true, .3), 8);
assert.equal(draws(16, true, .3), 4);
const horizon = shadowScheduler(4);
assert.ok(horizon(0, 17.99, .001));
assert.ok(horizon(16, 18.01, -.001));
