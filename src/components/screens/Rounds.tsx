"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorIdOf, fetchRound, withErrorId } from "@/lib/client/api";
import { Prefetch } from "@/lib/client/prefetch";
import { inputKey, runCheck } from "@/lib/client/preferences";
import { isPersonalNo, roundRequest, useApp, type AppState } from "@/lib/client/state";
import { ROUNDS_PER_PASS } from "@/lib/constants";
import type { NameNote, Verdict } from "@/lib/types";
import { Mascot, ThinkingMascot, type MascotMood } from "../Mascot";
import { Button, inputClass, Toggle } from "../ui";
import { NameDetailsSheet } from "./NameDetailsSheet";
import { RoundCard } from "./RoundCard";
import { ROUND_REASONS } from "@/lib/constants";
import { WhyNot } from "./WhyNot";

/** The header mascot mirrors the latest vote in this round. */
const HEADER_MOOD: Record<Verdict | "start", MascotMood> = {
  start: "happy",
  interesting: "cheer",
  unsure: "idea",
  no: "neutral",
  taken: "surprised",
};

const currentRound = (s: AppState) => {
  const last = s.rounds.at(-1);
  return last && last.pass === s.pass && !last.completed ? last : null;
};

/** Names the round that comes after the rounds of this pass shown so far. */
const nextRoundKey = (s: AppState) => `${s.pass}:${s.rounds.filter((r) => r.pass === s.pass).length + 1}`;

/** The next round is fetched once every name but the last has a vote, so it misses only one vote. */
const PREFETCH_VOTES_LEFT = 1;

/** The header when all the names that fit the Musts make a single round. */
const onlyMatches = (count: number) =>
  count === 1 ? "מצאנו רק שם אחד שמתאים בול" : `מצאנו רק ${count} שמות שמתאימים בול`;

type RoundResult = Awaited<ReturnType<typeof fetchRound>>;

