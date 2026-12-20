import type { BabySex, NameEntry } from "@/lib/types";
import { featuresOf } from "@/lib/names/catalog";
import { commonness, COMMONNESS_LABELS, type Commonness } from "@/lib/names/commonness";
import { hasHebrewSource } from "./requirements";

/** Below this many No votes there is too little to tell a pattern from chance. */
export const MIN_NO_VOTES = 3;
/** Share of the No names that must have the trait: 3 of 3, 3 of 4, 4 of 5. */
const MIN_SHARE = 0.75;

export type PatternTrait = "ending" | "syllables" | "length" | "origin" | "source" | "style" | "theme" | "popularity";

export interface NoPattern {
  trait: PatternTrait;
  value: string;
  /** Hebrew, for the model prompt and logs. */
  label: string;
  count: number;
}

const lengthBand = (letters: number) => (letters <= 3 ? "short" : letters >= 5 ? "long" : "medium");

const LABELS: Record<PatternTrait, (value: string) => string> = {
  ending: (v) => `מסתיים ב-${v}`,
  syllables: (v) => `${v} הברות`,
  length: (v) => ({ short: "שם קצר", medium: "שם באורך בינוני", long: "שם ארוך" })[v] ?? v,
  origin: (v) => `מקור: ${v}`,
  source: () => "שם לועזי",
  style: (v) => `סגנון: ${v}`,
  theme: (v) => `נושא: ${v}`,
  popularity: (v) => (v in COMMONNESS_LABELS ? `שם ${COMMONNESS_LABELS[v as Commonness]}` : v),
};

/** Every trait value a name has. A name can have several themes. */
function traitsOf(entry: NameEntry, babySex: BabySex): [PatternTrait, string][] {
  const f = featuresOf(entry);
  return [
    ["ending", f.ending],
    // Most names shown have 2 syllables, and round 1 starts from common names, so a run of Nos on them is
    // chance, not a wish (Shahar, 2026-12-17). Popularity wishes come from the round's "נפוצים מדי" chip.
    ...(f.syllables === 2 ? [] : [["syllables", String(f.syllables)] as [PatternTrait, string]]),
    ["length", lengthBand(f.letters)],
    // Hebrew and Aramaic origins never make a pattern (Shahar, 2026-12-17): most names shown are Hebrew,
    // so a run of Hebrew Nos is chance, not a wish.
    ...(hasHebrewSource(entry) ? [] : [["origin", entry.origin] as [PatternTrait, string]]),
    ...(hasHebrewSource(entry) ? [] : [["source", "foreign"] as [PatternTrait, string]]),
    ["style", entry.tags.style],
    ...(commonness(entry, babySex) === "common" ? [] : [["popularity", commonness(entry, babySex)] as [PatternTrait, string]]),
    ...entry.tags.meaningCategories.map((c): [PatternTrait, string] => ["theme", c]),
  ];
}

const key = (trait: PatternTrait, value: string) => `${trait}:${value}`;

/**
 * Traits that most No names share and no Interesting name has.
 * A trait an Interesting name also has is not what the parent is rejecting.
 */
export function findNoPatterns(noNames: NameEntry[], interestingNames: NameEntry[], babySex: BabySex = "unknown"): NoPattern[] {
  const foreign = foreignPattern(noNames, interestingNames);
  return [...(foreign ? [foreign] : []), ...sharedTraits(noNames, interestingNames, babySex)];
}

/** No votes on foreign names after which foreign names all but leave the rounds (Shahar, 2026-12-17). */
export const FOREIGN_NO_VOTES = 4;

/**
 * Foreign origins are split (english, latin, greek, other...), so Nos on לורן, אנסטסיה and מילנה share no
 * single origin. They count as one trait, "שם לועזי": from 4 Nos on foreign names, whatever the other votes,
 * unless a foreign name was marked Interesting. There is no Hebrew side to this rule.
 */
function foreignPattern(noNames: NameEntry[], interestingNames: NameEntry[]): NoPattern | null {
  if (interestingNames.some((e) => !hasHebrewSource(e))) return null;
  const count = noNames.filter((e) => !hasHebrewSource(e)).length;
  return count >= FOREIGN_NO_VOTES ? { trait: "source", value: "foreign", label: LABELS.source("foreign"), count } : null;
}

function sharedTraits(noNames: NameEntry[], interestingNames: NameEntry[], babySex: BabySex): NoPattern[] {
  if (noNames.length < MIN_NO_VOTES) return [];
  const liked = new Set(interestingNames.flatMap((e) => traitsOf(e, babySex).map(([t, v]) => key(t, v))));
  const counts = new Map<string, { trait: PatternTrait; value: string; count: number }>();
  for (const entry of noNames) {
    for (const [trait, value] of new Map(traitsOf(entry, babySex).map(([t, v]) => [key(t, v), [t, v] as const])).values()) {
      const k = key(trait, value);
      const current = counts.get(k) ?? { trait, value, count: 0 };
      counts.set(k, { ...current, count: current.count + 1 });
    }
  }
  const needed = Math.max(MIN_NO_VOTES, Math.ceil(noNames.length * MIN_SHARE));
  return [...counts.entries()]
    .filter(([k, c]) => c.trait !== "source" && c.value && c.count >= needed && !liked.has(k))
    .map(([, c]) => ({ ...c, label: LABELS[c.trait](c.value) }))
    .sort((a, b) => b.count - a.count);
}

export const matchesPattern = (entry: NameEntry, pattern: NoPattern, babySex: BabySex = "unknown") =>
  traitsOf(entry, babySex).some(([t, v]) => t === pattern.trait && v === pattern.value);
