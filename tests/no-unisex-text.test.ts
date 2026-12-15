import { describe, expect, it, vi } from "vitest";
import { rankCandidates } from "@/lib/engine/round";
import { evaluate, matchContext, wantsNoUnisex } from "@/lib/engine/requirements";
import { nameSex } from "@/lib/names/catalog";
import type { ParsedProfile, TextRequirement } from "@/lib/types";
import { names, request } from "./fixtures";

vi.mock("@/lib/server/llm", () => ({ MODELS: { parse: "m", pick: "m" }, structuredCall: vi.fn() }));
const { structuredCall } = await import("@/lib/server/llm");
const { parsePreferences } = await import("@/lib/server/ai");

const typed = (level: "must" | "want" = "must"): ParsedProfile => ({
  summary: "הבנו",
  requirements: [{ id: "t", label: "שמות יוניסקס", kind: "avoid", facet: "sex", values: ["unisex"], level } as TextRequirement],
});

describe("a typed no-unisex wish works like the chip", () => {
  it("drops every unisex name, for any baby sex", () => {
    expect(names.some((n) => nameSex(n) === "unisex")).toBe(true);
    for (const babySex of ["girl", "boy", "unknown"] as const) {
      const out = rankCandidates(names, request({ babySex, profile: typed() }));
      expect(out.length).toBeGreaterThan(0);
      for (const c of out) expect(nameSex(c.entry)).not.toBe("unisex");
      const chip = rankCandidates(names, request({ babySex, chips: { noUnisex: "must" } }));
      expect(out.map((c) => c.entry.id)).toEqual(chip.map((c) => c.entry.id));
    }
  });

  it("adds no line to the card", () => {
    const req = request({ profile: typed() });
    for (const n of names) expect(evaluate(n, req, matchContext(req, names)).lines).toEqual([]);
  });

  it("counts as the chip for the round model", () => {
    expect(wantsNoUnisex(request({ profile: typed() }))).toBe(true);
    expect(wantsNoUnisex(request({ chips: { noUnisex: "must" } }))).toBe(true);
    expect(wantsNoUnisex(request({}))).toBe(false);
  });

  it("is parsed as a must, and a wish for unisex names is dropped", async () => {
    vi.mocked(structuredCall).mockResolvedValueOnce({
      flagged: false,
      summary: "הבנו",
      notesSummary: "",
      requirements: [
        { label: "שמות יוניסקס", kind: "avoid", facet: "sex", values: ["unisex"], level: "want", fromNotes: [] },
        { label: "שמות יוניסקס", kind: "want", facet: "sex", values: ["unisex"], level: "must", fromNotes: [] },
      ],
    });
    const result = await parsePreferences({ texts: ["אשמח בלי שמות יוניסקס"], namesWeLike: [], family: [] });
    expect(result).toMatchObject({
      flagged: false,
      profile: { requirements: [{ kind: "avoid", facet: "sex", values: ["unisex"], level: "must" }] },
    });
  });
});
