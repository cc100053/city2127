# Sound files (CC0)

All files here are CC0 1.0 (public domain) from Freesound, picked on 2026-12-11 for the time jump's sound (survey/src/shared/sound.ts,
[handoff](../../docs/handoffs/sound.md)). No credit is required; keep this list. Each is the Freesound high-quality MP3 preview,
loudness-normalised (and trimmed or mixed as noted) with ffmpeg / numpy. Everything else the iPad and big screen play is synthesised in code.

| File | Freesound | Title / author | Use | Processing |
|---|---|---|---|---|
| `amb-2027.mp3` | [208074](https://freesound.org/s/208074/), [572530](https://freesound.org/s/572530/), [469598](https://freesound.org/s/469598/) | harbour, seagulls / Further_Roman; Night city rumble, distant traffic / TRP; Monorail passes by / richwise | 2027 ambience bed (big screen) | 68 s of each mixed (harbour −24, city −33, one monorail pass −34 dB RMS at 24 s), 4 s crossfade loop, −22 dB RMS, 64 s |
| `bgm-wandering.mp3` | [455855](https://freesound.org/s/455855/) | Wandering / Andrewkn | BGM track 1 (default), C major | loudnorm −18 LUFS, 96 kbps |
| `bgm-morning.mp3` | [529601](https://freesound.org/s/529601/) | Good Morning Heaven (no drums) / SondreDrakensson | BGM track 2, C major | loudnorm −18 LUFS, 112 kbps |
| `whoosh-big.mp3` | [523978](https://freesound.org/s/523978/) | Deep whosh - Short / Khrinx | under the fly-in, fly-back and the window | loudnorm −16 LUFS |
| `whoosh-soft.mp3` | [419341](https://freesound.org/s/419341/) | Swoosh / WizardOZ | under the tour's flights | loudnorm −16 LUFS |
| `shimmer.mp3` | [715067](https://freesound.org/s/715067/) | achievement-sparkle / SkySpeira | the window into 2127 | loudnorm −16 LUFS |
| `wind-high.mp3` | [570890](https://freesound.org/s/570890/) | wind synth high altitude / android_lime | the 4D ride | first 20 s, loudnorm −20 LUFS |

Both BGM tracks were measured in C major (chroma key estimate), so the guest's four answer notes (C major pentatonic, `noteOf`) sit inside them.
The other candidates (sea, city, BGM in F, shimmers, winds) were reviewed on the transfer branch `claude/project-thread-5257hp` (not for merge).
