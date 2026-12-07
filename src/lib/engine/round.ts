import type { NameEntry, NameSex, RoundRequest, Suggestion } from "@/lib/types";
import { ROUNDS_PER_PASS } from "@/lib/constants";
import { findByName, fitsBabySex, nameSex } from "@/lib/names/catalog";
import { normalizeHebrew } from "@/lib/names/features";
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

const WEIGHTS = { want: 2, interesting: 3, unsure: 1, noPattern: -1.5, reference: 1.5, sibling: 1, diversity: 2 };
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
      noEntries.push(entry);
      continue;
    }
    if (r.verdict === "interesting") interestingEntries.push(entry);
    byVerdict[r.verdict].push(profileOf(entry));
  }
  const references = req.namesWeLike.map((n) => {
    const entry = findByName(names, n);
    return entry ? profileOf(entry) : profileOfText(n);
  });
  const noPatterns = findNoPatterns(noEntries, interestingEntries);
  return { ctx: matchContext(req, names), byVerdict, references, noPatterns };
}

function score(entry: NameEntry, req: RoundRequest, signals: Signals): Candidate | null {
  const evaluation = evaluate(entry, req, signals.ctx);
  if (!evaluation.mustsMet) return null;

  const self = profileOf(entry);
  const near = (profiles: NameProfile[]) => closest(self, profiles)?.score ?? 0;
  const liked = closest(self, signals.byVerdict.interesting);
  const value =
    evaluation.wantsMet * WEIGHTS.want +
    near(signals.byVerdict.interesting) * WEIGHTS.interesting +
    near(signals.byVerdict.unsure) * WEIGHTS.unsure +
    near(signals.references) * WEIGHTS.reference +
    near(signals.ctx.siblings) * WEIGHTS.sibling +
    Math.min(MAX_PATTERN_HITS, signals.noPatterns.filter((p) => matchesPattern(entry, p)).length) * WEIGHTS.noPattern;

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

/** Family names, names we like and names declined in an earlier search, in any spelling. */
function blockedByName(req: RoundRequest): (n: NameEntry) => boolean {
  const blocked = new Set([...req.family.map((f) => f.name), ...req.namesWeLike, ...req.declined].map(normalizeHebrew));
  return (n) => [n.nameHe, ...(n.variants ?? [])].some((s) => blocked.has(normalizeHebrew(s)));
}

/** Hard rules first (sex, family names, names already shown or declined, Musts), then the heuristic score. */
export function rankCandidates(names: NameEntry[], req: RoundRequest): Candidate[] {
  const blockedIds = new Set([...req.shownIds, ...req.ratings.map((r) => r.nameId)]);
  const isBlocked = blockedByName(req);
  const signals = signalsFor(names, req);

  const passing = names
    .filter((n) => fitsBabySex(n, req.babySex) && !blockedIds.has(n.id) && !isBlocked(n))
    .map((n) => score(n, req, signals))
    .filter((c): c is Candidate => c !== null)
    .sort(byScore);

  const mostWants = passing.filter((c) => c.evaluation.wantsMet * 2 >= c.evaluation.wantsTotal);
  return mostWants.length >= ROUND_SIZE ? mostWants : passing;
}

/** Why a name the model proposed on its own cannot be shown. */
export type Rejection = "not in list" | "wrong sex" | "already shown or blocked" | "misses a must";

/**
 * Checks a name the model proposed without a candidate list (the generate-then-check prototype):
 * the same hard rules as rankCandidates, then the same score, so a passing name is a normal Candidate.
 */
export function checkerFor(names: NameEntry[], req: RoundRequest) {
  const blockedIds = new Set([...req.shownIds, ...req.ratings.map((r) => r.nameId)]);
  const isBlocked = blockedByName(req);
  const signals = signalsFor(names, req);
  return (proposed: string): { candidate: Candidate } | { rejection: Rejection; detail?: string; entry?: NameEntry } => {
    const entry = findByName(names, proposed);
    if (!entry) return { rejection: "not in list" };
    if (!fitsBabySex(entry, req.babySex)) return { rejection: "wrong sex", entry };
    if (blockedIds.has(entry.id) || isBlocked(entry)) return { rejection: "already shown or blocked", entry };
    const candidate = score(entry, req, signals);
    if (!candidate) {
      const missed = evaluate(entry, req, signals.ctx).lines.filter((l) => l.fit !== "met" && l.requirement.includes("(חובה)"));
      const detail = missed.map((l) => l.requirement).join(", ") || (req.chips.noUnisex && nameSex(entry) === "unisex" ? "ללא שמות יוניסקס" : "");
      return { rejection: "misses a must", detail, entry };
    }
    return { candidate };
  };
}

/**
 * Names per round. When the Musts (chips and strict free-text wishes) leave fewer names than a
 * full search shows, they are spread over the rounds: 7 names make rounds of 3, 3 and 1.
 * Counted before anything was shown, so the size stays the same through the search.
 */
export function roundSizeFor(names: NameEntry[], req: RoundRequest): number {
  const isBlocked = blockedByName(req);
  const ctx = matchContext(req, names);
  let pool = 0;
  for (const n of names) {
    if (!fitsBabySex(n, req.babySex) || isBlocked(n) || !evaluate(n, req, ctx).mustsMet) continue;
    if (++pool >= ROUND_SIZE * ROUNDS_PER_PASS) return ROUND_SIZE;
  }
  return Math.max(1, Math.ceil(pool / ROUNDS_PER_PASS));
}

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
      c.score - WEIGHTS.diversity * Math.max(0, ...picked.map((p) => similarity(profileOf(c.entry), profileOf(p.entry))));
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
export function chooseOurPick(names: NameEntry[], req: RoundRequest): Candidate | null {
  return rankCandidates(names, req).slice(0, MODEL_CANDIDATES)[0] ?? null;
}
