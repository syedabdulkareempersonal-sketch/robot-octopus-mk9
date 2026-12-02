#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if command -v node >/dev/null 2>&1; then
  node ./scripts/serve.mjs
elif command -v python3 >/dev/null 2>&1; then
  PORT=8000
  URL="http://127.0.0.1:${PORT}/"
  echo "Serving OCTO-SYNTH MK.IX at $URL"
  (sleep 1 && command -v xdg-open >/dev/null 2>&1 && xdg-open "$URL") &
  python3 -m http.server "$PORT" --bind 127.0.0.1
else
  echo "Please install Python 3 or Node.js to run the local server."
  exit 1
fi
