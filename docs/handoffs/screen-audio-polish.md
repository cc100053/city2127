# Screen audio polish · Tidal

## 2026-12-12 · facility sound redesign

- Owner rex found the 27 synthesized scores too similar. Pivot base `ec370782`, implementation `df399ad9` on `codex/tidal-review`. Edition 2 preloads four 20 s stereo scenes, uses the previous scores as load fallback and reduces shared card and music levels at stops.
- Root and survey tests and builds passed. Reran the focused sound test after final EQ. Chrome started four distinct buffers in the simulated journey. The fresh 15 fps Q01C draft reported no page errors. See [station cues and seven mix audits](../SOUND_REVIEW_STATUS.md).
- Local evidence in `~/city2127-evidence/tidal-foley/`. Chrome loaded all 27 stations in the player and checked A/B switching, solo, full mix and blind reveal. Compare the same arrival footage in both versions. The fresh screen recording and sheet are in `live/`.
- Next is owner blind listening and a venue PA check. Signal similarity does not measure recognition. No deployment.

## 2026-12-12 · full tour rescore

- Owner rex requested pivot integration and a fresh sound for every stop after Q01C retained its old design. The earlier review entered pivot at `a610f900`. The previous integration hold is superseded.
- Verified implementation `0a92ee52` on `codex/tidal-review`. Edition 2 uses 32 new scores for 27 stops. The prologue, Tidal track, shared cards, iPad and edition 1 remain unchanged by this rescore.
- Root and survey tests and builds passed, as did whitespace checks. Reran the focused sound test after adding score-level timing assertions. All seven audit sets rendered twice, before and after balancing. See [results](../SOUND_REVIEW_STATUS.md).
- Local evidence in `~/city2127-evidence/tidal-27/`. The player opens on Q01C. Each A/B pair uses existing silent stop footage and two audit renders aligned to arrival. `versions.json` records the two distinct event lists. Chrome loaded all 27 stations and switched mixes and versions in place. `live/Q01C.mp4` is a fresh 15 fps draft from the actual page, recorded before commit. The first navigation timed out, the retry reported zero page errors.
- Next is owner listening and checking the PA at the venue. No deployment.

## 2026-12-12 · remaining Tidal review

- Owner rex. Branch `codex/tidal-review`, verified code `58489a3c`. Started from clean detached `e30922cd` containing `aa71fc4c`. After fetch, pivot and main were each 0 ahead / 0 behind their upstreams. The primary checkout had unrelated edits, including opening files. Leave pivot and main untouched pending listening.
- Fixed rapid picks, automatic release feedback, interrupted sends, synth bleed and offline score fades. Adjusted Q06A, Q02C and Q09B. Eight Q09B impacts now match the centre panels. See [review results](../SOUND_REVIEW_STATUS.md).
- Root and survey tests, builds and whitespace checks passed. Loopback tests needed a rerun outside the sandbox. The final Q09B revision landed during the root suite, so the updated sound test also ran separately. Chrome exercised live sound with simulated stages, edition and track changes. Seven final offline cue logs match the source.
- Local evidence in `~/city2127-evidence/tidal-review/` includes `index.html`, `final/audit.json`, `pair.json`, the stereo WAVs, reference sheets and local harnesses. The player was checked in Chrome. No deployment.
- Next step is an on-site listen with both devices and the hall PA. Verify latency, noise, interrupted tails and action sync. Keep continuous gate feedback undecided until then.

## Local integration

Applied the approved cumulative patch to the local pivot/2027-2127 checkout. Verified edition 2 and slot 1 resolve to bgm-tidal.mp3 with local tuning. See [current measurements and remaining checks](../SOUND_REVIEW_STATUS.md). Earlier measurements below predate the ring revision. No deployment.

## Ring revision

At 45.1–46.2 s in the reference journey, one continuous filtered breath replaces the seven alternating strikes. The preview reuses the accepted mix outside 45.04–47.40 s, including the airship and reveal.

## Opening revision

- Owner rex. The previous Tidal mix was accepted. Edition 2 now uses the new prologue through arrival at the first stop. The change is event-based. No track, city bed, later tour, ending or iPad changes in this revision.
- Local review /opening-fx uses A for the accepted Tidal mix and B for the new mix. The third track isolates effects. Chrome playback, seeking and switching checked on the 3D sample using offline audio. This does not verify live Web Audio on the exhibition speakers.
- Seven answer sets through 60.4 s measured −23.8 to −23.5 LUFS with maximum −4.2 dBTP. No extra production dependencies. The cumulative patch includes the earlier Tidal work.

## Previous Tidal handoff

- Owner rex. Implementation and offline listening package ready for review. This was the pre-integration review package.
- Base pivot/2027-2127 at dd92ad25bb8c5225425f70efd57a6c43b37659fc. Clean at start, cached upstream equal. Git metadata was read-only so worktree creation failed. Remote freshness unverified. Tested an isolated archive plus the patch.
- The prior sound-iterate work is in this base. See [sound spotting](../SOUND_SPOTTING.md) and [sound sources](../../asset/sound/CREDITS.md).
- Sound edition 2, BGM slot 1 plays Tidal. Slot 1 in edition 1 plays the legacy score. The A review MP3 uses the unmodified base and a 2 dB playback trim for loudness matching, not edition 1. B is the new default. Both MP3s measure −23.2 LUFS.
- Root and survey builds and test suites, focused sound and clip checks passed. Chrome would not launch. Offline rendering used node-web-audio-api 2.3.0 in scratch with FFmpeg decoding (no new runtime dependencies). Seven standard four-answer sets measured −23.0 to −22.8 LUFS, highest −2.0 dBTP. The additional reference journey is 124.4 s.
- Check Chrome timing, on-site speakers, early 次へ, a 20 s hold and a long gate before venue rollout.
