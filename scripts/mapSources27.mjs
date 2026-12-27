import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export const cityAsset = zone => new URL(`../asset/models/odaiba2027/odaiba2027_${zone}.glb`, import.meta.url);

// A delivery can move surfaces between files. Require a fresh bake for the whole set.
export function mapSources27() {
  const hash = url => createHash('sha256').update(readFileSync(url)).digest('hex');
  const zones = ['core', 'mid', 'fuji', 'detail', 'backdrop', 'trees', 'props'];
  return { version: 6, glb: Object.fromEntries(zones.map(zone => [zone, hash(cityAsset(zone))])),
    rail: hash(new URL('../src/transit27/rail.json', import.meta.url)),
    trench: hash(new URL('../src/trench27.ts', import.meta.url)),
    shore: hash(new URL('../src/shore27.ts', import.meta.url)),
    roadEdges: hash(new URL('../src/roadEdges27.ts', import.meta.url)) };
}
