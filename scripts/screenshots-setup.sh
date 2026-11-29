#!/usr/bin/env bash
# Runs two versions of the app side by side for before/after screenshots:
#   before = BASE_REF (default origin/HEAD) on port 3001, in a git worktree at ../np-base
#   after  = this working tree on port 3000
# Then run: node scripts/screenshots.mjs
# Stop both with: kill $(cat /tmp/np-screens.pids)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
BASE_REF="${BASE_REF:-origin/HEAD}"
WT="${WT:-../np-base}"
export SESSION_SECRET="${SESSION_SECRET:-local-screenshots-secret-0123456789abcdef}"

[ -d node_modules ] || npm ci
git fetch -q origin || true
if [ -d "$WT" ]; then git -C "$WT" checkout -q --detach "$BASE_REF"; else git worktree add -q --detach "$WT" "$BASE_REF"; fi
# Hardlinked copy: fast and small. A symlink breaks Turbopack.
[ -d "$WT/node_modules" ] || cp -al node_modules "$WT/node_modules"

# Each server's output goes to a log file, never to this script's output, so a caller that pipes or
# waits on this script (e.g. `./scripts/screenshots-setup.sh | tail`) returns once both are up.
(cd "$WT" && exec npx next dev -p 3001) > /tmp/np-before.log 2>&1 < /dev/null & echo $! > /tmp/np-screens.pids
npx next dev -p 3000 > /tmp/np-after.log 2>&1 < /dev/null & echo $! >> /tmp/np-screens.pids

for port in 3000 3001; do
  for _ in $(seq 60); do curl -sf -o /dev/null "http://localhost:$port" && break; sleep 0.5; done
done
echo "before: http://localhost:3001 ($BASE_REF)   after: http://localhost:3000"
