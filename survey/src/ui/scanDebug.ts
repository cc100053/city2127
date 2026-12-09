// `/guest?hand&scandebug`: the guest character scan, step by step, on the iPad itself (real-device check, rex 2026-12-09). A staff
// check, never for guests: the live camera, each picture's parts as the model saw them (colours, not the picture), the numbers that
// decide each cue and the last steps. Nothing is stored or sent from here.
import type { ScanReport } from './guestScan.ts';
import { PART } from './scanLook.ts';

const COLOURS: Record<number, [number, number, number]> = {
  [PART.background]: [20, 20, 24], [PART.hair]: [150, 90, 30], [PART.body]: [240, 200, 170], [PART.face]: [255, 150, 150], [PART.clothes]: [60, 140, 255], [PART.other]: [80, 230, 90],
};
const STEPS: Record<string, string> = { begin: '開始', 'waiting for the line': '説明文が見えるまで待機', 'no picture': '画像なし', taken: '送信時に確定', dropped: '中止' };
const NAMES = ['背景', '髪', '肌', '顔', '服', 'その他（眼鏡・帽子など）'];

export function mountScanDebug(stream: () => MediaStream | undefined) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;width:360px;max-height:96vh;overflow:auto;background:rgba(0,0,0,.82);color:#fff;'
    + 'font:12px/1.4 ui-monospace,Menlo,monospace;padding:8px;border-radius:8px;pointer-events:none';
  const live = document.createElement('video');
  live.muted = true; live.playsInline = true; live.autoplay = true; live.setAttribute('playsinline', '');
  live.style.cssText = 'width:100%;transform:scaleX(-1);border-radius:4px;background:#111';
  const masks = document.createElement('div'), mask = document.createElement('canvas'), headMask = document.createElement('canvas');
  masks.style.cssText = 'display:flex;gap:6px;margin-top:6px';
  mask.style.cssText = 'width:64%;border-radius:4px;transform:scaleX(-1);image-rendering:pixelated';
  headMask.style.cssText = 'width:34%;align-self:flex-start;border-radius:4px;transform:scaleX(-1);image-rendering:pixelated';
  masks.append(mask, headMask);
  const legend = document.createElement('div');
  legend.innerHTML = NAMES.map((name, i) => `<span style="color:rgb(${COLOURS[i].join(',')})">■</span>${name}`).join(' ');
  const facts = document.createElement('pre'), log = document.createElement('pre');
  for (const pre of [facts, log]) pre.style.cssText = 'white-space:pre-wrap;margin:6px 0 0';
  box.append('スキャン診断（スタッフ用・保存も送信もしません）', live, masks, legend, facts, log);
  document.body.append(box);
  const lines: string[] = [];
  setInterval(() => {
    const s = stream() ?? null;
    if (live.srcObject !== s) { live.srcObject = s; if (s) void live.play().catch(() => {}); }
    const track = s?.getVideoTracks()[0], set = track?.getSettings();
    facts.dataset.camera = set ? `カメラ ${set.width}×${set.height} ${set.frameRate ?? '?'}fps ${track!.label}` : 'カメラなし';
    if (!facts.textContent) facts.textContent = facts.dataset.camera;
  }, 500);

  return (r: ScanReport) => {
    const time = new Date().toLocaleTimeString('ja-JP', { hour12: false });
    if (r.step !== 'answer') lines.unshift(`${time} ${STEPS[r.step] ?? r.step}${r.detail ? `: ${r.detail}` : ''}`);
    else {
      const a = r.answer;
      if ('error' in a) lines.unshift(`${time} 読み取り失敗: ${a.error}`);
      else {
        const f = a.facts, c = a.cues;
        lines.unshift(`${time} ${Math.round(a.ms)} ms → ${c ? `服 ${c.top ?? '？'} 髪 ${c.hair ?? '？'}/${c.tone ?? '？'} 眼鏡 ${c.glasses ? 'あり' : 'なし'} マスク ${c.mask ? 'あり' : 'なし'}` : '顔が見つからない（小さすぎる）'}`);
        if (f) facts.textContent = [facts.dataset.camera ?? '', `元の画像 ${a.source?.join('×')} → ${f.width}×${f.height}`,
          `部位 ${f.parts.map((n, i) => `${NAMES[i].slice(0, 2)} ${(100 * n / (f.width * f.height)).toFixed(1)}%`).join(' ')}`,
          f.face ? `顔 ${f.face.w}×${f.face.h} px（面積 ${f.face.area} / 必要 ${f.face.minArea}）` : '顔：なし',
          f.clothes !== undefined ? `顔の下の服 ${f.clothes} px（服の色に必要 ${f.clothesNeed}）${f.clothes < f.clothesNeed! ? ' ← 足りない' : ''}` : '',
          f.clothesMean ? `服の平均色 ${f.clothesMean} → 読み取り ${c?.top ?? '？'}` : '',
          f.head ? `頭部の拡大 ${f.head.side} px 四方 → 顔 ${f.head.w ?? '？'}×${f.head.h ?? '？'} px、眼鏡 ${f.head.glasses === undefined ? '？' : f.head.glasses ? 'あり' : 'なし'}（縁 ${f.head.rims ?? '？'}）` : '',
          r.look ? `現在の結果 ${JSON.stringify(r.look)}` : '現在の結果：なし（服の色がまだ無い）'].filter(Boolean).join('\n');
        const paint = (to: HTMLCanvasElement, parts: Uint8Array, width: number, height: number) => {
          to.width = width; to.height = height;
          const pen = to.getContext('2d')!, image = pen.createImageData(width, height);
          parts.forEach((part, i) => { const [cr, cg, cb] = COLOURS[part] ?? [255, 0, 255]; image.data.set([cr, cg, cb, 255], i * 4); });
          pen.putImageData(image, 0, 0);
        };
        if (a.mask && f) paint(mask, a.mask, f.width, f.height);
        if (a.headMask) paint(headMask, a.headMask, 256, 256);
      }
    }
    lines.length = Math.min(lines.length, 10);
    log.textContent = lines.join('\n');
  };
}
