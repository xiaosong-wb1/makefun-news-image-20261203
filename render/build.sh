#!/usr/bin/env bash
# Render render/page.html with headless Chromium at 2x, then read the page's
# own audit JSON back out of the DOM; empty overflow/overlaps lists required.
set -euo pipefail

cd "$(dirname "$0")"
CH="${CHROME:-$HOME/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome}"
UD="$(mktemp -d)"
trap 'rm -rf "$UD"' EXIT

mkdir -p out

"$CH" --headless --no-sandbox --disable-gpu --hide-scrollbars \
  --force-color-profile=srgb --font-render-hinting=none --disable-lcd-text \
  --run-all-compositor-stages-before-draw --virtual-time-budget=4000 \
  --user-data-dir="$UD" --force-device-scale-factor=2 \
  --window-size=1024,1024 --screenshot=out/page@2x.png \
  "file://$PWD/page.html" 2>/dev/null

# second pass: dump the DOM so we can read <pre id="audit">
AUDIT_HTML="$("$CH" --headless --no-sandbox --disable-gpu --user-data-dir="$UD" \
  --virtual-time-budget=4000 --dump-dom "file://$PWD/page.html" 2>/dev/null)"

JSON="$(printf '%s' "$AUDIT_HTML" | python3 -c '
import re, sys, html
m = re.search(r"<pre id=\"audit\"[^>]*>(.*?)</pre>", sys.stdin.read(), re.S)
print(html.unescape(m.group(1)) if m else "{}")')"

echo "audit JSON: $JSON"
python3 -c '
import json, sys
a = json.loads(sys.argv[1])
ov = a.get("overflow", []); ol = a.get("overlaps", [])
print(f"overflow={len(ov)} overlaps={len(ol)}")
sys.exit(1 if ov or ol else 0)
' "$JSON" && echo "layout audit clean"
