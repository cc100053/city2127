#!/usr/bin/env node
// 核對 net.js：與印刷手冊第 2、3 頁逐項相符，沒有 +5V/GND 短路，兩路 5V 不相連，每孔只夾一條線。
// 用法：node docs/led-guide/check.mjs
import assert from 'node:assert/strict';
import { WIRES, PARTS2, CLAMPS, INTERNAL, pinHole } from './net.js';
import { STEPS } from './steps.js';

const par = new Map(), find = x => { if (!par.has(x)) par.set(x, x); while (par.get(x) !== x) x = par.get(x); return x; };
const join = (a, b) => par.set(find(a), find(b));
// 麵包板同一行同一側相通；四條電源排各自相通（前後要靠橋接線）
const node = t => t.startsWith('rail:') ? t.slice(0, 7) : t;
const nets = ({ wires = WIRES, fuses = true } = {}) => {
  par.clear();
  for (const c of CLAMPS) { join(c + '.in', c + '.1'); join(c + '.in', c + '.2'); }
  for (const [a, b] of INTERNAL) join(a, b);
  for (const x of wires) join(node(x.a), node(x.b));
  if (fuses) for (const p of PARTS2) if (p.short) join(p.a, p.b);
};
const same = (a, b) => find(node(a)) === find(node(b));

// 手冊第 2 頁：每個線夾三孔
const manual = {
  P0: ['6266.+', 'F1.a', 'F2.a'], N0: ['6266.-', 'N1.in', 'N4.in'], P1: ['F1.b', 'A.5V', 'P2.in'], N1: ['N0.1', 'A.GND', 'N2.in'],
  P2: ['P1.2', 'cap+', 'rail:Vb29'], N2: ['N1.2', 'cap-', 'rail:Gb28'], P3: ['F2.b', 'P4.in', null], P4: ['P3.1', 'B.5V', null], N4: ['N0.2', 'B.GND', null],
};
const ends = [...WIRES.map(x => [x.a, x.b]), ['cap+', PARTS2[0].a], ['cap-', PARTS2[0].b]];
const other = t => { const hit = ends.filter(e => e.includes(t)); assert(hit.length <= 1, `${t} 夾了 ${hit.length} 條線`); return hit[0] ? hit[0].find(x => x !== t) : null; };
for (const [c, want] of Object.entries(manual)) assert.deepEqual([other(c + '.in'), other(c + '.1'), other(c + '.2')], want, c);

// 手冊第 3 頁：20 隻腳
nets();
const V = 'P0.in', G = 'N0.in';
for (const n of [1, 20]) assert(same(pinHole(n), V), `腳 ${n} 要接 V`);
for (const n of [3, 4, 5, 6, 7, 8, 9, 10, 19]) assert(same(pinHole(n), G), `腳 ${n} 要接 G`);
assert(same(pinHole(2), 'esp.16'));
for (let n = 11; n <= 17; n++) for (const x of [...WIRES, ...PARTS2]) assert(![x.a, x.b].includes(pinHole(n)), `腳 ${n} 必須懸空`);
assert(!same(pinHole(18), 'A.DIN'), '18 腳要經電阻才到 DIN');
const res = PARTS2.find(p => p.id === 'res');
assert(same(res.a, pinHole(18)) && same(res.b, 'A.DIN'));
const c104 = PARTS2.find(p => p.id === 'c104');
assert(same(c104.a, V) && same(c104.b, G));

// 安全
assert(!same(V, G), '+5V 與 GND 短路');
for (const t of ['A.DIN', 'esp.16', pinHole(18)]) assert(!same(t, V) && !same(t, G), t);
assert(same('esp.GND', G), 'ESP32 要共地');
for (const x of WIRES) assert(!/esp\.(5V|VIN|3V3)/.test(x.a + x.b), 'ESP32 電源腳不可接線');
for (const t of ['A.5V', 'B.5V']) assert(same(t, V));
for (const t of ['A.GND', 'B.GND']) assert(same(t, G));
nets({ fuses: false });
assert(!same('P0.in', 'P1.in') && !same('P0.in', 'P3.in'), '未裝保險絲時燈帶不可有電');
const used = new Set();
for (const x of WIRES) for (const t of [x.a, x.b]) if (t.startsWith('rail:')) {
  assert(!used.has(t), `${t} 插了兩條線`); used.add(t);
  assert(+t.match(/\d+$/)[0] % 6, `${t} 不是真實的孔`);
}

// 步驟：每條線、每件零件都有人教，次數只有一次；保險絲最後裝
const seen = [], fuseAt = [], order = {};
STEPS.forEach((s, i) => s.acts.forEach((a, j) => { for (const x of a.add || []) { seen.push(x); order[x] = i * 100 + j; if (x.startsWith('fuse')) fuseAt.push(i * 100 + j); } }));
assert.equal(new Set(seen).size, seen.length, '有零件重複安裝');
for (const x of [...WIRES, ...PARTS2]) assert(seen.includes(x.id), `${x.id} 沒有步驟教`);
for (const x of WIRES) assert(order[x.id] < Math.min(...fuseAt), `${x.id} 要在保險絲之前`);
STEPS.forEach((s, i) => s.acts.forEach((a, j) => { if ((a.add || []).some(x => WIRES.some(w => w.id === x))) assert(!powerAt(i, j).led, `${s.title}：帶電接線`); }));
function powerAt(I, J) { const p = { led: false, usb: false }; for (let i = 0; i <= I; i++) STEPS[i].acts.forEach((a, j) => { if (i < I || j <= J) Object.assign(p, a.pow || {}); }); return p; }
console.log(`led-guide check PASS（${WIRES.length} 條線、${CLAMPS.length} 個線夾、20 隻腳、${STEPS.length} 步）`);
