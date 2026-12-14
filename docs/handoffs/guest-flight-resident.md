# Guest flight · 海風

- Owner Codex, 2026-12-14. Visual review pending rex in [draft PR 37](https://github.com/cc100053/city2127/pull/37).
- Clean entry on work at c196702b216907f3ebf5998a9704d458efb70349, equal to fetched origin/main. The [guest journey](guest-hologram-console.md) lives on pivot/2027-2127. Started codex/guest-flight-resident on its fetched tip cbee7e35e50a9a3ba91ba9314fb0310fc88ac1af (0 ahead, 0 behind).
- Pushed implementation c29d3cb62cd3ecce8bf88974d66bcdb4ed43e890. No deployment or merge.

## Review

Adapted the 海風 face, proportions and jacket from [Resident Studio at 6b7407cd](https://github.com/cc100053/city2127/blob/6b7407cd94ddbd9c2666df250f3ec44d029e9beb/resident-studio/resident.js). V5 1A adds seated behaviour to the waterfront cast. Only the guest uses this adaptation, with the original exhibition flight, landing and gesture controls. The separate Studio draft stays independent.

[Five looks](../../artifacts/guest-flight/lineup.jpg) in Chromium at 1200 × 600 with the real guest factory, isolated on a neutral background. Check the dark-edged gold diamond from behind and the smaller one facing the lens. Compare the previous model with `&tune=guest.model:1` and Polyfork with 0. The new default is 2.

## Checks and next step

- Verified code 9914b1f471208e8e8dfee84a4ab6c0a02bb11dfd. The three-package `npm run check` passed. After adding wristbands, repeated the guestJourney test, root build (chunk warning), docs and whitespace checks. The guest test reads the GLB to check the resized clips, appearance reset and original rig.
- [Ride samples](../../artifacts/guest-flight/poses.jpg) are six 180 × 160 crops at the original 1280 × 720 projection, with a neutral background. Chromium rendered 35 guest frames from 6.99 to 23.65 s with guestAt and ridePose, Q01A/Q05B/Q07C/Q09A, blue top, brown tied hair and glasses. Look for both wristbands during the bank.
- Full-city review remains open. The headless software renderer timed out at the loading veil after 180 s. An isolated retry bypassing warm-up also timed out. No FPS, exhibition hardware, iPad or audience recognition test. Review `/opening/?timejump&answers=Q01A,Q05B,Q07C,Q09A&look=2f80ed,tied,brown,glasses` on the exhibition screen before approval.
- During validation main advanced to 2e5d7a26, incorporating cbee7e35. No changes between those revisions in src, survey or asset/models. PR 37 targets main under the updated workflow.
