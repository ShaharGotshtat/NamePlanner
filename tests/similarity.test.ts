import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NameEntry } from "@/lib/types";
import { profileOf, profileOfText, similarity } from "@/lib/engine/similarity";

const names: NameEntry[] = JSON.parse(readFileSync("data/names.json", "utf8"));
const entry = (nameHe: string) => names.find((n) => n.nameHe === nameHe)!;

describe("closeness score", () => {
  it("does not compare the last letter", () => {
    expect(similarity(profileOfText("גלי"), profileOfText("גלה"))).toBe(1);
  });

  it("counts a shared theme twice", () => {
    const base = entry("נועה");
    const withTheme = { ...base, id: -1 };
    const withoutTheme = { ...base, id: -2, tags: { ...base.tags, meaningCategories: [] } };
    // Every item matches except the theme: 8 of 10 weight points.
    expect(similarity(profileOf(base), profileOf(withoutTheme))).toBeCloseTo(8 / 10);
    expect(similarity(profileOf(base), profileOf(withTheme))).toBe(1);
  });
});
