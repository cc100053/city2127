# Mind craft― 選択の積み重ねでつくる都市 ―

**Language:** [繁體中文](README.md) · [English](README.en.md) · [日本語](README.ja.md)

An exhibition set in Odaiba. The shared screen normally shows Odaiba in **2027**. A visitor scans their palm on the iPad, the camera flies into the Fuji TV venue (HAL223) and the visitor answers four of nine questions; after sending, the camera flies out of the window, the "時の光" (time light) turns the city into **2127** and the camera tours the four buildings the visitor chose. Finally the light returns, the city goes back to 2027 and waits for the next visitor. This file is the exhibition start-up guide (state of the `pivot/2027-2127` branch, 2026-12-09); the work and its specification are in the [document index](docs/README.md).

## One visitor (about 110–130 s)

| Stage | Shared screen | iPad (`/guest?hand`) |
| --- | --- | --- |
| Idle | 2027 hero, still for 8 s, then a slow arc round the Fuji TV sphere, 30° to the left by default and never right of hero, where Fuji TV's own tower hides the ball (180 s there and back; the staff phone's 「調整 → 待機画面」 sets 0–60°), 「手のひらを、かざしてください。」 at the bottom | Resident registration (palm scan or 「タッチで始める」) |
| Fly-in | From hero into a Fuji TV window, landing in the HAL223 venue | Four questions (the four least answered) |
| Fly-out (4D) | Through the window, chasing a train, through the giant ring, past the Sky Ring; the time light spreads from Fuji TV and turns 2027 into 2127 pixel by pixel | 「上の画面をご覧ください」 |
| Tour | Four pillars of light, then each building close up, left to right; 10 s per stop (「次へ」 from 6 s), longer while the visitor turns the hologram (at least 5 s after the last turn, at most 20 s per stop) | One page per stop: the option, its effect line, orbit; 「次へ」 after 6 s |
| Ending 「時の光、還る」 | Back to hero, the light shrinks into Fuji TV, the year counts down to 2027, the four pillars drop to beams and fade (9 s) | 結び: four voice cards; the hovered one shows the share of the same choice |
| Next visitor | Nobody else can start until the journey ends; then idle again | The start page shows a lock and the journey's progress, and opens when it ends |

The other five questions show the run's majority choice (a tie or no votes: the question's initial option).

- **Hand:** an open palm moves the cursor; closing the hand selects (「にぎって選ぶ」); lowering the hand or leaving the camera pauses control. Touch works throughout.
- **Guest character:** during the scan the iPad reads the top's colour, hairstyle, glasses and similar; a character dressed the same flies with the camera on the shared screen and joins the residents after landing at the first building. Staff can correct it or switch it off (`guest.on`) on the phone.
- **Hologram orbit:** about 3 s into each tour stop the visitor can drag the building's hologram on the iPad and the shared-screen camera turns round the building to match (`holo.on` switches it off).

## Before you start

