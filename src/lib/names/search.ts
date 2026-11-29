import type { NameEntry } from "@/lib/types";
import { normalizeHebrew } from "./features";

export const SEARCH_LIMIT = 8;

/** Geresh and gershayim typed as ' and " on most keyboards, so ג'וליה finds ג׳וליה. */
const searchKey = (text: string) => normalizeHebrew(text).replace(/['`’]/g, "׳").replace(/"/g, "״").toLowerCase();

export interface NameMatch {
  entry: NameEntry;
  /** The spelling that matched when it is not the name itself: another Hebrew spelling or the English one. */
  matchedAs: string | null;
}

/**
 * Names that start with what the parent typed, with or without niqqud and final letters:
 * the name itself first, then other spellings (מעין finds מעיין) and the English spelling.
 * Within each group the most common names come first.
 */
export function searchNames(names: NameEntry[], query: string, limit = SEARCH_LIMIT): NameMatch[] {
  const q = searchKey(query);
  if (!q) return [];
  const scored: { match: NameMatch; rank: number; count: number }[] = [];
  for (const entry of names) {
    const own = searchKey(entry.nameHe);
    let rank = own === q ? 0 : own.startsWith(q) ? 1 : -1;
    let matchedAs: string | null = null;
    if (rank < 0) {
      const other =
        entry.variants?.find((v) => searchKey(v).startsWith(q)) ?? entry.translit.find((t) => searchKey(t).startsWith(q));
      if (!other) continue;
      rank = searchKey(other) === q ? 2 : 3;
      matchedAs = other;
    }
    scored.push({ match: { entry, matchedAs }, rank, count: entry.stats.at(-1)?.count ?? 0 });
  }
  return scored
    .sort((a, b) => a.rank - b.rank || b.count - a.count)
    .slice(0, limit)
    .map((s) => s.match);
}
