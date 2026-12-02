#!/bin/bash
set -e
cd "$(dirname "$0")"

PORT=8000
while lsof -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; do
  PORT=$((PORT + 1))
done

URL="http://127.0.0.1:${PORT}/"
echo ""
echo "  OCTO-SYNTH MK.IX — Biomechanical Robotics & Teardown Lab"
echo "  Live URL: $URL"
echo "  Press Ctrl+C or close this window to stop."
echo ""

if command -v python3 >/dev/null 2>&1; then
  (sleep 1 && open "$URL") &
  python3 -m http.server "$PORT" --bind 127.0.0.1
elif command -v node >/dev/null 2>&1; then
  PORT="$PORT" node ./scripts/serve.mjs
else
  echo "Please install Python 3 or Node.js to run the local server."
  exit 1
fi
