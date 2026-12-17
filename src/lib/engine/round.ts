import type { NameEntry, NameSex, RoundRequest, Suggestion } from "@/lib/types";
import { ROUNDS_PER_PASS } from "@/lib/constants";
import { findByName, fitsBabySex, nameSex } from "@/lib/names/catalog";
import { normalizeHebrew } from "@/lib/names/features";
import { genderCounterparts } from "@/lib/names/gender-pairs";
import { evaluate, matchContext, type Evaluation, type MatchContext } from "./requirements";
import { closest, profileOf, profileOfText, similarity, type NameProfile } from "./similarity";
import { findNoPatterns, matchesPattern, type NoPattern } from "./no-patterns";

export const ROUND_SIZE = 6;
export const MODEL_CANDIDATES = 60;
/**
 * The sibling and surname chips are judged only by the model, which can choose only from the names it is given,
 * so it gets a longer list when either is on.
 */
export const MODEL_CANDIDATES_FOR_FIT = 90;

export const modelCandidatesFor = (req: Pick<RoundRequest, "chips">) =>
  req.chips.fitsSiblings || req.chips.flowsWithSurname ? MODEL_CANDIDATES_FOR_FIT : MODEL_CANDIDATES;

/** foreignNo: from 4 Nos on foreign names, more than met wishes and a liked style add, so foreign names all but leave the rounds. */
const WEIGHTS = { want: 2, interesting: 3, unsure: 1, noPattern: -1.5, foreignNo: -6, reference: 1.5, sibling: 1, diversity: 2 };
const LIKED_MATCH = 0.6;
/** Traits overlap (a short name is also a 2-syllable name), so a name is pushed down for at most two of them. */
const MAX_PATTERN_HITS = 2;

export interface Candidate {
  entry: NameEntry;
  sex: NameSex;
  score: number;
  evaluation: Evaluation;
  likedMatch: string | null;
}

interface Signals {
  ctx: MatchContext;
  byVerdict: Record<"interesting" | "unsure", NameProfile[]>;
  references: NameProfile[];
  noPatterns: NoPattern[];
}

function signalsFor(names: NameEntry[], req: RoundRequest): Signals {
  const byId = new Map(names.map((n) => [n.id, n]));
  const byVerdict: Signals["byVerdict"] = { interesting: [], unsure: [] };
  const noEntries: NameEntry[] = [];
  const interestingEntries: NameEntry[] = [];
  for (const r of req.ratings) {
    const entry = byId.get(r.nameId);
    if (!entry || r.verdict === "taken") continue;
    // A No never pushes similar names down by itself: its note becomes an avoid wish through the
    // free-text parser, and from 3 No votes their shared traits count (see no-patterns.ts).
    if (r.verdict === "no") {
      // A No for a person they know says nothing about the style, so it is left out of the patterns.
      if (!r.personal) noEntries.push(entry);
      continue;
    }
    if (r.verdict === "interesting") interestingEntries.push(entry);
    byVerdict[r.verdict].push(profileOf(entry));
  }
  const references = req.namesWeLike.map((n) => {
    const entry = findByName(names, n);
    return entry ? profileOf(entry) : profileOfText(n);
  });
  const noPatterns = findNoPatterns(noEntries, interestingEntries, req.babySex);
  return { ctx: matchContext(req, names), byVerdict, references, noPatterns };
}

function score(entry: NameEntry, req: RoundRequest, signals: Signals): Candidate | null {
  const evaluation = evaluate(entry, req, signals.ctx);
  if (!evaluation.mustsMet) return null;

  const self = profileOf(entry);
  const near = (profiles: NameProfile[]) => closest(self, profiles, req.babySex)?.score ?? 0;
  const liked = closest(self, signals.byVerdict.interesting, req.babySex);
  const value =
    evaluation.wantsMet * WEIGHTS.want +
    near(signals.byVerdict.interesting) * WEIGHTS.interesting +
    near(signals.byVerdict.unsure) * WEIGHTS.unsure +
    near(signals.references) * WEIGHTS.reference +
    near(signals.ctx.siblings) * WEIGHTS.sibling +
    Math.min(MAX_PATTERN_HITS, signals.noPatterns.filter((p) => p.trait !== "source" && matchesPattern(entry, p, req.babySex)).length) * WEIGHTS.noPattern +
    (signals.noPatterns.some((p) => p.trait === "source" && matchesPattern(entry, p, req.babySex)) ? WEIGHTS.foreignNo : 0);

  if (liked && liked.score >= LIKED_MATCH) {
    evaluation.lines.push({
      requirement: "השמות שסומנו כמעניינים",
      fit: "met",
      detail: `בסגנון של ${liked.profile.entry!.nameHe}`,
    });
  }

  return {
    entry,
    sex: nameSex(entry),
    score: value,
    evaluation,
    likedMatch: liked && liked.score >= LIKED_MATCH ? liked.profile.entry!.nameHe : null,
  };
}

