// A QR code for one short address (the staff phone's link on /admin): version 4, level L, byte mode, mask 0. That is 33 × 33 modules and
// up to 78 bytes, one block, so no library. Checked against OpenCV's reader (docs/handoffs/guest-hologram-console.md).
const SIZE = 33, DATA = 80, ECC = 20;

function remainder(data: number[]): number[] {
  const mul = (a: number, b: number) => { let r = 0; for (let i = 7; i >= 0; i--) r = (r << 1) ^ ((r >> 7) * 0x11d) ^ ((b >> i & 1) * a); return r; };
  const generator = Array<number>(ECC).fill(0); generator[ECC - 1] = 1;
  for (let i = 0, root = 1; i < ECC; i++, root = mul(root, 2)) for (let j = 0; j < ECC; j++) generator[j] = mul(generator[j], root) ^ (generator[j + 1] ?? 0);
  const rest = Array<number>(ECC).fill(0);
  for (const byte of data) { const factor = byte ^ rest.shift()!; rest.push(0); generator.forEach((g, i) => { rest[i] ^= mul(g, factor); }); }
  return rest;
}

/** Rows of modules (true: dark), or undefined when the text is too long. */
export function qrModules(text: string): boolean[][] | undefined {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length > DATA - 2) return undefined;
  // Mode 0100, eight bits of length, the bytes, a 0000 terminator: the whole stream sits half a byte off.
  const stream = [4, bytes.length >> 4, bytes.length & 15, ...bytes.flatMap(b => [b >> 4, b & 15]), 0], data: number[] = [];
  for (let i = 0; i < stream.length; i += 2) data.push(stream[i] << 4 | stream[i + 1]);
  for (let pad = 0xec; data.length < DATA; pad ^= 0xec ^ 0x11) data.push(pad);
  const all = [...data, ...remainder(data)];

  const dark = Array.from({ length: SIZE }, () => Array<boolean>(SIZE).fill(false)), fixed = dark.map(row => row.map(() => false));
  const set = (x: number, y: number, on: boolean) => { if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) { dark[y][x] = on; fixed[y][x] = true; } };
  for (let i = 0; i < SIZE; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [SIZE - 4, 3], [3, SIZE - 4]])
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const ring = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, ring !== 2 && ring !== 4); }
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(26 + x, 26 + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  // Format bits: level L (01), mask 0, with their own check bits; written twice.
  let check = 8; for (let i = 0; i < 10; i++) check = (check << 1) ^ ((check >> 9) * 0x537);
  const format = (8 << 10 | check) ^ 0x5412, bit = (i: number) => (format >> i & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(i));
  set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
  for (let i = 0; i < 8; i++) set(SIZE - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) set(8, SIZE - 15 + i, bit(i));
  set(8, SIZE - 8, true);

  let i = 0;
  for (let right = SIZE - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < SIZE; step++) for (const x of [right, right - 1]) {
      const y = (right + 1 & 2) === 0 ? SIZE - 1 - step : step;
      if (fixed[y][x]) continue;
      const on = i < all.length * 8 && (all[i >> 3] >> (7 - (i & 7)) & 1) === 1; i++;
      dark[y][x] = on !== ((x + y) % 2 === 0);
    }
  }
  return dark;
}

/** Always dark on white with its quiet zone, whatever the page's theme. */
export function qrSvg(text: string): string {
  const modules = qrModules(text);
  if (!modules) return '';
  const path = modules.flatMap((row, y) => row.map((on, x) => on ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE + 8} ${SIZE + 8}" shape-rendering="crispEdges" role="img" aria-label="QRコード"><path fill="#fff" d="M0 0h${SIZE + 8}v${SIZE + 8}H0z"/><path d="${path}"/></svg>`;
}
