import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { FamilyName, NameEntry, RoundRequest } from "@/lib/types";
import { rankCandidates } from "@/lib/engine/round";
import { genderCounterparts } from "@/lib/names/gender-pairs";
import { request } from "./fixtures";

const names: NameEntry[] = JSON.parse(readFileSync("data/names.json", "utf8"));
const offered = (req: RoundRequest) => rankCandidates(names, req).map((c) => c.entry.nameHe);
const withFamily = (babySex: RoundRequest["babySex"], family: FamilyName[]) => offered(request({ babySex, family }));
const sibling = (name: string): FamilyName => ({ name, relation: "sibling" });

describe("the other-sex form of a sibling's or parent's name", () => {
  it("is never offered for a sibling, in either direction", () => {
    expect(withFamily("girl", [sibling("דניאל")])).not.toContain("דניאלה");
    expect(withFamily("girl", [sibling("גבריאל")])).not.toContain("גבריאלה");
    expect(withFamily("girl", [sibling("נועם")])).not.toContain("נעמה");
    expect(withFamily("girl", [sibling("אלון")])).not.toContain("אלונה");
    expect(withFamily("boy", [sibling("דניאלה")])).not.toContain("דניאל");
    expect(withFamily("boy", [sibling("יהודית")])).not.toContain("יהודה");
    expect(withFamily("boy", [sibling("נעמה")])).not.toContain("נועם");
  });

  it("is never offered for a parent", () => {
    expect(withFamily("girl", [{ name: "מיכאל", relation: "parent" }])).not.toContain("מיכאלה");
  });

  it("works when the baby's sex is unknown and the name is typed with niqqud", () => {
    expect(withFamily("unknown", [sibling("דָּנִיֵּאל")])).not.toContain("דניאלה");
  });

  it("is still offered for a grandparent or cousin, since naming after them is common", () => {
    expect(withFamily("girl", [{ name: "דניאל", relation: "grandparent" }])).toContain("דניאלה");
  });

  it("leaves names that only look alike", () => {
    expect(withFamily("girl", [sibling("חן")])).toContain("חנה");
    expect(withFamily("girl", [sibling("דין")])).toContain("דינה");
  });

  it("pairs every name ending in אל with its אלה form", () => {
    expect(genderCounterparts("נתנאל")).toContain("נתנאלה");
    expect(genderCounterparts("ליאלה")).toContain("ליאל");
    expect(genderCounterparts("אל")).toEqual([]);
  });
});