const byScore = (a: Candidate, b: Candidate) => b.score - a.score;

/** Relations whose names also rule out their other-sex form (a sibling דניאל rules out דניאלה). */
const COUNTERPART_RELATIONS = new Set(["sibling", "parent"]);

/**
 * Family names, names we like and names declined in an earlier search, in any spelling. For siblings and
 * parents the man's or woman's form of the name is blocked too, in any spelling. Grandparents and
 * cousins are left out, since a girl named after a grandfather (דניאלה after דניאל) is a common choice.
 */
function blockedByName(names: NameEntry[], req: RoundRequest): (n: NameEntry) => boolean {
  const blocked = new Set([...req.family.map((f) => f.name), ...req.namesWeLike, ...req.declined].map(normalizeHebrew));
  for (const f of req.family) {
    if (!COUNTERPART_RELATIONS.has(f.relation)) continue;
    const entry = findByName(names, f.name);
    const spellings = entry ? [f.name, entry.nameHe, ...(entry.variants ?? [])] : [f.name];
    for (const s of spellings) for (const c of genderCounterparts(s)) blocked.add(c);
  }
  return (n) => [n.nameHe, ...(n.variants ?? [])].some((s) => blocked.has(normalizeHebrew(s)));
}

/**
 * Hard rules first (sex, family names, names already shown or declined, Musts), then the heuristic score.
 * Only the game names are ranked; family, liked and voted names are looked up in the full list.
 */
export function rankCandidates(gameNames: NameEntry[], req: RoundRequest, allNames: NameEntry[] = gameNames): Candidate[] {
  const blockedIds = new Set([...req.shownIds, ...req.ratings.map((r) => r.nameId)]);
  const isBlocked = blockedByName(allNames, req);
  const signals = signalsFor(allNames, req);

  const passing = gameNames
    .filter((n) => fitsBabySex(n, req.babySex) && !blockedIds.has(n.id) && !isBlocked(n))
    .map((n) => score(n, req, signals))
    .filter((c): c is Candidate => c !== null)
    .sort(byScore);

  const mostWants = passing.filter((c) => c.evaluation.wantsMet * 2 >= c.evaluation.wantsTotal);
  return mostWants.length >= ROUND_SIZE ? mostWants : passing;
}

/**
 * Names per round and rounds in the search. When the Musts (chips and strict free-text wishes) leave
 * fewer names than a full search shows, up to a round's worth (6) make one round, and more are
 * spread over the rounds: 7 names make rounds of 3, 3 and 1. Counted before anything was shown, so it
 * stays the same through the search.
 */
export function roundPlanFor(gameNames: NameEntry[], req: RoundRequest, allNames: NameEntry[] = gameNames): { size: number; rounds: number } {
  const isBlocked = blockedByName(allNames, req);
  const ctx = matchContext(req, allNames);
  let pool = 0;
  for (const n of gameNames) {
    if (!fitsBabySex(n, req.babySex) || isBlocked(n) || !evaluate(n, req, ctx).mustsMet) continue;
    if (++pool >= ROUND_SIZE * ROUNDS_PER_PASS) return { size: ROUND_SIZE, rounds: ROUNDS_PER_PASS };
  }
  if (pool <= ROUND_SIZE) return { size: Math.max(1, pool), rounds: 1 };
  const size = Math.ceil(pool / ROUNDS_PER_PASS);
  return { size, rounds: Math.max(1, Math.ceil(pool / size)) };
}

export const roundSizeFor = (gameNames: NameEntry[], req: RoundRequest, allNames: NameEntry[] = gameNames): number =>
  roundPlanFor(gameNames, req, allNames).size;

