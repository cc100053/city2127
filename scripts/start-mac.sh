#!/bin/bash
# One-click exhibition start on the venue Mac mini (rex 2026-12-09): survey server + 3D city + Chrome, the macOS twin of start-windows.cmd.
# Double-click start-mac.command at the repo root, or run: scripts/start-mac.sh [--windowed] [--medium|--low] [--rehearsal] [--no-browser] [--no-admin] [--local]
# The big screen opens the 2027→2127 time jump /opening/?screen&timejump at full quality (4K on the Mac mini, rex 2026-12-05), in Chrome's
# kiosk mode by default (rex 2026-12-16): no tab strip, address bar, menu bar or Dock. Cmd+Q closes it. --windowed gives the old
# full screen, which keeps Chrome's toolbar on macOS ("Always Show Toolbar in Full Screen"); --kiosk is still accepted.
# LAN/iPad mode (HTTPS 8443 + HTTP 8787 on all interfaces) starts when survey/data/tls/ipad.pem and ipad-key.pem exist; --local forces loopback only.
# --rehearsal: a scratch database under ~/city2127-evidence/rehearsal-<date>/ (the exhibition data stays untouched) and the iPad scan's dev log
# (SURVEY_DEV_HAND=1, numbers only, survey/data/hand-spike.jsonl); open the iPad with &scandebug to see the scan on the iPad itself.
# Both servers stop when this window is closed or Ctrl+C is pressed; their logs go to ~/city2127-evidence/logs/.
set -u
root="$(cd "$(dirname "$0")/.." && pwd)"
survey="$root/survey"
city_port=5173 survey_port=8787 venue_ip=192.168.50.100
kiosk=1 quality='' rehearsal=0 browser=1 admin=1 local=0
for arg in "$@"; do
  case "$arg" in
    --kiosk) kiosk=1 ;; --windowed) kiosk=0 ;; --medium) quality='&quality=medium' ;; --low) quality='&quality=low' ;;
    --rehearsal) rehearsal=1 ;; --no-browser) browser=0 ;; --no-admin) admin=0 ;; --local) local=1 ;;
    *) echo "Unknown option $arg (use --windowed --medium --low --rehearsal --no-browser --no-admin --local)"; exit 1 ;;
  esac
done
fail() { printf '\033[31mERROR: %s\033[0m\n' "$1"; exit 1; }
up() { curl -s -o /dev/null --max-time 2 "$1"; }

# 1. Node.js 24+.
command -v node >/dev/null || fail 'Node.js was not found. Install Node 24 or newer (brew install node).'
major=$(node -p 'process.versions.node.split(".")[0]')
[ "$major" -ge 24 ] || fail "Node $(node -v) is too old: 24 or newer is needed."
echo "Node $(node -v)"

# 2. Dependencies: install when missing or when package-lock.json is newer than the installed tree.
deps() { [ -f "$1/node_modules/.package-lock.json" ] && [ ! "$1/package-lock.json" -nt "$1/node_modules/.package-lock.json" ] && return
  echo "Installing dependencies in $1 ..."; (cd "$1" && npm ci --no-audit --no-fund) || fail "npm ci failed in $1"; }
