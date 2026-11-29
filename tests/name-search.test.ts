import { describe, expect, it } from "vitest";
import { searchNames } from "@/lib/names/search";
import type { NameEntry } from "@/lib/types";
import { byName, names } from "./fixtures";

const found = (q: string) => searchNames(names, q).map((m) => m.entry.nameHe);

describe("searchNames", () => {
  it("finds names by their start, the most common first", () => {
    expect(found("נו")).toEqual(["נועה", "נועם", "נויה", "נוה"]);
  });

  it("ignores niqqud and final letters, so a half-typed name still matches", () => {
    expect(found("נוֹעַ")).toContain("נועם");
    expect(found("נועמ")).toEqual(["נועם"]);
  });

  it("puts an exact match first", () => {
    expect(found("נועה")[0]).toBe("נועה");
  });

  it("finds a name by another spelling and says which one matched", () => {
    const [match] = searchNames(names, "אהרן");
    expect(match.entry.nameHe).toBe("אהרון");
    expect(match.matchedAs).toBe("אהרן");
  });

  it("finds a name typed in English", () => {
    expect(found("noa")).toContain("נועה");
  });

  it("reads ' as a geresh", () => {
    const entry: NameEntry = { ...byName("נועה"), id: -1, nameHe: "ג׳וליה", variants: [], translit: ["Julia"] };
    expect(searchNames([entry], "ג'ול").map((m) => m.entry.nameHe)).toEqual(["ג׳וליה"]);
  });

  it("returns nothing for an empty query and at most the limit", () => {
    expect(found("  ")).toEqual([]);
    expect(searchNames(names, "א", 3)).toHaveLength(3);
  });
});
