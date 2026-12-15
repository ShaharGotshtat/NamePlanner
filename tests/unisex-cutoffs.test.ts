import { describe, expect, it } from "vitest";
import { rankCandidates } from "@/lib/engine/round";
import { fitsBabySex, isUnisexFor, nameSex } from "@/lib/names/catalog";
import type { NameEntry } from "@/lib/types";
import { names, request } from "./fixtures";

/** A copy of a sample name with the boys' share set, so each case sits on a known side of a cutoff. */
const withBoys = (sexRatio: number, i = 0): NameEntry => ({ ...names[i], id: names[i].id * 1000 + Math.round(sexRatio * 100), sexRatio });

describe("unisex cutoffs: offered from 10% of the baby's sex, unisex below 75%", () => {
  it("offers a name to a sex from 10% of its babies", () => {
    expect(fitsBabySex(withBoys(0.1), "boy")).toBe(true);
    expect(fitsBabySex(withBoys(0.09), "boy")).toBe(false);
    expect(fitsBabySex(withBoys(0.9), "girl")).toBe(true);
    expect(fitsBabySex(withBoys(0.91), "girl")).toBe(false);
  });

  it("calls a name unisex between 25% and 75% boys", () => {
    expect(nameSex(withBoys(0.82))).toBe("boy"); // נועם
    expect(nameSex(withBoys(0.75))).toBe("boy");
    expect(nameSex(withBoys(0.71))).toBe("unisex"); // אורי
    expect(nameSex(withBoys(0.21))).toBe("girl"); // הדר
    expect(nameSex(withBoys(0.26))).toBe("unisex");
  });

  it("the chip keeps only names of the baby's own sex", () => {
    // A boy keeps נועם (82% boys) and loses עדי (12% boys), which is offered to boys but is a girl's name.
    expect(isUnisexFor(withBoys(0.82), "boy")).toBe(false);
    expect(isUnisexFor(withBoys(0.12), "boy")).toBe(true);
    expect(isUnisexFor(withBoys(0.71), "boy")).toBe(true);
    // A girl keeps הדר (79% girls) and loses דניאל (15% girls).
    expect(isUnisexFor(withBoys(0.21), "girl")).toBe(false);
    expect(isUnisexFor(withBoys(0.85), "girl")).toBe(true);
    // Unknown sex: only the names in the middle go.
    expect(isUnisexFor(withBoys(0.12), "unknown")).toBe(false);
    expect(isUnisexFor(withBoys(0.5), "unknown")).toBe(true);
  });

  it("applies to rounds", () => {
    const pool = [withBoys(0.82, 0), withBoys(0.12, 1), withBoys(0.05, 2), withBoys(0.5, 3)];
    const ids = (babySex: "boy" | "girl", noUnisex: boolean) =>
      rankCandidates(pool, request({ babySex, chips: noUnisex ? { noUnisex: "must" } : {} })).map((c) => c.entry.sexRatio).sort();
    expect(ids("boy", false)).toEqual([0.12, 0.5, 0.82]);
    expect(ids("boy", true)).toEqual([0.82]);
    expect(ids("girl", false)).toEqual([0.05, 0.12, 0.5, 0.82]);
    expect(ids("girl", true)).toEqual([0.05, 0.12]);
  });
});
