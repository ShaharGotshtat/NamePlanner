// Runs when any step of the error fixer fails: one open issue labeled needs-shahar, and a comment per failed run.
import { FAILURE_LABEL, ISSUES_REPO, MARKER, github, requireEnv } from "./lib.mjs";

const token = requireEnv("ISSUES_TOKEN");
const runUrl = process.env.RUN_URL ?? "";
const body = `${MARKER}\nThe error-fixer workflow failed: ${runUrl}\n\nOpen the run to see which step failed. Close this issue once it is fixed.`;

const [existing] = await github(token, `/repos/${ISSUES_REPO}/issues?state=open&labels=${FAILURE_LABEL}&per_page=1`);
if (existing) {
  await github(token, `/repos/${ISSUES_REPO}/issues/${existing.number}/comments`, { method: "POST", body: { body } });
  console.log(`Commented on #${existing.number}`);
} else {
  const issue = await github(token, `/repos/${ISSUES_REPO}/issues`, {
    method: "POST",
    body: { title: "Error fixer workflow failed", body, labels: [FAILURE_LABEL, "needs-shahar"] },
  });
  console.log(`Opened #${issue.number}`);
}
