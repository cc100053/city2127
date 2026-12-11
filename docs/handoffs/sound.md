# sound — iPad and big-screen sound effects, ambience and BGM

- Owner: rex
- Status: IN_PROGRESS (round 3 built: picture-anchored timing, new ride air, reveal hit, BGM on the reveal; waiting for rex to listen)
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
- Round 3 (rex 2026-12-11, after the spotting sheet https://claude.ai/artifact/DY4pj4pGJw3wSjkFe1VSLr: "精準，超級符合畫面"): 0:53 sounded
  bad and 1:30 had far too much echo; follow the sheet for the rest. Stems (`scripts/soundStems.mjs`) showed the effects' reverb was not
  the 1:30 echo (−86 dB there): it lines up with BGM track 1's washed-out section (file 36–46 s) and 0:53 with its loop seam (50–53 s)
  under the white-noise wind (−13 dB, the loudest thing in the film). Now: the BGM loops only beats 9–57 (`BGM_GRID`) and is
  re-anchored at the send so a section downbeat (crash + kick) lands on the reveal (`bgmSync`, measured v50.61 for v50.6), where a
  `reveal` hit with the guest's chord plays; the ride's air is a smooth recorded rush on the speed, hushed into the reveal (−44 dB there,
  the hit −11 dB); reverb 1.7 s at half the return, the card and 2127 chimes drier. Cues sit on the picture's own functions: the venue
  glass `GLASS_LEAD` before the nominal pane (fly-in and send), the lights as each leaves the pad (`lightRise`), the airship's pass where
  it is biggest in the frame and its hum from its 3D course (distance, screen side, doppler: `rideShip`), the train panned on its screen
  side and silent once it is no longer drawn, each pillar's land when it reads risen (`PILLAR_UP`) and panned on its screen position
  (page `landPan`), 2127 from when the wave covers the ride's camera (`waveCover`) until the ending's wave passes back over hero
  (`waveBack`, moved to src/timeJumpWave.ts). The answer lots have their own bed (`LOT_KIND`: sea, park or the 2027 street).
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
  journey cue order, beds per stage, the picture anchors (glass, reveal + BGM downbeat, pillars, airship in frame, wave cover), every lot's bed.
- `node --experimental-strip-types scripts/soundStems.mjs [--from= --to= --step= --only=cue,…]`: each bus's RMS per step (Claude cannot
  listen; it measures). The sample has no city, so its land pans are spread, not projected; `--log` takes a page's `openingSoundLog`.
- `node --experimental-strip-types scripts/soundTrack.mjs --sample out.wav [--track=0|1|2|3]`: the sample journey's whole sound, offline.
- `node opening/record.mjs out.mp4 '?timejump' --sound`: frames with the page's own sound log rendered under them.
- `npm run clip -- sound/rN/q05b --at=Q05B --sound`: one part of the journey with its sound ([record-clip](../../.agents/skills/record-clip/SKILL.md)); both now sweep the log from journey 0 (`openingSoundSweep`), so a mid-journey clip keeps the BGM's place.
- 2026-12-11 cloud: root + survey `npm test`, both builds, `test:hand-browser` PASS; sample render 108 s, peak 0.77 (no clipping).
  Not yet heard on the Mac / iPad / venue speakers.

## Next

0. Round 3 (2026-12-11, branch head): root + survey `npm test`, both builds and `git diff --check` PASS; stems: reveal hit −11.4 dB vs
   ride air −44 dB over v50.6–53, airship pass −16 dB at v48.5–49.5, BGM low-end peak v50.61, mix peak 0.82. Recording:
   `~/city2127-evidence/sound/r3/journey-r3.mp4`. `LOT_KIND` is checked for the sample's four lots only; the other 23 are from the
   lot's place. Not built yet (next round): close building passes and the tunnel on the ride, drones, facade→stands with the crowd,
   mist, pod lift-off, per-stop beds on the tour, the guest's glider pass on the reveal (v53.8), music sections after the reveal.

0b. Round 4 (2026-12-11, rex「做下一輪」): what moves on screen. The ride's near structures come from the city itself:
   `scripts/ridePasses.mjs` casts rays from the ride camera every 0.1 s (DEV `cityRaycaster`, the dissolved 2027 city and the wave
   left out) into `opening/ridePasses.js`; `structureCues` turns it into `rideNear` (surfaces sweeping past, on their side), pass-bys
   at the closest sweeps (the ring's mouth, v44.8) and `tunnel` inside the green ring (v45.6–46.7, a slow drift: a hollow body, no
   rushing). Re-bake when the ride or the city near it changes. The tour plays each stop's mechanism on its beat (`STOP_SOUNDS`, held s
   = loop − `BEAT_AT`): Q07-C crane drones + the café crowd after the cut, Q09-A walls → stands (the sea stand lands at 1.45 s, 86 % of
   its smoothstep, checked at v71.3) + the audience walking in, Q05-B mist breathing with the leaf, Q01-A pods (far climb, docking,
   slide-out, fly-off). Ten more buildings are from BEAT_AT's notes only, not yet seen on screen; nothing pans with its moving thing yet.
   The guest's `glide` peaks at ride 16 s (WAY: 6 m). `LOT_KIND`: all 27 checked on their print shot (evidence `sound/r4/lots-sheet.png`).
   New sample: `crowd.mp3` (Tokyo Mall, CC0, already downloaded in round 2). Not built: music sections after the reveal, festival drums
   and cheering for Q09-A, drones panned per drone, the hero disc hum, sea under the ride over the bay.

1. rex listens on the Mac (big screen + iPad), tunes levels with the console sliders; pick the BGM track.
2. Venue check on Dec 20 with the external speakers (target: clear within ~1.5 m of the booth, not into neighbours).
