import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MEDIAN_RANK } from "@/lib/names/commonness";

/** Rank at which half of the babies of that sex in those years are covered, counting the years together. */
function medianRank(from: number, to: number, sex: "F" | "M"): number {
  const byName = readFileSync("data/cbs/babynamesIL-jewish.csv", "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((line) => line.split(","))
    .filter(([y, s]) => Number(y) >= from && Number(y) <= to && s === sex)
    .reduce((m, [, , name, n]) => m.set(name, (m.get(name) ?? 0) + Number(n)), new Map<string, number>());
  const counts = [...byName.values()].sort((a, b) => b - a);
  const half = counts.reduce((s, n) => s + n, 0) / 2;
  let sum = 0;
  return counts.findIndex((n) => (sum += n) >= half) + 1;
}

describe("median rank", () => {
  it("matches the last three CBS years together", () => {
    const years = readFileSync("data/cbs/babynamesIL-jewish.csv", "utf8").trim().split("\n").slice(1).map((l) => Number(l.split(",")[0]));
    const latest = Math.max(...years);
    expect({ girl: medianRank(latest - 2, latest, "F"), boy: medianRank(latest - 2, latest, "M") }).toEqual(MEDIAN_RANK);
  });
});
