// Step 1 of the error fixer: is there anything new in name-planner-issues? Writes issues.json for the fixer
// and sets the step output `count`. With count=0 the workflow ends here, quietly.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ISSUES_REPO, githubAll, needsWork, requireEnv } from "./lib.mjs";

const token = requireEnv("ISSUES_TOKEN");
const outDir = requireEnv("OUT_DIR");
const cut = (text, max) => (text && text.length > max ? `${text.slice(0, max)}\n[cut]` : text ?? "");

const open = (await githubAll(token, `/repos/${ISSUES_REPO}/issues?state=open`)).filter((issue) => !issue.pull_request);
const picked = [];
for (const issue of open) {
  const comments = await githubAll(token, `/repos/${ISSUES_REPO}/issues/${issue.number}/comments`);
  const events = issue.labels.length ? await githubAll(token, `/repos/${ISSUES_REPO}/issues/${issue.number}/events`) : [];
  if (!needsWork(issue, comments, events)) continue;
  picked.push({
    number: issue.number,
    title: issue.title,
    labels: issue.labels.map((label) => label.name),
    body: cut(issue.body, 8000),
    comments: comments.slice(-20).map((comment) => ({ created_at: comment.created_at, body: cut(comment.body, 8000) })),
  });
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "issues.json"), JSON.stringify(picked, null, 2));
console.log(`${open.length} open issues, ${picked.length} need the fixer: ${picked.map((i) => `#${i.number}`).join(" ") || "none"}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `count=${picked.length}\n`);
