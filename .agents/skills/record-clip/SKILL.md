---
name: record-clip
description: Record a short, frame-exact video clip (with sound) of one part of the city2127 time-jump journey for evidence or review, such as one tour stop or building, the fly-out, the reveal, the gate or the ending. Use whenever a thread needs a video of the big screen; record a whole journey only when the whole journey is being judged.
---

# Record a clip

One command (rex 2026-12-11: record only the part being judged, picture and sound exact):

```sh
npm run clip -- <task/round/name> --at=<part> [--sound] [--answers=Q01A,Q05B,Q07C,Q09A] [--draft]
```

- `--at`: a part from the page's own timeline (`opening.js` `openingSegments`): `all idle arrive answer flyout ride reveal hero stop1`…`stop4 back gate ending`, or a model id (`--at=Q05B`) for that building's tour stop. A model that is not among the answers takes the place of the answer to its question (or the last answer). `--list` prints the parts with their times. `--range=from,to` takes journey seconds instead. `--pad=1` adds a second either side (default).
- `--sound[=track]`: the page's sound log, swept from journey 0, rendered offline under the frames (track 1 by default; 0 synth, 2, 3 other CC0 BGM). Cues land within one frame of the picture, and a clip from mid-journey joins the BGM where the journey has it.
- `--draft`: 960×540 at 15 fps for a quick look; the default is 1600×900 at 30 fps. `--query=&dwell=8` adds page parameters.
- Output in `~/city2127-evidence/<task/round>/`: `<name>.mp4` (kept under 19 MB for the project folder, `--max-mb`), `<name>-sheet.jpg` (a still every 0.5 s) and `<name>.json` (URL, commit, dirty flag, range, timings).
- It starts its own Vite on a free port and stops it; `CITY2127_OPENING_URL=http://127.0.0.1:5180` uses a server you already run. Kill nothing else.

Cost on the M6 (2026-12-12): about 60 s to load the page, then 0.1–0.25 s per frame (the ride is the heaviest). A 12 s stop with sound takes about 2 minutes; the whole ~180 s journey about 10–15 minutes. Give the shell call a 300000 ms timeout for a part, and run `--at=all` in the background. A stopped run stops its own Vite and Chrome.

Why the picture is exact: every frame is a seek (`openingSeek`) on the journey clock and the city's clock is pinned to it (`cityClock`), so movers, birds and the buildings' loops move at their real speed and a frame is the same however it was reached.

Send a clip to rex with `SendUserFile`, and the sheet beside it. Clips and sheets are evidence: keep them out of Git unless published with `scripts/publish-evidence.mjs`.

`opening/record.mjs` stays for venue-opening takes and its own options (`--config`, `--marks`); it now steps the same way and uses the same swept sound.
