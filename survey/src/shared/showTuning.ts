// Feel constants and switches of the time jump's optional modules, in one place: the big screen reads them every frame (`tuned`), so a
// change applies at once. A module with its switch off leaves the journey exactly as it is without the module.
// `/opening/?tune=guest.on:0,guest.lag:.6` sets values for one page; the staff console (shared/console.ts) sets them live
// on the server, the iPad and the big screen (`applyTuning`).

export type Tunable = { label: string; value: number; min: number; max: number; step: number };
const knob = (label: string, value: number, min: number, max: number, step: number): Tunable => ({ label, value, min, max, step });

export const TUNING = {
  // Guest character (docs/handoffs/guest-hologram-console.md): the guest as a resident who flies the journey with the camera.
  'guest.on': knob('観客キャラクター', 1, 0, 1, 1),
  // 2: Resident Studio 海風, 1: the chibi from the owner's design sheet (asset/models/guest-chibi), 0: the Polyfork resident it replaced.
  'guest.model': knob('キャラクターの型（0：旧、1：ちび、2：海風）', 2, 0, 2, 1),
  'guest.size': knob('飛行中の大きさ（画面の高さ比）', .075, .04, .12, .005),
  'guest.x': knob('飛行中の左右位置', .3, -.7, .7, .05),
  'guest.y': knob('飛行中の上下位置', -.3, -.7, .5, .05),
  'guest.roam': knob('飛行の自由さ（0：定位置）', 1, 0, 1.2, .1),
  'guest.lag': knob('飛行の遅れ（秒）', .2, 0, 1, .05),
  'guest.bob': knob('飛行の揺れ', 1, 0, 2, .1),
  'guest.lead': knob('着地の先行（秒）', 1.1, .4, 2, .1),
  'guest.closeUp': knob('一つ目の近景（秒）', 1.9, 1, 3, .1),
  'guest.near': knob('近景の距離（m）', 5.2, 3.5, 12, .1),
  'guest.least': knob('着地後の最小の大きさ（画面の高さ比）', .03, 0, .06, .002),
  'guest.grow': knob('遠景での拡大の上限（倍）', 1.5, 1, 2.5, .1),
  // Hologram sample (hologram.ts): the guest turns the building on the iPad and the big screen's camera goes round it.
  'holo.on': knob('ホログラム', 1, 0, 1, 1),
  'holo.unlock': knob('回せるまでの時間（秒）', 3, 0, 5, .1),
  'holo.yaw': knob('左右の限度（°）', 35, 5, 35, 1),
  'holo.pitch': knob('上下の限度（°）', 8, 0, 12, 1),
  'holo.drag': knob('指の感度（°/px）', .2, .05, .5, .01),
  // 1: the palm's place sets the angle (rex 2026-12-11); 0: the palm held off-centre turns it at `holo.hand` (the earlier way).
  'holo.palm': knob('手のひらの操作（0：速さ、1：位置）', 1, 0, 1, 1),
  'holo.hand': knob('手のひらの速さ（°/秒、操作 0 のとき）', 16, 0, 40, 1),
  'holo.lag': knob('カメラの遅れ（秒）', .14, 0, .6, .02),
  'holo.recentre': knob('正面へ戻る時間（秒）', 1.6, .5, 2.6, .1),
  'holo.lost': knob('iPad が途絶えて正面へ戻るまで（秒）', 3, 1.5, 8, .5),
  // 結び's gate (opening/opening.js panFrame): the guest's palm or finger swings the camera round Fuji TV on hero. Until 2026-12-11: 12° and .5 s.
  'gate.swing': knob('街の振れ幅（左右 °、旧 12）', 20, 0, 30, 1),
  'gate.lag': knob('街の遅れ（秒、旧 0.5）', .3, .1, 1, .05),
  // rex 2026-12-12: the fist is held this long before the wave goes back (the ring fills on the iPad and the big screen); was instant.
  'gate.hold': knob('にぎり続ける長さ（秒）', 1.5, 1, 2, .1),
  // Landing marks (opening/landingMarks.js, rex 2026-12-11): a ring round each of the guest's lots as the wave crosses it and as its
  // vote light lands, the pillar's flare and its number popping in over it on the ride. 0: the journey as before.
  'mark.on': knob('光の着地（輪・番号）', 1, 0, 1, 1),
  'mark.burst': knob('着地の光の強さ（倍）', 1, 0, 2, .1),
  // Idle screen (opening/idleOrbit.js): the arc round Fuji TV between guests, left of hero only (rex 2026-12-09, 2026-12-11).
  'idle.arc': knob('待機中の振れ幅（左へ °）', 30, 0, 60, 5),
  // Sound (survey/src/shared/sound.ts, rex 2026-12-11): the switch mutes both devices; the iPad only plays its clicks.
  'sound.on': knob('音', 1, 0, 1, 1),
  'sound.screen': knob('大画面の音量', .8, 0, 1, .05),
  'sound.ipad': knob('iPad の音量', .8, 0, 1, .05),
  'sound.bgm': knob('BGM', .5, 0, 1, .05),
  'sound.amb': knob('環境音', .6, 0, 1, .05),
  // 0: synthesised in C, 1: edition score, 2–3: CC0 tracks (asset/sound/CREDITS.md).
  'sound.bgmTrack': knob('BGM の曲（0：合成、1：Tidal（第一版：Unpretentious Reveal）、2：Circuit Synthwave、3：Futuristic）', 1, 0, 3, 1),
  // The sound's version (docs/SOUND_SPOTTING.md, 2026-12-12): 1 keeps the first cue set, 2 adds Tidal,
  // per-building sounds, the tour's music duck and the iPad's new cues. The freeze-safe way back is one switch.
  'sound.round': knob('音の版（1：第一版、2：Tidal）', 2, 1, 2, 1),
  // rex 2026-12-15: flying right beside the train on the ride, its sound should hit harder and feel there. Scales the close layer
  // (sound.ts prologue rideTrain, 音の版 2 only); 0 gives back the train of 2026-12-14 exactly.
  'sound.train': knob('列車のそばの迫力（0：12/14 まで）', 1, 0, 2, .1),
  // Hand reading on the iPad (survey/src/ui/hand/handSteady.ts, rex 2026-12-12: unsteady when reaching in from the side and in front
  // of a busy background). The switch at 0 gives back the reading of 2026-12-12 exactly, whatever the knobs below say.
  'hand.on': knob('手の安定化（0：12/12 までの読み方）', 1, 0, 1, 1),
  'hand.depth': knob('指の曲がりを立体で判定（0：平面）', 1, 0, 1, 1),
  'hand.edge': knob('手首・指の付け根が画面の端なら、にぎりを始めない（端の幅、0：判定しない）', .01, 0, .1, .005),
  'hand.top': knob('画面の上端に当たる手のひらの高さ（大きい：上の段でも指が画面に収まる、旧 0.2）', .3, .2, .45, .01),
  'hand.gap': knob('手が一瞬消えてもカーソルを保つ（秒）', .3, 0, .8, .05),
  'hand.frames': knob('にぎりと認める連続回数（旧 1）', 3, 1, 6, 1),
  'hand.minSize': knob('遠くの小さい手を無視（手のひらの長さ／画面の高さ、0：無視しない）', .025, 0, .1, .005),
  'hand.hands': knob('同時に探す手の数（2：遠くの人の手に取られにくい、処理は重い）', 1, 1, 2, 1),
  'hand.auto': knob('遠くの小さい手が見えた時だけ 2 つ探す（手の数 1 の時、3 秒見えなければ 1 に戻る）', 1, 0, 1, 1),
  'hand.detect': knob('手を見つける確信度（高い：誤検出が減る、見つけにくい）', .5, .3, .9, .05),
  'hand.presence': knob('手がある確信度', .5, .3, .9, .05),
  'hand.track': knob('追い続ける確信度', .5, .3, .9, .05),
  'hand.smooth': knob('カーソルの落ち着き（小さい：滑らか・遅い、旧 1）', 1, .2, 3, .1),
  'hand.beta': knob('速い動きへの追従（旧 0.01）', .01, 0, .05, .002),
} as const satisfies Record<string, Tunable>;
export type TuningKey = keyof typeof TUNING;

const values = new Map<TuningKey, number>();
export const tuned = (key: TuningKey): number => values.get(key) ?? TUNING[key].value;
/** Sets one value inside its range (null: back to the default). False for an unknown key or a value that is not a number. */
export function setTuning(key: string, value: number | null): boolean {
  if (!Object.hasOwn(TUNING, key)) return false;
  const known = key as TuningKey, { min, max } = TUNING[known];
  if (value === null) { values.delete(known); return true; }
  if (!Number.isFinite(value)) return false;
  values.set(known, Math.min(max, Math.max(min, value)));
  return true;
}
const remote = new Set<string>();
/** The console's overrides, whole: sets them and puts back those it no longer holds. A page's own `tune=` stays until the console sets that key. */
export function applyTuning(next: Readonly<Record<string, number>>) {
  for (const key of remote) if (!Object.hasOwn(next, key)) { setTuning(key, null); remote.delete(key); }
  for (const [key, value] of Object.entries(next)) if (setTuning(key, value)) remote.add(key);
}
/** `key:value,key:value` (the page's `tune=`). */
export function readTuning(list: string | null) {
  for (const item of list?.split(',') ?? []) { const [key, value] = item.split(':'); if (value) setTuning(key.trim(), Number(value)); }
}
