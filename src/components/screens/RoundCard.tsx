"use client";

import type { Rating, Suggestion, Verdict } from "@/lib/types";

const VERDICTS: { id: Exclude<Verdict, "taken">; label: string; selected: string }[] = [
  { id: "interesting", label: "כן", selected: "border-rose-dark bg-rose-dark text-white" },
  { id: "unsure", label: "אולי", selected: "border-lavender-dark bg-lavender-dark text-white" },
  { id: "no", label: "לא", selected: "border-ink bg-ink text-white" },
];

const SEX_LABELS = { boy: "לבן", girl: "לבת", unisex: "יוניסקס" };

interface Props {
  suggestion: Suggestion;
  /** Its place on the board, from 1. */
  position: number;
  flipped: boolean;
  rating: Rating | undefined;
  showSex: boolean;
  onFlip: () => void;
  onInfo: () => void;
  onRate: (verdict: Exclude<Verdict, "taken">) => void;
  onUndoTaken: () => void;
}

/** One card on the round's board: face down until tapped, then the name with its vote buttons. */
export function RoundCard({ suggestion, position, flipped, rating, showSex, onFlip, onInfo, onRate, onUndoTaken }: Props) {
  const { name, sex, reason } = suggestion;

  if (!flipped) {
    return (
      <button
        onClick={onFlip}
        aria-label={`קלף הפוך ${position}. לחיצה הופכת אותו`}
        className="flex min-h-44 w-full items-center justify-center rounded-3xl border-[3px] border-white bg-[linear-gradient(90deg,var(--color-rose)_50%,var(--color-lavender)_50%)] shadow-md"
      >
        <span aria-hidden className="flex size-15 items-center justify-center rounded-full bg-white font-display text-3xl font-semibold text-rose-dark">
          ?
        </span>
      </button>
    );
  }

  if (rating?.verdict === "taken") {
    return (
      <div className="animate-name-reveal flex min-h-44 flex-col justify-center gap-1 rounded-3xl bg-white p-3 text-sm text-ink-soft ring-1 ring-line">
        <span>
          <b className="font-medium text-ink">{name.nameHe}</b> נוסף לשמות התפוסים במשפחה.
        </span>
        <button className="min-h-11 self-start text-sm font-medium text-lavender-dark underline" onClick={onUndoTaken}>
          ביטול
        </button>
      </div>
    );
  }

  return (
    <section className="animate-name-reveal flex min-h-44 flex-col gap-1 rounded-3xl bg-white p-3 shadow-sm ring-1 ring-line" aria-label={name.nameHe}>
      <div className="flex min-h-6 items-start justify-between gap-1">
        {showSex ? <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs">{SEX_LABELS[sex]}</span> : <span />}
        <button
          onClick={onInfo}
          aria-label={`כל הפרטים על ${name.nameHe}`}
          aria-haspopup="dialog"
          className="-m-2 flex size-11 shrink-0 items-center justify-center rounded-full text-lavender-dark hover:bg-lavender-soft"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="9.5" />
            <path d="M12 11v5.5" />
            <circle cx="12" cy="7.6" r="0.6" fill="currentColor" />
          </svg>
        </button>
      </div>
      <h2 className="font-display text-3xl font-semibold leading-tight">{name.niqqud}</h2>
      {reason && (
        <p className="truncate text-sm" title={reason}>
          {reason}
        </p>
      )}
      <div className="mt-auto grid grid-cols-3 gap-1 pt-1" role="radiogroup" aria-label={`הדירוג של ${name.nameHe}`}>
        {VERDICTS.map((v) => (
          <button
            key={v.id}
            role="radio"
            aria-checked={rating?.verdict === v.id}
            onClick={() => onRate(v.id)}
            className={`min-h-11 rounded-2xl border-2 px-1 text-sm font-medium ${rating?.verdict === v.id ? v.selected : "border-line bg-white"}`}
          >
            {v.label}
          </button>
        ))}
      </div>
    </section>
  );
}
