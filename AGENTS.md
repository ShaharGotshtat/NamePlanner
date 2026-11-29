<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Rules for every change

1. Change only what was asked. If another change seems useful, suggest it in words; don't make it.
2. Before changing anything, run the app locally (`npm ci`, then `SESSION_SECRET=<any long string> npm run dev`; no other keys are needed) and take screenshots of the screens the change affects, on mobile (390×844) and desktop (1280×800).
3. After the change, take the same screenshots again and share the before and after pairs with the PR.
4. Open a PR for the change, and don't merge it. A person merges.

### Taking the screenshots fast

1. `./scripts/screenshots-setup.sh` runs the before version (default `origin/HEAD`; set `BASE_REF` to change it) on port 3001 in a worktree at `../np-base`, and your working tree on port 3000. It takes about 4 seconds and returns once both servers answer; their output goes to `/tmp/np-before.log` and `/tmp/np-after.log`.
2. Take the before shots right away, in the background, while you write the change: `node scripts/screenshots.mjs --after none --out screenshots &`. Port 3001 serves the base, so your edits don't leak into them.
3. When the change is done, take the after shots: `node scripts/screenshots.mjs --before none --out screenshots`. Both runs save mobile and desktop of every screen in its `SCREENS` list in about 5 seconds; use `--screens name-card,graph` to pick screens. A screen that only exists after the change fails in the before run; take its before shot by hand or skip it.
4. If the change affects a screen that isn't in `SCREENS`, add it there in the same PR. Wait for elements, never use fixed sleeps.
5. Stop the servers with `kill $(cat /tmp/np-screens.pids)`.
