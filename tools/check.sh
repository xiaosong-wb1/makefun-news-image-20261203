#!/usr/bin/env bash
# Local acceptance: replay the review sandbox on a throwaway copy of the repo,
# run the entrypoint twice, and require all three artefacts to hash identically.
set -euo pipefail

cd "$(dirname "$0")/.."
REPO="$PWD"
SCRATCH="$(mktemp -d)"
trap 'rm -rf "$SCRATCH"' EXIT

echo "[1/4] copying repository into a read-only scratch (simulating /bot)"
cp -r "$REPO/." "$SCRATCH/bot/"
chmod -R a-w "$SCRATCH/bot"
OUT_A="$SCRATCH/run-a"
OUT_B="$SCRATCH/run-b"

echo "[2/4] first run"
MAKEFUN_OUTPUT_DIR="$OUT_A" node "$SCRATCH/bot/main.ts"
echo "[3/4] second run"
MAKEFUN_OUTPUT_DIR="$OUT_B" node "$SCRATCH/bot/main.ts"

echo "[4/4] comparing sha256 across both runs and the committed entry.png"
H_A="$(sha256sum "$OUT_A/entry.png" | cut -d' ' -f1)"
H_B="$(sha256sum "$OUT_B/entry.png" | cut -d' ' -f1)"
H_REPO="$(sha256sum "$REPO/entry.png" | cut -d' ' -f1)"
if [[ "$H_A" != "$H_B" || "$H_A" != "$H_REPO" ]]; then
  echo "FAIL: hash mismatch run-a=$H_A run-b=$H_B repo=$H_REPO"
  exit 1
fi

node "$REPO/tools/verify.mjs" "$OUT_A/entry.png"

echo "PASS: two identical runs, entry.png sha256 $H_A"
