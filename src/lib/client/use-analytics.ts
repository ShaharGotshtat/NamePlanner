"use client";

import { useEffect, useRef } from "react";
import type { Rating, Suggestion, Verdict } from "@/lib/types";
import { personalNoReason, WHY_NOT_REASONS } from "@/lib/constants";
import { cleanReason } from "@/lib/analytics/clean-reason";
import { trackEvent } from "./analytics";
import { shownSuggestions, type AppState } from "./state";

export type NoReasonKind = "chip" | "typed" | "personal" | "none";

export interface NoVote {
  nameId: number;
  nameHe: string;
  reasonKind: NoReasonKind;
  reason: string | null;
}

/**
 * Every No vote of a round with its reason. The note on a personal No only repeats the name, so it is not kept.
 * A typed reason loses the family's names (familyNames) here; the server takes out the other names.
 */
export function noVotes(suggestions: Suggestion[], ratings: Record<number, Rating>, familyNames: string[] = []): NoVote[] {
  return suggestions.flatMap((x): NoVote[] => {
    const { verdict, note } = ratings[x.name.id] ?? {};
    if (verdict !== "no") return [];
    const text = note?.trim().slice(0, 300) || null;
    const reasonKind: NoReasonKind = !text
      ? "none"
      : text === personalNoReason(x.name.nameHe)
        ? "personal"
        : WHY_NOT_REASONS.includes(text)
          ? "chip"
          : "typed";
    const reason = reasonKind === "typed" ? cleanReason(text!, familyNames, [x.name.nameHe]) || null : reasonKind === "chip" ? text : null;
    return [{ nameId: x.name.id, nameHe: x.name.nameHe, reasonKind, reason }];
  });
}

export interface NoVoteCounts {
  no: number;
  noChip: number;
  noTyped: number;
  noPersonal: number;
}

/** How many of a round's No votes were explained, and how. */
export function noVoteCounts(suggestions: Suggestion[], ratings: Record<number, Rating>): NoVoteCounts {
  const votes = noVotes(suggestions, ratings);
  const of = (kind: NoReasonKind) => votes.filter((v) => v.reasonKind === kind).length;
  return { no: votes.length, noChip: of("chip"), noTyped: of("typed"), noPersonal: of("personal") };
}

const ROUND_NOTE_PREFIX = "על הסבב:";
const roundNoteCount = (notes: string[]) => notes.filter((n) => n.startsWith(ROUND_NOTE_PREFIX)).length;

/** Sends the flow's anonymous usage events: visits, screens, finished rounds, preferences and summaries. */
export function useAnalytics(state: AppState) {
  const stateRef = useRef(state);
  stateRef.current = state;
  const previousStep = useRef<AppState["step"] | null>(null);

  useEffect(() => trackEvent({ name: "visit", props: { mobile: matchMedia("(pointer: coarse)").matches } }), []);

  useEffect(() => {
    const s = stateRef.current;
    const from = previousStep.current;
    previousStep.current = s.step;
    trackEvent({ name: "screen", props: { step: s.step } });

    if (from === "preferences" && s.step === "rounds") {
      trackEvent({
        name: "preferences",
        props: {
          chips: Object.keys(s.chips).filter((id) => s.chips[id as keyof typeof s.chips]),
          freeText: s.freeText.trim().length > 0,
          namesWeLike: s.namesWeLike.length,
        },
      });
    }

    if (s.step === "summary") {
      const counts: Record<Verdict, number> = { interesting: 0, unsure: 0, no: 0, taken: 0 };
      for (const x of shownSuggestions(s)) {
        const verdict = s.ratings[x.name.id]?.verdict;
        if (verdict) counts[verdict]++;
      }
      trackEvent({ name: "finished", props: { pass: s.pass, ...counts } });
    }
  }, [state.step]);

  const roundsDone = state.rounds.filter((r) => r.pass === state.pass && r.completed).length;
  const reported = useRef(new Set<string>());
  // Round notes seen at the last finished round: a new one means this round got a round reason or note.
  const roundNotesSeen = useRef(roundNoteCount(state.notes));
  useEffect(() => {
    const s = stateRef.current;
    const key = `${s.pass}:${roundsDone}`;
    if (!roundsDone || reported.current.has(key)) return;
    reported.current.add(key);
    const round = s.rounds.filter((r) => r.pass === s.pass && r.completed)[roundsDone - 1];
    const notes = roundNoteCount(s.notes);
    const roundNote = notes > roundNotesSeen.current;
    roundNotesSeen.current = notes;
    const suggestions = round?.suggestions ?? [];
    trackEvent({ name: "round_done", props: { pass: s.pass, round: roundsDone, ...noVoteCounts(suggestions, s.ratings), roundNote } });
    const familyNames = [...s.family.map((f) => f.name), ...s.surname.split(/\s+/)];
    for (const vote of noVotes(suggestions, s.ratings, familyNames)) trackEvent({ name: "no_vote", props: { pass: s.pass, round: roundsDone, ...vote } });
  }, [state.pass, roundsDone]);
}
