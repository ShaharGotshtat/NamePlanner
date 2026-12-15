import type { BabySex, NameEntry, StyleAxes } from "@/lib/types";
import { featuresOf } from "@/lib/names/catalog";
import { commonness } from "@/lib/names/commonness";
import { computeFeatures, type NameFeatures } from "@/lib/names/features";

/** What we know about a name for comparing styles. Names outside the database only have features. */
export interface NameProfile {
  name: string;
  features: NameFeatures;
  entry?: NameEntry;
}

export const profileOf = (entry: NameEntry): NameProfile => ({ name: entry.nameHe, features: featuresOf(entry), entry });
export const profileOfText = (name: string): NameProfile => ({ name, features: computeFeatures(name) });


/** Two 1-5 scores: 1 when equal, 0.5 when one step apart, 0 when further apart. */
const closeness = (a: number, b: number) => Math.max(0, 1 - Math.abs(a - b) / 2);

const STYLE_AXES: (keyof StyleAxes)[] = ["era", "reach", "religious"];

/** Shared themes count twice as much as any other item. */
const THEME_WEIGHT = 2;

/**
 * The themes compared for closeness. תנ״כי counts only when it is the name's only theme: many names
 * are biblical, so the tag says little about style next to a name's other themes.
 */
export function comparedThemes(entry: NameEntry): string[] {
  const themes = entry.tags.meaningCategories;
  return themes.length === 1 ? [...themes] : themes.filter((t) => t !== "biblical");
}

/**
 * 0 to 1: how alike two names are by length, sound, origin, meaning, popularity and style: a weighted
 * average of items that each score 0 to 1. Every item weighs 1 except shared themes, which weigh 2.
 * When both names have style scores, their three axes replace the coarse style tag.
 * The last letter is not compared: a shared ending says little about how alike two names feel.
 */
export function similarity(a: NameProfile, b: NameProfile, babySex: BabySex = "unknown"): number {
  const items: [score: number, weight: number][] = [
    [Math.abs(a.features.letters - b.features.letters) <= 1 ? 1 : 0, 1],
    [a.features.syllables === b.features.syllables ? 1 : 0, 1],
    [closeness(a.features.sound, b.features.sound), 1],
  ];
  if (a.entry && b.entry) {
    const themesB = comparedThemes(b.entry);
    const sharedMeaning = comparedThemes(a.entry).some((c) => themesB.includes(c));
    items.push(
      [a.entry.origin === b.entry.origin ? 1 : 0, 1],
      [sharedMeaning ? 1 : 0, THEME_WEIGHT],
      [commonness(a.entry, babySex) === commonness(b.entry, babySex) ? 1 : 0, 1],
    );
    const axesA = a.entry.styleAxes;
    const axesB = b.entry.styleAxes;
    if (axesA && axesB) items.push(...STYLE_AXES.map((axis): [number, number] => [closeness(axesA[axis], axesB[axis]), 1]));
    else items.push([a.entry.tags.style === b.entry.tags.style ? 1 : 0, 1]);
  }
  const total = items.reduce((sum, [, w]) => sum + w, 0);
  return items.reduce((sum, [s, w]) => sum + s * w, 0) / total;
}

export function closest(target: NameProfile, others: NameProfile[], babySex: BabySex = "unknown"): { profile: NameProfile; score: number } | null {
  let best: { profile: NameProfile; score: number } | null = null;
  for (const other of others) {
    const score = similarity(target, other, babySex);
    if (!best || score > best.score) best = { profile: other, score };
  }
  return best;
}
