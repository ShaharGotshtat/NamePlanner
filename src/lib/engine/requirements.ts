import type { ChipId, ChipLevel, ExplanationLine, Fit, NameEntry, RoundRequest, TextRequirement } from "@/lib/types";
import { featuresOf, findByName, nameSex, wasInTop } from "@/lib/names/catalog";
import { normalizeHebrew } from "@/lib/names/features";
import { commonness } from "@/lib/names/commonness";
import { dueChipLabel, dueHeadline, linkCodes, linkLabel, type LinkCode } from "@/lib/links";
import { chipLabel, isFilterChip, isModelChip } from "./chips";
import { closest, profileOf, profileOfText, type NameProfile } from "./similarity";

export interface MatchContext {
  siblings: NameProfile[];
  /** The family surname, without niqqud and with final letters folded; empty when not given. */
  surname: string;
  /** Codes of what the due date is linked to, and the chip's label naming them. */
  dueLinks: LinkCode[];
  dueLabel: string | null;
  dueHeadline: string | null;
}

/** Siblings found in the name list are compared on everything we know about them, including style. */
export function matchContext(req: Pick<RoundRequest, "family" | "surname" | "dueDerived">, names: NameEntry[] = []): MatchContext {
  const due = req.dueDerived;
  const profileOfName = (name: string) => {
    const entry = findByName(names, name);
    return entry ? profileOf(entry) : profileOfText(name);
  };
  return {
    siblings: req.family.filter((f) => f.relation === "sibling").map((f) => profileOfName(f.name)),
    surname: hebrewLetters(req.surname),
    dueLinks: due ? linkCodes(due.links ?? [due.hebrewMonth, due.holiday, due.zodiac, due.season]) : [],
    dueLabel: due ? dueChipLabel(due) : null,
    dueHeadline: due ? dueHeadline(due) : null,
  };
}

/**
 * Length is counted in syllables only, the way a name sounds, never in letters: a short wish takes 1-2
 * syllables, the "לא קצר או ארוך מדיי" chip 2-3 and a long wish 3 or more. The bands overlap on purpose.
 */
export const SHORT_MAX = 2;
export const LONG_MIN = 3;

const hebrewLetters = (text: string) => normalizeHebrew(text ?? "").replace(/[^א-ת]/g, "");

/**
 * The one rule of the surname chip that code checks: the name must not end with the letter the surname
 * starts with, or the two run together (אריאל לוי sounds like "אריאלוי"). Everything else about the flow
 * is judged by the round model.
 */
export const runsIntoSurname = (spelling: string, surname: string) => !!surname && hebrewLetters(spelling).at(-1) === surname[0];

/** Similarity at which a name counts as being in the siblings' style. */
export const SIBLING_MATCH = 0.67;

interface Check {
  fit: Fit;
  detail: string;
}

const fit = (ok: boolean, yes: string, no: string): Check => (ok ? { fit: "met", detail: yes } : { fit: "not_met", detail: no });

/**
 * For the "משמעות עברית ברורה" chip: the name comes from Hebrew or Aramaic (דניאל, עילאי), or is itself a
 * Hebrew word (לילך, טופז). A foreign form of a Hebrew name (סמואל) or a foreign name (קים, אמיל) does not count.
 */
export const hasHebrewSource = (entry: NameEntry) => entry.tags.hebrewWord || entry.origin === "hebrew" || entry.origin === "aramaic";

/** The chip also needs a known meaning: the data writes "פירוש השם לא ודאי" when no source explains a name (סיאל). */
export const hasClearHebrewMeaning = (entry: NameEntry) => hasHebrewSource(entry) && !entry.meaningHe.includes("לא ודאי");

/** Met when the name is linked to something around the due date; partly when it is linked only to other dates. */
export function dueDateFit(entry: NameEntry, ctx: MatchContext): Check | null {
  if (!ctx.dueLinks.length) return null;
  const own = linkCodes(entry.tags.links);
  const hit = own.find((code) => ctx.dueLinks.includes(code));
  if (hit) return { fit: "met", detail: `קשור ל${linkLabel(hit)}` };
  if (own.length) return { fit: "partly", detail: `${own.map(linkLabel).join(", ")}, לא ${ctx.dueHeadline}` };
  return { fit: "not_met", detail: "אין לו קשר לתאריך הלידה" };
}

