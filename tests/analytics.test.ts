import { describe, expect, it } from "vitest";
import { eventRequestSchema, type StoredEvent } from "@/lib/analytics/events";
import { dashboardStats, spread } from "@/lib/analytics/stats";
import { noVoteCounts, noVotes } from "@/lib/client/use-analytics";
import { cleanReason } from "@/lib/analytics/clean-reason";
import type { Suggestion } from "@/lib/types";

const RUN_A = "00000000-0000-4000-8000-00000000000a";
const RUN_B = "00000000-0000-4000-8000-00000000000b";
const DAY_A = "00000000-0000-4000-8000-0000000000da";
let minute = 0;
const ev = (run: string, name: StoredEvent["name"], props: Record<string, unknown> = {}): StoredEvent => ({
  at: new Date(Date.UTC(2026, 10, 18, 10, minute++)),
  daily: DAY_A,
  run,
  name,
  props,
});

describe("spread", () => {
  it("gives mean, median and population standard deviation", () => {
    expect(spread([2, 4, 4, 4, 5, 5, 7, 9])).toEqual({ mean: 5, median: 4.5, stdDev: 2 });
    expect(spread([])).toBeNull();
  });
});

describe("dashboardStats", () => {
  it("counts finished runs from each run's last summary only", () => {
    minute = 0;
    const events = [
      ev(RUN_A, "visit", { mobile: true }),
      ev(RUN_A, "screen", { step: "family" }),
      ev(RUN_A, "finished", { pass: 1, interesting: 1, unsure: 3, no: 0, taken: 0 }),
      ev(RUN_A, "go_again", { pass: 1 }),
      ev(RUN_A, "finished", { pass: 2, interesting: 3, unsure: 3, no: 2, taken: 0 }),
      ev(RUN_A, "share", { channel: "whatsapp" }),
      ev(RUN_B, "visit", { mobile: false }),
      ev(RUN_B, "round_served", { llm: false }),
      ev(RUN_B, "screen", { step: "family" }),
      ev(RUN_B, "finished", { pass: 1, interesting: 1, unsure: 1, no: 5, taken: 1 }),
    ];
    const s = dashboardStats(events, [{ date: "2026-11-18", usd: 4 }], 3);
    expect(s.visits).toBe(2);
    expect(s.userDays).toBe(1);
    expect(s.roundsFallback).toBe(1);
    expect(s.runs).toBe(2);
    expect(s.finishedRuns).toBe(2);
    expect(s.interesting).toEqual({ mean: 2, median: 2, stdDev: 1 });
    expect(s.unsure?.mean).toBe(2);
    expect(s.sharedRuns).toBe(1);
    expect(s.shareChannels.whatsapp).toBe(1);
    expect(s.goAgainRuns).toBe(1);
    expect(s.budgetDaysHit).toBe(1);
  });
});

describe("No vote explanations", () => {
  const suggestion = (id: number, nameHe: string) => ({ name: { id, nameHe } }) as unknown as Suggestion;
  const round = [suggestion(1, "נועה"), suggestion(2, "תמר"), suggestion(3, "שירה"), suggestion(4, "יעל"), suggestion(5, "מאיה")];

  it("counts a round's No votes by how they were explained", () => {
    const counts = noVoteCounts(round, {
      1: { nameId: 1, verdict: "no", note: "מיושן מדי" },
      2: { nameId: 2, verdict: "no", note: "יש תמר שאני שונא.ת" },
      3: { nameId: 3, verdict: "no", note: "מזכיר לי מישהי" },
      4: { nameId: 4, verdict: "no" },
      5: { nameId: 5, verdict: "interesting", note: "יפה" },
    });
    expect(counts).toEqual({ no: 4, noChip: 1, noTyped: 1, noPersonal: 1 });
  });

  it("sums rounds that carry the counts and skips rounds from older devices", () => {
    minute = 0;
    const s = dashboardStats(
      [
        ev(RUN_A, "round_done", { pass: 1, round: 1 }),
        ev(RUN_A, "round_done", { pass: 1, round: 2, no: 4, noChip: 1, noTyped: 1, noPersonal: 0, roundNote: true }),
        ev(RUN_B, "round_done", { pass: 1, round: 1, no: 6, noChip: 2, noTyped: 0, noPersonal: 1, roundNote: false }),
      ],
      [],
      3,
    );
    expect(s.noVotes).toEqual({ rounds: 2, roundsWithNote: 1, no: 10, chip: 3, typed: 1, personal: 1 });
  });

  it("accepts the counts in a round event, and still accepts one without them", () => {
    const base = { daily: DAY_A, run: RUN_A };
    expect(eventRequestSchema.safeParse({ ...base, event: { name: "round_done", props: { pass: 1, round: 1 } } }).success).toBe(true);
    const full = { pass: 1, round: 1, no: 3, noChip: 1, noTyped: 1, noPersonal: 0, roundNote: true };
    expect(eventRequestSchema.safeParse({ ...base, event: { name: "round_done", props: full } }).success).toBe(true);
  });
});

