// Step 3 of the error fixer: turns the fixer's result.json into PRs and issue comments.
// Runs in a separate job from the model, so the model never holds a write token.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ISSUES_REPO, MARKER, OWNER_LOGIN, github, requireEnv, validateResult } from "./lib.mjs";

const issuesToken = requireEnv("ISSUES_TOKEN");
const repoToken = requireEnv("REPO_TOKEN");
const repo = requireEnv("REPO");
const outDir = requireEnv("OUT_DIR");
const runUrl = process.env.RUN_URL ?? "";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const issues = JSON.parse(readFileSync(join(outDir, "issues.json"), "utf8"));
const resultPath = join(outDir, "result.json");
const result = existsSync(resultPath) ? JSON.parse(readFileSync(resultPath, "utf8")) : null;
const { fixes, asks, missed, errors } = validateResult(result, issues.map((issue) => issue.number));
if (!result) errors.push("the fixer wrote no result.json");
for (const error of errors) console.log(`::warning::${error}`);

const comment = (number, text) =>
  github(issuesToken, `/repos/${ISSUES_REPO}/issues/${number}/comments`, {
    method: "POST",
    body: { body: `${MARKER}\n${text}\n\n_Error-fixer run: ${runUrl}_` },
  });
const label = (token, fullRepo, number, name) =>
  github(token, `/repos/${fullRepo}/issues/${number}/labels`, { method: "POST", body: { labels: [name] } });

const { default_branch: base } = await github(repoToken, `/repos/${repo}`);
const bundle = join(outDir, "fix.bundle");
if (existsSync(bundle)) git("fetch", bundle, "refs/heads/error-fix/*:refs/heads/error-fix/*");

const opened = [];
for (const fix of fixes) {
  try {
    const ahead = Number(git("rev-list", "--count", `origin/${base}..refs/heads/${fix.branch}`));
    if (!ahead) throw new Error(`branch ${fix.branch} has no commits`);
    git("push", "origin", `refs/heads/${fix.branch}:refs/heads/${fix.branch}`);
    const refs = fix.issues.map((n) => `name-planner-issues#${n}`).join(", ");
    const pr = await github(repoToken, `/repos/${repo}/pulls`, {
      method: "POST",
      body: {
        title: fix.title,
        head: fix.branch,
        base,
        body: `Opened by the scheduled error fixer ([run](${runUrl})). Fixes ${refs}.\n\n${fix.body}\n\nNever merged automatically. Merge by PR number.`,
      },
    });
    await github(repoToken, `/repos/${repo}/issues/${pr.number}/assignees`, { method: "POST", body: { assignees: [OWNER_LOGIN] } }).catch(
      (error) => console.log(`::warning::assign failed: ${error.message}`),
    );
    await label(repoToken, repo, pr.number, "needs-shahar").catch((error) => console.log(`::warning::PR label failed: ${error.message}`));
    for (const n of fix.issues) {
      await comment(n, `Fix PR: ${pr.html_url}`);
      await label(issuesToken, ISSUES_REPO, n, "fix-pr-open");
    }
    opened.push(pr.html_url);
  } catch (error) {
    console.log(`::warning::${fix.branch}: ${error.message}`);
    for (const n of fix.issues) asks.push({ issue: n, comment: `The fixer prepared a fix on \`${fix.branch}\` but opening the PR failed: ${error.message}` });
  }
}

const askedIssues = new Set(asks.map((ask) => ask.issue));
for (const n of missed) {
  if (askedIssues.has(n)) continue;
  asks.push({ issue: n, comment: `The fixer did not handle this issue${errors.length ? ` (${errors.join("; ")})` : ""}. It needs a look.` });
}
for (const ask of asks) {
  await comment(ask.issue, `**Needs Shahar.** ${ask.comment}`);
  await label(issuesToken, ISSUES_REPO, ask.issue, "needs-shahar");
}

console.log(`PRs opened: ${opened.join(" ") || "none"}; needs-shahar: ${asks.map((ask) => `#${ask.issue}`).join(" ") || "none"}`);
