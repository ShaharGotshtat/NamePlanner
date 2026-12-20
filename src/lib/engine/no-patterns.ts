import type { NameEntry } from "@/lib/types";
import { featuresOf } from "@/lib/names/catalog";
import { hasHebrewSource } from "./requirements";

/**
 * What the No votes teach (Shahar, 2026-12-20). A trait counts only when the parent turns down names that have it
 * and keeps names that don't: a round where every name got a No says "none of these", not which trait.
 * Simulated on 400 parents per case (project files no-patterns/narrow-rule-sim.ts): a parent who says No at random to 70-100% of names
 * gets a pattern in 0-8% of searches (16% at 50%), and a real dislike of old-fashioned, modern or long names is caught in
 * 26-98% of searches after 2-3 rounds. To be checked against the no_vote reasons once there is enough data.
 */
export type PatternTrait = "era" | "length" | "source";

export interface NoPattern {
  trait: PatternTrait;
  value: string;
  /** Hebrew, for the model prompt and logs. */
  label: string;
  count: number;
}

interface TraitDef {
  trait: PatternTrait;
  value: string;
  label: string;
  has: (e: NameEntry) => boolean;
}

/**
 * Only traits that say something about taste. Era comes from CBS data (1-5, see name-style.tsv); names without
 * style scores have no era. Short names (1 syllable) are left out: so few are shown that the rule never has enough votes.
 */
const TRAITS: TraitDef[] = [
  { trait: "era", value: "old", label: "שם מיושן", has: (e) => !!e.styleAxes && e.styleAxes.era <= 2 },
  { trait: "era", value: "modern", label: "שם מודרני", has: (e) => !!e.styleAxes && e.styleAxes.era >= 4 },
  { trait: "length", value: "long", label: "שם ארוך (3 הברות ומעלה)", has: (e) => featuresOf(e).syllables >= 3 },
];

/** No votes on names with the trait needed before it counts. */
export const MIN_NO_VOTES = 3;
/** Share of the names shown with the trait that got a No. */
const MIN_NO_RATE = 0.75;
/** Names without the trait marked Interesting or Not sure: what shows the parent is choosing, not rejecting everything. */
const MIN_KEPT_WITHOUT = 2;
/** How much higher the No rate must be with the trait than without it. Below this, random Nos made patterns. */
const MIN_GAP = 0.45;

export interface Vote {
  entry: NameEntry;
  verdict: "no" | "interesting" | "unsure";
}

export function findNoPatterns(votes: Vote[]): NoPattern[] {
  const foreign = foreignPattern(votes);
  return [...(foreign ? [foreign] : []), ...contrastTraits(votes)];
}

function contrastTraits(votes: Vote[]): NoPattern[] {
  const noRate = (list: Vote[]) => (list.length ? list.filter((v) => v.verdict === "no").length / list.length : 0);
  return TRAITS.flatMap(({ trait, value, label, has }): NoPattern[] => {
    const withTrait = votes.filter((v) => has(v.entry));
    const without = votes.filter((v) => !has(v.entry));
    const count = withTrait.filter((v) => v.verdict === "no").length;
    const kept = without.filter((v) => v.verdict !== "no").length;
    const ok =
      count >= MIN_NO_VOTES && noRate(withTrait) >= MIN_NO_RATE && kept >= MIN_KEPT_WITHOUT && noRate(withTrait) - noRate(without) >= MIN_GAP;
    return ok ? [{ trait, value, label, count }] : [];
  });
}

/** No votes on foreign names after which foreign names all but leave the rounds (Shahar, 2026-12-17). */
export const FOREIGN_NO_VOTES = 4;

/**
 * Foreign origins are split (english, latin, greek, other...), so Nos on לורן, אנסטסיה and מילנה share no
 * single origin. They count as one trait, "שם לועזי": from 4 Nos on foreign names, whatever the other votes,
 * unless a foreign name was marked Interesting. There is no Hebrew side to this rule.
 */
function foreignPattern(votes: Vote[]): NoPattern | null {
  const foreign = votes.filter((v) => !hasHebrewSource(v.entry));
  if (foreign.some((v) => v.verdict === "interesting")) return null;
  const count = foreign.filter((v) => v.verdict === "no").length;
  return count >= FOREIGN_NO_VOTES ? { trait: "source", value: "foreign", label: "שם לועזי", count } : null;
}

export function matchesPattern(entry: NameEntry, pattern: NoPattern): boolean {
  if (pattern.trait === "source") return !hasHebrewSource(entry);
  return !!TRAITS.find((t) => t.trait === pattern.trait && t.value === pattern.value)?.has(entry);
}
