# sound — iPad and big-screen sound effects, ambience and BGM

- Owner: rex
- Status: IN_PROGRESS (phase 1 built; waiting for rex to listen on the Mac + external speakers)
- Branch: claude/project-thread-rukudy (PR into pivot/2027-2127)
- Plan (Cantonese, agreed with rex 2026-12-11): https://claude.ai/artifact/DgTyJfAetFASccGx9KzR9h

## Decisions (rex 2026-12-11)

- External speakers at the venue (not the TV's). Add a BGM. 2027 ambience from CC0 recordings. iPad soft and glassy, big screen film-like.
- Every guest's four answers are four notes of one chord (C major pentatonic, `noteOf`): the iPad plays the note at the pick, the big
  screen again when that hologram finishes printing, on the light's landing and the tour card; all four bloom as the window opens on 2127.
- Round 2 (rex, evening): the first BGMs were too calm and dreamy, so tech-feel tracks replaced them (default Unpretentious Reveal;
  Circuit Synthwave and Futuristic on the console); the answer notes follow each track's key (`BGM_KEYS`, `keyOf`). The 2027 bed is now
  a Tokyo street, station crowd and a monorail pass instead of harbour and gulls. The fly-out ride gets speed wind, a train rush that swells
  near the Yurikamome, and pass-bys at the airship and the dive (`rideCues`).
- Phase 2 (later, not built): a signature sound per building on the tour; HunyuanVideo-Foley from recorded tour shots needs an NVIDIA GPU (not the M6).

## Where

- `survey/src/shared/sound.ts`: engine (graph: master → 35 Hz high-pass → limiter; sfx dry + reverb, ambience, BGM with duck), every cue,
  beds, BGM (CC0 track or synthesised in C), `renderLog` for offline renders. Pure cues: `(context, bus, time, options)`.
- `opening/screenSound.js`: big screen cue lists on the journey clock (`journeyCues`, `answerCues`, `crossed`, `mixAt`); `opening.js`
  `soundFrame` feeds it every frame and `onTimeJumpStage` the server stages; `window.openingSoundLog` keeps what fired.
- `survey/src/ui/hand/handSound.ts` + pages 1–3, 6, 7 and `handGuest.ts`: iPad cues (palm, scan steps / lock / release, registered,
  card build, hover, pick + note, dock, back, hold ticks, send, 次へ, grab).
- Staff console 音: switch `sound.on`, sliders 大画面の音量, iPad の音量, BGM, 環境音, BGM の曲 (0 synth, 1 Unpretentious Reveal, 2 Circuit Synthwave, 3 Futuristic).
  `?mute` on either page starts silent.
- Autoplay: `start-mac.sh` / `start-windows.ps1` open Chrome with `--autoplay-policy=no-user-gesture-required`; elsewhere the first click or key.
  iPad Safari needs one tap after every load (a small 音声：タップでオン mark shows until then).
- Files: `asset/sound/` (CC0, [CREDITS](../../asset/sound/CREDITS.md)).

## Checks

- `tests/sound.test.ts` (in `npm test`): notes in scale and rising, answer cut/print/cut-back, crossing rule (jumps and seeks stay quiet),
  journey cue order, beds per stage.
- `node --experimental-strip-types scripts/soundTrack.mjs --sample out.wav [--track=0|1|2|3]`: the sample journey's whole sound, offline.
- `node opening/record.mjs out.mp4 '?timejump' --sound`: frames with the page's own sound log rendered under them.
- 2026-12-11 cloud: root + survey `npm test`, both builds, `test:hand-browser` PASS; sample render 108 s, peak 0.77 (no clipping).
  Not yet heard on the Mac / iPad / venue speakers.

## Next

1. rex listens on the Mac (big screen + iPad), tunes levels with the console sliders; pick the BGM track.
2. Venue check on Dec 20 with the external speakers (target: clear within ~1.5 m of the booth, not into neighbours).
