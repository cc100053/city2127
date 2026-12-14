# sound-iterate — overnight sound polish rounds (2026-12-12)

- Owner: rex (brief: `sound-polish-iterate-prompt.md`, project library; Chiang's instruction 2026-12-12)
- Status: REVIEW (rex to listen; branch pushed, not merged)
- Base: `origin/pivot/2027-2127` at 96e197c6 (round 4 sound, landing marks, 10 s stops, ending timeouts, idle camera)
- Branch: `claude/project-thread-ieeul9` (pushed only; no merge into pivot or main without rex)
- Spotting doc: [SOUND_SPOTTING](../SOUND_SPOTTING.md); earlier sound work: [sound](sound.md)

## Checkpoint (resume from here)

Phase order: 0 baseline + switch → 1 audit, identity, spotting → 27 stop signatures → 2b iPad → 3 music (tour duck) → 2 spatial
→ 4 review rounds (measured) → final clips + report.

- [x] Phase 0: baseline audit `node --experimental-strip-types scripts/soundAudit.mjs ~/city2127-evidence/sound-iter/r0-baseline --cues`
  (7 answer sets cover all 27; per-phase LUFS / dBTP / mono loss; each stop's own sfx level). Baseline: 14 of 27 stops have no
  sound of their own (sfx −68.8 dB = the card's tail only).
- [x] Round switch `sound.round` (console 音の版: 1 = round one exactly, 2 = tonight, default 2); `tests/sound.test.ts` pins round one's cue list.
- [x] 27 stop sounds (`STOP_SOUNDS_2`, new cues in sound.ts), level match (`STOP_TRIM`, stops −25 ±2 LUFS), tour BGM duck (`STOP_DUCK`),
  airship distance low-pass, iPad turn detents / end knock / unlock / lost scan / grip (`scripts/soundIpad.mjs` measures them).
- [x] Spotting sheet [SOUND_SPOTTING](../SOUND_SPOTTING.md) with the identity system, missing-sound audit, journey / 27 stops / iPad rows,
  loudness table, round log, audition list; stop sheets in `artifacts/sound-spotting/`.
- [x] Three independent reviews (fresh Sonnet reviewers on code, measurements and sheets): review 1 2 major + 10 minor (fixed), reviews 2
  and 3 no defect above minor → stop condition met.
- [ ] rex listens on the Mac: console 音の版 1 vs 2; audition list in SOUND_SPOTTING §9. Not merged into pivot.

Not done / known limits: no on-device listening (Claude measures only); tour movers do not pan with their objects (curves exist only for
the ride); an early 次へ lets a held bed piece run ~4 s into the next flight; iPad touch latency not measured on the device; the venue's
iPad-vs-hall level needs the console sliders on site.

## Evidence

`~/city2127-evidence/sound-iter/`: `r0-baseline/` (audit + WAVs + cue lists), `stops/` (27 draft stop clips, picture only, for the
spotting sheet), later `rN/`.
