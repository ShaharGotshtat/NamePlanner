import type { BabySex, NameEntry } from "@/lib/types";
import { rankListFor, recentRank } from "./catalog";

/**
 * The one definition of how common a name is, used everywhere: popularity wishes,
 * No-vote patterns, similarity and the facts given to the model.
 *
 * The median rank over the last three CBS years together (2022-2024), the same years as recentRank:
 * half of the babies of that sex got a name ranked at or above it. Common is at or above the median, rare is below it. tests/popularity.test.ts checks
 * these against data/cbs, so update them when the data gets a new year.
 */
export const MEDIAN_RANK = { girl: 47, boy: 39 } as const;
/** "Very rare" or "special" names: below this rank. */
export const VERY_RARE_RANK = 150;

export type Commonness = "common" | "rare" | "veryRare";

/** Hebrew wording for each level, for No-pattern labels. The card shows only numbers, not a level. */
export const COMMONNESS_LABELS: Record<Commonness, string> = {
  common: "נפוץ",
  rare: "פחות נפוץ",
  veryRare: "נדיר",
};

/**
 * A name is ranked in the list of the baby's sex, or of its main sex when the baby's sex is unknown
 * (see rankListFor), and compared with that list's median.
 */
export const medianRankFor = (entry: NameEntry, babySex: BabySex = "unknown") => MEDIAN_RANK[rankListFor(entry, babySex)];

export function commonness(entry: NameEntry, babySex: BabySex = "unknown"): Commonness {
  const rank = recentRank(entry, babySex);
  if (rank <= medianRankFor(entry, babySex)) return "common";
  return rank > VERY_RARE_RANK ? "veryRare" : "rare";
}
