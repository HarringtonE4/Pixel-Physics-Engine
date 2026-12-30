#!/usr/bin/env bash
# Copies the test map from the shared project folder into test-map/ here.
# It only changes files: look at `git diff`, then commit and push.
# Usage: ./sync-from-project.sh [source folder]
set -euo pipefail
from="${1:-/mnt/project-files/test-map}"
to="$(cd "$(dirname "$0")" && pwd)/test-map"
for f in index.html app.js sim.js; do
  [ -s "$from/$f" ] || { echo "Missing or empty: $from/$f. Nothing was copied." >&2; exit 1; }
done
for f in "$from"/*.js "$from"/*.cjs; do node --check "$f"; done
# Files deleted from the project go from here too. older/ stays out: git keeps the history.
mkdir -p "$to"
find "$to" -maxdepth 1 -type f -delete
find "$from" -maxdepth 1 -type f -exec cp {} "$to/" \;
git -C "$to" status --short .