describe("No vote reasons", () => {
  const suggestion = (id: number, nameHe: string) => ({ name: { id, nameHe } }) as unknown as Suggestion;

  it("keeps each No with its reason, and the family's names out of typed text", () => {
    const votes = noVotes(
      [suggestion(1, "נועה"), suggestion(2, "תמר"), suggestion(3, "שירה"), suggestion(4, "יעל")],
      {
        1: { nameId: 1, verdict: "no", note: "מיושן מדי" },
        2: { nameId: 2, verdict: "no", note: "יש תמר שאני שונא.ת" },
        3: { nameId: 3, verdict: "no", note: "דומה מדי לאורית, ושירה לא מתאים ללוי" },
        4: { nameId: 4, verdict: "no" },
      },
      ["אורית", "לוי"],
    );
    expect(votes).toEqual([
      { nameId: 1, nameHe: "נועה", reasonKind: "chip", reason: "מיושן מדי" },
      { nameId: 2, nameHe: "תמר", reasonKind: "personal", reason: null },
      { nameId: 3, nameHe: "שירה", reasonKind: "typed", reason: "דומה מדי [שם], ושירה לא מתאים [שם]" },
      { nameId: 4, nameHe: "יעל", reasonKind: "none", reason: null },
    ]);
  });

  it("cleans names, emails, links and numbers, but keeps the rejected name and everyday words", () => {
    const names = ["דנה", "יוסי", "ליאור"];
    expect(cleanReason("מזכיר לי את דנה מהעבודה", names)).toBe("מזכיר לי את [שם] מהעבודה");
    expect(cleanReason("יש לנו כבר ליאור, וגם ליוסי", names)).toBe("יש לנו כבר [שם], וגם [שם]");
    expect(cleanReason("טלפון 054-1234567 או a@b.co או www.x.com", names)).toBe("טלפון [מספר] או [מייל] או [קישור]");
    expect(cleanReason("דנה זה פשוט לא אנחנו", names, ["דנה"])).toBe("דנה זה פשוט לא אנחנו");
    expect(cleanReason("לא אוהבים את הצליל", names)).toBe("לא אוהבים את הצליל");
  });

  it("accepts a No vote event with its reason", () => {
    const props = { pass: 1, round: 2, nameId: 7, nameHe: "שירה", reasonKind: "typed", reason: "קשה לאיות" };
    expect(eventRequestSchema.safeParse({ daily: DAY_A, run: RUN_A, event: { name: "no_vote", props } }).success).toBe(true);
    const bad = { ...props, reasonKind: "other" };
    expect(eventRequestSchema.safeParse({ daily: DAY_A, run: RUN_A, event: { name: "no_vote", props: bad } }).success).toBe(false);
  });
});

describe("event request", () => {
  it("accepts only known events with their own fields", () => {
    const ok = { daily: DAY_A, run: RUN_A, event: { name: "share", props: { channel: "copy" } } };
    expect(eventRequestSchema.safeParse(ok).success).toBe(true);
    expect(eventRequestSchema.safeParse({ ...ok, event: { name: "share", props: { channel: "email" } } }).success).toBe(false);
    expect(eventRequestSchema.safeParse({ ...ok, event: { name: "names", props: { list: ["נועה"] } } }).success).toBe(false);
  });
});
