import assert from './assert.ts';
import { BoxGeometry, Group, Mesh } from 'three';
import { dropSmallShadowCasters, renderQuality, renderScale } from '../src/renderQuality.ts';

// The default and unknown values keep the full exhibition look (FXAA instead of MSAA, 2026-12-06);
// only `quality=low` drops the costly passes.
const full = { pixelRatioCap: 1.5, msaaSamples: 0, ambientOcclusion: true, aoScale: .5, shadows: true, shadowHz: 4, scale: 1, shadowMinRadius: 0, fxaa: true };
assert.deepEqual(renderQuality(''), full);
assert.deepEqual(renderQuality('?survey&hour=15'), full);
assert.deepEqual(renderQuality('?quality=high'), full);
assert.deepEqual(renderQuality('?survey&quality=low'), { pixelRatioCap: 1, msaaSamples: 0, ambientOcclusion: false, aoScale: .5, shadows: false, shadowHz: 4, scale: 1, shadowMinRadius: 0, fxaa: false });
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
console.log('renderQuality ok');
