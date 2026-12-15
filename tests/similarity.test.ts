import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NameEntry } from "@/lib/types";
import { comparedThemes, profileOf, profileOfText, similarity } from "@/lib/engine/similarity";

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

  it("counts תנ״כי only when it is the name's only theme", () => {
    const withThemes = (meaningCategories: NameEntry["tags"]["meaningCategories"]) => {
      const base = entry("נועה");
      return { ...base, tags: { ...base.tags, meaningCategories } };
    };
    expect(comparedThemes(withThemes(["biblical"]))).toEqual(["biblical"]);
    expect(comparedThemes(withThemes(["faith", "biblical"]))).toEqual(["faith"]);
    expect(comparedThemes(withThemes([]))).toEqual([]);
  });

  it("matches biblical names on תנ״כי only when neither has another theme", () => {
    // איתי and משה are only תנ״כי; יואב is also אמונה; נועה and שרה have other themes besides תנ״כי.
    expect(similarity(profileOf(entry("איתי")), profileOf(entry("משה")))).toBeCloseTo(0.7);
    expect(similarity(profileOf(entry("איתי")), profileOf(entry("יואב")))).toBeCloseTo(0.55);
    expect(similarity(profileOf(entry("נועה")), profileOf(entry("שרה")))).toBeCloseTo(0.5);
  });
});
