import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { readStyles } from "./styles";
import { linkCode } from "../src/lib/links";
import { averageBirthYear, eraOfYear } from "../src/lib/names/era";
import type { MeaningCategory, NameEntry, Origin, Style, YearStat } from "../src/lib/types";

const FROM_YEAR = 2000;
/** The game proposes only names given to at least NAMES_IN_GAME_MIN_BABIES_COUNT babies in the last NAMES_IN_GAME_LOOKBACK_YEARS CBS years. */
const NAMES_IN_GAME_MIN_BABIES_COUNT = 20;
const NAMES_IN_GAME_LOOKBACK_YEARS = 5;
const NOT_RANKED = 9999;
/** Single words CBS lists that are really half of a double name (בת שבע, היא-לי, שר שלום). */
const FRAGMENTS = new Set(["בת", "שבע", "היא", "שר"]);
/** CBS spellings that the site shows under another spelling only, without listing the CBS one. */
const SHOWN_AS: Record<string, string> = { ליבנת: "לבנת" };

const CATEGORIES: Record<string, MeaningCategory> = {
  טבע: "nature",
  אור: "light",
  עוצמה: "strength",
  שמחה: "joy",
  אמונה: "faith",
  אהבה: "love",
  יופי: "beauty",
  שלום: "peace",
  חוכמה: "wisdom",
  מתנה: "gift",
  מלכות: "royalty",
  חיים: "life",
  משפחה: "family",
  לאום: "nation",
  "תנ״כי": "biblical",
  תכונה: "trait",
};

const ORIGINS: [string, Origin][] = [
  ["תנ״ך", "hebrew"],
  ["עברית", "hebrew"],
  ["תלמוד", "hebrew"],
  ["מדרש", "hebrew"],
  ["ארמית", "aramaic"],
  ["ערבית", "arabic"],
  ["יוונית", "greek"],
  ["לטינית", "latin"],
  ["פרסית", "persian"],
  ["יידיש", "yiddish"],
  ["אנגלית", "english"],
];

/** The values the due-date chip matches: months, holidays, zodiac signs and seasons. */
const list = (value: string) => value.split(",").map((v) => v.trim()).filter(Boolean);

function primaryOrigin(originHe: string): Origin {
  for (const part of originHe.split(";").map((p) => p.trim())) {
    const match = ORIGINS.find(([label]) => part.startsWith(label));
    if (match) return match[1];
    if (!part.startsWith("טבע")) return "other";
  }
  return "other";
}

/** Holidays, months, signs and seasons, stored as fixed codes (see src/lib/links.ts). Other notes are dropped. */
function links(value: string): string[] {
  const cleaned = list(value).map((l) => l.replace(/\s*\(.*\)$/, "").replace(/^(מזל|חודש) /, "").replace(/^סיון$/, "סיוון"));
  return [...new Set(cleaned.map(linkCode).filter((c) => c !== null))];
}

// Hand-written content: meaning, niqqud, tags and so on, one row per name.
const [header, ...rows] = readFileSync("data/name-content.tsv", "utf8").trim().split("\n");
const columns = header.split("\t");
const content = new Map(
  rows.map((row) => {
    const cells = row.split("\t");
    return [cells[0], Object.fromEntries(columns.map((c, i) => [c, cells[i] ?? ""]))];
  }),
);

// CBS counts: year,sex,name,n for the Jewish sector, from the babynamesIL package.
const counts = new Map<string, Map<number, { F: number; M: number }>>();
for (const line of readFileSync("data/cbs/babynamesIL-jewish.csv", "utf8").trim().split("\n").slice(1)) {
  const [year, sex, cbsSpelling, n] = line.split(",");
  if (FRAGMENTS.has(cbsSpelling)) continue;
  const spelling = SHOWN_AS[cbsSpelling] ?? cbsSpelling;
  // Another spelling of the same name (לטם for לוטם) counts toward that name and gets no card of its own.
  const name = content.get(spelling)?.reading_of || spelling;
  const byYear = counts.get(name) ?? new Map();
  const cell = byYear.get(Number(year)) ?? { F: 0, M: 0 };
  cell[sex as "F" | "M"] += Number(n);
  byYear.set(Number(year), cell);
  counts.set(name, byYear);
}

// All babies born each year, for the era: a name's share of a year, not its raw count.
const birthsByYear = new Map<number, number>();
for (const byYear of counts.values()) {
  for (const [year, cell] of byYear) birthsByYear.set(year, (birthsByYear.get(year) ?? 0) + cell.F + cell.M);
}

const lastYear = Math.max(...[...counts.values()].flatMap((m) => [...m.keys()]));

// Rank of each name within each sex, every year.
const ranks = new Map<string, number>();
for (let year = 1949; year <= lastYear; year++) {
  for (const sex of ["F", "M"] as const) {
    const ofYear = [...counts].map(([name, m]) => [name, m.get(year)?.[sex] ?? 0] as const).filter(([, n]) => n > 0);
    ofYear.sort((a, b) => b[1] - a[1]);
    ofYear.forEach(([name, n], i) => {
      const rank = i > 0 && ofYear[i - 1][1] === n ? ranks.get(`${year}|${sex}|${ofYear[i - 1][0]}`)! : i + 1;
      ranks.set(`${year}|${sex}|${name}`, rank);
    });
  }
}

