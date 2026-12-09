// The team's 2027 city as the time jump draws it (src/odaiba2027.ts): tree and lamp sizes, and windows that follow the hour.
import assert from './assert.ts';
import { emptyHeight, glow2027, ODAIBA_2027_CITY } from '../src/odaiba2027.ts';
import { isSharedRoot } from '../src/timeJump.ts';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

assert.ok(ODAIBA_2027_CITY.every(part => existsSync(fileURLToPath(part.url)) && isSharedRoot(part.name)), 'the three GLBs are there and stay off the 2127 side');
assert.equal(emptyHeight('TREE27_round.012', { height_m: 6.2 }, 1.4), 6.2);
assert.equal(emptyHeight('TREE27_columnar.001', {}, 2), 22);
assert.equal(emptyHeight('LAMP27_bollard', {}, 1), 1);
assert.ok(glow2027('z27_block_WIN', 0) < .05 && glow2027('z27_block_WIN', 1) === 1, 'windows are dark at noon and lit at night');
assert.ok(glow2027('mp27_signs_WIN', 0) > glow2027('z27_block_WIN', 0), 'signs still read by day');
console.log('odaiba2027: ok');
