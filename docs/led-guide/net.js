// 唯一的接線資料來源：3D 電線、步驟文字與 check.mjs 全部由此生成。
// 端點寫法：'P0.in' 'P0.1' 'P0.2'（線夾）、'bb:f9'（麵包板前側第 9 行）、'bb:b20'（後側第 20 行）、
// 'rail:Vf8'（V 排、前側、第 8 格；V/G × f 前 / b 後）、'esp.16' 等。
export const K = { // 線材：顏色照實物，不以改色表示功能
  black: { c: '#1b1d1f', r: .105, name: '黑色 3464 線' },
  blackTape: { c: '#1b1d1f', r: .105, tape: true, name: '黑色 3464 線，兩端貼紅標' },
  awg14: { c: '#c8231d', r: .17, tape: true, name: '保險絲座自帶紅線，端部貼紅標' },
  tailR: { c: '#d8262a', r: .08, name: '燈帶散開的紅線' },
  tailB: { c: '#1d1f22', r: .08, name: '燈帶散開的黑線' },
  jr: { c: '#d43a2f', r: .065, pin: true, name: '紅色跳線' },
  jb: { c: '#24272a', r: .065, pin: true, name: '黑色跳線' },
  jp: { c: '#7a4fb0', r: .065, pin: true, name: '紫色跳線' },
  mate: { c: '#0f9a72', r: .08, pin: true, name: '三腳配對線中對住綠線的一條' },
};
const w = (id, a, b, k, x = {}) => ({ id, a, b, k, ...x });
export const WIRES = [
  w('w1', '6266.+', 'P0.in', 'blackTape', { len: '0.2 m' }),
  w('w2', '6266.-', 'N0.in', 'black', { len: '0.2 m' }),
  w('w3', 'P0.1', 'F1.a', 'awg14'),
  w('w4', 'P0.2', 'F2.a', 'awg14'),
  w('w5', 'F1.b', 'P1.in', 'awg14'),
  w('w6', 'F2.b', 'P3.in', 'awg14'),
  w('w7', 'N0.1', 'N1.in', 'black', { len: '0.2 m' }),
  w('w8', 'N0.2', 'N4.in', 'black', { len: '1.8 m' }),
  w('w9', 'P3.1', 'P4.in', 'blackTape', { len: '1.8 m' }),
  w('w10', 'A.5V', 'P1.1', 'tailR'),
  w('w11', 'A.GND', 'N1.1', 'tailB'),
  w('w12', 'B.5V', 'P4.1', 'tailR'),
  w('w13', 'B.GND', 'N4.1', 'tailB'),
  w('w14', 'P1.2', 'P2.in', 'blackTape', { len: '0.2 m' }),
  w('w15', 'N1.2', 'N2.in', 'black', { len: '0.2 m' }),
  w('w16', 'P2.2', 'rail:Vb29', 'jr'),
  w('w17', 'N2.2', 'rail:Gb28', 'jb'),
  w('v20', 'bb:b8', 'rail:Vb8', 'jr', { col: 3 }),
  w('g19', 'bb:b9', 'rail:Gb9', 'jb', { col: 3 }),
  w('vv', 'rail:Vb26', 'rail:Vf26', 'jr'),
  w('gg', 'rail:Gb25', 'rail:Gf25', 'jb'),
  w('v1', 'bb:f8', 'rail:Vf8', 'jr', { col: 3 }),
  ...[[10, 10], [11, 11], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 19]]
    .map(([r, h], i) => w('g' + (i + 3), 'bb:f' + r, 'rail:Gf' + h, 'jb', { col: 3 })),
  w('data', 'JM.DIN', 'bb:b20', 'mate', { col: 3 }),
  w('egnd', 'esp.GND', 'rail:Gf2', 'jb'),
  w('gpio', 'esp.16', 'bb:f9', 'jp', { col: 2 }),
];
// 兩腳零件：只在 check 中檢查腳位，不當作導線（保險絲例外：裝上後導通）
export const PARTS2 = [
  { id: 'cap', a: 'P2.1', b: 'N2.1', pol: true },
  { id: 'c104', a: 'bb:b8', b: 'bb:b9' },
  { id: 'res', a: 'bb:b10', b: 'bb:b20' },
  { id: 'r10k', a: 'bb:f9', b: 'rail:Gf4' },
  { id: 'fuse1', a: 'F1.a', b: 'F1.b', short: true },
  { id: 'fuse2', a: 'F2.a', b: 'F2.b', short: true },
];
export const CLAMPS = ['P0', 'N0', 'P1', 'N1', 'P2', 'N2', 'P3', 'P4', 'N4'];
// SN74HCT245N 腳 → 麵包板行。缺口向左：1–10 腳在前側由左至右，20–11 腳在後側。
export const pinHole = n => n <= 10 ? 'bb:f' + (7 + n) : 'bb:b' + (28 - n);
export const PIN = ['', 'DIR', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'GND', 'B8', 'B7', 'B6', 'B5', 'B4', 'B3', 'B2', 'B1', '/OE', 'VCC'];
// 燈帶三腳插（A 端插孔款，已對實物）與配對插頭
export const INTERNAL = [['A.DIN', 'JA.DIN'], ['A.5V', 'JA.5V'], ['A.GND', 'JA.GND'], ['JA.DIN', 'JM.DIN'], ['JA.5V', 'JM.5V'], ['JA.GND', 'JM.GND'], ['A.5V', 'B.5V'], ['A.GND', 'B.GND']];

export function termName(t) {
  let m;
  if ((m = t.match(/^([PN]\d)\.(in|1|2)$/))) return `${m[1]} ${{ in: '入口', 1: '出口①', 2: '出口②' }[m[2]]}`;
  if ((m = t.match(/^F(\d)\.(a|b)$/))) return `F${m[1]} 座${m[2] === 'a' ? '第一' : '第二'}條線`;
  if ((m = t.match(/^bb:([fb])(\d+)$/))) {
    for (let n = 1; n <= 20; n++) if (pinHole(n) === t) return `晶片 ${n} 腳旁的孔`;
    return `麵包板${m[1] === 'f' ? '前' : '後'}側第 ${m[2]} 行`;
  }
  if ((m = t.match(/^rail:([VG])([fb])(\d+)$/))) return `${m[2] === 'f' ? '前' : '後'}側 ${m[1]} 排（${m[1] === 'V' ? '＋' : '−'}）`;
  return { '6266.+': '6266 紅掣（＋）', '6266.-': '6266 黑掣（−）', 'A.5V': '燈頭 A 紅線', 'A.GND': '燈頭 A 黑線', 'B.5V': '燈尾 B 紅線', 'B.GND': '燈尾 B 黑線',
    'JM.DIN': '配對插頭（對住綠線）', 'esp.GND': 'ESP32 的 GND', 'esp.16': 'ESP32 的 GPIO16', 'esp.VIN': 'ESP32 的 5V / VIN' }[t] || t;
}