- Exhibition PC (the venue uses a Mac mini at 3840×2160; Windows also works): Git, **Node.js 24+** and desktop Chrome with WebGL 2.
- One iPad on the same trusted LAN as the exhibition PC, with the HTTPS certificate installed and trusted (mkcert `rootCA.pem`, full trust enabled in iPadOS Certificate Trust Settings).
- On first setup and after lockfile changes, run `npm ci` at the repository root, and `npm ci` and `npm run fetch:hand-model` in `survey/` (without the hand model the iPad is touch-only). Put the certificate and key in `survey/data/tls/`; see the [survey guide](survey/README.md#ipad住民の窓與手勢操作).

## 1. Start the two servers

Keep both terminal windows open for the whole exhibition. The city must be served by Vite (`npm run dev`): the shared-screen page uses the city's development hooks, and there is no production-build path for the show.

**Terminal 1 — survey server** (API, WebSocket, Guest/Admin pages and SQLite data)

Mac:

```sh
cd survey
npm run build
SURVEY_HOST=0.0.0.0 \
  SURVEY_TIMEJUMP=1 \
  SURVEY_TLS_CERT=data/tls/ipad.pem \
  SURVEY_TLS_KEY=data/tls/ipad-key.pem \
  npm run server
```

Windows PowerShell:

```powershell
Set-Location survey
npm run build
$env:SURVEY_HOST='0.0.0.0'
$env:SURVEY_TIMEJUMP='1'
$env:SURVEY_TLS_CERT='data/tls/ipad.pem'
$env:SURVEY_TLS_KEY='data/tls/ipad-key.pem'
npm run server
```

`SURVEY_TIMEJUMP=1` runs the time-jump exhibition: one iPad station (`?station=A/B` is refused), the nine-question rotation set by default (`SURVEY_QUESTIONS` may be left out) and the venue fly-in/out. On start the terminal prints the iPad URL as `LAN Guest:`.

**Terminal 2 — 3D city** (run at the repository root)

```sh
npm run dev -- --port 5173
```

**Mac one-click start (venue Mac mini):** double-click `start-mac.command` at the repo root in Finder (or run `./start-mac.command`). It checks for Node 24, runs `npm ci` when dependencies are missing or stale, builds the survey, starts the two servers above in the background of the same window (logs in `~/city2127-evidence/logs/`), then opens Admin in the default browser and, last so it is the window in front, the shared screen `/opening/?screen&timejump` at full quality in a dedicated Chrome profile in kiosk mode: no tab strip, address bar, menu bar or Dock (Cmd+Q closes it; a big screen left open from an earlier start is closed and reopened). The shared screen plays sound only while it is the window in front; switching to another app, window or Space mutes it. When the shared screen is a second display and staff use the Mac's own screen, set the console's 大画面が前面の時だけ音を出す to 0 so the sound always plays. With certificates in `survey/data/tls/` it starts in LAN/HTTPS mode and checks that the Mac is on the venue address `192.168.50.100` and that the certificate covers it. At the end it prints the shared-screen, Admin, iPad and staff-phone URLs. Ctrl+C or closing the window stops both servers. Options: `--windowed` (Chrome's ordinary full screen, which keeps its toolbar on macOS), `--medium`/`--low` (lower quality), `--rehearsal` (a scratch database in `~/city2127-evidence/rehearsal-<date>/` that leaves the exhibition data untouched, with its own PIN and the iPad scan's diagnostic log), `--no-browser`, `--no-admin` and `--local`, e.g. `./start-mac.command --medium`.

**Windows one-click start:** double-click `start-windows.cmd` at the repo root. It uses Node 24 (switching to nvm's copy when an older Node comes first on PATH), runs `npm ci` when dependencies are missing or stale, starts the two servers above in time-jump mode in their own windows, then opens the shared screen `/opening/?screen&timejump&quality=low` in a dedicated Chrome profile with `--force_high_performance_gpu`, so hybrid-GPU laptops use the discrete GPU, and opens Admin in the default browser. With certificates in `survey/data/tls/` it starts in LAN/HTTPS mode and prints the iPad URL, otherwise loopback only. Options: `-Full` (full quality), `-Medium` (`&quality=medium`), `-Kiosk` (full screen), `-NoBrowser` (servers only), `-NoAdmin` (no admin page) and `-Local` (loopback only even with certificates), e.g. `.\start-windows.cmd -Full -Kiosk`. iPad setup on Windows: `winget install FiloSottile.mkcert`, `mkcert -install`, then in `survey/` run `mkcert -cert-file data/tls/ipad.pem -key-file data/tls/ipad-key.pem <LAN IP> localhost 127.0.0.1` (reissue when the LAN IP changes; on an iPhone hotspot the PC gets one of `172.20.10.2`–`172.20.10.14`, so list all 13 in one certificate); install `%LOCALAPPDATA%\mkcert\rootCA.pem` (never `rootCA-key.pem`) on the iPad and trust it; allow inbound TCP 8443 and 8787 in Windows Firewall (as administrator: `New-NetFirewallRule -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8443,8787 -RemoteAddress LocalSubnet`). A database whose active run is the old four-question set needs a city reset in Admin before guests can start.

**Venue network (set up 2026-12-08):** a dedicated TP-Link Archer C55 router (admin page `http://192.168.50.1`, subnet `192.168.50.x`). The Mac mini joins only the router's 5 GHz Wi-Fi and has a DHCP reservation for `192.168.50.100`, so the iPad URL is `https://192.168.50.100:8443/guest?hand`; the HTTPS certificate covers that address. Turn off "Auto-Join" for every other Wi-Fi on the Mac mini, or it gets another address. Wi-Fi names and passwords stay out of the repository. Details in the [network handoff](docs/handoffs/lan-guest-stations.md#現行網絡設定2026-12-08).

## 2. URLs per device

| Device | URL | Purpose |
| --- | --- | --- |
| Shared screen (exhibition PC) | `http://127.0.0.1:5173/opening/?screen&timejump` | 2027 idle, venue fly-in, 4D fly-out, 2127 tour, ending |
| iPad | `https://<exhibition PC LAN IP>:8443/guest?hand` (venue: `192.168.50.100`) | Visitor answers (hand and touch; without `hand` it is touch-only) |
| iPad (scan diagnostics, staff only) | `https://<exhibition PC LAN IP>:8443/guest?hand&scandebug` | Shows the camera image, the colour maps and what was read (top colour, hairstyle, glasses) top left; nothing is stored or uploaded; for rehearsals |
| Staff (exhibition PC) | `http://127.0.0.1:8787/admin` | Status, reset, undo, day/night; loopback only |
| Staff (phone) | QR code on `/admin`, then the PIN shown there | Live state, back to idle, skip building, restart journey, feature switches and tuning, day/night, undo proposal, city and full data reset; same Wi-Fi needed, the show goes on without it |
| Monitor (optional) | `http://127.0.0.1:8787/monitor` | Text view of state and events |

Quality: the venue Mac mini runs 4K at the default (full) quality (rex 2026-12-05). On a weaker GPU add `&quality=medium` (no shadows from small casters, lighter AO) or `&quality=low` (no MSAA, AO or shadows) to the shared-screen URL; `&scale=0.5`–`1` lowers the internal resolution. Do not open several pages on the same iPad.

## 3. Running the exhibition

- **Turn-taking:** until the previous visitor's journey (about 1.5 min) has ended and the screen is back on the 2027 hero, the iPad start page shows a lock and the journey's progress; it opens by itself, with no staff action. If a visitor walks away, after 75 s of iPad inactivity (a warning at 60 s, then 15 s more) the unsent questionnaire is dropped, the iPad returns to resident registration and the screen flies straight back to 2027; closing the tab releases it after about 10 s, and an iPad that sleeps or goes offline after 90 s. The next visitor can also simply start on the iPad (the newest start replaces an unfinished questionnaire). Admin 「未完了の体験を終了」 ends it at once.
- **Lock the iPad (Guided Access):** the page already blocks the back gesture, but turn on iPadOS Guided Access during the show so visitors cannot press Home, switch apps or pull down Control Center:
  1. Settings → Accessibility → Guided Access: turn it on, set a passcode in Passcode Settings (staff keep it) and set Display Auto-Lock to Never.
  2. Open `/guest?hand` in Safari (or the web app added to the Home Screen), triple-click the side (or Home) button, turn off Sleep/Wake Button and Volume Buttons under Options, then tap Start.
  3. To end, triple-click the side button and enter the passcode.
- **Admin:** 「直前の提案を取り消す」 undoes the last proposal only before the next visitor starts, and the screen goes straight back to 2027; 「昼／夜／自動」 fixes the screen's time or restores the day cycle. City reset keeps the total count; full reset zeroes it but keeps history.
- **Data:** SQLite lives in `survey/data/survey.sqlite`; a restart keeps the accumulated votes (majority choices and shares). When switching from the old question set to the rotation set, reset the city in Admin first.
- **After updating code:** rerun Terminal 1's build and start, then reload the shared screen, the iPad and Admin.
- **Another server port (e.g. 8790):** add `&survey=ws://127.0.0.1:8790/ws` to the shared-screen URL.

## Local trial (no iPad)

In `survey/` run `npm run build`, then `SURVEY_TIMEJUMP=1 npm run server`; Terminal 2 as above. Open `http://127.0.0.1:5173/opening/?screen&timejump` to watch, and `http://127.0.0.1:8787/guest` (touch) or `/guest?hand` in another window to answer.

**Previews without a server (DEV):**

- `http://127.0.0.1:5173/opening/?timejump&answers=Q01A,Q05B,Q07C,Q09A`: one visitor's whole journey (`dwell=` seconds per stop, at most 8; `answer=` seconds in the venue; `nofilter` drops the 2027 grey).
- `http://127.0.0.1:5173/?rotation`: the top-left 「モデルシーン · DEV」 panel plays each option of the nine questions (the old rotation result flow, for checking models). Fly the camera with W/S forward/back, A/D sideways, E or Space up, Q or C down, Shift for ×4.
- Other URL parameters and test commands: [VALIDATION](docs/VALIDATION.md#啟動模式及-url-參數盤點).

## Further documents

- [Exhibition spec](docs/EXHIBITION_SPEC.md) · [Validation guide](docs/VALIDATION.md) · [Time-jump handoff](docs/handoffs/pivot-2027-2127.md)
- Developers and AI agents: [AGENTS.md](AGENTS.md) · [source map](docs/PROJECT.md) · [document index](docs/README.md) · DEV auto-answer in the [survey guide](survey/README.md)
- The old flow (one swap per visitor, A/B stations, `/opening/?screen` without `timejump`) still starts but is no longer the exhibition; `module-swap/` is the preserved v1 demonstrator.