/** Below this many names linked to the due date, the parent is told the pool is small. */
export const FEW_DUE_NAMES = 15;

/** Says plainly when few names in the pool meet the due date wish, for example "יש לנו רק 8 שמות שקשורים לפסח". */
export function dueDateNotice(names: NameEntry[], req: Pick<RoundRequest, "babySex" | "chips" | "dueDerived">): string | null {
  const due = req.dueDerived;
  if (!req.chips.dueDateLink || !due) return null;
  // Counts only what the message names (the holiday or month, and the season), among names for this baby's sex.
  const named = linkCodes([due.holiday ?? due.hebrewMonth, due.season]);
  const otherSex = req.babySex === "girl" ? "boy" : req.babySex === "boy" ? "girl" : null;
  const count = names.filter((n) => nameSex(n) !== otherSex && linkCodes(n.tags.links).some((c) => named.includes(c))).length;
  if (count >= FEW_DUE_NAMES) return null;
  const to = `ל${dueHeadline(due)} או ל${due.season}`;
  if (count === 0) return `אין לנו עדיין שמות שקשורים ${to}.`;
  if (count === 1) return `יש לנו רק שם אחד שקשור ${to}.`;
  return `יש לנו רק ${count} שמות שקשורים ${to}.`;
}

/** Chips where a partial fit earns nothing: a name linked to another holiday does not answer the wish. */
const NO_PARTIAL_CREDIT: ChipId[] = ["dueDateLink"];

/** Returns null when the parent gave no data to check the chip against. */
function checkChip(id: ChipId, entry: NameEntry, ctx: MatchContext): Check | null {
  switch (id) {
    case "noUnisex":
      return fit(nameSex(entry) !== "unisex", "ניתן בעיקר למין אחד", "ניתן גם לבנים וגם לבנות");
    case "englishFriendly":
      return fit(entry.tags.englishFriendly, "קל להגייה ולאיות באנגלית", "יש בו צליל שקשה להגות באנגלית");
    case "oneSpelling":
      return fit(entry.tags.singleSpelling, "נכתב רק בדרך אחת", "יש לו יותר מכתיב מקובל אחד");
    case "clearMeaning":
      return fit(hasClearHebrewMeaning(entry), `משמעות: ${entry.meaningHe}`, hasHebrewSource(entry) ? "פירוש השם לא ודאי" : "המקור שלו אינו עברי");
    case "notTop20": {
      const latest = entry.stats.at(-1)!;
      return fit(!wasInTop(entry, 20, 2), `מקום ${latest.rank} ב-${latest.year}`, `היה בטופ 20 בשנתיים האחרונות`);
    }
    case "dueDateLink":
      return dueDateFit(entry, ctx);
    case "midLength": {
      const { syllables } = featuresOf(entry);
      if (syllables < SHORT_MAX) return { fit: "not_met", detail: "שם קצר, הברה אחת" };
      if (syllables > LONG_MIN) return { fit: "not_met", detail: `שם ארוך, ${syllables} הברות` };
      return { fit: "met", detail: `${syllables} הברות` };
    }
    case "fitsSiblings":
    case "flowsWithSurname":
      // Judged by the round model (see isModelChip).
      return null;
  }
}

/** A "rare" wish ("not too common") also takes very rare names. */
function matchesPopularity(value: string, entry: NameEntry): boolean {
  const level = commonness(entry);
  if (value === "common") return level === "common";
  if (value === "rare") return level !== "common";
  return level === "veryRare";
}

