#!/usr/bin/env bash
# Copies the test map and the game from the shared project folder into test-map/ and game/ here.
# It only changes files: look at `git diff`, then commit and push.
# Usage: ./sync-from-project.sh [project folder]
set -euo pipefail
root="${1:-/mnt/project-files}"
here="$(cd "$(dirname "$0")" && pwd)"
for part in test-map game; do
  from="$root/$part"; to="$here/$part"
  for f in index.html sim.js; do
    [ -s "$from/$f" ] || { echo "Missing or empty: $from/$f. Nothing was copied from $part." >&2; exit 1; }
  done
  for f in "$from"/*.js "$from"/*.cjs; do node --check "$f"; done
  # Files deleted from the project go from here too. older/ stays out: git keeps the history.
  mkdir -p "$to"
  find "$to" -maxdepth 1 -type f -delete
  find "$from" -maxdepth 1 -type f -exec cp {} "$to/" \;
done
git -C "$here" status --short test-map game
