import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs without types
import { MARKER, needsWork, validateResult } from "../scripts/error-fixer/lib.mjs";

const issue = (number: number, labels: string[] = []) => ({ number, labels: labels.map((name) => ({ name })) });
const labeled = (name: string, at: string) => ({ event: "labeled", label: { name }, created_at: at });
const comment = (at: string, body = "error again") => ({ created_at: at, body });

describe("needsWork", () => {
  it("takes unlabeled issues", () => {
    expect(needsWork(issue(5), [], [])).toBe(true);
  });

  it("skips the deliberate test issue, PRs and the workflow's own failure issue", () => {
    expect(needsWork(issue(3), [], [])).toBe(false);
    expect(needsWork({ ...issue(6), pull_request: {} }, [], [])).toBe(false);
    expect(needsWork(issue(7, ["fixer-failure", "needs-shahar"]), [comment("2026-12-02")], [])).toBe(false);
  });

  it("skips a handled issue until someone comments after the label", () => {
    const events = [labeled("needs-shahar", "2026-12-01T10:00:00Z")];
    expect(needsWork(issue(5, ["needs-shahar"]), [comment("2026-12-01T09:00:00Z")], events)).toBe(false);
    expect(needsWork(issue(5, ["needs-shahar"]), [comment("2026-12-01T11:00:00Z")], events)).toBe(true);
  });

  it("ignores the workflow's own comments", () => {
    const events = [labeled("fix-pr-open", "2026-12-01T10:00:00Z")];
    const own = comment("2026-12-01T11:00:00Z", `${MARKER}\nFix PR: x`);
    expect(needsWork(issue(5, ["fix-pr-open"]), [own], events)).toBe(false);
  });
});

describe("validateResult", () => {
  it("keeps valid fixes and asks, and reports issues the fixer left out", () => {
    const result = {
      fixes: [{ branch: "error-fix/facet-enum", issues: [1, 2, 99], title: "Fix facet", body: "Cause..." }],
      needs_shahar: [{ issue: 4, comment: "Budget spent" }],
    };
    const { fixes, asks, missed, errors } = validateResult(result, [1, 2, 4, 5]);
    expect(fixes).toEqual([{ branch: "error-fix/facet-enum", issues: [1, 2], title: "Fix facet", body: "Cause..." }]);
    expect(asks).toEqual([{ issue: 4, comment: "Budget spent" }]);
    expect(missed).toEqual([5]);
    expect(errors).toEqual([]);
  });

  it("rejects branch names outside error-fix/, so the default branch can never be pushed", () => {
    const result = { fixes: [{ branch: "claude/project-thread-bpamjz", issues: [1], title: "t", body: "b" }] };
    const { fixes, missed, errors } = validateResult(result, [1]);
    expect(fixes).toEqual([]);
    expect(missed).toEqual([1]);
    expect(errors[0]).toMatch(/bad branch name/);
  });

  it("treats a missing result as every issue missed", () => {
    expect(validateResult(null, [1, 2]).missed).toEqual([1, 2]);
  });
});