export function Rounds() {
  const { state, update } = useApp();
  const [loading, setLoading] = useState(false);
  // Set when a round fails to load; holds the server's error ID when there is one.
  const [error, setError] = useState<{ errorId: string | null } | null>(null);
  const [roundNote, setRoundNote] = useState("");
  // Reason chips picked for the whole round. They go out with the round note, before its text.
  const [roundReasons, setRoundReasons] = useState<string[]>([]);
  const [lastVerdict, setLastVerdict] = useState<Verdict | null>(null);
  const requested = useRef(false);
  const prefetch = useRef(new Prefetch<RoundResult>());
  // Set while the notes from the last round are being checked, so no round is fetched with the old preferences.
  const [notesPending, setNotesPending] = useState(false);
  // The name whose details sheet is open, and the name just turned down, whose "why not?" bar shows.
  const [detailsId, setDetailsId] = useState<number | null>(null);
  const [whyNotId, setWhyNotId] = useState<number | null>(null);
  // Notes that came from the "why not?" bar. They belong to the No, so a new vote clears them.
  const whyNotNotes = useRef(new Set<number>());
  // Text typed in the "why not?" bar and not saved yet. Closing the bar saves it while the name is still a No.
  const whyNotDraft = useRef<{ nameId: number; text: string } | null>(null);

  const round = currentRound(state);
  const roundNumber = state.rounds.filter((r) => r.pass === state.pass).length;
  // Fewer rounds when few names fit the Musts. A round saved before the server sent the count has 3.
  const totalRounds = round?.totalRounds ?? ROUNDS_PER_PASS;
  const allowNotes = !state.freeTextDisabled;

  const addRound = useCallback(
    ({ suggestions, token, rounds: totalRounds }: RoundResult) =>
      update((s) => ({ token, rounds: [...s.rounds, { pass: s.pass, suggestions, completed: false, totalRounds }] })),
    [update],
  );

  /** Shows the prefetched round if there is one; otherwise, or if it failed, asks for the round now. */
  const loadRound = useCallback(async () => {
    const prefetched = prefetch.current.take(nextRoundKey(state));
    if (prefetched && "ready" in prefetched) return addRound(prefetched.ready);
    setLoading(true);
    setError(null);
    try {
      const result = (prefetched && (await prefetched.pending)) || (await fetchRound(roundRequest(state), state.token));
      addRound(result);
    } catch (err) {
      setError({ errorId: errorIdOf(err) });
    } finally {
      setLoading(false);
    }
  }, [state, addRound]);

  useEffect(() => {
    if (round || requested.current) return;
    if (notesPending && !prefetch.current.has(nextRoundKey(state))) return;
    requested.current = true;
    loadRound();
  }, [round, loadRound, notesPending, state]);

  const votes = round ? round.suggestions.filter((x) => state.ratings[x.name.id]?.verdict).length : 0;
  const lastOfPass = roundNumber >= totalRounds;
  useEffect(() => {
    if (!round || lastOfPass || notesPending || votes < round.suggestions.length - PREFETCH_VOTES_LEFT) return;
    const token = state.token;
    prefetch.current.start(
      nextRoundKey(state),
      (signal) => fetchRound(roundRequest(state), token, signal),
      (result) => update({ token: result.token }),
    );
  }, [round, lastOfPass, notesPending, votes, state, update]);

  // When the last vote unlocks the next button, scroll down so it shows.
  const lastVotes = useRef(votes);
  useEffect(() => {
    const before = lastVotes.current;
    lastVotes.current = votes;
    if (!round || votes !== round.suggestions.length || before !== votes - 1) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: reduce ? "auto" : "smooth" });
  }, [round, votes]);

  useEffect(() => {
    const current = prefetch.current;
    return () => current.cancel();
  }, []);

  const flip = (nameId: number) => {
    saveWhyNotDraft();
    setWhyNotId(null);
    update((s) => ({
      rounds: s.rounds.map((r) => (r === round && !r.flipped?.includes(nameId) ? { ...r, flipped: [...(r.flipped ?? []), nameId] } : r)),
    }));
  };

  const rate = (nameId: number, verdict: Verdict) => {
    setLastVerdict(verdict);
    // A new vote on the same name takes back the No the text was about; a vote on another name closes the bar.
    if (whyNotDraft.current?.nameId !== nameId) saveWhyNotDraft();
    else if (verdict !== "no") whyNotDraft.current = null;
    setWhyNotId(verdict === "no" ? nameId : null);
    const clearNote = verdict !== "no" && whyNotNotes.current.delete(nameId);
    update((s) => {
      const rating = { ...s.ratings[nameId], nameId, verdict, ...(clearNote ? { note: undefined } : {}) };
      const ratings = { ...s.ratings, [nameId]: rating };
      if (verdict !== "taken") return { ratings };
      const name = s.rounds.flatMap((r) => r.suggestions).find((x) => x.name.id === nameId)!.name.nameHe;
      return { ratings, family: [...s.family, { name, relation: "other" }] };
    });
  };

  /** Takes back a "Taken in our family" tap: the card returns unrated and the name leaves the family list. */
  const undoTaken = (nameId: number, nameHe: string) => {
    setLastVerdict(null);
    update((s) => {
      const { [nameId]: _, ...ratings } = s.ratings;
      const index = s.family.findLastIndex((f) => f.relation === "other" && f.name === nameHe);
      return { ratings, family: index < 0 ? s.family : s.family.filter((_, i) => i !== index) };
    });
  };

  const setNote = (nameId: number, note: string) => {
    whyNotNotes.current.delete(nameId);
    update((s) => ({ ratings: { ...s.ratings, [nameId]: { ...s.ratings[nameId], nameId, note } } }));
  };

  const setWhyNot = (nameId: number, note: string) => {
    whyNotDraft.current = null;
    setNote(nameId, note);
    whyNotNotes.current.add(nameId);
    setWhyNotId(null);
  };

  /** Saves the typed "why not?" text when the bar closes without the save button. Returns what it saved. */
  const saveWhyNotDraft = () => {
    const draft = whyNotDraft.current;
    whyNotDraft.current = null;
    const text = draft?.text.trim();
    if (!draft || !text || state.ratings[draft.nameId]?.verdict !== "no") return null;
    setWhyNot(draft.nameId, text);
    return { nameId: draft.nameId, text };
  };

  const closeWhyNot = () => {
    saveWhyNotDraft();
    setWhyNotId(null);
  };

  const next = async () => {
    if (!round) return;
    const draft = saveWhyNotDraft();
    // Each note goes with its vote, so a note on a No is read as something to avoid. "There is an X I
    // hate" is about a person, not a taste, so it is not read: the round request marks that No instead.
    const cardNotes = round.suggestions.flatMap((x): NameNote[] => {
      const { verdict, note: savedNote } = state.ratings[x.name.id] ?? {};
      const note = draft?.nameId === x.name.id ? draft.text : savedNote;
      const text = note?.trim();
      if (isPersonalNo(state, x.name.id)) return [];
      return text && verdict && verdict !== "taken" ? [{ nameId: x.name.id, verdict, note: text }] : [];
    });
    const roundText = [roundReasons.join(", "), roundNote.trim()].filter(Boolean).join(". ");
    const newNotes = roundText ? [`על הסבב: ${roundText}`] : [];

    const finishedPass = roundNumber >= totalRounds;
    const completed = { rounds: state.rounds.map((r) => (r === round ? { ...r, completed: true } : r)) };
    let patch: Partial<AppState> = { ...completed, ...(finishedPass ? { step: "summary" as const } : {}) };

    // A round reopened with the back button sends its notes again: a name keeps only its latest note and vote.
    const roundIds = new Set(round.suggestions.map((x) => x.name.id));
    // The server takes up to 60, so the oldest drop off first.
    const nameNotes = [...state.nameNotes.filter((n) => !roundIds.has(n.nameId)), ...cardNotes].slice(-60);
    const notesChanged = newNotes.length > 0 || JSON.stringify(nameNotes) !== JSON.stringify(state.nameNotes);
    if (notesChanged && allowNotes) {
      const withNotes = { ...state, notes: [...new Set([...state.notes, ...newNotes])], nameNotes };
      patch = { ...patch, notes: withNotes.notes, nameNotes };
      if (!finishedPass) {
        // A round loaded ahead was picked before these notes: drop it, so the next round follows them.
        prefetch.current.cancel();
        checkNotesBeforeNextRound(withNotes);
      } else {
        // The summary's pick uses the preferences, so the last round's notes are checked before it opens.
        setLoading(true);
        try {
          patch = { ...patch, ...(await runCheck(withNotes)).patch };
        } catch {}
        setLoading(false);
      }
    }

    setRoundNote("");
    setRoundReasons([]);
    setLastVerdict(null);
    setWhyNotId(null);
    whyNotNotes.current.clear();
    requested.current = false;
    update(patch);
  };

  /**
   * The next round waits for the notes, so it already follows them. The result is applied only if the
   * parent's input is still what was sent (not restarted with other input, edited or deleted). The wait
   * ends in the same update as the new profile, so the round is never fetched with the old one.
   */
  const checkNotesBeforeNextRound = (withNotes: AppState) => {
    const key = inputKey(withNotes);
    setNotesPending(true);
    runCheck(withNotes).then(
      ({ patch }) => {
        update((s) => (inputKey(s) === key ? patch : {}));
        setNotesPending(false);
      },
      () => setNotesPending(false),
    );
  };

  if (error) {
    return (
      <div className="flex flex-col items-center pt-10 text-center">
        <Mascot mood="sad" size={96} />
        <p className="mt-3">{withErrorId("לא הצלחנו להביא הצעות.", error.errorId)}</p>
        <Button className="mt-4" onClick={loadRound}>
          לנסות שוב
        </Button>
      </div>
    );
  }

  if (!round || loading) {
    return (
      <div className="flex flex-col items-center pt-16 text-center text-ink-soft">
        <ThinkingMascot size={96} className="animate-mascot-bob" />
        <p className="mt-3">עוד רגע יגיעו הצעות...</p>
      </div>
    );
  }

  if (round.suggestions.length === 0) {
    return (
      <div className="flex flex-col items-center pt-10 text-center">
        <Mascot mood="surprised" size={96} />
        <p className="mt-3">נגמרו לנו השמות שמתאימים בול...</p>
        <Button className="mt-4" onClick={() => update({ step: "summary" })}>
          לסיכום
        </Button>
      </div>
    );
  }

  const allRated = round.suggestions.every((x) => state.ratings[x.name.id]?.verdict);
  const flipped = new Set(round.flipped ?? []);
  const details = round.suggestions.find((x) => x.name.id === detailsId);
  const whyNot = round.suggestions.find((x) => x.name.id === whyNotId && state.ratings[x.name.id]?.verdict === "no");

  return (
    <div className={whyNot ? "pb-40" : ""}>
      <div className="mb-4 flex min-h-11 items-center justify-between">
        <div className="flex items-center gap-2">
          <Mascot key={lastVerdict ?? "start"} mood={HEADER_MOOD[lastVerdict ?? "start"]} size={44} className="animate-mascot-pop" />
          <h1 className="font-display text-lg font-semibold focus:outline-none">
            {totalRounds > 1 ? `סבב ${roundNumber} מתוך ${totalRounds}` : onlyMatches(round.suggestions.length)}
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {round.suggestions.map((x, i) => (
          <RoundCard
            key={x.name.id}
            suggestion={x}
            position={i + 1}
            flipped={flipped.has(x.name.id)}
            rating={state.ratings[x.name.id]}
            showSex={state.babySex === "unknown"}
            onFlip={() => flip(x.name.id)}
            onInfo={() => {
              closeWhyNot();
              setDetailsId(x.name.id);
            }}
            onRate={(verdict) => rate(x.name.id, verdict)}
            onUndoTaken={() => undoTaken(x.name.id, x.name.nameHe)}
          />
        ))}
      </div>

      {allRated && allowNotes && (
        <section aria-label="על כל הסבב" className="mt-4">
          <h2 className="text-sm font-medium text-ink-soft">על כל הסבב (לא חובה):</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {ROUND_REASONS.map((reason) => {
              const on = roundReasons.includes(reason);
              return (
                <Toggle key={reason} selected={on} onClick={() => setRoundReasons((rs) => (on ? rs.filter((r) => r !== reason) : [...rs, reason]))}>
                  {reason}
                </Toggle>
              );
            })}
          </div>
          <input
            className={`${inputClass} mt-2 text-base sm:text-sm`}
            maxLength={200}
            value={roundNote}
            onChange={(e) => setRoundNote(e.target.value)}
            placeholder="סיבה אחרת או הערה על הסבב"
            aria-label="הערה על הסבב"
          />
        </section>
      )}

      <Button className="mt-6 w-full py-4 text-lg" disabled={!allRated} onClick={next}>
        {lastOfPass ? "לסיכום" : "לסבב הבא"}
      </Button>

      {details && (
        <NameDetailsSheet
          suggestion={details}
          rating={state.ratings[details.name.id]}
          showSex={state.babySex === "unknown"}
          allowNotes={allowNotes}
          onNote={(note) => setNote(details.name.id, note)}
          onTaken={() => {
            setDetailsId(null);
            rate(details.name.id, "taken");
          }}
          onClose={() => setDetailsId(null)}
        />
      )}

      {whyNot && (
        <WhyNot
          key={whyNot.name.id}
          nameHe={whyNot.name.nameHe}
          allowNotes={allowNotes}
          onTaken={() => rate(whyNot.name.id, "taken")}
          onReason={(reason) => setWhyNot(whyNot.name.id, reason)}
          onDraft={(text) => (whyNotDraft.current = { nameId: whyNot.name.id, text })}
          onClose={closeWhyNot}
        />
      )}
    </div>
  );
}
