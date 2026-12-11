# fast-recording — Faster, frame-exact evidence clips

- Owner: rex
- Status: IN_PROGRESS (built and verified; awaiting rex's merge into pivot)
- Branch: claude/project-thread-0wdm70
- Base commit: bfcb1e61 (origin/pivot/2027-2127)
- Last verified commit: see the branch head; the checks below were run on the working tree before the commit
- Remote availability: origin/claude/project-thread-0wdm70

## Session Git state

- Session starting branch and HEAD: claude/project-thread-rukudy (clean, handed over by the tour-10s thread), new branch from origin/pivot/2027-2127 bfcb1e61
- Local changes present at session start: untracked `artifacts/sound-cc0/`, `artifacts/sound-cc0-r2/` (not this task's; left alone)
- Upstream integration status: NOT INTEGRATED

## Goal and acceptance criteria

rex 2026-12-11 picked options 1, 2 and 4 (not 3, a separate recording clone): (1) record only the part being judged, (2) one standard command with a clip, a stills sheet and a size under the 20 MB project-folder limit, documented for every thread, (4) deterministic stepped frames with sound rendered in sync. Done when a stop clip with sound takes minutes, not the ~20 minutes of a whole-journey `record.mjs` run, and the picture and sound are shown to match.

## Completed work

- `src/main.ts` `cityClock(t)`: pins the city clock (movers, birds, water, building loops, tour beats). Forcing a shadow redraw on every pinned frame was tried and dropped: Q05B frames 34 s → 53 s, and the stepped frames were already identical at the live shadow rate.
- `opening/opening.js`: `openingSeek` pins the city clock to `20 + t` under `?capture`; `openingSegments()` (named parts from `TJ` and `tourPlan`, stops also by model id); `openingSoundSweep(to)` (the sound log from journey 0 at 20 Hz without drawing). `opening/screenSound.js` `reset()`.
- `survey/src/shared/sound.ts` `bgmFold` and `renderLog`: a clip starting mid-journey joins the BGM at its journey position (after the last `bgmSync`).
- `scripts/clip.mjs` (`npm run clip`), self-test in `npm test`; `scripts/beatReel.mjs` exports `contactSheet`.
- `opening/record.mjs`: no 120 ms wait per frame, sound from the sweep.
- Skill `.agents/skills/record-clip`, VALIDATION, AGENTS, PROJECT, TOUR_SHOTS, sound handoff.

## Actual validation results

- Verification status: PASSED (M6, 2026-12-12)
- Frame identity: `openingSeek(70)` reached directly vs stepped from 65 s: before the clock pin 2 % of pixels differed (people and birds on the wall clock, which ran about 6× fast in stepped videos); after, 0 pixels differ. Waiting 120 ms after a seek changes 0 pixels.
- Timing per frame at 1600×900: seek 22 ms + screenshot 68 ms (+120 ms wait before). Page load about 56–61 s.
- `npm run clip -- fast-recording/r1/q05b --at=Q05B --sound`: 12 s, 361 frames, 17.7 MB, 97 s total (load 56 s, frames 34 s). Whole-journey `record.mjs` before: about 5,350 frames × 0.21 s ≈ 19 min plus load.
- Sound: a `thud` cue's onset lands 16.5 ms after its frame time at three positions (half a frame at 30 fps). A clip's BGM from 85.4 s vs the whole render at the same second: correlation 0.994. The swept log matches the pure cue lists up to the tour (the `soundTrack.mjs --sample` path is stale: it still uses 6 s dwells and `heroS`, giving `card@NaN`).
- Root `npm test`, `npm run build`, survey tests: see the commit message of the branch head.

## Next

- rex: merge into pivot. Optionally refresh `scripts/soundTrack.mjs sampleLog` (10 s dwells, `cardS`) or retire it in favour of `npm run clip -- … --at=all --sound`.
