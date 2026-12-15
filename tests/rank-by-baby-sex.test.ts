import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NameEntry } from "@/lib/types";
import { NOT_RANKED, rankIn, recentRank, wasInTop } from "@/lib/names/catalog";
import { commonness } from "@/lib/names/commonness";
import { nameHistory } from "@/lib/names/history";
import { checkText } from "@/lib/engine/requirements";

const names: NameEntry[] = JSON.parse(readFileSync("data/names.json", "utf8"));
const entry = (nameHe: string) => names.find((n) => n.nameHe === nameHe)!;
const latest = (e: NameEntry) => e.stats.at(-1)!;

describe("ranks and commonness follow the baby's sex", () => {
  it("ranks a unisex name in the list of the baby's sex", () => {
    const noam = entry("נועם");
    const stat = latest(noam);
    expect(rankIn(stat, noam, "boy")).toBe(stat.boyRank);
    expect(rankIn(stat, noam, "girl")).toBe(stat.girlRank);
    expect(stat.girlRank).toBeGreaterThan(stat.boyRank!);
  });

  it("uses the name's main sex when the baby's sex is unknown", () => {
    const niv = entry("ניב");
    expect(niv.sexRatio).toBeLessThan(0.5);
    expect(rankIn(latest(niv), niv)).toBe(latest(niv).girlRank);
  });

  it("can make a name common for one sex and rare for the other", () => {
    const noam = entry("נועם");
    expect(commonness(noam, "boy")).toBe("common");
    expect(commonness(noam, "girl")).not.toBe("common");
    const popularity = { id: "t", label: "נפוץ", kind: "want", facet: "popularity", values: ["common"] } as const;
    expect(checkText({ ...popularity, values: ["common"] }, noam, noam.nameHe, "boy").fit).toBe("met");
    expect(checkText({ ...popularity, values: ["common"] }, noam, noam.nameHe, "girl").fit).toBe("not_met");
    expect(wasInTop(noam, 20, 2, "boy")).toBe(true);
    expect(wasInTop(noam, 20, 2, "girl")).toBe(false);
  });

  it("names the list on the card", () => {
    const noam = entry("נועם");
    expect(nameHistory(noam, "girl")).toMatchObject({ rank: noam.recentRanks!.girl, rankList: "בבנות", ranked: true });
    expect(nameHistory(noam, "boy")).toMatchObject({ rank: noam.recentRanks!.boy, rankList: "בבנים" });
  });

  it("has no place in a list no baby of that sex got it in", () => {
    const girlsOnly = names.find((n) => latest(n).count > 0 && latest(n).boys === 0)!;
    expect(rankIn(latest(girlsOnly), girlsOnly, "boy")).toBe(NOT_RANKED);
    const noRecentBoys = names.find((n) => n.recentRanks!.girl && !n.recentRanks!.boy)!;
    expect(recentRank(noRecentBoys, "boy")).toBe(NOT_RANKED);
    expect(nameHistory(noRecentBoys, "boy").ranked).toBe(false);
    expect(commonness(noRecentBoys, "boy")).toBe("veryRare");
  });

  it("counts the babies of the baby's sex in the same years as the rank", () => {
    const noam = entry("נועם");
    const years = noam.stats.filter((s) => s.year >= 2022);
    const boys = years.reduce((sum, s) => sum + s.boys!, 0);
    const girls = years.reduce((sum, s) => sum + s.count, 0) - boys;
    expect(nameHistory(noam, "girl").recent).toEqual({ count: girls, label: "בנות בשנים האחרונות" });
    expect(nameHistory(noam, "boy").recent).toEqual({ count: boys, label: "בנים בשנים האחרונות" });
    expect(nameHistory(noam).recent).toBeNull();
  });

  it("ranks over the last three years together", () => {
    const noam = entry("נועם");
    expect(noam.recentRanks).toMatchObject({ from: 2022, to: 2024 });
    expect(recentRank(noam, "boy")).toBe(noam.recentRanks!.boy);
    const old = { ...noam, recentRanks: undefined };
    expect(recentRank(old, "girl")).toBe(latest(noam).girlRank);
  });

  it("keeps the main-sex rank for rows saved before per-sex ranks", () => {
    const noam = entry("נועם");
    const old = { ...noam, recentRanks: undefined, stats: noam.stats.map(({ boyRank: _b, girlRank: _g, ...s }) => s) };
    expect(rankIn(latest(old), old, "girl")).toBe(latest(noam).rank);
  });
});
