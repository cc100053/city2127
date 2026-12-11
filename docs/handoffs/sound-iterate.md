# sound-iterate — overnight sound polish rounds (2026-12-12)

- Owner: rex (brief: `sound-polish-iterate-prompt.md`, project library; Chiang's instruction 2026-12-12)
- Status: IN_PROGRESS
- Base: `origin/pivot/2027-2127` at 96e197c6 (round 4 sound, landing marks, 10 s stops, ending timeouts, idle camera)
- Branch: `claude/project-thread-ieeul9` (pushed only; no merge into pivot or main without rex)
- Spotting doc: [SOUND_SPOTTING](../SOUND_SPOTTING.md); earlier sound work: [sound](sound.md)

## Checkpoint (resume from here)

Phase order: 0 baseline + switch → 1 audit, identity, spotting → 27 stop signatures → 2b iPad → 3 music (tour duck) → 2 spatial
→ 4 review rounds (measured) → final clips + report.

- [x] Phase 0: baseline audit `node --experimental-strip-types scripts/soundAudit.mjs ~/city2127-evidence/sound-iter/r0-baseline --cues`
  (7 answer sets cover all 27; per-phase LUFS / dBTP / mono loss; each stop's own sfx level). Baseline: 14 of 27 stops have no
  sound of their own (sfx −68.8 dB = the card's tail only).
- [ ] Round switch `sound.round` (1 = round one exactly, 2 = tonight)
- [ ] 27 signatures, iPad, music, spatial, review rounds

## Evidence

`~/city2127-evidence/sound-iter/`: `r0-baseline/` (audit + WAVs + cue lists), `stops/` (27 draft stop clips, picture only, for the
spotting sheet), later `rN/`.