const BIBLICAL_WORDS = /תנ["״׳']?[כך]|מקרא|biblical|bible/i;

/**
 * Themes are checked against the name's tags only. If the model maps a biblical wish
 * to origin or any other facet, it is moved to the biblical tag, so a name like תכלת
 * (its word appears in the Tanakh, but it is not tagged biblical) is judged by its tag.
 */
export function normalizeThemeRequirement<T extends Omit<TextRequirement, "id">>(req: T): T {
  if (req.facet === "meaningCategory" || !BIBLICAL_WORDS.test(req.label)) return req;
  return { ...req, facet: "meaningCategory", values: ["biblical"] };
}

/** Letter wishes (starts with, ends with) are checked on every spelling of the name, see spellingFor. */
export const isLetterFacet = (facet: TextRequirement["facet"]) => facet === "starting" || facet === "ending";

const GERESH = /['׳`’]/g;
/** Letters that change sound with a geresh (ג׳ in ג׳וליה). After any other letter a geresh only names the letter (נ׳). */
const GERESH_LETTERS = "גזצת";

/**
 * A letter value as the parser or a parent may write it ("נ׳", "ב-ס", "ן", "ג'") becomes plain
 * Hebrew letters with final forms folded, and a geresh kept only where it changes the sound.
 */
export function normalizeLetters(value: string): string {
  const text = normalizeHebrew(value).replace(GERESH, "׳").replace(/[^א-ת׳]/g, "");
  return text
    .replace(/(.)׳/g, (match, letter: string) => (GERESH_LETTERS.includes(letter) ? match : letter))
    .replace(/^׳+/, "")
    .slice(0, 4);
}

const spellingLetters = (spelling: string) => normalizeHebrew(spelling).replace(GERESH, "׳").replace(/[^א-ת׳]/g, "");

/** A plain letter covers its geresh sound too ("ג" matches ג׳וליה); "ג׳" matches only ג׳ names. */
function matchesLetters(req: TextRequirement, spelling: string): boolean {
  const letters = spellingLetters(spelling);
  return req.values.some((v) => {
    const value = normalizeLetters(v);
    if (!value) return false;
    const name = value.includes("׳") ? letters : letters.replace(/׳/g, "");
    return req.facet === "starting" ? name.startsWith(value) : name.endsWith(value);
  });
}

const letterFit = (req: TextRequirement, spelling: string) => matchesLetters(req, spelling) === (req.kind === "want");

/**
 * The spelling to show: the main one, unless only another spelling parents use meets the letter
 * wishes (a ט wish shows טום for תום). Musts decide first, then as many wants as possible.
 */
export function spellingFor(entry: NameEntry, requirements: TextRequirement[]): string {
  const letterReqs = requirements.filter((r) => isLetterFacet(r.facet));
  const spellings = [entry.nameHe, ...(entry.variants ?? [])];
  if (!letterReqs.length || spellings.length === 1) return entry.nameHe;
  const rank = (spelling: string) =>
    letterReqs.reduce((sum, r) => sum + (letterFit(r, spelling) ? (r.level === "must" ? 100 : 1) : 0), 0);
  return spellings.reduce((best, s) => (rank(s) > rank(best) ? s : best), entry.nameHe);
}

function matchesFacet(req: TextRequirement, entry: NameEntry, spelling: string): boolean {
  const features = featuresOf(entry);
  switch (req.facet) {
    case "meaningCategory":
      return entry.tags.meaningCategories.some((c) => req.values.includes(c));
    case "origin":
      return req.values.includes(entry.origin);
    case "style":
      return req.values.includes(entry.tags.style);
    case "length":
      return req.values.some((v) => (v === "short" ? features.syllables <= SHORT_MAX : features.syllables >= LONG_MIN));
    case "starting":
    case "ending":
      return matchesLetters(req, spelling);
    case "popularity":
      return req.values.some((v) => matchesPopularity(v, entry));
  }
}

export function checkText(req: TextRequirement, entry: NameEntry, spelling = entry.nameHe): Check {
  const matches = matchesFacet(req, entry, spelling);
  const ok = req.kind === "want" ? matches : !matches;
  return { fit: ok ? "met" : "not_met", detail: ok ? "מתאים" : "לא מתאים לבקשה הזו" };
}

const LEADING_NEGATION = /^(?:בלי|ללא|לא|אין)\s+/;

/**
 * How a free-text or note requirement reads on the card. An avoid says so in code ("בלי שמות נדירים מאוד"),
 * so it never reads as a wish whatever the model wrote, and a requirement from notes names the notes it came from.
 */
export function requirementLabel(req: TextRequirement): string {
  const base = req.kind === "avoid" ? `בלי ${req.label.replace(LEADING_NEGATION, "")}` : req.label;
  const names = req.fromNotes ?? [];
  const source = names.length === 0 ? "" : names.length === 1 ? ` (מההערה על ${names[0]})` : ` (מההערות על ${names.slice(0, 2).join(", ")}${names.length > 2 ? " ועוד" : ""})`;
  return `${base}${source}${req.level === "must" ? " (חובה)" : ""}`;
}

/**
 * One requirement per kind, facet and values: two notes that say the same thing become one line.
 * The merged one is a must if any of them was, and keeps every name it came from.
 */
export function mergeRequirements<T extends Omit<TextRequirement, "id">>(reqs: T[]): T[] {
  const byKey = new Map<string, T>();
  for (const r of reqs) {
    const key = JSON.stringify([r.kind, r.facet, [...r.values].sort()]);
    const seen = byKey.get(key);
    if (!seen) {
      byKey.set(key, r);
      continue;
    }
    const level = seen.level === "must" || r.level === "must" ? "must" : (seen.level ?? r.level);
    // A line the free text asked for stays a free-text line: the notes only repeat it.
    const direct = !seen.fromNotes ? seen : !r.fromNotes ? r : null;
    const { fromNotes: _, ...base } = direct ?? seen;
    const fromNotes = direct ? undefined : [...new Set([...seen.fromNotes!, ...r.fromNotes!])];
    byKey.set(key, { ...base, ...(level ? { level } : {}), ...(fromNotes ? { fromNotes } : {}) } as T);
  }
  return [...byKey.values()];
}

export interface Evaluation {
  lines: ExplanationLine[];
  mustsMet: boolean;
  wantsMet: number;
  wantsTotal: number;
  /** The spelling the letter wishes were checked on, and the one to show. */
  spelling: string;
}

export function evaluate(entry: NameEntry, req: Pick<RoundRequest, "chips" | "profile">, ctx: MatchContext): Evaluation {
  const lines: ExplanationLine[] = [];
  let mustsMet = true;
  let wantsMet = 0;
  let wantsTotal = 0;
  const texts = req.profile?.requirements ?? [];
  const spelling = spellingFor(entry, texts);

  // A filter at either level: a name that runs into the surname is never shown.
  if (req.chips.flowsWithSurname && runsIntoSurname(spelling, ctx.surname)) mustsMet = false;

  for (const [id, level] of Object.entries(req.chips) as [ChipId, ChipLevel][]) {
    if (isModelChip(id)) continue;
    const check = checkChip(id, entry, ctx);
    if (!check) continue;
    if (isFilterChip(id)) {
      mustsMet &&= check.fit === "met";
      continue;
    }
    const name = id === "dueDateLink" && ctx.dueLabel ? ctx.dueLabel : chipLabel(id);
    const label = level === "must" ? `${name} (חובה)` : name;
    lines.push({ requirement: label, ...check });
    if (level === "must") mustsMet &&= check.fit === "met";
    else {
      wantsTotal++;
      if (check.fit === "met" || (check.fit === "partly" && !NO_PARTIAL_CREDIT.includes(id))) wantsMet++;
    }
  }

  for (const text of texts) {
    const check = checkText(text, entry, spelling);
    lines.push({ requirement: requirementLabel(text), ...check });
    if (text.level === "must") {
      // Too few names that pass means shorter rounds, never a name that misses the wish.
      mustsMet &&= check.fit === "met";
      continue;
    }
    wantsTotal++;
    if (check.fit === "met") wantsMet++;
  }

  // Taste inferred from the siblings, chip or not. The chip itself is judged by the round model.
  if (ctx.siblings.length) {
    const match = closest(profileOf(entry), ctx.siblings);
    if (match && match.score >= SIBLING_MATCH) {
      lines.push({ requirement: "הטעם של שמות האחים והאחיות", fit: "met", detail: `בסגנון של ${match.profile.name}` });
    }
  }

  return { lines, mustsMet, wantsMet, wantsTotal, spelling };
}