/** Rank of each name within each sex by births in the last RECENT_YEARS years together. */
const RECENT_YEARS = 3;
const recentFrom = lastYear - RECENT_YEARS + 1;
const recentRanks = new Map<string, number>();
for (const sex of ["F", "M"] as const) {
  const births = [...counts]
    .map(([name, m]) => [name, [...m].filter(([y]) => y >= recentFrom).reduce((s, [, c]) => s + c[sex], 0)] as const)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  births.forEach(([name, n], i) => {
    const rank = i > 0 && births[i - 1][1] === n ? recentRanks.get(`${sex}|${births[i - 1][0]}`)! : i + 1;
    recentRanks.set(`${sex}|${name}`, rank);
  });
}

const total = (m: Map<number, { F: number; M: number }>, sex: "F" | "M") =>
  [...m].filter(([y]) => y >= FROM_YEAR).reduce((s, [, c]) => s + c[sex], 0);

/**
 * Boys' share of births, from the most recent window with enough births: the last 5 years, else the
 * last 10, else everything since FROM_YEAR. A name whose use changed lately (ליאם, שיר) is judged by
 * today's use, and a name with few recent births is not flipped by a handful of babies.
 */
const SEX_WINDOWS = [5, 10] as const;
const MIN_WINDOW_BIRTHS = 50;
function recentSexRatio(m: Map<number, { F: number; M: number }>): number {
  for (const years of SEX_WINDOWS) {
    const inWindow = [...m].filter(([y]) => y > lastYear - years).map(([, c]) => c);
    const boys = inWindow.reduce((s, c) => s + c.M, 0);
    const births = inWindow.reduce((s, c) => s + c.F + c.M, 0);
    if (births >= MIN_WINDOW_BIRTHS) return boys / births;
  }
  const boys = total(m, "M");
  return boys / (boys + total(m, "F"));
}

/** Babies given the name in the last NAMES_IN_GAME_LOOKBACK_YEARS CBS years. */
const recentBabies = (m: Map<number, { F: number; M: number }>) =>
  [...m].filter(([y]) => y > lastYear - NAMES_IN_GAME_LOOKBACK_YEARS).reduce((s, [, c]) => s + c.F + c.M, 0);

/** The names in the list before this build (the current data/names.json): they are never dropped. */
const alreadyListed = new Set<string>(
  existsSync("data/names.json") ? (JSON.parse(readFileSync("data/names.json", "utf8")) as NameEntry[]).map((n) => n.nameHe) : [],
);

const chosen = [...counts]
  .map(([name, m]) => ({ name, m, girls: total(m, "F"), boys: total(m, "M") }))
  // A name is in the list if it is already in it (the build never drops a name by itself), or if it passes
  // the game rule AND has a reviewed content row (the build never adds a bare name by itself).
  .filter((c) => alreadyListed.has(c.name) || (recentBabies(c.m) >= NAMES_IN_GAME_MIN_BABIES_COUNT && content.has(c.name)))
  .sort((a, b) => b.girls + b.boys - (a.girls + a.boys) || a.name.localeCompare(b.name, "he"));

const droppedFromCbs = [...alreadyListed].filter((name) => !chosen.some((c) => c.name === name));
if (droppedFromCbs.length) throw new Error(`Names already in the list are missing from the CBS data: ${droppedFromCbs.join(", ")}`);

const missing = chosen.filter((c) => !content.has(c.name)).map((c) => c.name);
if (missing.length) throw new Error(`No content for ${missing.length} names: ${missing.join(", ")}`);

const waiting = [...counts]
  .filter(([name, m]) => !alreadyListed.has(name) && !content.has(name) && recentBabies(m) >= NAMES_IN_GAME_MIN_BABIES_COUNT)
  .map(([name]) => name);
if (waiting.length) console.warn(`Pass the game rule but have no content row yet, so they are not added: ${waiting.join(", ")}`);

// Style scores, one row per name. A name without a row keeps the coarse style tag only.
const styles = readStyles();
const chosenNames = new Set(chosen.map((c) => c.name));
const unknownStyled = [...styles.keys()].filter((name) => !chosenNames.has(name));
// A spelling merged into another name keeps its old row until someone removes it: harmless, so only warn.
if (unknownStyled.length) console.warn(`Style scores for names that are not in the list (ignored): ${unknownStyled.join(", ")}`);

