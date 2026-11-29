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
