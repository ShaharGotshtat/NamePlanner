import { profileOf, similarity } from "@/lib/engine/similarity";
import type { NameEntry, NameSex } from "@/lib/types";
import { nameSex, popularity } from "./catalog";
import { commonness } from "./commonness";

/** The URL part for a name: the Hebrew name itself, with spaces as dashes (בת שבע -> בת-שבע). */
export const nameSlug = (entry: NameEntry) => entry.nameHe.trim().replace(/\s+/g, "-");

export const namePath = (entry: NameEntry) => `/names/${encodeURIComponent(nameSlug(entry))}`;

/** The entry for a URL part, whether or not the framework already decoded it. */
export function findBySlug(names: NameEntry[], slug: string): NameEntry | undefined {
  let decoded = slug;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    // Already decoded and holds a lone "%".
  }
  return names.find((n) => nameSlug(n) === decoded);
}

/** Names that feel like this one, from the same sex list, most alike first. */
export function similarNames(entry: NameEntry, names: NameEntry[], count = 6): NameEntry[] {
  // A unisex name is compared within its main sex, so נועם gets names for boys and unisex ones.
  const avoid: NameSex = entry.sexRatio >= 0.5 ? "girl" : "boy";
  const target = profileOf(entry);
  return names
    .filter((n) => n.id !== entry.id && nameSex(n) !== avoid)
    .map((n) => ({ n, score: similarity(target, profileOf(n)) }))
    .sort((a, b) => b.score - a.score || b.n.stats.at(-1)!.count - a.n.stats.at(-1)!.count)
    .slice(0, count)
    .map(({ n }) => n);
}

export const SEX_TITLES: Record<NameSex, string> = { boy: "שם לבן", girl: "שם לבת", unisex: "שם יוניסקס" };

export interface NameList {
  slug: string;
  title: string;
  description: string;
  includes: (entry: NameEntry) => boolean;
}

/** The list pages, each a search people make. Sorted by babies in the latest year. */
export const NAME_LISTS: NameList[] = [
  { slug: "boys", title: "שמות לבנים", description: "שמות לבנים מתוך נתוני הלמ״ס, עם משמעות, מקור וכמה תינוקות קיבלו כל שם.", includes: (n) => nameSex(n) === "boy" },
  { slug: "girls", title: "שמות לבנות", description: "שמות לבנות מתוך נתוני הלמ״ס, עם משמעות, מקור וכמה תינוקות קיבלו כל שם.", includes: (n) => nameSex(n) === "girl" },
  { slug: "unisex", title: "שמות יוניסקס", description: "שמות שניתנים גם לבנים וגם לבנות, לפי נתוני הלמ״ס.", includes: (n) => nameSex(n) === "unisex" },
  {
    slug: "biblical",
    title: "שמות מהתנ״ך",
    description: "שמות של דמויות מהתנ״ך שנותנים היום לתינוקות בישראל.",
    includes: (n) => n.tags.meaningCategories.includes("biblical"),
  },
  { slug: "rare", title: "שמות נדירים", description: "שמות שפחות מ-150 שמות אחרים נפוצים מהם, לפי נתוני הלמ״ס האחרונים.", includes: (n) => commonness(n) === "veryRare" },
  { slug: "rising", title: "שמות בעלייה", description: "שמות שיותר תינוקות קיבלו בשנה האחרונה מאשר בשנה שלפניה.", includes: (n) => popularity(n).trend === "rising" && n.stats.at(-1)!.count >= 20 },
];

export const listBySlug = (slug: string) => NAME_LISTS.find((l) => l.slug === slug);

export const byLatestCount = (a: NameEntry, b: NameEntry) => b.stats.at(-1)!.count - a.stats.at(-1)!.count;