/** Unknown sex: one of each, plus slots open to any sex. */
const SLOTS_FOR_UNKNOWN: (NameSex | null)[] = ["boy", "girl", "unisex", null, null, null];

/** Picks strong names that differ from each other, so each round also tests a direction. */
export function pickDiverse(candidates: Candidate[], babySex: RoundRequest["babySex"], size = ROUND_SIZE): Candidate[] {
  const picked: Candidate[] = [];
  const slots: (NameSex | null)[] = (babySex === "unknown" ? SLOTS_FOR_UNKNOWN : Array(ROUND_SIZE).fill(null)).slice(0, size);

  // Only strong names: the same shortlist the model chooses from. A slot with no name of its sex
  // on the shortlist takes the best one further down.
  const shortlist = candidates.slice(0, MODEL_CANDIDATES);
  for (const slot of slots) {
    const pool = shortlist.filter((c) => !picked.includes(c));
    const inSlot = slot ? pool.filter((c) => c.sex === slot) : pool;
    const firstOfSex = slot && !inSlot.length ? candidates.find((c) => c.sex === slot && !picked.includes(c)) : undefined;
    const choices = inSlot.length ? inSlot : firstOfSex ? [firstOfSex] : pool;
    const adjusted = (c: Candidate) =>
      c.score - WEIGHTS.diversity * Math.max(0, ...picked.map((p) => similarity(profileOf(c.entry), profileOf(p.entry), babySex)));
    const best = choices.reduce<Candidate | null>((top, c) => (!top || adjusted(c) > adjusted(top) ? c : top), null);
    if (best) picked.push(best);
  }
  return picked;
}

/** What the No votes so far have in common, for the model prompt. */
export const noPatternsFor = (names: NameEntry[], req: RoundRequest) => signalsFor(names, req).noPatterns;

/** The reason shows as one line under the name, so it is kept short. */
export const REASON_MAX = 40;

/** Fits a reason to one line: its first clause if that is short enough, otherwise whole words up to the limit. */
export function shortReason(text: string): string {
  const clean = text.trim().replace(/[.。]+$/, "");
  if (clean.length <= REASON_MAX) return clean;
  const clause = clean.split(/[.;:,–-]\s/)[0].trim();
  if (clause.length <= REASON_MAX) return clause;
  const cut = clean.slice(0, REASON_MAX + 1);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 0 ? cut.slice(0, lastSpace) : clean.slice(0, REASON_MAX)).replace(/[,;:–-]$/, "").trim();
}

/** The fallback for "our pick", which has room for the meaning too. */
export function longReason(c: Candidate): string {
  const meaning = `משמעות: ${c.entry.meaningHe}.`;
  if (c.likedMatch) return `בסגנון של ${c.likedMatch} שאהבתם. ${meaning}`;
  const { wantsMet, wantsTotal } = c.evaluation;
  if (wantsTotal) return `עונה על ${wantsMet} מתוך ${wantsTotal} מההעדפות. ${meaning}`;
  return meaning;
}

export function standardReason(c: Candidate): string {
  if (c.likedMatch) return shortReason(`בסגנון של ${c.likedMatch} שאהבתם`);
  const { wantsMet, wantsTotal } = c.evaluation;
  if (wantsTotal) return `עונה על ${wantsMet} מתוך ${wantsTotal} מההעדפות`;
  return shortReason(c.entry.meaningHe);
}

export function toSuggestion(c: Candidate, reason: string): Suggestion {
  // A letter wish can make another spelling the one to show (טום for תום); it has no niqqud of its own.
  const { spelling } = c.evaluation;
  const name = spelling === c.entry.nameHe ? c.entry : { ...c.entry, nameHe: spelling, niqqud: spelling };
  return { name, sex: c.sex, reason, explanation: c.evaluation.lines };
}

/**
 * Our pick, offered when every name shown got a No: one more name, never shown before. It is the best
 * fit of the next round's candidate pool (the names the model would choose from), after all the Nos.
 */
export function chooseOurPick(gameNames: NameEntry[], req: RoundRequest, allNames: NameEntry[] = gameNames): Candidate | null {
  return rankCandidates(gameNames, req, allNames).slice(0, MODEL_CANDIDATES)[0] ?? null;
}