deps "$root"; deps "$survey"
ls "$survey"/public/hand/*.task >/dev/null 2>&1 || printf '\033[33mNote: the hand-tracking model is missing; touch still works. Run "npm run fetch:hand-model" in survey/ once.\033[0m\n'
(cd "$survey" && npm run build >/dev/null) || fail 'The survey build failed: run "npm run build" in survey/ to see why.'

# 3. Network: the venue IP and a certificate that covers it.
cert="$survey/data/tls/ipad.pem" key="$survey/data/tls/ipad-key.pem" lan=0
[ -f "$cert" ] && [ -f "$key" ] && [ "$local" = 0 ] && lan=1
ip=$(ipconfig getifaddr en1 2>/dev/null || ipconfig getifaddr en0 2>/dev/null || true)
if [ "$lan" = 1 ]; then
  [ "$ip" = "$venue_ip" ] || printf '\033[33mWarning: this Mac is on %s, not the venue address %s (the venue Wi-Fi). iPads and phones use the address below.\033[0m\n' "${ip:-no network}" "$venue_ip"
  openssl x509 -in "$cert" -noout -ext subjectAltName 2>/dev/null | grep -Eq "IP Address:${ip}(,|$)" \
    || printf '\033[33mWarning: the HTTPS certificate does not cover %s; the iPad will refuse it. Reissue it with mkcert (survey/README.md).\033[0m\n' "${ip:-this address}"
fi

# 4. Servers, in the background of this window.
logs="$HOME/city2127-evidence/logs"; mkdir -p "$logs"
stamp=$(date +%Y%m%d-%H%M)
pids=()
# npm starts node under a shell: stop each server's whole tree, children first.
tree() { local c; for c in $(pgrep -P "$1"); do tree "$c"; done; kill "$1" 2>/dev/null; }
stop() { trap - INT TERM HUP; for p in "${pids[@]+"${pids[@]}"}"; do tree "$p"; done; echo; echo 'Servers stopped.'; exit 0; }
trap stop INT TERM HUP
if up "http://127.0.0.1:$survey_port/monitor"; then echo "Survey server already answers on port $survey_port; reusing it."
else
  env_vars=(SURVEY_TIMEJUMP=1 SURVEY_QUESTIONS=src/survey/questions.rotation.v1.json)
  [ "$lan" = 1 ] && env_vars+=(SURVEY_HOST=0.0.0.0 SURVEY_TLS_CERT=data/tls/ipad.pem SURVEY_TLS_KEY=data/tls/ipad-key.pem)
  if [ "$rehearsal" = 1 ]; then
    db="$HOME/city2127-evidence/rehearsal-$(date +%Y%m%d)/survey.sqlite"; mkdir -p "$(dirname "$db")"
    env_vars+=(SURVEY_DB_PATH="$db" SURVEY_DEV_HAND=1)
    echo "Rehearsal: scratch database $db (its own staff PIN)"
  fi
  (cd "$survey" && exec env "${env_vars[@]}" npm run server) >"$logs/survey-$stamp.log" 2>&1 &
  pids+=($!)
fi
if up "http://127.0.0.1:$city_port/"; then echo "City already answers on port $city_port; reusing it."
else (cd "$root" && exec npm run dev -- --port "$city_port" --strictPort) >"$logs/city-$stamp.log" 2>&1 & pids+=($!)
fi
echo 'Waiting for both servers ...'
for _ in $(seq 90); do up "http://127.0.0.1:$survey_port/monitor" && up "http://127.0.0.1:$city_port/" && break; sleep 2; done
up "http://127.0.0.1:$survey_port/monitor" && up "http://127.0.0.1:$city_port/" || { printf '\033[31mERROR: a server did not start in 180 s; read %s.\033[0m\n' "$logs/*-$stamp.log"; stop; }

# 5. Chrome: the big screen in its own profile (kiosk unless --windowed), the admin page in the default browser.
city_url="http://127.0.0.1:$city_port/opening/?screen&timejump$quality"
admin_url="http://127.0.0.1:$survey_port/admin"
if [ "$browser" = 1 ]; then
  chrome_app='/Applications/Google Chrome.app' profile="$HOME/Library/Application Support/city2127/chrome-exhibition"
  # Chrome reads these flags only when this profile starts: a big screen left open from an earlier start is closed first, or the
  # new window would open in it without kiosk.
  if pgrep -f -- "--user-data-dir=$profile" >/dev/null; then
    echo 'Closing the big screen left open from an earlier start ...'
    pkill -TERM -f -- "--user-data-dir=$profile"
    for _ in $(seq 20); do pgrep -f -- "--user-data-dir=$profile" >/dev/null || break; sleep .5; done
  fi
  # Admin first, so the big screen opens last and is the window in front (its sound plays only then, opening/screenSound.js).
  [ "$admin" = 1 ] && { open "$admin_url"; sleep 2; }
  if [ -d "$chrome_app" ]; then
    flags=(--user-data-dir="$profile" --no-first-run --no-default-browser-check
      --autoplay-policy=no-user-gesture-required # the screen's sound starts without a click (opening/screenSound.js)
      --hide-crash-restore-bubble --noerrdialogs --disable-features=Translate # no bubble or bar over the picture after a power cut
      --overscroll-history-navigation=0 --disable-pinch) # a trackpad swipe or pinch cannot leave or zoom the screen
    [ "$kiosk" = 1 ] && flags+=(--kiosk) || flags+=(--start-fullscreen)
    # open -n: a separate Chrome beside the staff's own, brought to the front.
    open -na "$chrome_app" --args "${flags[@]}" "$city_url"
  else printf '\033[33mGoogle Chrome was not found: open %s yourself.\033[0m\n' "$city_url"; fi
fi

echo
printf '\033[36mBig screen: %s\033[0m\n' "$city_url"
echo "Admin:      $admin_url  (this Mac only)"
if [ "$lan" = 1 ]; then
  printf '\033[36miPad:       https://%s:8443/guest?hand\033[0m   (scan check: add &scandebug)\n' "${ip:-<this Mac LAN IP>}"
  echo "Phone:      scan the QR code on the admin page, then enter its PIN (https://${ip:-<IP>}:8443/console)"
else printf '\033[33mGuest:      http://127.0.0.1:%s/guest  (local only: iPads cannot connect)\033[0m\n' "$survey_port"; fi
echo "Logs:       $logs/*-$stamp.log"
echo 'Keep this window open. Ctrl+C or closing it stops both servers.'
wait
