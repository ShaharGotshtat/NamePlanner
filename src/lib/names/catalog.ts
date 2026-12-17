import type { BabySex, NameEntry, NameSex, YearStat } from "@/lib/types";
import { computeFeatures, normalizeHebrew, type NameFeatures } from "./features";

/** A name is offered for a sex when at least 10% of the babies who got it lately were of that sex. */
const MIN_SHARE_TO_OFFER = 0.1;
/** A name belongs to one sex, not unisex, when at least 75% of the babies who got it lately were of that sex. */
const MIN_SHARE_OWN = 0.75;

export function nameSex(entry: NameEntry): NameSex {
  if (entry.sexRatio >= MIN_SHARE_OWN) return "boy";
  if (entry.sexRatio <= 1 - MIN_SHARE_OWN) return "girl";
  return "unisex";
}

/** Whether the game may propose the name. Names out of the game stay in the list for search, name pages and lookups. */
export const nameInGame = (entry: NameEntry): boolean => entry.nameInGame !== false;

export function fitsBabySex(entry: NameEntry, babySex: BabySex): boolean {
  if (babySex === "boy") return entry.sexRatio >= MIN_SHARE_TO_OFFER;
  if (babySex === "girl") return entry.sexRatio <= 1 - MIN_SHARE_TO_OFFER;
  return true;
}

/**
 * What the ללא שמות יוניסקס chip removes: for a known sex, every name that is not that sex's own
 * (a boy keeps נועם, 82% boys, and loses עדי, 12% boys); for an unknown sex, the unisex names.
 */
export const isUnisexFor = (entry: NameEntry, babySex: BabySex): boolean =>
  babySex === "unknown" ? nameSex(entry) === "unisex" : nameSex(entry) !== babySex;

export type Trend = "rising" | "falling" | "steady";

export interface Popularity {
  latest: YearStat;
  trend: Trend;
}

export function popularity(entry: NameEntry): Popularity {
  const [previous, latest] = entry.stats.slice(-2);
  const change = previous ? latest.count / previous.count : 1;
  const trend: Trend = change > 1.05 ? "rising" : change < 0.95 ? "falling" : "steady";
  return { latest, trend };
}

/** Rank of a name that no baby of that sex got in a year. */
export const NOT_RANKED = 9999;

/**
 * The CBS list a name is ranked in: the baby's sex when it is known, so a girl's parents see where
 * עומר stands among girls, otherwise the name's main sex.
 */
export const rankListFor = (entry: NameEntry, babySex: BabySex = "unknown"): "boy" | "girl" =>
  babySex !== "unknown" ? babySex : entry.sexRatio >= 0.5 ? "boy" : "girl";

/** The name's place in that list in one year. Rows saved before per-sex ranks have only the main sex's. */
export function rankIn(stat: YearStat, entry: NameEntry, babySex: BabySex = "unknown"): number {
  if (stat.boyRank === undefined && stat.girlRank === undefined) return stat.rank;
  return (rankListFor(entry, babySex) === "boy" ? stat.boyRank : stat.girlRank) ?? NOT_RANKED;
}

/**
 * The rank parents see, and that commonness uses: the name's place in the list of the baby's sex
 * (see rankListFor) over the last few years together. Rows saved before recent ranks fall back to
 * the latest year.
 */
export function recentRank(entry: NameEntry, babySex: BabySex = "unknown"): number {
  if (!entry.recentRanks) return rankIn(entry.stats.at(-1)!, entry, babySex);
  return entry.recentRanks[rankListFor(entry, babySex)] ?? NOT_RANKED;
}

/** The years behind recentRank, as the model reads them ("2022-2024"). */
export const recentYears = (entry: NameEntry) =>
  entry.recentRanks ? `${entry.recentRanks.from}-${entry.recentRanks.to}` : String(entry.stats.at(-1)!.year);

export function wasInTop(entry: NameEntry, top: number, lastYears: number, babySex: BabySex = "unknown"): boolean {
  return entry.stats.slice(-lastYears).some((s) => rankIn(s, entry, babySex) <= top);
}

const featureCache = new Map<number, NameFeatures>();

export function featuresOf(entry: NameEntry): NameFeatures {
  let features = featureCache.get(entry.id);
  if (!features) {
    features = computeFeatures(entry.nameHe, entry.translit[0]);
    featureCache.set(entry.id, features);
  }
  return features;
}

/**
 * The list entry for a name a parent typed: the exact name, then another spelling of it
 * (מעין for מעיין), then the first part of a double name (מאיה for מאיה רות).
 */
export function findByName(names: NameEntry[], name: string): NameEntry | undefined {
  const lookup = (text: string) => {
    const key = normalizeHebrew(text);
    if (!key) return undefined;
    return (
      names.find((n) => normalizeHebrew(n.nameHe) === key) ??
      names.find((n) => n.variants?.some((v) => normalizeHebrew(v) === key))
    );
  };
  const first = name.trim().split(/[\s-]+/)[0];
  return lookup(name) ?? (first !== name.trim() ? lookup(first) : undefined);
}

/**
 * The meaning to show, without parts that only repeat the name ("ים: ים").
 * Returns null when nothing is left, so the card hides the meaning instead of echoing the name.
 */
export function displayMeaning(entry: Pick<NameEntry, "nameHe" | "meaningHe">): string | null {
  const name = normalizeHebrew(entry.nameHe);
  const parts = entry.meaningHe
    .split(/[,،;]/)
    .map((p) => p.trim())
    .filter((p) => p && normalizeHebrew(p) !== name);
  return parts.length ? parts.join(", ") : null;
}
