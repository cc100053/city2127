#!/bin/bash
# One-click exhibition start on the Mac (double-click in Finder). Options as scripts/start-mac.sh: --windowed --medium --low --rehearsal --no-browser --no-admin --local.
exec "$(dirname "$0")/scripts/start-mac.sh" "$@"
