# Sound files

## Tidal (2026-12-12)

- `bgm-tidal.mp3` is an original 96 BPM score for the exhibition. Two stereo loops [1,41) and [43,123) seconds have one-second guards. The reveal downbeat is at 63 seconds.
- `amb-quay.mp3` combines the existing CC0 city and sea recordings. `amb-tidal.mp3` adds original synthesized electric vessel passes and water droplets to the filtered sea recording. Both are 39-second stereo loops.
- These project mixes are separate from the source recordings listed below.

## CC0 sources

The files in the table are CC0 1.0 (public domain) from Freesound, picked on 2026-12-11 for the time jump's sound (survey/src/shared/sound.ts,
[handoff](../../docs/handoffs/sound.md)). No credit is required; keep this list. Each is the Freesound high-quality MP3 preview,
loudness-normalised (and trimmed or mixed as noted) with ffmpeg / numpy. The separate facility stems use the recordings below and original sound design.

| File | Freesound | Title / author | Use | Processing |
|---|---|---|---|---|
| `amb-2027.mp3` | [677641](https://freesound.org/s/677641/), [75271](https://freesound.org/s/75271/), [75248](https://freesound.org/s/75248/), [469598](https://freesound.org/s/469598/) | In front of Shinjuku Station / moky-sound; busy tokyo street evening rush / markystar; nakano station kitaguchi mae / markystar; Monorail passes by / richwise | 2027 ambience bed (big screen): Odaiba as a city, not a harbour | 68 s of each mixed (Shinjuku −27, street traffic −31, station crowd −32, one monorail pass −30 dB RMS at 24 s), 4 s crossfade loop, −22 dB RMS, 64 s |
| `crowd.mp3` | [315880](https://freesound.org/s/315880/) | Tokyo - Mall 1 / manuke | Japanese crowd for the tour's people shots (round 4, 2026-12-11: the Q07-C café street, the Q09-A audience walking in) | 20–51 s, highpass 120 Hz, loudnorm −22 LUFS / −8 dBTP, 112 kbps, looped |
| `bgm-reveal.mp3` | [529380](https://freesound.org/s/529380/) | Unpretentious Reveal / SondreDrakensson | BGM track 1 (default), C major, 97 BPM | first 56 s, 3 s crossfade loop, −20 dB RMS, 96 kbps; plays beats 9–57 in a loop (`BGM_GRID`, 2026-12-11) |
| `bgm-circuit.mp3` | [460357](https://freesound.org/s/460357/) | Circuit Synthwave / Doctor_Dreamchip | BGM track 2, G minor (answer notes in B♭ major pentatonic) | first 184 s, 4 s crossfade loop, −20 dB RMS, 96 kbps |
| `bgm-futuristic.mp3` | [479258](https://freesound.org/s/479258/) | Futuristic.aif / InAvision | BGM track 3, C minor (weak estimate; answer notes in E♭ major pentatonic) | 4–152 s, 4 s crossfade loop, −20 dB RMS, 96 kbps |
| `pass-fly.mp3` | [76175](https://freesound.org/s/76175/) | Planetary Flyby faster / mattpavone | the airship passing the ride | first 3.4 s, peak −0.9 dBFS |
| `pass-speed.mp3` | [713593](https://freesound.org/s/713593/) | speeder_pass / harrisonlace | the ride's dive | 0.25–3.75 s, peak −0.9 dBFS |
| `train-rush.mp3` | [534502](https://freesound.org/s/534502/) | Fast Train passing R-L / plainjam | the ride flying close to the Yurikamome (loop, follows closeness) | 1.0–6.5 s, 0.5 s crossfade loop |
| `whoosh-big.mp3` | [523978](https://freesound.org/s/523978/) | Deep whosh - Short / Khrinx | under the fly-in, fly-back and the window | loudnorm −16 LUFS |
| `whoosh-soft.mp3` | [419341](https://freesound.org/s/419341/) | Swoosh / WizardOZ | under the tour's flights | loudnorm −16 LUFS |
| `shimmer.mp3` | [715067](https://freesound.org/s/715067/) | achievement-sparkle / SkySpeira | the window into 2127 | loudnorm −16 LUFS |
| `wind-high.mp3` | [570890](https://freesound.org/s/570890/) | wind synth high altitude / android_lime | the 4D ride until round 2 (unused since 2026-12-11: `air-rush` replaced it) | first 20 s, loudnorm −20 LUFS |
| `air-rush.mp3` | [454072](https://freesound.org/s/454072/) | loop smooth muffled rushing air tone skyline traffic distant wind trees forest / kyles | the 4D ride's air (replaces the white noise and `wind-high` under it; rex 2026-12-11 round 2) | 30–56 s, 2 s crossfade loop, −22 dB RMS, soft-limited at −8 dBFS |
| `amb-sea.mp3` | [546679](https://freesound.org/s/546679/), [208074](https://freesound.org/s/208074/) | soft waves / trezz77; harbour, seagulls-48k.wav / Further_Roman | bed of the 2027 answer lots by the water | 44 s of each (waves −25, gulls −31 dB RMS), 3 s crossfade loop, −24 dB RMS |
| `amb-park.mp3` | [454072](https://freesound.org/s/454072/), [432331](https://freesound.org/s/432331/) | (as `air-rush`) 80–124 s; Medium Crowd Murmering / jentlemen | bed of the 2027 answer lots on grass | trees and air −26, crowd −36 dB RMS, 3 s crossfade loop, −25 dB RMS |

Each BGM track's key was measured (chroma key estimate) and is set in `BGM_KEYS`; the guest's four answer notes (major pentatonic, `noteOf`) follow the chosen track's key.
The other candidates (sea, city, BGM in F, shimmers, winds) were reviewed on the transfer branch `claude/project-thread-5257hp`; round 2 (tech BGM, Tokyo street and crowd, transit, pass-bys, after rex found the first BGM too dreamy and the ambience too island-like) on `claude/project-thread-pxblgo` (neither for merge).


## Facility stems · 2026-12-12

`facilities/Q01A.mp3` through `Q09C.mp3` are original 20 s stereo mixes. The source shortlist kept
in `$CITY2127_EVIDENCE_ROOT/sound-cc0-candidates` identifies these Freesound previews as CC0.
[The generator](../../scripts/facilityFoley.py) specifies the excerpt offsets, filtering, rates, panning,
physical contact models and room responses. Run `python3 scripts/facilityFoley.py` from the repo root
with the original shortlist, NumPy, SciPy, SoundFile and ffmpeg. Pass one or more facility IDs for a partial
rebuild. Playback uses the committed MP3s without Python. Unlisted stations use entirely synthesized material.

| Freesound | Recording | Author | Stations |
| --- | --- | --- | --- |
| [159156](https://freesound.org/s/159156/) | tram matsuyama.wav | Heigh-hoo | Q03C |
| [187738](https://freesound.org/s/187738/) | Passing freight train recorded in Stannington, UK using a Zoom H1 (06.05.2013). | Chuckledust | Q03A, Q06A |
| [208074](https://freesound.org/s/208074/) | harbour, seagulls-48k.wav | Further_Roman | Q01C, Q06B |
| [236291](https://freesound.org/s/236291/) | Tempe Light Rail.wav | mffm | Q03B |
| [315880](https://freesound.org/s/315880/) | Tokyo - Mall 1 | manuke | Q07C, Q09A |
| [316781](https://freesound.org/s/316781/) | Shopping mall.wav | Blahoslav | Q07B |
| [333515](https://freesound.org/s/333515/) | Flash and Quicksilver | oscaraudiogeek | Q09C |
| [361704](https://freesound.org/s/361704/) | Shimmer glass | Dasgoat | Q02B |
| [365814](https://freesound.org/s/365814/) | _metalic_flyby_whoosh_ambience_strange_.flac | KadriKadri | Q01A |
| [432331](https://freesound.org/s/432331/) | Medium Crowd Murmering | jentlemen | Q04C |
| [451723](https://freesound.org/s/451723/) | Sound of a Subway | florianreichelt | Q01C, Q09C |
| [459981](https://freesound.org/s/459981/) | Strong Wind | florianreichelt | Q04A, Q06A |
| [469598](https://freesound.org/s/469598/) | Monorail passes by | richwise | Q01C, Q07A |
| [517678](https://freesound.org/s/517678/) | Seagulls by the sea | TeTeNoise | Q01B |
| [534502](https://freesound.org/s/534502/) | Fast Train passing R-L | plainjam | Q01C |
| [546679](https://freesound.org/s/546679/) | soft waves | trezz77 | Q01B, Q01C, Q02A, Q06B |
| [713593](https://freesound.org/s/713593/) | speeder_pass | harrisonlace | Q01A |
| [75248](https://freesound.org/s/75248/) | nakano_station_kitaguchi_mae_90stereo.wav | markystar | Q03C |