// Variants go both ways, and a merged spelling becomes a variant of the name it is read as.
const spellingsOf = new Map<string, string[]>();
const link = (from: string, to: string) => {
  if (from === to) return;
  const known = spellingsOf.get(from) ?? [];
  if (!known.includes(to)) spellingsOf.set(from, [...known, to]);
};
for (const [spelling, c] of content) {
  if (c.reading_of) {
    if (!content.has(c.reading_of)) throw new Error(`${spelling}: reading_of ${c.reading_of} has no row`);
    link(c.reading_of, spelling);
  } else if (chosenNames.has(spelling)) {
    for (const v of list(c.variants)) if (chosenNames.has(v)) link(v, spelling);
  }
}

// A form of another name (דני of דניאל, סמואל of שמואל) gets that name's themes, verse and holiday links,
// on top of its own. form_of always names the original, never another form, so one step is enough.
for (const [spelling, c] of content) {
  for (const original of list(c.form_of ?? "")) {
    if (original === spelling) throw new Error(`${spelling}: form_of points to itself`);
    if (content.get(original)?.form_of) throw new Error(`${spelling}: form_of ${original} is itself a form; point to the original name`);
  }
}
const originalsOf = (c: Record<string, string>) =>
  list(c.form_of ?? "").flatMap((o) => {
    const row = content.get(o);
    return row ? [row.reading_of ? content.get(row.reading_of) ?? row : row] : [];
  });

const names: NameEntry[] = chosen.map(({ name, m }, i) => {
  const c = content.get(name)!;
  const originals = originalsOf(c);
  const sexRatio = recentSexRatio(m);
  const mainSex = sexRatio >= 0.5 ? "M" : "F";
  const firstYear = Math.min(...[...m.keys()]);
  const stats: YearStat[] = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const cell = m.get(year) ?? { F: 0, M: 0 };
    const boyRank = ranks.get(`${year}|M|${name}`);
    const girlRank = ranks.get(`${year}|F|${name}`);
    stats.push({
      year,
      count: cell.F + cell.M,
      rank: ranks.get(`${year}|${mainSex}|${name}`) ?? NOT_RANKED,
      boys: cell.M,
      ...(boyRank ? { boyRank } : {}),
      ...(girlRank ? { girlRank } : {}),
    });
  }
  const unknownTags = list(c.tags).filter((t) => !CATEGORIES[t]);
  if (unknownTags.length) throw new Error(`${name}: unknown tags ${unknownTags.join(", ")}`);
  const variants = [...new Set([...list(c.variants), ...(spellingsOf.get(name) ?? [])])];
  const formOf = list(c.form_of ?? "");
  const tagLabels = [...new Set([...list(c.tags), ...originals.flatMap((o) => list(o.tags))])];
  const verseFrom = !c.biblical_ref && tagLabels.includes("תנ״כי") ? originals.find((o) => list(o.tags).includes("תנ״כי")) : undefined;
  const biblicalRef = c.biblical_ref || verseFrom?.biblical_ref || null;
  return {
    id: i + 1,
    nameHe: name,
    niqqud: c.niqqud,
    translit: list(c.translit),
    sexRatio: Math.round(sexRatio * 1000) / 1000,
    meaningHe: c.meaning,
    origin: primaryOrigin(c.origin),
    originHe: c.origin,
    biblicalRef,
    ...(verseFrom ? { biblicalRefOf: verseFrom.name } : {}),
    variants,
    ...(formOf.length ? { formOf } : {}),
    tags: {
      meaningCategories: tagLabels.map((t) => CATEGORIES[t]),
      hebrewWord: c.hebrew_word === "1",
      style: c.style as Style,
      englishFriendly: c.english_friendly === "1",
      singleSpelling: variants.length === 0,
      links: links([c.links, ...originals.map((o) => o.links)].join(",")),
    },
    stats,
    nameInGame: recentBabies(m) >= NAMES_IN_GAME_MIN_BABIES_COUNT,
    recentRanks: {
      from: recentFrom,
      to: lastYear,
      ...(recentRanks.has(`M|${name}`) ? { boy: recentRanks.get(`M|${name}`) } : {}),
      ...(recentRanks.has(`F|${name}`) ? { girl: recentRanks.get(`F|${name}`) } : {}),
    },
    ...(styles.has(name) ? { styleAxes: { era: eraOfYear(averageBirthYear(stats, birthsByYear)), ...styles.get(name)! } } : {}),
  };
});

writeFileSync("data/names.json", JSON.stringify(names));
const unstyled = names.filter((n) => !n.styleAxes).map((n) => n.nameHe);
if (unstyled.length) console.warn(`No style scores yet for ${unstyled.length} names (run npm run styles:score): ${unstyled.join(", ")}`);
console.log(`Wrote ${names.length} names to data/names.json (${alreadyListed.size} already listed, plus new names with at least ${NAMES_IN_GAME_MIN_BABIES_COUNT} babies in ${lastYear - NAMES_IN_GAME_LOOKBACK_YEARS + 1}-${lastYear})`);
console.log(`${names.filter((n) => n.nameInGame).length} of them are in the game (at least ${NAMES_IN_GAME_MIN_BABIES_COUNT} babies in ${lastYear - NAMES_IN_GAME_LOOKBACK_YEARS + 1}-${lastYear})`);
