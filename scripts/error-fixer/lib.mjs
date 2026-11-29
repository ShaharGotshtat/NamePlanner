// Shared helpers for the error-fixer workflow (.github/workflows/error-fixer.yml).
// Plain Node, no dependencies, so the cheap "anything new?" check needs no npm install.

export const ISSUES_REPO = process.env.ISSUES_REPO || "ShaharGotshtat/name-planner-issues";
export const OWNER_LOGIN = "ShaharGotshtat";

/** Labels that mean "already handled". An issue with one is skipped until someone comments after the label. */
export const HANDLED_LABELS = ["fix-pr-open", "needs-shahar"];
/** The workflow's own failure issue. Never fed to the fixer. */
export const FAILURE_LABEL = "fixer-failure";
/** Issues the fixer never touches. #3 was a deliberate 400 test (2026-11-22). */
export const SKIP_ISSUES = new Set([3]);
/** Hidden marker on every comment the workflow writes, so its own comments never count as news. */
export const MARKER = "<!-- error-fixer -->";

export const BRANCH_PATTERN = /^error-fix\/[a-z0-9][a-z0-9-]{0,60}$/;

const labelNames = (issue) => issue.labels.map((label) => (typeof label === "string" ? label : label.name));

/**
 * Does this open issue need a fixer run?
 * - unlabeled: yes
 * - labeled fix-pr-open / needs-shahar: only if a comment that the workflow did not write is newer than the label
 */
export function needsWork(issue, comments, events) {
  if (issue.pull_request || SKIP_ISSUES.has(issue.number)) return false;
  const labels = labelNames(issue);
  if (labels.includes(FAILURE_LABEL)) return false;
  const handled = labels.filter((name) => HANDLED_LABELS.includes(name));
  if (handled.length === 0) return true;
  const labeledAt = events
    .filter((event) => event.event === "labeled" && handled.includes(event.label?.name))
    .map((event) => event.created_at)
    .sort()
    .at(-1);
  if (!labeledAt) return true;
  return comments.some((comment) => !comment.body?.includes(MARKER) && comment.created_at > labeledAt);
}

/**
 * Checks the fixer's result file against the issues it was given. Returns the fixes and asks to apply,
 * plus the issues the fixer left out, which get a needs-shahar comment so nothing is dropped silently.
 */
export function validateResult(result, issueNumbers) {
  const known = new Set(issueNumbers);
  const errors = [];
  const fixes = [];
  const asks = [];
  for (const fix of Array.isArray(result?.fixes) ? result.fixes : []) {
    const issues = (fix.issues ?? []).filter((n) => known.has(n));
    if (!BRANCH_PATTERN.test(fix.branch ?? "")) errors.push(`bad branch name: ${JSON.stringify(fix.branch)}`);
    else if (issues.length === 0) errors.push(`fix ${fix.branch} names no known issue`);
    else if (!fix.title || !fix.body) errors.push(`fix ${fix.branch} has no title or body`);
    else fixes.push({ branch: fix.branch, issues, title: String(fix.title).slice(0, 200), body: String(fix.body) });
  }
  for (const ask of Array.isArray(result?.needs_shahar) ? result.needs_shahar : []) {
    if (known.has(ask.issue) && ask.comment) asks.push({ issue: ask.issue, comment: String(ask.comment) });
  }
  const covered = new Set([...fixes.flatMap((fix) => fix.issues), ...asks.map((ask) => ask.issue)]);
  const missed = issueNumbers.filter((n) => !covered.has(n));
  return { fixes, asks, missed, errors };
}

export async function github(token, path, { method = "GET", body } = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`GitHub ${method} ${path}: ${response.status} ${(await response.text()).slice(0, 300)}`);
  return response.status === 204 ? null : response.json();
}

/** All pages of a list endpoint. */
export async function githubAll(token, path) {
  const items = [];
  for (let page = 1; page <= 20; page++) {
    const sep = path.includes("?") ? "&" : "?";
    const batch = await github(token, `${path}${sep}per_page=100&page=${page}`);
    items.push(...batch);
    if (batch.length < 100) break;
  }
  return items;
}

export function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.log(`::error::Secret or variable ${name} is missing. See the header of .github/workflows/error-fixer.yml.`);
    process.exit(1);
  }
  return value;
}
