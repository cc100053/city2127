---
name: venue-opening
description: Turn a phone Gaussian-splat scan of the exhibition room (Scaniverse .spz/.ply) into the city2127 venue opening (guest's spot → turn → glide through a window of the Fuji building → hero) and its MP4, fast. Use when the owner sends a room or venue scan, asks to (re)make the opening video, to align a scan, or how to scan the venue.
---

# Venue opening from a room scan

The page is `opening/` (standalone, DEV only; [README](../../../opening/README.md)). The room is a Spark splat on a transparent canvas over the DEV city in an iframe. One camera pose drives both layers. The scan uses its adjustable Fuji facade alignment and reaches hero at 11.5 s by default. Both versions cross the glass at 7 s.

Goal: from receiving a scan to a finished MP4 in **about 5 minutes**. Measured on the rex-home rehearsal (2026-11-30): marks 1 min, record 111 s.

## Hologram fallback

Open `http://127.0.0.1:5180/opening/?room=holo` for the procedural 22F Forum. The route exits through an original west-wing pane below the planted terrace, looks back at it from beside the facade, then pulls away to hero at 12.5 s. R5 uses the same aperture in both directions. The city is visible at the first indoor glimpse, and the hall is visible whenever the exterior camera has a view through the pane. The facade supplies exterior occlusion. This opens independently of scan files and alignment. A scan error or timeout also starts this version. Press **H** or click **スキャン／ホロ** to switch during playback. The indoor camera eases to the other route and facade alignment at the current time. Once it crosses the glass, it keeps the current city flight.

Record with `node opening/record.mjs ~/city2127-evidence/holo-opening/r5.mp4 '?room=holo'`. For the owner sheet, take animation frames at 0, 1.2, 4.0, 5.6, 6.5, 6.97, 7.0, 7.03, 7.53, 8.7, 9.3 and 12.5 s (the MP4 adds a 0.5 s opening hold). The [handoff](../../../docs/handoffs/holo-opening.md) records the measured route and validation.

## 1. Scan (tell the owner; ~10 min on site)

1. **Start the scan at the guest's spot, facing the booth.** Scaniverse puts the origin where capture begins, so the start mark is `[0,0]` for free.
2. Use Splat mode at the largest size. Raise the phone to about head height and **walk the flight line** to the window. Do it twice.

   The rehearsal scan was shot turning on one spot, and everything more than ~1.5 m from that spot was mush. Splat quality exists only near where the phone moved.
3. At the window, cover the target bay, both columns or jambs, the neighbouring bays and the ceiling. Then walk back facing the window and fill in the sides.
4. Stick two bright A4 sheets on the two edges of the target window bay at eye height. They read clearly on the map.
5. The flight line must be clear of people and furniture: no laundry racks, no sofa in front of the door. Still people become frozen statues, which is acceptable. Walkers become ghosts.
6. Export `.spz` (or `.ply`) and send it.

## 2. Load and mark (~1 min)

```sh
npm run dev -- --port 5180            # in the worktree/branch that has opening/; DEV is required (cityPose)
cp <scan>.spz opening/samples/         # git-ignored
open 'http://127.0.0.1:5180/opening/?splat=./samples/<scan>.spz'
```

Press **M** for mark mode, a top-down density map of splat centres where walls and furniture read as a floor plan:

- **起点**: preset to the scan origin. Re-click only if the scan did not start at the guest's spot.
- **最初に見る方向**: click a point on the booth (the first look).
- **窓の端 1 / 2**: click both edges of the window bay, in either order. The outward side is the side away from the start.
- **経路** (optional): click waypoints in order from the start to the window, for example a step left before going forward. The glide is a smooth curve through them and the camera looks along it. Waypoints within ~2 m of the glass are ignored, because the last stretch always lines up on the window axis. Pressing the button again clears them. Draw the line through open floor on the map, never through white (walls or furniture).

`solveMarks()` then sets:

- the window centre, outward yaw and width;
- the path (`dist`, `side`, `look`, `route`) and the heights. `eye` is the scan-origin height (where the phone was, so the scan is sharp) and `fly` is `eye` + 0.3. Moving 中心 Y keeps both tied to the scan origin. Do not raise them by hand.
- the box hole;
- the clean-up (`hole.corridor`, `scan.maxScale` 0.3 m, `scan.pruneNear`).

Press **A** to fine-tune the window **中心 Y / 高さ** (default y −0.1, which is about 1.2–1.4 m above the floor) and press **Space** to play. Press **書き出し** to save `alignment.json`, and keep a copy as `opening/alignment.<name>.json` for `?preset=<name>`.

Scripted equivalent (scan coordinates, metres, x/z on the map):
`openingConfig({scan:{rotX:0}}); openingMarks({start:[0,0], look:[x,z], left:[x,z], right:[x,z]})`.

## 3. Record (~2 min)

```sh
node opening/record.mjs ~/city2127-evidence/splat-opening/<name>.mp4 '?splat=./samples/<scan>.spz' \
  --config='{"scan":{"rotX":0}}' --marks='{"look":[1,0],"left":[-0.8,5.05],"right":[-1.5,5.05]}'
```

It seeks frame by frame (30 fps, 1600×900), so the result is the same on any machine. Check a contact sheet (`ffmpeg … select='not(mod(n\,24))',tile=6x3`) at 0, 3, 5, 6, 7 and 8 s before sending.

## Failure → fix

| Symptom | Cause | Fix |
| --- | --- | --- |
| Upside down or sideways | orientation | Scaniverse is y-up: `scan.rotX 0` (the default for `?splat=` and dropped files). Spark samples need 180. |
| Whole view turns to beige or grey mush near the window | huge background splats. SplatEdit tests centres only, so the hole cannot cut them | Raise or lower `scan.maxScale` (0.3 m) and `scan.pruneNear`. They fade with the glass. Do not prune them globally: they are wall fill, and the city shows through the gaps. |
| Glass or curtain blobs at the frame edges while passing | floaters in front of the window | Increase `hole.corridor` (手前の浮遊除去) |
| Camera flies into a wall or sofa before the window | the straight line crosses an obstacle | Add **経路** waypoints round it on the M map |
| Opening shots are mush, close to the ceiling | `path.eye`/`fly` raised (window-local y, so scan-origin height ≈ −window.y) | Keep `eye` ≈ 0.1 and `fly` ≈ 0.4–0.8. The scan is only sharp near the phone's own height. |
| City shows through holes in the room before the window | unscanned patches (corners, under furniture, behind the door) are transparent | Already handled: a backdrop (`hole.backdrop`, default `#2c2824`) fills every gap except the projected window rectangle, until the camera reaches the glass. If gaps read too dark or too light, set `hole.backdrop` to the room's average colour. |
| City never shows in the window | window plane or edges wrong | Re-mark. Sanity test: window width 6, then seek 6.5 s. |
| Mush everywhere off the start | the scan was taken from one spot | Rescan walking the line (step 1.2). No setting fixes this. |

Do not guess window coordinates from screenshots or single raycasts. Floaters make both unreliable. Use the M map (`openingMap()` for scripted top-down or elevation images).

## Fixed decisions (owner 2026-11-30)

- The room is inside the 2127 Fuji building, and the window is a real facade window.
- The camera passes the window continuously. The scan retains its authored splat cut. The hologram uses the original pane and native facade depth throughout.
- The opening starts from the guest's own view of the booth (venue: aisle between HAL223/225 on 22F, ~9.5 m from the window wall; `?preset=venue`).
- The city UI stays hidden until landing.
